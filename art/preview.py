"""Guarda i modelli senza il gioco: li mette in fila con la luce e la telecamera del gioco e salva delle immagini.

Blender --background --factory-startup --python art/preview.py -- scena.json cartella

La scena è un JSON: `things` (file, piece, at, turn, open, colors, lod, stock), `walls` (at, turn, piece, high, colors), `people` (file, at,
turn, clip, time, wear, skin, hair, face, stout, head, stoop, load), `views` (name, target, distance, turn), `floor`, `brand`.
`piece` serve ai file con tanti pezzi: truck. `stout` è la corporatura: 0 media, 1 molto robusta. `head`: quante volte è più grande la testa, 1 come
nasce; `stoop`: di quanti metri sta più avanti.
`stock` dice il prodotto di ogni ripiano e quanti pezzi: {"1": ["spaghetti", 26]}. `load` è il prodotto del collo portato in mano.
Luce, inclinazione e campo visivo sono quelli di docs/tecnica/negozio-3d.md, 5.3 e 6.1. Le immagini non vanno in git.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import drawing  # noqa: E402
import kit  # noqa: E402
import stock  # noqa: E402

ROOT = drawing.ROOT
TILT = [(4, 52), (13, 48), (28, 42), (92, 36)]          # distanza → gradi dalla verticale
BRAND = {'main': '#008577', 'second': '#ff9433'}
MODELS = 'public/models'
# I colori del negozio il primo giorno (AS-16) e i due di qualche prodotto: nel gioco il secondo lo calcola la vista (modelli.md, 7).
SHOP = {'wall': '#fff5e0', 'outside': '#f4f5f2', 'band': 'main', 'trim': 'second', 'frame': '#fbfaf6', 'floor': '#cbd3d3', 'joint': '#b7c1c2'}
GOODS = {'spaghetti': {'main': '#1f58b5', 'second': '#f5c518'}, 'fresh-milk': {'main': '#1f58b5', 'second': '#bfe3f2'},
         'yogurt': {'main': '#f08bb0', 'second': '#cf2e2b'}}


def linear(color):
    rgb = [int(color.lstrip('#')[k:k + 2], 16) / 255 for k in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def tilt(distance):
    for (d0, t0), (d1, t1) in zip(TILT, TILT[1:]):
        if distance <= d1:
            f = max(0.0, math.log(distance / d0) / math.log(d1 / d0))
            return t0 + (t1 - t0) * f
    return TILT[-1][1]


def material(glass=False):
    """La luce del gioco: il sole lo fa Blender, il cielo è una formula, moltiplicata per l'ombra cotta."""
    name = 'view-glass' if glass else 'view-opaque'                 # nomi diversi da quelli che arrivano con i file
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = m.use_backface_culling_shadow = not glass      # come nel gioco: di ogni faccia si vede solo il davanti
    t = m.node_tree
    N, L = t.nodes, t.links
    b = N['Principled BSDF']
    color = N.new('ShaderNodeAttribute')
    color.attribute_name = 'albedo'
    look = N.new('ShaderNodeAttribute')
    look.attribute_name = 'look'                                    # opaco, metallico, luminoso, ombra
    split = N.new('ShaderNodeSeparateColor')
    L.new(look.outputs['Color'], split.inputs[0])
    L.new(color.outputs['Color'], b.inputs['Base Color'])
    L.new(split.outputs[0], b.inputs['Roughness'])
    L.new(split.outputs[1], b.inputs['Metallic'])
    normal = N.new('ShaderNodeNewGeometry')
    axis = N.new('ShaderNodeSeparateXYZ')
    L.new(normal.outputs['Normal'], axis.inputs[0])
    up = N.new('ShaderNodeMapRange')
    up.inputs[1].default_value, up.inputs[2].default_value = -1, 1
    L.new(axis.outputs[2], up.inputs[0])
    sky = N.new('ShaderNodeMix')
    sky.data_type = 'RGBA'
    ground = linear('#cfc6b8')
    sky.inputs[6].default_value = [g * 0.366 + 0.18 for g in ground] + [1]
    sky.inputs[7].default_value = [0.366 + 0.36] * 3 + [1]
    L.new(up.outputs[0], sky.inputs[0])
    shade = N.new('ShaderNodeMath')                                 # ombra cotta + luce propria
    shade.operation = 'ADD'
    L.new(look.outputs['Alpha'], shade.inputs[0])
    L.new(split.outputs[2], shade.inputs[1])
    lit = N.new('ShaderNodeVectorMath')
    lit.operation = 'SCALE'
    L.new(sky.outputs[2], lit.inputs[0])
    L.new(shade.outputs[0], lit.inputs['Scale'])
    out = N.new('ShaderNodeVectorMath')
    out.operation = 'MULTIPLY'
    L.new(lit.outputs[0], out.inputs[0])
    L.new(color.outputs['Color'], out.inputs[1])
    L.new(out.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1
    if glass:
        clear, mix = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
        mix.inputs[0].default_value = 0.22
        L.new(clear.outputs[0], mix.inputs[1])
        L.new(b.outputs[0], mix.inputs[2])
        L.new(mix.outputs[0], N['Material Output'].inputs[0])
        m.surface_render_method = 'BLENDED'
        m.use_transparent_shadow = True
    return m


def printed(name, sheet, again=False):
    """Un materiale con un disegno sopra il colore della zona: il viso, le etichette. `again`: si ripete lungo un giro."""
    m = material().copy()
    m.name = name
    image = bpy.data.images.new(name, sheet.wide, sheet.tall, alpha=True)
    image.alpha_mode = 'STRAIGHT'
    image.pixels.foreach_set(sheet.pixels().ravel())
    N, L = m.node_tree.nodes, m.node_tree.links
    tex, mix = N.new('ShaderNodeTexImage'), N.new('ShaderNodeMix')
    tex.image, tex.extension, mix.data_type = image, 'REPEAT' if again else 'EXTEND', 'RGBA'
    under = next(n for n in N if n.type == 'ATTRIBUTE' and n.attribute_name == 'albedo')
    into = [l.to_socket for l in under.outputs['Color'].links]
    L.new(under.outputs['Color'], mix.inputs[6])
    L.new(tex.outputs['Color'], mix.inputs[7])
    L.new(tex.outputs['Alpha'], mix.inputs[0])
    for socket in into:
        L.new(mix.outputs[2], socket)
    return m


def values(attribute, width):
    kind = {'FLOAT_COLOR': 'color', 'BYTE_COLOR': 'color', 'FLOAT_VECTOR': 'vector', 'FLOAT4': 'vector', 'QUATERNION': 'value'}
    field = kind.get(attribute.data_type, 'value')
    out = np.empty(len(attribute.data) * width, 'f')
    attribute.data.foreach_get(field, out)
    return out.reshape(-1, width)


def paint(ob, zones, colors, brand):
    me = ob.data
    data = values(me.attributes['_DATA'], 4)
    rows, looks = [], []
    for z in zones:
        c = colors.get(z['name'], z['start'])
        rows.append(linear(brand.get(c, c)))
        looks.append([z['rough'], z['metal'], z['glow']])
    at = np.rint(data[:, 0]).astype(int)
    albedo = np.concatenate([np.array(rows, 'f')[at], np.ones((len(at), 1), 'f')], 1)
    look = np.concatenate([np.array(looks, 'f')[at], data[:, 2:3]], 1)
    for name, rgba in (('albedo', albedo), ('look', look)):
        a = me.attributes.new(name, 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', rgba.ravel())
    for i, m in enumerate(me.materials):
        me.materials[i] = material(m.name.startswith('glass'))
    return np.rint(data[:, 1]).astype(int)


def place(thing, brand):
    """Importa un .glb, tiene la forma chiesta, apre le ante, colora e mette al suo posto."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, thing['file']))
    new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None)
    zones = [dict(z) for z in root['zones']]
    of = f"{thing['piece']}_" if 'piece' in thing else ''            # in un file con tanti pezzi ogni nome comincia con il suo
    pivots = {o.name.split('.')[0].removeprefix(of): o for o in new if o.name.startswith(f'{of}pivot_')}
    keep = of + thing.get('lod', 'near')
    for o in new:
        if o.type != 'MESH':
            continue
        if o.name.split('.')[0] != keep:
            bpy.data.objects.remove(o)
            continue
        part = paint(o, zones, thing.get('colors', {}), brand)
        for name, amount in thing.get('open', {}).items():          # 0 chiusa, 1 aperta; per una ruota, i gradi di cui ha girato
            p, k = pivots[name], int(name.split('_')[1])
            at = Vector((p.location.x, p.location.y, p.location.z))
            if p['kind'] in ('turn', 'roll'):
                turn = Matrix.Rotation(math.radians(p['amount'] * amount), 4, 'Z') if p['kind'] == 'turn' else Matrix.Rotation(math.radians(amount), 4, 'X')
                move = Matrix.Translation(at) @ turn @ Matrix.Translation(-at)
            else:
                move = Matrix.Translation((p['amount'] * amount, 0, 0) if p['kind'] == 'slide' else (0, 0, p['amount'] * amount))
            for i in np.nonzero(part == k)[0]:
                o.data.vertices[int(i)].co = move @ o.data.vertices[int(i)].co
    root.location = (*thing.get('at', (0, 0)), thing.get('up', 0))[:3]
    root.rotation_mode = 'XYZ'
    root.rotation_euler = (0, 0, math.radians(thing.get('turn', 0)))
    root.scale = [thing.get('scale', 1)] * 3
    for shelf, (name, units) in thing.get('stock', {}).items():
        fill(root, shelf, stock.Product(name), units)
    return root


# ---------------------------------------------------------------- la merce, come la mette il gioco
def writing(text):
    """I contorni di una riga in Archivo SemiBold, alta 1 come carattere, centrata, con la y verso il basso; e quanto è larga."""
    loops = []
    for body in ('H', text):
        curve = bpy.data.curves.new('text', 'FONT')
        curve.body, curve.font = body, kit.load_font()
        ob = bpy.data.objects.new('text', curve)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.update()
        loops.append(kit._outlines(ob.to_curve(bpy.context.evaluated_depsgraph_get()), 0.004))
        bpy.data.objects.remove(ob)
    k = stock.CAPITALS / max(p[1] for q in loops[0] for p in q)
    x0, x1 = (f(p[0] for q in loops[1] for p in q) for f in (min, max))
    return [[((x - (x0 + x1) / 2) * k, -y * k) for x, y in q] for q in loops[1]], (x1 - x0) * k


def label_size(me, k):
    """Quanto è grande un'etichetta intera, in metri (src/world/labels.ts, labelSize), e se fa il giro. k: le tre misure del prodotto."""
    uv, wide, tall, area = me.uv_layers.active.data, 0.0, 0.0, 0.0
    me.calc_loop_triangles()
    for t in me.loop_triangles:
        (u0, v0), (u1, v1), (u2, v2) = (uv[i].uv for i in t.loops)
        a, b, c, d = u1 - u0, v1 - v0, u2 - u0, v2 - v0
        turned = a * d - c * b
        if abs(turned) < 1e-8:
            continue
        o, p, q = (Vector([x * y for x, y in zip(me.vertices[i].co, k)]) for i in t.vertices)
        p, q, w = p - o, q - o, abs(turned)
        wide += ((p * d - q * b) / turned).length * w
        tall += ((q * a - p * c) / turned).length * w
        area += w
    return wide / area, tall / area, max(max(x.uv) for x in uv) > 1.01


def pack(file, name, colors, k=(1, 1, 1), lod='near'):
    """La maglia di una confezione o di un collo, con i colori del prodotto e la sua etichetta. Ognuna si prepara una volta sola."""
    key = f'{file} {name} {lod}'
    if key in bpy.data.meshes:
        return bpy.data.meshes[key]
    root = place({'file': file, 'lod': lod}, colors)
    ob = next(o for o in root.children if o.type == 'MESH')
    me, zones = ob.data, [dict(z) for z in root['zones']]
    symbols, at = drawing.symbols('labels'), next(i for i, z in enumerate(zones) if z['name'] == 'label')
    zone = np.rint(values(me.attributes['_DATA'], 4)[:, 0]).astype(int)
    wide, tall, round_ = label_size(me, k)
    sheet = stock.label(stock.Product(name).text, colors['main'], colors['second'], symbols[name], wide / tall, round_, writing)
    me.materials.append(printed(f'label-{key}', sheet, round_))
    for f in me.polygons:
        if all(zone[i] == at for i in f.vertices):
            f.material_index = len(me.materials) - 1
    me.name = key
    bpy.data.objects.remove(ob)
    bpy.data.objects.remove(root)
    return bpy.data.meshes[key]


def boards_of(root, shelf):
    """Le assi di un ripiano, o i suoi ganci, con i dati di `board_k_b`."""
    return [stock.Board(*o.location, *o['size'], bool(o.get('back')), o.get('lean', 0), bool(o.get('hang'))) for o in root.children if o.name.split('.')[0].startswith(f'board_{shelf}_')]


def put(root, name, me, spot, scale):
    """Un pezzo al suo posto: un po' storto sulla sua asse, inclinato con lei, e girato se lei guarda dietro."""
    x, y, z, turn, lean, back = spot
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = root
    ob.matrix_local = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi * back, 4, 'Z') @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Diagonal((*scale, 1))


def fill(root, shelf, item, units):
    boards = boards_of(root, shelf)
    code = root.name.split('.')[0]
    capacity = int(float(stock.FURNITURE[code]['spazio']) / item.space + 1e-6)
    k = [a / b for a, b in zip(item.size, item.own)]
    me = pack(f'{MODELS}/shapes/{item.shape}.glb', item.name, GOODS[item.name], k)
    with open(os.path.join(ROOT, MODELS, 'index.json'), encoding='utf-8') as f:
        entry = json.load(f)['files'][f'shapes/{item.shape}']
    spots, scale = stock.heap(boards, item.size, capacity, entry['lay']) if 'lay' in entry else stock.shelve(boards, item.size, entry.get('stacks', False), capacity)
    shown = len(spots) if units is None else 0 if units <= 0 else min(len(spots), max(1, math.ceil(units * len(spots) / capacity)) if capacity > len(spots) else units)
    print(f'· {code}, ripiano {shelf}: {shown} {item.name} su {capacity}, ingranditi {scale:.2f}')
    for spot in spots[:shown]:
        put(root, item.name, me, spot, [v * scale for v in k])


# ---------------------------------------------------------------- i muri, tagliati come nel gioco
CUT, GLASS_CUT = (0.045, 0.075, 0.08), (0.38, 0.66, 0.78)


def wall(piece, brand):
    """Un pezzo di muro di building.glb. `high`: a che altezza è tagliato; il bordo del taglio è scuro (negozio-3d.md, 5.1)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, MODELS, 'building.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None)
    zones, high = [dict(z) for z in root['zones']], piece.get('high', 3.2)
    colors = {z['name']: SHOP.get(z['start'], z['start']) for z in zones} | piece.get('colors', {})
    for o in new:
        if o.type != 'MESH':
            continue
        if o.name.split('.')[0] != f'{piece.get("piece", "wall")}_{piece.get("lod", "near")}':
            bpy.data.objects.remove(o)
            continue
        paint(o, zones, colors, brand)
        me, albedo, mark = o.data, values(o.data.attributes['albedo'], 4), values(o.data.attributes['_DATA'], 4)[:, 3]
        up = {loop.vertex_index for loop, n in zip(me.loops, me.corner_normals) if n.vector.z > 0.5}
        for v in me.vertices:
            if high < 2 and 0.25 < mark[v.index] < 0.55:            # sopra un'apertura: c'è solo quando il muro è alto
                v.co = (0, 0, 0)
            elif v.co.z > high - 0.002:
                v.co.z = high
                if v.index in up:
                    albedo[v.index, :3] = GLASS_CUT if mark[v.index] > 0.75 else CUT
        me.attributes['albedo'].data.foreach_set('color', albedo.ravel())
    root.location = (*piece['at'], 0)
    root.rotation_mode = 'XYZ'
    root.rotation_euler = (0, 0, math.radians(piece.get('turn', 0)))
    return root


# Sotto un cappello i capelli si stringono verso il centro della testa, ognuno quanto dice il suo quarto numero (negozio-3d.md, 4.4).
UNDER_HAT, SHRINKS = Vector((0, 0, 1.39)), 0.2
# Da dove cresce la testa di un bambino: la base del cranio, così il mento resta sul collo (src/world/people.ts).
NAPE = Vector((0, 0, 1.11))
# Ciò che pende da una mano: si sposta con il palmo e non gira.
HANGING = ('bag', 'basket')


def shape_up(ob, stout, hat, head=1.0, stoop=0.0):
    """Corporatura, cappello e testa, nella forma di partenza: come nel gioco, prima che le ossa la muovano."""
    me = ob.data
    at = np.array([v.co for v in me.vertices], float).reshape(-1, 3)
    if stout and '_STOUT' in me.attributes:                         # nel file è scritto negli assi del gioco
        x, y, z = values(me.attributes['_STOUT'], 3).T
        at += np.stack([x, -z, y], 1) * stout
    if hat:
        at += (np.array(UNDER_HAT) - at) * SHRINKS * values(me.attributes['_DATA'], 4)[:, 3:4]
    if (head != 1 or stoop) and 'head' in ob.vertex_groups:
        k = ob.vertex_groups['head'].index
        much = np.array([sum(g.weight for g in v.groups if g.group == k) for v in me.vertices])[:, None]
        at += ((at - np.array(NAPE)) * (head - 1) - np.array((0, stoop, 0))) * much
    me.vertices.foreach_set('co', at.astype('f').ravel())
    me.update()


def person(who, brand):
    """Una persona di people.glb: vestita, colorata, ferma in un istante di un movimento."""
    before, acts = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, who['file']))
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == 'ARMATURE')
    zones, wear = [dict(z) for z in rig['zones']], who['wear']
    act = next(a for a in bpy.data.actions if a not in acts and a.name.split('.')[0] == who.get('clip', 'idle'))
    for track in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(track)
    rig.animation_data.action = act
    rig.animation_data.action_slot = act.slots[0]
    a, b = act.frame_range
    at = a + (b - a) * who.get('time', 0)
    bpy.context.scene.frame_set(int(at), subframe=at - int(at))
    held = {b.name: rig.matrix_world @ b.matrix @ b.bone.matrix_local.inverted() for b in rig.pose.bones}
    carried = (rig.matrix_world @ rig.pose.bones['prop'].matrix).translation.copy()
    x, y, z = rig['palms'][:3]
    hung = held['hand_l'] @ Vector((x, -z, y)) - Vector((x, -z, y))  # di quanto si è spostato il palmo: ciò che pende non si gira
    hatted = any(piece.startswith('hat_') for piece in wear)
    for o in new:
        if o.type == 'MESH':
            shape_up(o, who.get('stout', 0), hatted and o.name.startswith('hair_'), who.get('head', 1), who.get('stoop', 0))
    graph = bpy.context.evaluated_depsgraph_get()
    root = bpy.data.objects.new('person', None)
    bpy.context.scene.collection.objects.link(root)
    for o in new:
        piece, _, lod = o.name.split('.')[0].rpartition('_')
        if o.type != 'MESH' or piece not in wear or lod != who.get('lod', 'near'):
            continue
        hangs = piece.split('_')[0] in HANGING
        me = o.data.copy() if hangs else bpy.data.meshes.new_from_object(o.evaluated_get(graph))
        ob = bpy.data.objects.new(o.name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
        if hangs:
            ob.location = hung
        colors = dict(zip(('first', 'second', 'third', 'fourth', 'fifth', 'sixth'), wear[piece])) | {'skin': who['skin'], 'face': who['skin']}
        paint(ob, zones, colors, brand)
        if piece == 'body' and who.get('face'):                     # le facce del viso prendono l'espressione
            family, mood = who['face']
            k = next(i for i, z in enumerate(zones) if z['name'] == 'face')
            zone = np.rint(values(me.attributes['_DATA'], 4)[:, 0]).astype(int)
            me.materials.append(printed(f'face-{ob.name}', drawing.face(drawing.symbols('faces')[family][mood], who['hair'])))
            for f in me.polygons:
                if all(zone[i] == k for i in f.vertices):
                    f.material_index = len(me.materials) - 1
    for o in new:
        bpy.data.objects.remove(o)
    for a in set(bpy.data.actions) - acts:
        bpy.data.actions.remove(a)
    if who.get('load'):                                             # il collo, posato sulle mani
        item = stock.Product(who['load'])
        ob = bpy.data.objects.new('load', pack(f'{MODELS}/shapes/{item.box}.glb', item.name, GOODS[item.name]))
        bpy.context.scene.collection.objects.link(ob)
        ob.parent, ob.location = root, carried
    root.location = (*who.get('at', (0, 0)), 0)
    root.rotation_euler = (0, 0, math.radians(who.get('turn', 0)))
    root.scale = [who.get('scale', 1)] * 3
    return root, held


def plain(name, verts, faces, color, rough=0.9):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    a = me.attributes.new('_DATA', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', [0, 0, 1, 0] * len(verts))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(bpy.data.materials.new('x'))
    paint(ob, [{'name': 'x', 'start': color, 'rough': rough, 'metal': 0, 'glow': 0}], {}, {})
    return ob


def stage(scene):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 48
    sc.eevee.use_raytracing = False
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    sc.render.image_settings.file_format = 'PNG'
    world = bpy.data.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    n, l = world.node_tree.nodes, world.node_tree.links
    path, back = n.new('ShaderNodeLightPath'), n['Background']
    back.inputs[0].default_value = linear(scene.get('sky', '#dfe8ea')) + [1]
    l.new(path.outputs['Is Camera Ray'], back.inputs[1])            # il cielo si vede ma non illumina: lo fa già il materiale
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.0
    sun.data.color = linear('#fff3df')
    sun.data.angle = math.radians(1.5)
    sun.rotation_euler = Vector((-18, -24, 42)).to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(sun)
    if scene['floor']:
        tile, dark = scene['floor'], scene['joint']
        plain('floor', [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], tile)
        if scene.get('grid', True):
            verts, faces = [], []
            for k in range(-14, 15):
                for box in ((k - 0.008, -14, k + 0.008, 14), (-14, k - 0.008, 14, k + 0.008)):
                    b = len(verts)
                    verts += [(box[0], box[1], 0.001), (box[2], box[1], 0.001), (box[2], box[3], 0.001), (box[0], box[3], 0.001)]
                    faces.append((b, b + 1, b + 2, b + 3))
            plain('joints', verts, faces, dark)


def shoot(view, out):
    """`full` è l'altezza dello schermo in punti: si ritaglia il centro, con la stessa grandezza che si vede giocando."""
    sc = bpy.context.scene
    d, t, a = view['distance'], math.radians(view.get('tilt', tilt(view['distance']))), math.radians(view.get('turn', 25))
    target = Vector(view.get('target', (0, 0, 1)))
    way = Vector((math.sin(t) * math.sin(a), -math.sin(t) * math.cos(a), math.cos(t)))
    w, h = view.get('size', (900, 900))
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit = 'VERTICAL'
    cam.lens_unit = 'FOV'
    cam.angle = 2 * math.atan(math.tan(math.radians(15)) * h / view.get('full', 2160))
    cam.clip_end = 500
    ob = bpy.data.objects.new('cam', cam)
    ob.location = target + way * d
    ob.rotation_euler = way.to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(ob)
    sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = os.path.join(out, view['name'] + '.png')
    bpy.ops.render.render(write_still=True)


def main():
    path, out = sys.argv[sys.argv.index('--') + 1:][:2]
    with open(path, encoding='utf-8') as f:
        scene = json.load(f)
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    stage({'floor': SHOP['floor'], 'joint': SHOP['joint']} | scene)
    brand = BRAND | scene.get('brand', {})
    for piece in scene.get('walls', []):
        wall(piece, brand)
    for thing in scene.get('things', []):
        place(thing, brand)
    for who in scene.get('people', []):
        person(who, brand)
    for view in scene['views']:
        shoot(view, out)


if __name__ == '__main__':
    main()
