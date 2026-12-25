"""Il pezzo «corpo»: testa, collo e mani. Il resto della pelle lo portano i vestiti (docs/tecnica/modelli.md, 8.2)."""
import math

import numpy as np
from mathutils import Matrix, Vector

from people.piece import Piece, around, path
from people.skeleton import FRONT, REST, SIDES, along
from people.soft import Soft, ease
from style import people as S


def head_skin():
    """La testa senza orecchie e naso: serve anche ai capelli e ai cappelli."""
    skin = Soft(S.head_blend)
    skin.ball(*S.skull).ball(*S.jaw)
    for x in (-1, 1):
        (cx, cy, cz), r = S.cheek
        skin.ball((cx * x, cy, cz), r, 0.05)
    return skin


def globe(skin, centre, seg, polar, first=0.0):
    """Meridiani e paralleli attorno a un centro: i punti sulla pelle, dall'alto in basso."""
    way = [(math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t))
           for t in np.radians(polar) for a in (2 * math.pi * (k + first) / seg for k in range(seg))]
    return skin.exit(np.array([centre] * len(way)), np.array(way)).reshape(len(polar), seg, 3)


def hand(p, s, x):
    """Una mano morbida, con le dita appena piegate e il pollice davanti."""
    way, out = along(x)
    wrist, bone, k = REST[f'hand_{s}'], {f'hand_{s}': 1.0}, S.hand_size
    at = lambda along_, inward=0.0, front=0.0: wrist + way * along_ * k - out * inward * k + FRONT * front * k
    rows = [(-0.030, 0.000, 0.021, 0.019), (0.006, 0.000, 0.024, 0.020), (0.032, 0.001, 0.037, 0.0215), (0.062, 0.003, 0.040, 0.0205),
            (0.090, 0.010, 0.035, 0.017), (0.111, 0.020, 0.023, 0.012)]
    if p.lod:
        rows = [rows[0], rows[3], rows[5]]
    seg = 5 if p.lod else 7
    rings = [around(at(l, i), way - out * (0.0 if l < 0.05 else 0.35), FRONT, a * k, b * k, seg, 2.3) for l, i, a, b in rows]
    p.loft(rings, 'skin', lambda q: bone, ends=(None, 'round'))
    if p.lod:
        return
    line, dirs = path([at(0.018, 0.002, 0.018), at(0.040, 0.006, 0.043), at(0.068, 0.013, 0.050)], 4)
    sizes = (0.0150, 0.0150, 0.0135, 0.0095)
    p.loft([around(c, d, out, r * k, r * k, 5) for c, d, r in zip(line, dirs, sizes)], 'skin', lambda q: bone, ends=(None, 'round'))


def body(lod):
    p = Piece('body', lod)
    skin, c, head = head_skin(), np.array(S.head_centre), {'head': 1.0}
    seg = 9 if lod else 16
    polar = [0, 40, 72, 98, 126, 160] if lod else [0, 30, 54, 72, 86, 99, 112, 125, 140, 160]
    rows = globe(skin, c, seg, polar[1:], first=0.5 if lod else 0.0)
    points = np.concatenate([skin.exit(c, (0, 0, 1)), rows.reshape(-1, 3)])
    size, middle = S.face
    seen = lambda q: q[1] < c[1] - 0.02 and abs(q[0]) < size / 2 and abs(q[2] - middle) < size / 2
    faces, zones = [], []
    for k in range(seg):
        faces.append((0, 1 + k, 1 + (k + 1) % seg))
        zones.append('skin')
    for j in range(len(rows) - 1):
        for k in range(seg):
            f = [1 + j * seg + k, 1 + j * seg + (k + 1) % seg, 1 + (j + 1) * seg + (k + 1) % seg, 1 + (j + 1) * seg + k]
            faces.append(f)
            zones.append('face' if all(seen(points[i]) for i in f) else 'skin')
    p.shell(points, faces, zones, lambda q: head, skin=skin, uv=lambda q: (q[0] / size + 0.5, (q[2] - middle) / size + 0.5))

    z, nose, out = S.nose
    if not lod:
        p.shell(*egg(skin.exit((0, 0, z), FRONT)[0] - np.array((0, out, 0)), nose, 7, 4), 'skin', lambda q: head, smooth=100)
    z, y, ear, out = S.ear
    for x in (-1, 1):
        points, faces = egg((0, 0, 0), ear, 5 if lod else 8, 3 if lod else 4)
        lean = Matrix.Rotation(math.radians(-14), 3, 'X') @ Matrix.Rotation(math.radians(-16 * x), 3, 'Z')
        root = Vector(skin.exit((0, y, z), (x, 0, 0))[0]) + Vector((out * x, 0, 0))
        p.shell(np.array([lean @ Vector(q) + root for q in points]), faces, 'skin', lambda q: head, smooth=100)

    # Il collo parte da dentro il vestito e finisce dentro la testa.
    lo, hi = S.throat
    n = 6 if lod else 10
    p.loft([around((0, y, z), (0, -0.06, 1), (1, 0, 0), r, r, n) for y, z, r in (lo, hi)], 'skin', lambda q: {'chest': 1.0} if q[2] < (lo[1] + hi[1]) / 2 else head)
    for s, x in SIDES:
        hand(p, s, x)
    return p


def egg(at, size, seg, rows):
    """Una sfera schiacciata, con pochi triangoli."""
    points = [(0, 0, size[2])]
    for j in range(1, rows):
        t = math.pi * j / rows
        points += [(size[0] * math.sin(t) * math.cos(a), size[1] * math.sin(t) * math.sin(a), size[2] * math.cos(t))
                   for a in (2 * math.pi * k / seg for k in range(seg))]
    points.append((0, 0, -size[2]))
    faces = [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)]
    for j in range(rows - 2):
        faces += [(1 + j * seg + k, 1 + (j + 1) * seg + k, 1 + (j + 1) * seg + (k + 1) % seg, 1 + j * seg + (k + 1) % seg) for k in range(seg)]
    last = len(points) - 1
    faces += [(last, last - seg + (k + 1) % seg, last - seg + k) for k in range(seg)]
    return np.array(points) + np.array(at), faces
