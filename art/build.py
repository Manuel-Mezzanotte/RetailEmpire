"""Costruisce i modelli: legge il catalogo, chiama la famiglia giusta, scrive i .glb e index.json.

Blender --background --factory-startup --python art/build.py -- [che cosa] [quale] [--style b] [--blend]

«Che cosa» è una cartella (furniture) o una famiglia (door_cooler); «quale» è il nome di un modello (017).
Senza niente rifà tutto. Lo stesso programma dà sempre lo stesso file, byte per byte (M20).
"""
import csv
import importlib
import json
import os
import sys

sys.dont_write_bytecode = True      # niente cartelle __pycache__ accanto ai programmi
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

BLENDER = '5.3.1'
PHASE = 1                   # la fase in corso: gli arredi delle fasi dopo non si fanno ancora


def options(argv):
    argv = argv[argv.index('--') + 1:] if '--' in argv else []
    style = argv[argv.index('--style') + 1] if '--style' in argv else None
    words = [a for i, a in enumerate(argv) if not a.startswith('--') and argv[i - 1] != '--style' or (i == 0 and not a.startswith('--'))]
    return (words + [None, None])[:2], style, '--blend' in argv


(WHAT, WHICH), STYLE, BLEND = options(sys.argv)
if STYLE:                   # arredi e colori di una delle due strade fra cui sceglie Manuel; le persone restano quelle di style.py
    import style
    other = importlib.import_module('styles.' + STYLE)
    style.fixtures, style.colors = other.fixtures, other.colors

import bpy  # noqa: E402
import kit  # noqa: E402

OUT = os.path.join(ROOT, 'public/models', f'style-{STYLE}' if STYLE else '')


# ---------------------------------------------------------------- il catalogo
def table(name):
    with open(os.path.join(ROOT, 'docs/catalogo', f'{name}.csv'), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f, delimiter=';'))


def words(cell):
    """La colonna `dati`: parola=valore, separate da uno spazio (CA-06)."""
    return dict(pair.split('=', 1) for pair in cell.split()) if cell else {}


def numbers(cell):
    """Un elenco come 1-2,6-7."""
    out = []
    for piece in filter(None, (cell or '').split(',')):
        a, _, b = piece.partition('-')
        out += range(int(a), int(b or a) + 1)
    return out


class Fixture:
    """Una riga di arredi.csv: caselle, metri, lati di accesso, ripiani."""

    def __init__(self, row):
        data = words(row['dati'])
        self.code, self.id, self.kit, self.stands = row['codice'], row['id'], row['kit'], row['posa']
        self.width, self.depth, self.height = int(row['largo']), int(row['profondo']), float(row['alto'])
        self.customers, self.staff = row['accesso_clienti'], row['accesso_addetti']
        self.shelves = int(row['ripiani'] or 0)
        self.clear = float(data['luce']) / 100 if 'luce' in data else None
        self.swing = numbers(data.get('ante-girevoli'))
        self.phase, self.data = int(row['fase']), data


class Shape:
    """Una riga di forme.csv: le misure vere, in metri."""

    def __init__(self, row):
        self.id, self.phase, self.group = row['id'], int(row['fase']), row['gruppo']
        self.width, self.depth, self.height = (float(row[k]) / 100 for k in ('larga_cm', 'profonda_cm', 'alta_cm'))


# ---------------------------------------------------------------- che cosa c'è da fare
class Job:
    def __init__(self, folder, family, name, make):
        self.folder, self.family, self.name, self.make = folder, family, name, make

    def wanted(self):
        return WHAT in (None, self.folder, self.family) and WHICH in (None, self.name)


def jobs():
    out = []
    for row in table('arredi'):
        family = row['kit'].removeprefix('kit-').replace('-', '_')
        if int(row['fase']) > PHASE or not os.path.exists(os.path.join(HERE, 'furniture', family + '.py')):
            continue
        module = importlib.import_module('furniture.' + family)
        if row['codice'] in getattr(module, 'READY', [row['codice']]):
            out.append(Job('furniture', family, row['codice'], fixture(getattr(module, family), Fixture(row))))
    packages, crates = importlib.import_module('shapes.packages'), importlib.import_module('shapes.crate')
    for row in table('forme'):
        if row['id'] in packages.READY and int(row['fase']) <= PHASE:
            build = getattr(packages, row['id'].removeprefix('shape-').replace('-', '_'))
            out.append(Job('shapes', 'packages', row['id'], thing(row['id'], lambda m, build=build, item=Shape(row): build(m, item))))
    for name, size in crates.SIZES.items():
        out.append(Job('shapes', 'crate', name, thing(name, lambda m, size=size: crates.crate(m, *size))))
    out.append(Job('', 'building', 'building', building))
    if not STYLE:
        out.append(Job('', 'people', 'people', lambda: importlib.import_module('people.assemble').people(PHASE)))
    if WHAT == 'plate':                 # la targa di prova: si fa solo se la si chiede per nome, e non va in git
        out.append(Job('style-test', 'plate', 'plate', thing('plate', importlib.import_module('store_sign').plate)))
    return [job for job in out if job.wanted()]


def thing(name, build):
    """Un oggetto che non è nel catalogo: vicino e lontano, senza ripiani."""
    def make():
        near, far = kit.Model(name, 0), kit.Model(name, 1)
        for m in (near, far):
            build(m)
            m.bake_shade(floor=False)
        kit.prune_zones(near, far)
        return single(near, far)
    return make


def fixture(build, item):
    """Un arredo: la stessa funzione fa la forma da vicino e quella da lontano."""
    def make():
        near, far = kit.Model(item.code, 0), kit.Model(item.code, 1)
        for m in (near, far):
            build(m, item)
            m.bake_shade()
        kit.prune_zones(near, far)
        return single(near, far, code=item.code, cells=[item.width, item.depth])
    return make


def building():
    """L'edificio: tanti pezzi in un file solo, come `wall_near`, con un elenco di zone per tutti."""
    made = importlib.import_module('building').building()
    root = empty('building', None)
    for m in made:
        m.to_blender(m.name).parent = root
    root['zones'] = [made[0].zone_info[z] for z in made[0].zones]
    for m in made:
        print(f'·   {m.name}: {m.triangles()} triangoli')
    sums = [sum(m.triangles() for m in made if m.lod == lod) for lod in (0, 1)]
    return {'triangles': sums, 'zones': made[0].zones, 'points': [m.name for m in made]}, {'export_animations': False, 'export_texcoords': False}


# ---------------------------------------------------------------- dal modello al file
def empty(name, parent, at=(0, 0, 0), data=None):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = at
    ob.parent = parent
    for k, v in (data or {}).items():
        ob[k] = v
    return ob


def single(near, far, **extras):
    """Un file con un modello solo: la radice con il nome del codice, le due forme e i punti."""
    root = empty(near.name, None, data=extras)
    for m, name in ((near, 'near'), (far, 'far')):
        m.to_blender(name).parent = root
    for p in near.pivots:
        empty(p['name'], root, p['at'], {'kind': p['kind'], 'amount': p['amount'], 'boards': p['boards']})
    for h in near.hooks:
        empty(h['name'], root, h['at'], h['data'])
    root['zones'] = [near.zone_info[z] for z in near.zones]
    entry = {'triangles': [near.triangles(), far.triangles()], 'zones': near.zones,
             'points': [h['name'] for h in near.hooks] + [p['name'] for p in near.pivots]}
    return (entry | {'stacks': True} if near.stacks else entry), {'export_animations': False, 'export_texcoords': any(near.uv)}


def export(path, texcoords=False, **more):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_extras=True, export_attributes=True,
        export_materials='EXPORT', export_vertex_color='NONE', export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=False, export_apply=False, **more)


def write_index(done, whole):
    path = os.path.join(OUT, 'index.json')
    old = {'files': {}, 'products': {}}
    if os.path.exists(path) and not whole:
        with open(path, encoding='utf-8') as f:
            old = json.load(f)
    files = dict(sorted((old['files'] | done).items()))
    line = lambda k, v: f'    {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}'
    body = lambda d: '{\n' + ',\n'.join(line(k, v) for k, v in d.items()) + '\n  }' if d else '{}'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'{{\n  "blender": "{BLENDER}",\n  "files": {body(files)},\n  "products": {body(dict(sorted(old["products"].items())))}\n}}\n')


def write_style():
    """I colori che non stanno in un modello: quelli del negozio e i due di ogni prodotto (modelli.md, 11)."""
    with open(os.path.join(OUT, 'style.json'), 'w', encoding='utf-8') as f:
        json.dump({'shop': style.colors.shop, 'goods': style.colors.goods}, f, indent=2)
        f.write('\n')


def main():
    if bpy.app.version_string.split()[0] != BLENDER:
        sys.exit(f'Serve Blender {BLENDER}, questo è {bpy.app.version_string}: i file verrebbero diversi')
    todo = jobs()
    if not todo:
        sys.exit(f'Niente da fare per {WHAT or "tutto"} {WHICH or ""}'.rstrip())
    done = {}
    for job in todo:
        kit.clear()
        entry, how = job.make()
        folder = os.path.join(OUT, job.folder)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, job.name + '.glb')
        export(path, **how)
        if BLEND:
            bpy.ops.wm.save_as_mainfile(filepath=path.replace('.glb', '.blend'))
        key = f'{job.folder}/{job.name}' if job.folder else job.name
        entry = {'hash': kit.fingerprint(path)[:8], 'bytes': os.path.getsize(path)} | entry
        near, far = entry['triangles']
        print(f'· {key}: {near} triangoli da vicino e {far} da lontano, {entry["bytes"] / 1024:.0f} kB', flush=True)
        if job.folder != 'style-test':
            done[key] = entry
    if done:
        write_index(done, WHAT is None)
    if STYLE:
        write_style()


main()
