/**
 * Photographer "at rest" animation (PixelLab, 9 frames per direction): breathing while standing still.
 *
 * Sheet: tools/make_photographer_idle.py → public/assets/aistudio/photographer-idle-v2.png
 * (S: Shahar's PixelLab export; the other 7 from tools/pixellab_idle_animate.py, same prompt)
 * Same layout and registration as the shoot sheet (photographerShoot.ts). Frame 0 is exactly the
 * standing frame of the walk sheet in every direction, so stopping and starting never jumps.
 */
import type { IsoDirection } from './spriteExtractor.ts';
import { loadPhotographerSheet, SHOOT_FRAMES_PER_DIR, type ShootSheet } from './photographerShoot.ts';

const BASE = import.meta.env?.BASE_URL ?? '/';
export const IDLE_SHEET_URL = `${BASE}assets/aistudio/photographer-idle-v2.png`;

/** Directions that have an idle animation in the sheet (all 8 since 5.12). */
export const IDLE_DIRECTIONS: ReadonlySet<IsoDirection> = new Set<IsoDirection>(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);

/** Seconds per frame: 9 frames ≈ 1.4 s per calm breath. */
export const IDLE_FRAME_SEC = 0.16;

export const hasIdleAnimation = (dir: IsoDirection): boolean => IDLE_DIRECTIONS.has(dir);

/** Which frame to show after standing still `idleTime` seconds (starts at frame 0 = the standing pose). */
export function getIdleFrameIndex(idleTime: number): number {
  return Math.floor(Math.max(0, idleTime) / IDLE_FRAME_SEC) % SHOOT_FRAMES_PER_DIR;
}

export const loadIdleSheet = (url: string = IDLE_SHEET_URL): Promise<ShootSheet | null> =>
  loadPhotographerSheet(url, hasIdleAnimation);
