import test from 'node:test';
import assert from 'node:assert/strict';
import { createEveningLog, logHit, sampleEveningLog, summarizeEveningLog } from './eveningLog.ts';

const idle = { jammed: false, sheets: 10, stationPlaced: true, printerReady: true, managerAnger: 0 };

test('evening log: worst hits first, only what happened', () => {
  const log = createEveningLog();
  logHit(log, 'waiter', 20);
  logHit(log, 'waiter', 20);
  logHit(log, 'unplug', 55);
  logHit(log, 'missed_guest');
  const { lines } = summarizeEveningLog(log);
  assert.deepEqual(lines.map((l) => [l.kind, l.count, l.points]), [['unplug', 1, 55], ['waiter', 2, 40], ['missed_guest', 1, 0]]);
});

test('evening log: a jam and running out of paper count once each, down time and peak anger add up', () => {
  const log = createEveningLog();
  for (let i = 0; i < 10; i++) sampleEveningLog(log, { ...idle, jammed: true, printerReady: false, managerAnger: 3 }, 0.5);
  sampleEveningLog(log, { ...idle, managerAnger: 1 }, 0.5);
  for (let i = 0; i < 4; i++) sampleEveningLog(log, { ...idle, sheets: 0 }, 0.5);
  sampleEveningLog(log, { ...idle, jammed: true }, 0.5);
  const s = summarizeEveningLog(log);
  assert.equal(log.hits.jam.count, 2);
  assert.equal(log.hits.paper_out.count, 1);
  assert.equal(s.stationDownSec, 5);
  assert.equal(s.peakManagerAnger, 3);
});

test('evening log: no paper before the station is set up is not "ran out"', () => {
  const log = createEveningLog();
  sampleEveningLog(log, { ...idle, sheets: 0, stationPlaced: false, printerReady: false }, 1);
  assert.equal(log.hits.paper_out.count, 0);
  assert.equal(log.stationDownSec, 0);
});
