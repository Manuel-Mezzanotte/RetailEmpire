"""L'oggetto che distingue un profilo (AS-84; docs/tecnica/modelli.md, 8.2): zaino, tracolla, borsa rigida, macchina fotografica. Si porta
insieme a tutto il resto, busta, cestino e carrello compresi.

Borse e zaini stanno dietro, o davanti in alto: di fianco pendono le braccia, e davanti in basso, quando ci si accuccia, salgono le ginocchia.
"""
import math

import numpy as np
from mathutils import Matrix, Vector

from people.piece import Piece, around, path
from people.skeleton import FRONT, UP
from people.tops import COAT, STRAIGHT, nearest, torso_skin, trunk_bones
from style import people as S

CHEST = lambda q: {'chest': 1.0}


def belt(p, skin, spots, wide, thick, zone, n, bones=lambda q: trunk_bones(q[2]), deep=0.005):
    """Una cinghia piatta, appoggiata ai vestiti. spots: i punti per cui passa, ognuno come un raggio da dentro il busto: da dove parte e verso dove.
    thick: quanto è spessa, o due misure: all'inizio e alla fine."""
    at, dirs = path([skin.exit(o, d)[0] for o, d in spots], n)
    at = skin.snap(at)
    rings = []
    for q, way, out, high in zip(at, dirs, skin.slope(at), np.linspace(*(thick if isinstance(thick, tuple) else (thick, thick)), n)):
        side = np.cross(way, out)
        side /= np.linalg.norm(side)
        rings.append(np.array([q + side * wide + out * high, q - side * wide + out * high, q - side * wide - out * deep, q + side * wide - out * deep]))
    p.loft(rings, zone, bones, ends=('flat', 'flat'), core=nearest(at), smooth=50)


def brick(p, at, axes, size, cut, zone, how, smooth=40):
    """Un blocco smussato. axes: larghezza, altezza, spessore, come tre direzioni; size: le tre misure; cut: lo smusso. zone: una, o una per il
    fondo, il corpo e la cima."""
    (u, v, w), (a, b, c), at = [Vector(k) for k in axes], [k / 2 for k in size], Vector(at)
    low, mid, high = (zone,) * 3 if isinstance(zone, str) else zone
    k = cut * (0.9 if p.lod else 1)
    if p.lod:                                               # da lontano lo smusso non si vede: resta una scatola, con la fascia in alto se è di un altro colore
        rows, zones = ((-b, b), [mid]) if high == mid else ((-b, b * 0.30, b), [mid, high])
        p.loft([[at + u * x * a + v * y + w * z * c for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y in rows], zones, core=at, ends=('flat', 'flat'), smooth=smooth, **how)
        return
    ring = lambda y, by: [at + u * x + v * y + w * z for x, z in ((k - a, by - c), (a - k, by - c), (a - by, k - c), (a - by, c - k), (a - k, c - by), (k - a, c - by), (by - a, c - k), (by - a, k - c))]
    p.loft([ring(-b, k * 0.8), ring(k - b, 0), ring(b - k, 0), ring(b, k * 0.8)], [low, mid, high], core=at, ends=('flat', 'flat'), smooth=smooth, **how)


def backpack(lod):
    """Uno zaino con la tasca e gli spallacci. `first` è la stoffa, `second` la tasca e la patta, `third` spallacci e maniglia."""
    p, g, skin = Piece('gear_backpack', lod), S.backpack, torso_skin()
    how = dict(weights=CHEST)
    back = lambda z: skin.exit((0, 0, min(max(z, 0.66), 0.80)), -FRONT)[0][1]                 # dove finisce la schiena: in alto lo zaino resta dritto
    n = 8 if lod else 12
    rings = []
    for z, wide, deep in g['rows'][::2] + g['rows'][-1:] if lod else g['rows']:
        rings.append(around((0, back(z) + g['off'] + g['rows'][2][2] * 0.5 - (g['rows'][2][2] - deep) * 0.10, z), UP, (1, 0, 0), wide / 2, deep / 2, n, 3.4, first=math.pi / n))
    p.loft(rings, 'first', core=lambda m: (0, back(0.75) + 0.07, min(max(m.z, 0.62), 0.90)), ends=('flat', 'flat'), smooth=55, **how)
    # la tasca: un cuscino più stretto, che sporge dietro
    low, high, wide, deep = g['pocket']
    y = back(0.70) + g['off'] + g['rows'][2][2]
    rows = [(low, 0.80, 0.55), (high, 0.86, 0.6)] if lod else [(low, 0.86, 0.55), (low + 0.025, 1, 1), (high - 0.030, 1, 1), (high, 0.90, 0.6)]
    p.loft([around((0, y - 0.012, z), UP, (1, 0, 0), wide / 2 * a, (deep + 0.012) * b, 6 if lod else 8, 2.8, first=math.pi / (6 if lod else 8)) for z, a, b in rows], 'second', core=(0, y - 0.01, (low + high) / 2), ends=('flat', 'flat'), smooth=55, **how)
    for x in (-1, 1):
        # da sopra la spalla al fianco, e sotto il braccio torna allo zaino
        spots = [((x * 0.088, 0.02, 0.93), (0, 0.55, 1)), ((x * 0.092, 0, 0.93), (0, -0.5, 1)), ((x * 0.100, 0, 0.90), (0, -1, 0)), ((x * 0.110, 0, 0.81), (0, -1, 0)), ((0, 0, 0.735), (x * 0.9, -0.62, 0)), ((0, 0, 0.712), (x, 0.25, 0)), ((0, 0, 0.706), (x * 0.50, 0.9, 0))]
        belt(p, skin, spots[1:] if lod else spots, g['strap'], 0.016, 'third', 5 if lod else 10)
    if not lod:                                             # la maniglia in cima
        z, wide, deep = g['rows'][-1]
        y = back(z) + g['off'] + 0.060
        line = [(-0.036, y, z - 0.008), (-0.026, y, z + 0.024), (0.026, y, z + 0.024), (0.036, y, z - 0.008)]
        at, dirs = path(line, 5)
        p.loft([around(q, d, (0, 1, 0), 0.014, 0.009, 4, first=math.pi / 4) for q, d in zip(at, dirs)], 'third', core=nearest(at), smooth=60, **how)
    return p


def satchel(lod):
    """Una borsa da lavoro a tracolla, sulla schiena e un po' di lato: la cinghia attraversa il petto. `first` è il cuoio, `second` la patta,
    `third` cinghia e fibbie."""
    p, g, skin = Piece('gear_satchel', lod), S.satchel, torso_skin(STRAIGHT, (0.060, 0.061, 0.062))
    (x, z), (wide, high, deep), roll = g['at'], g['size'], math.radians(g['roll'])
    y = max(skin.exit((x + k * wide * 0.4, 0, z + j * high * 0.3), -FRONT)[0][1] for k in (-1, 0, 1) for j in (-1, 1)) + deep / 2 - 0.006
    side, up, out = Vector((math.cos(roll), 0, math.sin(roll))), Vector((-math.sin(roll), 0, math.cos(roll))), Vector((0, 1, 0))
    at, how = Vector((x, y, z)), dict(weights=lambda q: {'hips': 1.0})
    brick(p, at, (side, up, out), (wide, high, deep), 0.022, 'first', how)
    brick(p, at + up * high * 0.16 + out * 0.010, (side, up, out), (wide * 1.03, high * 0.76, deep + 0.004), 0.016, 'second', how)
    if not lod:
        for k in (-1, 1):
            brick(p, at + side * k * wide * 0.27 - up * high * 0.16 + out * (deep / 2 + 0.014), (side, up, out), (0.030, 0.052, 0.014), 0.005, 'third', how)
    # dalla borsa alla spalla sinistra, e giù davanti fino al fianco destro
    a, b = at - side * wide * 0.44 + up * high * 0.30, at + side * wide * 0.44 + up * high * 0.30
    follow = lambda q: trunk_bones(q[2])
    hit = lambda q: ((0, 0, q.z), (q.x, q.y, 0))
    front = [hit(a), ((0, 0, 0.675), (-1, -0.10, 0)), ((-0.06, 0, 0.745), (-0.35, -1, 0)), ((0.01, 0, 0.845), (0, -1, 0)), ((0.075, 0, 0.930), (0, -1, 0.35))]
    top = [((0.095, 0, 0.93), (0.05, -0.12, 1)), ((0.090, 0, 0.93), (0, 0.60, 1)), ((0.085, 0, 0.86), (0, 1, 0)), hit(b)]
    belt(p, skin, front + top, g['strap'], 0.014, 'third', 11 if lod else 15, follow)
    return p


def purse(lod):
    """Una borsetta rigida, elegante, portata davanti con la tracolla. `first` è la pelle, `second` la patta e la tracolla, `third` la chiusura."""
    p, g, skin = Piece('gear_purse', lod), S.purse, torso_skin(COAT, (0.064, 0.066, 0.069))
    (x, z), (wide, high, deep) = g['at'], g['size']
    y = min(skin.exit((x + k * wide * 0.4, 0, z + j * high * 0.3), FRONT)[0][1] for k in (-1, 0, 1) for j in (-1, 1)) - deep / 2 + 0.006
    at, how, axes = Vector((x, y, z)), dict(weights=lambda q: trunk_bones(z)), ((1, 0, 0), UP, FRONT)
    brick(p, at, axes, (wide, high, deep), 0.018, 'first', how)
    brick(p, at + UP * high * 0.20 + FRONT * 0.014, axes, (wide * 1.04, high * 0.68, deep - 0.014), 0.018, 'second', how)
    if not lod:
        brick(p, at - UP * high * 0.06 + FRONT * (deep / 2 + 0.012), axes, (0.040, 0.036, 0.014), 0.008, 'third', how)
    hit = lambda q: ((0, 0, q.z), (q.x, q.y, 0))
    a, b = at + Vector((-wide * 0.42, 0, high * 0.42)), at + Vector((wide * 0.42, 0, high * 0.42))
    spots = [hit(a), ((-0.055, 0, 0.90), (0, -1, 0)), ((-0.090, 0, 0.93), (0, -0.5, 1)), ((-0.088, 0, 0.93), (0, 0.6, 1)), ((-0.050, 0, 0.84), (0, 1, 0)), ((0, 0, 0.722), (0.72, 0.7, 0)), ((0, 0, 0.700), (1, -0.10, 0)), hit(b)]
    belt(p, skin, spots, g['strap'], (0.024, 0.008), 'second', 9 if lod else 16)        # davanti passa sopra i risvolti
    return p


def camera(lod):
    """Una macchina fotografica al collo. `first` è il corpo, `second` la fascia chiara in alto, `third` cinghia, obiettivo e mirino."""
    p, g, skin = Piece('gear_camera', lod), S.camera, torso_skin(STRAIGHT, (0.060, 0.064, 0.066))
    (wide, high, deep), z = g['size'], g['high']
    at = Vector((0, skin.exit((0, 0, z), FRONT)[0][1] - deep / 2 - 0.004, z))
    how, axes = dict(weights=CHEST), ((1, 0, 0), UP, FRONT)
    brick(p, at, axes, (wide, high, deep), 0.014, ('first', 'first', 'second'), how)
    if not lod:
        brick(p, at + UP * high * 0.44, axes, (wide * 0.94, high * 0.22, deep * 0.9), 0.010, 'second', how)
        brick(p, at + UP * (high * 0.60) + FRONT * 0.002, axes, (0.050, 0.030, deep * 0.8), 0.009, 'second', how)
    r, long = g['lens']
    n, face = 7 if lod else 12, at + FRONT * deep / 2
    rings = [(0.0, 1.0), (long, 0.96)] if lod else [(-0.004, 1.0), (long * 0.55, 1.0), (long * 0.60, 0.88), (long, 0.88), (long, 0.66), (long - 0.014, 0.60)]
    p.loft([around(face + FRONT * t - UP * 0.004, FRONT, (1, 0, 0), r * k, r * k, n) for t, k in rings], 'third', core=face + FRONT * long * 0.3, ends=(None, 'flat'), smooth=40, **how)
    # la cinghia: da un lato sale attorno al collo e scende dall'altro
    side = [((wide * 0.44, 0, z + high * 0.2), (0, -1, 0)), ((0.082, 0, 0.905), (0, -1, 0)), ((0.098, 0, 0.945), (0, -0.75, 1)), ((0.100, 0.01, 0.94), (0, 0.35, 1)), ((0.072, 0.01, 0.94), (0, 1, 0.55))]
    other = [((-o[0], *o[1:]), d) for o, d in side]
    belt(p, skin, side + [((0, 0.01, 0.965), (0, 1, 0.20))] + other[::-1], g['strap'], 0.016, 'third', 9 if lod else 19, CHEST)
    return p
