import test from 'node:test';
import assert from 'node:assert/strict';
import { hudSnapshotEquals, type ComparableHudSnapshot } from './hudSync.ts';

function baseHud(): ComparableHudSnapshot {
  return {
    hp: 90,
    maxHp: 100,
    ghostHp: 90,
    dashCharge: 1,
    score: 500,
    leads: 2,
    supplies: { sheets: 10, toner: 70, jammed: false, carrying: false },
    naggingGuests: 0,
    bestScore: 500,
    combo: 0,
    wave: 1,
    magnetsPrinted: 0,
    targetMagnets: 0,
    canPromise: false,
    trackTimeSec: 120,
    photosInCamera: 0,
    photosOnComputer: 0,
    photosTransferring: 0,
    transferRemainingSec: 0,
    uncutSheetsAtStation: 0,
    cutMagnetsInHand: 0,
    availableMagnetsOnBoard: 0,
    selectedFrame: 'gold',
    upgradeLevels: { turbo_station: 0, pro_sdcard: 0, sneakers: 0 },
    crowdStats: {
      dancerCount: 10,
      recruitingCount: 0,
      seatedCount: 10,
      dancerPct: 50,
      isWarningZone: false,
      statusHe: 'רחבה פעילה',
    },
    vipEvent: null,
    weaponMode: 'pulse',
  };
}

test('hudSnapshotEquals returns true for cloned snapshots with identical displayed values', () => {
  const a = baseHud();
  const b = {
    ...baseHud(),
    supplies: { ...a.supplies! },
    upgradeLevels: { ...a.upgradeLevels! },
    crowdStats: { ...a.crowdStats! },
  };
  assert.equal(hudSnapshotEquals(a, b), true);
});

test('hudSnapshotEquals detects changes in top-level and nested HUD fields', () => {
  const a = baseHud();
  assert.equal(hudSnapshotEquals(a, { ...baseHud(), canPromise: true }), false);
  assert.equal(hudSnapshotEquals(a, { ...baseHud(), photosInCamera: 1 }), false);
  // A new stage changes the music even when nothing else on screen changed.
  assert.equal(hudSnapshotEquals({ ...a, musicPhase: 'dancing' }, { ...baseHud(), musicPhase: 'dinner' }), false);
  assert.equal(
    hudSnapshotEquals(a, { ...baseHud(), supplies: { ...a.supplies!, jammed: true } }),
    false
  );
  assert.equal(
    hudSnapshotEquals(a, { ...baseHud(), upgradeLevels: { ...a.upgradeLevels!, sneakers: 1 } }),
    false
  );
  assert.equal(
    hudSnapshotEquals(a, {
      ...baseHud(),
      vipEvent: { id: 1, kind: 'first_dance', remainingSec: 8, photosCaptured: 0, requiredPhotos: 3 },
    }),
    false
  );
});

test('hudSnapshotEquals sees the power plug and the printer boot countdown (whole seconds) change', async () => {
  const { hudSnapshotEquals } = await import('./hudSync.ts');
  const a = { ...baseHud(), powerDisconnected: false, printerBootSec: 7.6 };
  assert.equal(hudSnapshotEquals(a, { ...a, printerBootSec: 7.2 }), true, 'same whole second');
  assert.equal(hudSnapshotEquals(a, { ...a, printerBootSec: 6.9 }), false);
  assert.equal(hudSnapshotEquals(a, { ...a, powerDisconnected: true }), false);
});
