import test from 'node:test';
import assert from 'node:assert/strict';
import { getIdleFrameIndex, hasIdleAnimation, IDLE_FRAME_SEC } from './photographerIdle.ts';

test('idle animation starts on frame 0 (the standing pose) and loops through 9 frames', () => {
  assert.equal(getIdleFrameIndex(0), 0);
  assert.equal(getIdleFrameIndex(IDLE_FRAME_SEC * 1.5), 1);
  assert.equal(getIdleFrameIndex(IDLE_FRAME_SEC * 8.5), 8);
  assert.equal(getIdleFrameIndex(IDLE_FRAME_SEC * 9.5), 0, 'loops');
  assert.equal(getIdleFrameIndex(-1), 0);
});

test('idle animation exists in all 8 directions', () => {
  for (const d of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const) assert.equal(hasIdleAnimation(d), true, d);
});
