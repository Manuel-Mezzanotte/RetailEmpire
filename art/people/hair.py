"""I capelli (docs/tecnica/modelli.md, 8.2): una calotta che segue la testa, e le ciocche che le danno la forma. È ciò che si riconosce di
più da lontano (AS-81)."""
import math

import numpy as np
from mathutils import Matrix, Vector

from people.body import egg, head_skin
from people.piece import Piece, around, blend, path
from people.soft import Soft, curve, ease
from style import people as S


class Scalp:
    """Punti sulla testa, detti in gradi: `side` 0 davanti e positivo verso la sinistra della persona, `polar` quanto si scende dal vertice."""

    def __init__(self):
        self.skin, self.centre = head_skin(), np.array(S.head_centre, float)

    def way(self, side, polar):
        a, t = math.radians(side), math.radians(polar)
        return np.array((math.sin(t) * math.sin(a), -math.sin(t) * math.cos(a), math.cos(t)))

    def __call__(self, side, polar, lift):
        d = self.way(side, polar)
        return self.skin.exit(self.centre, d)[0] + d * lift


# Dove arriva il bordo dei cappelli, per ogni lato, in gradi dal vertice: extras.py ce li disegna intorno.
RIM = [(0, 47), (32, 51), (52, 63), (75, 70), (110, 80), (180, 90)]


def flatten(q):
    """Quanto si schiaccia un punto dei capelli sotto un cappello: del tutto dove il cappello li copre, niente dal suo bordo in giù. Lì i capelli
    si vedono, e se si stringessero spunterebbe la pelle."""
    d = np.array(q, float) - S.head_centre
    side, polar = abs(math.degrees(math.atan2(d[0], -d[1]))), math.degrees(math.acos(d[2] / np.linalg.norm(d)))
    rim = curve([a for a, _ in RIM], [b for _, b in RIM], np.array([side]))[0]
    return float(ease(rim + 1, rim - 8, polar))


def cover(points, faces, scalp, gap):
    """Alza i punti dei capelli finché nessuna faccia si avvicina alla pelle più di `gap`. Fra un punto e l'altro una faccia è piatta e la testa
    è tonda: con facce grandi, come da lontano, la pelle bucherebbe i capelli (M24)."""
    points, out = np.array(points, float), lambda q: q / np.linalg.norm(q)
    for _ in range(12):
        need = np.zeros(len(points))
        for f in faces:
            q = points[list(f)] - scalp.centre
            for i in range(len(f)):
                for j in range(i + 1, len(f)):                  # lati e tutte e due le diagonali: non si sa come verrà divisa
                    for t in (0.25, 0.5, 0.75):
                        m = q[i] * (1 - t) + q[j] * t
                        skin = np.linalg.norm(scalp.skin.exit(scalp.centre, out(m))[0] - scalp.centre)
                        need[list(f)] = np.maximum(need[list(f)], skin + gap - np.linalg.norm(m))
        if need.max() < 2e-4:
            break
        for i in np.nonzero(need > 0)[0]:
            points[i] += out(points[i] - scalp.centre) * need[i]
    return points


def cap(p, scalp, line, lifts, seg, levels):
    """La calotta: dal vertice al bordo, che si chiude sulla pelle. line: dove finisce, per ogni lato; lifts: quanto è spessa."""
    around_ = [(360 * k / seg + 180) % 360 - 180 for k in range(seg)]
    ends = curve([a for a, _ in line], [b for _, b in line], np.abs(around_))
    points, faces = [scalp(0, 0, lifts(0, 0))], []
    for u in levels:
        points += [scalp(a, e * u, lifts(a, u)) for a, e in zip(around_, ends)]
    rings = len(levels)
    for k in range(seg):
        faces.append((0, 1 + k, 1 + (k + 1) % seg))
        for j in range(rings):
            a, b = 1 + j * seg, 1 + (j + 1) * seg
            faces.append((a + k, b + k, b + (k + 1) % seg, a + (k + 1) % seg))
    above = [f for f in faces if max(f) <= rings * seg]                 # l'ultimo giro si chiude apposta sulla pelle
    points = np.concatenate([cover(points, above, scalp, S.hair_gap), [scalp(a, e - 2, -0.005) for a, e in zip(around_, ends)]])
    p.shell(points, faces, 'first', lambda q: {'head': 1.0}, spare=flatten, core=scalp.centre, smooth=80)


def lock(p, scalp, line, wide, thick, n=7, seg=6):
    """Una ciocca: segue la testa, larga e piatta, e finisce a punta."""
    at, dirs = path([scalp(*q) for q in line], n)
    u, k = np.linspace(0, 1, n), np.linspace(0, 1, len(wide))
    a, b = curve(k, wide, u), curve(k, thick, u)
    rings = [around(c, d, Vector(d).cross(Vector(c - scalp.centre)), x, y, seg, 1.7) for c, d, x, y in zip(at, dirs, a, b)]
    p.loft(rings, 'first', lambda q: {'head': 1.0}, ends=('round', 'round'), spare=flatten, smooth=70)


def quiff(lod):
    """Capelli corti ai lati, con il ciuffo pettinato di lato."""
    p, scalp = Piece('hair_quiff', lod), Scalp()
    top, sides, edge = S.hair

    def lifts(side, u):
        front = math.exp(-((side - 10) / 60) ** 2)
        crown = top * (1 + 0.25 * front) if lod else top
        return curve([0, 0.5, 0.8, 0.95, 1.0], [top, crown, sides + 0.4 * (crown - sides), sides, edge], np.array([u]))[0]
    cap(p, scalp, S.hairline, lifts, 12 if lod else 18, (0.36, 0.7, 0.94, 1.0) if lod else (0.3, 0.55, 0.78, 0.93, 1.0))
    for line, wide, thick in S.locks:
        lock(p, scalp, line, wide, thick, *((4, 4) if lod else (7, 6)))
    for line, wide, thick in () if lod else S.locks_back:
        lock(p, scalp, line, wide, thick, 5, 5)
    return p


# ---------------------------------------------------------------- tagli che scendono
def both(sides):
    """Le colonne da una parte e dall'altra: da quelle davanti (0) a quella dietro (180), in giro alla testa."""
    return [-a for a in reversed(sides) if 0 < a < 180] + list(sides)


def mane(p, scalp, columns, levels, edge, lifts, fall, weights=lambda q: {'head': 1.0}):
    """Una calotta che ai lati e dietro, invece di chiudersi sulla pelle, continua a scendere: caschetti e capelli lunghi.

    edge(lato): fin dove segue la testa, in gradi dal vertice. fall(lato): i punti dopo, dall'alto in basso, come (quota, quanto sta in fuori
    rispetto alla calotta, spessore); None sulla fronte, dove si chiude sulla pelle. Rende la linea di fuori di una colonna qualsiasi, dal vertice
    all'orlo: ci si appoggiano le ciocche."""
    n, axis = len(columns), np.array((0, S.head_centre[1], 0), float)
    out, skin, inner = {}, {}, {}
    points, at = [scalp(0, 0, lifts(0, 0))], {}
    for j, u in enumerate(levels):
        for k, a in enumerate(columns):
            at[j, k] = len(points)
            points.append(scalp(a, edge(a) * u, lifts(a, u)))
    faces = [(0, at[0, k], at[0, (k + 1) % n]) for k in range(n)]
    faces += [(at[j, k], at[j + 1, k], at[j + 1, (k + 1) % n], at[j, (k + 1) % n]) for j in range(len(levels) - 1) for k in range(n)]
    points = list(cover(points, faces, scalp, S.hair_gap))
    last, depth = len(levels) - 1, 0
    for k, a in enumerate(columns):
        down, way = fall(a), np.array((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
        skin[k] = scalp(a, edge(a) - 2, -0.005) if down is None else scalp(a, edge(a) + 4, -0.004)
        out[k] = [points[at[last, k]]]
        if down is None:
            continue
        depth = len(down)
        radius = float(np.dot(out[k][0] - axis, way))
        out[k] += [axis + way * (radius * wide) + (0, 0, z) for z, wide, _ in down]
        inner[k] = [skin[k]] + [axis + way * (radius * wide - thick) + (0, 0, z + 0.010 * (i == depth - 1)) for i, (z, wide, thick) in enumerate(down)]
    for k in inner:
        for i in range(1, depth + 1):
            at[last + i, k] = len(points)
            points.append(out[k][i])
    pairs = [(k, (k + 1) % n) for k in range(n)]
    long_, edges = [q for q in pairs if q[0] in inner and q[1] in inner], [k for k in inner if ((k + 1) % n in inner) != ((k - 1) % n in inner)]
    faces += [(at[last + i, a], at[last + i + 1, a], at[last + i + 1, b], at[last + i, b]) for a, b in long_ for i in range(depth)]
    for a, b in pairs:                                                  # sulla fronte si chiude, fino al primo lato che scende
        if (a, b) not in long_:
            base = len(points)
            points += [skin[a], skin[b]]
            faces.append((at[last, a], base, base + 1, at[last, b]))
    how = dict(spare=flatten, smooth=80)
    p.shell(np.array(points), faces, 'first', weights, core=scalp.centre, **how)
    # dentro, sotto, e i due bordi accanto al viso
    p.shell([q for a, b in long_ for i in range(depth) for q in (inner[a][i], inner[a][i + 1], inner[b][i + 1], inner[b][i])],
            [tuple(range(4 * i, 4 * i + 4)) for i in range(len(long_) * depth)], 'first', weights, core=lambda m: (2 * m.x, 2 * m.y, m.z), **how)
    p.shell([q for a, b in long_ for q in (out[a][-1], inner[a][-1], inner[b][-1], out[b][-1])], [tuple(range(4 * i, 4 * i + 4)) for i in range(len(long_))],
            'first', weights, core=lambda m: (m.x, m.y, m.z + 1), **how)
    p.shell([q for k in edges for i in range(depth) for q in (out[k][i], out[k][i + 1], inner[k][i + 1], inner[k][i])],
            [tuple(range(4 * i, 4 * i + 4)) for i in range(len(edges) * depth)], 'first', weights, core=lambda m: (m.x, m.y + 1, m.z), **how)

    def line(side):
        side = -((180 - side) % 360 - 180)                              # sempre fra -180 e 180
        k = next(k for k, a in enumerate(columns) if a >= side)
        before = columns[k - 1] - (360 if k == 0 else 0)                # dietro il giro si chiude
        t = (side - before) / (columns[k] - before)
        return np.array([points[at[j, (k - 1) % n]] * (1 - t) + points[at[j, k]] * t for j in range(last + depth + 1)])
    return line


def tress(p, scalp, line, side, spots, wide, thick, n, weights=lambda q: {'head': 1.0}):
    """Una ciocca appoggiata su una chioma che scende. spots: a che punto della sua linea (0 il vertice, 1 l'orlo), di quanti gradi si sposta di
    lato e quanto sta fuori."""
    where = []
    for along, off, out in spots:
        q = line(side + off)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        at = np.array([np.interp(min(along, 1) * s[-1], s, q[:, k]) for k in range(3)])
        way = at - (scalp.centre if at[2] > scalp.centre[2] else np.array((0, scalp.centre[1], at[2])))
        where.append(at + way / np.linalg.norm(way) * out - np.array((0, 0, max(0, along - 1) * s[-1])))
    at, dirs = path(where, n)
    u, k = np.linspace(0, 1, n), np.linspace(0, 1, len(wide))
    rings = [around(c, d, Vector(d).cross(Vector(c - scalp.centre * (1, 1, 0) - np.array((0, 0, min(c[2], scalp.centre[2]))))), a, b, 5, 1.8)
             for c, d, a, b in zip(at, dirs, curve(k, wide, u), curve(k, thick, u))]
    p.loft(rings, 'first', weights, ends=('round', 'round'), spare=flatten, smooth=70)


def bob(lod):
    """Un caschetto liscio fino al mento, con la frangia."""
    p, scalp = Piece('hair_bob', lod), Scalp()
    columns = both([0, 32, 50, 62, 98, 138, 180] if lod else [0, 17, 34, 50, 61, 77, 95, 115, 137, 159, 180])
    fringe = lambda a: abs(a) <= 51
    lock_ = (lambda a: 0) if lod else (lambda a: (-1) ** columns.index(a))   # una colonna sì e una no: il liscio diventa ciocche
    down = lambda a: curve([61, 100, 180], [1.158, 1.150, 1.128], np.array([abs(a)]))[0] - 0.006 * lock_(a)

    def fall(a):
        if fringe(a):
            return None
        z0, z1 = 1.415, down(a)
        rows = ((0.55, 1.02, 0.036), (1.0, 0.945, 0.030)) if lod else ((0.32, 1.018, 0.036), (0.68, 1.022, 0.036), (1.0, 0.930, 0.028))
        return [(z0 + (z1 - z0) * t, wide, thick) for t, wide, thick in rows]

    def lifts(a, u):
        smooth = 0.035 if not fringe(a) else curve([0, 0.6, 1.0], [0.035, 0.040, 0.024], np.array([u]))[0]
        return smooth + 0.006 * lock_(a) * float(ease(0.1, 0.8, u))
    line = mane(p, scalp, columns, (0.42, 0.78, 1.0) if lod else (0.28, 0.54, 0.79, 1.0), lambda a: 67 - 4 * (abs(a) / 50) ** 2 if fringe(a) else 84, lifts, fall)
    for side, lean in () if lod else ((-138, -10), (-96, 8), (100, -8), (142, 10), (179, -9)):
        tress(p, scalp, line, side, [(0.20, -lean, -0.004), (0.45, -lean * 0.4, 0.007), (0.75, lean * 0.4, 0.007), (1.03, lean, -0.012)],
              (0.020, 0.052, 0.058, 0.022), (0.010, 0.018, 0.020, 0.010), 6)
    return p


def loose(lod):
    """Lunghi e sciolti, con la riga in mezzo: dietro scendono fino a metà schiena, davanti una ciocca per parte sulle spalle."""
    p, scalp = Piece('hair_long', lod), Scalp()
    columns = both([0, 30, 52, 66, 100, 140, 180] if lod else [0, 14, 30, 46, 60, 72, 90, 110, 134, 157, 180])
    front = lambda a: abs(a) <= 61
    line = lambda a: curve([0, 14, 30, 46, 60], [44, 47, 55, 66, 79], np.array([abs(a)]))[0]
    lock_ = (lambda a: 0) if lod else (lambda a: (-1) ** columns.index(a))

    def fall(a):
        if front(a):
            return None
        side, z0 = abs(a), 1.415
        z1 = curve([66, 90, 115, 180], [1.10, 1.02, 0.90, 0.85], np.array([side]))[0] - 0.010 * lock_(a)
        close = curve([66, 100, 140, 180], [0.80, 0.74, 0.84, 0.92], np.array([side]))[0]       # in basso si stringono dietro le spalle
        rows = (0.5, 1.0) if lod else (0.25, 0.5, 0.75, 1.0)
        ear = lambda z: 0.035 * math.exp(-((side - 88) / 26) ** 2 - ((z - 1.32) / 0.06) ** 2)              # sopra l'orecchio si gonfiano: se no lo si vede spuntare
        return [(z0 + (z1 - z0) * t, 1 + (close - 1) * float(ease(0.15, 0.95, t)) + ear(z0 + (z1 - z0) * t), 0.040 - 0.012 * t) for t in rows]

    def lifts(a, u):
        smooth = 0.033 if not front(a) else curve([0, 0.5, 1.0], [0.027, 0.040, 0.026], np.array([u]))[0]
        parting = 0.016 * math.exp(-(a / 9) ** 2) * (1 - float(ease(0.75, 1.0, u)))              # la riga: un solco dal vertice alla fronte
        return smooth - parting + 0.008 * lock_(a) * float(ease(0.2, 1.0, u)) * (abs(a) > 20)
    follow = lambda q: {'head': 1.0} if q[2] > 1.09 else blend('head', 'chest', 0.8 * ease(1.09, 0.93, q[2]))
    back = mane(p, scalp, columns, (0.42, 0.78, 1.0) if lod else (0.28, 0.54, 0.79, 1.0), lambda a: line(a) if front(a) else 84, lifts, fall, follow)
    for side, lean in () if lod else ((-146, 9), (146, -9), (179, 8)):
        tress(p, scalp, back, side, [(0.16, -lean, -0.004), (0.40, -lean * 0.5, 0.008), (0.72, lean * 0.5, 0.008), (1.02, lean, -0.012)],
              (0.020, 0.054, 0.060, 0.024), (0.010, 0.018, 0.020, 0.010), 5, follow)
    for x in (-1, 1):
        path_ = [scalp(q[0] * x, *q[1:]) for q in ((5, 40, 0.016), (32, 50, 0.030), (56, 70, 0.026))] + [np.array((x * a, b, c)) for a, b, c in ((0.236, -0.075, 1.27), (0.222, -0.110, 1.13), (0.176, -0.160, 0.99))]
        at, dirs = path(path_, 5 if lod else 6)
        u, k = np.linspace(0, 1, len(at)), np.linspace(0, 1, 5)
        rings = [around(c, d, Vector(d).cross(Vector((c[0], c[1], 0.3 * (c[2] - 1.39)))), a, b, 4 if lod else 5, 1.8)
                 for c, d, a, b in zip(at, dirs, curve(k, (0.022, 0.052, 0.050, 0.046, 0.014), u), curve(k, (0.012, 0.026, 0.026, 0.024, 0.010), u))]
        p.loft(rings, 'first', follow, ends=('round', 'round'), spare=flatten, smooth=70)
    return p


# ---------------------------------------------------------------- tagli raccolti
def over(scalp, spots, n):
    """Una linea sulla testa da un punto all'altro per la via più corta: così può passare dal vertice. Ogni punto: lato, discesa, distanza."""
    line = []
    for (a0, t0, l0), (a1, t1, l1) in zip(spots, spots[1:]):
        d0, d1 = scalp.way(a0, t0), scalp.way(a1, t1)
        angle = math.acos(max(-1.0, min(1.0, float(d0 @ d1))))
        for k in range(n):
            u = k / n
            d = (d0 * math.sin((1 - u) * angle) + d1 * math.sin(u * angle)) / math.sin(angle)
            line.append(scalp.skin.exit(scalp.centre, d)[0] + d * (l0 + (l1 - l0) * u))
    return line + [scalp(*spots[-1])]


def strand(p, line, centre, wide, thick, n, seg):
    """Una ciocca lungo una linea qualsiasi."""
    at, dirs = path(line, n)
    u, k = np.linspace(0, 1, n), np.linspace(0, 1, len(wide))
    rings = [around(c, d, Vector(d).cross(Vector(c - centre)), x, y, seg, 1.7) for c, d, x, y in zip(at, dirs, curve(k, wide, u), curve(k, thick, u))]
    p.loft(rings, 'first', lambda q: {'head': 1.0}, ends=('round', 'round'), spare=flatten, smooth=70)


TIED = [(0, 45), (30, 49), (55, 61), (76, 88), (88, 97), (100, 94), (118, 104), (150, 117), (180, 119)]


def tied(p, scalp, lod, top=0.024, sides=0.020):
    """La calotta dei capelli tirati indietro."""
    lifts = lambda a, u: curve([0, 0.6, 0.93, 1.0], [top, top, sides, 0.010], np.array([u]))[0]
    cap(p, scalp, TIED, lifts, 10 if lod else 18, (0.36, 0.7, 0.94, 1.0) if lod else (0.3, 0.55, 0.78, 0.93, 1.0))


def ponytail(lod):
    """Coda alta, con due ciocche lasciate ai lati del viso."""
    p, scalp = Piece('hair_ponytail', lod), Scalp()
    tied(p, scalp, lod)
    root = scalp(180, 40, 0.020)
    line = [root, root + (0, 0.070, 0.050), root + (0, 0.145, 0.020), root + (0, 0.185, -0.085), root + (0, 0.175, -0.220), root + (0, 0.130, -0.350)]
    at, dirs = path(line, 5 if lod else 9)
    u = np.linspace(0, 1, len(at))
    wide, deep = curve([0, 0.18, 0.45, 0.75, 1], [0.034, 0.058, 0.080, 0.070, 0.020], u), curve([0, 0.18, 0.45, 0.75, 1], [0.034, 0.052, 0.062, 0.052, 0.016], u)
    p.loft([around(c, d, (1, 0, 0), a, b, 6 if lod else 9, 2.0) for c, d, a, b in zip(at, dirs, wide, deep)], 'first', lambda q: {'head': 1.0}, ends=(None, 'round'), spare=flatten, smooth=80)
    way = (line[1] - line[0]) / np.linalg.norm(line[1] - line[0])
    ring = [(0.004, 0.040), (0.004, 0.050), (0.030, 0.050), (0.030, 0.040)]
    p.loft([around(root + way * t, way, (1, 0, 0), r, r, 6 if lod else 10) for t, r in ring[1:3]] if lod else [around(root + way * t, way, (1, 0, 0), r, r, 10) for t, r in ring],
           'second', lambda q: {'head': 1.0}, spare=flatten, core=root + way * 0.017, smooth=50)
    for x in (-1, 1):
        lock(p, scalp, [(-8 * x, 44, 0.012 + 0.003 * x), (16 * x, 46, 0.026), (42 * x, 56, 0.026), (60 * x, 74, 0.018), (68 * x, 98, 0.008)], (0.022, 0.046, 0.048, 0.034, 0.012), (0.012, 0.022, 0.022, 0.018, 0.008), *((4, 4) if lod else (7, 5)))
    return p


def bun(lod):
    """Raccolti in uno chignon, in alto dietro."""
    p, scalp = Piece('hair_bun', lod), Scalp()
    tied(p, scalp, lod, 0.026, 0.022)
    way = scalp.way(180, 30)
    root = scalp(180, 30, 0.020)
    seg, rows = (7, 4) if lod else (11, 6)
    points, faces = egg((0, 0, 0), (0.086, 0.086, 0.074), seg, rows)
    turn = Vector((0, 0, 1)).rotation_difference(Vector(way)).to_matrix()
    p.shell(np.array([turn @ Vector(q) for q in points]) + root + way * 0.052, faces, 'first', lambda q: {'head': 1.0}, spare=flatten, smooth=100)
    p.loft([around(root + way * t, way, (1, 0, 0), r, r, 6 if lod else 10) for t, r in ((-0.012, 0.062), (0.016, 0.062))], 'second', lambda q: {'head': 1.0}, spare=flatten,
           core=root, smooth=50)
    for x in () if lod else (-1, 1):
        lock(p, scalp, [(-14 * x, 44, 0.010), (14 * x, 45, 0.024), (42 * x, 55, 0.022), (66 * x, 76, 0.008)], (0.020, 0.044, 0.044, 0.014), (0.010, 0.018, 0.018, 0.008), 6, 5)
    return p


# ---------------------------------------------------------------- corti, ricci, radi
def crop(lod):
    """Cortissimi, a spazzola: seguono la testa, con la cima mossa e appena più alta davanti."""
    p, scalp = Piece('hair_crop', lod), Scalp()
    line = [(0, 50), (34, 51), (52, 62), (60, 84), (74, 90), (88, 91), (102, 88), (120, 101), (150, 112), (180, 114)]
    front, seg, levels = lambda a: math.exp(-(a / 50) ** 2), 12 if lod else 22, (0.36, 0.7, 0.94, 1.0) if lod else (0.22, 0.42, 0.62, 0.82, 0.95, 1.0)

    def lifts(a, u):
        tuft = 0 if lod or u > 0.9 else 0.006 * math.sin(3 * math.radians(a) + 9 * u) * math.cos(5 * math.radians(a) - 5 * u) * float(ease(0, 0.2, u))
        return curve([0, 0.55, 0.85, 1.0], [0.022, 0.022 + 0.014 * front(a), 0.013 + 0.010 * front(a), 0.007], np.array([u]))[0] + tuft
    cap(p, scalp, line, lifts, seg, levels)
    return p


def curls(lod):
    """Una nuvola di ricci: tante palline sopra una calotta. Le facce che restano dentro le altre non si fanno."""
    p, scalp = Piece('hair_curls', lod), Scalp()
    line = [(0, 50), (30, 54), (52, 66), (66, 92), (84, 104), (100, 104), (130, 112), (180, 116)]
    ends = lambda a: curve([q[0] for q in line], [q[1] for q in line], np.array([abs(a)]))[0]
    cap(p, scalp, line, lambda a, u: 0.030 if u < 1 else 0.012, 8 if lod else 12, (0.5, 1.0))
    many, seg, rows, size, deep = (9, 5, 3, 0.115, 0.020) if lod else (20, 6, 4, 0.099, 0.012)
    balls = []
    for k in range(many):
        a = (k * 137.508 + 180) % 360 - 180                             # sparsi in modo uguale, fino al bordo
        t = min(math.degrees(math.acos(1 - 1.62 * (k + 0.35) / many)), ends(a) - (4 if lod else 6))
        balls.append((scalp(a, t, deep), size * (1 + 0.10 * math.sin(k * 2.4))))
    for k, (at, r) in enumerate(balls):
        points, faces = egg((0, 0, 0), (r, r, r), seg, rows)
        points = points @ np.array(Matrix.Rotation(k * 1.1, 3, (0.3, 0.2, 1))) + at       # ognuna girata a modo suo: due facce uguali non finiscono mai sullo stesso piano
        hidden = np.zeros(len(points), bool)
        for j, (c, q) in enumerate(balls):
            if j != k:
                hidden |= np.linalg.norm(points - c, axis=1) < q * 0.93
        hidden |= np.linalg.norm(points - scalp.centre, axis=1) < 0.235
        faces = [f for f in faces if not all(hidden[i] for i in f)]
        used = sorted({i for f in faces for i in f})
        p.shell(points[used], [tuple(used.index(i) for i in f) for f in faces], 'first', lambda q: {'head': 1.0}, spare=flatten, core=at, smooth=100)
    return p


def crown(lod):
    """Radi: una corona di capelli bassa, intorno alla nuca e sopra le orecchie. In cima c'è la testa del corpo."""
    p, scalp = Piece('hair_crown', lod), Scalp()
    cols = sorted(a % 360 for a in both([64, 78, 98, 122, 150, 180] if lod else [64, 70, 79, 91, 104, 120, 138, 158, 180]))     # da un lato all'altro, da dietro
    side = lambda a: 180 - abs(a - 180)
    top = lambda a: curve([64, 80, 120, 180], [84, 74, 69, 70], np.array([side(a)]))[0]
    low = lambda a: curve([64, 70, 79, 91, 104, 120, 150, 180], [103, 105, 99, 92, 101, 109, 118, 120], np.array([side(a)]))[0]
    rows = [(0.0, -0.004), (0.10, 0.021), (0.90, 0.026), (1.0, -0.004)] if lod else [(0.0, -0.004), (0.12, 0.010), (0.40, 0.024), (0.72, 0.030), (0.94, 0.018), (1.0, -0.004)]
    full = lambda k, a: float(ease(52, 78, side(a))) * (1 if lod else 1.10 if k % 2 else 0.86)               # una colonna sì e una no: ciuffi
    rings = [np.array([scalp((a + 180) % 360 - 180, top(a) + (low(a) - top(a)) * u, l * full(k, a) if l > 0 else l) for u, l in rows]) for k, a in enumerate(cols)]
    m = len(rows)
    faces = [(j * m + k, j * m + k + 1, (j + 1) * m + k + 1, (j + 1) * m + k) for j in range(len(rings) - 1) for k in range(m - 1)]
    p.shell(np.concatenate(rings), faces, 'first', lambda q: {'head': 1.0}, spare=flatten, core=scalp.centre, smooth=80)
    return p
