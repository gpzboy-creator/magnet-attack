import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_ZONE_EFFECTS,
  DEFAULT_BOARD_POS,
  canPlaceBoardAt,
  computeBoardDropPos,
  createMagnetBoardState,
  evaluateBoardPlacement,
  scaleBoardScore,
} from './magnetBoardPlacement.ts';
import type { FloorObstacle } from './rules.ts';

test('default board position next to DJ stage is in the ideal zone', () => {
  const b = createMagnetBoardState();
  assert.equal(b.x, DEFAULT_BOARD_POS.x);
  assert.equal(b.y, DEFAULT_BOARD_POS.y);
  assert.equal(b.carried, false);
  assert.equal(evaluateBoardPlacement(b.x, b.y), 'ideal');
});

test('evaluateBoardPlacement classifies too_close, ideal, and too_far by dance floor distance', () => {
  assert.equal(evaluateBoardPlacement(0, 0), 'too_close');
  assert.equal(evaluateBoardPlacement(96, -22), 'too_close');
  assert.equal(evaluateBoardPlacement(171, 0), 'too_close');
  assert.equal(evaluateBoardPlacement(172, 0), 'ideal');
  assert.equal(evaluateBoardPlacement(0, -210), 'ideal');
  assert.equal(evaluateBoardPlacement(245, 0), 'ideal');
  assert.equal(evaluateBoardPlacement(246, 0), 'too_far');
  assert.equal(evaluateBoardPlacement(260, -240), 'too_far');
});

test('canPlaceBoardAt rejects outside hall and obstacle overlaps, allows open floor', () => {
  const obstacles: FloorObstacle[] = [
    { kind: 'circle', x: 100, y: 100, r: 26 },
    { kind: 'box', minX: -152, maxX: -40, minY: -300, maxY: -200 },
  ];

  // Clear spot next to DJ stage
  assert.equal(canPlaceBoardAt(12, -208, obstacles), true);
  // Overlapping DJ stage box
  assert.equal(canPlaceBoardAt(-80, -220, obstacles), false);
  // Just touching DJ stage clearance
  assert.equal(canPlaceBoardAt(-30, -220, obstacles), false);
  // Overlapping banquet table circle
  assert.equal(canPlaceBoardAt(115, 100, obstacles), false);
  // Outside hall wall
  assert.equal(canPlaceBoardAt(380, 0, obstacles), false);
});

test('computeBoardDropPos places the board ahead of the photographer along normalized aim', () => {
  const right = computeBoardDropPos(10, 20, 5, 0);
  assert.equal(right.x, 34);
  assert.equal(right.y, 20);

  // Zero aim falls back to +y (facing down-left / front)
  const fallback = computeBoardDropPos(10, 20, 0, 0);
  assert.equal(fallback.x, 10);
  assert.equal(fallback.y, 44);
});

test('scaleBoardScore rewards ideal placement and penalizes too_close and too_far', () => {
  assert.equal(scaleBoardScore(200, 'ideal'), 230);
  assert.equal(scaleBoardScore(200, 'too_close'), 140);
  assert.equal(scaleBoardScore(200, 'too_far'), 150);
  assert.ok(BOARD_ZONE_EFFECTS.too_far.guestNoticeIntervalSec > BOARD_ZONE_EFFECTS.ideal.guestNoticeIntervalSec * 2);
});
