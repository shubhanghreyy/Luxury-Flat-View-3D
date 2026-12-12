"""Fill walk-ins for residences whose eye-level room shots are not rendered yet, using the Cycles renders from
blender_build.py --render (living room + furnished dollhouse). Usage: python walkin_fallback.py <assets_dir>"""
import json, os, shutil, sys

assets = sys.argv[1]
cine = os.path.join(assets, 'cinematic')
mpath = os.path.join(cine, 'cinematic.json')
m = json.load(open(mpath))
m.setdefault('walkins', {})
for tag in ['f135-01', 'f135-02', 'f135-03', 'f135-04', 'f135-05', 'f6-01']:
    if m['walkins'].get(tag):
        continue
    shots = []
    for part, title, kind in (('living', 'Living & Dining', 'living'), ('dollhouse', 'The Whole Residence', 'overview')):
        src = os.path.join(assets, 'renders', f'{tag}-{part}.jpg')
        if os.path.exists(src):
            name = f'walk-{tag}-{part}.jpg'
            shutil.copyfile(src, os.path.join(cine, name))
            shots.append({'image': name, 'title': title, 'name': title, 'kind': kind})
    m['walkins'][tag] = shots
    print(tag, len(shots))
json.dump(m, open(mpath, 'w'), indent=1)
