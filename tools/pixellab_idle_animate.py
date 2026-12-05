"""Generate the photographer's idle (breathing) animation for a direction with PixelLab.

For each direction: take the standing frame from photographer-walk4.png (column 0), crop it to the 256px
canvas PixelLab works in (same crop as Shahar's south export: offset 47,70 inside the 352px cell), and
call POST /v2/animate-with-text-v3 with that frame as both first and last frame (closed loop), 8 frames,
transparent background, and Shahar's prompt (below). PixelLab returns 9 frames (frame 0 = the input).
Writes <out>/grid_<DIR>.png (3x3 x 256px, the same layout as a PixelLab export) for
make_photographer_idle.py.

Cost: 8 generations per direction (5.12.2026). The key is read from ~/.secrets/pixellab_key (never in the repo).

Usage: python3 tools/pixellab_idle_animate.py OUT_DIR SEED DIR [DIR ...]
       e.g. python3 tools/pixellab_idle_animate.py /tmp/idle 7 N NE E SE SW W NW
"""
import base64
import io
import json
import os
import sys
import time
import urllib.request

from PIL import Image

ROWS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
C = 352
CROP = (47, 70)  # 256px PixelLab canvas inside the 352px cell (feet at 252, head centred)
WALK_SHEET = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'aistudio', 'photographer-walk4.png')
API = 'https://api.pixellab.ai/v2'
PROMPT = (
    'The subject remains firmly anchored to the ground with feet planted, maintaining a steady, professional '
    'stance. His torso executes a subtle, rhythmic one-pixel rise and fall, perfectly simulating a controlled '
    'breathing cadence. This gentle expansion causes his head to track the movement with a tiny, natural '
    'vertical bob, avoiding any rotation or nodding. While the camera held in his hands stays locked in a '
    'rock-steady position, the secondary camera hanging from his shoulder strap sways with a soft, '
    'pendulum-like momentum. Static camera, completely locked-off shot. Maintain the crisp 2D pixel art '
    'aesthetic, thick outlines, flat colors, and the strict original perspective throughout the entire fluid '
    'animation.'
)


def call(key, path, body=None):
    req = urllib.request.Request(
        API + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'},
    )
    return json.load(urllib.request.urlopen(req, timeout=60))


def first_frame(d):
    sheet = Image.open(WALK_SHEET).convert('RGBA')
    r = ROWS.index(d)
    return sheet.crop((CROP[0], r * C + CROP[1], CROP[0] + 256, r * C + CROP[1] + 256))


def main():
    out, seed, dirs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    key = open(os.path.expanduser('~/.secrets/pixellab_key')).read().strip()
    jobs = {}
    for d in dirs:
        buf = io.BytesIO()
        first_frame(d).save(buf, 'PNG')
        img = {'type': 'base64', 'base64': base64.b64encode(buf.getvalue()).decode(), 'format': 'png'}
        body = {'first_frame': img, 'last_frame': img, 'action': PROMPT, 'frame_count': 8, 'no_background': True, 'seed': seed}
        jobs[d] = call(key, '/animate-with-text-v3', body)['background_job_id']
        print(d, 'job', jobs[d], flush=True)
    while jobs:
        time.sleep(6)
        for d, job in list(jobs.items()):
            r = call(key, f'/background-jobs/{job}')
            if r['status'] in ('processing', 'pending'):
                continue
            del jobs[d]
            imgs = (r.get('last_response') or {}).get('images', [])
            grid = Image.new('RGBA', (768, 768), (0, 0, 0, 0))
            for k, im in enumerate(imgs[:9]):
                grid.paste(Image.open(io.BytesIO(base64.b64decode(im['base64']))).convert('RGBA'), ((k % 3) * 256, (k // 3) * 256))
            grid.save(os.path.join(out, f'grid_{d}.png'))
            print(d, r['status'], r.get('usage'), len(imgs), flush=True)


if __name__ == '__main__':
    main()
