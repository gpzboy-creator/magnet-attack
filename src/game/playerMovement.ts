/**
 * Keeping the photographer on walkable ground + smooth 8-way facing & hysteresis.
 * Pure logic, tested in playerMovement.test.ts.
 */

import {
  ISO_DIRECTION_SCREEN_ANGLE,
  angleToIsoDirection,
  worldToIso,
} from './rules.ts';
import type { IsoDirection } from './spriteExtractor.ts';

/**
 * The hall floor is a square (drawn ±440, walls on the back two sides); the whole of it is walkable
 * up to a body's width from the edge. Before 19.11 only a 390 circle was, so the floor near the
 * edges and corners looked open but was blocked ("invisible walls").
 */
export const HALL_FLOOR_HALF = 428;
export const insideHallFloor = (x: number, y: number) => Math.abs(x) <= HALL_FLOOR_HALF && Math.abs(y) <= HALL_FLOOR_HALF;

/** The photographer's body radius against solid floor objects (tables, bars, the chuppah stage…). */
export const PLAYER_BODY_RADIUS = 9;

export interface Pt {
  x: number;
  y: number;
}

/**
 * The photographer moved from `prev` to `next`. If `next` isn't walkable, slide along the wall
 * (keep x or keep y), or stay put — and when pushing head-on against a wall right next to a doorway,
 * step along the wall toward the opening (`slideTargetY`; before 19.11 a straight push never reached
 * this, so he got stuck by doors). Returns null when not even `prev` is walkable
 * (the caller then puts him back on his last safe spot instead of teleporting him).
 */
export function constrainToWalkable(
  prev: Pt,
  next: Pt,
  walkable: (x: number, y: number) => boolean,
  slideTargetY: (x: number, y: number) => number | null,
  maxStep: number
): Pt | null {
  if (walkable(next.x, next.y)) return next;
  const moved = (p: Pt) => Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) > 1e-6;
  if (walkable(next.x, prev.y) && moved({ x: next.x, y: prev.y })) return { x: next.x, y: prev.y };
  if (walkable(prev.x, next.y) && moved({ x: prev.x, y: next.y })) return { x: prev.x, y: next.y };
  if (!walkable(prev.x, prev.y)) return null;
  // blocked head-on (a straight push into the wall): next to a doorway, step toward the opening
  const slideY = slideTargetY(prev.x, prev.y);
  if (slideY !== null) {
    const stepY = Math.sign(slideY - prev.y) * Math.min(Math.abs(slideY - prev.y), maxStep);
    if (walkable(prev.x, prev.y + stepY)) return { x: prev.x, y: prev.y + stepY };
  }
  return prev;
}

/**
 * After the walk, solid furniture pushes him out of its footprint. If that push lands him off the
 * walkable ground (a table by a fence, a car by the yard edge…), keep the walk result instead; if
 * even that isn't walkable, fall back to the last safe spot. Never jumps anywhere else.
 */
export function settlePosition(
  walked: Pt | null,
  pushed: Pt | null,
  lastSafe: Pt,
  walkable: (x: number, y: number) => boolean
): Pt {
  if (pushed && walkable(pushed.x, pushed.y)) return pushed;
  if (walked && walkable(walked.x, walked.y)) return walked;
  return lastSafe;
}

function shortestAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Converts a continuous screen angle (e.g. from a touch analog joystick) into an 8-way iso
 * direction with hysteresis so tiny thumb jitter near a 45° boundary never flickers the sprite.
 */
export function angleToIsoDirectionWithHysteresis(
  angleRad: number,
  currentDir: IsoDirection,
  marginRad = 0.17
): IsoDirection {
  const center = ISO_DIRECTION_SCREEN_ANGLE[currentDir];
  const halfSector = Math.PI / 8; // 22.5°
  if (Math.abs(shortestAngleDiff(angleRad, center)) <= halfSector + marginRad) {
    return currentDir;
  }
  return angleToIsoDirection(angleRad);
}

/**
 * Chooses the photographer's facing direction and aim angle for this frame.
 * On touch/joystick, releasing the stick keeps the current facing instead of snapping back
 * toward the last tapped screen point.
 */
export function resolvePhotographerFacing(params: {
  isSeated: boolean;
  wantsShoot: boolean;
  isMoving: boolean;
  moveScreenAngle: number;
  mouseDown: boolean;
  pointerAimActive: boolean;
  virtualShooting: boolean;
  pointerAimAngle: number;
  currentDir: IsoDirection;
}): { direction: IsoDirection; aimScreenAngle: number } {
  const {
    isSeated,
    wantsShoot,
    isMoving,
    moveScreenAngle,
    mouseDown,
    pointerAimActive,
    virtualShooting,
    pointerAimAngle,
    currentDir,
  } = params;

  if (isSeated && !wantsShoot) {
    return { direction: 'NE', aimScreenAngle: pointerAimAngle };
  }
  if (isMoving && !mouseDown && !virtualShooting) {
    return {
      direction: angleToIsoDirectionWithHysteresis(moveScreenAngle, currentDir),
      aimScreenAngle: moveScreenAngle,
    };
  }
  if (virtualShooting && isMoving && !mouseDown) {
    return {
      direction: angleToIsoDirectionWithHysteresis(moveScreenAngle, currentDir),
      aimScreenAngle: moveScreenAngle,
    };
  }
  if (!mouseDown && !pointerAimActive) {
    return {
      direction: currentDir,
      aimScreenAngle: ISO_DIRECTION_SCREEN_ANGLE[currentDir],
    };
  }
  return {
    direction: angleToIsoDirection(pointerAimAngle),
    aimScreenAngle: pointerAimAngle,
  };
}

/**
 * Computes the camera's target iso offset with gentle lookahead in the photographer's velocity
 * direction so the player always sees ahead of where they are walking.
 */
export function computeCameraTarget(
  playerX: number,
  playerY: number,
  vx: number,
  vy: number,
  lookaheadPx = 28
): { x: number; y: number } {
  const targetIso = worldToIso(playerX, playerY);
  const outsideK = Math.max(0, Math.min(1, (playerX - 360) / 220));
  const follow = 0.55 + 0.45 * outsideK;

  const velIso = worldToIso(vx, vy);
  const velScreenSpeed = Math.hypot(velIso.x, velIso.y);
  const lookScale = Math.min(1, velScreenSpeed / 220) * lookaheadPx * (0.6 + 0.4 * outsideK);
  const lookX = velScreenSpeed > 1 ? (velIso.x / velScreenSpeed) * lookScale : 0;
  const lookY = velScreenSpeed > 1 ? (velIso.y / velScreenSpeed) * lookScale : 0;

  return {
    x: targetIso.x * follow + lookX,
    y: targetIso.y * follow + lookY,
  };
}

export interface AutoAimTarget {
  x: number;
  y: number;
  isVip?: boolean;
  wantsPhoto?: boolean;
  unphotographed?: boolean;
}

/**
 * Soft Auto-Aim for the mobile virtual shoot button: picks the best target within `maxRange`
 * inside a forward cone (<= 65°) or very close nearby (<= 95 units) so mobile players don't have
 * to pixel-aim with a thumb while walking. Returns screen-space aim angle, or null if none.
 */
export function findSoftAutoAimAngle(
  playerX: number,
  playerY: number,
  currentAimAngle: number,
  maxRange: number,
  targets: readonly AutoAimTarget[]
): number | null {
  const pIso = worldToIso(playerX, playerY);
  let bestScore = Infinity;
  let bestAngle: number | null = null;

  for (const t of targets) {
    const dist = Math.hypot(t.x - playerX, t.y - playerY);
    if (dist < 4 || dist > maxRange) continue;

    const tIso = worldToIso(t.x, t.y);
    const angle = Math.atan2(tIso.y - pIso.y, tIso.x - pIso.x);
    const diff = Math.abs(shortestAngleDiff(angle, currentAimAngle));

    // Only snap within a generous forward cone, unless the target is right next to the photographer
    if (diff > 1.15 && dist > 95) continue;

    // Lower score = higher priority
    let score = dist + diff * 75;
    if (t.isVip) score -= 55;
    if (t.wantsPhoto) score -= 45;
    if (t.unphotographed) score -= 25;

    if (score < bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }

  return bestAngle;
}

/** Convenience wrapper that extracts AutoAimTargets from live actors and snaps facing when matched. */
export function applyMobileSoftAutoAim(params: {
  enabled: boolean;
  playerX: number;
  playerY: number;
  currentAimAngle: number;
  currentDir: IsoDirection;
  maxRange: number;
  vipCouple: ReadonlyArray<{ x: number; y: number }>;
  guests: ReadonlyArray<{ x: number; y: number; wantsPhotoTimer: number; photoCount: number }>;
  arrivalGuests: ReadonlyArray<{ x: number; y: number; wantsPhotoTimer: number; photoCount: number; arrival?: { state: string } }>;
}): { aimScreenAngle: number; direction: IsoDirection } {
  if (!params.enabled) {
    return { aimScreenAngle: params.currentAimAngle, direction: params.currentDir };
  }
  const targets: AutoAimTarget[] = [];
  for (const m of params.vipCouple) targets.push({ x: m.x, y: m.y, isVip: true });
  for (const g of params.guests) {
    targets.push({ x: g.x, y: g.y, wantsPhoto: g.wantsPhotoTimer > 0, unphotographed: g.photoCount === 0 });
  }
  for (const g of params.arrivalGuests) {
    if (g.arrival && g.arrival.state !== 'waiting') {
      targets.push({ x: g.x, y: g.y, wantsPhoto: g.wantsPhotoTimer > 0, unphotographed: g.photoCount === 0 });
    }
  }
  const angle = findSoftAutoAimAngle(
    params.playerX,
    params.playerY,
    params.currentAimAngle,
    params.maxRange,
    targets
  );
  if (angle === null) {
    return { aimScreenAngle: params.currentAimAngle, direction: params.currentDir };
  }
  return { aimScreenAngle: angle, direction: angleToIsoDirection(angle) };
}

/**
 * True when the straight line from `from` to `to` stays on open/walkable ground (never crosses a wall).
 * Used to stop camera flashes and photo scoring from passing through solid venue walls.
 */
export function hasLineOfSight(
  from: Pt,
  to: Pt,
  isOpen: (x: number, y: number) => boolean,
  step = 10
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return true;
  const n = Math.max(1, Math.ceil(dist / step));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!isOpen(from.x + dx * t, from.y + dy * t)) return false;
  }
  return isOpen(to.x, to.y);
}
