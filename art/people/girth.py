"""La corporatura (docs/tecnica/modelli.md, 8.2): di quanto si sposta ogni punto in una persona molto robusta. Il gioco lo moltiplica per il
numero di ognuno: minuta -0,3, media 0, robusta 0,5, molto robusta 1.

Il conto è uno solo per tutti i pezzi e dipende da dove sta un punto e da che osso segue: così corpo e vestiti si allargano insieme, e niente
buca niente. Le mani non si muovono: arrivano ai ripiani come quelle di tutti gli altri.
"""
import numpy as np
from mathutils import Vector

from people.piece import INDEX
from people.skeleton import REST, SIDES, along
from people.soft import curve, ease
from style import people as S


def _axis(q, line):
    """Il punto più vicino su una spezzata, e a che parte della sua lunghezza sta."""
    long = np.concatenate([[0], np.cumsum([(b - a).length for a, b in zip(line, line[1:])])])
    best = None
    for i, (a, b) in enumerate(zip(line, line[1:])):
        t = max(0.0, min(1.0, (q - a).dot(b - a) / (b - a).length_squared))
        at = a + (b - a) * t
        if best is None or (q - at).length < best[0]:
            best = (q - at).length, at, (long[i] + (b - a).length * t) / long[-1]
    return best[1], best[2]


def _at(table, x):
    return float(curve([a for a, _ in table], [b for _, b in table], np.array([x]))[0])


def torso(q):
    """Pancia, fianchi e schiena: a ogni altezza tre misure, davanti, di lato e dietro."""
    away = Vector((q.x, q.y, 0))
    if away.length < 1e-6:
        return Vector()
    away.normalize()
    front, side, back = (_at(t, q.z) for t in S.girth['torso'])
    return away * (away.x ** 2 * side + away.y ** 2 * (front if away.y < 0 else back))


def arm(q, s, x):
    """Un po' più grosse, e un po' più in fuori: la pancia si prende il suo posto. Al polso non resta niente."""
    at, t = _axis(q, [REST[f'arm_{s}'], REST[f'fore_{s}'], REST[f'hand_{s}']])
    thick, out = (_at(table, t) for table in S.girth['arm'])
    away = q - at
    return away * (thick / max(away.length, 0.02)) + along(x)[1] * out


def leg(q, s, x):
    """Più grosse soprattutto in fuori: in mezzo le cosce si toccano già."""
    at, t = _axis(q, [REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']])
    thick, out = (_at(table, t) for table in S.girth['leg'])
    away = Vector((q.x - at.x, q.y - at.y, 0))
    away = away / max(away.length, 0.02)
    inner = max(0.0, -away.x * x)
    return away * (thick * (1 - 0.6 * inner)) + Vector((out * x, 0, 0))


def head(q):
    """Le guance e il mento, con ciò che ci sta sopra; dagli occhi in su la testa è di tutti uguale."""
    c = S.head_centre
    away = Vector((q.x - c[0], q.y - c[1], 0))
    return away * (S.girth['cheeks'] * float(ease(1.36, 1.20, q.z)) / max(away.length, 0.08))


FIELD = {'hips': torso, 'spine': torso, 'chest': torso, 'head': head}
for _s, _x in SIDES:
    FIELD |= {f'{b}_{_s}': lambda q, s=_s, x=_x: arm(q, s, x) for b in ('arm', 'fore')} | {f'{b}_{_s}': lambda q, s=_s, x=_x: leg(q, s, x) for b in ('thigh', 'shin', 'foot')}


def widen(piece):
    """Scrive in un pezzo di quanto si sposta ogni suo punto."""
    still, out = Vector(), []
    for p, w, zone in zip(piece.v, piece.weights, piece.zone):
        q, cloth = Vector(p), piece.hangs and zone != INDEX['skin']         # ciò che pende dai fianchi segue un po' le gambe, ma si allarga con il busto
        if piece.aside:                                     # il cestino pende dalla mano, che non si muove: lo scosta la gamba più grossa
            out.append((piece.aside(q), 0.0, 0.0))
            continue
        out.append(tuple(sum(((torso if cloth and b.startswith('thigh') else FIELD[b])(q) * x if b in FIELD else still for b, x in w.items()), Vector())))
    piece.stout = out
