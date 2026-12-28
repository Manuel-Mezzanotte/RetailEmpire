"""Il logo del gioco (AS-130…134): tre scaffali a gradini, veri, fotografati in prospettiva. L'ha scelto Manuel fra tre proposte (decisione 78);
le altre due sono nella storia di questo file.

Uso: Blender -b -P art/logo.py -- [CARTELLA]. Rifà tutti i file del logo al loro posto, o dentro un'altra cartella per guardarli."""
import math
import os
import re
import struct
import sys
import tempfile

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# AS-131: verde petrolio, arancio e crema. Il verde dell'oggetto è più chiaro di quello della copertina, così ci si stacca sopra.
PETROL, DEEP, ORANGE, CREAM = '#0e9485', '#0b6660', '#ff8a24', '#fff1d6'
INK, FINAL, PAPER = '#103536', '#ff9433', '#f0f5f1'             # le scritte del gioco, scura e arancio, e il suo fondo chiaro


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


def steps(size):
    """Tre scaffali sempre più alti, dal primo negozio all'ipermercato. Più l'immagine è piccola, meno pezzi ci sono e più sono grossi (AS-132)."""
    if size <= 16:
        # un ripiano è grande tre o quattro punti: un colore solo e pieno. Fra uno e l'altro, un'asse o un fianco di un punto
        full = lambda x0, y, z, wide, tall: box((x0 + wide / 2, y + 0.3, z + tall / 2), (wide + 0.05, 0.6, tall + 0.05), ORANGE, 0)
        wide, deep, more = 0.86, 0.7, {'base': 0.17, 'thick': 0.17, 'post': 0.17, 'top': 0.2}
        rises, goods = [0.72, 0.72, 0.72], [full] * 3
    elif size <= 48:
        wide, deep, more = 0.88, 0.9, {'base': 0.18, 'thick': 0.13, 'post': 0.13, 'top': 0.16}
        rises, goods = [0.72, 0.68, 0.68], [row(crate, 1, 1), row(boxes, [(CREAM, None)]), row(boxes, [(ORANGE, None)])]
    else:
        wide, deep, more = 0.95, 0.8, {'post': 0.08}
        rises, goods = [0.56, 0.58, 0.68], [row(crate, 3), row(boxes, [(CREAM, ORANGE), (ORANGE, CREAM)]), row(bottles, 3)]
    for i in range(3):
        shelf((wide - 0.05) * i, wide, deep, rises[:i + 1], goods[:i + 1], **more)


def stage():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.color_mode, sc.render.image_settings.compression, sc.render.image_settings.quality = 'RGBA', 100, 90
    return sc


def lights(sc):
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = linear('#e9f3f2')
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.62
    for name, power, angle, way, color in (('sun', 1.75, 12, (-6, -9, 9), '#fff0d8'), ('fill', 0.35, 60, (8, -4, 3), '#dff1ff')):
        sun = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        sun.data.energy, sun.data.angle, sun.data.color = power, math.radians(angle), linear(color)[:3]
        sun.rotation_euler = Vector(way).to_track_quat('Z', 'Y').to_euler()
        sc.collection.objects.link(sun)


def camera(sc):
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def aim(sc, turn, lean, fill):
    """La prospettiva è vera (30 gradi) e l'oggetto riempie il quadrato: si cerca la distanza e poi il centro."""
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
    frame, cam = way.to_track_quat('Z', 'Y').to_matrix(), camera(sc)
    cam.data.lens_unit, cam.data.angle = 'FOV', math.radians(30)
    target, far, half = sum(dots, Vector()) / len(dots), 6.0, math.tan(math.radians(15))
    for _ in range(12):
        flat = []
        for p in dots:
            q = frame.transposed() @ (p - target - way * far)
            flat.append((q.x / -q.z / half, q.y / -q.z / half))
        lo, hi = [min(f[k] for f in flat) for k in (0, 1)], [max(f[k] for f in flat) for k in (0, 1)]
        target += frame @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0)) * half * far
        far *= max(hi[0] - lo[0], hi[1] - lo[1]) / 2 / fill
    cam.location, cam.rotation_euler = target + way * far, frame.to_euler()


def save(sc, out, wide, high):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sc.render.resolution_x, sc.render.resolution_y = wide, high
    sc.render.image_settings.file_format = 'WEBP' if out.endswith('.webp') else 'PNG'
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    return out


def shoot(out, size, ground=None, fill=0.97):
    """Il logo in un quadrato di `size` punti, su fondo trasparente o su `ground`. Si fotografa già di quella misura: rimpicciolito verrebbe molle."""
    sc = stage()
    lights(sc)
    steps(size)
    aim(sc, *((-15, 13) if size <= 16 else (-28, 18)), fill)
    # in un'immagine piccola la pulizia automatica cancella i pezzi: lì si prendono più campioni e basta
    sc.cycles.use_denoising, sc.cycles.samples = size > 100, 40 if size > 100 else 600
    if ground:
        behind = bpy.data.objects.new('ground', bpy.data.meshes.new('ground'))
        behind.data.from_pydata([(x, y, -29) for x, y in ((-20, -20), (20, -20), (20, 20), (-20, 20))], [], [(0, 1, 2, 3)])
        behind.data.materials.append(glow(ground))
        behind.parent = sc.camera
        sc.collection.objects.link(behind)
        for ray in ('diffuse', 'glossy', 'shadow', 'transmission'):
            setattr(behind, 'visible_' + ray, False)
    return save(sc, out, size, size)


def glow(color=None, picture=None):
    """Un colore, o un'immagine con la sua trasparenza, che le luci non toccano."""
    m = bpy.data.materials.new('glow')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    light, end = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeOutputMaterial')
    if color:
        light.inputs[0].default_value = linear(color)
        links.new(light.outputs[0], end.inputs[0])
        return m
    tex, clear, mix = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader')
    tex.image = bpy.data.images.load(picture)
    for a, b in ((tex.outputs['Color'], light.inputs[0]), (tex.outputs['Alpha'], mix.inputs[0]), (clear.outputs[0], mix.inputs[1]), (light.outputs[0], mix.inputs[2]), (mix.outputs[0], end.inputs[0])):
        links.new(a, b)
    return m


def named(out, picture, ink, high=512):
    """Il logo con il nome accanto (AS-131), per dove il nome non può essere una scritta vera. `ink` è il colore della prima parola."""
    sc = stage()
    flat = bpy.data.objects.new('logo', bpy.data.meshes.new('logo'))
    flat.data.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)])
    flat.data.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    flat.data.materials.append(glow(picture=picture))
    sc.collection.objects.link(flat)
    with open(os.path.join(ROOT, 'src/shared/brand.ts'), encoding='utf-8') as f:
        first, second = re.search(r"GAME_NAME = '(\w+) (\w+)'", f.read()).groups()     # il nome sta scritto lì e basta (decisione 21)
    font, x = bpy.data.fonts.load(os.path.join(ROOT, 'public/fonts/ArchivoCondensed-SemiBold.woff2')), 1.12
    for word, color in ((first, ink), (second, FINAL)):
        text = bpy.data.objects.new(word, bpy.data.curves.new(word, 'FONT'))
        text.data.body, text.data.font, text.data.size = word, font, 0.8
        text.data.materials.append(glow(color))
        text.location = (x, 0.22, 0)
        sc.collection.objects.link(text)
        bpy.context.view_layer.update()
        x += text.dimensions.x + 0.17
    wide, cam = x - 0.13, camera(sc)
    cam.data.type, cam.data.ortho_scale, cam.location = 'ORTHO', wide, (wide / 2, 0.5, 5)
    sc.cycles.use_denoising, sc.cycles.samples = False, 64
    return save(sc, out, round(high * wide), high)


def icon(out, sizes):
    """Un'icona con dentro più misure, ognuna fotografata per conto suo: il browser prende quella che gli serve."""
    with tempfile.TemporaryDirectory() as there:
        pictures = [open(shoot(os.path.join(there, f'{size}.png'), size, fill=1), 'rb').read() for size in sizes]
    at = 6 + 16 * len(sizes)
    with open(out, 'wb') as f:
        f.write(struct.pack('<HHH', 0, 1, len(sizes)))
        for size, picture in zip(sizes, pictures):
            f.write(struct.pack('<BBBBHHII', size, size, 0, 0, 1, 32, len(picture), at))
            at += len(picture)
        f.write(b''.join(pictures))


def main():
    out = (sys.argv[sys.argv.index('--') + 1:] or [ROOT])[0]
    place = lambda path: os.path.join(out, path)
    os.makedirs(place('src/app'), exist_ok=True)
    icon(place('src/app/favicon.ico'), (16, 32, 48))                    # la scheda del browser
    shoot(place('src/app/apple-icon.png'), 180, PAPER, 0.8)             # la schermata del telefono, che dove è trasparente mette il nero
    shoot(place('public/logo/logo.webp'), 256)                          # accanto al nome, nel gioco
    large = shoot(place('art/logo/logo.png'), 1024)
    named(place('art/logo/logo-name-on-light.png'), large, INK)
    named(place('art/logo/logo-name-on-dark.png'), large, PAPER)


if __name__ == '__main__':
    main()
