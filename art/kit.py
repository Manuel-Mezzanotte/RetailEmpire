"""I mattoni comuni di tutti i modelli (docs/tecnica/modelli.md, sezioni da 2 a 5).

Unità: metri. In Blender Z va in alto e il fronte guarda verso -Y.
Un modello è una lista di forme semplici aggiunte a un `Model`. Ogni vertice porta posto, normale, coordinate
dell'etichetta e quattro numeri: zona di colore, parte mobile, ombra cotta, riserva.
"""
import hashlib
import json
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

import style

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OPAQUE, GLASS = 0, 1
AXES = 'xyz'


# ---------------------------------------------------------------- colori di partenza
# Solo finché src/shared/paint-names.json delle basi non è su questo ramo: poi si toglie.
UNTIL_MERGED = {'struttura': ('structure', '#f4f5f2'), 'ripiani': ('shelves', '#e9ecec'), 'bordi': ('edges', 'main'),
                'telaio': ('frame', '#cbd3d3'), 'maniglie': ('handles', 'second'), 'pannelli': ('panels', '#f4f5f2'),
                'fasce': ('bands', 'main')}


def paint_names():
    """Dal nome italiano del catalogo a quello nel codice, con il colore di partenza (AS-18)."""
    path = os.path.join(ROOT, 'src/shared/paint-names.json')
    if not os.path.exists(path):
        return {k: {'name': n, 'start': c} for k, (n, c) in UNTIL_MERGED.items()}
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def paint_start(name):
    """Il colore da cui parte una zona verniciabile: quello dello stile, se ne dice uno, altrimenti quello comune."""
    if name in style.colors.paint:
        return style.colors.paint[name]
    for entry in paint_names().values():
        if entry['name'] == name:
            return entry['start']
    raise KeyError(f'«{name}» non è in src/shared/paint-names.json')


# ---------------------------------------------------------------- sagome piane
def rounded(w, h, r, seg=4):
    """Un rettangolo con gli angoli tondi, centrato, in senso antiorario. `r` può essere un numero o quattro:
    in basso a sinistra, in basso a destra, in alto a destra, in alto a sinistra."""
    rs = r if isinstance(r, (list, tuple)) else (r,) * 4
    pts = []
    for (sx, sy, a0), q in zip(((-1, -1, 180), (1, -1, 270), (1, 1, 0), (-1, 1, 90)), rs):
        q = min(q, w / 2 - 1e-4, h / 2 - 1e-4)
        if q <= 1e-4:
            pts.append((sx * w / 2, sy * h / 2))
            continue
        cx, cy = sx * (w / 2 - q), sy * (h / 2 - q)
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cx + q * math.cos(a), cy + q * math.sin(a)))
    return pts


def _area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


class Model:
    """Una forma, da vicino (lod 0) o da lontano (lod 1). Le due escono dalla stessa funzione."""

    def __init__(self, name, lod=0):
        self.name, self.lod = name, lod
        self.v, self.n, self.uv, self.zone, self.part, self.spare = [], [], [], [], [], []
        self.faces = {OPAQUE: [], GLASS: []}
        self.zones, self.zone_info = [], {}
        self.pivots, self.hooks = [], []
        self.stacks = False
        self._part = 0

    # ------------------------------------------------------------ zone, parti mobili, punti
    def define_zone(self, name, start=None, paint=False, rough=0.6, metal=0.0, glow=0.0):
        """Una zona di colore. Quelle verniciabili partono dal colore comune, se non se ne scrive un altro."""
        start = start or paint_start(name)
        self.zones.append(name)
        info = {'name': name, 'start': start}
        if paint:
            info['paint'] = True
        self.zone_info[name] = info | {'rough': rough, 'metal': metal, 'glow': glow}

    def begin_part(self, name, at, kind='turn', amount=95.0, boards=()):
        """Da qui in poi ogni pezzo si muove con questo perno. `amount`: gradi se gira, metri se scorre o sale."""
        self.pivots.append({'name': name, 'at': at, 'kind': kind, 'amount': amount, 'boards': list(boards)})
        self._part = len(self.pivots)

    def end_part(self):
        self._part = 0

    def hook(self, name, at, **data):
        """Un punto con un nome (tabella 3.2)."""
        self.hooks.append({'name': name, 'at': at, 'data': data})

    # ------------------------------------------------------------ mattoni
    def add(self, verts, norms, faces, zone, uvs=None, kind=OPAQUE, spare=None):
        """Aggiunge una forma già pronta. Le facce si vedono dal lato della loro normale."""
        base, z = len(self.v), self.zones.index(zone)
        for f in faces:                                   # una faccia girata al contrario sarebbe un buco: meglio fermarsi
            p = [Vector(verts[i]) for i in f]
            n = sum(((p[i] - p[0]).cross(p[i + 1] - p[0]) for i in range(1, len(p) - 1)), Vector())
            if n.length < 1e-10:
                raise ValueError(f'{self.name}: faccia piatta nella zona {zone}: {[tuple(q) for q in p]}')
            if n.dot(sum((Vector(norms[i]) for i in f), Vector())) <= 0:
                raise ValueError(f'{self.name}: faccia al contrario nella zona {zone}: {[tuple(q) for q in p]}')
        self.v += [tuple(p) for p in verts]
        self.n += [tuple(Vector(p).normalized()) for p in norms]
        self.uv += uvs if uvs else [None] * len(verts)
        self.zone += [z] * len(verts)
        self.part += [self._part] * len(verts)
        self.spare += spare if spare else [0.0] * len(verts)
        self.faces[kind] += [tuple(base + i for i in f) for f in faces]

    def box(self, c, s, zone, ch=None, cuts=((), (), ()), skip=(), detail=False, rounds=None):
        """Scatola con gli spigoli smussati, con gli stessi 24 vertici di una scatola a spigolo vivo.

        c centro, s misure, ch smusso, cuts tagli in più sui tre assi (coordinate del modello, servono alle ombre),
        skip facce che non si vedono mai ('-z' sotto), detail se da lontano sparisce."""
        if self.lod and detail:
            return
        ch = style.fixtures.bevel if ch is None else ch
        rounds = style.fixtures.rounds if rounds is None else rounds
        if self.lod:
            ch, cuts = 0.0, ((), (), ())
        h = [q / 2 for q in s]
        ch = min(ch, *(q * 0.98 for q in h))
        lines = []
        for a in range(3):
            inner = sorted(x - c[a] for x in cuts[a] if abs(x - c[a]) < h[a] - ch - 1e-4)
            # dove una faccia manca non c'è smusso: il fianco arriva fino in fondo, altrimenti la base resta sollevata
            lo = -h[a] if '-' + AXES[a] in skip else -(h[a] - ch)
            hi = h[a] if '+' + AXES[a] in skip else h[a] - ch
            lines.append([lo] + inner + [hi])
        verts, norms, faces, at = [], [], [], {}

        def put(key, p, n):
            at[key] = len(verts)
            verts.append(tuple(c[k] + p[k] for k in range(3)))
            norms.append(tuple(n))

        side = lambda a, sg: ('-' if sg < 0 else '+') + AXES[a]
        for a in range(3):
            u, w = (a + 1) % 3, (a + 2) % 3
            for sg in (-1, 1):
                nm = [0, 0, 0]
                nm[a] = sg
                for i, pu in enumerate(lines[u]):
                    for j, pw in enumerate(lines[w]):
                        p = [0, 0, 0]
                        p[a], p[u], p[w] = sg * h[a], pu, pw
                        put((a, sg, i, j), p, nm)
                if side(a, sg) in skip:
                    continue
                for i in range(len(lines[u]) - 1):
                    for j in range(len(lines[w]) - 1):
                        q = [at[a, sg, i, j], at[a, sg, i + 1, j], at[a, sg, i + 1, j + 1], at[a, sg, i, j + 1]]
                        faces.append(q if sg > 0 else q[::-1])
        if ch > 0:
            soft = rounds > 1
            r2, r3 = math.sqrt(0.5), math.sqrt(1 / 3)
            end = lambda a, sg: 0 if sg < 0 else len(lines[a]) - 1
            for a in range(3):                                      # i dodici spigoli: ognuno corre lungo a, fra le facce u e w
                u, w = (a + 1) % 3, (a + 2) % 3
                for su in (-1, 1):
                    for sw in (-1, 1):
                        if side(u, su) in skip or side(w, sw) in skip:
                            continue
                        iu, iw = end(u, su), end(w, sw)
                        if soft:
                            for k, pa in enumerate(lines[a]):
                                p, n = [0, 0, 0], [0, 0, 0]
                                p[a], p[u], p[w] = pa, su * (h[u] - ch + ch * r2), sw * (h[w] - ch + ch * r2)
                                n[u], n[w] = su, sw
                                put(('mid', a, su, sw, k), p, n)
                        for k in range(len(lines[a]) - 1):
                            A, B = at[u, su, iw, k], at[u, su, iw, k + 1]
                            C, D = at[w, sw, k + 1, iu], at[w, sw, k, iu]
                            if soft:
                                M, N = at['mid', a, su, sw, k], at['mid', a, su, sw, k + 1]
                                quads = [[A, B, N, M], [M, N, C, D]]
                            else:
                                quads = [[A, B, C, D]]
                            faces += [q if su * sw < 0 else q[::-1] for q in quads]
            for sx in (-1, 1):                                      # gli otto angoli
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        if any(side(a, t) in skip for a, t in enumerate((sx, sy, sz))):
                            continue
                        ix, iy, iz = end(0, sx), end(1, sy), end(2, sz)
                        X, Y, Z = at[0, sx, iy, iz], at[1, sy, iz, ix], at[2, sz, ix, iy]
                        if soft:
                            put(('tip', sx, sy, sz), [t * (h[a] - ch + ch * r3) for a, t in enumerate((sx, sy, sz))], (sx, sy, sz))
                            T = at['tip', sx, sy, sz]
                            XY, YZ, ZX = at['mid', 2, sx, sy, iz], at['mid', 0, sy, sz, ix], at['mid', 1, sz, sx, iy]
                            tris = [[X, XY, T, ZX], [Y, YZ, T, XY], [Z, ZX, T, YZ]]
                        else:
                            tris = [[X, Y, Z]]
                        faces += [t if sx * sy * sz > 0 else t[::-1] for t in tris]
        used = sorted({i for f in faces for i in f})                # via i vertici delle facce saltate
        new = {o: k for k, o in enumerate(used)}
        self.add([verts[i] for i in used], [norms[i] for i in used], [[new[i] for i in f] for f in faces], zone)

    def prism(self, outline, axis, lo, hi, zone, ch=None, skip=(), detail=False, smooth=50, holes=()):
        """Una sagoma tirata lungo un asse, con i due bordi smussati.

        outline: punti nel piano degli altri due assi, in ordine alfabetico ('z' vuole (x, y); 'y' (x, z); 'x' (y, z)).
        skip: 'lo' e 'hi', le due basi che non servono."""
        if self.lod and detail:
            return
        ch = style.fixtures.soft if ch is None else ch
        if self.lod:
            ch = 0.0
        a = AXES.index(axis)
        u, w = [k for k in range(3) if k != a]
        right = (a, u, w) in ((0, 1, 2), (2, 0, 1))                 # u × w guarda verso +a?
        ch = min(ch, (hi - lo) * 0.49)
        verts, norms, faces = [], [], []

        def put(p2, at_a, n2, na):
            p, n = [0, 0, 0], [0, 0, 0]
            p[u], p[w], p[a] = p2[0], p2[1], at_a
            n[u], n[w], n[a] = n2[0], n2[1], na
            verts.append(tuple(p))
            norms.append(tuple(n))
            return len(verts) - 1

        loops = []
        for k, pts in enumerate([list(outline)] + [list(q) for q in holes]):
            loops.append(pts if (_area(pts) > 0) == (k == 0) else pts[::-1])   # il contorno antiorario, i buchi al contrario
        caps = {'lo': [], 'hi': []}
        for pts in loops:
            m = len(pts)
            edge = []
            for i in range(m):
                dx, dy = pts[(i + 1) % m][0] - pts[i][0], pts[(i + 1) % m][1] - pts[i][1]
                L = math.hypot(dx, dy)
                edge.append((dy / L, -dx / L))
            bend = []                                               # la normale di ogni punto, una per lato se l'angolo è vivo
            for i in range(m):
                e0, e1 = edge[i - 1], edge[i]
                mid = Vector((e0[0] + e1[0], e0[1] + e1[1])).normalized()
                cos = max(0.3, mid.x * e1[0] + mid.y * e1[1])
                bend.append((mid, 1 / cos, e0[0] * e1[0] + e0[1] * e1[1] > math.cos(math.radians(smooth))))
            inset = [(p[0] - b[0].x * ch * b[1], p[1] - b[0].y * ch * b[1]) for p, b in zip(pts, bend)]
            z0, z1 = lo + (0 if 'lo' in skip else ch), hi - (0 if 'hi' in skip else ch)
            ring = {}
            for i in range(m):
                mid, _, soft = bend[i]
                sides = [('both', mid)] if soft else [('in', edge[i - 1]), ('out', edge[i])]
                for tag, n in sides:
                    ring[i, tag, 0] = put(pts[i], z0, n, 0)
                    ring[i, tag, 1] = put(pts[i], z1, n, 0)
            get = lambda i, tag, e: ring[(i, 'both', e)] if (i, 'both', e) in ring else ring[i, tag, e]
            flip = lambda q: q if right else q[::-1]
            for i in range(m):
                j = (i + 1) % m
                faces.append(flip([get(i, 'out', 0), get(j, 'in', 0), get(j, 'in', 1), get(i, 'out', 1)]))
            for name, at_a, na, e in (('lo', lo, -1, 0), ('hi', hi, 1, 1)):
                if name in skip:
                    continue
                cap = [put(p, at_a, (0, 0), na) for p in (inset if ch else pts)]
                caps[name].append(cap)
                if ch:
                    for i in range(m):
                        j = (i + 1) % m
                        q = [get(i, 'out', e), get(j, 'in', e), cap[j], cap[i]]
                        faces.append(flip(q if e else q[::-1]))
        for name, na in (('lo', -1), ('hi', 1)):
            if not caps[name]:
                continue
            flat = [i for cap in caps[name] for i in cap]
            tris = tessellate_polygon([[(verts[i][u], verts[i][w], 0) for i in cap] for cap in caps[name]])
            for t in tris:
                t = [flat[i] for i in t]
                p = [Vector((verts[i][u], verts[i][w])) for i in t]
                turn = (p[1] - p[0]).cross(p[2] - p[0])
                if abs(turn) < 1e-9:
                    continue
                faces.append(t if (turn > 0) == (right == (na > 0)) else t[::-1])
        self.add(verts, norms, faces, zone)

    def lathe(self, c, profile, zone, seg=12, axis='z', caps=(True, True), detail=False, smooth=40, turn=0.5):
        """Solido di rivoluzione: profile = [(raggio, quota), …] dal basso in alto."""
        if self.lod and detail:
            return
        if self.lod:
            seg = max(5, seg // 2)
        verts, norms, faces = [], [], []
        P = profile
        slope = []
        for i in range(len(P) - 1):
            dr, dz = P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]
            L = math.hypot(dr, dz)
            slope.append((dz / L, -dr / L))

        def ring(r, z, nr, nz):
            b = len(verts)
            for k in range(seg):
                a = 2 * math.pi * (k + turn) / seg
                verts.append((r * math.cos(a), r * math.sin(a), z))
                norms.append((nr * math.cos(a), nr * math.sin(a), nz))
            return b

        limit, prev = math.cos(math.radians(smooth)), None
        for i in range(len(P) - 1):
            n0 = slope[i]
            lo = prev if i > 0 and slope[i - 1][0] * n0[0] + slope[i - 1][1] * n0[1] > limit else ring(*P[i], *n0)
            n1 = n0
            if i < len(P) - 2 and slope[i + 1][0] * n0[0] + slope[i + 1][1] * n0[1] > limit:
                n1 = (n0[0] + slope[i + 1][0], n0[1] + slope[i + 1][1])
            hi = ring(*P[i + 1], *n1)
            for k in range(seg):
                k2 = (k + 1) % seg
                if P[i][0] < 1e-6:
                    faces.append([lo + k, hi + k2, hi + k])
                elif P[i + 1][0] < 1e-6:
                    faces.append([lo + k, lo + k2, hi + k])
                else:
                    faces.append([lo + k, lo + k2, hi + k2, hi + k])
            prev = hi
        for end, on, nz in ((0, caps[0], -1), (-1, caps[1], 1)):
            if on and P[end][0] > 1e-5:
                b = ring(*P[end], 0, nz)
                faces += [[b, b + k, b + k + 1] if nz > 0 else [b, b + k + 1, b + k] for k in range(1, seg - 1)]
        turned = {'x': lambda p: (p[2], p[0], p[1]), 'y': lambda p: (p[1], p[2], p[0]), 'z': lambda p: p}[axis]
        self.add([tuple(q + o for q, o in zip(turned(p), c)) for p in verts], [turned(n) for n in norms], faces, zone)

    def tube(self, points, r, zone, seg=8, detail=False, caps=True):
        """Un tubo lungo una spezzata: maniglie, corrimano, fili grossi. Niente sotto i 2,5 cm di diametro (AS-10)."""
        if self.lod and detail:
            return
        if self.lod:
            seg = max(4, seg // 2)
        P = [Vector(p) for p in points]
        dirs = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]
        side = dirs[0].orthogonal().normalized()
        verts, norms, faces = [], [], []
        for i, (p, d) in enumerate(zip(P, dirs)):
            side = (side - d * side.dot(d)).normalized()
            up = d.cross(side)
            wide = 1.0
            if 0 < i < len(P) - 1:
                wide = 1 / max(0.5, d.dot((P[i + 1] - p).normalized()))
            for k in range(seg):
                a = 2 * math.pi * k / seg
                n = side * math.cos(a) + up * math.sin(a)
                bend = (P[i + 1] - p).normalized() - (p - P[i - 1]).normalized() if 0 < i < len(P) - 1 else Vector()
                q = n * r
                if bend.length > 1e-4:
                    b = bend.normalized()
                    q = q + b * (q.dot(b) * (wide - 1))
                verts.append(tuple(p + q))
                norms.append(tuple(n))
        for i in range(len(P) - 1):
            for k in range(seg):
                k2 = (k + 1) % seg
                faces.append([i * seg + k, i * seg + k2, (i + 1) * seg + k2, (i + 1) * seg + k])
        if caps:
            for i, sg in ((0, -1), (len(P) - 1, 1)):
                b = len(verts)
                verts += verts[i * seg:(i + 1) * seg]
                norms += [tuple(dirs[i] * sg)] * seg
                faces += [[b, b + k, b + k + 1] if sg > 0 else [b, b + k + 1, b + k] for k in range(1, seg - 1)]
        self.add(verts, norms, faces, zone)

    def pane(self, c, w, h, zone, axis='y', detail=False):
        """Lastra di vetro: un solo rettangolo, che il gioco disegna dai due lati. Mai due lastre: sembrerebbe opaca."""
        if self.lod and detail:
            return
        x, y, z = c
        if axis == 'y':
            vs, n = [(x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2)], (0, -1, 0)
        elif axis == 'x':
            vs, n = [(x, y - w / 2, z - h / 2), (x, y + w / 2, z - h / 2), (x, y + w / 2, z + h / 2), (x, y - w / 2, z + h / 2)], (1, 0, 0)
        else:
            vs, n = [(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], (0, 0, 1)
        self.add(vs, [n] * 4, [[0, 1, 2, 3]], zone, kind=GLASS)

    def add_mesh(self, me, zone, move=lambda p: p, turn=lambda n: n, smooth=40, spare=None):
        """Aggiunge una maglia di Blender. Due facce vicine hanno un bordo morbido se si piegano di meno di `smooth` gradi."""
        me.calc_loop_triangles()
        limit = math.cos(math.radians(smooth))
        tris = [t for t in me.loop_triangles if t.area > 1e-9]
        around = {}
        for t in tris:
            for i in t.vertices:
                around.setdefault(i, []).append((t.normal.copy(), t.area))
        verts, norms, faces, at = [], [], [], {}
        for t in tris:
            face = []
            for i in t.vertices:
                n = sum((o * a for o, a in around[i] if o.dot(t.normal) > limit), Vector()).normalized()
                key = (i, round(n.x, 3), round(n.y, 3), round(n.z, 3))
                if key not in at:
                    at[key] = len(verts)
                    verts.append(tuple(move(me.vertices[i].co)))
                    norms.append(tuple(turn(n)))
                face.append(at[key])
            faces.append(face)
        self.add(verts, norms, faces, zone, spare=[spare(p) for p in verts] if spare else None)

    # ------------------------------------------------------------ etichette
    def label_face(self, c, w, h, zone, side='-y'):
        """Etichetta piana, dritta e mai a specchio. side: '-y' davanti, '+y' dietro, '-x' e '+x' sui fianchi, '+z' sopra."""
        x, y, z = c
        right, up, n = {'-y': ((1, 0, 0), (0, 0, 1), (0, -1, 0)), '+y': ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
                        '+x': ((0, 1, 0), (0, 0, 1), (1, 0, 0)), '-x': ((0, -1, 0), (0, 0, 1), (-1, 0, 0)),
                        '+z': ((1, 0, 0), (0, 1, 0), (0, 0, 1))}[side]
        corner = lambda a, b: tuple(o + r * a * w / 2 + t * b * h / 2 for o, r, t in zip((x, y, z), right, up))
        self.add([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], [n] * 4, [[0, 1, 2, 3]], zone,
                 uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])

    def label_band(self, c, r, z0, z1, zone, seg=12, repeat=2, r1=None):
        """Etichetta che fa il giro di una forma tonda e si ripete: si legge davanti e dietro (guida 103)."""
        if self.lod:
            seg = max(6, seg // 2)
        r1 = r if r1 is None else r1
        slope = (r - r1) / (z1 - z0)
        vs, ns, uv = [], [], []
        for k in range(seg + 1):
            a = 2 * math.pi * k / seg - math.pi / 2 - math.pi / repeat      # il centro dell'etichetta cade sul fronte
            x, y = math.cos(a), math.sin(a)
            for q, z, v in ((r, z0, 0.0), (r1, z1, 1.0)):
                vs.append((c[0] + q * x, c[1] + q * y, c[2] + z))
                ns.append((x, y, slope))
                uv.append((repeat * k / seg, v))
        self.add(vs, ns, [[2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1] for k in range(seg)], zone, uvs=uv)

    # ------------------------------------------------------------ ombre cotte
    def bake_shade(self, rays=48, reach=0.55, floor=True):
        """Ombre morbide nei vertici: raggi sempre uguali, quindi risultato sempre uguale (sezione 5)."""
        polys, verts = list(self.faces[OPAQUE]), list(self.v)
        if floor:
            b = len(verts)
            verts += [(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)]
            polys.append((b, b + 1, b + 2, b + 3))
        tree = BVHTree.FromPolygons(verts, polys, all_triangles=False, epsilon=0.0)
        dirs = hemisphere(rays)
        # si guarda da un punto un po' dentro ogni faccia, non dal vertice: un angolo infilato in un altro pezzo
        # risulterebbe chiuso e scurirebbe tutta la faccia
        around = [[] for _ in self.v]
        for f in self.faces[OPAQUE] + self.faces[GLASS]:
            c = sum((Vector(self.v[i]) for i in f), Vector()) / len(f)
            for i in f:
                around[i].append(c)
        self.shade = []
        for p, n, near in zip(self.v, self.n, around):
            N, P = Vector(n), Vector(p)
            T = N.orthogonal().normalized()
            B = N.cross(T)
            dark = 0.0
            for c in near:
                step = c - P
                o = P + step * min(0.2, 0.12 / max(step.length, 1e-6)) + N * 0.004
                for x, y, z in dirs:
                    hit = tree.ray_cast(o, T * x + B * y + N * z, reach)
                    if hit[0] is not None:
                        dark += (1 - hit[3] / reach) ** 0.7
            self.shade.append(max(0.0, 1 - dark / (rays * max(1, len(near)))))

    # ------------------------------------------------------------ verso Blender
    def triangles(self):
        return sum(len(f) - 2 for fs in self.faces.values() for f in fs)

    def to_blender(self, name):
        me = bpy.data.meshes.new(name)
        faces = self.faces[OPAQUE] + self.faces[GLASS]
        me.from_pydata(self.v, [], faces)
        me.polygons.foreach_set('use_smooth', [True] * len(faces))
        me.polygons.foreach_set('material_index', [0] * len(self.faces[OPAQUE]) + [1] * len(self.faces[GLASS]))
        me.normals_split_custom_set_from_vertices([Vector(n) for n in self.n])
        data = me.attributes.new('_DATA', 'FLOAT_COLOR', 'POINT')
        rows = np.array([[z, p, round(s, 4), q] for z, p, s, q in zip(self.zone, self.part, self.shade, self.spare)], 'f')
        data.data.foreach_set('color', rows.ravel())
        if any(q is not None for q in self.uv):
            layer = me.uv_layers.new(name='UVMap')
            at = np.empty(len(me.loops), 'i')
            me.loops.foreach_get('vertex_index', at)
            layer.data.foreach_set('uv', np.array([q or (0.0, 0.0) for q in self.uv], 'f')[at].ravel())
        for mat in ('opaque', 'glass'):
            me.materials.append(bpy.data.materials.get(mat) or bpy.data.materials.new(mat))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def hemisphere(rays):
    """Direzioni ben sparse sopra un piano, più fitte verso l'alto: sempre le stesse (punti di Hammersley)."""
    dirs = []
    for i in range(rays):
        u, b, k, f = (i + 0.5) / rays, i, 0.0, 0.5
        while b:
            k += f * (b & 1)
            b >>= 1
            f *= 0.5
        r, a = math.sqrt(u), 2 * math.pi * k
        dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1 - u))))
    return dirs


def prune_zones(*models):
    """Toglie le zone che nessun vertice usa. La forma da vicino e quella da lontano tengono lo stesso elenco."""
    used = set().union(*[set(m.zone) for m in models])
    keep = [i for i in range(len(models[0].zones)) if i in used]
    new = {o: k for k, o in enumerate(keep)}
    for m in models:
        m.zones = [m.zones[i] for i in keep]
        m.zone = [new[z] for z in m.zone]


# ---------------------------------------------------------------- ripiani (sezione 3.2)
def board_levels(clear, thick, first, last, ceiling):
    """A che altezza stanno le assi, dall'alto in basso: quante ce ne stanno con `clear` libero sopra ognuna.

    first e last: la più bassa e la più alta a cui arriva la mano; ceiling: dove finisce lo spazio sopra l'ultima.
    Stanno alla stessa distanza, e anche sopra la più alta resta lo stesso spazio."""
    last = min(last, ceiling - clear)
    count = max(1, int((last - first) / (clear + thick) + 1e-6) + 1)
    step = (ceiling - first + thick) / count
    if count > 1:
        step = min(step, (last - first) / (count - 1))
    return [round(first + step * i, 4) for i in range(count)][::-1]


def split_shelves(shelves, cells, levels):
    """Quali assi fanno ogni ripiano, su un lato: per ognuno, le colonne che copre e i suoi livelli (0 = in alto).

    Vale la prima strada che ci sta: una colonna per casella; uno sopra l'altro; uno accanto all'altro."""
    if shelves % cells == 0 and shelves // cells <= levels and shelves >= cells:
        columns, tall = cells, shelves // cells
    elif shelves <= levels:
        columns, tall = 1, shelves
    else:
        tall = max(n for n in range(1, levels + 1) if shelves % n == 0)
        columns = shelves // tall
    each = levels // tall
    return columns, [(k // tall, [(k % tall) * each + i for i in range(each)]) for k in range(shelves)]


def shelf_cell(shelf, shelves, cells):
    """Da quale casella si usa un ripiano (PA-124), contando da sinistra; tutte se i ripiani sono meno delle caselle."""
    if shelves < cells:
        return list(range(1, cells + 1))
    return [math.ceil((2 * shelf - 1) * cells / (2 * shelves))]


# ---------------------------------------------------------------- lettere e simboli solidi
def _outlines(curve, tol):
    """I contorni di una curva di Blender come spezzate, con i punti solo dove la linea piega: al massimo `tol` di errore."""
    loops = []
    for spline in curve.splines:
        pts, out = spline.bezier_points, []
        for a, b in zip(pts, list(pts[1:]) + list(pts[:1])):
            p = [q.to_2d() for q in (a.co, a.handle_right, b.handle_left, b.co)]
            bend = max((p[0] - 2 * p[1] + p[2]).length, (p[1] - 2 * p[2] + p[3]).length)
            n = max(1, math.ceil(math.sqrt(0.75 * bend / tol)))
            for k in range(n):
                t, u = k / n, 1 - k / n
                q = p[0] * u ** 3 + p[1] * (3 * u * u * t) + p[2] * (3 * u * t * t) + p[3] * t ** 3
                if not out or (q - out[-1]).length > tol * 0.5:
                    out.append(q)
        if (out[0] - out[-1]).length <= tol * 0.5:
            out.pop()
        loops.append([tuple(q) for q in out])
    return loops


def _solid(loops, depth, bevel, unit):
    """Dai contorni a un solido con il bordo smussato: in piedi, verso -Y, con il dietro aperto contro il pannello."""
    curve = bpy.data.curves.new('solid', 'CURVE')
    for pts in loops:
        spline = curve.splines.new('POLY')
        spline.points.add(len(pts) - 1)
        spline.points.foreach_set('co', [x for p in pts for x in (p[0], p[1], 0.0, 1.0)])
        spline.use_cyclic_u = True
    curve.dimensions, curve.fill_mode = '2D', 'BOTH'
    curve.extrude, curve.bevel_depth, curve.bevel_resolution, curve.offset = depth / 2 - bevel, bevel, 0, -bevel
    ob = bpy.data.objects.new('solid', curve)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=unit * 1e-4)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.calc_area() * f.normal.z * (1 if f.calc_center_median().z > 0 else -1) for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9], context='FACES')
    low = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co = (v.co.x / unit, -(v.co.z - low) / unit, v.co.y / unit)
    bm.to_mesh(me)
    bm.free()
    return me


def load_font(name='Archivo-SemiBold'):
    return bpy.data.fonts.load(os.path.join(ROOT, 'public/fonts', name + '.woff2'))


def solid_letter(font, letter, depth=0.16, bevel=0.014, tol=0.006):
    """Una lettera solida, alta 1 come una maiuscola: la ingrandisce chi la usa. Ridà la maglia e quanto è larga con il suo spazio."""
    def outlines(body, tol):
        text = bpy.data.curves.new('letter', 'FONT')
        text.body, text.font, text.size = body, font, 1.0
        ob = bpy.data.objects.new('letter', text)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.update()
        loops = _outlines(ob.to_curve(bpy.context.evaluated_depsgraph_get()), tol)
        bpy.data.objects.remove(ob)
        return loops
    wide = lambda loops: max(p[0] for q in loops for p in q) - min(p[0] for q in loops for p in q)
    flat = outlines('H', 0.01)
    cap = max(p[1] for q in flat for p in q)
    advance = (wide(outlines('H' + letter + 'H', 0.01)) - wide(outlines('HH', 0.01))) / cap
    return _solid(outlines(letter, tol * cap), depth * cap, bevel * cap, cap), advance


def solid_symbol(path, depth=0.16, bevel=0.014, tol=0.008):
    """Un simbolo di src/shared/symbols come solido, largo e alto 1, centrato. Il tracciato passa da un .svg (modelli.md, 2)."""
    svg = os.path.join(bpy.app.tempdir, 'symbol.svg')
    with open(svg, 'w', encoding='utf-8') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="{path}"/></svg>')
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=svg)
    ob = next(o for o in bpy.data.objects if o not in before)
    unit = 24 * 0.0254 / 90                             # Blender legge 90 punti per pollice
    loops = _outlines(ob.data, tol * unit)
    bpy.data.objects.remove(ob)
    me = _solid(loops, depth * unit, bevel * unit, unit)
    for v in me.vertices:                               # l'origine del foglio è in basso a sinistra: la porta al centro
        v.co = (v.co.x - 0.5, v.co.y, v.co.z - 0.5)
    return me


# ---------------------------------------------------------------- servizio
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def fingerprint(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()
