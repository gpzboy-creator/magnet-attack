import test from 'node:test';
import assert from 'node:assert/strict';
import { CLEANER, createNapkinCleaner, stepNapkinCleaner } from './napkinCleaner.ts';
import { DJ_NAPKINS, spawnNapkins, stepNapkins } from './djNapkins.ts';

function seeded(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('cleaner stays offstage when no napkins have landed', () => {
  const c = createNapkinCleaner();
  for (let i = 0; i < 100; i++) stepNapkinCleaner(c, [], 0.2);
  assert.equal(c.mode, 'offstage');
});

test('cleaner enters after napkins land, sweeps all of them up, and returns offstage', () => {
  const c = createNapkinCleaner();
  let napkins = spawnNapkins({ x: 0, y: 0 }, seeded(3));
  // Land all napkins
  for (let t = 0; t < DJ_NAPKINS.flightMaxSec + 0.5; t += 0.1) {
    napkins = stepNapkins(napkins, 0.1);
  }
  assert.equal(napkins.length, DJ_NAPKINS.napkinsPerThrow);

  // Wait for dispatch delay
  stepNapkinCleaner(c, napkins, CLEANER.dispatchDelaySec + 0.1);
  assert.equal(c.mode, 'entering');

  // Step until cleaner sweeps everything and returns offstage
  let sawSweeping = false;
  for (let i = 0; i < 600; i++) {
    stepNapkinCleaner(c, napkins, 0.1);
    if ((c.mode as string) === 'sweeping') sawSweeping = true;
    if (sawSweeping && (c.mode as string) === 'offstage') break;
  }

  assert.equal(sawSweeping, true);
  assert.equal(napkins.length, 0);
  assert.equal(c.sweptCount, DJ_NAPKINS.napkinsPerThrow);
  assert.equal(c.mode, 'offstage');
});
