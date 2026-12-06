/**
 * Photographer walk cycle from the PixelLab character (5.12.2026): 8 frames in all 8 directions.
 *
 * Sheet: tools/make_photographer_pixellab_walk.py → public/assets/aistudio/photographer-walk-pl1.png
 * (shoot-sheet layout, 8 columns, the planted foot of every frame on the baseline). The frame follows
 * the distance walked, so the feet never slide: a faster photographer steps faster.
 */
import type { IsoDirection } from './spriteExtractor.ts';
import { loadPhotographerSheet, type ShootFrame, type ShootSheet } from './photographerShoot.ts';
import { getIdleFrameIndex } from './photographerIdle.ts';

const BASE = import.meta.env?.BASE_URL ?? '/';
export const WALK_SHEET_URL = `${BASE}assets/aistudio/photographer-walk-pl1.png`;

export const WALK_FRAMES = 8;
/** World units walked per full cycle (two steps). ~2.3 m: the photographer moves fast (205 u/s ≈ 2 cycles/s). */
export const WALK_CYCLE_UNITS = 104;

/** Which walk frame to show after walking `strideDist` world units. */
export function getWalkFrameIndex(strideDist: number): number {
  const perFrame = WALK_CYCLE_UNITS / WALK_FRAMES;
  return Math.floor(Math.max(0, strideDist) / perFrame) % WALK_FRAMES;
}

export const loadWalkSheet = (url: string = WALK_SHEET_URL): Promise<ShootSheet | null> =>
  loadPhotographerSheet(url, () => true, WALK_FRAMES);

export interface PhotographerSheets {
  shoot: ShootSheet | null;
  idle: ShootSheet | null;
  walk: ShootSheet | null;
}

/**
 * The PixelLab frame for walking or standing still, or null when that animation is not loaded (the game
 * then draws the old atlas frame). Taking a photo is chosen before this (photographerShoot.ts).
 */
export function pickMoveFrame(
  sheets: PhotographerSheets,
  animState: string,
  dir: IsoDirection,
  idleTime: number,
  strideDist: number
): { canvas: HTMLCanvasElement; frame: ShootFrame } | null {
  if (animState.startsWith('walk')) {
    const list = sheets.walk?.frames[dir];
    return list && sheets.walk ? { canvas: sheets.walk.canvas, frame: list[getWalkFrameIndex(strideDist)] ?? list[0] } : null;
  }
  if (animState === 'idle') {
    const list = sheets.idle?.frames[dir];
    return list && sheets.idle ? { canvas: sheets.idle.canvas, frame: list[getIdleFrameIndex(idleTime)] ?? list[0] } : null;
  }
  return null;
}
