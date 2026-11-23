import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_MANAGER_RULES,
  createEventManager,
  evaluateStationSuitability,
  getManagerPrintSpeedMultiplier,
  stepEventManager,
} from './eventManager.ts';
import { POWER_OUTLETS, createCampingWagon, reconnectStationPower } from './campingWagon.ts';
import { KITCHEN_DOORS } from './kitchenService.ts';

test('evaluateStationSuitability flags dance floor, kitchen, doorway, and hazardous cords, while approving hidden rooms/corners', () => {
  const w = createCampingWagon(true);
  assert.equal(evaluateStationSuitability(w), 'ok');

  w.stationPos = { x: 40, y: 20 };
  assert.equal(evaluateStationSuitability(w), 'dance_floor');

  w.stationPos = { x: KITCHEN_DOORS.pickupPoint.x, y: KITCHEN_DOORS.pickupPoint.y };
  assert.equal(evaluateStationSuitability(w), 'kitchen');

  w.stationPos = { x: 520, y: 236 }; // lobby
  assert.equal(evaluateStationSuitability(w), 'doorway');

  w.stationPos = { x: -530, y: 130 }; // staff room with own outlet
  w.usesExtensionCord = false;
  w.cordHazard = 'safe';
  assert.equal(evaluateStationSuitability(w), 'ok');

  w.usesExtensionCord = true;
  w.cordHazard = 'traffic';
  assert.equal(evaluateStationSuitability(w), 'cord_hazard');
});

test('event manager warns on bad placement, stands down if moved in time, and holds a lasting grudge if ignored', () => {
  const mgr = createEventManager();
  const w = createCampingWagon(true);
  const player = { x: 0, y: 0 };

  // Bad placement on dance floor -> warning
  w.stationPos = { x: 30, y: 30 };
  const warnStep = stepEventManager(mgr, w, player, 'dancing', 0.1);
  assert.equal(mgr.mood, 'warning');
  assert.equal(mgr.grudgeActive, false);
  assert.ok(warnStep.feedbackHe);

  // Move to a proper spot before grace timer runs out -> stands down cleanly
  w.stationPos = { x: -530, y: 130 };
  stepEventManager(mgr, w, player, 'dancing', 0.1);
  assert.equal(mgr.mood, 'patrol');
  assert.equal(mgr.grudgeActive, false);
  assert.equal(getManagerPrintSpeedMultiplier(mgr), 1);

  // Put it back in a bad spot and ignore the entire warning period -> PERMANENT GRUDGE!
  w.stationPos = { x: 20, y: 20 };
  stepEventManager(mgr, w, player, 'dancing', 0.1);
  assert.equal(mgr.mood, 'warning');
  const escalated = stepEventManager(mgr, w, player, 'dancing', EVENT_MANAGER_RULES.warningGraceSec + 0.5);
  assert.equal(mgr.grudgeActive, true);
  assert.equal(mgr.mood, 'hostile');
  assert.ok(escalated.scorePenalty > 0);
  assert.equal(getManagerPrintSpeedMultiplier(mgr), EVENT_MANAGER_RULES.hostilePrintSpeedMult);

  // Even after moving to a valid room, the grudge persists for the rest of the evening!
  w.stationPos = { x: -530, y: 130 };
  stepEventManager(mgr, w, player, 'dancing2', 0.5);
  assert.equal(mgr.grudgeActive, true);
  assert.equal(mgr.mood, 'hostile');
  assert.equal(getManagerPrintSpeedMultiplier(mgr), EVENT_MANAGER_RULES.hostilePrintSpeedMult);

  // Continuing the evening triggers recurring harassment penalties
  mgr.harassCooldown = 0.05;
  const harass = stepEventManager(mgr, w, player, 'dancing2', 0.1);
  assert.ok(harass.scorePenalty > 0);
  assert.ok(harass.joyPenalty > 0);

  // Patient power unplugging: does not rush (needs unplugCooldown to elapse), then walks to outlet and pulls plug
  assert.equal(w.powerDisconnected, false);
  mgr.unplugCooldown = 0.05;
  const outlet = POWER_OUTLETS.find((o) => o.id === w.outletId)!;
  mgr.x = outlet.x;
  mgr.y = outlet.y;
  const unplug = stepEventManager(mgr, w, player, 'dancing2', 0.2, () => 0.1);
  assert.equal(unplug.powerUnplugged, true);
  assert.equal(unplug.damagedPrinter, true);
  assert.equal(w.powerDisconnected, true);

  // Photographer can reconnect power at the outlet or workstation
  assert.equal(reconnectStationPower(w, { x: 0, y: 0 }).ok, false, 'must be near outlet or station');
  assert.equal(reconnectStationPower(w, { x: outlet.x, y: outlet.y }).ok, true);
  assert.equal(w.powerDisconnected, false);
});
