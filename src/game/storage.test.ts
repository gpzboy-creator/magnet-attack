import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SAVED_DATA,
  STORAGE_KEY,
  loadSavedData,
  recordRunResult,
  saveSavedData,
  type StorageLike,
} from './storage.ts';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('loadSavedData returns defaults when empty or corrupted', () => {
  const mem = memoryStorage();
  assert.deepEqual(loadSavedData(mem), DEFAULT_SAVED_DATA);

  mem.setItem(STORAGE_KEY, '{not valid json');
  assert.deepEqual(loadSavedData(mem), DEFAULT_SAVED_DATA);
});

test('saveSavedData merges patches and clamps out-of-range values', () => {
  const mem = memoryStorage();
  saveSavedData({ muted: true, photographerScale: 9.9, mobileControlsOverride: true }, mem);
  const loaded = loadSavedData(mem);
  assert.equal(loaded.muted, true);
  assert.equal(loaded.photographerScale, 2.4);
  assert.equal(loaded.mobileControlsOverride, true);
  assert.equal(loaded.bestScore, 0);

  saveSavedData({ photographerScale: 0.1 }, mem);
  assert.equal(loadSavedData(mem).photographerScale, 0.6);
  assert.equal(loadSavedData(mem).muted, true, 'unspecified fields are preserved');
});

test('recordRunResult keeps the highest score and stars across runs', () => {
  const mem = memoryStorage();
  recordRunResult(1450.4, 2, mem);
  assert.equal(loadSavedData(mem).bestScore, 1450);
  assert.equal(loadSavedData(mem).bestStars, 2);

  // A lower run must not overwrite the record
  recordRunResult(900, 1, mem);
  assert.equal(loadSavedData(mem).bestScore, 1450);
  assert.equal(loadSavedData(mem).bestStars, 2);

  // Higher stars with lower score still updates stars
  recordRunResult(1200, 3, mem);
  assert.equal(loadSavedData(mem).bestScore, 1450);
  assert.equal(loadSavedData(mem).bestStars, 3);
});

test('storage errors (e.g. private mode / quota) never throw', () => {
  const broken: StorageLike = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.deepEqual(loadSavedData(broken), DEFAULT_SAVED_DATA);
  assert.doesNotThrow(() => saveSavedData({ muted: true }, broken));
});
