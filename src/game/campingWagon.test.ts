import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STATION_POS,
  POWER_OUTLETS,
  WAGON_RULES,
  canSetupStationAt,
  createCampingWagon,
  evaluateStationExposure,
  getStationJamMultiplier,
  interactWithWagon,
  packUpStation,
  resolveNaggingGuest,
  stepCampingWagon,
  stepOutdoorWeather,
  stepStationNagging,
} from './campingWagon.ts';
import { PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';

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

test('outdoor courtyard power outlets work, raise wear multiplier, and risk rain-induced printer jams', () => {
  const w = createCampingWagon(false);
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
  const indoor = createCampingWagon(true);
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
