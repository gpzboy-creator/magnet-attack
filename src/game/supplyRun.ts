/**
 * The supply run (moved out of IsoArenaCanvas.tsx): stand at the car trunk to load what the station needs,
 * carry it back, and it is delivered when the photographer reaches the station. Also the on-the-spot
 * repair once the repair kit stays at the station (balance 1.2). State lives on the board: state.supplies.
 */

import {
  EMPTY_LOAD,
  SUPPLY,
  deliverLoad,
  describeLoadHe,
  isEmptyLoad,
  loadFromCar,
  stepStationRepair,
  type CarriedLoad,
  type SupplyState,
} from './supplies.ts';

export interface SupplyRunState {
  /** What the photographer carries from the car to the station. */
  carried: CarriedLoad;
  /** Seconds spent loading at the open trunk. */
  loadTimer: number;
  /** 0..1 animation of the trunk lid. */
  trunkOpen: number;
}

export const createSupplyRun = (): SupplyRunState => ({ carried: { ...EMPTY_LOAD }, loadTimer: 0, trunkOpen: 0 });

/** Distance under which the trunk lid opens. */
const TRUNK_LID_RADIUS = 70;

export interface SupplyRunHost {
  player: {
    x: number;
    y: number;
    isNearStation: boolean;
    scaleX: number;
    scaleY: number;
    stationFeedbackText: string | null;
    stationFeedbackTimer: number;
  };
  stationPlaced: boolean;
  trunk: { x: number; y: number };
  trunkRadius: number;
  getSupplies(): SupplyState;
  setSupplies(s: SupplyState): void;
  /** The chime with this combo level (1 = loaded, 2 = delivered / fixed). */
  chime(level: number): void;
  /** Green sparkles at the station on delivery. */
  deliveredFx(): void;
  hudChanged(): void;
}

const say = (p: SupplyRunHost['player'], text: string, sec: number) => {
  p.stationFeedbackText = text;
  p.stationFeedbackTimer = sec;
};

export function stepSupplyRun(run: SupplyRunState, host: SupplyRunHost, dt: number): void {
  const p = host.player;
  const distToTrunk = Math.hypot(p.x - host.trunk.x, p.y - host.trunk.y);
  const atTrunk = distToTrunk < host.trunkRadius;
  run.trunkOpen = Math.max(0, Math.min(1, run.trunkOpen + (distToTrunk < TRUNK_LID_RADIUS ? dt : -dt) * 4));
  if (host.stationPlaced && atTrunk && isEmptyLoad(run.carried)) {
    const want = loadFromCar(host.getSupplies());
    if (isEmptyLoad(want)) {
      if (p.stationFeedbackTimer <= 0) say(p, '🚗 הרכב מלא ציוד — כרגע לא חסר כלום בעמדה', 1.6);
    } else {
      run.loadTimer += dt;
      say(p, `🚗 מוציא מהרכב: ${describeLoadHe(want)}… ${Math.round(Math.min(1, run.loadTimer / SUPPLY.loadSec) * 100)}%`, 0.4);
      if (run.loadTimer >= SUPPLY.loadSec) {
        run.carried = want;
        run.loadTimer = 0;
        host.chime(1);
        p.scaleX = 0.94;
        p.scaleY = 1.06;
        say(p, `📦 לקחת ${describeLoadHe(want)} — תחזיר לעמדת העבודה!`, 2.6);
        host.hudChanged();
      }
    }
  } else {
    run.loadTimer = 0;
  }
  if (p.isNearStation && !isEmptyLoad(run.carried)) {
    const what = describeLoadHe(run.carried);
    host.setSupplies(deliverLoad(host.getSupplies(), run.carried));
    run.carried = { ...EMPTY_LOAD };
    host.chime(2);
    host.deliveredFx();
    say(p, `✅ הבאת ${what} לעמדה — אפשר להמשיך להדפיס! 🖨️`, 2.6);
    host.hudChanged();
  }

  // With the repair kit at the station, standing there fixes a jam (supplies.ts stepStationRepair)
  const repair = stepStationRepair(host.getSupplies(), p.isNearStation, dt);
  if (repair.state !== host.getSupplies()) {
    host.setSupplies(repair.state);
    if (repair.feedbackHe) say(p, repair.feedbackHe, repair.fixed ? 2.6 : 0.4);
    if (repair.fixed) {
      host.chime(2);
      host.hudChanged();
    }
  }
}
