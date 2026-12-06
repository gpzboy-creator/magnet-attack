import test from 'node:test';
import assert from 'node:assert/strict';
import { getWalkFrameIndex, pickMoveFrame, WALK_CYCLE_UNITS, WALK_FRAMES } from './photographerWalk.ts';

test('walk frame follows the distance walked and loops every cycle', () => {
  assert.equal(getWalkFrameIndex(0), 0);
  assert.equal(getWalkFrameIndex(WALK_CYCLE_UNITS / WALK_FRAMES + 0.1), 1);
  assert.equal(getWalkFrameIndex(WALK_CYCLE_UNITS - 0.1), WALK_FRAMES - 1);
  assert.equal(getWalkFrameIndex(WALK_CYCLE_UNITS + 0.1), 0);
  assert.equal(getWalkFrameIndex(-5), 0);
});

test('pickMoveFrame: walk frames while walking, idle frames standing, nothing when not loaded', () => {
  const canvas = {} as HTMLCanvasElement;
  const f = (n: number) => ({ x: n, y: 0, width: 10, height: 10, anchorX: 0.5, anchorY: 1 });
  const sheet = (n: number) => ({ canvas, frames: { S: Array.from({ length: n }, (_, i) => f(i)) } });
  const sheets = { shoot: null, idle: sheet(9), walk: sheet(8) };
  assert.equal(pickMoveFrame(sheets, 'walk_2', 'S', 0, WALK_CYCLE_UNITS / 2 + 0.1)?.frame.x, 4);
  assert.equal(pickMoveFrame(sheets, 'idle', 'S', 0, 999)?.frame.x, 0);
  assert.equal(pickMoveFrame(sheets, 'walk_1', 'N', 0, 0), null, 'direction not in the sheet');
  assert.equal(pickMoveFrame({ shoot: null, idle: null, walk: null }, 'walk_1', 'S', 0, 0), null);
  assert.equal(pickMoveFrame(sheets, 'shoot', 'S', 0, 0), null);
});
