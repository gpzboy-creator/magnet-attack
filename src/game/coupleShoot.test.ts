import test from 'node:test';
import assert from 'node:assert/strict';
import { COUPLE_CORNERS, COUPLE_SHOOT, createCoupleShoot, routeHome, type CoupleShootActor } from './coupleShoot.ts';
import { SUITE_SPOTS } from './venueRooms.ts';

const actor = (): CoupleShootActor => ({ x: 0, y: 0, direction: 'S', strideDist: 0, celebrateTimer: 0, speechBubbleText: null, wantsPhotoTimer: 0 });
const run = (sh: ReturnType<typeof createCoupleShoot>, couple: CoupleShootActor[], player: { x: number; y: number }, sec: number) => {
  for (let t = 0; t < sec; t += 0.1) sh.step(couple, 0.1, player);
};

test('the couple walks from their car to the suite: the bride inside, the groom waiting in the lobby', () => {
  const couple = [actor(), actor()];
  const sh = createCoupleShoot(() => {});
  sh.start(couple);
  assert.equal(sh.stage, 'arrive');
  run(sh, couple, { x: 0, y: 0 }, 60);
  assert.equal(sh.stage, 'bride');
  assert.ok(Math.hypot(couple[0].x - SUITE_SPOTS.bride.x, couple[0].y - SUITE_SPOTS.bride.y) < 5);
  assert.ok(couple[1].y < 380, 'the groom stays outside the suite');
});

test('bride stage: only the bride, only from inside the suite, three shots; then the tour, corners and home', () => {
  let done = 0;
  const couple = [actor(), actor()];
  const sh = createCoupleShoot(() => done++);
  sh.start(couple);
  run(sh, couple, { x: 0, y: 0 }, 60);
  const inSuite = { x: 640, y: 520 };
  assert.equal(sh.onShot(couple[0], couple, { x: 619, y: 300 }), null, 'from the lobby: not counted');
  assert.equal(sh.onShot(couple[1], couple, inSuite), null, 'the groom: not counted');
  for (let i = 0; i < COUPLE_SHOOT.brideShots; i++) assert.equal(sh.onShot(couple[0], couple, inSuite)?.score, COUPLE_SHOOT.scoreBride);
  run(sh, couple, inSuite, 10);
  assert.equal(sh.stage, 'tour');
  // a corner: both in the ring → gold, once
  const c = COUPLE_CORNERS[1];
  couple.forEach((m, i) => { m.x = c.x + i * 10; m.y = c.y; });
  assert.equal(sh.activeCorner(couple)?.id, c.id);
  assert.equal(sh.onShot(couple[0], couple, { x: c.x + 80, y: c.y })?.score, COUPLE_SHOOT.scoreCorner);
  assert.equal(sh.activeCorner(couple), null);
  assert.equal(sh.onShot(couple[0], couple, { x: c.x + 80, y: c.y })?.score, COUPLE_SHOOT.scoreRegular);
  // time runs out → home → done
  run(sh, couple, { x: c.x + 80, y: c.y }, COUPLE_SHOOT.tourSec + 1);
  assert.equal(sh.stage, 'home');
  run(sh, couple, { x: 0, y: 0 }, 40);
  assert.equal(sh.stage, 'done');
  assert.equal(done, 1);
  assert.equal(sh.onShot(couple[0], couple, { x: 0, y: 0 }), null, 'after the shoot, a normal photo');
});

test('home route from the chuppah goes back along the aisle, not across the pool', () => {
  const r = routeHome({ x: 1388, y: -194 });
  assert.deepEqual(r.slice(0, 3), [{ x: 1250, y: -200 }, { x: 915, y: -200 }, { x: 915, y: 236 }]);
});
