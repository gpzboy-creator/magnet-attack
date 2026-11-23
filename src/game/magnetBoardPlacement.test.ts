import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_ZONE_EFFECTS,
  DEFAULT_BOARD_POS,
  computeBoardDropPos,
  createMagnetBoardState,
  evaluateBoardPlacement,
  findBoardPlacementBlockReason,
  scaleBoardScore,
  stepBoardDanceInterference,
  tryToggleCarryBoard,
} from './magnetBoardPlacement.ts';
import { HALL_BAR } from './hallLayout.ts';

test('default board position next to DJ stage is in the ideal zone', () => {
  const b = createMagnetBoardState();
  assert.equal(b.x, DEFAULT_BOARD_POS.x);
  assert.equal(b.y, DEFAULT_BOARD_POS.y);
  assert.equal(b.carried, false);
  assert.equal(evaluateBoardPlacement(b.x, b.y), 'ideal');
  assert.equal(findBoardPlacementBlockReason(b.x, b.y), null);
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

test('tryToggleCarryBoard picks up when near, blocks placement near the bar/props, and allows valid open spots', () => {
  const board = createMagnetBoardState();

  // Too far to pick up
  assert.equal(
    tryToggleCarryBoard(board, { x: 0, y: 0, isNearBoard: false, isSeatedAtStation: false, atCutter: false }, 0, 1).ok,
    false
  );
  // Pick up when near
  const pick = tryToggleCarryBoard(board, { x: 12, y: -190, isNearBoard: true, isSeatedAtStation: false, atCutter: false }, 0, 1);
  assert.equal(pick.ok, true);
  assert.equal(pick.action, 'picked_up');
  assert.equal(board.carried, true);

  // Refused right next to the hall bar (would hide bartenders/drinks)
  const nearBar = tryToggleCarryBoard(
    board,
    { x: HALL_BAR.center.x + 20, y: HALL_BAR.center.y, isNearBoard: false, isSeatedAtStation: false, atCutter: false },
    1,
    0
  );
  assert.equal(nearBar.ok, false);
  assert.equal(board.carried, true, 'board stays carried when placement is blocked');

  // Allowed in an open spot (evaluates as too_far)
  const placedFar = tryToggleCarryBoard(board, { x: 520, y: 120, isNearBoard: false, isSeatedAtStation: false, atCutter: false }, 1, 0);
  assert.equal(placedFar.ok, true);
  assert.equal(placedFar.action, 'placed');
  assert.equal(placedFar.zone, 'too_far');
  assert.equal(board.carried, false);
  assert.equal(board.x, 544);
  assert.equal(board.y, 120);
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
