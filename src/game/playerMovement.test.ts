import test from 'node:test';
import assert from 'node:assert/strict';
import {
  angleToIsoDirectionWithHysteresis,
  computeCameraTarget,
  constrainToWalkable,
  findSoftAutoAimAngle,
  insideHallFloor,
  resolvePhotographerFacing,
  settlePosition,
} from './playerMovement.ts';

// two rooms joined by a doorway: x < 100 everywhere, and x 100..200 only for y in 40..60
const walkable = (x: number, y: number) => x >= 0 && y >= 0 && y <= 100 && (x < 100 || (x <= 200 && y >= 40 && y <= 60));
const door = (x: number) => (x >= 96 && x < 100 ? 50 : null);

test('free walking is untouched', () => {
  assert.deepEqual(constrainToWalkable({ x: 10, y: 10 }, { x: 12, y: 11 }, walkable, door, 5), { x: 12, y: 11 });
});

test('slides along a wall instead of stopping', () => {
  assert.deepEqual(constrainToWalkable({ x: 98, y: 20 }, { x: 102, y: 22 }, walkable, () => null, 5), { x: 98, y: 22 });
});

test('pushing into the wall next to a doorway steps toward the opening, never jumps', () => {
  const p = constrainToWalkable({ x: 99, y: 30 }, { x: 103, y: 30 }, walkable, door, 5);
  assert.deepEqual(p, { x: 99, y: 35 });
});

test('starting off the walkable ground returns null (no teleport to the hall edge)', () => {
  assert.equal(constrainToWalkable({ x: 150, y: 10 }, { x: 152, y: 10 }, walkable, door, 5), null);
});

test('a furniture push that lands off the ground is ignored; the last safe spot is the final fallback', () => {
  const safe = { x: 50, y: 50 };
  assert.deepEqual(settlePosition({ x: 90, y: 90 }, { x: 90, y: 105 }, safe, walkable), { x: 90, y: 90 });
  assert.deepEqual(settlePosition(null, { x: 150, y: 10 }, safe, walkable), safe);
  assert.deepEqual(settlePosition({ x: 20, y: 20 }, { x: 21, y: 20 }, safe, walkable), { x: 21, y: 20 });
});

test('the whole hall floor is walkable, corners included (no invisible circle)', () => {
  for (const [x, y] of [[420, 420], [-420, 420], [420, -420], [-420, -420], [0, 425], [380, 300]]) assert.ok(insideHallFloor(x, y), `${x},${y}`);
  assert.ok(!insideHallFloor(445, 0));
});

test('direction hysteresis prevents flickering at 45-degree joystick boundaries', () => {
  // Center of E is 0 rad; boundary to SE is +PI/8 (~0.393 rad). Slightly past boundary stays E.
  assert.equal(angleToIsoDirectionWithHysteresis(0.45, 'E'), 'E');
  // Clearly turned toward SE (0.75 rad) switches cleanly to SE.
  assert.equal(angleToIsoDirectionWithHysteresis(0.75, 'E'), 'SE');
});

test('stopping on mobile touch keeps the walking direction instead of snapping to last tap point', () => {
  const res = resolvePhotographerFacing({
    isSeated: false,
    wantsShoot: false,
    isMoving: false,
    moveScreenAngle: 0,
    mouseDown: false,
    pointerAimActive: false,
    virtualShooting: false,
    pointerAimAngle: 0, // E (stale right-side screen point)
    currentDir: 'SW',
  });
  assert.equal(res.direction, 'SW');

  // With an active desktop mouse pointer, standing still still faces the cursor
  const mouseRes = resolvePhotographerFacing({
    isSeated: false,
    wantsShoot: false,
    isMoving: false,
    moveScreenAngle: 0,
    mouseDown: false,
    pointerAimActive: true,
    virtualShooting: false,
    pointerAimAngle: 0,
    currentDir: 'SW',
  });
  assert.equal(mouseRes.direction, 'E');
});

test('computeCameraTarget shifts slightly ahead of movement velocity and settles when stopped', () => {
  const still = computeCameraTarget(600, 200, 0, 0);
  const movingEast = computeCameraTarget(600, 200, 150, -150); // screen-right in iso
  assert.ok(movingEast.x > still.x + 15, 'camera looks ahead in screen-right direction');
});

test('findSoftAutoAimAngle snaps to a nearby forward target and ignores distant rear targets', () => {
  // Facing screen-right (angle 0); target at (+80, -80) is directly screen-right (dist ~113)
  const forward = findSoftAutoAimAngle(0, 0, 0, 200, [{ x: 80, y: -80, unphotographed: true }]);
  assert.ok(forward !== null && Math.abs(forward) < 0.05);

  // Target far behind (screen-left at -120, +120, dist ~170 > 95) is ignored
  const behind = findSoftAutoAimAngle(0, 0, 0, 200, [{ x: -120, y: 120 }]);
  assert.equal(behind, null);

  // VIP / photo-requesting target takes priority over an already-photographed regular guest at similar range
  const chosen = findSoftAutoAimAngle(0, 0, 0, 200, [
    { x: 90, y: -60, unphotographed: false },
    { x: 95, y: -95, isVip: true },
  ]);
  assert.ok(chosen !== null && Math.abs(chosen) < 0.05, 'prefers the VIP target');
});

test('hasLineOfSight blocks shots across solid walls and allows shots through open doorways', async () => {
  const { hasLineOfSight } = await import('./playerMovement.ts');
  // Two rooms separated by a solid wall at x in (100, 120), with an open doorway at y in (40, 80)
  const isOpen = (x: number, y: number) => !(x > 100 && x < 120 && (y < 40 || y > 80));
  assert.equal(hasLineOfSight({ x: 50, y: 10 }, { x: 160, y: 10 }, isOpen), false, 'blocked by wall');
  assert.equal(hasLineOfSight({ x: 50, y: 60 }, { x: 160, y: 60 }, isOpen), true, 'clear through doorway');
  assert.equal(hasLineOfSight({ x: 20, y: 20 }, { x: 80, y: 90 }, isOpen), true, 'clear inside same room');
});
