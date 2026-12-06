"""Photographer walk sheet from the PixelLab character (5.12.2026).

The photographer is a PixelLab character: Pro Flash from our south standing frame (character
0ef37a11-…), then a 'no backpack' state (d22419dc-586c-4e94-9d71-d0736a20771d) because the first
back views had an invented backpack, then the website 'walking' template (v3, 8 frames, seed 7) in
all 8 directions. Download the character ZIP with GET /mcp/characters/{id}/download and unzip it.

The character's 256px canvas is registered like our 256px crop of the standing cell (offset 47,70 in
the 352px cell; the south rotation is pixel-identical to our standing frame), so frames are pasted at
that offset. Each frame is then moved up/down so its lowest foot stands on the baseline (cell bottom
- 30px): the planted foot never floats or sinks.

Usage: python3 tools/make_photographer_pixellab_walk.py OUT.png UNZIPPED_CHARACTER_DIR
"""
import glob
import os
import sys

from PIL import Image

ROWS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
PL = {'N': 'north', 'NE': 'north-east', 'E': 'east', 'SE': 'south-east', 'S': 'south', 'SW': 'south-west', 'W': 'west', 'NW': 'north-west'}
C = 352
FRAMES = 8
OFFSET = (47, 70)
BASELINE = C - 30


def main():
    out_path, root = sys.argv[1], sys.argv[2]
    anim = glob.glob(os.path.join(root, '*', 'animations', 'walking'))[0]
    out = Image.new('RGBA', (C * FRAMES, C * len(ROWS)), (0, 0, 0, 0))
    for r, d in enumerate(ROWS):
        files = sorted(glob.glob(os.path.join(anim, PL[d], 'frame_*.png')))
        assert len(files) == FRAMES, (d, len(files))
        for k, f in enumerate(files):
            fr = Image.open(f).convert('RGBA')
            bottom = fr.getbbox()[3]
            dy = BASELINE - (OFFSET[1] + bottom)
            out.paste(fr, (k * C + OFFSET[0], r * C + OFFSET[1] + dy), fr)
    out.save(out_path, optimize=True)
    print('saved', out_path)


if __name__ == '__main__':
    main()
