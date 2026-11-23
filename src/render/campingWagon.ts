/**
 * Collapsible black camping wagon (matching the reference photo: black fabric body, steel X-frame,
 * 4 chunky wheels, front mesh pockets, telescopic pull handle, and printer/laptop/cutter visibly
 * loaded inside) + subtle neutral workstation setup preview when pulling inside the hall.
 */

import { worldToIso } from '../game/rules';
import {
  POWER_OUTLETS,
  WAGON_RULES,
  evaluateCordHazard,
  findClosestPowerOutlet,
  findNearestPowerOutlet,
  type CampingWagonState,
} from '../game/campingWagon';

let wagonEmptyImg: HTMLImageElement | null = null;
let wagonLoadedImg: HTMLImageElement | null = null;
function wagonSprite(loaded: boolean): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const base = import.meta.env?.BASE_URL ?? '/';
  if (!wagonEmptyImg) {
    wagonEmptyImg = new Image();
    wagonEmptyImg.src = `${base}assets/aistudio/camping-wagon-empty.png`;
  }
  if (!wagonLoadedImg) {
    wagonLoadedImg = new Image();
    wagonLoadedImg.src = `${base}assets/aistudio/camping-wagon-loaded.png`;
  }
  const img = loaded ? wagonLoadedImg : wagonEmptyImg;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function pushCampingWagon(
  drawables: Array<{ sortY: number; draw: () => void }>,
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  wagon: CampingWagonState,
  player: { x: number; y: number },
  discoBeatPhase: number
) {
  const iso = worldToIso(wagon.x, wagon.y);
  const loaded = wagon.stage === 'pulling' || wagon.stage === 'unloading';
  const busy = wagon.stage === 'loading' || wagon.stage === 'unloading';
  const nearbyOutlet = wagon.stage === 'pulling' ? findNearestPowerOutlet(player.x, player.y) : null;

  // 0. Strategic indoor & outdoor power outlets (⚡)
  for (const outlet of POWER_OUTLETS) {
    const oIso = worldToIso(outlet.x, outlet.y, 0);
    const isActive = wagon.outletId === outlet.id && wagon.stationPlaced;
    const isNear = nearbyOutlet?.id === outlet.id;
    drawables.push({
      sortY: oIso.y - 2,
      draw: () => {
        const sx = originX + oIso.x;
        const sy = originY + oIso.y;
        const pulse = 0.65 + 0.35 * Math.sin(discoBeatPhase * 4);
        ctx.save();

        // Highlight ring while looking for a power point with the wagon
        if (wagon.stage === 'pulling') {
          ctx.strokeStyle = isNear ? '#38bdf8' : outlet.zone === 'outdoor' ? '#60a5fa' : '#facc15';
          ctx.fillStyle = isNear
            ? `rgba(56, 189, 248, ${(0.22 * pulse).toFixed(2)})`
            : `rgba(250, 204, 21, ${(0.1 * pulse).toFixed(2)})`;
          ctx.lineWidth = isNear ? 2.2 : 1.4;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.ellipse(sx, sy, 20, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Power cord / heavy-duty orange extension cord routed through open doorways (never through walls)
        if (isActive) {
          const pts =
            wagon.cordPath.length >= 2
              ? wagon.cordPath.map((pt, idx) => {
                  const pr = worldToIso(pt.x, pt.y, idx === wagon.cordPath.length - 1 ? 2 : 0);
                  return { x: originX + pr.x, y: originY + pr.y + (idx === 0 ? -4 : 0) };
                })
              : [
                  { x: sx, y: sy - 4 },
                  (() => {
                    const stIso = worldToIso(wagon.stationPos.x, wagon.stationPos.y, 2);
                    return { x: originX + stIso.x, y: originY + stIso.y };
                  })(),
                ];
          const traceCord = () => {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          };
          const midPt = pts[Math.floor(pts.length / 2)];
          const midX = (pts[0].x + midPt.x) / 2;
          const midY = (pts[0].y + midPt.y) / 2;
          const disconnected = wagon.powerDisconnected;
          const tripped = wagon.cordTripFlash > 0;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = disconnected ? '#7f1d1d' : tripped ? '#ef4444' : '#09090b';
          ctx.lineWidth = wagon.usesExtensionCord ? (tripped ? 5.6 : 4.2) : 3;
          traceCord();
          ctx.stroke();
          if (wagon.usesExtensionCord) {
            ctx.strokeStyle = disconnected ? '#52525b' : tripped ? '#fef08a' : '#f97316';
            ctx.lineWidth = 2.2;
            traceCord();
            ctx.stroke();
            if (!disconnected && wagon.cordHazard === 'traffic') {
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 2;
              ctx.setLineDash([4, 8]);
              traceCord();
              ctx.stroke();
              ctx.setLineDash([]);
            }
            if (tripped && !disconnected) {
              ctx.font = 'bold 8.5px "Heebo", sans-serif';
              const tag = '⚠️ מעידה על הכבל!';
              const tw = Math.ceil(ctx.measureText(tag).width) + 12;
              ctx.fillStyle = 'rgba(127, 29, 29, 0.94)';
              ctx.strokeStyle = '#fca5a5';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.roundRect(midX - tw / 2, midY - 22, tw, 15, [4]);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#fef2f2';
              ctx.textAlign = 'center';
              ctx.fillText(tag, midX, midY - 11);
            }
          }
          if (disconnected) {
            ctx.font = 'bold 8.5px "Heebo", sans-serif';
            const tag = '🔌❌ החשמל נותק! [E] לחיבור מחדש';
            const tw = Math.ceil(ctx.measureText(tag).width) + 14;
            ctx.fillStyle = 'rgba(127, 29, 29, 0.95)';
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.roundRect(sx - tw / 2, sy - 38, tw, 16, [5]);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef2f2';
            ctx.textAlign = 'center';
            ctx.fillText(tag, sx, sy - 27);
          }
        }

        // Small isometric power pedestal / socket box
        ctx.fillStyle = '#27272a';
        ctx.strokeStyle = isActive ? '#4ade80' : '#facc15';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(sx - 7, sy - 18, 14, 17, [3]);
        ctx.fill();
        ctx.stroke();

        // Socket faceplate + lightning glyph
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px "Heebo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡', sx, sy - 6);

        if (wagon.stage === 'pulling') {
          ctx.font = 'bold 7.5px "Heebo", sans-serif';
          const tag = outlet.zone === 'outdoor' ? `${outlet.labelHe} 🌧️` : outlet.labelHe;
          const pw = Math.max(70, Math.ceil(ctx.measureText(tag).width) + 12);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = outlet.zone === 'outdoor' ? '#60a5fa' : '#facc15';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(sx - pw / 2, sy - 34, pw, 13, [4]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = outlet.zone === 'outdoor' ? '#93c5fd' : '#fef08a';
          ctx.fillText(tag, sx, sy - 25);
        }
        ctx.restore();
      },
    });
  }

  // 1. The collapsible black camping wagon itself
  drawables.push({
    sortY: iso.y,
    draw: () => {
      const sx = originX + iso.x;
      const sy = originY + iso.y;
      ctx.save();

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Telescopic handle reaching toward the photographer when pulling
      if (wagon.stage === 'pulling') {
        const plIso = worldToIso(player.x, player.y, 24);
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 16);
        ctx.lineTo(originX + plIso.x, originY + plIso.y);
        ctx.stroke();
      }

      const sprite = wagonSprite(loaded);
      const pillTopY = sprite ? sy - 66 : sy - 44;
      if (sprite) {
        const drawW = 64;
        const drawH = Math.round((sprite.naturalHeight / sprite.naturalWidth) * drawW);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sprite, Math.round(sx - drawW / 2), Math.round(sy - drawH + 8), drawW, drawH);
      } else {
        // Procedural fallback while PNG loads
        for (const [wx, wy] of [[-13, 1], [13, 1], [-11, -4], [11, -4]]) {
          ctx.fillStyle = '#09090b';
          ctx.strokeStyle = '#52525b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(sx + wx, sy + wy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(sx - 18, sy - 18, 36, 17, [3]);
        ctx.fill();
        ctx.stroke();
      }

      // Action prompt pill above wagon
      const label =
        wagon.stage === 'at_car'
          ? '🛒 [E] העמס ציוד מהרכב'
          : busy
          ? wagon.stage === 'loading'
            ? `🛒 מעמיס... ${wagon.actionTimer.toFixed(1)} שנ'`
            : `🔌 מקים עמדה... ${wagon.actionTimer.toFixed(1)} שנ'`
          : null;

      if (label) {
        ctx.font = 'bold 8px "Heebo", sans-serif';
        const pillW = Math.max(82, Math.ceil(ctx.measureText(label).width) + 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = busy ? '#4ade80' : '#f59e0b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - pillW / 2, pillTopY, pillW, 15, [5]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = busy ? '#4ade80' : '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(label, sx, pillTopY + 10);
      }
      ctx.restore();
    },
  });

  // 2. Live workstation setup preview while pulling (routed through doorways — never through walls)
  if (wagon.stage === 'pulling') {
    const px = Math.round(player.x);
    const py = Math.round(player.y - 34);
    const { outlet, dist, path, blockedByWall } = findClosestPowerOutlet(px, py);
    const tooFar = blockedByWall || dist > WAGON_RULES.maxExtensionCordLength;
    const usesCord = dist > WAGON_RULES.outletInteractRadius || path.length > 2;
    const hazard = !tooFar && evaluateCordHazard(outlet, { x: px, y: py }, usesCord, path) === 'traffic';
    const pIso = worldToIso(px, py, 0);
    drawables.push({
      sortY: pIso.y - 1,
      draw: () => {
        const sx = originX + pIso.x;
        const sy = originY + pIso.y;
        const pulse = 0.72 + 0.28 * Math.sin(discoBeatPhase * 4.5);
        ctx.save();

        // Live dashed extension cord preview routed through doorways
        ctx.lineJoin = 'round';
        ctx.strokeStyle = tooFar
          ? 'rgba(248, 113, 113, 0.85)'
          : hazard
          ? 'rgba(251, 146, 60, 0.95)'
          : usesCord
          ? 'rgba(249, 115, 22, 0.85)'
          : 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = hazard ? 3.0 : 2.4;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -discoBeatPhase * 16;
        ctx.beginPath();
        path.forEach((pt, idx) => {
          const isoPt = worldToIso(pt.x, pt.y, 0);
          const x = originX + isoPt.x;
          const y = originY + isoPt.y + (idx === 0 ? -4 : 0);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        ctx.strokeStyle = tooFar ? '#f87171' : hazard ? '#fb923c' : '#38bdf8';
        ctx.fillStyle = tooFar
          ? `rgba(248, 113, 113, ${(0.18 * pulse).toFixed(2)})`
          : hazard
          ? `rgba(251, 146, 60, ${(0.18 * pulse).toFixed(2)})`
          : `rgba(56, 189, 248, ${(0.18 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 52, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        const label = blockedByWall
          ? '❌ לא ניתן להעביר כבל דרך קיר! התקרב לדלת או לשקע ⚡'
          : tooFar
          ? '❌ הכבל מאריך קצר מדי — התקרב לשקע ⚡'
          : hazard
          ? '⚠️ [E] הקם כאן — הכבל עובר בדלת/מעבר (סכנת מעידה!)'
          : usesCord
          ? '🔌 [E] הקם עמדה כאן (כבל מאריך בטוח ✓)'
          : '🔌 [E] חבר והקם עמדה כאן';
        ctx.font = 'bold 8.5px "Heebo", sans-serif';
        const pillW = Math.max(106, Math.ceil(ctx.measureText(label).width) + 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = tooFar ? '#f87171' : hazard ? '#fb923c' : usesCord ? '#f97316' : '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - pillW / 2, sy - 36, pillW, 15, [5]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = tooFar ? '#fecaca' : hazard ? '#fed7aa' : usesCord ? '#fdba74' : '#7dd3fc';
        ctx.textAlign = 'center';
        ctx.fillText(label, sx, sy - 26);
        ctx.restore();
      },
    });
  }
}

/** Screen-space falling rain overlay when a rain shower rolls through the venue. */
export function drawRainOverlay(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  wagon: CampingWagonState,
  timeSec: number
) {
  if (!wagon.isRaining) return;
  ctx.save();
  // Subtle cool rain tint
  ctx.fillStyle = 'rgba(30, 58, 138, 0.08)';
  ctx.fillRect(0, 0, viewW, viewH);

  // Diagonal falling rain streaks
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const count = 90;
  for (let i = 0; i < count; i++) {
    const seed = i * 97.31;
    const x = ((seed * 17.1 + timeSec * 140) % (viewW + 120)) - 60;
    const y = ((seed * 31.7 + timeSec * 520) % (viewH + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
  }
  ctx.stroke();

  if (wagon.isOutdoor) {
    const label = '🌧️ יורד גשם בחוץ! הציוד בעמדה החיצונית בסכנת קצר ותקיעה!';
    ctx.font = 'bold 13px "Heebo", sans-serif';
    const w = Math.ceil(ctx.measureText(label).width) + 24;
    const bx = (viewW - w) / 2;
    const by = 78;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 28, [8]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.textAlign = 'center';
    ctx.fillText(label, viewW / 2, by + 18);
  }
  ctx.restore();
}

/**
 * World-space guidance for supply runs (toner / magnet sheets / repair kit):
 * - When the printer needs supplies: arrow around the photographer pointing to the car trunk + glowing
 *   target ring & loading progress bar at the trunk.
 * - While carrying supplies back: clear badge above the photographer + green arrow pointing to the workstation.
 */
export function drawSupplyRunHints(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  opts: {
    playing: boolean;
    stationPlaced: boolean;
    player: { x: number; y: number };
    trunkPos: { x: number; y: number };
    hallExitPos: { x: number; y: number };
    stationPos: { x: number; y: number };
    insideHall: boolean;
    needsCar: boolean;
    needLabelHe: string;
    carrying: boolean;
    carriedLabelHe: string;
    carLoadProgress: number;
    beatPhase: number;
  }
) {
  if (!opts.playing || !opts.stationPlaced) return;
  const pIso = worldToIso(opts.player.x, opts.player.y);
  const px = originX + pIso.x;
  const py = originY + pIso.y;
  const pulse = 0.72 + 0.28 * Math.sin(opts.beatPhase * 4.5);

  const drawDirectionArrow = (target: { x: number; y: number }, color: string, text: string) => {
    const tIso = worldToIso(target.x, target.y);
    const dx = originX + tIso.x - px;
    const dy = originY + tIso.y - py;
    const dist = Math.hypot(dx, dy);
    if (dist < 75) return;
    const ux = dx / dist;
    const uy = dy / dist;
    const ax = px + ux * 58;
    const ay = py - 24 + uy * 34;
    const ang = Math.atan2(uy, ux);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 9px "Heebo", sans-serif';
    ctx.textAlign = 'center';
    const pw = Math.max(76, Math.ceil(ctx.measureText(text).width) + 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(ax - pw / 2, ay - 22, pw, 15, [5]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, ax, ay - 11.5);
    ctx.restore();
  };

  ctx.save();
  ctx.textAlign = 'center';

  if (opts.carrying) {
    // Carrying badge above photographer + green arrow pointing back to workstation
    const bob = Math.sin(opts.beatPhase * 3.5) * 2.5;
    const badge = `📦 ${opts.carriedLabelHe} ← חזור לעמדה!`;
    ctx.font = 'bold 9.5px "Heebo", sans-serif';
    const bw = Math.max(118, Math.ceil(ctx.measureText(badge).width) + 16);
    ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - 140 + bob, bw, 17, [6]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText(badge, px, py - 128 + bob);

    drawDirectionArrow(opts.stationPos, '#4ade80', '🖨️ לעמדת המגנטים');
  } else if (opts.needsCar) {
    // Directional arrow from photographer toward car (via hall exit when inside)
    const navTarget = opts.insideHall ? opts.hallExitPos : opts.trunkPos;
    drawDirectionArrow(navTarget, '#fbbf24', opts.needLabelHe);

    // Glowing ring + instruction/progress bar at the car trunk
    const trIso = worldToIso(opts.trunkPos.x, opts.trunkPos.y, 0);
    const tx = originX + trIso.x;
    const ty = originY + trIso.y;
    ctx.strokeStyle = '#fbbf24';
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.2 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(tx, ty, 38, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    const label = opts.carLoadProgress > 0
      ? `📦 לוקח מהרכב... ${Math.round(opts.carLoadProgress * 100)}%`
      : `🚗 עמוד כאן ליד תא המטען`;
    ctx.font = 'bold 9.5px "Heebo", sans-serif';
    const lw = Math.max(115, Math.ceil(ctx.measureText(label).width) + 16);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(tx - lw / 2, ty - 42, lw, 17, [5]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, tx, ty - 30.5);

    if (opts.carLoadProgress > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(tx - 36, ty - 21, 72, 6);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(tx - 35, ty - 20, 70 * Math.min(1, opts.carLoadProgress), 4);
    }
  }
  ctx.restore();
}
