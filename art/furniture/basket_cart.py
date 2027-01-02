"""Cestini e carrelli da prendere (kit-basket-cart): 175, 176, 182. Sono gli stessi che portano i clienti (people/carried.py), vuoti e infilati."""
import math

from mathutils import Vector

from kit import rounded
from people.carried import decal, outline, rod, tub
from people.piece import INDEX, Piece
from style import fixtures as S, people as P

READY = ['175', '176', '182']
DARK, FRAME, PALE = '#2f3a3d', '#4b5558', '#e9ece8'      # gli stessi di src/world/bag.ts: manici dei cestini, telaio e vasca dei carrelli
PITCH = 0.090                                   # di quanto sale ogni cestino infilato in un altro: le pareti si stringono, e qui si toccano appena
HOLD = dict(weights=None)


def basket_cart(m, item):
    m.define_zone('structure', paint=True, rough=0.45)
    m.define_zone('handles', DARK, paint=True, rough=0.5)
    m.define_zone('tubs', 'main', rough=0.45)
    m.define_zone('discs', 'second', rough=0.5)
    m.define_zone('foot', DARK, rough=0.8)
    {'175': stand, '182': steps, '176': rolling}[item.code](m, item)
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0))


def put(m, piece, zones, at, spin=0, scale=1.0):
    """Mette nel modello un pezzo fatto con i mattoni delle persone. zones: come si chiamano qui le sue tre zone."""
    names, c, s = dict(zip(('first', 'second', 'third'), zones)), math.cos(math.radians(spin)), math.sin(math.radians(spin))
    turn = lambda q: (q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2])
    for zone, name in names.items():
        faces = [f for f in piece.faces if piece.zone[f[0]] == INDEX[zone]]
        if faces:
            used = sorted({i for f in faces for i in f})
            new = {old: i for i, old in enumerate(used)}
            m.add([tuple(a + b * scale for a, b in zip(at, turn(piece.v[i]))) for i in used], [turn(piece.n[i]) for i in used], [tuple(new[i] for i in f) for f in faces], name)


# ---------------------------------------------------------------- i cestini
BASKET = ('tubs', 'discs', 'handles')


def shape_of(high=0.0):
    """Il contorno del cestino a una quota sotto il bordo: quello di `carried.basket`, con il centro del bordo nell'origine."""
    q = P.basket
    (w, l), (wb, lb), t = q['rim'], q['base'], high / q['high']
    a, b = l / 2 + (lb - l) / 2 * t, w / 2 + (wb - w) / 2 * t
    return (a, b, -high), (-a, b, -high)


def handle(m, at, up):
    """Il manico di un cestino, con il centro del bordo in `at`. Dritto è quello di `carried.basket`, senza la piega che gli dà la gamba; piegato gli
    gira attorno al bordo, sul davanti."""
    l, top = P.basket['rim'][1], P.basket['strap'] - 0.032
    if up:
        half = [(-l / 2 - 0.008, 0, -0.030), (-l / 2 + 0.008, 0, 0.050), (-l / 2 + 0.060, 0, top * 0.94), (-0.070, 0, top)]
    else:
        half = [(-l / 2 - 0.016, 0, -0.014), (-l / 2 - 0.014, -0.100, 0.010), (-l / 2 + 0.040, -0.142, 0.014)]
    line = half + [(-x, y, z) for x, y, z in half[::-1]]
    m.tube([tuple(a + b for a, b in zip(at, q)) for q in line], 0.0125, 'handles', 6 if up else 4)


def full(lod):
    """Il cestino in cima alla pila, intero."""
    p = Piece('basket', lod)
    low, top = tub(p, shape_of(), shape_of(P.basket['high']), 0.045, 0.012, (0.011, 0.026, 'first'), HOLD)
    marks(p, low, top)
    return p


def marks(p, low, top):
    """Le fessure e il disco del lato davanti. Dall'altro lato c'è lo schienale."""
    wall = low[6], low[5], top[5], top[6]
    decal(p, *wall, 0.5, 0.46, P.basket['disc'], 'second', HOLD, m=14)
    for u in (0.06, 0.20, 0.80, 0.94):
        decal(p, *wall, u, 0.46, (0.026, 0.082), 'third', HOLD)


def nested(lod, last):
    """Un cestino con dentro gli altri: si vedono solo le pareti di fuori e il bordo. last: quello in fondo alla pila, che si vede fino a terra."""
    p, q = Piece('nested', lod), P.basket
    high = q['high'] if last else PITCH + 0.024
    low, top = outline(*shape_of(high), 0.045 - 0.009 * high / q['high']), outline(*shape_of(), 0.045)
    n, edge, inner = len(top), outline(*shape_of(), 0.045, -0.011), outline(*shape_of(), 0.045, 0.016)      # il bordo entra un filo nella parete di quello dentro
    walls = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    p.shell(low + top, walls + ([tuple(range(n))[::-1]] if last else []), 'first', core=Vector((0, 0, -high / 2)), smooth=35, **HOLD)
    down = Vector((0, 0, 0.026))
    p.loft([[v - down for v in edge], edge, inner], 'first', core=lambda c: Vector((c.x * 0.94, c.y * 0.94, -0.012)), smooth=35, **HOLD)
    p.loft([[v - down for v in top], [v - down for v in edge]], 'first', core=lambda c: c + Vector((0, 0, 1)), **HOLD)      # chiuso anche sotto: se no ci passa il sole
    if last:
        marks(p, low, top)
    return p


def stack(m, at, count):
    """Una pila di cestini, con il lato lungo verso chi arriva. at: dove poggia."""
    rim = at[2] + P.basket['high']
    if m.lod:
        return far_stack(m, at, count)
    for k in range(count):
        here = (at[0], at[1], rim + k * PITCH)
        put(m, full(0) if k == count - 1 else nested(0, k == 0), BASKET, here, 90)
        handle(m, here, k == count - 1)


def far_stack(m, at, count):
    """Da lontano una pila è un pezzo solo, con i manici piegati davanti che fanno le righe."""
    p, high = Piece('stack', 1), P.basket['high']
    top = high + (count - 1) * PITCH
    corner = lambda a, b, z: [Vector((x, y, z)) for x, y in ((b, a), (b, -a), (-b, -a), (-b, a))]
    (a, b, _), (a1, b1, _) = shape_of(high)[0], shape_of()[0]
    walls = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
    first, edge, inner, bed = corner(a, b, 0), corner(a1 + 0.011, b1 + 0.011, top), corner(a1 - 0.012, b1 - 0.012, top), corner(a - 0.012, b - 0.012, top - high + 0.012)
    p.shell(first + edge, walls, 'first', core=Vector((0, 0, top / 2)), smooth=20, **HOLD)
    p.shell(edge + inner, walls, 'first', core=Vector((0, 0, -9)), smooth=20, **HOLD)
    p.shell(inner + bed, walls, 'first', core=lambda c: Vector((c.x * 2, c.y * 2, c.z)), smooth=20, **HOLD)
    p.shell(bed, [(0, 1, 2, 3)], 'first', core=Vector((0, 0, -9)), **HOLD)
    wall = first[3], first[2], edge[2], edge[3]
    decal(p, *wall, 0.5, 0.080 / top, P.basket['disc'], 'second', HOLD, m=6)
    for k in range(count - 1):                                          # una riga scura sopra ogni bordo
        z = high + k * PITCH + 0.012
        x = b + (b1 + 0.011 - b) * z / top
        p.shell([Vector((-x - d, y * 0.19, z + e)) for d, e in ((0.004, -0.014), (0.014, 0.014)) for y in (-1, 1)], [(0, 1, 3, 2)], 'third', core=Vector((0, 0, z)), **HOLD)
    rod(p, [(0, y, top + z) for y, z in ((a1, 0), (0.13, 0.110), (-0.13, 0.110), (-a1, 0))], 0.015, 'third', HOLD, 3, ends=(None, None))
    put(m, p, BASKET, at, 90)


def base(m, w, front, high, back):
    """Il ripiano basso su cui poggiano le pile: largo quanto la casella, contro lo schienale."""
    m.box((0, (front + 0.030 + back) / 2, 0.015), (w - 0.0054, back - front - 0.030, 0.030), 'foot', ch=0.003, skip=('-z', '+z', '+y'))
    m.box((0, (front + back) / 2, (high + 0.022) / 2), (w, back - front, high - 0.022), 'structure', skip=('+y',))


def board(m, w, h, thick, r, badge):
    """Lo schienale: una tavola con le spalle tonde, che tocca il muro, e in alto il tondo con un cestino. badge: quanto è in alto, e quanto è grande."""
    m.prism([(x, z + h / 2) for x, z in rounded(w - 0.0024, h, (0, 0, r, r), 1 if m.lod else 6)], 'y', 0.5 - thick, 0.5, 'structure', ch=S.bevel)
    (z, big), face = badge, 0.5 - thick
    if m.lod:
        turns = [math.tau * (k + 0.5) / 8 for k in range(8)]
        m.add([(big * math.cos(t), face - 0.012, z + big * math.sin(t)) for t in turns], [(0, -1, 0)] * 8, [tuple(range(8))], 'discs')
    else:
        m.lathe((0, face + 0.002, z), [(big - 0.005, -0.014), (big, -0.009), (big, 0)], 'discs', 24, axis='y', caps=(True, False))
    flat = lambda pts, zone='structure': m.add([(x * big, face - 0.0142, z + y * big) for x, y in pts], [(0, -1, 0)] * len(pts), [tuple(range(len(pts)))], zone)
    flat([(-0.40, -0.50), (0.40, -0.50), (0.56, 0.02), (-0.56, 0.02)])
    for (x0, y0, x1, y1), (x2, y2, x3, y3) in (((-0.50, 0.02, -0.38, 0.02), (-0.30, 0.52, -0.22, 0.40)), ((-0.30, 0.52, -0.22, 0.40), (0.30, 0.52, 0.22, 0.40)), ((0.30, 0.52, 0.22, 0.40), (0.50, 0.02, 0.38, 0.02))):
        quad = [(x0, y0), (x1, y1), (x3, y3), (x2, y2)]
        flat(quad if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(quad, quad[1:] + quad[:1])) > 0 else quad[::-1])


def stand(m, item):
    """Il portacestini piccolo: due pile basse una accanto all'altra, davanti a uno schienale con le spalle tonde."""
    base(m, item.width, -0.02, 0.080, 0.460)
    board(m, item.width, item.height, 0.060, 0.16, (0.855, 0.100))
    for s in (-1, 1):
        stack(m, (s * 0.244, 0.235, 0.080), 5)


def steps(m, item):
    """Il portacestini grande: due file, e quella dietro sta su un gradino."""
    base(m, item.width, -0.36, 0.080, 0.460)
    m.box((0, 0.275, 0.170), (item.width - 0.006, 0.370, 0.200), 'structure', skip=('-z', '+y'))
    board(m, item.width, item.height, 0.060, 0.16, (1.035, 0.120))
    for s in (-1, 1):
        stack(m, (s * 0.244, 0.275, 0.270), 4)
        stack(m, (s * 0.244, -0.115, 0.080), 3)


def rolling(m, item):
    """La pila con le ruote: un carrellino con una pila alta sola, parcheggiato fra due guide basse."""
    w, rail = item.width, 0.055
    for s in (-1, 1):
        m.box((s * (w - rail) / 2, 0.0985, 0.045), (rail, 0.791, 0.090), 'structure', skip=('-z',))
    m.box((0, 0.4985 - rail / 2, 0.045), (w - 2 * rail + 0.016, rail, 0.084), 'structure', skip=('-z', '-x', '+x'))
    arc = [(-0.27 - 0.13 * math.cos(t), 0.47, 0.945 + 0.13 * math.sin(t)) for t in [math.pi / 2 * k / (1 if m.lod else 4) for k in range(2 if m.lod else 5)]]
    line = [(-0.40, 0.47, 0.002)] + arc + [(-x, y, z) for x, y, z in arc[::-1]] + [(0.40, 0.47, 0.002)]
    m.tube(line, 0.025, 'structure', 8)
    top = 0.150
    m.prism([(x, y + 0.170) for x, y in rounded(0.50, 0.36, 0.06, 1 if m.lod else 4)], 'z', top - 0.045, top, 'structure')
    for x in (-1, 1):
        for y in (-1, 1):
            at = (x * 0.205, 0.170 + y * 0.140, 0.050)
            m.lathe((at[0] - 0.016, at[1], at[2]), [(0, 0), (0.050, 0), (0.050, 0.032), (0, 0.032)], 'foot', 10, axis='x')
            m.box((at[0], at[1], 0.090), (0.046, 0.030, 0.040), 'foot', detail=True, skip=('+z',))
    stack(m, (0, 0.170, top), 8)
