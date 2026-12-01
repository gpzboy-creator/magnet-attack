import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPLY,
  consumePrint,
  createSupplies,
  deliverLoad,
  isEmptyLoad,
  loadFromCar,
  needsKitFromCar,
  stepStationRepair,
  planPrint,
  printBlockMessageHe,
} from './supplies.ts';

test('print plan: full job, partial job limited by sheets, blocked when empty or jammed', () => {
  const s = createSupplies();
  const full = planPrint(s, 8);
  assert.equal(full.sheets, 2);
  assert.equal(full.photos, 8);
  assert.equal(full.blockedBy, null);

  const few = planPrint({ ...s, sheets: 1 }, 12);
  assert.equal(few.sheets, 1);
  assert.equal(few.photos, SUPPLY.photosPerSheet);
  assert.equal(few.limitedBy, 'sheets');

  assert.equal(planPrint({ ...s, sheets: 0 }, 4).blockedBy, 'sheets');
  assert.equal(planPrint({ ...s, toner: SUPPLY.tonerPerSheet - 1 }, 4).blockedBy, 'toner');
  assert.equal(planPrint({ ...s, jammed: true, spareToners: 1, kitAtStation: false, repairLeft: 0 }, 4).blockedBy, 'jam');
});

test('printing uses sheets and toner; jam by roll', () => {
  const s = createSupplies();
  const after = consumePrint(s, 2, 0.99);
  assert.equal(after.sheets, s.sheets - 2);
  assert.equal(after.toner, s.toner - 2 * SUPPLY.tonerPerSheet);
  assert.equal(after.jammed, false);
  assert.equal(consumePrint(s, 1, 0).jammed, true);
});

test('car load brings what the station needs and delivery restores it', () => {
  const low = { sheets: 2, toner: 10, jammed: true, spareToners: 1, kitAtStation: false, repairLeft: 0 };
  const load = loadFromCar(low);
  assert.equal(load.toner, true);
  assert.equal(load.repairKit, true);
  assert.ok(load.sheets > 0);
  const fixed = deliverLoad(low, load);
  assert.equal(fixed.jammed, false);
  assert.equal(fixed.toner, 100);
  assert.ok(fixed.sheets <= SUPPLY.maxSheets);
  assert.equal(isEmptyLoad(loadFromCar({ sheets: SUPPLY.maxSheets, toner: 100, jammed: false, spareToners: 1, kitAtStation: false, repairLeft: 0 })), true);
  // The one spare cartridge is only taken when the toner is low
  assert.equal(loadFromCar({ sheets: SUPPLY.maxSheets, toner: 94, jammed: false, spareToners: 1, kitAtStation: false, repairLeft: 0 }).toner, false);
  assert.equal(loadFromCar({ sheets: SUPPLY.maxSheets, toner: 100, jammed: false, spareToners: 1, kitAtStation: false, repairLeft: 0 }).toner, false);
});

test('one toner cartridge per evening (Shahar 23.11)', () => {
  let s = createSupplies();
  assert.equal(s.spareToners, 1);
  s = { ...s, toner: 12 };
  const load = loadFromCar(s);
  assert.equal(load.toner, true);
  s = deliverLoad(s, load);
  assert.equal(s.toner, 100);
  assert.equal(s.spareToners, 0);
  // empty again: the car has no second cartridge
  s = { ...s, toner: 0 };
  assert.equal(loadFromCar(s).toner, false);
  assert.equal(planPrint(s, 4).blockedBy, 'toner');
  assert.match(printBlockMessageHe('toner', s.spareToners), /אין עוד/);
  assert.match(printBlockMessageHe('toner', 1), /ברכב/);
  // a new evening starts with a spare again
  assert.equal(createSupplies().spareToners, 1);
});

test('balance 1.2: after the first trip the repair kit stays at the station; later jams are fixed there', () => {
  let s = { ...createSupplies(), jammed: true };
  assert.equal(needsKitFromCar(s), true);
  assert.equal(loadFromCar(s).repairKit, true);
  s = deliverLoad(s, loadFromCar(s));
  assert.equal(s.jammed, false);
  assert.equal(s.kitAtStation, true);
  // next jam: nothing to fetch from the car, fix it by standing at the station
  s = consumePrint(s, 1, 0);
  assert.equal(s.jammed, true);
  assert.equal(needsKitFromCar(s), false);
  assert.equal(loadFromCar(s).repairKit, false);
  let r = stepStationRepair(s, true, 1);
  assert.equal(r.fixed, false);
  r = stepStationRepair(r.state, false, 1);
  assert.equal(r.state.repairLeft, 0, 'walking away resets the repair');
  s = r.state;
  for (let t = 0; t < SUPPLY.stationRepairSec && s.jammed; t += 0.5) s = stepStationRepair(s, true, 0.5).state;
  assert.equal(s.jammed, false);
  assert.equal(stepStationRepair(createSupplies(), true, 1).state.repairLeft, 0, 'no kit, no repair at the station');
});
