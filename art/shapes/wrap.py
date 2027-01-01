"""Le superfici stampate delle confezioni: il disegno non è un cartellino appoggiato, è la confezione stessa.

Il foglio di un pacco è il davanti e il fianco, uno accanto all'altro (art/prints): girando intorno si ripete due volte, così il dietro è
uguale al davanti e si legge. Le misure sono in millimetri, come sul foglio; `v` va da 0 in basso a 1 in alto.
"""
import math

from mathutils import Vector

MM = 0.001


def outline(a, b, r, corners):
    """Un rettangolo tondo visto dall'alto, in senso antiorario dal davanti a sinistra: x, y, la normale, e quanti millimetri di foglio
    sono passati. a, b: mezza larghezza e mezza profondità; `corners`: quanti punti per angolo."""
    out, long = [], 0
    for k, (cx, cy, side) in enumerate(((-a + r, -b + r, 2 * a), (a - r, -b + r, 2 * b), (a - r, b - r, 2 * a), (-a + r, b - r, 2 * b))):
        turn = math.pi * (k / 2 - 1)                                        # dove comincia l'angolo: a sinistra, davanti, a destra, dietro
        for i in range(corners):
            f = i / (corners - 1) if corners > 1 else 0.5
            t = turn + f * math.pi / 2
            out.append((cx + r * math.cos(t), cy + r * math.sin(t), math.cos(t), math.sin(t), long - r + 2 * r * f))
        long += side
    return out


def wrap(m, rings, sheet, zone='label', corners=2, hard=45, flat=False, soft=0, oval=False):
    """Una pelle stampata attorno a sezioni una sopra l'altra: (z, a, b, r, y sul foglio), dal basso in alto. sheet: (largo, alto).

    Il primo anello dà le misure del foglio: gli altri si stringono e la stampa li segue. `flat`: facce piane, con gli spigoli vivi.
    `soft`: di quanti gradi guardano già in su le normali dell'ultimo anello, per un orlo che alla luce sembra smussato.
    `oval`: le normali sono quelle di un ovale grande uguale: davanti la luce gira piano, senza una riga dove comincia l'angolo."""
    wide, tall = sheet
    big = max(rings, key=lambda q: q[1] + q[2])
    marks = [p[4] for p in outline(big[1], big[2], big[3], corners)]
    around = 2 * (2 * big[1] + 2 * big[2])
    spots = [outline(a, b, r, corners) for _, a, b, r, _ in rings]
    n = len(spots[0])
    lean = []                                                               # quanto guarda in su ogni fascia, davanti e di fianco
    for (z0, a0, b0, *_), (z1, a1, b1, *_) in zip(rings, rings[1:]):
        lean.append((math.atan2(a0 - a1, z1 - z0), math.atan2(b0 - b1, z1 - z0)))

    def normal(ring, i, band):
        x, y = spots[ring][i][2:4]
        if oval:
            x, y = spots[ring][i][0] / rings[ring][1] ** 2, spots[ring][i][1] / rings[ring][2] ** 2
            x, y = x / math.hypot(x, y), y / math.hypot(x, y)
        near = [lean[band]]
        for other in (ring - 1, ring):                                      # l'altra fascia che tocca questo anello, se la piega è dolce
            if 0 <= other < len(lean) and other != band and max(abs(p - q) for p, q in zip(lean[other], lean[band])) < math.radians(hard):
                near.append(lean[other])
        up = sum(q[0] for q in near) / len(near) * abs(x) + sum(q[1] for q in near) / len(near) * abs(y) + (math.radians(soft) if ring == len(rings) - 1 else 0)
        return x * math.cos(up), y * math.cos(up), math.sin(up)
    for band in range(len(rings) - 1):
        verts, norms, uvs = [], [], []
        for i in range(n + 1):
            for ring in (band, band + 1):
                x, y = spots[ring][i % n][:2]
                verts.append((x * MM, y * MM, rings[ring][0] * MM))
                norms.append(normal(ring, i % n, band))
                uvs.append(((marks[i % n] + (around if i == n else 0)) / wide, 1 - rings[ring][4] / tall))
        faces = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n)]
        if flat:
            verts, norms, uvs, faces = apart(verts, uvs, faces)
        m.add(verts, norms, faces, zone, uvs=uvs)


def apart(verts, uvs, faces):
    """Ogni faccia con i suoi vertici e la sua normale: gli spigoli restano vivi."""
    vs, ns, ts, out = [], [], [], []
    for f in faces:
        p, q, r = (verts[i] for i in f[:3])
        u, v = [b - a for a, b in zip(p, q)], [b - a for a, b in zip(p, r)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        out.append([len(vs) + k for k in range(len(f))])
        vs += [verts[i] for i in f]
        ts += [uvs[i] for i in f]
        ns += [n] * len(f)
    return vs, ns, ts, out


def lid(m, ring, sheet, box, zone='label', corners=2, up=True):
    """Il sopra (o il sotto) di un anello. box: dove sta sul foglio, (x, y, larghezza, altezza); senza, è una faccia liscia."""
    z, a, b, r, _ = ring
    spots = outline(a, b, r, corners)
    points = [(x * MM, y * MM, z * MM) for x, y, *_ in spots]
    uvs = None
    if box:
        x0, y0, w, h = box
        uvs = [((x0 + (x + a) / (2 * a) * w) / sheet[0], 1 - (y0 + (b - y) / (2 * b) * h) / sheet[1]) for x, y, *_ in spots]
    order = list(range(len(points)))
    m.add(points, [(0, 0, 1 if up else -1)] * len(points), [order if up else order[::-1]], zone, uvs=uvs)


def slab(m, x0, x1, y0, y1, z0, z1, sheet, box, zone='label', side='body'):
    """Una linguetta piegata sopra un pacco: la faccia in alto è stampata, i bordi no."""
    p = [(x * MM, y * MM) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    bx, by, w, h = box
    m.add([(*q, z1 * MM) for q in p], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], zone,
          uvs=[((bx + u * w) / sheet[0], 1 - (by + (1 - v) * h) / sheet[1]) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))])
    for i, n in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
        a, b = p[i], p[(i + 1) % 4]
        m.add([(*a, z0 * MM), (*b, z0 * MM), (*b, z1 * MM), (*a, z1 * MM)], [n] * 4, [[0, 1, 2, 3]], side)


def skin(m, faces, zone='label', sheet=None, hard=40, inside=None):
    """Facce qualsiasi, in millimetri: ogni angolo è (x, y, z) e, se è stampato, (x, y) sul foglio. Le normali si calcolano da sole: due
    facce che si piegano di meno di `hard` gradi hanno il bordo morbido. `inside`: un punto dentro la forma, così ogni faccia guarda in fuori."""
    todo, around = [], {}
    spot = lambda c: tuple(round(v, 3) for v in c[:3])
    for f in faces:
        f = [c for i, c in enumerate(f) if spot(c) != spot(f[i - 1])]       # due punti insieme: la faccia ha un lato in meno
        p = [Vector(c[:3]) for c in f]
        n = sum(((p[i] - p[0]).cross(p[i + 1] - p[0]) for i in range(1, len(p) - 1)), Vector())
        if n.length < 1e-3:
            continue
        if inside is not None and n.dot(sum(p, Vector()) / len(p) - Vector(inside)) < 0:
            f, n = f[::-1], -n
        todo.append((f, n))
        for c in f:
            around.setdefault(spot(c), []).append(n)
    limit, at, verts, norms, uvs, out = math.cos(math.radians(hard)), {}, [], [], [], []
    for f, n in todo:
        face, way = [], n.normalized()
        for c in f:
            soft = sum((o for o in around[spot(c)] if o.normalized().dot(way) > limit), Vector()).normalized()
            key = (spot(c), *(round(v, 3) for v in (*soft, *c[3:])))
            if key not in at:
                at[key] = len(verts)
                verts.append(tuple(v * MM for v in c[:3]))
                norms.append(tuple(soft))
                uvs.append((c[3] / sheet[0], 1 - c[4] / sheet[1]) if sheet else None)
            face.append(at[key])
        out.append(face)
    m.add(verts, norms, out, zone, uvs=uvs)


def band(m, rings, sheet, seg=12, zone='label', hard=45):
    """Una fascia stampata attorno a una forma tonda, che si ripete due volte: si legge davanti e dietro. rings: (raggio, z, y sul foglio), dal basso."""
    wide, tall = sheet
    lean = [math.atan2(r0 - r1, z1 - z0) for (r0, z0, _), (r1, z1, _) in zip(rings, rings[1:])]
    for k, ((r0, z0, y0), (r1, z1, y1)) in enumerate(zip(rings, rings[1:])):
        verts, norms, uvs = [], [], []
        for i in range(seg + 1):
            a = 2 * math.pi * i / seg - math.pi                             # il centro del foglio cade davanti
            for r, z, y, near in ((r0, z0, y0, k - 1), (r1, z1, y1, k + 1)):
                up = lean[k] if not 0 <= near < len(lean) or abs(lean[near] - lean[k]) > math.radians(hard) else (lean[k] + lean[near]) / 2
                verts.append((r * math.cos(a) * MM, r * math.sin(a) * MM, z * MM))
                norms.append((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)))
                uvs.append((2 * i / seg, 1 - y / tall))
        m.add(verts, norms, [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(seg)], zone, uvs=uvs)


def disc(m, r, z, sheet, centre, seg=12, zone='label'):
    """Un coperchio tondo stampato: sul foglio è un cerchio grande uguale, con il centro in `centre`. Si legge stando davanti."""
    points = [(math.cos(2 * math.pi * i / seg), math.sin(2 * math.pi * i / seg)) for i in range(seg)]
    m.add([(r * x * MM, r * y * MM, z * MM) for x, y in points], [(0, 0, 1)] * seg, [list(range(seg))], zone,
          uvs=[((centre[0] + r * x) / sheet[0], 1 - (centre[1] - r * y) / sheet[1]) for x, y in points])
