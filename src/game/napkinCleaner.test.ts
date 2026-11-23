import test from 'node:test';
import assert from 'node:assert/strict';
import { createNapkinCleaner, dropWaiterSpill, stepNapkinCleaner } from './napkinCleaner.ts';
import { DJ_NAPKINS, spawnNapkins, stepNapkins } from './djNapkins.ts';

function seeded(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('napkins stay on the dance floor during dancing and get swept during the dinner break', () => {
  const c = createNapkinCleaner();
  let napkins = spawnNapkins({ x: 0, y: 0 }, seeded(3));
  for (let t = 0; t < DJ_NAPKINS.flightMaxSec + 0.5; t += 0.1) {
    napkins = stepNapkins(napkins, 0.1);
  }

  // During dancing (before restroom cooldown), cleaner stays offstage so napkins remain on floor
  for (let i = 0; i < 100; i++) stepNapkinCleaner(c, napkins, 'dancing', 0.1);
  assert.equal(c.mode, 'offstage');
  assert.equal(napkins.length, DJ_NAPKINS.napkinsPerThrow);

  // Dinner starts -> cleaner enters, sweeps all napkins, and returns offstage
  stepNapkinCleaner(c, napkins, 'dinner', 0.1);
  assert.equal(c.mode, 'entering');
  assert.equal(c.task, 'dinner_napkins');

  for (let i = 0; i < 600 && (c.mode as string) !== 'offstage'; i++) {
    stepNapkinCleaner(c, napkins, 'dinner', 0.1);
  }
  assert.equal(napkins.length, 0);
  assert.equal(c.sweptCount, DJ_NAPKINS.napkinsPerThrow);
  assert.equal(c.mode, 'offstage');
});

test('dropped waiter tray spill dispatches the cleaner immediately and gets mopped up', () => {
  const c = createNapkinCleaner();
  dropWaiterSpill(c, 50, 40, 'champagne');
  assert.equal(c.spills.length, 1);

  stepNapkinCleaner(c, [], 'dancing', 0.1);
  assert.equal(c.mode, 'entering');
  assert.equal(c.task, 'spill');

  for (let i = 0; i < 500 && (c.mode as string) !== 'offstage'; i++) {
    stepNapkinCleaner(c, [], 'dancing', 0.1);
  }
  assert.equal(c.spills.length, 0);
  assert.equal(c.spillsCleaned, 1);
  assert.equal(c.mode, 'offstage');
});

test('cleaner periodically cleans the restrooms when cooldown expires', () => {
  const c = createNapkinCleaner();
  c.restroomCleanCooldown = 0;

  stepNapkinCleaner(c, [], 'dancing', 0.1);
  assert.equal(c.mode, 'entering');
  assert.equal(c.task, 'restroom');

  for (let i = 0; i < 800 && (c.mode as string) !== 'offstage'; i++) {
    stepNapkinCleaner(c, [], 'dancing', 0.1);
  }
  assert.equal(c.restroomsCleaned, 1);
  assert.equal(c.mode, 'offstage');
  assert.ok(c.restroomCleanCooldown > 0);
});
