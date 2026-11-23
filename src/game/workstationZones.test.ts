import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseCutterStationAction,
  choosePrintStationAction,
  cutterStationBadgeTitle,
  printStationBadgeTitle,
  resolveWorkstationZone,
} from './workstationZones.ts';

const printSpot = { x: 247, y: -228 };
const cutSpot = { x: 301, y: -226 };

test('resolveWorkstationZone picks print on the left, cut on the right, closer when overlapping, none when far', () => {
  assert.equal(resolveWorkstationZone({ x: 245, y: -225 }, printSpot, cutSpot), 'print');
  assert.equal(resolveWorkstationZone({ x: 305, y: -225 }, printSpot, cutSpot), 'cut');
  // Midpoint slightly closer to cut side
  assert.equal(resolveWorkstationZone({ x: 276, y: -227 }, printSpot, cutSpot), 'cut');
  // Midpoint slightly closer to print side
  assert.equal(resolveWorkstationZone({ x: 270, y: -227 }, printSpot, cutSpot), 'print');
  // Far away
  assert.equal(resolveWorkstationZone({ x: 100, y: 0 }, printSpot, cutSpot), 'none');
});

test('print station only transfers/prints and cutter station only cuts (fully independent)', () => {
  assert.equal(
    choosePrintStationAction({ isTransferring: false, photosInCamera: 6, photosOnComputer: 4 }),
    'transfer'
  );
  assert.equal(
    choosePrintStationAction({ isTransferring: false, photosInCamera: 0, photosOnComputer: 4 }),
    'print'
  );
  assert.equal(
    choosePrintStationAction({ isTransferring: true, photosInCamera: 0, photosOnComputer: 0 }),
    'busy_transfer'
  );
  assert.equal(
    choosePrintStationAction({ isTransferring: false, photosInCamera: 0, photosOnComputer: 0 }),
    'none'
  );

  assert.equal(chooseCutterStationAction({ uncutSheetsAtStation: 8 }), 'cut');
  assert.equal(chooseCutterStationAction({ uncutSheetsAtStation: 0 }), 'none');
});

test('split station badges show each side independently', () => {
  const left = printStationBadgeTitle({
    isTransferring: false,
    transferBatch: 0,
    transferAnimTimer: 0,
    isPrinting: false,
    printCurrentSheet: 0,
    printerTotalSheets: 0,
    printerAnimTimer: 0,
    photosOnComputer: 8,
    photosInCamera: 0,
    cameraOnDesk: false,
    canPrint: false,
  });
  assert.ok(left.includes('חסר אספקה'));

  const right = cutterStationBadgeTitle({
    isCutting: false,
    cutCurrentSheet: 0,
    cutterTotalSheets: 0,
    cutterAnimTimer: 0,
    uncutSheetsAtStation: 4,
  });
  assert.ok(right.includes('חתוך (4)'));
});
