import test from 'node:test';
import assert from 'node:assert/strict';
import { eveningStartSpot } from './eveningStart.ts';
import { PHOTO_SPOT, PLAYER_CAR_TRUNK_SPOT } from './venueOutside.ts';

test('the evening starts by the photo wall; ?spawn= moves the photographer and turns on debug', () => {
  assert.deepEqual(eveningStartSpot(''), { x: PHOTO_SPOT.x - 60, y: PHOTO_SPOT.y + 40, debug: false });
  assert.deepEqual(eveningStartSpot('?spawn=parking'), { x: PLAYER_CAR_TRUNK_SPOT.x, y: PLAYER_CAR_TRUNK_SPOT.y + 30, debug: true });
  assert.deepEqual(eveningStartSpot('?spawn=-40,250'), { x: -40, y: 250, debug: true });
});
