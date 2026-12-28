"""Il logo del gioco, in tre proposte (AS-130…133): oggetti veri, fotografati in prospettiva su fondo trasparente.

Uso: Blender -b -P art/logo.py -- CARTELLA [proposta…]. Di ognuna escono la versione grande e quella piccola, con meno pezzi (AS-132)."""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'art'))

# AS-131: verde petrolio, arancio e crema. Il verde dell'oggetto è più chiaro di quello della copertina, così ci si stacca sopra.
PETROL, DEEP, ORANGE, CREAM = '#0e9485', '#0b6660', '#ff8a24', '#fff1d6'
SIDE, SMALL = 1024, 256                                         # quanto sono grandi le due immagini; quella piccola si vede al massimo a 64 punti


def linear(color):
    c = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]


def paint(color):
    m = bpy.data.materials.get(color)
    if not m:
        m = bpy.data.materials.new(color)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = linear(color)
        b.inputs['Roughness'].default_value = 0.5
        b.inputs['Specular IOR Level'].default_value = 0.3
    return m


def solid(name, verts, faces, color, soft):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(paint(color))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if soft:
        b = ob.modifiers.new('soft', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = soft, 5, 'ANGLE', math.radians(30)
        for p in me.polygons:
            p.use_smooth = True
        w = ob.modifiers.new('flat', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
    return ob


def box(c, s, color, soft=0.03):
    x, y, z = (q / 2 for q in s)
    verts = [(c[0] + a * x, c[1] + b * y, c[2] + d * z) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
    return solid('box', verts, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], color, soft)


def lathe(at, profile, color, seg=40):
    """Un solido tornito: `profile` è l'elenco (raggio, altezza) dal basso in alto."""
    x, y, z = at
    verts = [(x + r * math.cos(2 * math.pi * k / seg), y + r * math.sin(2 * math.pi * k / seg), z + h) for r, h in profile for k in range(seg)]
    faces = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(profile) - 1) for k in range(seg)]
    faces += [tuple(range(seg))[::-1], tuple(range((len(profile) - 1) * seg, len(profile) * seg))]
    ob = solid('lathe', verts, faces, color, 0)
    for p in ob.data.polygons:
        p.use_smooth = True
    b = ob.modifiers.new('soft', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = 0.018, 3, 'ANGLE', math.radians(40)


def orange(at, r):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=r, location=at)
    ob = bpy.context.object
    ob.data.materials.append(paint(ORANGE))
    bpy.ops.object.shade_smooth()


# ---- la merce: ogni funzione riempie una fila larga `wide`, da x0, con il fronte a y e la base a z; `tall` è lo spazio che c'è
def boxes(x0, y, z, wide, tall, colors, deep=0.6):
    each = wide / len(colors)
    for i, (color, tape) in enumerate(colors):
        x, h = x0 + each * (i + 0.5), tall * 0.84
        box((x, y + deep / 2, z + h / 2), (each - 0.05, deep, h), color, 0.05)
        if tape:
            box((x, y + deep / 2, z + h * 0.5), (each - 0.038, deep + 0.012, h * 0.3), tape, 0.012)


def bottles(x0, y, z, wide, tall, n):
    r, h = wide / n / 2 - 0.02, tall * 0.9
    for i in range(n):
        at = (x0 + wide / n * (i + 0.5), y + r + 0.02, z)
        lathe(at, [(r * 0.94, 0), (r, 0.02), (r, h * 0.56), (r * 0.9, h * 0.66), (r * 0.42, h * 0.8), (r * 0.42, h * 0.88)], CREAM)
        lathe(at, [(r + 0.006, h * 0.16), (r + 0.006, h * 0.46)], PETROL)
        lathe(at, [(r * 0.52, h * 0.84), (r * 0.52, h)], ORANGE)


def crate(x0, y, z, wide, tall, n, rows=2, deep=0.62):
    """Una cassetta di arance: sporgono di mezza arancia."""
    side, r = tall * 0.46, (wide - 0.1) / n / 2
    for yy in (y + 0.03, y + deep - 0.03):
        box((x0 + wide / 2, yy, z + side / 2), (wide - 0.03, 0.06, side), CREAM, 0.018)
    for x in (x0 + 0.045, x0 + wide - 0.045):
        box((x, y + deep / 2, z + side / 2), (0.05, deep - 0.08, side - 0.012), CREAM, 0.018)
    box((x0 + wide / 2, y + deep / 2, z + 0.03), (wide - 0.06, deep - 0.04, 0.06), CREAM, 0)
    for k in range(rows):
        for i in range(n):
            orange((x0 + 0.05 + r * (2 * i + 1), y + 0.07 + r + k * r * 1.8, z + side - r * 0.12 + k * r * 0.16), r * 0.99)


def shelf(x0, wide, deep, rise, rows, base=0.14, thick=0.09, post=0.1, top=0.12):
    """Uno scaffale: fondo, fianchi, assi, cielo. `rows`, dal basso, sono le file di merce: ognuna riceve il suo posto."""
    tall, x = base + sum(rise) + 0.02, x0 + wide / 2
    box((x, deep / 2 - 0.06, tall / 2), (wide - 0.06, 0.08, tall - 0.02), DEEP, 0.02)
    for side in (x0 + post / 2, x0 + wide - post / 2):
        box((side, 0, tall / 2), (post, deep, tall), PETROL, 0.035)
    z = base
    for room, put in zip(rise, rows):
        box((x, 0, z - thick / 2 + 0.01), (wide - post, deep + 0.03, thick), CREAM, 0.025)
        put(x0 + post + 0.02, -deep / 2 + 0.05, z + 0.01, wide - 2 * post - 0.04, room - thick - 0.02)
        z += room
    box((x, 0, tall + top / 2 - 0.03), (wide + 0.05, deep + 0.05, top), PETROL, 0.045)
    return tall + top - 0.03


row = lambda put, *rest, **more: lambda x0, y, z, wide, tall: put(x0, y, z, wide, tall, *rest, **more)
O, C = (ORANGE, CREAM), (CREAM, ORANGE)


def loaded(small):
    """1. Lo scaffale carico: quello della copertina, con cassette di arance, scatole e bottiglie."""
    if small:
        shelf(-1.0, 2.0, 0.9, [0.86, 0.92], [row(crate, 2, 1), row(boxes, [(CREAM, None), (ORANGE, None)])], base=0.2, thick=0.15, post=0.18, top=0.2)
    else:
        shelf(-1.0, 2.0, 0.8, [0.6, 0.62, 0.72], [row(crate, 5), row(boxes, [O, C, O]), row(bottles, 5)])


def awning(x0, wide, y, z, stripes, out, drop, hem, thick):
    """La tenda: strisce arancio e crema, con l'orlo tondo."""
    each, seg = wide / stripes, 32
    for i in range(stripes):
        x, half = x0 + each * (i + 0.5), each / 2
        falls = [hem + half * 0.8 * math.sin(math.pi * s / seg) for s in range(seg + 1)]
        edge = [(x - half * math.cos(math.pi * s / seg), y - out - 0.1 * fall, z - drop - fall) for s, fall in enumerate(falls)]     # tutto su un piano
        verts = [(x - half, y, z), (x + half, y, z), (x + half, y - out, z - drop), (x - half, y - out, z - drop), *edge]
        ob = solid('awning', verts, [(0, 3, 2, 1), (3, *range(4, 4 + seg + 1), 2)], ORANGE if i % 2 == 0 else CREAM, 0)
        s = ob.modifiers.new('thick', 'SOLIDIFY')
        s.thickness, s.offset = thick, -1
        b = ob.modifiers.new('soft', 'BEVEL')
        b.width, b.segments, b.limit_method = 0.022, 3, 'ANGLE'
        for p in ob.data.polygons:
            p.use_smooth = True
        ob.modifiers.new('flat', 'WEIGHTED_NORMAL').keep_sharp = True


def shop(small):
    """2. Lo scaffale-negozio: la tenda di un negozio sopra uno scaffale pieno."""
    if small:
        tall = shelf(-1.0, 2.0, 0.9, [1.12], [row(crate, 2, 1)], base=0.24, thick=0.18, post=0.19, top=0.62)
        awning(-1.12, 2.24, -0.36, tall + 0.1, 3, 0.55, 0.4, 0.14, 0.1)
        box((0, 0, tall + 0.04), (2.1, 0.96, 0.2), PETROL, 0.05)
    else:
        tall = shelf(-1.0, 2.0, 0.8, [0.62, 0.8], [row(crate, 5), row(boxes, [C, O, C])], top=0.42)
        awning(-1.1, 2.2, -0.34, tall + 0.03, 5, 0.52, 0.3, 0.06, 0.06)
        box((0, 0.02, tall + 0.02), (2.08, 0.86, 0.12), PETROL, 0.045)


def steps(small):
    """3. I gradini: tre scaffali sempre più alti, dal primo negozio all'ipermercato."""
    if small:
        more = {'base': 0.18, 'thick': 0.13, 'post': 0.13, 'top': 0.16}
        a, b, c = row(crate, 1, 1), row(boxes, [(CREAM, None)]), row(boxes, [(ORANGE, None)])
        shelf(-1.25, 0.88, 0.9, [0.72], [a], **more)
        shelf(-0.42, 0.88, 0.9, [0.72, 0.68], [a, b], **more)
        shelf(0.41, 0.88, 0.9, [0.72, 0.68, 0.68], [a, b, c], **more)
    else:
        a, b, c = row(crate, 3), row(boxes, [C, O]), row(bottles, 3)
        shelf(-1.36, 0.95, 0.8, [0.56], [a], post=0.08)
        shelf(-0.46, 0.95, 0.8, [0.56, 0.58], [a, b], post=0.08)
        shelf(0.44, 0.95, 0.8, [0.56, 0.58, 0.68], [a, b, c], post=0.08)


LOGOS = {'loaded': (loaded, -28, 16), 'shop': (shop, -28, 13), 'steps': (steps, -28, 18)}


def stage():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.device = 40, True, 'CPU'
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = 'PNG', 'RGBA'
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = linear('#e9f3f2')
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.62
    for name, power, angle, way, color in (('sun', 1.75, 12, (-6, -9, 9), '#fff0d8'), ('fill', 0.35, 60, (8, -4, 3), '#dff1ff')):
        sun = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        sun.data.energy, sun.data.angle, sun.data.color = power, math.radians(angle), linear(color)[:3]
        sun.rotation_euler = Vector(way).to_track_quat('Z', 'Y').to_euler()
        sc.collection.objects.link(sun)


def shoot(turn, lean, small, out):
    """La prospettiva è vera (30 gradi) e l'oggetto riempie il quadrato: si cerca la distanza e poi il centro."""
    sc = bpy.context.scene
    sc.render.resolution_x = sc.render.resolution_y = SMALL if small else SIDE
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    dots = []
    for ob in sc.objects:
        if ob.type == 'MESH':
            seen = ob.evaluated_get(deps)
            me = seen.to_mesh()
            dots += [ob.matrix_world @ v.co for v in me.vertices]
            seen.to_mesh_clear()
    a, t = math.radians(turn), math.radians(lean)
    way = Vector((math.sin(a) * math.cos(t), -math.cos(a) * math.cos(t), math.sin(t)))
    frame = way.to_track_quat('Z', 'Y').to_matrix()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens_unit, cam.data.angle = 'FOV', math.radians(30)
    sc.collection.objects.link(cam)
    sc.camera = cam
    target, far, half = sum(dots, Vector()) / len(dots), 6.0, math.tan(math.radians(15))
    for _ in range(12):
        flat = []
        for p in dots:
            q = frame.transposed() @ (p - target - way * far)
            flat.append((q.x / -q.z / half, q.y / -q.z / half))
        lo, hi = [min(f[k] for f in flat) for k in (0, 1)], [max(f[k] for f in flat) for k in (0, 1)]
        target += frame @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0)) * half * far
        far *= max(hi[0] - lo[0], hi[1] - lo[1]) / 2 / 0.97
    cam.location, cam.rotation_euler = target + way * far, frame.to_euler()
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)


def main():
    out, *asked = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(out, exist_ok=True)
    for name in asked or LOGOS:
        make, turn, lean = LOGOS[name]
        for small in (False, True):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            stage()
            make(small)
            shoot(turn, lean, small, os.path.join(out, name + ('-small' if small else '') + '.png'))


if __name__ == '__main__':
    main()
