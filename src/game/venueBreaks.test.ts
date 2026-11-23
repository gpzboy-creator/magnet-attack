import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURTYARD_AIR_SPOTS,
  HALL_TO_COURTYARD,
  HALL_TO_RESTROOM,
  breakProfileForJoy,
  canDjTakeRestroomBreak,
  createStaffBreaks,
  isGuestSmokingOutside,
  sendGuestOnBreak,
  stepStaffRestroomBreaks,
  updateGuestOnBreak,
  type BreakActor,
} from './venueBreaks.ts';
import { isWalkableOutside } from './venueOutside.ts';
import { HALL_LAYOUT } from './hallLayout.ts';

function makeGuest(id: number, overrides: Partial<BreakActor> = {}): BreakActor {
  return {
    id,
    x: 20,
    y: 20,
    direction: 'S',
    strideDist: 0,
    celebrateTimer: 0,
    wantsPhotoTimer: 0,
    speechBubbleText: null,
    guestActivity: 'dancing',
    isSmoker: id % 3 === 0,
    ...overrides,
  };
}

test('all restroom and courtyard break waypoints lie on walkable ground', () => {
  for (const p of [...HALL_TO_RESTROOM, ...HALL_TO_COURTYARD, ...COURTYARD_AIR_SPOTS]) {
    assert.ok(
      Math.hypot(p.x, p.y) <= HALL_LAYOUT.hallRadius || isWalkableOutside(p.x, p.y),
      `Expected (${p.x}, ${p.y}) to be walkable`
    );
  }
});

test('breakProfileForJoy reflects atmosphere: low joy sends more guests outside faster than high joy', () => {
  const high = breakProfileForJoy(85);
  const mid = breakProfileForJoy(55);
  const low = breakProfileForJoy(30);

  assert.equal(high.vibe, 'high');
  assert.equal(mid.vibe, 'medium');
  assert.equal(low.vibe, 'low');
  assert.ok(low.maxOutsideAir > mid.maxOutsideAir);
  assert.ok(mid.maxOutsideAir > high.maxOutsideAir);
  assert.ok(low.airDelaySec[0] < high.airDelaySec[0]);
});

test('sendGuestOnBreak respects capacity caps and keeps at least 4 guests inside', () => {
  const guests = Array.from({ length: 10 }, (_, i) => makeGuest(i + 1));

  // High joy allows at most 1 guest in restroom and 1 outside
  const r1 = sendGuestOnBreak(guests, 'restroom', 80, () => 0.1);
  assert.ok(r1 !== null);
  assert.equal(r1.breakState?.kind, 'restroom');
  assert.equal(sendGuestOnBreak(guests, 'restroom', 80, () => 0.1), null);

  // Low joy allows up to 4 guests outside for air/smoking
  const a1 = sendGuestOnBreak(guests, 'air', 30, () => 0.2);
  const a2 = sendGuestOnBreak(guests, 'air', 30, () => 0.2);
  const a3 = sendGuestOnBreak(guests, 'air', 30, () => 0.2);
  assert.ok(a1 && a2 && a3);
  assert.equal(guests.filter((g) => g.guestActivity === 'break').length, 4);
});

test('updateGuestOnBreak walks out, stays (smoking outside when smoker), and returns to original activity', () => {
  const guests = Array.from({ length: 8 }, (_, i) => makeGuest(i + 1, { isSmoker: true }));
  const g = sendGuestOnBreak(guests, 'air', 30, () => 0.1);
  assert.ok(g !== null);
  assert.equal(g.breakState?.kind, 'smoke');

  // Step until staying outside
  let sawSmokingOutside = false;
  for (let i = 0; i < 400; i++) {
    updateGuestOnBreak(g, 0.1);
    if (isGuestSmokingOutside(g)) {
      sawSmokingOutside = true;
      break;
    }
  }
  assert.equal(sawSmokingOutside, true);

  // Step until returned back inside
  for (let i = 0; i < 600 && g.guestActivity === 'break'; i++) {
    updateGuestOnBreak(g, 0.1);
  }
  assert.equal(g.guestActivity, 'dancing');
  assert.equal(g.breakState, undefined);
});

test('DJ only takes restroom breaks outside dancing & ceremony (hurries back if dancing starts); bartenders go 1 at a time', () => {
  assert.equal(canDjTakeRestroomBreak('dancing'), false);
  assert.equal(canDjTakeRestroomBreak('dancing2'), false);
  assert.equal(canDjTakeRestroomBreak('slow_dance'), false);
  assert.equal(canDjTakeRestroomBreak('ceremony'), false);
  assert.equal(canDjTakeRestroomBreak('dinner'), true);
  assert.equal(canDjTakeRestroomBreak('arrival'), true);

  const staff = createStaffBreaks(() => 0.1);
  staff.dj.cooldown = 0.05;
  // During dancing: DJ does NOT leave
  stepStaffRestroomBreaks(staff, 'dancing', 0.2, () => 0.1);
  assert.equal(staff.dj.active, false);
  // During ceremony: DJ does NOT leave
  stepStaffRestroomBreaks(staff, 'ceremony', 0.2, () => 0.1);
  assert.equal(staff.dj.active, false);
  // During dinner: DJ starts walking to restroom
  stepStaffRestroomBreaks(staff, 'dinner', 0.2, () => 0.1);
  assert.equal(staff.dj.active, true);
  assert.equal(staff.dj.stage, 'going');
  // If dancing starts while DJ is away, DJ immediately switches to returning
  stepStaffRestroomBreaks(staff, 'dancing', 0.1, () => 0.1);
  assert.equal(staff.dj.stage, 'returning');

  // Bartenders: at most 1 away at a time
  staff.bartenders[0].cooldown = 0.05;
  staff.bartenders[1].cooldown = 0.05;
  stepStaffRestroomBreaks(staff, 'dancing', 0.2, () => 0.1);
  assert.equal(staff.bartenders.filter((b) => b.active).length, 1);
});
