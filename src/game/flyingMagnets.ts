/**
 * Pool of magnets flying from the station to the board (moved out of IsoArenaCanvas.tsx as-is).
 */

export interface FlyingMagnet {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  isGold: boolean;
}

export const MAX_FLYING_MAGNETS = 30;

/** A fixed pool plus a spawner that reuses the slots in turn. */
export function createFlyingMagnetPool(): { magnets: FlyingMagnet[]; spawn(x: number, y: number, targetX: number, targetY: number, isGold?: boolean): void } {
  const magnets: FlyingMagnet[] = Array.from({ length: MAX_FLYING_MAGNETS }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, vRot: 0, life: 0, maxLife: 1.0, isGold: false,
  }));
  let cursor = 0;
  const spawn = (x: number, y: number, targetX: number, targetY: number, isGold = false) => {
    const m = magnets[cursor];
    cursor = (cursor + 1) % MAX_FLYING_MAGNETS;
    m.active = true;
    m.x = x;
    m.y = y;
    m.z = 24;
    const flightDuration = 0.55;
    m.vx = (targetX - x) / flightDuration;
    m.vy = (targetY - y) / flightDuration;
    m.vz = 190;
    m.rot = Math.random() * Math.PI;
    m.vRot = (Math.random() - 0.5) * 8;
    m.life = flightDuration;
    m.maxLife = flightDuration;
    m.isGold = isGold;
  };
  return { magnets, spawn };
}
