"""Costruisce i modelli: legge il catalogo, chiama la famiglia giusta, scrive i .glb e index.json. Insieme alle confezioni scrive anche
ciò che c'è stampato sopra, in public/models/packs.json; `-- packs` rifà solo quello. Insieme alle persone scrive i loro visi, in
src/shared/symbols/faces.json; `-- faces` rifà solo quelli.

Blender --background --factory-startup --python art/build.py -- [che cosa] [quale] [--blend]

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
PHASE = 1                   # la fase finita: di questa non può mancare niente
NEXT = 2                    # quella che si sta disegnando: arredi, forme, fogli e movimenti si fanno man mano, e quelli che mancano si elencano


def options(argv):
    argv = argv[argv.index('--') + 1:] if '--' in argv else []
    return ([a for a in argv if not a.startswith('--')] + [None, None])[:2], '--blend' in argv


(WHAT, WHICH), BLEND = options(sys.argv)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
import kit  # noqa: E402

OUT, SHEETS, FACES = (os.path.join(ROOT, path) for path in ('public/models', 'public/models/packs.json', 'src/shared/symbols/faces.json'))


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
        self.customers, self.staff, self.climate = row['accesso_clienti'], row['accesso_addetti'], row['ambiente']
        self.shelves = int(row['ripiani'] or 0)
        self.clear = float(data['luce']) / 100 if 'luce' in data else None
        self.swing = numbers(data.get('ante-girevoli'))
        self.phase, self.data = int(row['fase']), data


class Shape:
    """Una riga di forme.csv: le misure vere, in metri. Con un prodotto accanto, le misure sono le sue."""

    def __init__(self, row, product=None):
        self.id, self.phase, self.group = row['id'], int(row['fase']), row['gruppo']
        own = words(product['dati']).get('misure') if product else None
        self.width, self.depth, self.height = (float(v) / 100 for v in (own.split('x') if own else (row[k] for k in ('larga_cm', 'profonda_cm', 'alta_cm'))))


# ---------------------------------------------------------------- che cosa c'è da fare
class Job:
    """Un file da fare. `make` è `None` se nessuno l'ha ancora disegnato."""

    def __init__(self, folder, family, name, make):
        self.folder, self.family, self.name, self.make = folder, family, name, make

    def wanted(self):
        return WHAT in (None, self.folder, self.family) and WHICH in (None, self.name)


def jobs():
    out = []
    for row in table('arredi'):
        family = row['kit'].removeprefix('kit-').replace('-', '_')
        if int(row['fase']) > NEXT:
            continue
        module = importlib.import_module('furniture.' + family) if os.path.exists(os.path.join(HERE, 'furniture', family + '.py')) else None
        ready = module and row['codice'] in getattr(module, 'READY', [row['codice']])
        out.append(Job('furniture', family, row['codice'], fixture(getattr(module, family), Fixture(row)) if ready else None))
    crates, forms = importlib.import_module('shapes.crate'), {row['id']: row for row in table('forme')}
    for family, module in families().items():
        for name, row in forms.items():
            if int(row['fase']) <= NEXT and (row['gruppo'] == 'fresco') == (family == 'produce'):
                build = drawer(module, name)
                out.append(Job('shapes', family, name, build and thing(name, lambda m, build=build, item=Shape(row): build(m, item))))
        for product, build in module.OWN.items():
            row = next(row for row in table('prodotti') if row['id'] == product)
            name, item = f"{row['forma']}--{product}", Shape(forms[row['forma']], row)
            out.append(Job('shapes', family, name, thing(name, lambda m, build=build, item=item: build(m, item))))
    for name, size in crates.SIZES.items():
        out.append(Job('shapes', 'crate', name, thing(name, lambda m, size=size: crates.crate(m, *size))))
        out.append(Job('shapes', 'crate', f'{name}--open', thing(f'{name}--open', lambda m, size=size: crates.opened(m, *size))))
    out.append(Job('shapes', 'crate', 'parcel', thing('parcel', crates.parcel)))
    out.append(Job('', 'building', 'building', building))
    out.append(Job('', 'people', 'people', lambda: importlib.import_module('people.assemble').people(NEXT)))
    out.append(Job('', 'sign', 'sign', lambda: many('sign', *importlib.import_module('store_sign').sign())))
    out.append(Job('', 'outdoor', 'outdoor', lambda: many('outdoor', importlib.import_module('outdoor').outdoor(kit.Model), {})))
    out.append(Job('', 'vehicles', 'vehicles', lambda: many('vehicles', *importlib.import_module('vehicles').vehicles())))
    return [job for job in out if job.wanted()]


def families():
    """I due programmi delle forme: le confezioni e i freschi."""
    return {name: importlib.import_module('shapes.' + name) for name in ('packages', 'produce')}


def drawer(module, shape):
    """La funzione che fa questa forma: ha il suo stesso nome. `None` se non c'è ancora."""
    return getattr(module, shape.removeprefix('shape-').replace('-', '_'), None)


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
    walls = importlib.import_module('building')
    return many('building', walls.building(), {f'{name}_{detail}': data for name, data in walls.LEAVES.items() for detail in ('near', 'far')})


def many(name, made, notes):
    """Tanti pezzi in un file solo, con un elenco di zone per tutti. `notes`: ciò che un pezzo sa oltre alla sua forma; chi non ha forma è un punto."""
    root = empty(name, None)
    for m in made:
        ob = m.to_blender(m.name)
        ob.parent = root
        for key, value in notes.get(m.name, {}).items():
            ob[key] = value
        for h in m.hooks:
            empty(h['name'], root, h['at'], h['data'])
        for p in m.pivots if m.lod == 0 else ():                    # un perno porta il nome del suo pezzo: truck_pivot_1
            empty(f"{m.name.removesuffix('_near')}_{p['name']}", root, p['at'], {'kind': p['kind']} | ({'radius': p['radius']} if p['radius'] else {'amount': p['amount']}))
        print(f'·   {m.name}: {m.triangles()} triangoli')
    for point in notes.keys() - {m.name for m in made}:
        empty(point, root, data=notes[point])
    root['zones'] = [made[0].zone_info[z] for z in made[0].zones]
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
    return entry | ({'stacks': True} if near.stacks else {}) | ({'lay': near.lay} if near.lay else {}), {'export_animations': False, 'export_texcoords': any(near.uv)}


def export(path, texcoords=False, **more):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_extras=True, export_attributes=True,
        export_materials='EXPORT', export_vertex_color='NONE', export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=False, export_apply=False, **more)


# In quante parti si divide un metro, una normale, l'ombra cotta e lo spostamento di chi è robusto. L'occhio non se ne accorge, e il file da scaricare pesa fino a un quarto in meno.
FINE = {'POSITION': 4096, 'NORMAL': 256, '_DATA': 128, '_STOUT': 1024}


def shorten(path):
    """Accorcia i numeri di un file appena scritto: cifre che non si vedono non si comprimono."""
    with open(path, 'rb') as f:
        raw = f.read()
    size = int.from_bytes(raw[12:16], 'little')
    book, data = json.loads(raw[20:20 + size]), bytearray(raw[28 + size:])
    for mesh in book['meshes']:
        for piece in mesh['primitives']:
            for name, parts in FINE.items():
                if name not in piece['attributes']:         # solo le persone hanno una corporatura
                    continue
                it = book['accessors'][piece['attributes'][name]]
                wide = {'VEC3': 3, 'VEC4': 4}[it['type']]
                rows = np.frombuffer(data, '<f4', it['count'] * wide, book['bufferViews'][it['bufferView']].get('byteOffset', 0)).reshape(-1, wide)
                rows = rows[:, 2] if name == '_DATA' else rows      # degli altri tre numeri, due sono interi e il quarto dipende dal pezzo (modelli.md, 3.4)
                rows[...] = np.round(rows * parts) / parts + 0.0    # + 0.0: niente zeri col meno
                if 'min' in it:
                    it['min'], it['max'] = rows.min(0).tolist(), rows.max(0).tolist()
    text = json.dumps(book, ensure_ascii=False, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    word = lambda n: n.to_bytes(4, 'little')
    with open(path, 'wb') as f:
        f.write(raw[:8] + word(28 + len(text) + len(data)) + word(len(text)) + b'JSON' + text + word(len(data)) + b'BIN\0' + data)


def write_index(done, whole):
    """L'elenco dei file. `packs`: i fogli delle confezioni, con la loro impronta. `products`: chi ha un file suo invece di quello della sua forma."""
    path = os.path.join(OUT, 'index.json')
    old = {'files': {}, 'products': {}}
    if os.path.exists(path) and not whole:
        with open(path, encoding='utf-8') as f:
            old = json.load(f)
    files = dict(sorted((old['files'] | done).items()))
    own = {key.split('--')[1]: key for key in files if '--' in key and not key.endswith('--open')}
    line = lambda k, v: f'    {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}'
    packs = json.dumps({'hash': kit.fingerprint(SHEETS)[:8], 'bytes': os.path.getsize(SHEETS)})
    body = lambda d: '{\n' + ',\n'.join(line(k, v) for k, v in d.items()) + '\n  }' if d else '{}'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'{{\n  "blender": "{BLENDER}",\n  "packs": {packs},\n  "files": {body(files)},\n  "products": {body(dict(sorted(own.items())))}\n}}\n')


def write_sheets():
    """Che cosa è stampato sulle confezioni. Il foglio di un prodotto dev'essere grande quanto vuole la sua forma, se no la stampa si stira."""
    packages, packs, page = (importlib.import_module(name) for name in ('shapes.packages', 'prints.packs', 'prints.page'))
    pages, shapes, wanted, later = packs.pages(), {row['id']: Shape(row) for row in table('forme')}, {}, []
    for row in table('prodotti'):
        build = packages.OWN.get(row['id']) or drawer(packages, row['forma'])
        if build and PHASE < int(row['fase']) <= NEXT and row['id'] not in pages:
            later.append(row['id'])
        elif build and int(row['fase']) <= NEXT:
            m = kit.Model(row['forma'], 0)
            build(m, shapes[row['forma']])
            wanted[row['id']] = m.sheet
    wrong = [f'{name}: non è un prodotto di questa fase, o la sua forma non c\'è ancora' for name in pages if name not in wanted]
    wrong += [f'{name}: la sua forma vuole un foglio di {size[0]} × {size[1]} mm, ' + (f'questo è {pages[name].wide} × {pages[name].tall}' if name in pages else 'e non c\'è')
              for name, size in wanted.items() if name not in pages or (pages[name].wide, pages[name].tall) != size]
    if wrong:
        sys.exit('Fogli delle confezioni, art/prints/packs.py:\n  ' + '\n  '.join(wrong))
    if later:
        print(f'· {len(later)} fogli ancora da disegnare: ' + ', '.join(later), flush=True)
    page.save(SHEETS, packs.parts(), pages)
    print(f'· packs: {len(pages)} fogli, {os.path.getsize(SHEETS) / 1024:.0f} kB', flush=True)


def main():
    if bpy.app.version_string.split()[0] != BLENDER:
        sys.exit(f'Serve Blender {BLENDER}, questo è {bpy.app.version_string}: i file verrebbero diversi')
    asked = jobs()
    todo, later = [job for job in asked if job.make], [job for job in asked if not job.make]
    sheets, faces = WHAT in (None, 'shapes', 'packages', 'packs'), WHAT in (None, 'people', 'faces')
    if later:
        print('· ancora da disegnare: ' + ', '.join(f'{job.folder}/{job.name}' for job in later), flush=True)
    if not todo and not sheets and not faces:
        sys.exit(f'Niente da fare per {WHAT or "tutto"} {WHICH or ""}'.rstrip())
    if sheets:
        write_sheets()
    if faces:
        print(f'· faces: {len(importlib.import_module("people.faces").save(FACES))} visi', flush=True)
    done = {}
    for job in todo:
        kit.clear()
        entry, how = job.make()
        folder = os.path.join(OUT, job.folder)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, job.name + '.glb')
        export(path, **how)
        shorten(path)
        if BLEND:
            bpy.ops.wm.save_as_mainfile(filepath=path.replace('.glb', '.blend'))
        key = f'{job.folder}/{job.name}' if job.folder else job.name
        entry = {'hash': kit.fingerprint(path)[:8], 'bytes': os.path.getsize(path)} | entry
        near, far = entry['triangles']
        print(f'· {key}: {near} triangoli da vicino e {far} da lontano, {entry["bytes"] / 1024:.0f} kB', flush=True)
        if job.folder != 'style-test':
            done[key] = entry
    if done or sheets:
        write_index(done, WHAT is None)


main()
