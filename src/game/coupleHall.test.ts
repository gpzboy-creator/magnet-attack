import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoupleHall } from './coupleHall.ts';
import type { WeddingGuestActor } from './guestActor.ts';
import { SUITE_SPOTS } from './venueRooms.ts';

const makeCoupleMember = (id: number): WeddingGuestActor => ({
  id,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  homeX: 0,
  homeY: 0,
  direction: 'S',
  archetype: 'swarmer',
  role: 'dancer',
  guestType: id === 1 ? 'bride' : 'groom',
  dancePhase: 0,
  danceTempo: 1,
  danceMove: 'bounce',
  strideDist: 0,
  hitFlashTimer: 0,
  celebrateTimer: 0,
  photoCount: 0,
  wantsPhotoTimer: 0,
  speechBubbleText: null,
  poseTimer: 0,
  isSeated: false,
} as WeddingGuestActor);

test('during dinner, bride & groom visit the banquet tables and then walk to the bridal suite, returning for dancing2', () => {
  const couple = [makeCoupleMember(1), makeCoupleMember(2)];
  const hall = createCoupleHall();

  // Enter dinner -> starts visiting tables
  hall.update(couple, 0.1, { phase: 'dinner', vipEvent: null }, { x: 0, y: 0 });
  assert.equal(hall.dinnerStage, 'tables');

  // Step through dinner until they finish tables and reach the bridal suite
  let sawToSuite = false;
  for (let i = 0; i < 600 && (hall.dinnerStage as string) !== 'in_suite'; i++) {
    hall.update(couple, 0.1, { phase: 'dinner', vipEvent: null }, { x: 0, y: 0 });
    if ((hall.dinnerStage as string) === 'to_suite') sawToSuite = true;
  }
  assert.equal(sawToSuite, true);
  assert.equal(hall.dinnerStage as string, 'in_suite');
  assert.ok(Math.hypot(couple[0].x - SUITE_SPOTS.bride.x, couple[0].y - SUITE_SPOTS.bride.y) < 10);

  // When dancing2 starts, they walk back out of the suite into the hall
  for (let i = 0; i < 300; i++) {
    hall.update(couple, 0.1, { phase: 'dancing2', vipEvent: null }, { x: 0, y: 0 });
  }
  assert.ok(couple[0].x < 440, 'bride returned into the hall');
  assert.ok(couple[1].x < 440, 'groom returned into the hall');
});
