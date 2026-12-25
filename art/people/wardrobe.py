"""Il guardaroba: capelli, maglie, pantaloni, scarpe (docs/tecnica/modelli.md, 8.2). Il vestito sostituisce il corpo.

Le voci, con i colori, stanno in src/shared/wardrobe.json: `first`, `second` e `third` sono i loro colori, in ordine.
"""
import math

import numpy as np
from mathutils import Vector

from people.body import head_skin
from people.piece import Piece, around, blend, path
from people.skeleton import FRONT, REST, SIDES, UP, along
from people.soft import Soft, curve, ease, relax
from style import people as S


# ---------------------------------------------------------------- maglie
def torso_skin(arms=SIDES):
    skin = Soft(S.shoulder_blend).stack(S.torso, S.torso_square)
    for s, x in arms:
        way, _ = along(x)
        r0, r1, r2 = S.sleeve
        shoulder, elbow = REST[f'arm_{s}'], REST[f'fore_{s}']
        side, high, thick = S.slope                         # dal collo la spalla scende dritta fino al braccio
        skin.cone(Vector((x * side, shoulder.y + 0.006, high)), shoulder, thick, r0 - 0.002)
        skin.cone(shoulder, elbow, r0, r1).cone(elbow, elbow + way * (S.fore + 0.06), r1, r2, blend=0.03)
    return skin


def trunk_bones(z):
    a, b = blend('hips', 'spine', ease(S.spine - 0.06, S.spine + 0.05, z)), blend('spine', 'chest', ease(S.chest - 0.06, S.chest + 0.05, z))
    return b if z > (S.spine + S.chest) / 2 else a


def fan(skin, centre, way, x, lean, turns):
    """Un anello della manica. lean: 0 verticale come il taglio della spalla, 1 di traverso al braccio. Vicino all'ascella,
    se il raggio verso il basso finisce dentro il busto, l'anello si raddrizza, e se serve si apre in fuori, finché ne esce."""
    while True:
        n = Vector((x, 0, 0)).lerp(way, lean).normalized()
        up = (UP - n * UP.dot(n)).normalized()
        try:
            return skin.exit(centre, np.array([tuple(up * math.cos(a) + FRONT * math.sin(a)) for a in turns]), far=2.2 * S.sleeve[0])
        except ValueError:
            if lean < -0.8:
                raise
            lean = lean * 0.7 if lean > 0.05 else lean - 0.1


def armpit(skin, q, way, x):
    """Un punto dell'attaccatura. Verso il basso il raggio può restare dentro il busto fino all'orlo: allora si piega in fuori, finché esce sotto l'ascella."""
    for out in (0, 0.1, 0.2, 0.3, 0.4, 0.5):
        hit = skin.exit(q, way + Vector((x * out * max(0.0, -way.z), 0, 0)))[0]
        if (Vector(hit) - q).length < 0.2:
            return hit
    raise ValueError('L’ascella non si trova: il braccio è troppo dentro il busto')


def hoodie(lod):
    """Una felpa: bordo in vita e ai polsi, cappuccio sulle spalle, tasca davanti, il girocollo di una maglietta."""
    p, skin = Piece('top_hoodie', lod), torso_skin()
    cols, up = (8, 1) if lod else (14, 2)                  # colonne attorno al busto; quanto è alta l'apertura del braccio
    rows, arm = (S.torso_far, 1) if lod else (S.torso_near, 2)
    low = rows.index('arm')
    heights = [z for z in rows if z != 'arm']
    middle = [curve([r[0] for r in sorted(S.torso)], [r[3] for r in sorted(S.torso)], np.array([z]))[0] for z in heights]
    points, at = [], {}

    def put(key, q):
        at[key] = len(points)
        points.append(np.array(q, float))
    holes = {(low + r, c % cols) for r in range(up + 1) for c in (-1, 0, 1)}
    holes |= {(r, (c + cols // 2) % cols) for r, c in holes}
    for r, (z, y) in enumerate(zip(heights, middle)):
        for c in range(cols):
            if (r, c) not in holes:
                a = 2 * math.pi * c / cols
                put((r, c), skin.exit((0, y, z), (S.torso_round * math.cos(a), math.sin(a), 0))[0])
    # L'attaccatura della manica: il taglio della spalla con un piano verticale, a `cut` dal centro.
    loop = [(up, 0), (up, -1), (1, -1), (0, -1), (0, 0), (0, 1), (1, 1), (up, 1)] if up == 2 else [(1, 0), (1, -1), (0, -1), (0, 0), (0, 1), (1, 1)]
    n = len(loop)
    turnc = [2 * math.pi * k / n for k in range(n)]
    ring_of = {}
    for s, x in SIDES:
        q = Vector((x * S.cut[0], 0, S.cut[1]))
        base = 0 if x > 0 else cols // 2
        ring = []
        for (r, c), t in zip(loop, turnc):
            c = base + c * x                                # visto da sinistra o da destra, il davanti è sempre il davanti
            put((low + r, c % cols), armpit(skin, q, UP * math.cos(t) + FRONT * math.sin(t), x))
            ring.append((low + r, c % cols))
        ring_of[s] = ring
    faces, zones = [], []
    for r in range(len(heights) - 1):
        for c in range(cols):
            f = [(r, c), (r, (c + 1) % cols), (r + 1, (c + 1) % cols), (r + 1, c)]
            if low <= r < low + up and all(q in holes for q in f):
                continue
            faces.append([at[q] for q in f])
            zones.append('second' if heights[r + 1] <= S.hem[1] + 1e-6 else 'first')
    fixed = {at[r, c] for r in range(len(heights)) for c in range(cols) if heights[r] <= S.hem[1] or r == len(heights) - 1}

    bones = {}
    for (r, c), i in at.items():
        bones[i] = trunk_bones(points[i][2])
    for s, x in SIDES:
        way, out = along(x)
        shoulder = REST[f'arm_{s}']
        for q in ring_of[s]:
            bones[at[q]] = {'chest': 0.62, f'arm_{s}': 0.38}
        last = [at[q] for q in ring_of[s]]
        steps = S.arm_far if lod else S.arm_near
        for j, (t, lean) in enumerate(steps):               # gli anelli si aprono a ventaglio attorno all'ascella
            ring = []
            for hit in fan(skin, shoulder + way * t, way, x, lean, turnc):
                points.append(hit)
                ring.append(len(points) - 1)
                k = (Vector(hit) - shoulder).dot(way)
                bones[ring[-1]] = blend(f'arm_{s}', f'fore_{s}', ease(S.upper - 0.045, S.upper + 0.045, k)) if j else {'chest': 0.2, f'arm_{s}': 0.8}
            for k in range(n):
                faces.append([last[k], last[(k + 1) % n], ring[(k + 1) % n], ring[k]])
                zones.append('first')
            last = ring
        fixed |= set(last)
        # il polsino: più stretto della manica, che gli fa una piccola piega sopra
        end, fore = shoulder + way * (S.upper + S.fore), {f'fore_{s}': 1.0}
        cuff = [(0.004, S.cuff)] if lod else [(-0.040, S.cuff + 0.002), (0.004, S.cuff), (0.004, S.cuff - 0.012)]
        for t, r in cuff:
            ring = []
            for a in turnc:
                points.append(np.array(end + way * t + (out * math.cos(a) + FRONT * math.sin(a)) * r))
                ring.append(len(points) - 1)
                bones[ring[-1]] = fore
            for k in range(n):
                faces.append([last[k], last[(k + 1) % n], ring[(k + 1) % n], ring[k]])
                zones.append('second' if t > -0.03 else 'first')
            last = ring
            fixed |= set(ring)
    smooth = [i for (r, c), i in at.items() if i not in fixed]
    points = relax(np.array(points), faces, skin, smooth, turns=4 if not lod else 1)
    p.shell(points, faces, zones, [bones[i] for i in range(len(points))], skin=skin)

    # la maglia è chiusa sopra, sotto il cappuccio, e all'orlo: altrimenti il sole ci passerebbe dentro, e nell'ombra a terra si vedrebbero dei buchi
    for r, zone, inside in ((len(heights) - 1, 'first', (0, 0, 0)), (0, 'second', (0, 0, 1))):
        p.shell([points[at[r, c]] for c in range(cols)], [tuple(range(cols))], zone, lambda q: trunk_bones(q[2]), core=inside)

    neck(p, lod)
    hood(p, lod)
    if not lod:
        pocket(p, skin)
    return p


def neck(p, lod):
    """Il girocollo chiaro della maglietta: stacca la felpa dalla pelle."""
    y, n, wide = max(S.torso)[3], 6 if lod else 8, 1.07 if lod else 1        # con sei lati soli i lati piatti sarebbero più stretti del collo
    rings = [around((0, y, z), UP, (1, 0, 0), r * wide, r * wide * 1.02, n, first=math.pi / n) for z, r in (S.collar[1:] if lod else S.collar)]
    p.loft(rings, 'third', lambda q: {'chest': 1.0}, core=(0, y, S.collar[0][0] - 0.05), smooth=50)


def hood(p, lod):
    """Il cappuccio abbassato: un collo grosso, chiuso davanti a punta, che dietro si allarga e cade sulle spalle."""
    half = [Vector(q) for q in S.hood_line]                     # dal centro del petto al centro della schiena, passando da sinistra
    line = half + [Vector((-q.x, q.y, q.z)) for q in half[-2:0:-1]] + half[:1]
    n = 6 if lod else 10
    at, dirs = path(line, n + 1)
    dirs[0] = Vector((1, 0, 0))
    back = 1 - np.abs(np.linspace(-1, 1, n + 1))               # 0 davanti, 1 dietro
    thick, tall = (curve([0, 0.5, 1], [q[k] for q in S.hood_size], back) for k in (0, 1))
    rings = [around(at[k], dirs[k], UP, tall[k], thick[k], 4 if lod else 5, 2.0, first=math.pi / 2) for k in range(n)]
    p.shell(*ring_mesh(rings), 'first', lambda q: {'chest': 1.0}, core=nearest(at), smooth=75)


def ring_mesh(rings):
    """Una ciambella: gli anelli si chiudono uno sull'altro."""
    m, n = len(rings[0]), len(rings)
    faces = [(j * m + k, j * m + (k + 1) % m, (j + 1) % n * m + (k + 1) % m, (j + 1) % n * m + k) for j in range(n) for k in range(m)]
    return np.concatenate(rings), faces


def nearest(line):
    """Il punto della linea più vicino: serve a sapere da che parte è il dentro di un tubo curvo."""
    fine = np.concatenate([np.linspace(a, b, 8, endpoint=False) for a, b in zip(line, line[1:])] + [line[-1:]])
    return lambda q: fine[np.linalg.norm(fine - np.array(q), axis=1).argmin()]


def pocket(p, skin):
    """La tasca davanti, che segue la pancia."""
    lo, hi, wide, thick = S.pocket
    rows = []
    for z, w in ((lo, wide), (lo + (hi - lo) * 0.45, wide), (hi, wide * 0.62)):
        rows.append([skin.exit((x, 0, z), FRONT)[0] for x in np.linspace(-w, w, 4)])
    patch(p, skin, np.array(rows), thick, 'first', lambda q: trunk_bones(q[2]))


def patch(p, skin, grid, thick, zone, weights):
    """Una toppa sulla pelle: la griglia si alza di `thick` e scende sui bordi, tranne quello di sotto (la prima riga), che dall'alto non si vede."""
    r, c, _ = grid.shape
    flat = grid.reshape(-1, 3)
    n = skin.slope(flat)
    points = np.concatenate([flat + n * thick, flat - n * 0.004])
    i = lambda a, b: a * c + b
    faces = [(i(a, b), i(a, b + 1), i(a + 1, b + 1), i(a + 1, b)) for a in range(r - 1) for b in range(c - 1)]
    rim = [i(0, b) for b in range(c)] + [i(a, c - 1) for a in range(1, r)] + [i(r - 1, b) for b in range(c - 2, -1, -1)] + [i(a, 0) for a in range(r - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        if max(a, b) >= c:
            faces.append((b, a, a + r * c, b + r * c))
    p.shell(points, faces, zone, weights, core=grid.mean((0, 1)) - n.mean(0) * 0.2, smooth=50)


# ---------------------------------------------------------------- pantaloni
def leg_axis(s, z):
    """Il punto dell'asse della gamba a una certa quota, e in che parte sta: sopra o sotto il ginocchio."""
    hip, knee, ankle = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
    return knee.lerp(hip, (z - knee.z) / (hip.z - knee.z)) if z > knee.z else ankle.lerp(knee, (z - ankle.z) / (knee.z - ankle.z))


def leg_bones(s, q):
    knee, hip = REST[f'shin_{s}'].z, REST[f'thigh_{s}'].z
    if q[2] < (knee + hip) / 2:
        return blend(f'shin_{s}', f'thigh_{s}', ease(knee - 0.05, knee + 0.05, q[2]))
    return blend(f'thigh_{s}', 'hips', ease(hip - 0.10, hip + 0.05, q[2])) if abs(q[0]) > 0.02 else {'hips': 1.0}


def jeans(lod):
    """Pantaloni dritti con il risvolto."""
    p, seat = Piece('pants_jeans', lod), Soft(0.03).stack(S.seat, 2.3)
    cols, rows = (8, S.seat_rows[::2]) if lod else (12, S.seat_rows)      # anche da lontano arrivano in alto quanto serve sotto la maglia
    points, bones, faces, zones, at = [], [], [], [], {}

    def put(q, bone):
        points.append(np.array(q, float))
        bones.append(bone)
        return len(points) - 1

    def band(last, ring, zone):
        for k in range(len(ring)):
            faces.append([last[k], last[(k + 1) % len(ring)], ring[(k + 1) % len(ring)], ring[k]])
            zones.append(zone)
        return ring
    for r, z in enumerate(rows):
        for c in range(cols):
            a = 2 * math.pi * c / cols
            q = seat.exit((0, 0, z), (S.torso_round * math.cos(a), math.sin(a), 0))[0]
            at[r, c] = put(q, leg_bones('l' if q[0] > 0 else 'r', q))
        if r:
            band([at[r - 1, c] for c in range(cols)], [at[r, c] for c in range(cols)], 'first')
    crotch, quarter = put((0, 0, S.crotch), {'hips': 1.0}), cols // 4
    for s, x in SIDES:
        base, side = 0 if x > 0 else cols // 2, Vector((x, 0, 0))    # ogni anello parte dal fianco e gira verso il davanti
        ring = [at[len(rows) - 1, (base - x * k) % cols] for k in range(quarter + 1)] + [crotch]
        ring += [at[len(rows) - 1, (base + x * k) % cols] for k in range(quarter, 0, -1)]
        n = len(ring)
        way = [side * math.cos(2 * math.pi * k / n) + FRONT * math.sin(2 * math.pi * k / n) for k in range(n)]
        hip, knee, ankle = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
        leg = Soft(0.04).stack(S.seat, 2.3).cone(hip, knee, S.leg[0], S.leg[1]).cone(knee, ankle, S.leg[1], S.leg[2], blend=0.03)
        for z in S.leg_far if lod else S.leg_near:
            hits = leg.exit(leg_axis(s, z), np.array([tuple(d) for d in way]), far=0.25)
            hits[:, 0] = x * np.maximum(hits[:, 0] * x, 0.004)       # le due gambe non si toccano
            ring = band(ring, [put(q, leg_bones(s, q)) for q in hits], 'first')
        top, low, wide = S.turnup                                    # il risvolto: più chiaro, appena più largo
        for z, r in ((top, wide), (low, wide)) + (() if lod else ((low, wide - 0.022),)):
            ring = band(ring, [put(leg_axis(s, z) + d * r, {f'shin_{s}': 1.0}) for d in way], 'second')

    def inside(m):
        q = leg_axis('l' if m.x > 0 else 'r', m.z)
        return (0, 0, m.z) if m.z > S.crotch + 0.01 else (q.x, q.y, m.z)
    p.shell(np.array(points), faces, zones, bones, core=inside)
    return p


# ---------------------------------------------------------------- scarpe
def sneakers(lod):
    """Scarpe basse di tela: tomaia chiara, suola spessa, un pezzo di calzino sotto il risvolto."""
    p = Piece('shoes_low', lod)
    for s, x in SIDES:
        ankle, bone = REST[f'foot_{s}'], {f'foot_{s}': 1.0}
        turned = lambda q, x=x: np.array((q[0] * math.cos(S.toes * x) - q[1] * math.sin(S.toes * x), q[0] * math.sin(S.toes * x) + q[1] * math.cos(S.toes * x), q[2]))
        place = lambda q: turned(q) + np.array((ankle.x, ankle.y, 0))
        rows = [S.shoe[i] for i in ((0, 2, 5, 7) if lod else (0, 1, 2, 3, 5, 6, 7))]
        m, base = 4 if lod else 6, S.sole - 0.004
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
        edge = 0.006
        right = [(w + edge, y) for y, w, _ in rows]
        outline = [(-a, b) for a, b in right] + right[::-1]
        outline[0] = (outline[0][0], outline[0][1] + edge)
        outline[-1] = (outline[-1][0], outline[-1][1] + edge)
        k = len(rows) - 1
        outline[k], outline[k + 1] = (outline[k][0], outline[k][1] - edge), (outline[k + 1][0], outline[k + 1][1] - edge)
        ring = lambda z, by=0.0: np.array([place((a * (1 - by), b * (1 - by) - 0.05 * by, z)) for a, b in outline])
        rings = [ring(0.0), ring(S.sole)] if lod else [ring(0.0), ring(S.sole), ring(S.sole + 0.004, 0.10)]
        p.loft(rings, 'second', lambda q: bone, ends=('flat', None), core=place((0, -0.05, S.sole / 2)), smooth=40)
        lo, hi, r = S.sock
        shin = {f'shin_{s}': 1.0}
        p.loft([around(leg_axis(s, z) if z > ankle.z else Vector((ankle.x, ankle.y, z)), UP, (1, 0, 0), r, r, 5 if lod else 7) for z in (lo, hi)], 'third',
               lambda q: shin if q[2] > (lo + hi) / 2 else bone)
    return p


# ---------------------------------------------------------------- capelli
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


def flatten(q):
    """Quanto si schiaccia un punto dei capelli sotto un cappello: la parte alta sì, i lati e la nuca no."""
    return float(ease(S.head_centre[2] + 0.05, S.crown, q[2]))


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


PIECES = (hoodie, jeans, sneakers, quiff)
