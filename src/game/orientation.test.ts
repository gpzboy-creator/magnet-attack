import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldAskToRotate } from './orientation.ts';

test('a phone held upright is asked to rotate; landscape phones and desktops are not', () => {
  assert.equal(shouldAskToRotate({ coarsePointer: true, width: 390, height: 844 }), true);
  assert.equal(shouldAskToRotate({ coarsePointer: true, width: 844, height: 390 }), false);
  // a narrow desktop window is not a phone
  assert.equal(shouldAskToRotate({ coarsePointer: false, width: 500, height: 900 }), false);
});
