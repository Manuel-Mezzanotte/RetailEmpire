"""I mattoni delle persone: un pezzo di vestiario è una maglia sola, con le sue zone di colore e le ossa che segue.

Ogni vertice segue al massimo due ossa: la scheda grafica ne legge due (docs/tecnica/negozio-3d.md, 4.4).
"""
import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from kit import hemisphere
from people.soft import curve, ease
from style import people as S

# Le zone di people.glb. `skin` e `face` prendono il colore della pelle, `first`, `second` e `third` i colori della voce
# del guardaroba, nell'ordine in cui sono scritti; sul viso il gioco disegna l'espressione. Le ultime tre le usa solo la spesa.
ZONES = [
    {'name': 'skin', 'start': '#eec5a3', 'rough': 0.55, 'metal': 0.0, 'glow': 0.0},
    {'name': 'face', 'start': '#eec5a3', 'rough': 0.55, 'metal': 0.0, 'glow': 0.0},
    {'name': 'first', 'start': '#2f4a75', 'rough': 0.8, 'metal': 0.0, 'glow': 0.0},
    {'name': 'second', 'start': '#22385b', 'rough': 0.8, 'metal': 0.0, 'glow': 0.0},
    {'name': 'third', 'start': '#f4f5f2', 'rough': 0.75, 'metal': 0.0, 'glow': 0.0},
    {'name': 'fourth', 'start': '#2f6fb5', 'rough': 0.75, 'metal': 0.0, 'glow': 0.0},
    {'name': 'fifth', 'start': '#f7f3e8', 'rough': 0.75, 'metal': 0.0, 'glow': 0.0},
    {'name': 'sixth', 'start': '#c9803c', 'rough': 0.75, 'metal': 0.0, 'glow': 0.0},
]
INDEX = {z['name']: i for i, z in enumerate(ZONES)}


def blend(a, b, t):
    """Fra due ossa: 0 tutto il primo, 1 tutto il secondo."""
    t = float(t)
    return {a: 1.0} if t < 0.02 else {b: 1.0} if t > 0.98 else {a: 1 - t, b: t}


def hanging(q):
    """Le ossa della stoffa che pende dai fianchi: il bacino, e sempre di più la coscia dalla sua parte (`hang` dello stile). Proprio in mezzo
    segue il bacino, o dove conta di più tutte e due le cosce: fra due gambe che camminano la stoffa resta a metà."""
    turn = math.degrees(math.atan2(abs(q[0]), -q[1]))
    share = np.interp(q[2], [z for z, _ in S.hang], [np.interp(turn, S.hang_turns, row) for _, row in S.hang])
    if abs(q[0]) < 0.01:
        return blend('thigh_l', 'thigh_r', 0.5) if share > 0.5 else {'hips': 1.0}
    return blend('hips', 'thigh_l' if q[0] > 0 else 'thigh_r', share)


def around(at, way, side, a, b, n, square=2.0, first=0.0):
    """Un anello di n punti attorno ad `at`, di traverso a `way`: mezza misura `a` verso `side`, `b` sull'altro lato."""
    w = Vector(way).normalized()
    u = Vector(side)
    u = (u - w * u.dot(w)).normalized()
    v = w.cross(u)
    out = []
    for k in range(n):
        t = 2 * math.pi * k / n + first
        c, s = math.cos(t), math.sin(t)
        r = (abs(c) ** square + abs(s) ** square) ** (-1 / square)
        out.append(Vector(at) + u * (a * c * r) + v * (b * s * r))
    return np.array(out)


def path(points, n):
    """n punti lungo una curva morbida che passa per quelli dati, e la direzione in ognuno."""
    p = np.array(points, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    if len(p) == 2:
        at = np.linspace(0, 1, n)[:, None]
        q = p[0] * (1 - at) + p[1] * at
    else:                                               # Catmull-Rom, con le distanze vere fra i punti
        at, q = np.linspace(0, s[-1], n), np.empty((n, 3))
        m = np.empty_like(p)
        m[1:-1] = (p[2:] - p[:-2]) / (s[2:] - s[:-2])[:, None]
        m[0], m[-1] = 2 * (p[1] - p[0]) / (s[1] - s[0]) - m[1], 2 * (p[-1] - p[-2]) / (s[-1] - s[-2]) - m[-2]
        i = np.clip(np.searchsorted(s, at, side='right') - 1, 0, len(p) - 2)
        h = (s[i + 1] - s[i])[:, None]
        t = (at - s[i])[:, None] / h
        q = ((1 + 2 * t) * (1 - t) ** 2 * p[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * p[i + 1] + t * t * (t - 1) * h * m[i + 1])
    d = np.gradient(q, axis=0)
    return q, d / np.linalg.norm(d, axis=1)[:, None]


class Piece:
    """Un pezzo, da vicino (lod 0) o da lontano (lod 1)."""

    def __init__(self, name, lod=0):
        self.name, self.lod, self.hangs = name, lod, False           # hangs: la stoffa è un tubo solo attorno al corpo, e si allarga con lui (una gonna)
        self.aside = None                                            # per ciò che pende da una mano: di quanto lo scosta una persona molto robusta, punto per punto
        self.v, self.n, self.uv, self.zone, self.spare, self.weights, self.faces = [], [], [], [], [], [], []

    def shell(self, points, faces, zone, weights, uv=None, spare=None, skin=None, core=None, smooth=62):
        """Aggiunge una maglia. Due facce vicine hanno il bordo morbido se si piegano di meno di `smooth` gradi: uno per tutte, o uno per faccia.

        zone: una per tutte, o una per faccia. weights, uv, spare: funzioni del punto, o elenchi. uv vale dove si può disegnare:
        sul viso, e sul disco della busta.
        Il verso delle facce lo decide `skin`, una forma morbida, oppure `core`: un punto che sta dentro, o una funzione
        che dal centro di una faccia dà il punto dentro più vicino. Con un punto solo si gira tutta la maglia, o niente."""
        p = [Vector(q) for q in points]
        zones = [zone] * len(faces) if isinstance(zone, str) else list(zone)
        flat = []
        for f in faces:
            q = [p[i] for i in f]
            flat.append(sum(((q[i] - q[0]).cross(q[i + 1] - q[0]) for i in range(1, len(q) - 1)), Vector()))
        keep = [i for i, n in enumerate(flat) if n.length > 1e-9]
        limits = [math.cos(math.radians(a)) for a in ([smooth] * len(faces) if isinstance(smooth, (int, float)) else smooth)]
        faces, zones, flat, limits = [list(faces[i]) for i in keep], [zones[i] for i in keep], [flat[i] for i in keep], [limits[i] for i in keep]
        mid = [sum((p[i] for i in f), Vector()) / len(f) for f in faces]
        if skin is not None:
            out = [n.dot(Vector(s)) for n, s in zip(flat, skin.slope(np.array(mid)))]
        elif callable(core):
            out = [n.dot(m - Vector(core(m))) for n, m in zip(flat, mid)]
        else:
            c = Vector(core) if core is not None else sum(p, Vector()) / len(p)
            total = sum(n.dot(m - c) for n, m in zip(flat, mid))
            out = [total] * len(faces)
        for i, o in enumerate(out):
            if o < 0:
                faces[i], flat[i] = faces[i][::-1], -flat[i]
        unit = [n.normalized() for n in flat]
        touch = [[] for _ in p]
        for i, f in enumerate(faces):
            for k, v in enumerate(f):
                a, b = p[f[k - 1]] - p[v], p[f[(k + 1) % len(f)]] - p[v]
                touch[v].append((i, a.angle(b, 0.0)))
        value = lambda source, i, empty: empty if source is None else source(points[i]) if callable(source) else source[i]
        at = {}
        for i, f in enumerate(faces):
            face = []
            for v in f:
                n = sum((unit[j] * a for j, a in touch[v] if unit[j].dot(unit[i]) > max(limits[i], limits[j])), Vector()).normalized()
                key = (v, zones[i], round(n.x, 3), round(n.y, 3), round(n.z, 3))
                if key not in at:
                    at[key] = len(self.v)
                    self.v.append(tuple(p[v]))
                    self.n.append(tuple(n))
                    self.zone.append(INDEX[zones[i]])
                    self.uv.append(tuple(value(uv, v, (0.0, 0.0))) if zones[i] in ('face', 'second') else (0.0, 0.0))
                    self.spare.append(float(value(spare, v, 0.0)))
                    self.weights.append(value(weights, v, None))
                face.append(at[key])
            self.faces.append(face)

    def loft(self, rings, zone, weights, ends=(None, None), core=None, **more):
        """Una pelle tesa fra anelli con lo stesso numero di punti. ends: 'flat' chiude piatto, 'round' con una punta, None lascia aperto.

        zone può essere un elenco: una zona per ogni tratto fra due anelli."""
        m, points, faces, zones = len(rings[0]), [q for r in rings for q in r], [], []
        for j in range(len(rings) - 1):
            for k in range(m):
                faces.append((j * m + k, j * m + (k + 1) % m, (j + 1) * m + (k + 1) % m, (j + 1) * m + k))
                zones.append(zone if isinstance(zone, str) else zone[j])
        for end, j in zip(ends, (0, len(rings) - 1)):
            if not end:
                continue
            ring = [j * m + k for k in range(m)]
            tip = np.mean(rings[j], 0)
            if end == 'round':
                other = np.mean(rings[1 if j == 0 else j - 1], 0)
                tip = tip + (tip - other) / max(np.linalg.norm(tip - other), 1e-9) * np.linalg.norm(rings[j] - tip, axis=1).mean() * 0.45
            points.append(tip)
            for k in range(m):
                tri = (ring[k], ring[(k + 1) % m], len(points) - 1)
                faces.append(tri[::-1] if j == 0 else tri)
                zones.append(zone if isinstance(zone, str) else zone[0 if j == 0 else -1])
        self.shell(np.array(points), faces, zones, weights, core=core, **more)

    def plug(self, ring, zone, weights, up=(0, 0, 1)):
        """Chiude il fondo di un orlo, di una manica, di un cappello. Nell'ombra il gioco disegna solo le facce girate dall'altra parte rispetto al
        sole: dove un capo è aperto in basso la luce entra da davanti, esce da lì e lascia a terra un buco chiaro. `up`: da che parte sta il capo."""
        ring = np.array(ring, float)
        self.shell(ring, [tuple(range(len(ring)))], zone, weights, core=ring.mean(0) + np.array(up, float) * 0.1)

    def triangles(self):
        return sum(len(f) - 2 for f in self.faces)


def bake(piece, others, pose, rays=48, reach=0.28):
    """Ombre morbide, con la persona vestita e in una posa aperta: così sotto le braccia non resta una macchia scura."""
    def posed(q):
        out = []
        for p, w in zip(q.v, q.weights):
            out.append(sum(((pose[b] @ Vector(p)) * x for b, x in w.items()), Vector()))
        return out
    mine = posed(piece)
    verts, polys = list(mine), [tuple(f) for f in piece.faces]
    for q in others:
        base = len(verts)
        verts += posed(q)
        polys += [tuple(base + i for i in f) for f in q.faces]
    tree = BVHTree.FromPolygons(verts, polys, all_triangles=False, epsilon=0.0)
    dirs, shade = hemisphere(rays), []
    for p, n, w, tint in zip(mine, piece.n, piece.weights, piece.zone):
        N = sum(((pose[b].to_3x3() @ Vector(n)) * x for b, x in w.items()), Vector()).normalized()
        T = N.orthogonal().normalized()
        B, o, dark = N.cross(T), p + N * 0.007, 0.0
        for x, y, z in dirs:
            hit = tree.ray_cast(o, T * x + B * y + N * z, reach)
            if hit[0] is not None:
                dark += (1 - hit[3] / reach) ** 0.7
        least = 0.62 if ZONES[tint]['name'] in ('skin', 'face') else 0.40      # mai quasi nero: collo e pieghe restano colorati
        shade.append(max(least, 1 - dark / rays))
    piece.shade = shade
