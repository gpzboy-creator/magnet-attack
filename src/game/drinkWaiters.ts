/**
 * Drink waiters in the hall (moved out of IsoArenaCanvas.tsx, no behavior change): three waiters in
 * black shirts + aprons pick up a tray at the hall bar, walk to a guest without a drink, serve, and
 * go back to the bar. Bumping into one (trayBump) knocks the photographer back.
 *
 * `mode` + `carrying` + `trayItem` are what a future animated (PixelLab) waiter will be drawn from;
 * the drawing itself is in render/drinkWaiters.ts.
 */

import { moveTowardPoint, type WaiterActorState } from './rules.ts';
import { BAR_PICKUP_SPOTS } from './hallBar.ts';
import { HALL_TABLES } from './hallLayout.ts';
import { HALL_TO_RESTROOM, VENUE_BREAKS, randBetween } from './venueBreaks.ts';
import {
  KITCHEN_DOORS,
  KITCHEN_SERVICE,
  buildDinnerTray,
  evaluateWaiterBump,
  standForTable,
  type ServedPlate,
  type TrayStand,
} from './kitchenService.ts';
import { FOOD_STATION_STAFF_SPOTS } from './venueOutside.ts';
import type { GameState } from './gameState.ts';
import type { GameSystem } from './systems.ts';

export type DrinkWaiter = WaiterActorState & {
  mode:
    | 'briefing'
    | 'to_food_station'
    | 'at_food_station'
    | 'from_food_station'
    | 'to_bar'
    | 'loading'
    | 'to_guest'
    | 'serving'
    | 'to_kitchen'
    | 'to_stand'
    | 'clearing_stand'
    | 'to_restroom'
    | 'in_restroom'
    | 'from_restroom';
  targetGuestId: number | null;
  targetStandId?: number | null;
  /** Index into FOOD_STATION_STAFF_SPOTS (0=Sushi, 1=Grill, 2=Bao) for waiters assigned after briefing. */
  foodStationIdx?: number | null;
  stationWp?: number;
  timer: number;
  carrying: boolean;
  /** Plates currently on the waiter's oval catering tray (3–4 during dinner service or clearing). */
  trayPlates?: ServedPlate[];
  /** Seconds until this staff member may take a rare restroom break. */
  restroomCooldown: number;
  restroomWp: number;
};

/** Where the hall manager stands during the pre-event waiter briefing, and the 6 waiters' semicircle around him. */
export const WAITER_BRIEFING_MANAGER_SPOT = { x: -165, y: 155 } as const;
export const WAITER_BRIEFING_SPOTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -115, y: 112 },
  { x: -95, y: 140 },
  { x: -92, y: 170 },
  { x: -112, y: 196 },
  { x: -148, y: 208 },
  { x: -188, y: 204 },
];

/** The guest fields a waiter reads and writes (a slice of WeddingGuestActor). */
export interface DrinkGuest {
  id: number;
  x: number;
  y: number;
  tableId?: number;
  seekingMagnet?: boolean;
  guestActivity?: 'dancing' | 'recruiting' | 'seated' | 'bar' | 'break';
  isEnteringFloor?: boolean;
  drinkTimer?: number;
  drinkKind?: number;
  speechBubbleText: string | null;
  wantsPhotoTimer: number;
}

/** Six catering waiters (full wedding hall crew); a little faster every wave. */
export function createDrinkWaiters(waveNum: number): DrinkWaiter[] {
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const start = BAR_PICKUP_SPOTS[i % BAR_PICKUP_SPOTS.length];
    return {
      id: i + 1,
      x: start.x - i * 6,
      y: start.y + i * 6,
      waypointIdx: 0,
      waypoints: [],
      speed: 60 + waveNum * 4 + (i % 3) * 4,
      trayItem: 'champagne' as const,
      bumpCooldown: 0,
      mode: 'loading' as const,
      targetGuestId: null,
      targetStandId: null,
      timer: 0.6 + i * 0.9,
      carrying: false,
      trayPlates: [],
      restroomCooldown: randBetween(VENUE_BREAKS.staffRestroomDelaySec) + i * 18,
      restroomWp: 0,
    };
  });
}

const isWaiterOnRestroomBreak = (w: DrinkWaiter) =>
  w.mode === 'to_restroom' || w.mode === 'in_restroom' || w.mode === 'from_restroom';

/** One frame of one waiter: bar drinks, kitchen → tray stand → dinner serving & clearing, plus rare restroom breaks. */
export function updateDrinkWaiter(
  wActor: DrinkWaiter,
  waiters: DrinkWaiter[],
  guests: DrinkGuest[],
  simDt: number,
  mainCourse = false,
  trayStands: TrayStand[] = []
) {
  wActor.bumpCooldown = Math.max(0, wActor.bumpCooldown - simDt);
  wActor.restroomCooldown = Math.max(0, wActor.restroomCooldown - simDt);

  if (wActor.mode === 'to_restroom') {
    const target = HALL_TO_RESTROOM[wActor.restroomWp];
    const mv = moveTowardPoint(wActor, target, wActor.speed, simDt, 6);
    wActor.x = mv.x;
    wActor.y = mv.y;
    if (mv.arrived) {
      if (wActor.restroomWp < HALL_TO_RESTROOM.length - 1) {
        wActor.restroomWp++;
      } else {
        wActor.mode = 'in_restroom';
        wActor.timer = randBetween(VENUE_BREAKS.staffRestroomStaySec);
      }
    }
    return;
  }
  if (wActor.mode === 'in_restroom') {
    wActor.timer -= simDt;
    if (wActor.timer <= 0) {
      wActor.mode = 'from_restroom';
      wActor.restroomWp = Math.max(0, HALL_TO_RESTROOM.length - 2);
    }
    return;
  }
  if (wActor.mode === 'from_restroom') {
    const target = HALL_TO_RESTROOM[wActor.restroomWp];
    const mv = moveTowardPoint(wActor, target, wActor.speed, simDt, 8);
    wActor.x = mv.x;
    wActor.y = mv.y;
    if (mv.arrived) {
      if (wActor.restroomWp > 0) {
        wActor.restroomWp--;
      } else {
        wActor.mode = 'to_bar';
        wActor.restroomCooldown = randBetween(VENUE_BREAKS.staffRestroomDelaySec);
      }
    }
    return;
  }

  // Dinner kitchen service: walk to swinging kitchen doors → load 3–4 plates → place on tray stand → serve → clear leftovers
  if (wActor.mode === 'to_kitchen') {
    const mv = moveTowardPoint(wActor, KITCHEN_DOORS.pickupPoint, wActor.speed, simDt, 8);
    wActor.x = mv.x;
    wActor.y = mv.y;
    if (mv.arrived) {
      // Dropped off dirty plates or arrived to pick up fresh dinner plates
      wActor.trayPlates = [];
      wActor.carrying = false;
      if (mainCourse && trayStands.length > 0) {
        const emptyStand = trayStands.find(
          (s) => s.trayPlates.length === 0 && !waiters.some((o) => o !== wActor && o.targetStandId === s.id)
        );
        if (emptyStand) {
          wActor.trayPlates = buildDinnerTray();
          wActor.carrying = true;
          wActor.trayItem = 'steak';
          wActor.targetStandId = emptyStand.id;
          wActor.mode = 'to_stand';
          return;
        }
      }
      wActor.targetStandId = null;
      wActor.mode = 'to_bar';
    }
    return;
  }

  if (wActor.mode === 'to_stand') {
    const stand = trayStands.find((s) => s.id === wActor.targetStandId);
    if (!stand) {
      wActor.mode = 'to_bar';
      wActor.carrying = false;
      wActor.trayPlates = [];
      return;
    }
    const mv = moveTowardPoint(wActor, stand, wActor.speed, simDt, 8);
    wActor.x = mv.x;
    wActor.y = mv.y;
    if (mv.arrived) {
      // Set the 3–4 plate tray on the wooden stand, then serve seated guests at the paired tables
      const plates = wActor.trayPlates?.length ? wActor.trayPlates : buildDinnerTray();
      stand.trayPlates = plates.map((p) => ({ ...p, state: 'leftover' as const }));
      for (const g of guests) {
        if (stand.tableIds.includes(g.tableId ?? -1) && g.guestActivity === 'seated' && (g.drinkTimer ?? 0) <= 0) {
          g.drinkTimer = 14 + Math.random() * 8;
          g.drinkKind = Math.floor(Math.random() * 4);
          if (!g.speechBubbleText && Math.random() < 0.45) {
            g.speechBubbleText = '🍽️ טעים!';
            g.wantsPhotoTimer = 1.4;
          }
        }
      }
      wActor.carrying = false;
      wActor.trayPlates = [];
      wActor.targetStandId = null;
      wActor.mode = 'serving';
      wActor.timer = 0.8;
    }
    return;
  }

  if (wActor.mode === 'clearing_stand') {
    const stand = trayStands.find((s) => s.id === wActor.targetStandId);
    if (!stand || stand.trayPlates.length === 0) {
      wActor.targetStandId = null;
      wActor.mode = 'to_bar';
      return;
    }
    const mv = moveTowardPoint(wActor, stand, wActor.speed, simDt, 8);
    wActor.x = mv.x;
    wActor.y = mv.y;
    if (mv.arrived) {
      // Pick up the tray of leftover plates and carry it back to the kitchen doors
      wActor.trayPlates = stand.trayPlates.splice(0);
      wActor.carrying = true;
      wActor.trayItem = 'steak';
      wActor.targetStandId = null;
      wActor.mode = 'to_kitchen';
    }
    return;
  }

  if (wActor.mode === 'to_bar') {
    const pick = BAR_PICKUP_SPOTS[wActor.id % BAR_PICKUP_SPOTS.length];
    const mv = moveTowardPoint(wActor, pick, wActor.speed, simDt, 6);
    wActor.x = mv.x;
    wActor.y = mv.y;
    if (mv.arrived) {
      wActor.mode = 'loading';
      wActor.timer = 0.9 + Math.random() * 0.8;
    }
  } else if (wActor.mode === 'loading') {
    if (wActor.restroomCooldown <= 0 && !waiters.some(isWaiterOnRestroomBreak)) {
      wActor.mode = 'to_restroom';
      wActor.carrying = false;
      wActor.trayPlates = [];
      wActor.targetGuestId = null;
      wActor.restroomWp = 0;
      return;
    }
    wActor.timer -= simDt;
    if (wActor.timer <= 0) {
      // Clear any leftover plates sitting on a folding tray stand first
      const dirtyStand = trayStands.find(
        (s) => s.trayPlates.length > 0 && !waiters.some((o) => o !== wActor && o.targetStandId === s.id)
      );
      if (dirtyStand && (!mainCourse || Math.random() < 0.45)) {
        wActor.targetStandId = dirtyStand.id;
        wActor.mode = 'clearing_stand';
        return;
      }
      // During dinner, send waiters through the kitchen swinging doors to bring 3–4 plate trays to stands
      if (mainCourse && trayStands.some((s) => s.trayPlates.length === 0)) {
        wActor.mode = 'to_kitchen';
        return;
      }
      // Next guest without a drink that no other waiter is already serving
      const candidates = guests.filter(
        (g) =>
          !g.seekingMagnet &&
          (g.drinkTimer ?? 0) <= 0 &&
          (g.guestActivity === 'seated' || (g.guestActivity === 'dancing' && !g.isEnteringFloor)) &&
          !waiters.some((o) => o !== wActor && o.targetGuestId === g.id)
      );
      if (candidates.length > 0) {
        const tgt = candidates[Math.floor(Math.random() * candidates.length)];
        wActor.targetGuestId = tgt.id;
        wActor.carrying = true;
        wActor.trayItem = mainCourse || Math.random() < 0.5 ? 'steak' : 'champagne';
        wActor.trayPlates = wActor.trayItem === 'steak' ? buildDinnerTray() : [];
        if (mainCourse && trayStands.length > 0) {
          wActor.targetStandId = standForTable(trayStands, tgt.tableId).id;
        }
        wActor.mode = 'to_guest';
      } else {
        wActor.timer = 1.2;
      }
    }
  } else if (wActor.mode === 'to_guest') {
    const tgt = guests.find((g) => g.id === wActor.targetGuestId);
    if (!tgt || tgt.seekingMagnet || tgt.guestActivity === 'bar' || tgt.guestActivity === 'break' || (tgt.drinkTimer ?? 0) > 0) {
      wActor.mode = 'to_bar';
      wActor.targetGuestId = null;
    } else {
      // Approach from the aisle side: seated guests from behind their chair, dancers from the side
      const tbl = HALL_TABLES.find((tb) => tb.id === tgt.tableId);
      const awayY = tgt.guestActivity === 'seated' && tbl ? (tgt.y < tbl.y ? -12 : 12) : 6;
      const mv = moveTowardPoint(wActor, { x: tgt.x + 10, y: tgt.y + awayY }, wActor.speed, simDt, 7);
      wActor.x = mv.x;
      wActor.y = mv.y;
      if (mv.arrived) {
        tgt.drinkTimer = 14 + Math.random() * 10;
        tgt.drinkKind = Math.floor(Math.random() * 4);
        if (!tgt.speechBubbleText && Math.random() < 0.5) {
          tgt.speechBubbleText = Math.random() < 0.5 ? '🥂 תודה!' : '🍷 לחיים!';
          tgt.wantsPhotoTimer = 1.3;
        }
        wActor.carrying = false;
        wActor.trayPlates = [];
        wActor.mode = 'serving';
        wActor.timer = 0.6;
      }
    }
  } else {
    wActor.timer -= simDt;
    if (wActor.timer <= 0) {
      wActor.mode = 'to_bar';
      wActor.targetGuestId = null;
    }
  }
}

/** Wall-free route from the hall briefing area out through the lobby to a reception food station. */
export function foodStationRoute(stationIdx: number): Array<{ x: number; y: number }> {
  const spot = FOOD_STATION_STAFF_SPOTS[stationIdx % FOOD_STATION_STAFF_SPOTS.length];
  return [
    { x: 390, y: 236 },
    { x: 580, y: 236 },
    { x: 820, y: 236 },
    { x: 1280, y: 260 },
    { x: spot.x, y: 360 },
    { x: spot.x, y: spot.y },
  ];
}

/** Loop system: pre-event manager briefing during couple_shoot, 3 waiters staff Sushi/Grill/Bao in arrival, then full hall service. */
export const drinkWaitersSystem: GameSystem = {
  name: 'drinkWaiters',
  slot: 'beforeShooting',
  update(state: GameState, dt: number) {
    const { waiters, actors, trayStands } = state.guests;
    const phase = state.evening.phase;
    if (phase === 'couple_shoot') {
      for (let i = 0; i < waiters.length; i++) {
        const w = waiters[i];
        w.bumpCooldown = Math.max(0, w.bumpCooldown - dt);
        w.mode = 'briefing';
        w.carrying = false;
        w.foodStationIdx = null;
        w.stationWp = 0;
        const spot = WAITER_BRIEFING_SPOTS[i % WAITER_BRIEFING_SPOTS.length];
        const mv = moveTowardPoint(w, spot, w.speed, dt, 4);
        w.x = mv.x;
        w.y = mv.y;
      }
      return;
    }
    if (phase === 'arrival') {
      const stationCount = FOOD_STATION_STAFF_SPOTS.length;
      for (let i = 0; i < waiters.length; i++) {
        const w = waiters[i];
        w.bumpCooldown = Math.max(0, w.bumpCooldown - dt);
        w.carrying = false;
        if (i < stationCount) {
          const route = foodStationRoute(i);
          if (w.mode !== 'to_food_station' && w.mode !== 'at_food_station') {
            w.mode = 'to_food_station';
            w.foodStationIdx = i;
            w.stationWp = 0;
          }
          if (w.mode === 'to_food_station') {
            const wpIdx = Math.min(w.stationWp ?? 0, route.length - 1);
            const mv = moveTowardPoint(w, route[wpIdx], w.speed * 1.45, dt, 8);
            w.x = mv.x;
            w.y = mv.y;
            if (mv.arrived) {
              if (wpIdx < route.length - 1) {
                w.stationWp = wpIdx + 1;
              } else {
                w.mode = 'at_food_station';
              }
            }
          }
        } else {
          w.mode = 'briefing';
          const spot = WAITER_BRIEFING_SPOTS[i % WAITER_BRIEFING_SPOTS.length];
          const mv = moveTowardPoint(w, spot, w.speed, dt, 4);
          w.x = mv.x;
          w.y = mv.y;
        }
      }
      return;
    }
    const mainCourse = phase === 'dinner';
    for (let i = 0; i < waiters.length; i++) {
      const w = waiters[i];
      if (w.mode === 'briefing') w.mode = 'to_bar';
      if (w.mode === 'to_food_station' || w.mode === 'at_food_station') {
        const route = foodStationRoute(w.foodStationIdx ?? (i % FOOD_STATION_STAFF_SPOTS.length));
        w.mode = 'from_food_station';
        w.stationWp = Math.max(0, (w.stationWp ?? route.length - 1) - 1);
      }
      if (w.mode === 'from_food_station') {
        w.bumpCooldown = Math.max(0, w.bumpCooldown - dt);
        const route = foodStationRoute(w.foodStationIdx ?? (i % FOOD_STATION_STAFF_SPOTS.length));
        const wpIdx = Math.max(0, Math.min(w.stationWp ?? 0, route.length - 1));
        const mv = moveTowardPoint(w, route[wpIdx], w.speed * 1.5, dt, 10);
        w.x = mv.x;
        w.y = mv.y;
        if (mv.arrived) {
          if (wpIdx > 0) w.stationWp = wpIdx - 1;
          else {
            w.foodStationIdx = null;
            w.mode = 'to_bar';
          }
        }
        continue;
      }
      updateDrinkWaiter(w, waiters, actors, dt, mainCourse, trayStands);
    }
  },
};

/**
 * Did the photographer walk into this waiter's tray? If so the waiter's cooldown restarts (1.6 s) and
 * the result is the unit push direction for the photographer (tick plays the sound, shake, particles).
 */
export function trayBump(
  wActor: DrinkWaiter,
  player: { x: number; y: number; isSeatedAtStation: boolean }
): { nx: number; ny: number } | null {
  if (player.isSeatedAtStation || wActor.bumpCooldown > 0) return null;
  const wdx = player.x - wActor.x;
  const wdy = player.y - wActor.y;
  const wDist = Math.hypot(wdx, wdy) || 1;
  const radius = wActor.carrying ? KITCHEN_SERVICE.carryingBumpRadius : 24;
  if (wDist >= radius) return null;
  wActor.bumpCooldown = 1.6;
  return { nx: wdx / wDist, ny: wdy / wDist };
}

/** Drop the waiter's tray on collision and return the score penalty (150 pts when carrying). */
export function dropWaiterTrayOnBump(wActor: DrinkWaiter): { dropped: boolean; scorePenalty: number } {
  const res = evaluateWaiterBump(wActor.carrying);
  if (res.dropped) {
    wActor.carrying = false;
    wActor.trayPlates = [];
    wActor.targetGuestId = null;
    wActor.targetStandId = null;
    wActor.mode = 'to_bar';
  }
  return res;
}

/** What the photographer is told after bumping into a tray. */
export const trayBumpMessage = (trayItem: DrinkWaiter['trayItem'], penalty = 0) => {
  const pts = penalty > 0 ? ` (−${penalty} נק'!)` : '';
  return trayItem === 'champagne'
    ? `🍾 אופס! הפלת למלצר מגש השמפניה!${pts}`
    : `🍽️ אופס! הפלת למלצר מגש המנות!${pts}`;
};
