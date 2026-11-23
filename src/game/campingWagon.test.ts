import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STATION_POS,
  WAGON_RULES,
  canSetupStationAt,
  createCampingWagon,
  evaluateStationExposure,
  interactWithWagon,
  resolveNaggingGuest,
  stepCampingWagon,
  stepStationNagging,
} from './campingWagon.ts';
import { PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';

test('wagon starts at car trunk, loads equipment, follows photographer, and sets up station inside hall', () => {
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

  // Cannot set up outside the hall
  assert.equal(canSetupStationAt(PLAYER_CAR_TRUNK_SPOT.x, PLAYER_CAR_TRUNK_SPOT.y), false);
  assert.equal(interactWithWagon(w, { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y }).ok, false);

  // Inside the hall -> starts unloading and places station at chosen spot
  assert.equal(interactWithWagon(w, { x: 100, y: -120 }).ok, true);
  assert.equal(w.stage, 'unloading');
  const setup = stepCampingWagon(w, { x: 100, y: -120 }, WAGON_RULES.unloadSec + 0.1);
  assert.equal(setup.justSetup, true);
  assert.equal(w.stationPlaced, true);
  assert.equal(w.stage, 'parked');
  assert.equal(w.stationPos.x, 100);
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
