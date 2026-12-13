import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SERVICE_APPROACH,
  VENDOR_STALLS,
  COURTYARD_FENCE_X,
  PARKING,
  PHOTO_SPOT,
  PLAZA,
  CEREMONY_AISLE,
  CEREMONY_CHAIR_ROWS,
  COURTYARD,
  COURTYARD_PATH,
  HALL_EXIT,
  OUTSIDE_OBSTACLES,
  PLAYER_CAR_TRUNK_SPOT,
  isWalkableOutside,
  insideRect,
} from './venueOutside.ts';
import { CHUPPAH_POS } from './rules.ts';

const R = 10; // player body radius
const blocked = (x: number, y: number) =>
  OUTSIDE_OBSTACLES.some((o) =>
    o.kind === 'box'
      ? x > o.minX - R && x < o.maxX + R && y > o.minY - R && y < o.maxY + R
      : Math.hypot(x - o.x, y - o.y) < o.r + R
  );

function reachable(start: { x: number; y: number }, goal: { x: number; y: number }, radius = 30) {
  const step = 8;
  const key = (x: number, y: number) => `${x},${y}`;
  const seen = new Set([key(start.x, start.y)]);
  const q = [start];
  while (q.length) {
    const c = q.shift()!;
    if (Math.hypot(c.x - goal.x, c.y - goal.y) < radius) return true;
    for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      const k = key(n.x, n.y);
      if (seen.has(k) || !isWalkableOutside(n.x, n.y) || blocked(n.x, n.y)) continue;
      seen.add(k);
      q.push(n);
    }
  }
  return false;
}

test('back of house: service door leads to bypass access road (to parking) and open gate into the courtyard', () => {
  const start = { x: SERVICE_APPROACH.minX + 140, y: SERVICE_APPROACH.maxY - 20 }; // hall floor by the station
  assert.ok(reachable(start, { x: VENDOR_STALLS[1].x - 6, y: VENDOR_STALLS[1].y + 92 }), 'station corner -> service door -> vendor stalls');
  assert.ok(reachable(start, PHOTO_SPOT, 20), 'open fence gate connects access road / yard to the courtyard');
  assert.ok(reachable(start, PLAYER_CAR_TRUNK_SPOT, 20), 'perimeter bypass road reaches the parking lot');
});

test('photographer\'s car is in the guests\' lot: hall door -> lobby -> gardens -> gate -> plaza -> trunk', () => {
  assert.ok(insideRect(PARKING, PLAYER_CAR_TRUNK_SPOT.x, PLAYER_CAR_TRUNK_SPOT.y));
  assert.ok(reachable({ x: HALL_EXIT.minX + 20, y: 236 }, PLAYER_CAR_TRUNK_SPOT));
  assert.ok(!blocked(PLAYER_CAR_TRUNK_SPOT.x, PLAYER_CAR_TRUNK_SPOT.y), 'trunk spot is free');
});

test('guests: parking -> buffer walkway -> plaza -> main gate -> reception garden -> lobby -> hall exit', () => {
  const parking = { x: PARKING.minX + 40, y: 236 };
  assert.ok(reachable(parking, { x: PLAZA.minX + 60, y: 236 }), 'parking to plaza');
  assert.ok(reachable(parking, PHOTO_SPOT), 'plaza through the gate to the photo wall');
  assert.ok(reachable(PHOTO_SPOT, { x: HALL_EXIT.minX + 20, y: 236 }), 'garden to the hall');
  // the plaza and the courtyard only connect through the gate
  assert.ok(!isWalkableOutside(COURTYARD_FENCE_X + 5, COURTYARD_PATH.minY - 30));
});

test('courtyard is twice the hall floor and holds the chuppah ceremony', () => {
  const hallArea = 880 * 880;
  const area = (COURTYARD.maxX - COURTYARD.minX) * (COURTYARD.maxY - COURTYARD.minY);
  assert.ok(area >= 1.95 * hallArea, `area ${area}`);
  assert.ok(insideRect(COURTYARD, CHUPPAH_POS.x, CHUPPAH_POS.y), 'chuppah stands in the courtyard');
  // the aisle is free and reachable from the path (walk straight up from the path into the aisle)
  const ax = CEREMONY_AISLE.minX - 25;
  for (let y = COURTYARD_PATH.minY; y >= (CEREMONY_AISLE.minY + CEREMONY_AISLE.maxY) / 2; y -= 4) {
    assert.ok(isWalkableOutside(ax, y) && !blocked(ax, y), `blocked at ${ax},${y}`);
  }
  for (let x = CEREMONY_AISLE.minX; x < CEREMONY_AISLE.maxX; x += 6) {
    assert.ok(!blocked(x, (CEREMONY_AISLE.minY + CEREMONY_AISLE.maxY) / 2), `aisle blocked at x=${x}`);
  }
  // chairs stay off the main path
  for (const r of CEREMONY_CHAIR_ROWS) assert.ok(r.y1 + 6 < COURTYARD_PATH.minY && r.y0 > COURTYARD.minY);
});

test('chuppah island: the photographer walks up the bridge but not onto the stage, the water blocks', async () => {
  const { BRIDGE, BRIDGE_FOOT, STAGE_RADIUS, POOL_RADIUS, groundZ, STAGE_TOP_Z } = await import('./chuppahIsland.ts');
  // walk along the bridge axis from the aisle up most of the bridge
  const bridgeTop = CHUPPAH_POS.x + BRIDGE.innerX - 30;
  for (let x = BRIDGE_FOOT.x - 20; x <= bridgeTop; x += 4) {
    assert.ok(isWalkableOutside(x, CHUPPAH_POS.y) && !blocked(x, CHUPPAH_POS.y), `bridge blocked at x=${x}`);
  }
  // the stage (where the chuppah stands) is off-limits to the photographer (Shahar, 13.12)
  for (let deg = 0; deg < 360; deg += 30) {
    for (const r of [0, STAGE_RADIUS * 0.5, STAGE_RADIUS - 2]) {
      const a = (deg * Math.PI) / 180;
      assert.ok(blocked(CHUPPAH_POS.x + Math.cos(a) * r, CHUPPAH_POS.y + Math.sin(a) * r), `stage open at ${deg}°, r=${r}`);
    }
  }
  assert.ok(blocked(CHUPPAH_POS.x + BRIDGE.innerX, CHUPPAH_POS.y), 'the top of the bridge, where it meets the stage, is blocked');
  // the water ring is blocked everywhere except the bridge
  const mid = (STAGE_RADIUS + POOL_RADIUS) / 2;
  for (const deg of [0, 45, 90, 135, 225, 270, 315]) {
    const a = (deg * Math.PI) / 180;
    assert.ok(blocked(CHUPPAH_POS.x + Math.cos(a) * mid, CHUPPAH_POS.y + Math.sin(a) * mid), `water open at ${deg}°`);
  }
  assert.equal(groundZ(CHUPPAH_POS.x, CHUPPAH_POS.y), STAGE_TOP_Z);
  assert.equal(groundZ(BRIDGE_FOOT.x - 30, CHUPPAH_POS.y), 0);
});

test('parking (22.11): 36 stalls, reserved stalls by the plaza, a walkable sidewalk all around', async () => {
  const v = await import('./venueOutside.ts');
  const rows = [v.STALLS_ROW_A, v.STALLS_ROW_B, v.STALLS_ROW_C, v.STALLS_ROW_D];
  assert.equal(rows.flat().length, 36);
  const kinds = v.RESERVED_STALLS.map((r) => r.kind).sort();
  assert.deepEqual(kinds, ['accessible', 'aisle', 'couple', 'family', 'van']);
  // the access aisle stays empty, the couple's stall has their wedding car; cars in accessible stalls carry a permit
  const at = (s: { x: number; y: number }) => v.PARKED_CARS.find((c) => Math.abs(c.x - s.x) < 20 && Math.abs(c.y - s.y) < 20);
  for (const r of v.RESERVED_STALLS) {
    const car = at(r);
    if (r.kind === 'aisle') assert.equal(car, undefined, r.kind);
    if (r.kind === 'couple') assert.equal(car?.sprite, 'wedding', 'the couple\'s stall holds the wedding car');
    if (car && (r.kind === 'accessible' || r.kind === 'van')) assert.equal(car.badge, true);
  }
  assert.equal(at(v.PLAYER_CAR), undefined, 'no guest car on the photographer\'s stall');
  // sidewalk corners are walkable, and the lot clears the hedge buffer
  const S = v.PARKING_SIDEWALK;
  for (const [x, y] of [[S.minX + 5, S.minY + 5], [S.maxX - 5, S.maxY - 5]]) assert.ok(v.isWalkableOutside(x, y));
  assert.ok(S.minX >= v.BUFFER.maxX);
  // Two-way driving aisles + unobstructed west & east connectors linking aisle 1 and aisle 2
  assert.ok(v.PARKING_AISLE.maxY - v.PARKING_AISLE.minY >= 120, 'aisle 1 is wide enough for two-way traffic');
  assert.ok(v.PARKING_AISLE_2.maxY - v.PARKING_AISLE_2.minY >= 120, 'aisle 2 is wide enough for two-way traffic');
  for (const conn of [v.PARKING_CONNECTOR_WEST, v.PARKING_CONNECTOR_EAST]) {
    const cx = (conn.minX + conn.maxX) / 2;
    for (let y = v.PARKING_AISLE.minY + 20; y <= v.PARKING_AISLE_2.maxY - 20; y += 25) {
      assert.ok(v.isWalkableOutside(cx, y) && !blocked(cx, y), `connector blocked at (${cx}, ${y})`);
    }
  }
});

test('parked cars (22.11, 23.11): every dealt lot keeps the mixing rule, the lift-van stall and no identical cars', async () => {
  const v = await import('./venueOutside.ts');
  const rows = { A: v.STALLS_ROW_A, B: v.STALLS_ROW_B, C: v.STALLS_ROW_C, D: v.STALLS_ROW_D };
  const where = (c: { x: number; y: number }) => {
    for (const [r, stalls] of Object.entries(rows)) {
      const i = stalls.findIndex((s) => Math.abs(s.x - c.x) < 20 && Math.abs(s.y - c.y) < 20);
      if (i >= 0) return { r: r as 'A' | 'B' | 'C' | 'D', i };
    }
    return null;
  };
  let seed = 99;
  const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000);
  let total = 0;
  for (let run = 0; run < 500; run++) {
    v.randomizeParkedCars(rng);
    const cars = v.PARKED_CARS.map((c) => ({ ...c, at: where(c) })).filter((c) => c.at) as Array<(typeof v.PARKED_CARS)[number] & { at: { r: 'A' | 'B' | 'C' | 'D'; i: number } }>;
    total += cars.length;
    for (const a of cars)
      for (const b of cars)
        if (a !== b) assert.equal(v.parkedCarsClash(a, b), false, `run ${run}: ${a.sprite} at ${a.at.r}${a.at.i} next to ${b.sprite} at ${b.at.r}${b.at.i}`);
    const keys = cars.filter((c) => c.sprite !== 'wedding').map((c) => `${c.sprite}|${c.filter ?? ''}`);
    assert.equal(new Set(keys).size, keys.length, `run ${run}: two identical cars`);
    const van = cars.find((c) => c.at.r === 'A' && c.at.i === 0);
    if (van) assert.ok(['silver-van', 'mazda-5'].includes(van.sprite) && van.badge, `run ${run}: ${van.sprite} in the lift-van stall`);
  }
  assert.ok(total / 500 >= 22, `the lot stays busy (${(total / 500).toFixed(1)} cars on average)`);
  // the clash rule itself
  assert.equal(v.parkedCarsClash({ at: { r: 'A', i: 3 }, sprite: 'white' }, { at: { r: 'A', i: 5 }, sprite: 'mazda-6' }), true, 'look-alikes two stalls apart');
  assert.equal(v.parkedCarsClash({ at: { r: 'B', i: 4 }, sprite: 'terios' }, { at: { r: 'C', i: 5 }, sprite: 'terios' }), true, 'facing rows');
  assert.equal(v.parkedCarsClash({ at: { r: 'D', i: 0 }, sprite: 'terios', rear: true }, { at: { r: 'D', i: 8 }, sprite: 'terios' }), false, 'far apart, other side');
  // the lift van stall is the one nearest the way to the plaza / hall
  const van = v.RESERVED_STALLS.find((r) => r.kind === 'van')!;
  assert.equal(van.x, Math.min(...v.RESERVED_STALLS.filter((r) => r.y === van.y).map((r) => r.x)));
});

test('randomizeParkedCars keeps couple car in B[0] (front or rear), keeps player stall & aisle empty, and varies accessible stalls', async () => {
  const v = await import('./venueOutside.ts');
  const at = (s: { x: number; y: number }) => v.PARKED_CARS.find((c) => Math.abs(c.x - s.x) < 20 && Math.abs(c.y - s.y) < 20);
  v.randomizeParkedCars(() => 0.1);
  assert.equal(at(v.STALLS_ROW_B[0])?.sprite, 'wedding');
  assert.equal(at(v.STALLS_ROW_B[0])?.rear, true);
  assert.equal(at(v.PLAYER_CAR), undefined);
  assert.equal(at(v.STALLS_ROW_A[1]), undefined, 'access aisle stays empty');
  assert.equal(at(v.STALLS_ROW_A[0])?.badge, true);

  v.randomizeParkedCars(() => 0.9);
  assert.equal(at(v.STALLS_ROW_B[0])?.sprite, 'wedding');
  assert.equal(at(v.STALLS_ROW_B[0])?.rear, false);
  assert.equal(at(v.STALLS_ROW_A[0]), undefined, 'accessible stall can be empty');
  assert.equal(at(v.STALLS_ROW_A[2]), undefined, 'accessible stall can be empty');

  // Verify zero duplicate (sprite, filter) guest cars and at most 1 yellow taxi across multiple seeds
  let seed = 42;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let run = 0; run < 10; run++) {
    v.randomizeParkedCars(seededRng);
    const guestCars = v.PARKED_CARS.slice(3); // skip 2 vendor cars + wedding car
    const seen = new Set<string>();
    let taxis = 0;
    for (const c of guestCars) {
      const key = `${c.sprite}|${c.filter ?? ''}`;
      assert.equal(seen.has(key), false, `duplicate guest car ${key} in run ${run}`);
      seen.add(key);
      if (c.sprite === 'yellow-taxi') taxis++;
    }
    assert.ok(taxis <= 1, `expected at most 1 yellow taxi, got ${taxis}`);
  }
});
