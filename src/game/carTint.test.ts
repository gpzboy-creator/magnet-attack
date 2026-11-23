import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_PAINT, filterNeedsMask, isPaintPixel, keepGlassAndLights } from './carTint.ts';

test('car tint (23.11): red paint is recoloured, light-blue glass and white chrome are kept', () => {
  const red = CAR_PAINT['red-hatch'];
  assert.equal(isPaintPixel(220, 40, 45, red), true);
  assert.equal(isPaintPixel(150, 200, 235, red), false, 'glass');
  assert.equal(isPaintPixel(240, 240, 240, red), false, 'chrome / highlight');
  assert.equal(isPaintPixel(40, 40, 40, 'grey'), true, 'black paint of a grey car');
  assert.equal(isPaintPixel(150, 200, 235, 'grey'), false, 'glass of a grey car');
  assert.equal(isPaintPixel(230, 30, 30, 'grey'), false, 'tail light of a grey car');
});

test('car tint: non-paint pixels go back to the original colour, paint keeps the tint', () => {
  const original = new Uint8ClampedArray([220, 40, 45, 255, 150, 200, 235, 255]);
  const tinted = new Uint8ClampedArray([40, 160, 50, 255, 230, 150, 200, 255]);
  keepGlassAndLights(original, tinted, CAR_PAINT['red-hatch']);
  assert.deepEqual([...tinted], [40, 160, 50, 255, 150, 200, 235, 255]);
  const shadow = new Uint8ClampedArray([40, 40, 40, 120]);
  const tintedShadow = new Uint8ClampedArray([30, 40, 120, 120]);
  keepGlassAndLights(shadow, tintedShadow, 'grey');
  assert.deepEqual([...tintedShadow], [40, 40, 40, 120], 'the ground shadow keeps its colour');
  assert.equal(filterNeedsMask('hue-rotate(115deg) saturate(0.65)'), true);
  assert.equal(filterNeedsMask('brightness(0.72) contrast(1.08)'), false);
});
