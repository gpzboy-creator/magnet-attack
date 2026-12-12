import React, { useEffect, useRef, useState } from 'react';
import {
  DancefloorCrowdStats,
  MAGNET_FRAMES,
  MAGNET_FRAME_ORDER,
  MAX_UPGRADE_LEVEL,
  MagnetDeliveryTrackerState,
  MagnetFrameId,
  PhotographerUpgradeLevels,
  UpgradeId,
  VipEventState,
  createInitialMagnetDeliveryTracker,
  getUpgradeCost,
} from '../game/rules';
import {
  HUD_IDLE_OPACITY,
  computeFadeOpacity,
  computeHudLayout,
  computeHudScale,
  hasMeaningfulChange,
} from '../game/hudVisibility';
import type { MandatoryMissionsState } from '../game/mandatoryMissions';
import type { EventPhaseId } from '../game/eventPhases';
import './hud/microHud.css';

export interface HudSnapshot {
  hp: number; // Party Joy & Hype (0 to 100%)
  maxHp: number;
  ghostHp: number;
  dashCharge: number;
  score: number;
  /** Business reputation ("לידים") from photographing potential couples */
  leads?: number;
  /** Printing supplies at the station */
  supplies?: { sheets: number; toner: number; jammed: boolean; carrying: boolean; kitAtStation?: boolean };
  /** Impatient guests currently nagging about their magnet */
  naggingGuests?: number;
  bestScore: number;
  combo: number;
  wave: number;
  magnetsPrinted?: number;
  targetMagnets?: number;
  /** A magnet can be promised to the guests in the last shot right now (Q / 🤝). */
  canPromise?: boolean;
  trackTimeSec?: number;
  /** The evening stage now, for the stage music (with trackTimeSec it decides the hurry). */
  musicPhase?: EventPhaseId;
  stageTitleHe?: string;
  photosInCamera?: number;
  /** Photos copied to the laptop, ready to print */
  photosOnComputer?: number;
  /** Photos currently being copied from the camera card */
  photosTransferring?: number;
  transferRemainingSec?: number;
  /** Camera is lying on the workstation desk (card in the laptop) → can't shoot */
  cameraOnDesk?: boolean;
  maxPhotosInCamera?: number;
  /** Soft cap: shooting continues past maxPhotosInCamera up to this, with a slower copy (cameraCard.ts). */
  cardHardMax?: number;
  uncutSheetsAtStation?: number;
  cutMagnetsInHand?: number;
  activeWorkflowObjective?:
    | 'dancefloor'
    | 'workstation_transfer'
    | 'workstation_develop'
    | 'workstation_cut'
    | 'board_stick';
  isAtMagnetStation?: boolean;
  isSeatedAtStation?: boolean;
  stationFeedbackText?: string | null;
  availableMagnetsOnBoard?: number;
  totalMagnetsPrinted?: number;
  magnetsTakenByGuests?: number;
  isNearBoard?: boolean;
  isCarryingBoard?: boolean;
  naggingAtStation?: boolean;
  wagonStage?: string;
  powerDisconnected?: boolean;
  /** Seconds left while the printer boots (0 = ready). */
  printerBootSec?: number;
  vipEvent?: VipEventState | null;
  selectedFrame?: MagnetFrameId;
  upgradeLevels?: PhotographerUpgradeLevels;
  crowdStats?: DancefloorCrowdStats;
  magnetDeliveryTracker?: MagnetDeliveryTrackerState;
  missions?: MandatoryMissionsState;
  weaponMode: 'pulse' | 'scatter';
}

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  photographerScale: number;
  showMobileControls?: boolean;
  onToggleMobileControls?: () => void;
  onAdjustScale: (delta: number) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onDownloadSprite: () => void;
  onSelectWeapon: (mode: 'pulse' | 'scatter') => void;
  onSelectFrame?: (frame: MagnetFrameId) => void;
  onPurchaseUpgrade?: (id: UpgradeId) => void;
  onStationAction?: () => void;
  onCallGuests?: () => void;
  onTakeMagnet?: () => void;
  onOpenBoardModal?: () => void;
  onOpenWorkstationModal?: () => void;
  onPromiseMagnet?: () => void;
  onNagChoice?: (choice: 'print_now' | 'wait') => void;
  onWagonAction?: () => void;
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/** Timestamp (performance.now) of the last meaningful change of `value`. */
function useLastChange(value: number, epsilon = 0.5): number {
  const ref = useRef({ value, at: -Infinity });
  if (hasMeaningfulChange(ref.current.value, value, epsilon)) {
    ref.current = { value, at: performance.now() };
  }
  return ref.current.at;
}

/** Viewport-driven HUD scale + layout mode. */
function useHudViewport(): { scale: number; layout: 'compact' | 'regular' } {
  const read = () => ({
    scale: computeHudScale(window.innerWidth, window.innerHeight),
    layout: computeHudLayout(window.innerWidth, window.innerHeight),
  });
  const [state, setState] = useState(read);
  useEffect(() => {
    const onResize = () => setState(read());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  return state;
}

/** Hold Tab or Alt to reveal every HUD value with labels. */
function useRevealKey(): [boolean, (on: boolean) => void] {
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const isRevealKey = (e: KeyboardEvent) => e.key === 'Tab' || e.key === 'Alt';
    const down = (e: KeyboardEvent) => {
      if (!isRevealKey(e)) return;
      e.preventDefault(); // keep Tab from moving focus / Alt from opening the browser menu
      setRevealed(true);
    };
    const up = (e: KeyboardEvent) => {
      if (!isRevealKey(e)) return;
      e.preventDefault();
      setRevealed(false);
    };
    const reset = () => setRevealed(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  }, []);
  return [revealed, setRevealed];
}

const UPGRADE_META: Record<UpgradeId, { icon: string; labelHe: string }> = {
  turbo_station: { icon: '⚡', labelHe: 'טורבו לעמדה' },
  pro_sdcard: { icon: '💾', labelHe: 'כרטיס זיכרון' },
  sneakers: { icon: '👟', labelHe: 'נעלי ריצה' },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  photographerScale,
  showMobileControls = false,
  onToggleMobileControls,
  onAdjustScale,
  onToggleMute,
  onPause,
  onRestart,
  onDownloadSprite,
  onSelectWeapon,
  onSelectFrame,
  onPurchaseUpgrade,
  onStationAction,
  onCallGuests,
  onOpenBoardModal,
  onOpenWorkstationModal,
  onPromiseMagnet,
  onNagChoice,
  onWagonAction,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [revealKeyHeld] = useRevealKey();
  const [tapRevealUntil, setTapRevealUntil] = useState(0);
  const { scale, layout } = useHudViewport();

  // ---- Derived values -------------------------------------------------------
  const magnetsPrinted = hud.magnetsPrinted ?? 0;
  const targetMagnets = hud.targetMagnets ?? 0;
  const trackTimeSec = hud.trackTimeSec ?? 60;
  const formattedTime = `${Math.floor(trackTimeSec / 60)}:${String(trackTimeSec % 60).padStart(2, '0')}`;
  const photosInCamera = hud.photosInCamera ?? 0;
  const maxPhotosInCamera = hud.maxPhotosInCamera ?? 12;
  const cardHardMax = hud.cardHardMax ?? maxPhotosInCamera * 2;
  const uncutSheetsAtStation = hud.uncutSheetsAtStation ?? 0;
  const photosOnComputer = hud.photosOnComputer ?? 0;
  const photosTransferring = hud.photosTransferring ?? 0;
  const transferRemainingSec = hud.transferRemainingSec ?? 0;
  const cameraOnDesk = hud.cameraOnDesk ?? false;
  const cutMagnetsInHand = hud.cutMagnetsInHand ?? 0;
  const isNearStation = hud.isAtMagnetStation ?? false;
  const availableOnBoard = hud.availableMagnetsOnBoard ?? 0;
  const selectedFrame: MagnetFrameId = hud.selectedFrame ?? 'gold';
  const upgradeLevels: PhotographerUpgradeLevels = hud.upgradeLevels ?? {
    turbo_station: 0,
    pro_sdcard: 0,
    sneakers: 0,
  };
  const vipEvent = hud.vipEvent ?? null;
  const crowd = hud.crowdStats ?? {
    dancerCount: 16,
    recruitingCount: 2,
    seatedCount: 2,
    totalGuests: 20,
    dancerPct: 80,
    recruitingPct: 10,
    seatedPct: 10,
    isRatioReversed: false,
    isWarningZone: false,
    statusHe: '',
  };
  const delivery = hud.magnetDeliveryTracker ?? createInitialMagnetDeliveryTracker();
  const joyPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.ghostHp / Math.max(1, hud.maxHp)) * 100));
  const pipelineCount =
    photosInCamera + photosTransferring + photosOnComputer + uncutSheetsAtStation + cutMagnetsInHand;
  const affordableUpgrades = (['turbo_station', 'pro_sdcard', 'sneakers'] as UpgradeId[]).filter(
    (u) => upgradeLevels[u] < MAX_UPGRADE_LEVEL && hud.score >= getUpgradeCost(u, upgradeLevels[u])
  ).length;

  // ---- Visibility -------------------------------------------------------------
  const now = performance.now();
  const revealed = revealKeyHeld || now < tapRevealUntil || settingsOpen || upgradesOpen;
  const joyChangedAt = useLastChange(joyPct, 1);
  const crowdChangedAt = useLastChange(crowd.dancerPct, 1);
  const progressChangedAt = Math.max(
    useLastChange(magnetsPrinted),
    useLastChange(hud.score, 1),
    useLastChange(hud.leads ?? 0),
    useLastChange(hud.naggingGuests ?? 0)
  );
  const pipelineChangedAt = useLastChange(pipelineCount);
  const loadoutChangedAt = Math.max(
    useLastChange(hud.weaponMode === 'pulse' ? 0 : 1),
    useLastChange(MAGNET_FRAME_ORDER.indexOf(selectedFrame)),
    useLastChange(affordableUpgrades)
  );

  const vitalsWarning =
    joyPct < 60 ||
    crowd.isRatioReversed ||
    crowd.isWarningZone ||
    delivery.urgencyLevel === 'hurry' ||
    delivery.urgencyLevel === 'late';
  const timerCritical = trackTimeSec <= 15;
  const isTouch = showMobileControls;

  const vitalsOpacity = computeFadeOpacity({
    msSinceChange: now - Math.max(joyChangedAt, crowdChangedAt),
    idleOpacity: HUD_IDLE_OPACITY.vitals,
    forceVisible: revealed || vitalsWarning,
  });
  const progressOpacity = computeFadeOpacity({
    msSinceChange: now - progressChangedAt,
    idleOpacity: HUD_IDLE_OPACITY.progress,
    forceVisible: revealed || timerCritical,
  });
  const pipelineOpacity = computeFadeOpacity({
    msSinceChange: now - pipelineChangedAt,
    // Never fully hidden while something is in the pipeline or the camera is on the desk
    idleOpacity: pipelineCount > 0 || cameraOnDesk ? 0.75 : HUD_IDLE_OPACITY.pipeline,
    forceVisible: revealed || cameraOnDesk || isNearStation,
  });
  const loadoutOpacity = computeFadeOpacity({
    msSinceChange: now - loadoutChangedAt,
    idleOpacity: HUD_IDLE_OPACITY.loadout,
    forceVisible: revealed,
  });

  // ---- Contextual prompt (one at a time, highest priority first) --------------
  let prompt: { icon: string; text: string; key: string; onClick?: () => void } | null = null;
  if (hud.isNearBoard && cutMagnetsInHand > 0) {
    prompt = { icon: '🧲', key: 'E', text: `הדבק ${cutMagnetsInHand} על הלוח`, onClick: onStationAction };
  } else if (isNearStation && uncutSheetsAtStation > 0) {
    prompt = { icon: '✂️', key: 'E', text: `חתוך ${uncutSheetsAtStation}`, onClick: onStationAction };
  } else if (isNearStation && photosTransferring > 0) {
    prompt = { icon: '💾', key: '…', text: `מעביר ${photosTransferring} · ${transferRemainingSec.toFixed(1)}s` };
  } else if (isNearStation && photosOnComputer > 0) {
    prompt = { icon: '🖨️', key: 'E', text: `הדפס ${photosOnComputer}`, onClick: onStationAction };
  } else if (isNearStation && photosInCamera > 0) {
    prompt = { icon: '💾', key: 'E', text: `העבר ${photosInCamera} למחשב`, onClick: onStationAction };
  }
  const showCallGuests = (hud.isNearBoard || availableOnBoard > 0) && Boolean(onCallGuests);

  // ---- Toast (one line, only when there's something to say) -------------------
  const toastCritical = delivery.isLate || crowd.isRatioReversed;
  const toast =
    hud.stationFeedbackText ||
    (delivery.isLate
      ? `🚨 איחור במגנטים (${delivery.pendingCount}) — לעמדה וללוח!`
      : crowd.isRatioReversed
      ? '🚨 רוב האורחים יושבים — צלם את האירוע והוצא מגנט!'
      : null);

  const cycleFrame = () => {
    const idx = MAGNET_FRAME_ORDER.indexOf(selectedFrame);
    onSelectFrame?.(MAGNET_FRAME_ORDER[(idx + 1) % MAGNET_FRAME_ORDER.length]);
  };
  const blurThen = (fn?: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    fn?.();
  };

  // ---- Cluster fragments --------------------------------------------------------
  const pipelineChips = (
    <div data-testid="hud-pipeline-pill" className="mhud-row" style={{ flexWrap: 'wrap', gap: '0.25em' }}>
      {(photosInCamera > 0 || cameraOnDesk) && (
        <span
          className={`mhud-pill ${photosInCamera >= cardHardMax ? 'warn pulse' : photosInCamera > maxPhotosInCamera ? 'warn' : ''}`}
          title={
            cameraOnDesk
              ? 'המצלמה על שולחן העבודה'
              : photosInCamera > maxPhotosInCamera
              ? `כרטיס עמוס: כל תמונה מעל ${maxPhotosInCamera} מאטה את ההעברה למחשב (מקסימום ${cardHardMax})`
              : 'תמונות במצלמה'
          }
        >
          <span style={{ opacity: cameraOnDesk ? 0.45 : 1 }}>📸</span>
          <span className="num" data-testid="hud-photos-in-camera">
            {cameraOnDesk ? '—' : `${photosInCamera}/${maxPhotosInCamera}`}
          </span>
        </span>
      )}
      {(photosTransferring > 0 || photosOnComputer > 0) && (
        <span className="mhud-pill" style={{ color: 'var(--lime)' }} title="תמונות במחשב">
          <span>💻</span>
          <span className="num" data-testid="hud-photos-on-computer">
            {photosTransferring > 0 ? `${transferRemainingSec.toFixed(1)}s` : photosOnComputer}
          </span>
        </span>
      )}
      {hud.supplies && (
        <span
          className={`mhud-pill ${hud.supplies.jammed || hud.supplies.toner < 12 || hud.supplies.sheets < 3 ? 'warn pulse' : ''}`}
          title="ציוד הדפסה בעמדה: טונר · דפי מגנט"
          data-testid="hud-supplies"
        >
          <span>{hud.supplies.jammed ? '⚠️' : '🖨️'}</span>
          <span className="num">{hud.supplies.jammed ? 'תקלה' : `${Math.round(hud.supplies.toner)}%`}</span>
          <span>📄</span>
          <span className="num">{hud.supplies.sheets}</span>
          {hud.supplies.carrying && <span>📦</span>}
        </span>
      )}
      {uncutSheetsAtStation > 0 && (
        <span className="mhud-pill" style={{ color: 'var(--cyan)' }} title="דפים לחיתוך">
          <span>✂️</span>
          <span className="num" data-testid="hud-uncut-sheets">{uncutSheetsAtStation}</span>
        </span>
      )}
      {cutMagnetsInHand > 0 && (
        <span className="mhud-pill pulse" style={{ color: 'var(--emerald)' }} title="מגנטים ביד">
          <span>🧲</span>
          <span className="num" data-testid="hud-cut-magnets">{cutMagnetsInHand}</span>
        </span>
      )}
    </div>
  );

  const loadoutIcons = (
    <div data-testid="hud-loadout" className="mhud-row" style={{ position: 'relative' }}>
      <button
        type="button"
        tabIndex={-1}
        className="mhud-icon"
        title={hud.weaponMode === 'pulse' ? 'DSLR [1] · החלף לפלאש רחב [2]' : 'פלאש רחב [2] · החלף ל-DSLR [1]'}
        aria-label="מצב מצלמה"
        onClick={blurThen(() => onSelectWeapon(hud.weaponMode === 'pulse' ? 'scatter' : 'pulse'))}
      >
        {hud.weaponMode === 'pulse' ? '📷' : '💥'}
      </button>
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-frame-selector"
        className="mhud-icon"
        title={`מסגרת: ${MAGNET_FRAMES[selectedFrame].nameHe} [G]`}
        aria-label="מסגרת מגנט"
        style={{ boxShadow: `inset 0 0 0 0.14em ${MAGNET_FRAMES[selectedFrame].borderColor}` }}
        onClick={blurThen(cycleFrame)}
      >
        {MAGNET_FRAMES[selectedFrame].icon}
      </button>
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-upgrades"
        className={`mhud-icon ${upgradesOpen ? 'is-on' : ''}`}
        title="שדרוגים"
        aria-label="שדרוגים"
        onClick={blurThen(() => {
          setUpgradesOpen((v) => !v);
          setSettingsOpen(false);
        })}
      >
        ⬆️
        {affordableUpgrades > 0 && <span className="mhud-badge num">{affordableUpgrades}</span>}
      </button>
      {onOpenWorkstationModal && (
        <button
          type="button"
          tabIndex={-1}
          className="mhud-icon"
          title="עמדת המגנטים [V]"
          aria-label="עמדת המגנטים"
          onClick={blurThen(onOpenWorkstationModal)}
        >
          🖨️
        </button>
      )}
      {onOpenBoardModal && (
        <button
          type="button"
          tabIndex={-1}
          className="mhud-icon"
          title="לוח המגנטים [B]"
          aria-label="לוח המגנטים"
          onClick={blurThen(onOpenBoardModal)}
        >
          🖼️
          {availableOnBoard > 0 && <span className="mhud-badge num">{availableOnBoard}</span>}
        </button>
      )}

      {upgradesOpen && (
        <div
          dir="rtl"
          className="mhud-pop"
          style={isTouch ? { top: '2.4em', right: 0 } : { bottom: '2.4em', right: 0 }}
        >
          {(['turbo_station', 'pro_sdcard', 'sneakers'] as UpgradeId[]).map((uId) => {
            const lvl = upgradeLevels[uId];
            const cost = getUpgradeCost(uId, lvl);
            const isMax = lvl >= MAX_UPGRADE_LEVEL;
            const canAfford = !isMax && hud.score >= cost;
            return (
              <button
                key={uId}
                type="button"
                disabled={!canAfford}
                onClick={() => onPurchaseUpgrade?.(uId)}
              >
                <span>
                  {UPGRADE_META[uId].icon} {UPGRADE_META[uId].labelHe}{' '}
                  <span className="num">Lv.{lvl}</span>
                </span>
                <span className="num" style={{ color: canAfford ? 'var(--emerald)' : 'var(--ink-dim)' }}>
                  {isMax ? 'MAX' : `⭐${cost}`}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  // ---- Render ------------------------------------------------------------------
  return (
    <div
      data-hud-root
      className="mhud"
      data-layout={layout}
      data-touch={isTouch ? '' : undefined}
      data-reveal={revealed ? '' : undefined}
      style={{ ['--hud-scale' as string]: String(scale) }}
    >
      {/* ── TOP-LEFT: vitals (joy · crowd · delivery timer · dash) ───────────── */}
      <div
        className="mhud-tl"
        style={{ opacity: vitalsOpacity, pointerEvents: isTouch ? 'auto' : 'none' }}
        onPointerDown={() => isTouch && setTapRevealUntil(performance.now() + 3500)}
      >
        <div className="mhud-row" aria-label={`שמחת האורחים ${Math.round(joyPct)}%`}>
          <span className={joyPct < 35 ? 'pulse' : undefined}>{joyPct < 35 ? '💔' : '❤️'}</span>
          <div className="mhud-bar">
            <i style={{ width: `${ghostPct}%`, background: 'rgba(251,191,36,0.45)' }} />
            <i
              style={{
                width: `${joyPct}%`,
                background: joyPct < 35 ? 'var(--rose)' : joyPct < 60 ? '#fb923c' : 'var(--amber)',
              }}
            />
          </div>
          <span className={`num ${joyPct < 35 ? 'warn' : ''}`}>{Math.round(joyPct)}%</span>
          <span className="mhud-label reveal-only">שמחה</span>
        </div>

        <div data-testid="hud-crowd-ratio" className="mhud-row" title={crowd.statusHe}>
          <span style={{ width: '1.2em' }} />
          <div className="mhud-bar thin segmented" style={{ opacity: 0.9 }}>
            <i style={{ width: `${crowd.dancerPct}%`, background: 'var(--emerald)' }} />
            <i style={{ width: `${crowd.recruitingPct}%`, background: 'var(--sky)' }} />
            <i style={{ width: `${crowd.seatedPct}%`, background: 'var(--rose)' }} />
          </div>
          <span className={`mhud-label ${crowd.isRatioReversed ? 'warn' : 'reveal-only'}`}>
            <span className="num">💃{crowd.dancerPct} 🪑{crowd.seatedPct}</span>
          </span>
        </div>

        {delivery.urgencyLevel !== 'idle' && (
          <span
            data-testid="hud-joy-drivers"
            className={`mhud-pill ${delivery.urgencyLevel === 'late' ? 'warn pulse' : delivery.urgencyLevel === 'hurry' ? 'pulse' : ''}`}
            title="זמן להוצאת מגנט ללוח"
          >
            {delivery.urgencyLevel === 'late' ? '🚨' : '⏱️'}
            <span className="num">
              {delivery.urgencyLevel === 'late' ? delivery.pendingCount : `${Math.ceil(delivery.remainingSec)}s`}
            </span>
            <span className="mhud-label reveal-only">מגנט ללוח</span>
          </span>
        )}

        {hud.dashCharge < 0.99 && (
          <div className="mhud-row" title="האצה [רווח]">
            <span style={{ width: '1.2em' }} />
            <div className="mhud-bar hair">
              <i style={{ width: `${Math.round(Math.max(0, hud.dashCharge) * 100)}%`, background: 'var(--emerald)' }} />
            </div>
          </div>
        )}

        {/* Touch layout: production pipeline lives under the vitals (bottom corners hold the controls) */}
        {isTouch && <div style={{ opacity: pipelineOpacity }}>{pipelineChips}</div>}
      </div>

      {/* Promise window right after a shot: "זה למגנט!" (Q on keyboard, or tap) — bottom centre, clear of the touch controls */}
      {hud.canPromise && (
        <button
          type="button"
          data-testid="hud-promise"
          dir="rtl"
          className="pulse"
          // a click on the button must not also fire the camera (the canvas listens on window)
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => {
            onPromiseMagnet?.();
          }}
          style={{
            position: 'fixed',
            zIndex: 40,
            pointerEvents: 'auto',
            cursor: 'pointer',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: isTouch ? 64 : 54,
            padding: isTouch ? '12px 16px' : '8px 14px',
            borderRadius: 999,
            border: '2px solid #fbbf24',
            background: 'rgba(28,25,23,0.92)',
            color: '#fde68a',
            fontWeight: 800,
            fontSize: isTouch ? 16 : 14,
            boxShadow: '0 0 14px rgba(251,191,36,0.55)',
          }}
        >
          🤝 זה למגנט!{isTouch ? '' : ' [Q]'}
        </button>
      )}

      {/* ── TOP-RIGHT: progress (quota · score · DJ timer) + system icons ────── */}
      <div className="mhud-tr">
        <div className="mhud-row" style={{ opacity: progressOpacity }}>
          <span className="mhud-pill" title="מגנטים פתוחים (צולמו ועוד לא נמסרו) · מתוכם מובטחים">
            🧲 <span className="num" data-testid="hud-magnets">{magnetsPrinted}</span>
            {targetMagnets > 0 && <> · 🤝 <span className="num">{targetMagnets}</span></>}
          </span>
          <span className="mhud-pill" title="ניקוד">
            ⭐ <span className="num" data-testid="hud-score">{Math.round(hud.score)}</span>
          </span>
          {(hud.leads ?? 0) > 0 && (
            <span className="mhud-pill" title="לידים — מוניטין מזוגות פוטנציאליים">
              💕 <span className="num" data-testid="hud-leads">{hud.leads}</span>
            </span>
          )}
          {(hud.naggingGuests ?? 0) > 0 && (
            <span className="mhud-pill warn pulse" title="אורחים מחכים למגנט שלהם">
              ⏳ <span className="num">{hud.naggingGuests}</span>
            </span>
          )}
          <span className={`mhud-pill ${timerCritical ? 'warn pulse' : ''}`} title="זמן עד סוף הערב">
            ♫ <span className="num">{formattedTime}</span>
          </span>
        </div>

        {hud.missions && (
          <div
            dir="rtl"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              padding: '5px 8px',
              borderRadius: 8,
              background: 'rgba(15, 23, 42, 0.78)',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              fontSize: 11,
              lineHeight: 1.25,
              pointerEvents: 'none',
              alignSelf: 'flex-end',
            }}
          >
            <div style={{ fontWeight: 800, color: '#fde68a', fontSize: 10.5 }}>📸 משימות צילום הזוג</div>
            {hud.missions.items.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  color: m.done ? '#4ade80' : m.skipped ? '#f87171' : m.optional ? '#cbd5e1' : '#f8fafc',
                  textDecoration: m.done ? 'line-through' : 'none',
                  opacity: m.done ? 0.85 : 1,
                }}
              >
                <span>{m.done ? '✓' : m.skipped ? '✕' : '○'}</span>
                <span>{m.labelHe}</span>
                {!m.done && !m.skipped && (
                  <span style={{ opacity: 0.7, fontSize: 10 }}>
                    ({m.shots}/{m.requiredShots})
                  </span>
                )}
                {m.skipped && <span style={{ fontSize: 10 }}>−150</span>}
              </div>
            ))}
          </div>
        )}

        <div
          className="mhud-row"
          style={{ opacity: revealed ? 1 : HUD_IDLE_OPACITY.systemIcons, position: 'relative' }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '')}
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-settings-btn"
            className={`mhud-icon ${settingsOpen ? 'is-on' : ''}`}
            aria-label="הגדרות"
            title="הגדרות · החזק Tab להצגת כל הנתונים"
            onClick={blurThen(() => {
              setSettingsOpen((v) => !v);
              setUpgradesOpen(false);
            })}
          >
            ⚙️
          </button>
          <button
            type="button"
            tabIndex={-1}
            className="mhud-icon"
            aria-label={muted ? 'הפעל צליל [M]' : 'השתק [M]'}
            onClick={blurThen(onToggleMute)}
          >
            {muted ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>
          <button type="button" tabIndex={-1} className="mhud-icon" aria-label="השהה [P]" onClick={blurThen(onPause)}>
            <svg viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          </button>

          {settingsOpen && (
            <div dir="rtl" className="mhud-pop" style={{ top: '2.4em', right: 0 }}>
              <button type="button" onClick={() => { setSettingsOpen(false); onDownloadSprite(); }}>
                <span>⬇️ הורד ספרייטים</span>
                <span className="num">PNG</span>
              </button>
              <button type="button" onClick={() => onToggleMobileControls?.()}>
                <span>📱 ג'ויסטיק מגע</span>
                <span>{showMobileControls ? 'פעיל' : 'כבוי'}</span>
              </button>
              <div className="row-static">
                <span>גודל צלם</span>
                <span className="mhud-row">
                  <button type="button" onClick={() => onAdjustScale(-0.1)}>−</button>
                  <span className="num">{photographerScale.toFixed(2)}x</span>
                  <button type="button" onClick={() => onAdjustScale(0.1)}>+</button>
                </span>
              </div>
              <button type="button" onClick={() => { setSettingsOpen(false); onRestart(); }}>
                <span>🔄 התחל מחדש</span>
                <span className="mhud-key">R</span>
              </button>
              <div className="row-static mhud-label">החזק Tab / Alt להצגת כל הנתונים</div>
            </div>
          )}
        </div>

        {/* Touch layout: loadout sits under the system icons */}
        {isTouch && <div style={{ opacity: loadoutOpacity }}>{loadoutIcons}</div>}
      </div>

      {/* ── TOP STRIP (center): live VIP moment ─────────────────────────────── */}
      {(vipEvent && vipEvent.remainingSec > 0) || (isTouch && toast) ? (
        <div className="mhud-top">
          {vipEvent && vipEvent.remainingSec > 0 && (
            <span
              dir="rtl"
              data-testid="hud-vip-event"
              className="mhud-pill"
              style={{ background: 'rgba(120, 53, 15, 0.62)', maxWidth: '100%', overflow: 'hidden' }}
              title={vipEvent.titleHe}
            >
              <span>⭐</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{vipEvent.titleHe}</span>
              <span className="num" style={{ color: 'var(--emerald)' }}>
                {vipEvent.photosCaptured}/{vipEvent.requiredPhotos}
              </span>
              <span>{MAGNET_FRAMES[vipEvent.preferredFrame].icon}</span>
              <span className="num">{Math.ceil(vipEvent.remainingSec)}s</span>
            </span>
          )}
          {isTouch && toast && (
            <span dir="rtl" className={`mhud-pill mhud-toast ${toastCritical ? 'critical' : ''}`}>
              {toast}
            </span>
          )}
        </div>
      ) : null}

      {/* ── BOTTOM-LEFT: production pipeline (non-empty stages only) ─────────── */}
      {!isTouch && (
        <div className="mhud-bl" style={{ opacity: pipelineOpacity }}>
          {pipelineChips}
        </div>
      )}

      {/* ── BOTTOM-RIGHT: loadout (lens · frame · upgrades · station · board) ── */}
      {!isTouch && (
        <div className="mhud-br" style={{ opacity: loadoutOpacity }}>
          {loadoutIcons}
        </div>
      )}

      {/* ── NAGGING GUEST AT EXPOSED STATION (2-choice dilemma: time vs points) ── */}
      {hud.naggingAtStation && (
        <div
          dir="rtl"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 z-30 pointer-events-auto flex flex-col items-center gap-1.5 px-3 py-2 rounded-2xl bg-stone-950/95 border-2 border-amber-400 shadow-2xl"
        >
          <div className="text-xs font-black text-amber-200">
            😤 אורח מציק ליד העמדה: &quot;תדפיס לי את התמונה שלי עכשיו!&quot;
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNagChoice?.('print_now')}
              className="px-3 py-1.5 rounded-xl bg-emerald-400 text-stone-950 font-black text-xs border border-stone-950 active:scale-95"
            >
              [1] 🖨️ הדפס במקום (3 שנ&apos;, +40 נק&apos;)
            </button>
            <button
              type="button"
              onClick={() => onNagChoice?.('wait')}
              className="px-3 py-1.5 rounded-xl bg-amber-300 text-stone-950 font-black text-xs border border-stone-950 active:scale-95"
            >
              [2] ⏳ שימתין (חוסך זמן, −100 נק&apos;)
            </button>
          </div>
        </div>
      )}

      {/* ── CAMPING WAGON SETUP / RELOCATE / RECONNECT POWER BUTTON (clickable or [E]/[M]) ── */}
      {!isTouch && (hud.powerDisconnected || hud.wagonStage === 'at_car' || hud.wagonStage === 'pulling' || (hud.wagonStage === 'parked' && hud.isAtMagnetStation)) && (
        <div
          dir="rtl"
          className="fixed left-1/2 -translate-x-1/2 bottom-16 z-30 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => onWagonAction?.()}
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl font-black text-sm border-2 shadow-2xl hover:brightness-105 active:scale-95 cursor-pointer ${
              hud.powerDisconnected
                ? 'bg-gradient-to-r from-rose-600 to-red-500 text-white border-rose-200 animate-pulse'
                : 'bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 border-stone-950'
            }`}
          >
            <span>{hud.powerDisconnected ? '🔌' : hud.wagonStage === 'at_car' ? '🛒' : hud.wagonStage === 'pulling' ? '⚡' : '📦'}</span>
            <span>
              {hud.powerDisconnected
                ? '[E] חבר את החשמל מחדש!'
                : hud.wagonStage === 'at_car'
                ? '[E] העמס ציוד מהרכב לעגלת הקמפינג'
                : hud.wagonStage === 'pulling'
                ? '[E] חבר לנקודת חשמל והקם עמדה'
                : '[M] קפל והעבר עמדה למקום אחר'}
            </span>
          </button>
        </div>
      )}

      {/* ── PRINTER BOOTING (after setup / after power returns) ── */}
      {hud.wagonStage === 'parked' && !hud.powerDisconnected && (hud.printerBootSec ?? 0) > 0 && (
        <div
          dir="rtl"
          className="fixed left-1/2 -translate-x-1/2 top-24 z-30 pointer-events-none px-3.5 py-1.5 rounded-xl font-black text-xs sm:text-sm border-2 shadow-xl text-center bg-sky-950/95 border-sky-400 text-sky-100"
        >
          🖨️⏳ המדפסת מאתחלת… {Math.ceil(hud.printerBootSec ?? 0)} שנ'
        </div>
      )}

      {/* ── SUPPLY RUN BANNER: crystal-clear guidance for car trunk → workstation ── */}
      {hud.wagonStage === 'parked' && hud.supplies && (hud.supplies.carrying || hud.supplies.jammed || hud.supplies.toner < 12 || hud.supplies.sheets < 3) && (
        <div
          dir="rtl"
          className={`fixed left-1/2 -translate-x-1/2 top-14 z-30 pointer-events-none px-3.5 py-1.5 rounded-xl font-black text-xs sm:text-sm border-2 shadow-xl text-center ${
            hud.supplies.carrying
              ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
              : 'bg-amber-950/95 border-amber-400 text-amber-100 animate-pulse'
          }`}
        >
          {hud.supplies.carrying
            ? '📦 לקחת ציוד מהרכב! חזור לעמדת המגנטים (השולחן) — הפריקה מתבצעת אוטומטית 🖨️'
            : hud.supplies.jammed && hud.supplies.kitAtStation
            ? '🛠️ המדפסת נתקעה! ערכת התיקון כבר בעמדה — עמוד ליד העמדה כמה שניות'
            : hud.supplies.jammed
            ? '⚠️ המדפסת נתקעה! צא לחניה אל תא המטען של הרכב (עקוב אחרי החץ) לקחת ערכת תיקון 🚗'
            : hud.supplies.toner < 12
            ? '🖨️ נגמר הטונר! צא לחניה אל תא המטען של הרכב (עקוב אחרי החץ) לקחת טונר חדש 🚗'
            : '📄 נגמרו דפי המגנט! צא לחניה אל תא המטען של הרכב (עקוב אחרי החץ) לקחת חבילת דפים 🚗'}
        </div>
      )}

      {/* ── BOTTOM STRIP (center): contextual prompt + one-line toast ────────── */}
      {!isTouch && (toast || prompt || showCallGuests) && (
        <div className="mhud-bottom">
          {toast && (
            <span dir="rtl" className={`mhud-pill mhud-toast ${toastCritical ? 'critical' : ''}`}>
              {toast}
            </span>
          )}
          {(prompt || showCallGuests) && (
            <div className="mhud-row">
              {prompt && (
                <button
                  type="button"
                  dir="rtl"
                  className="mhud-pill mhud-prompt"
                  onClick={prompt.onClick}
                  disabled={!prompt.onClick}
                >
                  <span className="mhud-key">{prompt.key}</span>
                  <span>{prompt.icon}</span>
                  <span>{prompt.text}</span>
                </button>
              )}
              {showCallGuests && (
                <button type="button" dir="rtl" className="mhud-pill mhud-prompt" onClick={onCallGuests}>
                  <span className="mhud-key">C</span>
                  <span>📢</span>
                  <span className="num">{availableOnBoard}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
