/**
 * Recolouring a parked-car sprite without touching its glass and lights (Shahar 23.11: a CSS
 * hue-rotate on the whole sprite gave green cars pink windows and blue tail lights).
 * The game draws the filtered sprite, then puts back the original pixels that are not body paint.
 */

/** What the body paint of each sprite looks like: a hue (degrees) for coloured cars, 'grey' for white / grey / black ones. */
export type CarPaint = { hue: number; minSat?: number; range?: number } | 'grey';

export const CAR_PAINT: Record<string, CarPaint> = {
  white: 'grey',
  'black-suv': 'grey',
  'red-hatch': { hue: 355 },
  'silver-van': 'grey',
  'blue-hybrid': { hue: 205 },
  'yellow-taxi': { hue: 48 },
  'beige-sedan': { hue: 32, minSat: 0.06, range: 40 }, // pale paint: its highlights are barely coloured
  'mazda-6': 'grey',
  'mazda-5': 'grey',
  terios: { hue: 355 },
  'corolla-cross': 'grey',
  sportage: 'grey',
  tucson: { hue: 215 },
  elantra: 'grey',
  octavia: 'grey',
  i10: { hue: 355 },
  'mazda-2': 'grey',
  'model-y': 'grey',
  wedding: 'grey',
};

/** How far from the paint hue (degrees) a pixel still counts as paint. */
const HUE_RANGE = 28;
/** Below this saturation a pixel is grey (paint of a grey car; glass and chrome of a coloured one). */
const GREY_SAT = 0.2;
/** Above this saturation a pixel on a grey car is glass or a light, not paint. */
const GREY_MAX_SAT = 0.2;

function hueSat(r: number, g: number, b: number): { hue: number; sat: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const sat = max === 0 ? 0 : d / max;
  if (d === 0) return { hue: 0, sat };
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  return { hue, sat };
}

/** Is this pixel body paint (to be recoloured), rather than glass, lights, tyres or chrome? */
export function isPaintPixel(r: number, g: number, b: number, paint: CarPaint): boolean {
  const { hue, sat } = hueSat(r, g, b);
  if (paint === 'grey') return sat <= GREY_MAX_SAT;
  if (sat < (paint.minSat ?? GREY_SAT)) return false;
  const dh = Math.abs(((hue - paint.hue + 540) % 360) - 180);
  return dh <= (paint.range ?? HUE_RANGE);
}

/** Put back the original pixels that are not paint: `tinted` (RGBA, same size) is changed in place. */
export function keepGlassAndLights(original: Uint8ClampedArray, tinted: Uint8ClampedArray, paint: CarPaint): void {
  for (let i = 0; i < original.length; i += 4) {
    if (original[i + 3] === 0) continue;
    // semi-transparent pixels are the sprite's ground shadow and soft edges, not paint
    if (original[i + 3] < 200 || !isPaintPixel(original[i], original[i + 1], original[i + 2], paint)) {
      tinted[i] = original[i];
      tinted[i + 1] = original[i + 1];
      tinted[i + 2] = original[i + 2];
      tinted[i + 3] = original[i + 3];
    }
  }
}

/** Only colour-changing filters need the mask; brightness / contrast alone may darken the glass too. */
export function filterNeedsMask(filter: string): boolean {
  return /hue-rotate|sepia/.test(filter);
}
