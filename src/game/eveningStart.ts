/**
 * Where the photographer stands when the evening starts (moved out of IsoArenaCanvas.tsx): by the
 * couple's car for the couple shoot, or by the photo wall when ?phase= skips ahead.
 * Debug: ?spawn=parking | dj | x,y starts the photographer there (for checking art) and exposes
 * window.__player to test scripts.
 */

import { PHOTO_SPOT, PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';
import { COUPLE_SHOOT_PLAYER_START } from './coupleShoot.ts';

export function eveningStartSpot(search: string): { x: number; y: number; debug: boolean } {
  const params = new URLSearchParams(search);
  const skipAhead = params.has('phase') && params.get('phase') !== 'couple_shoot';
  let x = skipAhead ? PHOTO_SPOT.x - 60 : COUPLE_SHOOT_PLAYER_START.x;
  let y = skipAhead ? PHOTO_SPOT.y + 40 : COUPLE_SHOOT_PLAYER_START.y;
  const spawn = params.get('spawn');
  if (spawn === 'parking') {
    x = PLAYER_CAR_TRUNK_SPOT.x;
    y = PLAYER_CAR_TRUNK_SPOT.y + 30;
  } else if (spawn === 'dj') {
    x = -40;
    y = -170;
  }
  if (spawn && /^-?\d+,-?\d+$/.test(spawn)) [x, y] = spawn.split(',').map(Number);
  return { x, y, debug: Boolean(spawn) };
}
