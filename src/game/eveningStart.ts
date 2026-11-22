/**
 * Where the photographer stands when the evening starts (moved out of IsoArenaCanvas.tsx).
 * Debug: ?spawn=parking | dj | x,y starts the photographer there (for checking art) and exposes
 * window.__player to test scripts.
 */

import { PHOTO_SPOT, PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';

export function eveningStartSpot(search: string): { x: number; y: number; debug: boolean } {
  let x = PHOTO_SPOT.x - 60;
  let y = PHOTO_SPOT.y + 40;
  const spawn = new URLSearchParams(search).get('spawn');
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
