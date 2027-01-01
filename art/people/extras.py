"""Cappelli e occhiali (docs/tecnica/modelli.md, 8.2): ciò che una persona può avere oppure no."""
import math

import numpy as np
from mathutils import Vector

from people.body import egg
from people.hair import Scalp
from people.piece import Piece, around, path
from people.skeleton import FRONT
from people.soft import curve, ease
from style import people as S

HEAD = lambda q: {'head': 1.0}
# Quanto un cappello sta sopra la testa: di più dei capelli che ci stanno sotto, e così largo in tutto 55 cm (AS-14).
OVER = 0.043


# ---------------------------------------------------------------- cappelli
def dome(p, scalp, line, lifts, seg, levels, zone='first', inside=None):
    """La cuffia di un cappello: dal vertice al bordo, e sotto è chiusa. line: dove finisce, per ogni lato, in gradi dal vertice. inside: a quanto
    dalla pelle arriva il bordo, che gira verso il dentro; chi ha un risvolto non ne ha bisogno."""
    sides = [(360 * k / seg + 180) % 360 - 180 for k in range(seg)]
    ends = curve([a for a, _ in line], [b for _, b in line], np.abs(sides))
    points = [scalp(0, 0, lifts(0, 0))]
    for u in levels:
        points += [scalp(a, e * u, lifts(a, u)) for a, e in zip(sides, ends)]
    if inside is not None:
        points += [scalp(a, e - 1, inside) for a, e in zip(sides, ends)]
    rows = (len(points) - 1) // seg
    faces = [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)]
    faces += [(1 + j * seg + k, 1 + (j + 1) * seg + k, 1 + (j + 1) * seg + (k + 1) % seg, 1 + j * seg + (k + 1) % seg) for j in range(rows - 1) for k in range(seg)]
    p.shell(points, faces, zone, HEAD, core=scalp.centre, smooth=70)
    p.plug(points[-seg:], zone, HEAD)
    return sides, ends


def cap(lod):
    """Un berretto con la visiera, portato un po' indietro: si vedono la fronte e gli occhi."""
    p, scalp = Piece('hat_cap', lod), Scalp()
    line = [(0, 47), (32, 51), (52, 64), (75, 70), (110, 80), (180, 90)]
    ends = lambda a: curve([q[0] for q in line], [q[1] for q in line], np.array([abs(a)]))[0]
    lifts = lambda a, u: OVER + 0.010 * float(ease(0.95, 0.45, u))              # la cima è più alta: è di tela rigida
    dome(p, scalp, line, lifts, 10 if lod else 16, (0.5, 1.0) if lod else (0.30, 0.60, 0.86, 1.0), inside=0.016)
    # la visiera: parte dal bordo davanti e scende appena
    sides = (-60, -32, 0, 32, 60) if lod else (-60, -43, -22, 0, 22, 43, 60)
    root = [scalp(a, ends(a) - 3, OVER - (0.004 if abs(a) < 60 else 0.014)) for a in sides]          # ai due capi rientra nella cuffia
    long = [0.106 * math.cos(math.radians(a * 1.45)) ** 0.8 if abs(a) < 60 else 0.004 for a in sides]
    tip = [q + np.array((math.sin(math.radians(a)) * 0.55, -math.cos(math.radians(a * 0.6)), -0.20)) * d for q, a, d in zip(root, sides, long)]
    n, down = len(sides), np.array((0, 0, 0.014))
    points = np.array(root + tip + [q - down for q in tip] + [q - down for q in root])
    faces = [(j * n + k, j * n + k + 1, (j + 1) * n + k + 1, (j + 1) * n + k) for j in range(3) for k in range(n - 1)]
    faces += [(k, k + n, k + 2 * n, k + 3 * n) for k in (0, n - 1)]        # chiusa anche ai due capi
    middle = points.reshape(4, n, 3).mean(0)                # la visiera scende di lato: il suo dentro è la linea in mezzo, non una quota sola
    p.shell(points, faces, 'second', HEAD, core=lambda m: middle[np.linalg.norm(middle - np.array(m), axis=1).argmin()], smooth=50)
    if not lod:                                             # il bottone in cima
        points, faces = egg(scalp(0, 0, OVER + 0.012), (0.017, 0.017, 0.010), 6, 3)
        p.shell(points, faces, 'second', HEAD, smooth=100)
    return p


def beanie(lod):
    """Un berretto di lana, con il risvolto e il pompon."""
    p, scalp = Piece('hat_beanie', lod), Scalp()
    line = [(0, 52), (40, 56), (75, 72), (110, 84), (180, 92)]
    lifts = lambda a, u: OVER - 0.004 + 0.014 * float(ease(0.8, 0.2, u))
    sides, ends = dome(p, scalp, line, lifts, 10 if lod else 16, (0.5, 0.95) if lod else (0.30, 0.60, 0.95))
    rows = [(-16, OVER - 0.012), (-15, OVER + 0.008), (1, OVER + 0.008), (2, 0.014)] if lod else [(-17, OVER - 0.012), (-16, OVER + 0.004), (-12, OVER + 0.012), (-2, OVER + 0.012), (2, OVER + 0.002), (1, 0.014)]
    seg = len(sides)
    p.loft([np.array([scalp(a, e + by, lift) for a, e in zip(sides, ends)]) for by, lift in rows], 'second', HEAD, core=scalp.centre, smooth=60)
    points, faces = egg(scalp(0, 0, OVER + 0.042), (0.058, 0.058, 0.052), 6 if lod else 9, 3 if lod else 5)
    p.shell(points, faces, 'third', HEAD, smooth=100)
    return p


def sun_hat(lod):
    """Un cappello di paglia da sole: la cupola con la cima piatta, il nastro, e la tesa tutto intorno. Ai lati la tesa è corta e un po' alzata:
    così anche lui è largo 55 cm. `first` è la paglia, `second` il nastro, `third` la paglia in ombra, sotto la tesa."""
    p, scalp = Piece('hat_sun', lod), Scalp()
    line = [(0, 47), (32, 51), (52, 63), (75, 70), (110, 80), (180, 90)]
    lifts = lambda a, u: 0.030 + 0.030 * math.exp(-((u - 0.52) / 0.22) ** 2)             # lo spigolo della cima
    sides, ends = dome(p, scalp, line, lifts, 10 if lod else 16, (0.5, 1.0) if lod else (0.28, 0.52, 0.72, 1.0))
    n, shade = len(sides), lambda q: np.array(q) * (min(1.0, 0.273 / max(abs(q[0]), 1e-6)), 1, 1)
    ring = lambda by, lift: np.array([shade(scalp(a, e + by(a), lift(a))) for a, e in zip(sides, ends)])
    at = lambda table: lambda a: curve([q[0] for q in table], [q[1] for q in table], np.array([abs(a)]))[0]
    down, out = at([(0, 11), (45, 10), (90, 3), (135, 5), (180, 5)]), at([(0, 0.112), (45, 0.090), (90, 0.062), (135, 0.085), (180, 0.108)])
    top, low = ring(down, out), ring(down, lambda a: out(a) - 0.004) - np.array((0, 0, 0.016))
    inner, under = ring(lambda a: -5, lambda a: 0.030), ring(lambda a: 0, lambda a: 0.014)
    p.loft([inner, top, low], 'first', HEAD, core=lambda m: (m.x * 0.86, m.y * 0.86, m.z - 0.03), smooth=50)
    p.loft([low, under], 'third', HEAD, core=lambda m: (m.x, m.y, m.z + 0.05), smooth=50)
    rows = [(-4, 0.033), (-5, 0.042), (-15, 0.046), (-16, 0.036)] if not lod else [(-4, 0.036), (-5, 0.043), (-16, 0.046)]
    p.loft([np.array([scalp(a, e + by, lift) for a, e in zip(sides, ends)]) for by, lift in rows], 'second', HEAD, core=scalp.centre, smooth=50)
    return p


# ---------------------------------------------------------------- occhiali
EYES = (0.0833, 1.332)                                      # il centro degli occhi disegnati sul viso: di lato, e in alto


def rim_line(corner, seg):
    """Il contorno di una lente larga e alta 1, un punto per volta: tondo, o con gli angoli tagliati a `corner` dal bordo."""
    if corner is None:
        return [(math.cos(2 * math.pi * k / seg), math.sin(2 * math.pi * k / seg)) for k in range(seg)]
    a, b = 1 - corner, 1 - corner * 0.3
    quarter = [(1, a), (b, b), (a, 1)] if seg > 8 else [(1, a), (a, 1)]
    return [(x * p[0], y * p[1]) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1)) for p in (quarter if x * y > 0 else quarter[::-1])]


def glasses(name, lod, wide, tall, corner, rim):
    """Una montatura: due cerchi attorno agli occhi, il ponte sul naso e le stanghette fino alle orecchie. Senza lenti: gli occhi si vedono."""
    p, scalp = Piece(name, lod), Scalp()
    skin, (ex, ez) = scalp.skin, EYES
    line = rim_line(corner, 8 if lod else 14 if corner is None else 12)
    seg = len(line)
    hinge = {}
    for x in (-1, 1):
        # la lente sta su un piano, appoggiato davanti al viso nel suo punto più sporgente
        at = np.array((ex * x, 0, ez))
        way = Vector(skin.slope(skin.exit(at, FRONT))[0])
        way = Vector((way.x * 0.8, way.y, way.z * 0.5)).normalized()
        side = Vector((1, 0, 0)) - way * way.x
        side.normalize()
        up = way.cross(side)
        up = up if up.z > 0 else -up
        flat = [side * (wide * a) + up * (tall * b) for a, b in line]
        inner = [side * ((wide - rim) * a) + up * ((tall - rim) * b) for a, b in line]
        centre = Vector(skin.exit(at, FRONT)[0])
        need = max((Vector(skin.exit(np.array((q.x, 0, q.z)), FRONT)[0]) - q).dot(way) for q in (centre + d for d in flat + inner))
        centre = centre + way * (need + 0.003)
        thick = way * 0.010
        rings = [[centre + d for d in flat], [centre + d + thick for d in flat], [centre + d + thick for d in inner], [centre + d for d in inner]]
        points = np.array([tuple(q) for r in rings for q in r])
        faces = [(j * seg + k, j * seg + (k + 1) % seg, (j + 1) * seg + (k + 1) % seg, (j + 1) * seg + k) for j in range(2 if lod else 3) for k in range(seg)]
        ring = np.array([tuple(centre + (a + b) / 2) for a, b in zip(flat, inner)])
        p.shell(points, faces, 'first', HEAD, core=lambda m, ring=ring: ring[np.linalg.norm(ring - np.array(m), axis=1).argmin()], smooth=50)
        edge = side * (x * (math.sqrt(0.75) if corner is None else 1.0) * (wide - rim * 0.3)) + up * (tall * 0.5)            # a metà della parte alta
        hinge[x] = centre + edge + thick * 0.4, centre + edge - side * (2 * edge.dot(side)) + thick * 0.6
    # il ponte, sopra il naso
    a, b = hinge[1][1], hinge[-1][1]
    top = (a + b) / 2 + Vector((0, -0.006, 0.006))
    p.loft([around(q, (1, 0, 0), (0, 1, 0), 0.006, 0.006, 4) for q in ((b, a) if lod else (b, top, a))], 'first', HEAD, core=lambda m: (m.x, *top.yz), smooth=60)
    # le stanghette
    for x in (-1, 1):
        q = hinge[x][0]
        spots = [np.array(q)] + [scalp(side * x, polar, 0.007) for side, polar in ((58, 92), (92, 93))]
        spots[0][1] += 0.002
        many, seg = (3, 3) if lod else (4, 4)
        rings = [around(c, d, (0, 0, 1), 0.0085, 0.0045, seg, first=math.pi / 4) for c, d in zip(*path(spots, many))]
        p.loft(rings, 'first', HEAD, ends=('flat', None), core=lambda m, spots=spots: min(spots, key=lambda s: np.linalg.norm(s - np.array(m))) * (0.97, 0.97, 1), smooth=60)
    return p


def round_glasses(lod):
    """Occhiali tondi, con la montatura sottile."""
    return glasses('glasses_round', lod, 0.057, 0.055, None, 0.010)


def square_glasses(lod):
    """Occhiali squadrati, con la montatura grossa."""
    return glasses('glasses_square', lod, 0.062, 0.050, 0.42, 0.012)
