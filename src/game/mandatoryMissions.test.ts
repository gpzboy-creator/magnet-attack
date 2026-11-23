import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSION_RULES,
  createMandatoryMissions,
  evaluateMandatoryMissions,
  markCarMissionSkipped,
  recordCoupleMissionPhoto,
} from './mandatoryMissions.ts';

test('tracks all 4 mandatory couple missions (couple shoot, chuppah entrance, chuppah ceremony, dancing) and optional car shoot', () => {
  const m = createMandatoryMissions();
  assert.equal(evaluateMandatoryMissions(m).totalMandatory, 4);
  assert.equal(evaluateMandatoryMissions(m).allMandatoryDone, false);

  // Skipping optional car shoot deducts points once, does not count as a missed mandatory mission
  const skip = markCarMissionSkipped(m);
  assert.equal(skip?.penalty, MISSION_RULES.carSkipPenalty);
  assert.equal(markCarMissionSkipped(m), null, 'car skip penalty only applied once');

  // 1. Couple shoot (2 shots)
  recordCoupleMissionPhoto(m, { phase: 'couple_shoot', coupleShootStage: 'tour' });
  const cDone = recordCoupleMissionPhoto(m, { phase: 'couple_shoot', coupleShootStage: 'tour' });
  assert.equal(cDone.justCompleted?.id, 'couple_shoot');

  // 2. Chuppah entrance (1 shot during groom/bride aisle walk)
  const eDone = recordCoupleMissionPhoto(m, { phase: 'ceremony', ceremonyStage: 'bride' });
  assert.equal(eDone.justCompleted?.id, 'chuppah_entrance');

  // 3. Under the chuppah (1 shot during vows/after)
  const hDone = recordCoupleMissionPhoto(m, { phase: 'ceremony', ceremonyStage: 'vows' });
  assert.equal(hDone.justCompleted?.id, 'chuppah_ceremony');

  // 4. Dancing (2 shots)
  recordCoupleMissionPhoto(m, { phase: 'dancing' });
  const dDone = recordCoupleMissionPhoto(m, { phase: 'dancing2' });
  assert.equal(dDone.justCompleted?.id, 'dancing');

  const summary = evaluateMandatoryMissions(m);
  assert.equal(summary.allMandatoryDone, true);
  assert.equal(summary.completedMandatory, 4);
  assert.equal(summary.endPenalty, 0);
});
