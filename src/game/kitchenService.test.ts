import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KITCHEN_DOORS,
  KITCHEN_SERVICE,
  buildDinnerTray,
  createTrayStands,
  evaluateWaiterBump,
  standForTable,
} from './kitchenService.ts';
import { HALL_LAYOUT, HALL_TABLES } from './hallLayout.ts';

test('four folding tray stands cover all 7 banquet tables and sit inside the hall', () => {
  const stands = createTrayStands();
  assert.equal(stands.length, 4);
  for (const s of stands) {
    assert.ok(Math.hypot(s.x, s.y) < HALL_LAYOUT.hallRadius, `stand ${s.id} inside hall`);
  }
  for (const t of HALL_TABLES) {
    const assigned = standForTable(stands, t.id);
    assert.ok(assigned.tableIds.includes(t.id), `table ${t.id} has an assigned stand`);
  }
  assert.ok(Math.abs(KITCHEN_DOORS.pickupPoint.x) <= HALL_LAYOUT.hallRadius + 20);
  assert.ok(KITCHEN_DOORS.x < 0, 'kitchen sits on the west back-of-house wall beside the banquet tables');
});

test('buildDinnerTray produces 3 to 4 full plates of beef, chicken, or fish', () => {
  for (let i = 0; i < 20; i++) {
    const tray = buildDinnerTray();
    assert.ok(tray.length >= KITCHEN_SERVICE.minPlatesPerTray && tray.length <= KITCHEN_SERVICE.maxPlatesPerTray);
    for (const p of tray) {
      assert.equal(p.state, 'full');
      assert.ok(['beef', 'chicken', 'fish'].includes(p.dish));
    }
  }
});

test('evaluateWaiterBump drops the tray and deducts points only when the waiter is carrying', () => {
  assert.deepEqual(evaluateWaiterBump(false), { dropped: false, scorePenalty: 0 });
  assert.deepEqual(evaluateWaiterBump(true), { dropped: true, scorePenalty: KITCHEN_SERVICE.trayDropScorePenalty });
});
