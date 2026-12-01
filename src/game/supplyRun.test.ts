import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupplyRun, stepSupplyRun, type SupplyRunHost } from './supplyRun.ts';
import { SUPPLY, createSupplies, type SupplyState } from './supplies.ts';

function host(supplies: SupplyState) {
  const box = { supplies, chimes: 0 };
  const h: SupplyRunHost = {
    player: { x: 0, y: 0, isNearStation: false, scaleX: 1, scaleY: 1, stationFeedbackText: null, stationFeedbackTimer: 0 },
    stationPlaced: true,
    trunk: { x: 1000, y: 0 },
    trunkRadius: 60,
    getSupplies: () => box.supplies,
    setSupplies: (s) => { box.supplies = s; },
    chime: () => { box.chimes++; },
    deliveredFx: () => {},
    hudChanged: () => {},
  };
  return { h, box };
}

test('supply run: load at the trunk, carry, deliver at the station', () => {
  const run = createSupplyRun();
  const { h, box } = host({ ...createSupplies(), jammed: true, sheets: 2 });
  h.player.x = 1000;
  for (let t = 0; t <= SUPPLY.loadSec + 0.2; t += 0.1) stepSupplyRun(run, h, 0.1);
  assert.equal(run.carried.repairKit, true);
  assert.ok(run.trunkOpen > 0);
  h.player.x = 0;
  h.player.isNearStation = true;
  stepSupplyRun(run, h, 0.1);
  assert.equal(box.supplies.jammed, false);
  assert.equal(box.supplies.kitAtStation, true);
  assert.equal(run.carried.sheets, 0);
});

test('supply run: with the kit at the station, a jam is fixed by standing there', () => {
  const run = createSupplyRun();
  const { h, box } = host({ ...createSupplies(), jammed: true, kitAtStation: true });
  h.player.isNearStation = true;
  for (let t = 0; t <= SUPPLY.stationRepairSec + 0.2 && box.supplies.jammed; t += 0.1) stepSupplyRun(run, h, 0.1);
  assert.equal(box.supplies.jammed, false);
});
