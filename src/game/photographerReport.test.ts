import test from 'node:test';
import assert from 'node:assert/strict';
import { computePhotographerReport } from './photographerReport.ts';
import { createMandatoryMissions, markCarMissionSkipped, recordCoupleMissionPhoto } from './mandatoryMissions.ts';
import { createEventManager } from './eventManager.ts';
import { createCampingWagon } from './campingWagon.ts';

test('computePhotographerReport produces high final grade when all 5 stakeholders are happy', () => {
  const missions = createMandatoryMissions();
  recordCoupleMissionPhoto(missions, { phase: 'couple_shoot', coupleShootStage: 'car_wait' });
  recordCoupleMissionPhoto(missions, { phase: 'couple_shoot', coupleShootStage: 'car_wait' });
  recordCoupleMissionPhoto(missions, { phase: 'couple_shoot', coupleShootStage: 'tour' });
  recordCoupleMissionPhoto(missions, { phase: 'couple_shoot', coupleShootStage: 'tour' });
  recordCoupleMissionPhoto(missions, { phase: 'ceremony', ceremonyStage: 'bride' });
  recordCoupleMissionPhoto(missions, { phase: 'ceremony', ceremonyStage: 'vows' });
  recordCoupleMissionPhoto(missions, { phase: 'dancing' });
  recordCoupleMissionPhoto(missions, { phase: 'dancing2' });

  const report = computePhotographerReport({
    happyShare: 0.95,
    photographedShare: 0.9,
    brokenPromises: 0,
    magnetsPrinted: 24,
    missions,
    manager: createEventManager(),
    wagon: createCampingWagon(true),
    boardZone: 'ideal',
    djChatCount: 2,
    spillsCount: 0,
  });

  assert.equal(report.breakdown.length, 5);
  assert.ok(report.finalGrade >= 95, `expected >= 95, got ${report.finalGrade}`);
  assert.equal(report.breakdown.find((s) => s.id === 'couple')?.score, 100);
  assert.equal(report.breakdown.find((s) => s.id === 'management')?.score, 100);
  assert.equal(report.breakdown.find((s) => s.id === 'dj')?.score, 100);
});

test('computePhotographerReport reflects penalties from hostile manager, skipped car, spills, and crowded DJ floor', () => {
  const missions = createMandatoryMissions();
  markCarMissionSkipped(missions);
  const manager = createEventManager();
  manager.grudgeActive = true;
  manager.unplugCount = 1;
  const wagon = createCampingWagon(true);
  wagon.cordHazard = 'traffic';
  wagon.cordTripCount = 2;

  const report = computePhotographerReport({
    happyShare: 0.45,
    photographedShare: 0.4,
    brokenPromises: 2,
    magnetsPrinted: 4,
    missions,
    manager,
    wagon,
    boardZone: 'too_close',
    djChatCount: 0,
    spillsCount: 2,
  });

  assert.ok(report.finalGrade < 45, `expected low grade, got ${report.finalGrade}`);
  assert.ok((report.breakdown.find((s) => s.id === 'management')?.score ?? 100) < 40);
  assert.ok((report.breakdown.find((s) => s.id === 'bar')?.score ?? 100) < 80);
  assert.ok((report.breakdown.find((s) => s.id === 'dj')?.score ?? 100) < 70);
});
