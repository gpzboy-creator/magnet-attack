/**
 * Safe localStorage persistence for player progress (best score & stars) and settings.
 * Pure & testable: accepts an optional StorageLike object, defaulting to window.localStorage.
 */

export const STORAGE_KEY = 'magnet-attack:v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SavedData {
  bestScore: number;
  bestStars: number;
  muted: boolean;
  photographerScale: number;
  mobileControlsOverride: boolean | null;
}

export const DEFAULT_SAVED_DATA: SavedData = {
  bestScore: 0,
  bestStars: 0,
  muted: false,
  photographerScale: 1.25,
  mobileControlsOverride: null,
};

function defaultStorage(): StorageLike | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
}

function clampScale(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Number(Math.max(0.6, Math.min(2.4, v)).toFixed(2));
}

function clampNonNegInt(v: unknown, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(max, Math.round(v)));
}

export function loadSavedData(storage: StorageLike | null = defaultStorage()): SavedData {
  if (!storage) return { ...DEFAULT_SAVED_DATA };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVED_DATA };
    const parsed = JSON.parse(raw) as Partial<SavedData> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SAVED_DATA };
    return {
      bestScore: clampNonNegInt(parsed.bestScore, 10_000_000, DEFAULT_SAVED_DATA.bestScore),
      bestStars: clampNonNegInt(parsed.bestStars, 3, DEFAULT_SAVED_DATA.bestStars),
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SAVED_DATA.muted,
      photographerScale: clampScale(parsed.photographerScale, DEFAULT_SAVED_DATA.photographerScale),
      mobileControlsOverride:
        typeof parsed.mobileControlsOverride === 'boolean' || parsed.mobileControlsOverride === null
          ? parsed.mobileControlsOverride
          : DEFAULT_SAVED_DATA.mobileControlsOverride,
    };
  } catch {
    return { ...DEFAULT_SAVED_DATA };
  }
}

export function saveSavedData(
  patch: Partial<SavedData>,
  storage: StorageLike | null = defaultStorage()
): SavedData {
  const current = loadSavedData(storage);
  const next: SavedData = {
    bestScore:
      patch.bestScore !== undefined
        ? clampNonNegInt(patch.bestScore, 10_000_000, current.bestScore)
        : current.bestScore,
    bestStars:
      patch.bestStars !== undefined
        ? clampNonNegInt(patch.bestStars, 3, current.bestStars)
        : current.bestStars,
    muted: typeof patch.muted === 'boolean' ? patch.muted : current.muted,
    photographerScale:
      patch.photographerScale !== undefined
        ? clampScale(patch.photographerScale, current.photographerScale)
        : current.photographerScale,
    mobileControlsOverride:
      patch.mobileControlsOverride !== undefined
        ? patch.mobileControlsOverride
        : current.mobileControlsOverride,
  };
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}

export function recordRunResult(
  score: number,
  stars: number,
  storage: StorageLike | null = defaultStorage()
): SavedData {
  const current = loadSavedData(storage);
  return saveSavedData(
    {
      bestScore: Math.max(current.bestScore, Math.round(score)),
      bestStars: Math.max(current.bestStars, Math.round(stars)),
    },
    storage
  );
}
