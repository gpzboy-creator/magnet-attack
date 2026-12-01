"""Photographer idle ("at rest") animation sheet.

Input: PixelLab idle animation exports, 3x3 grid of 256px frames per direction (same layout as the
shoot animation, see make_photographer_shoot.py). Frame 0 is the standing pose.
Output: rows N,NE,E,SE,S,SW,W,NW x 9 columns of 352px cells, head centred in the cell and feet on
the baseline (cell bottom - 30px), the same registration as photographer-walk4.png / photographer-shoot.png.
Directions without an export stay empty (the game falls back to the single standing frame).

Usage: python3 tools/make_photographer_idle.py OUT.png S=path/to/south.png [SE=...] ...
"""
import sys

import numpy as np
from PIL import Image

ROWS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
C = 352
BASELINE_FROM_BOTTOM = 30


def cell(im, k):
    return im.crop(((k % 3) * 256, (k // 3) * 256, (k % 3) * 256 + 256, (k // 3) * 256 + 256))


def head_cx(img):
    a = np.array(img)[..., 3] > 128
    h = a.shape[0]
    ys, xs = np.where(a[: int(h * 0.12)])
    return xs.mean()


def main():
    out_path = sys.argv[1]
    sources = dict(arg.split('=', 1) for arg in sys.argv[2:])
    out = Image.new('RGBA', (C * 9, C * 8), (0, 0, 0, 0))
    for r, d in enumerate(ROWS):
        if d not in sources:
            continue
        im = Image.open(sources[d]).convert('RGBA')
        # One offset for the whole row (from frame 0) so the breathing motion is kept, not re-centred
        c0 = cell(im, 0)
        bb = c0.getbbox()
        hx = bb[0] + head_cx(c0.crop(bb))
        ox = round(C / 2 - hx)
        oy = C - BASELINE_FROM_BOTTOM - bb[3]
        for k in range(9):
            c = cell(im, k)
            out.paste(c, (k * C + ox, r * C + oy), c)
        print(d, 'offset', ox, oy)
    out.save(out_path, optimize=True)


if __name__ == '__main__':
    main()
