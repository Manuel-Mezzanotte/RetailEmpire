"""Il logo del gioco (da AS-130 a AS-134), due solidi veri fotografati in prospettiva: l'insegna, che è il logo, e la busta-corona, che è
l'icona. L'ha scelto Manuel il 30 dicembre 2026 (decisione 91). Sono una famiglia: stessa inclinazione, stesse luci, stessi colori.

Uso: Blender -b -P art/logo.py -- [COSA …]. Rifotografa tutto e poi chiama art/logo_files.py, che ha bisogno di Python con Pillow, e mette
ogni file al suo posto. COSA (sign, bag, crown) rifotografa solo quello. SAMPLES=32 nell'ambiente fa bozze veloci.
Le lettere sono disegnate apposta: il loro contorno, punto per punto, è in art/logo/letters.json."""
import json
import math
import os
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
LETTERS = json.load(open(os.path.join(HERE, 'logo/letters.json')))
SHOTS = os.path.join(HERE, 'logo/shots')                       # le fotografie grandi: non stanno in git

# AS-131: il blu dei pulsanti, il giallo di ciò che è scelto e il rosa della tenda, che nell'interfaccia è `awning`
BLUE, BLUE_LOW = '#1f7cf0', '#1259c4'
YELLOW, YELLOW_HIGH, YELLOW_LOW = '#ffc531', '#ffd75a', '#e08e12'
PINK, WHITE = '#ea2c6c', '#ffffff'

def linear(color):
    c = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]


def paint(color, to=None, z=(0, 1), rough=0.42, glow=0.0, dull=False):
    """Un colore pieno, o due colori che sfumano dal basso (`z[0]`) all'alto (`z[1]`)."""
    name = f'{color}{to}{z}{rough}{glow}{dull}'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = linear(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = 0.25
    b.inputs['Coat Weight'].default_value = 0.10
    if dull:                                     # i fianchi: senza riflessi, se no il cielo chiaro li ingrigisce
        b.inputs['Specular IOR Level'].default_value = b.inputs['Coat Weight'].default_value = 0.0
    b.inputs['Coat Roughness'].default_value = 0.22
    if to:
        geo, sep, rng, mix = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        rng.inputs['From Min'].default_value, rng.inputs['From Max'].default_value = z
        rng.interpolation_type = 'SMOOTHSTEP'
        mix.inputs['A'].default_value, mix.inputs['B'].default_value = linear(color), linear(to)
        for p, q in ((geo.outputs['Position'], sep.inputs[0]), (sep.outputs['Z'], rng.inputs['Value']), (rng.outputs['Result'], mix.inputs['Factor']), (mix.outputs['Result'], b.inputs['Base Color'])):
            l.new(p, q)
    if glow:
        b.inputs['Emission Color'].default_value = linear(to or color)
        b.inputs['Emission Strength'].default_value = glow
    return m


def mat(c):
    return paint(c) if isinstance(c, str) else c


def mesh(name, verts, faces, color, soft=0.0, seg=5, angle=30, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat(color))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    finish(ob, soft, seg, angle, smooth)
    return ob


def finish(ob, soft, seg=5, angle=30, smooth=True):
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
    if soft:
        b = ob.modifiers.new('soft', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = soft, seg, 'ANGLE', math.radians(angle)
    if smooth:
        w = ob.modifiers.new('flat', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight = True, 90


def box(c, s, color, soft=0.04, seg=6):
    x, y, z = (q / 2 for q in s)
    verts = [(c[0] + a * x, c[1] + b * y, c[2] + d * z) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
    return mesh('box', verts, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], color, soft, seg)


def ball(at, r, color, scale=(1, 1, 1), turn=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=28, radius=r, location=at)
    ob = bpy.context.object
    ob.scale = scale
    if turn:
        ob.rotation_euler = turn
    ob.data.materials.append(mat(color))
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def lathe(at, profile, color, seg=48, turn=None):
    verts = [(r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), h) for r, h in profile for k in range(seg)]
    faces = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(profile) - 1) for k in range(seg)]
    faces += [tuple(range(seg))[::-1], tuple(range((len(profile) - 1) * seg, len(profile) * seg))]
    ob = mesh('lathe', verts, faces, color, 0.02, 4, 40)
    ob.location = at
    if turn:
        ob.rotation_euler = turn
    return ob


def slab(loops, front, back, color, soft=0.05, side=None, seg=7):
    """Una figura piana (giri di punti x, z) resa solida: il davanti sta a y = `front`, il dietro a `back`. `side` è il colore del fianco."""
    cu = bpy.data.curves.new('slab', 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    for loop in loops:
        sp = cu.splines.new('POLY')
        sp.points.add(len(loop) - 1)
        for p, (x, z) in zip(sp.points, loop):
            p.co = (x, z, 0, 1)
        sp.use_cyclic_u = True
    deep = back - front
    cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.offset = deep / 2 - soft, soft, seg, -soft
    tmp = bpy.data.objects.new('slab', cu)
    bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    me.transform(Matrix.Translation((0, (front + back) / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    ob = bpy.data.objects.new('slab', me)
    bpy.context.scene.collection.objects.link(ob)
    w = ob.modifiers.new('weld', 'WELD')
    w.merge_threshold = 1e-5
    me.materials.clear()
    me.materials.append(mat(color))
    if side:
        me.materials.append(paint(side, glow=0.42, dull=True) if isinstance(side, str) else side)
        for p in me.polygons:
            p.material_index = int(p.center.y > front + soft * 0.95)
    finish(ob, 0)
    return ob


def rr(x0, z0, x1, z1, r, n=14):
    """Un rettangolo dagli angoli tondi; `r` è un raggio o quattro: basso sx, basso dx, alto dx, alto sx."""
    r = [r] * 4 if isinstance(r, (int, float)) else r
    out = []
    for k, (cx, cz, q) in enumerate(((x0, z0, r[0]), (x1, z0, r[1]), (x1, z1, r[2]), (x0, z1, r[3]))):
        q = max(q, 1e-4)
        mx, mz = cx + (q if k in (0, 3) else -q), cz + (q if k < 2 else -q)
        a = math.pi + k * math.pi / 2
        out += [(mx + q * math.cos(a + math.pi / 2 * i / n), mz + q * math.sin(a + math.pi / 2 * i / n)) for i in range(n + 1)]
    return dense(out, 0.03)


def dense(loop, step):
    out = []
    for i, p in enumerate(loop):
        q = loop[(i + 1) % len(loop)]
        n = max(1, int(math.dist(p, q) / step))
        out += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
    return out


def awning(x0, x1, wall, top, out, low, drop, n, colors, thick=0.05, soft=0.02, arch=0.0, ends=False):
    """La tenda a righe: ogni riga è un telo solo, che scende gonfio dal muro (y = wall, z = top) fino a sporgere di `out` e finisce con una lingua tonda."""
    wide, turns, fall = (x1 - x0) / n, 18, top - low
    curve = ((wall, top), (wall - out * 0.50, top - fall * 0.10), (wall - out * 0.98, low + fall * 0.55), (wall - out, low))
    slope = [tuple(sum(c * p[k] for c, p in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3), curve)) for k in (0, 1)) for t in [q / turns for q in range(turns + 1)]]
    if ends:
        edge = slope + [(slope[-1][0], low - 0.02), (wall, top - fall * 0.12)]
        for x in (x0 + thick * 0.1, x1 - thick * 1.1):
            verts = [(x + d, y, z) for d in (0, thick) for y, z in edge]
            k = len(edge)
            faces = [tuple(range(k)), tuple(range(k, 2 * k))[::-1]] + [(q, q + k, (q + 1) % k + k, (q + 1) % k) for q in range(k)]
            mesh('end', verts, faces, colors[0], soft * 0.6, 4, 60)
    for i in range(n):
        a, m, verts, faces = x0 + wide * i, 20, [], []
        us = [(1 - math.cos(math.pi * k / m)) / 2 for k in range(m + 1)]
        rows = len(slope) + 8
        for r in range(rows):
            for u in us:
                if r < len(slope):
                    y, z = slope[r]
                else:
                    q = (r - len(slope) + 1) / 8
                    y, z = slope[-1][0], slope[-1][1] - q * (drop * 0.45 + drop * 0.55 * math.sqrt(max(0, 1 - (2 * u - 1) ** 2)))
                verts.append((a + wide * u, y, z + arch * (1 - (2 * (a + wide * u - x0) / (x1 - x0) - 1) ** 2)))
        for r in range(rows - 1):
            for k in range(m):
                p = r * (m + 1) + k
                faces.append((p, p + m + 1, p + m + 2, p + 1))
        ob = mesh('awning', verts, faces, colors[i % len(colors)], 0, smooth=True)
        ob.modifiers.clear()
        s = ob.modifiers.new('thick', 'SOLIDIFY')
        s.thickness, s.offset = thick, 0
        finish(ob, soft, 5, 60)


def perimeter(a, b, rc, n=26):
    """Il giro della busta visto dall'alto, con la distanza percorsa e i posti delle punte (angoli e metà dei lati)."""
    pts, peaks = [], []
    corners = ((a, -b, -90), (a, b, 0), (-a, b, 90), (-a, -b, 180))
    for k, (x, y, ang) in enumerate(corners):
        px, py = corners[k - 1][:2]
        cx, cy = x - math.copysign(rc, x), y - math.copysign(rc, y)
        qx, qy = px - math.copysign(rc, px), py - math.copysign(rc, py)
        # il lato prima dell'angolo
        nx, ny = math.cos(math.radians(ang)), math.sin(math.radians(ang))
        for i in range(1, n):
            t = i / n
            if i == n // 2 and k in (0, 2):
                peaks.append(len(pts))
            pts.append((qx + (cx - qx) * t + nx * rc, qy + (cy - qy) * t + ny * rc))
        for i in range(9):
            t = math.radians(ang + 90 * i / 8)
            if i == 4:
                peaks.append(len(pts))
            pts.append((cx + rc * math.cos(t), cy + rc * math.sin(t)))
    return pts, peaks


def bag_shape(a, b, high, amp, flare, rc=0.05, fold=0.10, n=60, mid=1.22):
    pts, peaks = perimeter(a, b, rc, n)
    s = [0.0]
    for p, q in zip(pts, pts[1:] + pts[:1]):
        s.append(s[-1] + math.dist(p, q))
    full, tops, marks = s[-1], [], sorted(s[i] for i in peaks)
    for v in s[:-1]:
        near = [(m, m2) for m, m2 in zip(marks, marks[1:] + [marks[0] + full]) if m <= v < m2] or [(marks[-1] - full, marks[0])]
        t = (v - near[0][0]) / (near[0][1] - near[0][0])
        w = abs(2 * t - 1)
        k = len(tops)
        big = mid if abs(pts[k][0]) < a * 0.5 and abs(abs(pts[k][1]) - b) < 0.01 else 1.0       # la punta di mezzo è la più alta
        tops.append(high + amp * big * (math.sqrt(w * w + 0.045) - math.sqrt(0.045)) / (math.sqrt(1.045) - math.sqrt(0.045)))
    step = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - lo) / (hi - lo))))

    def at(i, z, out=0.0):
        x, y = pts[i]
        r = 0.075
        grow = 1 + flare * step(z, high * 0.62, high + amp) ** 1.3 + 0.015 * math.sin(math.pi * min(1, z / high))
        inset = r - math.sqrt(max(0, r * r - max(0, r - z) ** 2)) if z < r else 0
        px, py = x * (grow - inset / a), y * (grow - inset / b)
        # la piega a soffietto dei fianchi: è ciò che fa dire «busta di carta»
        if abs(abs(x) - a) < 0.012 and fold:
            deep = fold * max(0, 1 - abs(y) / (b - rc)) * step(z, 0.16, high * 0.62) * (1 - 0.75 * step(z, high * 0.8, high + amp * 0.6))
            px -= math.copysign(deep, x)
        l = math.hypot(x / a, y / b) or 1
        return Vector((px + out * x / a / l, py + out * y / b / l, z))
    return pts, peaks, tops, at


def bag(color, a=0.56, b=0.42, high=1.14, amp=0.33, flare=0.13, balls=0.092, ball_color=None, back=True, fold=0.15, inside=None, rows=56, thick=0.045):
    pts, peaks, tops, at = bag_shape(a, b, high, amp, flare, fold=fold)
    n = len(pts)
    if not back:
        tops = [high if pts[i][1] > -b * 0.2 else tops[i] for i in range(n)]
    foot = 8                                     # le prime file stanno tutte alla stessa altezza: il fondo viene dritto
    level = lambda i, r: 0.075 * r / foot if r <= foot else 0.075 + (tops[i] - 0.075) * (r - foot) / (rows - foot)
    verts = [at(i, level(i, r)) for r in range(rows + 1) for i in range(n)]
    faces = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(rows) for i in range(n)]
    faces.append(tuple(range(n))[::-1])
    ob = mesh('bag', verts, faces, color, 0)
    ob.modifiers.clear()
    if inside:
        ob.data.materials.append(mat(inside))
    s = ob.modifiers.new('thick', 'SOLIDIFY')
    s.thickness, s.offset, s.use_even_offset = thick, -1, True
    if inside:
        s.material_offset = 1
    finish(ob, thick * 0.4, 4, 55)
    if balls:
        for i in peaks:
            if not back and pts[i][1] > 0:
                continue
            p = at(i, tops[i])
            ball((p.x * 0.985, p.y * 0.985, p.z + balls * 0.35), balls, ball_color or color)


def gem(at, r, color):
    """Una gemma sfaccettata, piantata sul davanti."""
    n, verts, faces = 8, [], []
    for q, y in ((1.0, 0.05), (1.0, -0.02), (0.58, -0.10)):
        verts += [(at[0] + r * q * math.sin(2 * math.pi * (k + 0.5) / n), at[1] + y * r / 0.19, at[2] + r * q * math.cos(2 * math.pi * (k + 0.5) / n)) for k in range(n)]
    for a in range(2):
        faces += [(a * n + k, a * n + (k + 1) % n, (a + 1) * n + (k + 1) % n, (a + 1) * n + k) for k in range(n)]
    faces += [tuple(range(2 * n, 3 * n)), tuple(range(n))[::-1]]
    ob = mesh('gem', verts, faces, color, 0.012, 3, 10, smooth=False)
    ob.data.validate()


def baguette(at, turn, size=1.0):
    root = bpy.data.objects.new('bread', None)
    bpy.context.scene.collection.objects.link(root)
    prof = [(0.155 * math.sqrt(max(0, 1 - abs(t) ** 2.6)), 0.62 * t) for t in [math.sin(math.pi * (i / 40 - 0.5)) for i in range(41)]]
    prof[0] = (0.003, -0.62)
    prof[-1] = (0.003, 0.62)
    body = lathe((0, 0, 0), prof, paint('#c9691f', '#f0a044', (0.9, 1.9)))
    body.modifiers.clear()
    body.parent = root
    for k in (-0.02, 0.19, 0.40):
        cut = ball((0, -0.112 if k < 0.35 else -0.095, k), 0.10, '#ffe3ae', (1.12, 0.48, 0.40), (0, math.radians(-30), 0))
        cut.parent = root
    root.location, root.rotation_euler, root.scale = at, turn, (size,) * 3


def carton(at, turn, w=0.36, h=0.62):
    """Un cartone di latte: bianco, con il tetto a punta e una fascia blu."""
    root = bpy.data.objects.new('milk', None)
    bpy.context.scene.collection.objects.link(root)
    q, r = w / 2, 0.19
    parts = [box((0, 0, h / 2), (w, w, h), WHITE, 0.03), box((0, 0, h * 0.70), (w + 0.012, w + 0.012, h * 0.30), BLUE, 0.02)]
    v = [(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0), (-q, 0, r), (q, 0, r)]
    parts.append(mesh('roof', [(x, y, z + h - 0.015) for x, y, z in v], [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (3, 2, 1, 0)], BLUE, 0.025))
    parts.append(box((0, 0, h + r + 0.01), (w - 0.01, 0.055, 0.14), WHITE, 0.022))
    for p in parts:
        p.parent = root
    root.location, root.rotation_euler = at, turn


def leaves(at, size=1.0, n=5):
    for k in range(n):
        f = (k - (n - 1) / 2) / ((n - 1) / 2 or 1)
        d = Vector((math.sin(f * 0.62), 0.10 * (-1) ** k, math.cos(f * 0.62)))
        c = Vector(at) + d * 0.30 * size
        ball(c, 0.30 * size, paint('#1f9a48', '#58d06f', (at[2], at[2] + 0.62 * size)), (0.42, 0.30, 1.0), (0.12 * (-1) ** k, f * 0.62, 0))


def word(text, z, scale, color, side):
    """Una parola: ogni lettera è un solido."""
    front, back, soft = -0.36, 0.05, 0.055 * scale
    for letter in LETTERS['words'][text]['letters']:
        slab([[(a * scale, z + b * scale) for a, b in loop] for loop in letter['loops']], front, back, color, soft, side)
        if 'dot' in letter:
            x, up, w = letter['dot']['x'] * scale, z + letter['dot']['y'] * scale, letter['dot']['w'] * scale
            slab([rr(x - w / 2, up, x + w / 2, up + w * 0.80, LETTERS['round'] * scale * 1.2)], front, back, color, soft, side)


def stage(samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        bpy.ops.preferences.addon_enable(module='cycles')
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type == 'METAL'
        sc.cycles.device = 'GPU'
    except Exception as why:
        print('senza scheda grafica:', why)
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.seed = samples, samples < 600, 7
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.color_mode, sc.render.image_settings.compression = 'RGBA', 60
    return sc


def lights(sc):
    w = sc.world = bpy.data.worlds.new('w')
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    # un cielo da studio: bianco in alto, azzurrino in basso. Sugli spigoli tondi fa il filo di luce dei giocattoli
    geo, sep, ramp = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    rng = n.new('ShaderNodeMapRange')
    rng.inputs['From Min'].default_value, rng.inputs['From Max'].default_value = 1, -1     # verso della luce che arriva, girato
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, [q * 0.55 for q in linear('#cddaf0')[:3]] + [1]
    e[1].position, e[1].color = 1.0, [1.25, 1.22, 1.18, 1]
    mid = e.new(0.52)
    mid.color = [q * 0.62 for q in linear('#f0f4fb')[:3]] + [1]
    for a, b in ((geo.outputs['Incoming'], sep.inputs[0]), (sep.outputs['Z'], rng.inputs['Value']), (rng.outputs['Result'], ramp.inputs[0]), (ramp.outputs[0], n['Background'].inputs[0])):
        l.new(a, b)
    n['Background'].inputs[1].default_value = 0.82
    for name, power, angle, way, color in (('sun', 2.15, 16, (-4, -9, 7), '#fff6e8'), ('fill', 0.65, 60, (7, -8, 1), '#eaf2ff'), ('rim', 0.7, 20, (5, 7, 6), '#ffffff')):
        sun = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        sun.data.energy, sun.data.angle, sun.data.color = power, math.radians(angle), linear(color)[:3]
        sun.rotation_euler = Vector(way).to_track_quat('Z', 'Y').to_euler()
        sc.collection.objects.link(sun)


def aim(sc, turn, lean, fill, wide=1.0, fov=24):
    """La prospettiva è vera e l'oggetto riempie il riquadro: si cerca la distanza e poi il centro. Torna le proporzioni dell'oggetto."""
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    bpy.context.view_layer.update()
    deps, dots = bpy.context.evaluated_depsgraph_get(), []
    for ob in sc.objects:
        if ob.type == 'MESH':
            seen = ob.evaluated_get(deps)
            me = seen.to_mesh()
            dots += [ob.matrix_world @ v.co for v in me.vertices]
            seen.to_mesh_clear()
    a, t = math.radians(turn), math.radians(lean)
    way = Vector((math.sin(a) * math.cos(t), -math.cos(a) * math.cos(t), math.sin(t)))
    frame, half = way.to_track_quat('Z', 'Y').to_matrix(), math.tan(math.radians(fov / 2))
    cam.data.lens_unit, cam.data.angle = 'FOV', math.radians(fov)
    cam.data.sensor_fit = 'HORIZONTAL'
    target, far = sum(dots, Vector()) / len(dots), 8.0
    inv = frame.transposed()
    dots = dots[::max(1, len(dots) // 60000)]
    for _ in range(14):
        flat = [(q.x / -q.z / half, q.y / -q.z / half) for q in (inv @ (p - target - way * far) for p in dots)]
        lo, hi = [min(f[k] for f in flat) for k in (0, 1)], [max(f[k] for f in flat) for k in (0, 1)]
        target += frame @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0)) * half * far
        far *= max(hi[0] - lo[0], (hi[1] - lo[1]) * wide) / 2 / fill
    cam.location, cam.rotation_euler = target + way * far, frame.to_euler()
    return (hi[0] - lo[0]) / (hi[1] - lo[1])


# ------------------------------------------------------------------ i tre oggetti
def paper(z):
    """La carta della busta: davanti il giallo di «Empire», e i fianchi vanno verso l'arancio, come i fianchi delle lettere."""
    m = paint(YELLOW, YELLOW_HIGH, z, rough=0.421)
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    front = b.inputs['Base Color'].links[0].from_socket
    geo, sep, rng, mix = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeMix')
    mix.data_type, rng.interpolation_type = 'RGBA', 'SMOOTHSTEP'
    rng.inputs['From Min'].default_value, rng.inputs['From Max'].default_value = -0.35, -0.95
    mix.inputs['B'].default_value = linear('#f3a01c')
    for p, q in ((geo.outputs['Normal'], sep.inputs[0]), (sep.outputs['X'], rng.inputs['Value']), (rng.outputs['Result'], mix.inputs['Factor']), (front, mix.inputs['A']), (mix.outputs['Result'], b.inputs['Base Color'])):
        l.new(p, q)
    return m


def sign():
    """L'insegna: il pannello blu, il nome in rilievo, la tenda. «Retail» ha una lettera stretta in più, e viene più grande: le due righe sono larghe uguale."""
    words = LETTERS['words']
    wide = words['Empire']['wide']
    word('Retail', 1.24, wide / words['Retail']['wide'], paint(WHITE), '#86abdc')
    word('Empire', 0, 1, paint(YELLOW, YELLOW_HIGH, (0, 1)), YELLOW_LOW)
    slab([rr(-0.24, -0.48, wide + 0.36, 3.12, 0.38)], 0.0, 0.46, paint(BLUE_LOW, BLUE, (-0.4, 2.6)), 0.09)
    awning(-0.52, wide + 0.64, 0.16, 3.46, 0.74, 2.94, 0.42, 7, (PINK, WHITE), thick=0.13, soft=0.05, arch=0.42, ends=True)
    return -20, 8


def bag_crown():
    """La busta della spesa con il bordo a corona, e dentro latte, pane e verdura."""
    bag(paper((0.1, 1.35)), inside=YELLOW_LOW, thick=0.058, ball_color=paint(YELLOW, YELLOW_HIGH, (0.1, 1.35)))
    gem((0, -0.432, 0.62), 0.215, paint(BLUE_LOW, BLUE, (0.36, 0.80)))
    carton((-0.17, 0.02, 0.88), (0.02, -0.08, -0.34), 0.40, 0.60)
    baguette((0.20, 0.16, 1.26), (0.02, 0.17, -0.30), 1.16)
    leaves((0.27, -0.10, 1.02), 1.0)
    return -20, 8


def crown():
    """Per la scheda del browser, a 16 punti: la spesa lì diventa una macchia, quindi restano la corona e la gemma, più grosse."""
    bag(paint(YELLOW, YELLOW_HIGH, (0, 1.1)), a=0.60, b=0.42, high=0.92, amp=0.40, balls=0.135, back=False, fold=0.06, inside='#b8650a', flare=0.10, thick=0.07)
    slab([rr(-0.26, 0.28, 0.26, 0.72, 0.2)], -0.52, -0.36, paint(BLUE), 0.05)
    return -16, 9


# che cosa si fotografa, e quanto è largo: l'insegna è più larga che alta, le altre stanno in un quadrato
THINGS = {'sign': (sign, 2000), 'bag': (bag_crown, 1600), 'crown': (crown, 1024)}


def shoot(name):
    build, points = THINGS[name]
    sc = stage(int(os.environ.get('SAMPLES', 256)))
    lights(sc)
    turn, wide = build(), 1.0
    if name == 'sign':
        wide = aim(sc, *turn, 0.985)
        bpy.data.objects.remove(sc.camera)
    aim(sc, *turn, 1.0 if name == 'crown' else 0.985, wide)
    sc.render.resolution_x, sc.render.resolution_y = points, round(points / wide)
    sc.render.filepath = os.path.join(SHOTS, f'{name}.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    os.makedirs(SHOTS, exist_ok=True)
    for thing in sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else THINGS:
        shoot(thing)
    subprocess.run(['python3', os.path.join(HERE, 'logo_files.py')], check=True)
