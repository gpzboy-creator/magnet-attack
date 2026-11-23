import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkstationFlow, type WorkstationPlayer } from './workstationFlow.ts';
import { createSupplies } from './supplies.ts';

function makePlayer(overrides: Partial<WorkstationPlayer> = {}): WorkstationPlayer {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    direction: 'NE',
    photosInCamera: 0,
    photosOnComputer: 0,
    cameraOnDesk: false,
    transferAnimTimer: 0,
    transferAnimDuration: 0,
    transferBatch: 0,
    uncutSheetsAtStation: 0,
    cutMagnetsInHand: 0,
    isNearStation: true,
    isSeatedAtStation: false,
    wasNearStation: true,
    standUpCooldown: 0,
    atCutter: false,
    stationActionTimer: 0,
    printerAnimTimer: 0,
    printerAnimDuration: 0,
    printerTotalSheets: 0,
    cutterAnimTimer: 0,
    cutterAnimDuration: 0,
    cutterTotalSheets: 0,
    stationFeedbackText: null,
    stationFeedbackTimer: 0,
    ...overrides,
  };
}

describe('workstationFlow power disconnect behavior', () => {
  it('pauses thermal printing when power is disconnected, while manual magnet cutting still completes normally', () => {
    const player = makePlayer({ photosOnComputer: 8, uncutSheetsAtStation: 4 });
    let supplies = createSupplies();
    let cutCallbackTotal = 0;

    const flow = createWorkstationFlow({
      player,
      workstationPos: { x: 100, y: 100 },
      cutterPos: { x: 120, y: 100 },
      upgrades: () => ({ turbo_station: 0, pro_sdcard: 0, sneakers: 0 }),
      getSupplies: () => supplies,
      setSupplies: (s) => { supplies = s; },
      spawnParticles: () => {},
      spawnPaperScraps: () => {},
      onCut: (batch) => { cutCallbackTotal += batch; },
      emitHud: () => {},
    });

    // Start printing 8 photos, then start cutting 4 already-printed magnets
    flow.developAtWorkstation();
    assert.equal(flow.photosPrinting(), 8);

    flow.cutAtWorkstation();
    assert.equal(player.atCutter, true);
    assert.equal(player.uncutSheetsAtStation, 0);

    // Power is disconnected (powered = false): tick 10 seconds
    for (let i = 0; i < 20; i++) flow.tickPrinter(0.5, false, 1);

    // Manual guillotine cutting finished completely even without power
    assert.equal(player.cutMagnetsInHand, 4);
    assert.equal(cutCallbackTotal, 4);
    assert.equal(player.cutterAnimTimer, 0);

    // Thermal printer stayed paused while power was out
    assert.equal(flow.photosPrinting(), 8);

    // Reconnect power (powered = true): printing resumes and finishes
    player.atCutter = false;
    for (let i = 0; i < 60; i++) flow.tickPrinter(0.5, true, 1);
    assert.equal(flow.photosPrinting(), 0);
    assert.equal(player.uncutSheetsAtStation, 8);
  });
});
