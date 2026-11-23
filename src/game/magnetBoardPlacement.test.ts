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
  stepBoardDanceInterference,
  tryToggleCarryBoard,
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

test('scaleBoardScore rewards ideal placement and penalizes too_close and too_far; too_far stops autonomous visits', () => {
  assert.equal(scaleBoardScore(200, 'ideal'), 230);
  assert.equal(scaleBoardScore(200, 'too_close'), 140);
  assert.equal(scaleBoardScore(200, 'too_far'), 150);
  assert.equal(BOARD_ZONE_EFFECTS.too_far.guestNoticeIntervalSec, null);
  assert.equal(BOARD_ZONE_EFFECTS.ideal.guestNoticeIntervalSec, 3.0);
});

test('tryToggleCarryBoard picks up when near and places when spot is clear, rejects blocked spots', () => {
  const board = createMagnetBoardState();
  const obstacles: FloorObstacle[] = [{ kind: 'box', minX: -152, maxX: -40, minY: -300, maxY: -200 }];

  // Too far to pick up
  assert.equal(
    tryToggleCarryBoard(board, { x: 0, y: 0, isNearBoard: false, isSeatedAtStation: false, atCutter: false }, 0, 1, obstacles).ok,
    false
  );
  // Pick up when near
  const pick = tryToggleCarryBoard(board, { x: 12, y: -190, isNearBoard: true, isSeatedAtStation: false, atCutter: false }, 0, 1, obstacles);
  assert.equal(pick.ok, true);
  assert.equal(pick.action, 'picked_up');
  assert.equal(board.carried, true);

  // Blocked drop onto DJ stage fails and keeps carrying
  const blocked = tryToggleCarryBoard(board, { x: -80, y: -220, isNearBoard: false, isSeatedAtStation: false, atCutter: false }, 0, 1, obstacles);
  assert.equal(blocked.ok, false);
  assert.equal(board.carried, true);

  // Clear drop in ideal zone succeeds with neutral feedback (no explicit tip)
  const placed = tryToggleCarryBoard(board, { x: 180, y: 0, isNearBoard: false, isSeatedAtStation: false, atCutter: false }, 1, 0, obstacles);
  assert.equal(placed.ok, true);
  assert.equal(placed.action, 'placed');
  assert.equal(placed.zone, 'ideal');
  assert.equal(board.carried, false);
  assert.equal(board.x, 204);
  assert.equal(board.y, 0);
});

test('stepBoardDanceInterference penalizes too_close and emits subtle bubble when too_far with uncollected magnets', () => {
  const board = createMagnetBoardState();
  board.x = 20;
  board.y = 10; // too_close (dist ≈ 22)
  const dancer = { x: 35, y: 15, guestActivity: 'dancing', speechBubbleText: null as string | null };

  // Not dancing -> no penalty
  assert.equal(stepBoardDanceInterference(board, [dancer], false, 0.5), null);

  // Dancing -> triggers penalty and starts cooldown
  const hit = stepBoardDanceInterference(board, [dancer], true, 0.5);
  assert.ok(hit !== null);
  assert.equal(hit.guest, dancer);
  assert.ok(hit.scorePenalty > 0);
  assert.ok(board.interferenceCooldown > 0);

  // Immediately next frame -> still on cooldown
  assert.equal(stepBoardDanceInterference(board, [dancer], true, 0.1), null);

  // Too far with magnets on board -> subtle guest bubble without direct penalty
  board.x = 280;
  board.y = 0;
  board.interferenceCooldown = 0;
  const farHint = stepBoardDanceInterference(board, [dancer], true, 0.5, 3);
  assert.ok(farHint !== null);
  assert.equal(farHint.scorePenalty, 0);
  assert.ok(farHint.bubbleHe.includes('לוח המגנטים'));
});
