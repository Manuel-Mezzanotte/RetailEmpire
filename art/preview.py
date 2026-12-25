"""Guarda i modelli senza il gioco: li mette in fila con la luce e la telecamera del gioco e salva delle immagini.

Blender --background --factory-startup --python art/preview.py -- scena.json cartella

La scena è un JSON: `things` (file, at, turn, open, colors, lod), `people` (file, at, turn, clip, time, wear, skin, face),
`views` (name, target, distance, turn), `floor`, `brand`.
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

ROOT = drawing.ROOT
TILT = [(4, 58), (13, 48), (28, 42), (92, 36), (200, 34)]          # distanza → gradi dalla verticale
BRAND = {'main': '#008577', 'second': '#ff9433'}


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


def printed(name, sheet):
    """Un materiale con un disegno sopra il colore della zona: il viso, le etichette."""
    m = material().copy()
    m.name = name
    image = bpy.data.images.new(name, sheet.wide, sheet.tall, alpha=True)
    image.alpha_mode = 'STRAIGHT'
    image.pixels.foreach_set(sheet.pixels().ravel())
    N, L = m.node_tree.nodes, m.node_tree.links
    tex, mix = N.new('ShaderNodeTexImage'), N.new('ShaderNodeMix')
    tex.image, tex.extension, mix.data_type = image, 'EXTEND', 'RGBA'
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
    pivots = {o.name.split('.')[0]: o for o in new if o.name.startswith('pivot_')}
    keep = thing.get('lod', 'near')
    for o in new:
        if o.type != 'MESH':
            continue
        if o.name.split('.')[0] != keep:
            bpy.data.objects.remove(o)
            continue
        part = paint(o, zones, thing.get('colors', {}), brand)
        for name, amount in thing.get('open', {}).items():          # 0 chiusa, 1 aperta
            p, k = pivots[name], int(name.split('_')[1])
            at = Vector((p.location.x, p.location.y, p.location.z))
            if p['kind'] == 'turn':
                move = Matrix.Translation(at) @ Matrix.Rotation(math.radians(p['amount'] * amount), 4, 'Z') @ Matrix.Translation(-at)
            else:
                move = Matrix.Translation((p['amount'] * amount, 0, 0) if p['kind'] == 'slide' else (0, 0, p['amount'] * amount))
            for i in np.nonzero(part == k)[0]:
                o.data.vertices[int(i)].co = move @ o.data.vertices[int(i)].co
    root.location = (*thing.get('at', (0, 0)), thing.get('up', 0))[:3]
    root.rotation_mode = 'XYZ'
    root.rotation_euler = (0, 0, math.radians(thing.get('turn', 0)))
    root.scale = [thing.get('scale', 1)] * 3
    return root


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
    graph = bpy.context.evaluated_depsgraph_get()
    root = bpy.data.objects.new('person', None)
    bpy.context.scene.collection.objects.link(root)
    for o in new:
        piece, _, lod = o.name.split('.')[0].rpartition('_')
        if o.type != 'MESH' or piece not in wear or lod != who.get('lod', 'near'):
            continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(graph))
        ob = bpy.data.objects.new(o.name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
        colors = dict(zip(('first', 'second', 'third'), wear[piece])) | {'skin': who['skin'], 'face': who['skin']}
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
    if scene.get('floor', '#cbd3d3'):
        tile, dark = scene.get('floor', '#cbd3d3'), scene.get('joint', '#bcc5c5')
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
    stage(scene)
    brand = BRAND | scene.get('brand', {})
    for thing in scene.get('things', []):
        place(thing, brand)
    for who in scene.get('people', []):
        person(who, brand)
    for view in scene['views']:
        shoot(view, out)


if __name__ == '__main__':
    main()
