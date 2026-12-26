"""Le scarpe (docs/tecnica/modelli.md, 8.2)."""
import math

import numpy as np
from mathutils import Vector

from people.bottoms import leg_axis
from people.piece import Piece, around
from people.skeleton import REST, SIDES, UP
from style import people as S


def shoe(p, lod, slices, pick, sole, edge=0.006, heel=None):
    """Una scarpa per piede: la tomaia, a fette dal tallone alla punta, e la suola, che segue il loro contorno.

    slices: (avanti-dietro, mezza larghezza, altezza). pick: quali fette si vedono da lontano e quali da vicino. sole: quanto è alta la suola.
    heel: il tacco, quanto è lungo e quanto alza la suola davanti."""
    for s, x in SIDES:
        ankle, bone = REST[f'foot_{s}'], {f'foot_{s}': 1.0}
        turned = lambda q, x=x: np.array((q[0] * math.cos(S.toes * x) - q[1] * math.sin(S.toes * x), q[0] * math.sin(S.toes * x) + q[1] * math.cos(S.toes * x), q[2]))
        place = lambda q: turned(q) + np.array((ankle.x, ankle.y, 0))
        rows = [slices[i] for i in pick[0 if lod else 1]]
        m, base = 4 if lod else 6, sole - 0.004
        rings = []
        for y, w, h in rows:                                # ogni fetta è un arco, da una parte all'altra della suola
            t = np.linspace(0, math.pi, m)
            c, q = np.cos(t), np.sin(t)
            r = (np.abs(c) ** 2.5 + np.abs(q) ** 2.5) ** (-1 / 2.5)
            rings.append(np.array([place((w * a * k, y, base + (h - base) * b * k)) for a, b, k in zip(c, q, r)]))
        points = np.concatenate(rings)
        faces = [(j * m + k, j * m + k + 1, (j + 1) * m + k + 1, (j + 1) * m + k) for j in range(len(rows) - 1) for k in range(m - 1)]
        faces += [tuple(range(m))[::-1], tuple((len(rows) - 1) * m + k for k in range(m))]
        p.shell(points, faces, 'first', lambda q: bone, core=place((0, -0.05, base)), smooth=70)
        # la suola: il contorno delle fette, un poco più largo
        right = [(w + edge, y) for y, w, _ in rows]
        outline = [(-a, b) for a, b in right] + right[::-1]
        outline[0] = (outline[0][0], outline[0][1] + edge)
        outline[-1] = (outline[-1][0], outline[-1][1] + edge)
        k = len(rows) - 1
        outline[k], outline[k + 1] = (outline[k][0], outline[k][1] - edge), (outline[k + 1][0], outline[k + 1][1] - edge)
        ring = lambda z, by=0.0: np.array([place((a * (1 - by), b * (1 - by) - 0.05 * by, z)) for a, b in outline])
        rings = [ring(0.0), ring(sole)] if lod else [ring(0.0), ring(sole), ring(sole + 0.004, 0.10)]
        p.loft(rings, 'second', lambda q: bone, core=place((0, -0.05, sole / 2)), smooth=40)
        p.shell(ring(0.0), [tuple(range(len(outline)))], 'second', lambda q: bone, core=place((0, -0.05, 1.0)))


def shaft(p, lod, rows, zone, lid=True):
    """Ciò che sale attorno alla caviglia: un calzino, o il gambale di uno stivaletto. In cima è chiuso: con le gambe nude, dall'alto si
    vedrebbe dentro. rows: (quota, raggio)."""
    for s, x in SIDES:
        ankle, bone, shin = REST[f'foot_{s}'], {f'foot_{s}': 1.0}, {f'shin_{s}': 1.0}
        low, high, n = rows[0][0], rows[-1][0], 5 if lod else 6
        rings = [around(leg_axis(s, z) if z > ankle.z else Vector((ankle.x, ankle.y, z)), UP, (1, 0, 0), r, r, n) for z, r in rows]
        p.loft(rings, zone, lambda q: shin if q[2] > (low + high) / 2 else bone, core=lambda m: (ankle.x, ankle.y, m.z), smooth=62)
        p.shell(rings[-1], [tuple(range(n))], zone, lambda q: shin, core=(ankle.x, ankle.y, 0))


def sneakers(lod):
    """Scarpe basse di tela: tomaia chiara, suola spessa, un pezzo di calzino sotto il risvolto."""
    p = Piece('shoes_low', lod)
    shoe(p, lod, S.shoe, ((0, 2, 5, 7), (0, 1, 2, 3, 5, 6, 7)), S.sole)
    lo, hi, r = S.sock
    shaft(p, lod, [(lo, r), (hi, r)], 'third')
    return p


def boots(lod):
    """Stivaletti alla caviglia, con la suola scura."""
    p = Piece('shoes_boots', lod)
    slices = [(0.090, 0.036, 0.104), (0.062, 0.060, 0.140), (0.012, 0.066, 0.146), (-0.042, 0.068, 0.126), (-0.098, 0.072, 0.106), (-0.148, 0.072, 0.092), (-0.190, 0.058, 0.074), (-0.214, 0.030, 0.056)]
    shoe(p, lod, slices, ((0, 2, 5, 7), (0, 1, 2, 3, 5, 6, 7)), 0.036)
    shaft(p, lod, [(0.090, 0.066), (0.205, 0.068)] if lod else [(0.090, 0.066), (0.180, 0.066), (0.180, 0.073), (0.208, 0.073)], 'first')
    return p


def flats(lod):
    """Ballerine: basse, con il collo del piede nudo."""
    p = Piece('shoes_flats', lod)
    slices = [(0.086, 0.034, 0.074), (0.060, 0.052, 0.070), (0.012, 0.058, 0.052), (-0.042, 0.062, 0.048), (-0.098, 0.068, 0.056), (-0.148, 0.069, 0.062), (-0.190, 0.056, 0.054), (-0.212, 0.030, 0.040)]
    shoe(p, lod, slices, ((0, 2, 5, 7), (0, 1, 2, 3, 5, 6, 7)), 0.020, edge=0.004)
    for s, x in SIDES:                                      # il collo del piede: dalla caviglia scende e sparisce nella scarpa
        ankle, bone = REST[f'foot_{s}'], {f'foot_{s}': 1.0}
        way = lambda y, z, x=x, a=ankle: np.array((a.x + math.sin(S.toes * x) * -y, a.y + y, z))
        rows = [(way(0.004, 0.128), 0.050, 0.050), (way(-0.004, 0.086), 0.052, 0.058), (way(-0.060, 0.046), 0.052, 0.074)]
        p.loft([around(q, (0, 0.5 if i == 2 else 0.12, 1), (1, 0, 0), w, d, 5 if lod else 7) for i, (q, w, d) in enumerate(rows)], 'skin', lambda q: bone,
               ends=('flat', None), core=lambda m, a=ankle: (a.x, a.y - 0.03, 0.03), smooth=80)
    return p
