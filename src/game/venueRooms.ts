/**
 * Back rooms laid out like a real event venue (Shahar, 19.11):
 *
 *   hall ── 🚻 restroom foyer ─┬─ ♀ women's room (5 stalls, island sinks, hand dryer, plant)
 *   (front edge, by the exit)  ├─ ♂ men's room   (5 stalls, island sinks, hand dryer, plant)
 *                              └─ ♿ accessible restroom (east end, by the lobby — where it always was)
 *   lobby ── 💍 bridal suite (vanity, sofa, flowers) — the bride & groom wait here before the
 *            chuppah and before the dancing.
 * The restrooms open straight off the hall (no long corridor); the kitchen stays at the back of house.
 *
 * Rooms and door frames are code-drawn; the rooms are marked by a low gold border instead of walls.
 * Furniture is PixelLab art (docs/ASSETS.md, tools/make_room_props.py).
 */

import { worldToIso } from './rules.ts';
import { drawPropSprite, type PropSprite } from './venueProps.ts';

interface Rect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** The lobby's south edge (LOBBY.maxY in venueOutside.ts). */
const LOBBY_FRONT_Y = 370;

type RoomKind = 'suite' | 'tiles' | 'corridor' | 'service' | 'office';
interface Room {
  id: string;
  r: Rect;
  kind: RoomKind;
}

export const BRIDAL_SUITE: Rect = { minX: 558, maxX: 686, minY: 380, maxY: 620 };
/** Hall floor between the walkable dance-hall disk and its front edge, leading to the restroom door. */
const HALL_APRON: Rect = { minX: 240, maxX: 440, minY: 220, maxY: 440 };
const FOYER: Rect = { minX: 220, maxX: 502, minY: 452, maxY: 506 };
const WOMEN: Rect = { minX: 220, maxX: 330, minY: 516, maxY: 730 };
/** Where it always was (by the lobby), now opening onto the east end of the restroom foyer. */
const ACCESSIBLE: Rect = { minX: 450, maxX: 496, minY: 392, maxY: 446 };
const MEN: Rect = { minX: 342, maxX: 452, minY: 516, maxY: 730 };
/** Four side rooms around the hall where the photographer can set up the workstation (some with outlets, some without). */
export const STORAGE_ROOM: Rect = { minX: -610, maxX: -452, minY: -260, maxY: -90 };
export const STAFF_ROOM: Rect = { minX: -610, maxX: -452, minY: 40, maxY: 220 };
/** Catering kitchen behind the west-wall swinging doors, directly serving the banquet tables & next to the staff room. */
export const KITCHEN_ROOM: Rect = { minX: -620, maxX: -452, minY: 235, maxY: 425 };
export const MEDIA_ROOM: Rect = { minX: 452, maxX: 620, minY: -145, maxY: 65 };
export const VIP_OFFICE: Rect = { minX: -260, maxX: -70, minY: 452, maxY: 610 };

const ROOMS: Room[] = [
  { id: 'suite', r: BRIDAL_SUITE, kind: 'suite' },
  { id: 'foyer', r: FOYER, kind: 'corridor' },
  { id: 'women', r: WOMEN, kind: 'tiles' },
  { id: 'accessible', r: ACCESSIBLE, kind: 'tiles' },
  { id: 'men', r: MEN, kind: 'tiles' },
  { id: 'storage', r: STORAGE_ROOM, kind: 'service' },
  { id: 'staff', r: STAFF_ROOM, kind: 'service' },
  { id: 'kitchen', r: KITCHEN_ROOM, kind: 'tiles' },
  { id: 'media', r: MEDIA_ROOM, kind: 'office' },
  { id: 'vip_office', r: VIP_OFFICE, kind: 'office' },
];

interface Door {
  r: Rect;
  /** 'h' = in a wall along x (north/south), 'v' = in a wall along y (east/west). */
  axis: 'h' | 'v';
  sign?: { text: string; color: string };
}

const DOORS: Door[] = [
  { r: { minX: 300, maxX: 336, minY: FOYER.minY - 16, maxY: FOYER.minY + 6 }, axis: 'h', sign: { text: '🚻 שירותים', color: '#e0f2fe' } },
  { r: { minX: 607, maxX: 631, minY: LOBBY_FRONT_Y - 6, maxY: BRIDAL_SUITE.minY + 6 }, axis: 'h', sign: { text: '💍 חדר חתן וכלה', color: '#fbcfe8' } },
  { r: { minX: 263, maxX: 287, minY: FOYER.maxY - 6, maxY: WOMEN.minY + 6 }, axis: 'h', sign: { text: '♀ נשים', color: '#fbcfe8' } },
  { r: { minX: 461, maxX: 485, minY: ACCESSIBLE.maxY - 6, maxY: FOYER.minY + 6 }, axis: 'h', sign: { text: '♿ נגישים', color: '#bfdbfe' } },
  { r: { minX: 385, maxX: 409, minY: FOYER.maxY - 6, maxY: MEN.minY + 6 }, axis: 'h', sign: { text: '♂ גברים', color: '#bfdbfe' } },
  { r: { minX: STORAGE_ROOM.maxX - 4, maxX: -424, minY: -195, maxY: -155 }, axis: 'v', sign: { text: '📦 חדר ציוד (ללא שקע)', color: '#cbd5e1' } },
  { r: { minX: STAFF_ROOM.maxX - 4, maxX: -424, minY: 110, maxY: 150 }, axis: 'v', sign: { text: '🧑‍🍳 חדר צוות ⚡', color: '#fef08a' } },
  { r: { minX: KITCHEN_ROOM.maxX - 4, maxX: -424, minY: 274, maxY: 326 }, axis: 'v' },
  { r: { minX: 424, maxX: MEDIA_ROOM.minX + 4, minY: -60, maxY: -20 }, axis: 'v', sign: { text: '🎥 חדר מדיה (ללא שקע)', color: '#cbd5e1' } },
  { r: { minX: -185, maxX: -145, minY: 424, maxY: VIP_OFFICE.minY + 4 }, axis: 'h', sign: { text: '💼 משרד אירועים ⚡', color: '#fef08a' } },
];

export const ROOMS_WALKABLE: Rect[] = [HALL_APRON, ...ROOMS.map((rm) => rm.r), ...DOORS.map((d) => d.r)];

/** Doorways leading into the side rooms around the hall (used by cord hazard checks). */
export const SIDE_ROOM_DOORWAYS: Rect[] = DOORS.slice(5).map((d) => d.r);

/** True when (x, y) lies inside one of the indoor rooms around the hall (shielded from rain & hidden from dancers). */
export function isInsideIndoorRoom(x: number, y: number): boolean {
  return ROOMS.some((rm) => x >= rm.r.minX && x <= rm.r.maxX && y >= rm.r.minY && y <= rm.r.maxY)
    || DOORS.some((d) => x >= d.r.minX && x <= d.r.maxX && y >= d.r.minY && y <= d.r.maxY);
}

// Furniture: PixelLab sprites placed by their floor footprint (left ground corner = minX, maxY).
// Measured by tools/make_room_props.py; `s` sets the footprint: lx·s × ly·s world units.
const ROOM_SPRITES = {
  vanity: { file: 'assets/aistudio/room-vanity.png', ax: 0, ay: 223, lx: 50, ly: 124, h: 249, s: 0.355 },
  sofa: { file: 'assets/aistudio/room-sofa.png', ax: 0, ay: 178, lx: 92, ly: 154, h: 225, s: 0.31 },
  flowers: { file: 'assets/aistudio/room-flowers.png', ax: 29, ay: 235, lx: 40, ly: 46, h: 256, s: 0.3 },
  stall: { file: 'assets/aistudio/room-stall.png', ax: 0, ay: 195, lx: 124, ly: 126, h: 258, s: 0.32 },
  accessible: { file: 'assets/aistudio/room-accessible.png', ax: 0, ay: 123, lx: 112, ly: 112, h: 180, s: 0.34 },
  island: { file: 'assets/aistudio/room-island.png', ax: 4, ay: 165, lx: 118, ly: 123, h: 225, s: 0.25 },
  dryer: { file: 'assets/aistudio/room-dryer.png', ax: 0, ay: 205, lx: 122, ly: 80, h: 267, s: 0.085 },
  plant: { file: 'assets/aistudio/room-plant.png', ax: 3, ay: 215, lx: 92, ly: 92, h: 262, s: 0.16 },
} satisfies Record<string, PropSprite>;
type RoomProp = keyof typeof ROOM_SPRITES;

interface Placed {
  prop: RoomProp;
  minX: number;
  maxY: number;
  /** Height above the floor (wall-mounted pieces). */
  z?: number;
  /** Wall-mounted: no collision box. */
  onWall?: boolean;
}

/** Five stalls in a row along a room's west side, doors facing the room. */
const stallRow = (minX: number): Placed[] => [558, 598, 638, 678, 718].map((maxY) => ({ prop: 'stall' as const, minX, maxY }));

const PLACED: Placed[] = [
  // bridal suite: vanity and sofa on the west side (kept off it: the sprites' backs lean back)
  { prop: 'vanity', minX: 570, maxY: 470 },
  { prop: 'sofa', minX: 570, maxY: 596 },
  { prop: 'flowers', minX: 664, maxY: 412 },
  // restroom foyer decor
  { prop: 'plant', minX: 226, maxY: 500 },
  { prop: 'flowers', minX: 488, maxY: 500 },
  // accessible restroom: a corner unit with its own grab bars and basin
  { prop: 'accessible', minX: 454, maxY: 442 },
  // women's room
  ...stallRow(224),
  { prop: 'island', minX: 284, maxY: 640 },
  { prop: 'dryer', minX: 306, maxY: 524, z: 30, onWall: true },
  { prop: 'plant', minX: 312, maxY: 726 },
  // men's room
  ...stallRow(346),
  { prop: 'island', minX: 406, maxY: 640 },
  { prop: 'dryer', minX: 428, maxY: 524, z: 30, onWall: true },
  { prop: 'plant', minX: 434, maxY: 726 },
  // new side rooms corner decor (leaving the center wide open for workstation + board)
  { prop: 'plant', minX: 598, maxY: -120 },
  { prop: 'plant', minX: -92, maxY: 598 },
];

const footprint = (pl: Placed): Rect => {
  const sp = ROOM_SPRITES[pl.prop];
  return { minX: pl.minX, maxX: pl.minX + sp.lx * sp.s, minY: pl.maxY - sp.ly * sp.s, maxY: pl.maxY };
};

export const ROOM_OBSTACLES: Array<{ kind: 'box'; minX: number; minY: number; maxX: number; maxY: number }> = PLACED.filter(
  (pl) => !pl.onWall
).map((pl) => ({ kind: 'box' as const, ...footprint(pl) }));

/** Where the bride and groom wait in the suite (in front of the sofa). */
export const SUITE_SPOTS = {
  bride: { x: 628, y: 586 },
  groom: { x: 632, y: 562 },
};

/** Walking route from the suite into the hall for the grand entrance (suite → lobby → hall door → dance floor). */
export const SUITE_TO_HALL: Array<{ x: number; y: number }> = [
  { x: 619, y: BRIDAL_SUITE.minY + 14 },
  { x: 619, y: LOBBY_FRONT_Y - 20 },
  { x: 560, y: 236 },
  { x: 445, y: 236 },
  { x: 300, y: 200 },
  { x: 0, y: 2 },
];

/** A guest's visit to the restrooms from the yard: garden gate → lobby → hall exit → restroom foyer (and back). */
export const YARD_TO_RESTROOM: Array<{ x: number; y: number }> = [
  { x: 720, y: 240 },
  { x: 675, y: 240 },
  { x: 560, y: 300 },
  { x: 460, y: 236 },
  { x: 318, y: 300 },
  { x: 318, y: FOYER.minY - 10 },
  { x: 318, y: (FOYER.minY + FOYER.maxY) / 2 },
];

const roomImgs = new Map<RoomProp, HTMLImageElement>();
function roomImg(prop: RoomProp): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = roomImgs.get(prop);
  if (!img) {
    img = new Image();
    img.src = `${import.meta.env?.BASE_URL ?? '/'}${ROOM_SPRITES[prop].file}`;
    roomImgs.set(prop, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

function p(ox: number, oy: number, x: number, y: number, z = 0) {
  const i = worldToIso(x, y, z);
  return { x: ox + i.x, y: oy + i.y };
}

function poly(ctx: CanvasRenderingContext2D, ox: number, oy: number, pts: Array<[number, number, number]>, fill: string) {
  ctx.beginPath();
  pts.forEach(([x, y, z], i) => {
    const q = p(ox, oy, x, y, z);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function floor(ctx: CanvasRenderingContext2D, ox: number, oy: number, r: Rect, fill: string) {
  poly(ctx, ox, oy, [[r.minX, r.minY, 0], [r.maxX, r.minY, 0], [r.maxX, r.maxY, 0], [r.minX, r.maxY, 0]], fill);
}

function box(ctx: CanvasRenderingContext2D, ox: number, oy: number, r: Rect, h: number, top: string, faceY: string, faceX: string, z0 = 0) {
  poly(ctx, ox, oy, [[r.minX, r.maxY, z0], [r.maxX, r.maxY, z0], [r.maxX, r.maxY, h], [r.minX, r.maxY, h]], faceY);
  poly(ctx, ox, oy, [[r.maxX, r.minY, z0], [r.maxX, r.maxY, z0], [r.maxX, r.maxY, h], [r.maxX, r.minY, h]], faceX);
  poly(ctx, ox, oy, [[r.minX, r.minY, h], [r.maxX, r.minY, h], [r.maxX, r.maxY, h], [r.minX, r.maxY, h]], top);
}

function label(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, size = 10) {
  ctx.save();
  ctx.font = `bold ${size}px "Heebo", sans-serif`;
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * No walls (Shahar, 19.11): each room is marked by a low gold-edged border on the floor instead,
 * so the photographer and the couple inside are never hidden. Door frames and signs stay.
 */
const WALL_H = 3;
const WALL_T = 3;
const WALL = { top: '#c9a54a', faceY: '#8a6d2f', faceX: '#a3823b' };
const GOLD = { top: '#c9a54a', faceY: '#8a6d2f', faceX: '#a3823b' };

/** Floors (ground layer, under everything). */
export function drawRoomsGround(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
  for (const rm of ROOMS) {
    const r = rm.r;
    if (rm.kind === 'suite') {
      floor(ctx, ox, oy, r, '#e9cfd2');
      // gold-edged rug in front of the sofa
      floor(ctx, ox, oy, { minX: 610, maxX: 664, minY: 520, maxY: 608 }, '#f6e3e5');
      ctx.strokeStyle = '#c9a54a';
      ctx.lineWidth = 1.2;
      const q = [p(ox, oy, 612, 522), p(ox, oy, 662, 522), p(ox, oy, 662, 606), p(ox, oy, 612, 606)];
      ctx.beginPath();
      q.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.stroke();
    } else if (rm.kind === 'tiles') {
      floor(ctx, ox, oy, r, '#d8e2e6');
      for (let x = r.minX; x < r.maxX; x += 14) {
        for (let y = r.minY; y < r.maxY; y += 14) {
          if (Math.floor((x - r.minX + y - r.minY) / 14) % 2 === 0) continue;
          floor(ctx, ox, oy, { minX: x, maxX: Math.min(r.maxX, x + 14), minY: y, maxY: Math.min(r.maxY, y + 14) }, '#c8d4d9');
        }
      }
    } else if (rm.kind === 'service') {
      // Back-of-house storage / staff room: cool slate concrete tiles
      floor(ctx, ox, oy, r, '#94a3b8');
      for (let x = r.minX; x < r.maxX; x += 26) {
        for (let y = r.minY; y < r.maxY; y += 26) {
          if (Math.floor((x - r.minX) / 26 + (y - r.minY) / 26) % 2 === 0) continue;
          floor(ctx, ox, oy, { minX: x, maxX: Math.min(r.maxX, x + 26), minY: y, maxY: Math.min(r.maxY, y + 26) }, '#8596ab');
        }
      }
    } else if (rm.kind === 'office') {
      // Media room / VIP event office: warm timber parquet with subtle inner carpet
      floor(ctx, ox, oy, r, '#b69574');
      floor(ctx, ox, oy, { minX: r.minX + 18, maxX: r.maxX - 18, minY: r.minY + 18, maxY: r.maxY - 18 }, '#cbb194');
    } else {
      // corridor / foyer: warm stone with a runner
      floor(ctx, ox, oy, r, '#cfc3b2');
      const runner = r.maxX - r.minX < r.maxY - r.minY
        ? { minX: r.minX + 12, maxX: r.maxX - 12, minY: r.minY + 4, maxY: r.maxY - 4 }
        : { minX: r.minX + 4, maxX: r.maxX - 4, minY: r.minY + 12, maxY: r.maxY - 12 };
      floor(ctx, ox, oy, runner, '#6b1d2b');
    }
  }
  for (const d of DOORS) floor(ctx, ox, oy, d.r, '#b9a58a');
  // the rooms' borders (instead of walls): a low gold curb on the floor
  for (const s of WALL_SEGMENTS) box(ctx, ox, oy, s, WALL_H, WALL.top, WALL.faceY, WALL.faceX);
}

/** Wall segments around every room, with gaps where the doors are. */
function wallSegments(): Rect[] {
  const segs: Rect[] = [];
  const along = (from: number, to: number, gaps: Array<[number, number]>, make: (a: number, b: number) => Rect) => {
    let cur = from;
    for (const [g0, g1] of [...gaps].sort((a, b) => a[0] - b[0])) {
      if (g1 <= from || g0 >= to) continue;
      if (g0 > cur) segs.push(make(cur, g0));
      cur = Math.max(cur, g1);
    }
    if (cur < to) segs.push(make(cur, to));
  };
  for (const { r } of ROOMS) {
    const hGaps = (y: number) =>
      DOORS.filter((d) => d.axis === 'h' && d.r.minY <= y + 1 && d.r.maxY >= y - 1).map((d) => [d.r.minX, d.r.maxX] as [number, number]);
    const vGaps = (x: number) =>
      DOORS.filter((d) => d.axis === 'v' && d.r.minX <= x + 1 && d.r.maxX >= x - 1).map((d) => [d.r.minY, d.r.maxY] as [number, number]);
    along(r.minX - WALL_T, r.maxX + WALL_T, hGaps(r.minY), (a, b) => ({ minX: a, maxX: b, minY: r.minY - WALL_T, maxY: r.minY }));
    along(r.minX - WALL_T, r.maxX + WALL_T, hGaps(r.maxY), (a, b) => ({ minX: a, maxX: b, minY: r.maxY, maxY: r.maxY + WALL_T }));
    along(r.minY, r.maxY, vGaps(r.minX), (a, b) => ({ minX: r.minX - WALL_T, maxX: r.minX, minY: a, maxY: b }));
    along(r.minY, r.maxY, vGaps(r.maxX), (a, b) => ({ minX: r.maxX, maxX: r.maxX + WALL_T, minY: a, maxY: b }));
  }
  return segs;
}
const WALL_SEGMENTS = wallSegments();

export interface RoomDrawable {
  sortY: number;
  draw: () => void;
}

/** Walls, door frames + signs and furniture, depth-sorted with the people. */
export function getRoomDrawables(ctx: CanvasRenderingContext2D, ox: number, oy: number, t: number): RoomDrawable[] {
  const at = (x: number, y: number) => worldToIso(x, y).y;
  const list: RoomDrawable[] = [];

  // gold door frames with signs
  for (const d of DOORS) {
    if (!d.sign) continue;
    const sign = d.sign;
    const r = d.r;
    list.push({
      sortY: at(r.maxX, r.maxY),
      draw: () => {
        const postH = 64;
        if (d.axis === 'h') {
          const y = (r.minY + r.maxY) / 2;
          for (const x of [r.minX, r.maxX]) box(ctx, ox, oy, { minX: x - 2, maxX: x + 1, minY: y - 2, maxY: y + 2 }, postH, GOLD.top, GOLD.faceY, GOLD.faceX);
          box(ctx, ox, oy, { minX: r.minX - 2, maxX: r.maxX + 1, minY: y - 2, maxY: y + 2 }, postH + 6, GOLD.top, GOLD.faceY, GOLD.faceX, postH);
          const s = p(ox, oy, (r.minX + r.maxX) / 2, y + 2, postH + 16);
          label(ctx, s.x, s.y, sign.text, sign.color, 10);
        } else {
          const x = (r.minX + r.maxX) / 2;
          for (const y of [r.minY, r.maxY]) box(ctx, ox, oy, { minX: x - 2, maxX: x + 2, minY: y - 2, maxY: y + 1 }, postH, GOLD.top, GOLD.faceY, GOLD.faceX);
          box(ctx, ox, oy, { minX: x - 2, maxX: x + 2, minY: r.minY - 2, maxY: r.maxY + 1 }, postH + 6, GOLD.top, GOLD.faceY, GOLD.faceX, postH);
          const s = p(ox, oy, x + 2, (r.minY + r.maxY) / 2, postH + 16);
          label(ctx, s.x, s.y, sign.text, sign.color, 10);
        }
      },
    });
  }

  // furniture sprites (PixelLab)
  for (const pl of PLACED) {
    const fp = footprint(pl);
    list.push({
      sortY: at((fp.minX + fp.maxX) / 2, (fp.minY + fp.maxY) / 2) + (pl.onWall ? -2 : 0),
      draw: () => {
        // no walls any more: a wall-mounted piece hangs on its own small white panel
        if (pl.onWall) box(ctx, ox, oy, { minX: fp.minX - 2, maxX: fp.maxX + 2, minY: fp.minY - 4, maxY: fp.minY - 1 }, (pl.z ?? 0) + 18, '#f8fafc', '#cbd5e1', '#94a3b8');
        const img = roomImg(pl.prop);
        if (img) drawPropSprite(ctx, img, ROOM_SPRITES[pl.prop], ox, oy, pl.minX, pl.maxY, pl.z ?? 0);
      },
    });
  }
  void t;
  return list;
}
