import test from 'node:test';
import assert from 'node:assert/strict';
import { COUPLE_CORNERS, COUPLE_SHOOT, createCoupleShoot, routeHome, type CoupleShootActor } from './coupleShoot.ts';
import { SUITE_SPOTS } from './venueRooms.ts';
import { STAGE_OBSTACLE } from './chuppahIsland.ts';
import { PLAYER_BODY_RADIUS } from './playerMovement.ts';

const actor = (): CoupleShootActor => ({ x: 0, y: 0, direction: 'S', strideDist: 0, celebrateTimer: 0, speechBubbleText: null, wantsPhotoTimer: 0 });
const run = (sh: ReturnType<typeof createCoupleShoot>, couple: CoupleShootActor[], player: { x: number; y: number }, sec: number) => {
  for (let t = 0; t < sec; t += 0.1) sh.step(couple, 0.1, player);
};

test('the couple waits outside their wedding car (optional), walks on if photographed or skipped with penalty', () => {
  const couple = [actor(), actor()];
  let skipped = 0;
  const sh = createCoupleShoot(() => {}, () => skipped++);
  sh.start(couple);
  assert.equal(sh.stage, 'car_wait');
  // Staying near the car for 10s keeps them waiting
  run(sh, couple, { x: couple[0].x + 60, y: 236 }, 10);
  assert.equal(sh.stage, 'car_wait');
  assert.equal(skipped, 0);
  // Photographed outside the car -> begins walking to the bridal suite without skip penalty
  for (let i = 0; i < COUPLE_SHOOT.carShots; i++) {
    assert.equal(sh.onShot(couple[0], couple, { x: couple[0].x + 40, y: couple[0].y })?.score, COUPLE_SHOOT.scoreCar);
  }
  assert.equal(sh.stage, 'arrive');
  assert.equal(skipped, 0);
  run(sh, couple, { x: 0, y: 0 }, 60);
  assert.equal(sh.stage, 'bride');
  assert.ok(Math.hypot(couple[0].x - SUITE_SPOTS.bride.x, couple[0].y - SUITE_SPOTS.bride.y) < 5);
  assert.ok(couple[1].y < 380, 'the groom stays outside the suite');

  // Walking away from the parking lot skips the optional car shoot and triggers onCarSkipped
  const sh2 = createCoupleShoot(() => {}, () => skipped++);
  sh2.start(couple);
  run(sh2, couple, { x: 800, y: 236 }, 0.2);
  assert.equal(sh2.stage, 'arrive');
  assert.equal(skipped, 1);
});

test('bride stage: only the bride, only from inside the suite, three shots; then the tour, 3-shot corners and home', () => {
  let done = 0;
  const couple = [actor(), actor()];
  const sh = createCoupleShoot(() => done++);
  sh.start(couple);
  for (let i = 0; i < COUPLE_SHOOT.carShots; i++) sh.onShot(couple[0], couple, { x: couple[0].x + 40, y: couple[0].y });
  run(sh, couple, { x: 0, y: 0 }, 60);
  const inSuite = { x: 640, y: 520 };
  assert.equal(sh.onShot(couple[0], couple, { x: 619, y: 300 }), null, 'from the lobby: not counted');
  assert.equal(sh.onShot(couple[1], couple, inSuite), null, 'the groom: not counted');
  for (let i = 0; i < COUPLE_SHOOT.brideShots; i++) assert.equal(sh.onShot(couple[0], couple, inSuite)?.score, COUPLE_SHOOT.scoreBride);
  run(sh, couple, inSuite, 10);
  assert.equal(sh.stage, 'tour');

  // Bringing the couple into a corner makes them pose at the center even as the photographer steps back to shoot
  const c = COUPLE_CORNERS[1];
  couple[0].x = c.x + COUPLE_SHOOT.cornerRadius - 10;
  couple[0].y = c.y;
  couple[1].x = c.x + COUPLE_SHOOT.cornerRadius + 20;
  couple[1].y = c.y;
  const shootSpot = { x: c.x + 110, y: c.y + 40 };
  run(sh, couple, shootSpot, 3);
  assert.equal(sh.posingCorner?.id, c.id);
  assert.equal(sh.activeCorner(couple)?.id, c.id);
  assert.ok(Math.hypot(couple[0].x - (c.x - COUPLE_SHOOT.poseHalfGap), couple[0].y - c.y) < 5, 'bride stands at circle center');
  assert.ok(Math.hypot(couple[1].x - (c.x + COUPLE_SHOOT.poseHalfGap), couple[1].y - c.y) < 5, 'groom stands at circle center');

  // 3 shots complete the corner and release the couple to follow to the next location
  for (let i = 1; i <= COUPLE_SHOOT.cornerShots; i++) {
    assert.equal(sh.onShot(couple[0], couple, shootSpot)?.score, COUPLE_SHOOT.scoreCorner);
    assert.equal(sh.cornerShotsOf(c.id), i);
    if (i < COUPLE_SHOOT.cornerShots) {
      assert.equal(sh.cornersDone.has(c.id), false);
      assert.equal(sh.posingCorner?.id, c.id);
    }
  }
  assert.equal(sh.cornersDone.has(c.id), true);
  assert.equal(sh.posingCorner, null);
  assert.equal(sh.activeCorner(couple), null);
  assert.equal(sh.onShot(couple[0], couple, shootSpot)?.score, COUPLE_SHOOT.scoreRegular);

  // time runs out → home → done
  run(sh, couple, shootSpot, COUPLE_SHOOT.tourSec + 1);
  assert.equal(sh.stage, 'home');
  run(sh, couple, { x: 0, y: 0 }, 40);
  assert.equal(sh.stage, 'done');
  assert.equal(done, 1);
  assert.equal(sh.onShot(couple[0], couple, { x: 0, y: 0 }), null, 'after the shoot, a normal photo');
});

test('walking far away from a posing corner releases the couple so they follow again', () => {
  const couple = [actor(), actor()];
  const sh = createCoupleShoot(() => {});
  sh.start(couple);
  for (let i = 0; i < COUPLE_SHOOT.carShots; i++) sh.onShot(couple[0], couple, { x: couple[0].x + 40, y: couple[0].y });
  run(sh, couple, { x: 0, y: 0 }, 60);
  const inSuite = { x: 640, y: 520 };
  for (let i = 0; i < COUPLE_SHOOT.brideShots; i++) sh.onShot(couple[0], couple, inSuite);
  run(sh, couple, inSuite, 10);

  const c = COUPLE_CORNERS[0];
  couple[0].x = c.x;
  couple[0].y = c.y;
  couple[1].x = c.x + 15;
  couple[1].y = c.y;
  run(sh, couple, { x: c.x + 90, y: c.y }, 1);
  assert.equal(sh.posingCorner?.id, c.id);

  // Photographer walks far away → couple stops posing and follows
  run(sh, couple, { x: c.x + COUPLE_SHOOT.cornerReleaseRadius + 50, y: c.y }, 0.2);
  assert.equal(sh.posingCorner, null);
});

test('chuppah corner: the photographer stays off the stage, brings the couple to the bridge, they pose under the chuppah', () => {
  const couple = [actor(), actor()];
  const sh = createCoupleShoot(() => {});
  sh.start(couple);
  for (let i = 0; i < COUPLE_SHOOT.carShots; i++) sh.onShot(couple[0], couple, { x: couple[0].x + 40, y: couple[0].y });
  run(sh, couple, { x: 0, y: 0 }, 60);
  const inSuite = { x: 640, y: 520 };
  for (let i = 0; i < COUPLE_SHOOT.brideShots; i++) sh.onShot(couple[0], couple, inSuite);
  run(sh, couple, inSuite, 10);
  assert.equal(sh.stage, 'tour');

  const c = COUPLE_CORNERS.find((k) => k.id === 'chuppah')!;
  // The couple is already behind the photographer on the aisle; he walks up the bridge as far as he can go
  couple.forEach((m) => {
    m.x = 1000;
    m.y = c.y;
  });
  const stop = STAGE_OBSTACLE.x - STAGE_OBSTACLE.r - PLAYER_BODY_RADIUS; // the photographer's body stops him here
  for (let x = 1000; x <= stop; x += 4) run(sh, couple, { x, y: -200 }, 0.05);
  run(sh, couple, { x: stop, y: -200 }, 3);
  assert.equal(sh.posingCorner?.id, 'chuppah');
  assert.ok(Math.hypot(couple[0].x - (c.x - COUPLE_SHOOT.poseHalfGap), couple[0].y - c.y) < 5, 'bride under the chuppah');
  assert.ok(Math.hypot(couple[1].x - (c.x + COUPLE_SHOOT.poseHalfGap), couple[1].y - c.y) < 5, 'groom under the chuppah');
});

test('home route from the chuppah goes back along the aisle, not across the pool', () => {
  const r = routeHome({ x: 1388, y: -194 });
  assert.deepEqual(r.slice(0, 3), [{ x: 1250, y: -200 }, { x: 915, y: -200 }, { x: 915, y: 236 }]);
});
