"""Run PixelLab generate-with-style-v2 jobs in parallel and save the results.

usage: python3 pixellab_style_jobs.py <jobs.json> <out_dir>
jobs.json: [{"name": "...", "style": ["path.png", ...], "description": "...", "seed": 7}, ...]

The API key is read from ~/.secrets/pixellab_key (never from the repo). Each job costs about 15
generations at the car sprites' size (270x181). Results: <out_dir>/<name>_<i>.png
"""
import base64, json, os, sys, time, urllib.request
from PIL import Image

API = 'https://api.pixellab.ai/v2'
KEY = open(os.path.expanduser('~/.secrets/pixellab_key')).read().strip()


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())


def style_image(path):
    im = Image.open(path)
    b64 = base64.b64encode(open(path, 'rb').read()).decode()
    return {'image': {'type': 'base64', 'base64': f'data:image/png;base64,{b64}'}, 'width': im.width, 'height': im.height}


def main(jobs_path, out):
    os.makedirs(out, exist_ok=True)
    jobs = json.load(open(jobs_path))
    pending = {}
    for j in jobs:
        body = {'style_images': [style_image(p) for p in j['style']], 'description': j['description'],
                'no_background': True, 'seed': j.get('seed', 7)}
        r = call('POST', '/generate-with-style-v2', body)
        jid = r.get('background_job_id') or r.get('job_id') or r.get('id')
        print(j['name'], 'job', jid, flush=True)
        pending[jid] = j['name']
    while pending:
        time.sleep(8)
        for jid in list(pending):
            st = call('GET', f'/background-jobs/{jid}')
            if st.get('status') in ('completed', 'failed'):
                name = pending.pop(jid)
                imgs = (st.get('last_response') or {}).get('images') or []
                for i, im in enumerate(imgs):
                    data = im.get('base64') or ''
                    data = data.split(',', 1)[-1]
                    open(f'{out}/{name}_{i}.png', 'wb').write(base64.b64decode(data))
                print(name, st.get('status'), len(imgs), 'images', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
