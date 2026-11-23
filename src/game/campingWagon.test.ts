import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STATION_POS,
  POWER_OUTLETS,
  WAGON_RULES,
  canSetupStationAt,
  createCampingWagon,
  evaluateCordHazard,
  evaluateStationExposure,
  getStationJamMultiplier,
  interactWithWagon,
  packUpStation,
  resolveNaggingGuest,
  stepCampingWagon,
  stepCordTripHazard,
  stepOutdoorWeather,
  stepStationDeskBump,
  stepStationNagging,
} from './campingWagon.ts';
import { PLAYER_CAR_TRUNK_SPOT, isWalkableOutside } from './venueOutside.ts';
import { MEDIA_ROOM, STAFF_ROOM, STORAGE_ROOM, VIP_OFFICE } from './venueRooms.ts';

test('wagon starts at car trunk, enforces extension cord limit, sets up within reach, and can pack up to relocate', () => {
  const w = createCampingWagon(false);
  assert.equal(w.stage, 'at_car');
  assert.equal(w.stationPlaced, false);

  // Too far from car trunk -> ignored
  assert.equal(interactWithWagon(w, { x: 0, y: 0 }).ok, false);

  // Near car trunk -> starts loading
  assert.equal(interactWithWagon(w, { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y }).ok, true);
  assert.equal(w.stage, 'loading');

  const loaded = stepCampingWagon(w, { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y }, WAGON_RULES.loadSec + 0.1);
  assert.equal(loaded.justLoaded, true);
  assert.equal(w.stage, 'pulling');

  // Beyond max extension cord length (e.g. parking lot) -> refused
  assert.equal(canSetupStationAt(PLAYER_CAR_TRUNK_SPOT.x, PLAYER_CAR_TRUNK_SPOT.y), false);
  assert.equal(interactWithWagon(w, { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y }).ok, false);

  // Within extension cord reach of a wall outlet -> sets up with extension cord
  assert.equal(canSetupStationAt(220, -240), true);
  assert.equal(interactWithWagon(w, { x: 220, y: -206 }).ok, true);
  assert.equal(w.stage, 'unloading');
  const setup = stepCampingWagon(w, { x: 220, y: -206 }, WAGON_RULES.unloadSec + 0.1);
  assert.equal(setup.justSetup, true);
  assert.equal(w.stationPlaced, true);
  assert.equal(w.stage, 'parked');
  assert.ok(w.outletId !== null);
  assert.equal(w.usesExtensionCord, true);
  assert.equal(w.isOutdoor, false);
  assert.equal(getStationJamMultiplier(w), 1);

  // Pack up placed workstation to relocate it to a new spot
  assert.equal(packUpStation(w, { x: 220, y: -240 }).ok, true);
  assert.equal(w.stationPlaced, false);
  assert.equal(w.stage, 'loading');
  stepCampingWagon(w, { x: 220, y: -240 }, WAGON_RULES.packSec + 0.1);
  assert.equal(w.stage, 'pulling');
});

test('outdoor courtyard power outlets work, raise wear multiplier, and rain only happens on rainy evenings', () => {
  // Dry evening (rng = 0.9 >= rainyEveningChance) -> never rains all night
  const dryNight = createCampingWagon(true, () => 0.9);
  assert.equal(dryNight.rainyEvening, false);
  dryNight.rainTimer = 0.05;
  assert.equal(Boolean(stepOutdoorWeather(dryNight, 0.1, () => 0.01).rainStarted), false);
  assert.equal(dryNight.isRaining, false);

  // Rainy evening (rng = 0.1 < rainyEveningChance) -> showers can roll in
  const w = createCampingWagon(false, () => 0.1);
  assert.equal(w.rainyEvening, true);
  w.stage = 'pulling';
  const outdoorOutlet = POWER_OUTLETS.find((o) => o.zone === 'outdoor')!;
  assert.equal(interactWithWagon(w, { x: outdoorOutlet.x, y: outdoorOutlet.y }).ok, true);
  stepCampingWagon(w, { x: outdoorOutlet.x, y: outdoorOutlet.y }, WAGON_RULES.unloadSec + 0.1);
  assert.equal(w.stationPlaced, true);
  assert.equal(w.isOutdoor, true);
  assert.equal(getStationJamMultiplier(w), WAGON_RULES.outdoorJamMultiplier);

  // Trigger rain shower deterministically (rng = 0.1 < rainStartChance)
  w.rainTimer = 0.05;
  const started = stepOutdoorWeather(w, 0.1, () => 0.1);
  assert.equal(started.rainStarted, true);
  assert.equal(w.isRaining, true);

  // Sustained rain on outdoor equipment shorts/jams the printer
  const jammed = stepOutdoorWeather(w, WAGON_RULES.rainJamSec + 0.1, () => 0.5);
  assert.equal(jammed.rainJammedPrinter, true);

  // Indoor station stays unaffected by rain
  const indoor = createCampingWagon(true, () => 0.1);
  indoor.isRaining = true;
  indoor.rainTimer = 10;
  const dry = stepOutdoorWeather(indoor, WAGON_RULES.rainJamSec + 0.1, () => 0.5);
  assert.equal(Boolean(dry.rainJammedPrinter), false);
});

test('evaluateStationExposure classifies central hall spots as exposed and far corners as hidden', () => {
  assert.equal(evaluateStationExposure(60, -80), 'exposed');
  assert.equal(evaluateStationExposure(180, -180), 'semi_hidden');
  assert.equal(evaluateStationExposure(DEFAULT_STATION_POS.x, DEFAULT_STATION_POS.y), 'hidden');
  assert.ok(WAGON_RULES.nagIntervalSec.exposed < WAGON_RULES.nagIntervalSec.hidden);
});

test('nagging guest dilemma trades time for score: print_now adds delay + bonus, wait saves time with -100 penalty', () => {
  const w = createCampingWagon(true);
  w.stationPos = { x: 80, y: -80 }; // exposed
  w.nagCooldown = 0.05;
  const nag = stepStationNagging(w, [{ id: 7, x: 50, y: -50 }], true, 0.1);
  assert.ok(nag !== null);
  assert.equal(nag.guestId, 7);

  const printRes = resolveNaggingGuest(w, 'print_now');
  assert.equal(printRes.delaySec, WAGON_RULES.printNowDelaySec);
  assert.ok(printRes.scoreDelta > 0);
  assert.equal(w.nagPrintDelay, WAGON_RULES.printNowDelaySec);

  w.nagCooldown = 0;
  stepStationNagging(w, [{ id: 8, x: 50, y: -50 }], true, 0.1);
  const waitRes = resolveNaggingGuest(w, 'wait');
  assert.equal(waitRes.delaySec, 0);
  assert.equal(waitRes.scoreDelta, -WAGON_RULES.waitScorePenalty);
});

test('side rooms around the hall are walkable, hidden, indoor, and rooms without outlets stretch a traffic-hazard cord', () => {
  for (const r of [STORAGE_ROOM, STAFF_ROOM, MEDIA_ROOM, VIP_OFFICE]) {
    const cx = (r.minX + r.maxX) / 2;
    const cy = (r.minY + r.maxY) / 2;
    assert.equal(isWalkableOutside(cx, cy), true);
    assert.equal(evaluateStationExposure(cx, cy), 'hidden');
  }

  // Staff room HAS a power outlet -> indoor, safe cord
  const wStaff = createCampingWagon(false);
  wStaff.stage = 'pulling';
  assert.equal(interactWithWagon(wStaff, { x: -540, y: 164 }).ok, true);
  assert.equal(wStaff.isOutdoor, false);
  assert.equal(wStaff.outletId, 'staff_room_wall');
  assert.equal(wStaff.usesExtensionCord, false);
  assert.equal(wStaff.cordHazard, 'safe');

  // Storage room has NO power outlet -> pulls extension cord from hall_west_bar across doorway (allowed, flagged as traffic hazard)
  const wStore = createCampingWagon(false);
  wStore.stage = 'pulling';
  assert.equal(interactWithWagon(wStore, { x: -540, y: -146 }).ok, true);
  assert.equal(wStore.isOutdoor, false);
  assert.equal(wStore.outletId, 'hall_west_bar');
  assert.equal(wStore.usesExtensionCord, true);
  assert.equal(wStore.cordHazard, 'traffic');
});

test('extension cord crossing people trips waiters and guests with gameplay penalties and cooldown', () => {
  const w = createCampingWagon(false);
  w.stage = 'pulling';
  // Stretch cord from hall_north_dj (185, -425) across the north hall toward (140, -180)
  assert.equal(interactWithWagon(w, { x: 140, y: -146 }).ok, true);
  stepCampingWagon(w, { x: 140, y: -146 }, WAGON_RULES.unloadSec + 0.1);
  assert.equal(w.stationPlaced, true);
  assert.equal(w.usesExtensionCord, true);

  // Midpoint of cord from hall_north_dj (185, -425) to stationPos (140, -180) is ~(162, -302)
  const outlet = POWER_OUTLETS.find((o) => o.id === w.outletId)!;
  const midX = (outlet.x + w.stationPos.x) / 2;
  const midY = (outlet.y + w.stationPos.y) / 2;

  // Waiter walking over the cord trips!
  const waiterTrip = stepCordTripHazard(w, [], [{ x: midX, y: midY }], null, true, 0.1);
  assert.ok(waiterTrip !== null);
  assert.equal(waiterTrip.kind, 'waiter');
  assert.ok(waiterTrip.scorePenalty > 0);
  assert.equal(w.cordTripCount, 1);

  // Cooldown prevents immediate double-tripping
  assert.equal(stepCordTripHazard(w, [{ x: midX, y: midY }], [], null, true, 0.1), null);

  // After cooldown expires, a moving guest crossing the cord also trips
  w.cordTripCooldown = 0;
  const guestTrip = stepCordTripHazard(w, [{ x: midX, y: midY, seatedAtTable: null }], [], null, true, 0.1);
  assert.ok(guestTrip !== null);
  assert.equal(guestTrip.kind, 'guest');
  assert.equal(w.cordTripCount, 2);

  // Direct cord crossing the dance floor is flagged as traffic hazard
  assert.equal(evaluateCordHazard({ x: 185, y: -425 }, { x: 0, y: 0 }, true), 'traffic');

  // Cord into MEDIA_ROOM (no outlet) routes through the doorway (438, -40) instead of cutting through the solid east wall
  const wMedia = createCampingWagon(false);
  wMedia.stage = 'pulling';
  assert.equal(interactWithWagon(wMedia, { x: 530, y: -6 }).ok, true);
  assert.equal(wMedia.usesExtensionCord, true);
  assert.equal(wMedia.cordHazard, 'traffic');
  assert.ok(wMedia.cordPath.length >= 3, 'cord must route through doorway rather than piercing the solid wall');
  assert.equal(wMedia.cordPath[1].x, 424);
  assert.equal(wMedia.cordPath[1].y, -40);

  // Spot in a solid wall / closed void cannot receive a cord
  assert.equal(canSetupStationAt(-700, 0), false);
});

test('guests and waiters bumping into a poorly placed workstation desk cause penalties and printer-jam risk', () => {
  const w = createCampingWagon(true);
  w.stationPos = { x: 80, y: 40 }; // exposed in the hall

  const guestBump = stepStationDeskBump(w, [{ x: 95, y: 50, seatedAtTable: null }], [], true, 0.1, () => 0.1);
  assert.ok(guestBump !== null);
  assert.equal(guestBump.kind, 'guest');
  assert.equal(guestBump.jammedPrinter, true);
  assert.equal(w.deskBumpCount, 1);

  // Inside a quiet side room (staff room), guests don't bump the desk
  w.deskBumpCooldown = 0;
  w.stationPos = { x: -530, y: 130 };
  assert.equal(stepStationDeskBump(w, [{ x: -530, y: 130, seatedAtTable: null }], [], true, 0.1, () => 0.1), null);
});

test('the printer boots after setup and after power comes back (Shahar 23.11); the manual cutter does not care', async () => {
  const { printerReady, reconnectStationPower } = await import('./campingWagon.ts');
  const w = createCampingWagon(false);
  interactWithWagon(w, { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y });
  stepCampingWagon(w, { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y }, WAGON_RULES.loadSec + 0.1);
  w.stage = 'unloading';
  w.actionTimer = 0.01;
  assert.equal(stepCampingWagon(w, { x: w.x, y: w.y }, 0.05).justSetup, true);
  assert.equal(printerReady(w), false, 'booting right after setup');
  stepCampingWagon(w, { x: w.x, y: w.y }, WAGON_RULES.printerBootSec - 1);
  assert.equal(printerReady(w), false);
  stepCampingWagon(w, { x: w.x, y: w.y }, 1.1);
  assert.equal(printerReady(w), true);
  // the plug is pulled: no printing, and no boot progress while unplugged
  w.powerDisconnected = true;
  assert.equal(printerReady(w), false);
  assert.equal(reconnectStationPower(w, w.stationPos).ok, true);
  assert.equal(printerReady(w), false, 'boots again after power returns');
  assert.equal(w.printerBootLeft, WAGON_RULES.printerBootSec);
});
