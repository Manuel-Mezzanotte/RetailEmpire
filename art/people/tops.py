"""Le maglie (docs/tecnica/modelli.md, 8.2). Il vestito sostituisce il corpo: chi ha le maniche corte porta con sé le braccia nude."""
import math

import numpy as np
from mathutils import Vector

from people.piece import Piece, around, blend, path
from people.skeleton import FRONT, REST, SIDES, UP, along
from people.soft import Soft, curve, ease, relax
from style import people as S


def torso_skin(torso=S.torso, sleeve=S.sleeve):
    """Il busto con le maniche aperte, come una pelle sola: le fette del busto e i raggi della manica a spalla, gomito e polso."""
    skin = Soft(S.shoulder_blend).stack(torso, S.torso_square)
    for s, x in SIDES:
        way, _ = along(x)
        r0, r1, r2 = sleeve
        shoulder, elbow = REST[f'arm_{s}'], REST[f'fore_{s}']
        side, high, thick = S.slope                         # dal collo la spalla scende dritta fino al braccio
        skin.cone(Vector((x * side, shoulder.y + 0.006, high)), shoulder, thick, r0 - 0.002)
        skin.cone(shoulder, elbow, r0, r1).cone(elbow, elbow + way * (S.fore + 0.06), r1, r2, blend=0.03)
    return skin


def trunk_bones(z):
    a, b = blend('hips', 'spine', ease(S.spine - 0.06, S.spine + 0.05, z)), blend('spine', 'chest', ease(S.chest - 0.06, S.chest + 0.05, z))
    return b if z > (S.spine + S.chest) / 2 else a


def trunk_bones_at(q):
    return trunk_bones(q[2])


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


def trunk(p, lod, torso=S.torso, rows=None, sleeve=S.sleeve, short=None, paint=lambda z0, z1, front: 'first', arm=lambda k: 'first', cuff='second', gap=None, over=None, push=0.0, ribs=False, follow=trunk_bones_at):
    """Il busto e le maniche di una maglia. Rende la pelle morbida su cui poggiano tasche, bottoni e cerniere.

    torso: le sue fette. rows: le quote delle righe, con 'arm' dove comincia l'apertura del braccio. short: dove finisce la manica corta, lungo il
    braccio; sotto resta il braccio nudo. paint(z0, z1, front): il colore di una fascia del busto; front vale per la striscia in mezzo al petto, larga
    due volte `gap`. arm(k): il colore della manica a una distanza dalla spalla. over: i raggi di una manica più sottile che esce da sotto (gilet). push: di quanto comincia più in fuori la manica
    di un busto largo. ribs: le righe del busto restano dove sono, con lo spigolo vivo (trapunte). follow: che ossa segue un punto del busto."""
    skin, plain = torso_skin(torso, sleeve), Soft(S.shoulder_blend).stack(torso, S.torso_square)
    under = skin if over is None else torso_skin(torso, over)
    cols, up = (8, 1) if lod else (14, 2)                   # colonne attorno al busto; quanto è alta l'apertura del braccio
    rows = rows or (S.torso_far if lod else S.torso_near)
    low = rows.index('arm')
    heights = [z for z in rows if z != 'arm']
    middle = [curve([r[0] for r in sorted(torso)], [r[3] for r in sorted(torso)], np.array([z]))[0] for z in heights]
    points, at = [], {}

    def put(key, q):
        at[key] = len(points)
        points.append(np.array(q, float))
    holes = {(low + r, c % cols) for r in range(up + 1) for c in (-1, 0, 1)}
    holes |= {(r, (c + cols // 2) % cols) for r, c in holes}
    middles = () if gap is None or lod else (cols * 3 // 4, cols * 3 // 4 + 1)    # le due colonne ai lati del centro del petto
    for r, (z, y) in enumerate(zip(heights, middle)):
        for c in range(cols):
            if c in middles:
                put((r, c), skin.exit((gap * (1 if c == middles[1] else -1), y, z), FRONT)[0])
            elif (r, c) not in holes:
                a, o = 2 * math.pi * c / cols, np.array((0, y, z))
                way = (S.torso_round * math.cos(a), math.sin(a), 0)
                hit, side = skin.exit(o, way)[0], plain.exit(o, way)[0]
                # sotto l'ascella di un busto largo il raggio passerebbe dentro la manica, fino al suo lato di fuori: lì vale il busto da solo
                put((r, c), hit if np.linalg.norm(hit - o) < np.linalg.norm(side - o) + 0.03 else side)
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
            zones.append(paint(heights[r], heights[r + 1], c == cols * 3 // 4 if gap is not None and not lod else False))
    body = len(faces)
    fixed = {at[r, c] for r in range(len(heights)) for c in range(cols) if heights[r] <= S.hem[1] or r == len(heights) - 1 or c in middles}

    bones = {}
    for (r, c), i in at.items():
        bones[i] = follow(points[i])

    cuffs = []

    def band(last, ring, zone):
        for k in range(n):
            faces.append([last[k], last[(k + 1) % n], ring[(k + 1) % n], ring[k]])
            zones.append(zone)
        return ring
    for s, x in SIDES:
        way, out = along(x)
        shoulder = REST[f'arm_{s}']
        bend = lambda q: blend(f'arm_{s}', f'fore_{s}', ease(S.upper - 0.045, S.upper + 0.045, (Vector(q) - shoulder).dot(way)))
        for q in ring_of[s]:
            bones[at[q]] = {'chest': 0.62, f'arm_{s}': 0.38}

        def add(hits, bone):
            ring = []
            for hit in hits:
                points.append(np.array(hit, float))
                ring.append(len(points) - 1)
                bones[ring[-1]] = bone(hit)
            return ring
        last, near = [at[q] for q in ring_of[s]], {'chest': 0.2, f'arm_{s}': 0.8}
        steps = [(t + push * (1 - t / 0.262), lean) for t, lean in (S.arm_far if lod else S.arm_near) if short is None or t < short - 0.02] + ([] if short is None else [(short, 1.0)])
        if over is not None and not lod:
            steps = steps[:1] + steps[2:]                   # al posto del secondo anello c'è il bordo del gilet
        for j, (t, lean) in enumerate(steps):               # gli anelli si aprono a ventaglio attorno all'ascella
            hits = fan(skin if j == 0 else under, shoulder + way * t, way, x, lean, turnc)
            last = band(last, add(hits, bend if j else lambda q: near), arm(t))
            if j == 0 and over is not None and not lod:     # il bordo del gilet: gira verso il dentro, e da lì esce la manica
                last = band(last, add(np.mean(hits, 0) + (np.array(hits) - np.mean(hits, 0)) * 0.84, lambda q: near), arm(t))
        fixed |= set(last)
        if short is None:
            # il polsino: più stretto della manica, che gli fa una piccola piega sopra
            end, fore = shoulder + way * (S.upper + S.fore), {f'fore_{s}': 1.0}
            for t, r in [(0.004, S.cuff)] if lod else [(-0.040, S.cuff + 0.002), (0.004, S.cuff)]:
                ring = add([np.array(end + way * t + (out * math.cos(a) + FRONT * math.sin(a)) * r) for a in turnc], lambda q: fore)
                last = band(last, ring, cuff if t > -0.03 else arm(S.upper + S.fore))
                fixed |= set(ring)
        else:
            bare_arm(p, s, x, short)
        if short is not None or not lod:                    # attorno al polso, o al braccio nudo, la manica è chiusa
            cuffs.append((last, way))
    if ribs:
        fixed |= {i for (r, c), i in at.items() if r < low}
    free = [i for i in at.values() if i not in fixed]
    points = relax(np.array(points), faces, skin, free, turns=4 if not lod else 1)
    p.shell(points, faces, zones, [bones[i] for i in range(len(points))], skin=skin, smooth=[24 if ribs and k < body else 62 for k in range(len(faces))])

    for ring, way in cuffs:
        p.plug([points[i] for i in ring], cuff, [bones[i] for i in ring], up=-way)

    # la maglia è chiusa sopra, sotto il collo, e all'orlo: altrimenti il sole ci passerebbe dentro, e nell'ombra a terra si vedrebbero dei buchi
    for r, zone, inside in ((len(heights) - 1, 'first', (0, 0, 0)), (0, paint(heights[0], heights[1], False), (0, 0, 1))):
        p.shell([points[at[r, c]] for c in range(cols)], [tuple(range(cols))], zone, follow, core=inside)
    return skin


def bare_arm(p, s, x, start):
    """Il braccio nudo, da dentro la manica corta fino alla mano."""
    way, _ = along(x)
    shoulder, long = REST[f'arm_{s}'], S.upper + S.fore
    rows = [(start - 0.020, 0.0470), (S.upper + 0.010, 0.0450), (long + 0.004, 0.0310)] if p.lod else \
        [(start - 0.020, 0.0460), (S.upper - 0.020, 0.0460), (S.upper + 0.020, 0.0450), (S.upper + 0.070, 0.0430), (long + 0.004, 0.0310)]
    rings = [around(shoulder + way * t, way, FRONT, r, r, 5 if p.lod else 7) for t, r in rows]
    p.loft(rings, 'skin', lambda q: blend(f'arm_{s}', f'fore_{s}', ease(S.upper - 0.045, S.upper + 0.045, (Vector(q) - shoulder).dot(way))),
           core=nearest(np.array([tuple(shoulder + way * t) for t, _ in rows])))


def hoodie(lod):
    """Una felpa: bordo in vita e ai polsi, cappuccio sulle spalle, tasca davanti, il girocollo di una maglietta."""
    p = Piece('top_hoodie', lod)
    skin = trunk(p, lod, paint=lambda z0, z1, front: 'second' if z1 <= S.hem[1] + 1e-6 else 'first')
    neck(p, lod)
    hood(p, lod)
    if not lod:
        pocket(p, skin)
    return p


# Il busto di chi non ha un elastico in vita: scende dritto. Dalle spalle in su è quello della felpa.
STRAIGHT = [(0.480, 0.178, 0.153, 0.002), (0.555, 0.179, 0.155, 0.002), (0.655, 0.180, 0.163, -0.004), (0.740, 0.177, 0.166, -0.008)] + [r for r in S.torso if r[0] > 0.8]


def tee(lod):
    """Una maglietta a maniche corte, con una fascia di un altro colore sul petto."""
    p = Piece('top_tee', lod)
    rows = [0.535, 0.728, 'arm', 0.832, 0.956, 1.036] if lod else [0.535, 0.640, 0.728, 'arm', 0.824, 0.888, 0.956, 1.036]
    trunk(p, lod, STRAIGHT, rows, (0.060, 0.064, 0.066), short=0.134, paint=lambda z0, z1, front: 'third' if 0.70 < z0 < 0.75 else 'first')
    collar_band(p, lod, 'second')
    return p


def sweater(lod):
    """Un maglione a righe larghe, con il collo alto arrotolato."""
    p = Piece('top_sweater', lod)
    rows = [0.548, 0.600, 0.690, 0.735, 'arm', 0.832, 0.956, 1.036] if lod else [0.548, 0.600, 0.655, 0.735, 'arm', 0.824, 0.888, 0.956, 1.036]
    stripe = lambda z0, z1, front: 'second' if z0 < 0.55 else 'third' if (0.65 < z0 < 0.70 or 0.82 < z0 < 0.84) else 'first'
    trunk(p, lod, rows=rows, sleeve=(0.062, 0.066, 0.068), paint=stripe, arm=lambda k: 'third' if 0.12 < k < 0.17 or 0.25 < k < 0.27 else 'first')
    roll(p, lod, 'second')
    return p


def shirt(lod):
    """Una camicia: colletto, abbottonatura, taschino."""
    p = Piece('top_shirt', lod)
    rows = [0.520, 0.640, 0.728, 'arm', 0.832, 0.956, 1.018] if lod else [0.520, 0.600, 0.668, 0.742, 'arm', 0.824, 0.888, 0.956, 1.018]
    skin = trunk(p, lod, STRAIGHT, rows, (0.060, 0.061, 0.062))
    collar_flaps(p, lod, skin, 'second')
    strip(p, skin, 0.0, 0.021, [0.522, 0.640, 0.728, 1.000] if lod else [0.522, 0.600, 0.668, 0.742, 0.88, 0.975], 0.007, 'second')
    if not lod:
        for z in (0.61, 0.73, 0.85):
            button(p, skin, (0, z), 0.011, 0.012, 'third')
        flat_pocket(p, skin, 0.085, 0.790, 0.036, 0.062, 'second')
    return p


def jacket(lod):
    """Un giubbotto aperto sopra una maglietta."""
    p = Piece('top_jacket', lod)
    wide = [(z, w + 0.010, d + 0.010, y) if z < 0.8 else (z, w + 0.006, d + 0.006, y) for z, w, d, y in S.torso]
    skin = trunk(p, lod, wide, sleeve=(0.064, 0.066, 0.069), paint=lambda z0, z1, front: 'third' if front else 'second' if z1 <= S.hem[1] + 1e-6 else 'first', gap=0.048, push=0.012)
    if lod:                                                 # da lontano si vede solo la striscia chiara della maglietta
        strip(p, skin, 0.0, 0.046, [0.557, 0.730, 1.024], 0.008, 'third')
    for x in () if lod else (-1, 1):
        strip(p, skin, 0.054 * x, 0.014, [0.557, 0.612, 0.668, 0.742, 0.86, 1.024], 0.013, 'second')
    neck(p, 1)
    stand(p, lod, 'second', 0.050)
    return p


def vest(lod):
    """Un gilet imbottito sopra una maglia: le trapunte sono righe orizzontali che si gonfiano."""
    p = Piece('top_vest', lod)
    # Le trapunte si gonfiano davanti e dietro. Di lato il gilet è liscio e stretto: lì pende il braccio, che è di un altro colore, e se entrasse nelle
    # trapunte se ne vedrebbe il bordo a zigzag.
    puffy = [(0.500, 0.160, 0.142, 0.002), (0.545, 0.166, 0.152, 0.002), (0.580, 0.170, 0.178, 0.000), (0.625, 0.168, 0.164, -0.003), (0.665, 0.170, 0.196, -0.007), (0.710, 0.166, 0.180, -0.009),
             (0.752, 0.164, 0.198, -0.010), (0.800, 0.158, 0.164, -0.005)] + [r for r in S.torso if r[0] > 0.9]
    rows = [0.545, 0.580, 0.665, 0.752, 'arm', 0.832, 0.956, 1.036] if lod else [0.545, 0.580, 0.625, 0.665, 0.710, 0.752, 'arm', 0.812, 0.888, 0.956, 1.036]
    skin = trunk(p, lod, puffy, rows, sleeve=(0.070, 0.066, 0.066), over=(0.056, 0.058, 0.061), arm=lambda k: 'first' if k < 0.10 and not lod else 'second', push=0.010, ribs=True)
    if not lod:
        strip(p, skin, 0.0, 0.012, [0.550, 0.580, 0.665, 0.752, 0.830, 1.020], 0.013, 'third', deep=0.034)        # poggia sul dorso delle trapunte, e i bordi riempiono gli incavi
    stand(p, lod, 'first', 0.0, 8)
    return p


# Il cardigan di un anziano: la schiena è tonda in alto, e fa sembrare curvo chi lo porta (AS-84). Davanti e ai fianchi è quello di una camicia.
ROUND = [(0.480, 0.196, 0.172, 0.002), (0.555, 0.190, 0.166, 0.002), (0.655, 0.186, 0.172, 0.003), (0.740, 0.184, 0.182, 0.010), (0.840, 0.166, 0.182, 0.030), (0.910, 0.142, 0.168, 0.042), (0.975, 0.121, 0.142, 0.042),
         (1.036, 0.110, 0.114, 0.028), (1.085, 0.096, 0.100, 0.016)]


def cardigan(lod):
    """Un cardigan con lo scollo a V sopra una camicia, e la schiena tonda: è solo per i clienti anziani. `second` sono i bordi, `third` la camicia."""
    p = Piece('top_cardigan', lod)
    rows = [0.520, 0.572, 0.728, 'arm', 0.832, 0.956, 1.036] if lod else [0.520, 0.572, 0.706, 'arm', 0.824, 0.888, 0.956, 1.036]
    skin = trunk(p, lod, ROUND, rows, (0.062, 0.064, 0.066), paint=lambda z0, z1, front: 'second' if z1 < 0.58 else 'first')
    line = lambda x: [((0.0, 0, 0.538), FRONT), ((0.0, 0, 0.66), FRONT), ((0.0, 0, 0.78), FRONT), ((x * 0.004, 0, 0.865), FRONT), ((x * 0.050, 0, 0.945), FRONT), ((x * 0.078, 0, 1.010), FRONT)]
    # nello scollo si vede la camicia: un triangolo, che i due bordi coprono ai lati
    grid = np.array([[skin.exit((side * wide, 0, z), FRONT)[0] for side in (-1, 0, 1)] for z, wide in ((0.872, 0.004), (0.912, 0.026), (0.955, 0.050), (1.036, 0.078))])
    patch(p, skin, grid, 0.006, 'third', lambda q: trunk_bones(q[2]))
    for x in (-1, 1):
        ribbon(p, skin, line(x)[3 if x < 0 else 0:], 0.019, 0.019, 'second', (3 if x < 0 else 5) if lod else (4 if x < 0 else 8))
    if not lod:
        for z in (0.60, 0.70, 0.80):
            button(p, skin, (0, z), 0.012, 0.024, 'third')
        for x in (-1, 1):
            flat_pocket(p, skin, 0.100 * x, 0.590, 0.040, 0.070, 'first')
    collar_flaps(p, 1, skin, 'third')
    return p


def ribbon(p, skin, spots, wide, thick, zone, n):
    """Un bordo che segue una linea sul petto: scollo di un cardigan, risvolto di un cappotto. spots: raggi da dentro il busto."""
    at, dirs = path([skin.exit(o, d)[0] for o, d in spots], n)
    at = skin.snap(at)
    grid = []
    for q, way, out in zip(at, dirs, skin.slope(at)):
        side = np.cross(way, out)
        side /= np.linalg.norm(side)
        grid.append([q + side * wide, q - side * wide])
    grid = np.array(grid)
    if np.cross(dirs[0], skin.slope(at[:1])[0])[0] > 0:
        grid = grid[:, ::-1]
    patch(p, skin, grid, thick, zone, lambda q: trunk_bones(q[2]))


# Il cappotto: cade dritto dalle spalle e si apre fino al ginocchio, largo quanto basta a chi cammina.
COAT = [(0.350, 0.226, 0.204, 0.000), (0.450, 0.210, 0.188, 0.000), (0.555, 0.194, 0.172, 0.000), (0.655, 0.187, 0.170, -0.004), (0.740, 0.183, 0.172, -0.008), (0.840, 0.169, 0.162, -0.002), (0.910, 0.144, 0.144, 0.004),
        (0.975, 0.124, 0.124, 0.010), (1.036, 0.113, 0.109, 0.012), (1.085, 0.098, 0.101, 0.012)]


def hem_bones(q):
    """La stoffa sotto i fianchi: come quella di una gonna segue un po' la gamba dalla sua parte, di più davanti."""
    if q[2] > 0.60:
        return trunk_bones(q[2])
    ahead = -q[1] / math.hypot(q[0], q[1])
    share = (0.45 + (0.43 if ahead > 0 else 0.12) * ahead) * (0.62 + 0.38 * float(ease(0.0, 0.07, abs(q[0]))))
    return blend('hips', 'thigh_l' if q[0] > 0 else 'thigh_r', share * float(ease(0.600, 0.420, q[2])))


def coat(lod):
    """Un cappotto elegante fino al ginocchio, chiuso, con i risvolti, la cintura e una sciarpa. `second` sono risvolti, cintura e polsi, `third` sciarpa e bottoni."""
    p = Piece('top_coat', lod)
    p.hangs = True
    rows = [0.352, 0.600, 'arm', 0.832, 0.956, 1.036] if lod else [0.352, 0.470, 0.590, 0.700, 'arm', 0.824, 0.888, 0.956, 1.036]
    skin = trunk(p, lod, COAT, rows, (0.064, 0.066, 0.069), push=0.008, follow=hem_bones)
    # la cintura: un anello in vita
    n = 6 if lod else 12
    hits = [skin.exit((0, 0, z), (S.torso_round * math.cos(a), math.sin(a), 0))[0] for z in (0.628, 0.668) for a in (2 * math.pi * k / n for k in range(n))]
    low, top = np.array(hits[:n]), np.array(hits[n:])
    grow = lambda ring, by: np.array([q + np.array((q[0], q[1], 0)) / math.hypot(q[0], q[1]) * by for q in ring])
    p.loft([grow(low, -0.004), grow(low, 0.011), grow(top, 0.011), grow(top, -0.004)], 'second', lambda q: trunk_bones(q[2]), core=lambda m: (m.x * 0.965, m.y * 0.965, 0.648), smooth=50)
    for x in (-1, 1):
        ribbon(p, skin, [((x * 0.012, 0, 0.795), FRONT), ((x * 0.046, 0, 0.885), FRONT), ((x * 0.084, 0, 0.985), FRONT)], 0.034, 0.013, 'second', 2 if lod else 4)
    if not lod:
        for x in (-1, 1):
            button(p, skin, (x * 0.052, 0.535), 0.014, 0.013, 'third')
    roll(p, lod, 'third')
    return p


def neck(p, lod):
    """Il girocollo chiaro della maglietta: stacca la felpa dalla pelle."""
    y, n, wide = max(S.torso)[3], 6 if lod else 8, 1.07 if lod else 1        # con sei lati soli i lati piatti sarebbero più stretti del collo
    rings = [around((0, y, z), UP, (1, 0, 0), r * wide, r * wide * 1.02, n, first=math.pi / n) for z, r in (S.collar[1:] if lod else S.collar)]
    p.loft(rings, 'third', lambda q: {'chest': 1.0}, core=(0, y, S.collar[0][0] - 0.05), smooth=50)


def hood(p, lod):
    """Il cappuccio abbassato: un collo grosso, chiuso davanti a punta, che dietro si allarga e cade sulle spalle."""
    n = 6 if lod else 10
    at, dirs = ring_line(S.hood_line, n)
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


def patch(p, skin, grid, thick, zone, weights, deep=0.004):
    """Una toppa sulla pelle: la griglia si alza di `thick` e scende sui bordi, tranne quello di sotto (la prima riga), che dall'alto non si vede.
    Da lontano i bordi non si fanno. deep: fin dove scendono sotto la pelle."""
    r, c, _ = grid.shape
    flat = grid.reshape(-1, 3)
    n = skin.slope(flat)
    points = np.concatenate([flat + n * thick, flat - n * deep])
    i = lambda a, b: a * c + b
    faces = [(i(a, b), i(a, b + 1), i(a + 1, b + 1), i(a + 1, b)) for a in range(r - 1) for b in range(c - 1)]
    rim = [i(0, b) for b in range(c)] + [i(a, c - 1) for a in range(1, r)] + [i(r - 1, b) for b in range(c - 2, -1, -1)] + [i(a, 0) for a in range(r - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        if max(a, b) >= c and not p.lod:
            faces.append((b, a, a + r * c, b + r * c))
    p.shell(points, faces, zone, weights, core=grid.mean((0, 1)) - n.mean(0) * 0.2, smooth=50)


def strip(p, skin, x, wide, heights, thick, zone, deep=0.004):
    """Una striscia verticale sul petto: abbottonatura, cerniera, bordo di un giubbotto. Va dall'orlo al collo, con una riga dove ce l'ha il busto:
    se no, su chi ha la pancia, la stoffa le passerebbe davanti."""
    grid = np.array([[skin.exit((x + side * wide, 0, z), FRONT)[0] for side in (-1, 1)] for z in heights])
    patch(p, skin, grid, thick, zone, lambda q: trunk_bones(q[2]), deep)


def flat_pocket(p, skin, x, z, wide, tall, zone):
    """Un taschino sul petto."""
    grid = np.array([[skin.exit((x + side * wide, 0, h), FRONT)[0] for side in (-1, 1)] for h in (z, z + tall)])
    patch(p, skin, grid, 0.006, zone, lambda q: trunk_bones(q[2]))


def button(p, skin, at, size, thick, zone):
    """Un bottone, sopra l'abbottonatura."""
    x, z = at
    q = skin.exit((x, 0, z), FRONT)[0]
    way = Vector(skin.slope(q)[0])
    rings = [around(Vector(q) + way * t, way, (1, 0, 0), size, size, 5) for t in (0.0, thick)]
    p.loft(rings, zone, lambda _: trunk_bones(z), ends=(None, 'flat'), core=q, smooth=30)


# ---------------------------------------------------------------- colli
def ring_line(points, n):
    """Una linea chiusa attorno al collo, data per metà: dal centro del petto al centro della schiena, passando da sinistra."""
    half = [Vector(q) for q in points]
    line = half + [Vector((-q.x, q.y, q.z)) for q in half[-2:0:-1]] + half[:1]
    at, dirs = path(line, n + 1)
    dirs[0] = Vector((1, 0, 0))
    return at, dirs


def collar_band(p, lod, zone):
    """Il bordo di una maglietta: un anello basso attorno al collo."""
    n = 8 if lod else 12
    at, dirs = ring_line([(0, -0.098, 1.026), (0.072, -0.070, 1.036), (0.100, 0.010, 1.048), (0.066, 0.088, 1.054), (0, 0.112, 1.056)], n)
    rings = [around(at[k], dirs[k], UP, 0.017, 0.015, 4, 2.0, first=math.pi / 4) for k in range(n)]
    p.shell(*ring_mesh(rings), zone, lambda q: {'chest': 1.0}, core=nearest(at), smooth=75)


def roll(p, lod, zone):
    """Il collo alto arrotolato di un maglione."""
    n = 6 if lod else 12
    at, dirs = ring_line([(0, -0.092, 1.046), (0.070, -0.064, 1.050), (0.098, 0.012, 1.058), (0.066, 0.086, 1.064), (0, 0.108, 1.066)], n)
    rings = [around(at[k], dirs[k], UP, 0.034, 0.026, 4 if lod else 6, 2.2, first=0.0 if lod else math.pi / 6) for k in range(n)]
    p.shell(*ring_mesh(rings), zone, lambda q: {'chest': 1.0}, core=nearest(at), smooth=80)


def stand(p, lod, zone, gap, n=10):
    """Un colletto in piedi, che davanti può restare aperto di `gap` per parte."""
    half = [Vector(q) for q in ((max(gap, 0.002), -0.120, 1.030), (0.092, -0.078, 1.046), (0.122, 0.014, 1.060), (0.080, 0.100, 1.068), (0, 0.130, 1.070))]
    line = half + [Vector((-q.x, q.y, q.z)) for q in half[-2::-1]]
    at, dirs = path(line, 5 if lod else n)
    rings = [around(a, d, UP, 0.044, 0.019, 4, 2.0, first=math.pi / 4) for a, d in zip(at, dirs)]
    p.loft(rings, zone, lambda q: {'chest': 1.0}, ends=('flat', 'flat'), core=nearest(at), smooth=70)


def collar_flaps(p, lod, skin, zone):
    """Il colletto di una camicia: due falde che partono dietro il collo, si appoggiano alle spalle e davanti finiscono a punta."""
    sides = (8, 34, 95, 180) if lod else (8, 32, 62, 100, 140, 180)
    axis, up = np.array((0, 0.010, 0)), np.array((0, 0, 1.0))

    def rest(b, way):
        """Dove poggia l'orlo della falda: davanti e dietro contro il petto e la schiena, ai lati sopra la spalla."""
        if b < 45 or b > 130:
            z = curve([8, 32, 45, 130, 180], [1.002, 0.955, 0.990, 1.022, 1.026], np.array([b]))[0]
            return skin.exit(axis + up * z, way)[0] + way * 0.013
        return skin.exit(axis + up * 0.930 + way * 0.130, up)[0] + up * 0.012
    for x in (-1, 1):
        top, low, inner = [], [], []
        for b in sides:                                     # 0 davanti, 180 dietro
            a = math.radians(b)
            way = np.array((x * math.sin(a), -math.cos(a), 0))
            top.append(axis + way * 0.093 + up * curve([8, 40, 100, 180], [1.028, 1.050, 1.066, 1.074], np.array([b]))[0])
            low.append(rest(b, way))
            inner.append(low[-1] - way * 0.012 - up * 0.010)
        fold = [(t * 0.45 + l * 0.55) + up * 0.011 for t, l in zip(top, low)]
        n, points = len(sides), np.array(top + fold + low + inner)
        faces = [(j * n + k, j * n + k + 1, (j + 1) * n + k + 1, (j + 1) * n + k) for j in range(3) for k in range(n - 1)] + [(0, n, 2 * n, 3 * n)]
        p.shell(points, faces, zone, lambda q: {'chest': 1.0}, core=lambda m: (0, 0.010, m.z - 0.06), smooth=55)
