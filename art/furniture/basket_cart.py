"""Cestini e carrelli da prendere (kit-basket-cart): da 175 a 179 e 182. Sono gli stessi che portano i clienti (people/carried.py), vuoti e infilati."""
import math

from mathutils import Vector

from kit import rounded
from people.carried import decal, outline, rod, tub
from people.piece import INDEX, Piece, around
from style import fixtures as S, people as P

READY = ['175', '176', '177', '178', '179', '182']
DARK, FRAME, PALE = '#2f3a3d', '#4b5558', '#e9ece8'      # gli stessi di src/world/bag.ts: manici dei cestini, telaio e vasca dei carrelli
PITCH = 0.090                                   # di quanto sale ogni cestino infilato in un altro: le pareti si stringono, e qui si toccano appena
HOLD = dict(weights=None)


def basket_cart(m, item):
    m.define_zone('structure', paint=True, rough=0.45)
    if item.stands == 'esterno':
        m.define_zone('handles', 'main', paint=True, rough=0.45)        # con il bordo e i dischi, come nel carrello di chi compra
        m.define_zone('tubs', PALE, rough=0.5)
        m.define_zone('frame', FRAME, rough=0.5)
        row(m, item)
    else:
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


def lends(m, at, turn):
    """Da dove se ne prende uno: il mezzo della sua base. turn: di quanti gradi è girato rispetto a come lo porta chi guarda dal fronte, visto dal gioco."""
    m.hook(f"lend_{1 + sum(h['name'].startswith('lend_') for h in m.hooks)}", at, turn=turn)


def stack(m, at, count):
    """Una pila di cestini, con il lato lungo verso chi arriva. at: dove poggia. Si prende quello in cima."""
    rim = at[2] + P.basket['high']
    if not m.lod:
        lends(m, (at[0], at[1], at[2] + (count - 1) * PITCH), 90)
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
    decal(p, *wall, 0.5, 0.080 / top, P.basket['disc'], 'second', HOLD, m=5)
    # una fascia scura sopra ogni bordo, davanti e sui fianchi: sono i manici piegati, che da vicino fanno metà del colore della pila
    for k in range(count - 1):
        z = high + k * PITCH + 0.006
        ring = [(u * (b + (b1 + 0.011 - b) * (z + e) / top + 0.006), v * (a + (a1 + 0.011 - a) * (z + e) / top + 0.006), z + e) for e in (-0.014, 0.034) for u, v in ((0.9, -1), (-1, -1), (-1, 1), (0.9, 1))]
        p.shell([Vector(q) for q in ring], [(n, n + 1, n + 5, n + 4) for n in range(3)], 'third', core=Vector((0, 0, z)), smooth=20, **HOLD)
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


# ---------------------------------------------------------------- i carrelli
CART = ('tubs', 'handles', 'frame')
LONG = (-1.142, -0.331)                         # dal davanti della vasca al manico, negli assi di `carried.cart`: il davanti è verso −Y
RAIL, CURB = 0.025, (0.060, 0.050)              # il tubo che gira attorno alla fila, e il cordolo a terra che tiene dritte le ruote


def row(m, item):
    """Carrelli infilati uno nell'altro, in una o due file, con il manico verso destra: si prende l'ultimo. Dietro e in testa gira un tubo."""
    w, d, small = item.width, item.depth, 0.80 if item.height < 1.0 else 1.0
    lanes = [(c + 0.5) - d / 2 for c in range(item.depth)]
    step, start = (0.285 if item.depth == 1 else 0.430) * small, 0.5 * CURB[0] + 0.075 - w / 2
    count = 1 + int((w / 2 - 0.040 - start - (LONG[1] - LONG[0]) * small) / step + 1e-6)
    for y in lanes:
        for k in range(count):
            at = (start - LONG[0] * small + k * step, y, 0)
            if not m.lod:
                lends(m, (at[0] + (LONG[0] + LONG[1]) / 2 * small, y, 0), -90)
                put(m, nested_cart(k == 0, k == count - 1, len(lanes) > 1), CART, at, -90, small)
        if m.lod:
            put(m, far_row(count, step / small, len(lanes) > 1), CART, (start - LONG[0] * small, y, 0), -90, small)
    corral(m, w, d, item.height, lanes)


def nested_cart(first, last, light):
    """Un carrello della fila, con le misure di `carried.cart`. Quello in testa (first) è tutto intero davanti; quelli dopo, infilati, mostrano il
    bordo, le pareti, il manico e le ruote dietro; solo l'ultimo ha la parete dietro: agli altri lo sportello si alza. light: nella fila grande, con meno lati."""
    p, q, how = Piece('cart', 0), P.cart, HOLD
    (y, z, half, r), rim, base = q['handle'], q['rim'], q['base']
    cut, thick, (wide, high, zone), smooth = 0.050, 0.013, (0.012, 0.030, 'second'), 62 if light else 35
    low, top, inner = outline(*base, cut * 0.8), outline(*rim, cut), outline(*rim, cut, thick)
    floor, edge = [v + Vector((0, 0, thick)) for v in outline(*base, cut * 0.8, thick)], outline(*rim, cut, -wide)
    if light and not last:                                              # senza i due smussi dietro, dove comunque manca la parete
        low, top, inner, floor, edge = ([Vector((v[1].x, v[0].y, v[0].z))] + v[2:6] + [Vector((v[6].x, v[7].y, v[7].z))] for v in (low, top, inner, floor, edge))
    n, middle, down = len(low), sum(low + top, Vector()) / (2 * len(low)), Vector((0, 0, high))
    sides = range(n if last else n - 1)                                 # l'ultima parete è quella dietro
    strip = lambda ks: [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in ks]
    out = lambda c: Vector((2 * c.x - middle.x, 2 * c.y - middle.y, c.z))
    hem = lambda c: middle + (c - middle) * 0.94 - Vector((0, 0, 0.012))
    p.shell(low + top, strip(sides) + [tuple(range(n))[::-1]], 'first', core=middle, smooth=smooth, **how)
    p.shell(inner + floor, strip(sides if last or light else (1, 2, 3, 4, 5)), 'first', core=out, smooth=smooth, **how)
    p.shell(floor, [tuple(range(n))], 'first', core=middle - Vector((0, 0, 1)), **how)
    if not last:                                                        # dove manca la parete si vede lo spessore delle due ali, del bordo e del fondo
        for i in (0, n - 1):
            p.shell([low[i], floor[i], inner[i], top[i]], [(0, 1, 2, 3)], 'first', core=middle, **how)
            p.shell([edge[i] - down, edge[i], top[i], top[i] - down], [(0, 1, 2, 3)], zone, core=middle, **how)
        p.shell([low[0], low[-1], floor[-1], floor[0]], [(0, 1, 2, 3)], 'first', core=middle, **how)
    p.shell([v - down for v in edge] + edge, strip(sides), zone, core=hem, smooth=smooth, **how)
    p.shell(edge + inner, strip(sides), zone, core=hem, smooth=smooth, **how)
    if not light or first or last:                                      # il bordo è chiuso anche sotto
        p.shell([v - down for v in top] + [v - down for v in edge], strip(sides), zone, core=lambda c: c + Vector((0, 0, 1)), **how)
    right, left, front = ((1, 0), (5, 4), (3, 2)) if n == 6 else ((2, 1), (6, 5), (4, 3))
    for (a, b), back in ((right, (0.79, 0.92)), (left, (0.08, 0.21))):
        wall = low[a], low[b], top[b], top[a]
        if first:
            decal(p, *wall, 0.5, 0.45, q['disc'], 'second', how, m=14)
        for u in (0.08, 0.21, 0.79, 0.92) if first else () if light and not last else back:
            decal(p, *wall, u, 0.45, (0.034, 0.140), 'third', how)
    if first:
        for u in (0.12, 0.37, 0.63, 0.88):
            decal(p, low[front[0]], low[front[1]], top[front[1]], top[front[0]], u, 0.45, (0.034, 0.120), 'third', how)
    flat, thin, arm = (None, None), 3 if light else 5, (0.013, 0.008, 0.035) if light and not last else (0.010, -0.004, 0.012)
    rod(p, [(-half, y, z), (half, y, z)], r, 'second', how, 5 if light else 8)
    (xb, yb), (xf, yf), wheel, across = q['wheels']
    for x in (-1, 1):
        rod(p, [(x * (half - arm[0]), y - 0.004, z - 0.002), (x * (half + arm[1]), rim[0][0] - 0.030, rim[0][2] - arm[2])], 0.0145, 'third', how, thin, flat)
        rod(p, [(x * (base[0][1] - 0.030), base[0][0] - 0.050, base[0][2] + 0.006), (x * (xb - 0.018), yb, 0.085)], 0.0145, 'third', how, thin, flat)
        if first:
            rod(p, [(x * (base[1][1] - 0.030), base[1][0] + 0.050, base[1][2] + 0.006), (x * (xf - 0.018), yf + 0.010, 0.085)], 0.0145, 'third', how, thin, flat)
            rod(p, [(x * (xb - 0.030), yb + 0.020, 0.118), (x * (xf - 0.030), yf - 0.010, 0.118)], 0.0145, 'third', how, thin)
        for cx, cy in ((xb, yb), (xf, yf)) if first else ((xb, yb),):
            at, m = Vector((x * cx, cy, wheel)), 5 if light else 9
            p.loft([around(at + Vector((side * across / 2, 0, 0)), (1, 0, 0), (0, 0, 1), wheel, wheel, m, first=math.pi / m) for side in (-1, 1)], 'third', core=at, ends=('flat', 'flat'), smooth=80 if light else 40, **how)
            if not light:
                p.loft([around(at + Vector((x * t, 0, 0)), (1, 0, 0), (0, 0, 1), 0.024, 0.024, 5) for t in (across / 2 - 0.002, across / 2 + 0.005)], 'first', core=at, ends=(None, 'flat'), smooth=40, **how)
    return p


def far_row(count, step, light):
    """Da lontano una fila è una vasca lunga sola, con un manico e un bordo per ogni carrello, e le zampe."""
    p, q, how = Piece('row', 1), P.cart, HOLD
    (y, z, half, r), rim, base = q['handle'], q['rim'], q['base']
    end = (count - 1) * step

    def ring(by, level):
        """back, mezzo, davanti: la vasca è larga uguale fino al primo carrello, che si stringe. level: 0 sotto, 1 sul bordo."""
        (y0, w0, z0), (y1, w1, z1) = rim if level else base
        right = [(w0 - by, y0 - by + end, z0), (w0 - by, y0, z0), (w1 - by, y1 + by, z1)]
        return [Vector(v) for v in right + [(-a, b, c) for a, b, c in right[::-1]]]
    low, top, inner, floor = ring(0, 0), ring(-0.012, 1), ring(0.022, 1), [v + Vector((0, 0, 0.013)) for v in ring(0.014, 0)]
    middle, walls = Vector((0, (rim[0][0] + end + rim[1][0]) / 2, 0.56)), [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]
    nearest = lambda c: Vector((0, c.y if abs(c.x) > 0.05 else middle.y, 0.56))
    p.shell(low + top, walls + [tuple(range(6))], 'first', core=nearest, smooth=20, **how)
    p.shell(top + inner, walls, 'second', core=Vector((0, middle.y, -9)), smooth=20, **how)
    p.shell(inner + floor, walls, 'first', core=lambda c: c * 2 - nearest(c), smooth=20, **how)
    p.shell(floor, [tuple(range(6))], 'first', core=Vector((0, middle.y, -9)), **how)
    (xb, yb), (xf, yf), *_ = q['wheels']
    for k in range(count):
        by = k * step
        rod(p, [(-half, y + by, z), (half, y + by, z)], r + 0.003, 'second', how, 3, (None, None))
        if not light or k % 3 == 0 or k == count - 1:
            for x in (-1, 1):
                rod(p, [(x * (base[0][1] - 0.020), yb + by, base[0][2] + 0.01), (x * xb, yb + by, 0)], 0.030, 'third', how, 3, (None, None))
        if k < count - 1 and not light:                                     # il davanti del carrello dietro: una costa da una parte all'altra
            a, b = rim[1][0] + by + step, rim[1][2] + 0.004
            p.shell([Vector((x * 0.215, a + e, b)) for e in (-0.016, 0.016) for x in (-1, 1)], [(0, 1, 3, 2)], 'second', core=Vector((0, a, 0)), **how)
    for x in (-1, 1):
        rod(p, [(x * (base[1][1] - 0.020), yf, base[1][2] + 0.01), (x * xf, yf, 0)], 0.030, 'third', how, 3, (None, None))
    return p


def corral(m, w, d, h, lanes):
    """Ciò che tiene la fila: un cordolo a terra davanti, dietro e fra due file, largo quanto le caselle così due file accanto sono una sola; e un tubo
    che va da terra, lungo il dietro, fino alla testa della fila, con un cartello."""
    wide, high = CURB
    for y in [-d / 2 + wide / 2] + [a + 0.5 for a in lanes]:
        m.box((0, min(y, d / 2 - wide / 2), high / 2), (w, wide, high), 'structure', skip=('-z',))
    m.box((wide / 2 - w / 2 + 0.002, 0, high / 2 - 0.001), (wide, d - 2 * wide + 0.020, high - 0.002), 'structure', skip=('-z', '-y', '+y'))
    top, back, left, right, bend, n = h - RAIL, d / 2 - wide / 2, wide / 2 + 0.006 - w / 2, w / 2 - wide / 2 - 0.006, 0.16, 1 if m.lod else 4
    arc = lambda at, u, v: [tuple(at[i] + bend * (u[i] * (1 - math.sin(t)) + v[i] * (1 - math.cos(t))) for i in range(3)) for t in [math.pi / 2 * k / n for k in range(n + 1)]]
    line = [(right, back, 0.002)] + arc((right, back, top), (0, 0, -1), (-1, 0, 0)) + arc((left, back, top), (1, 0, 0), (0, -1, 0)) + arc((left, -back, top), (0, 1, 0), (0, 0, -1)) + [(left, -back, 0.002)]
    m.tube(line, RAIL, 'structure', 8)
    for x in [c - w / 2 for c in range(2, w, 2)] if w > 2 else []:
        m.tube([(x, back, 0.002), (x, back, top)], RAIL * 0.9, 'structure', 8, caps=False)
    plate(m, left + bend + 0.30, back - RAIL - 0.004, top - 0.168, 0.56 if h > 1 else 0.46, 0.33 if h > 1 else 0.27)


def plate(m, x, y, z, wide, high):
    """Il cartello appeso al tubo: un carrello chiaro su fondo del colore dei manici."""
    m.prism([(a + x, b + z) for a, b in rounded(wide, high, 0.050, 1 if m.lod else 4)], 'y', y - 0.010, y + 0.022, 'handles')
    big = high * 0.5
    flat = lambda pts: m.add([(x + a * big, y - 0.0122, z + b * big) for a, b in pts], [(0, -1, 0)] * len(pts), [tuple(range(len(pts)))], 'structure')
    flat([(-0.52, -0.20), (0.34, -0.20), (0.46, 0.34), (-0.66, 0.28)])
    flat([(0.46, 0.34), (0.62, 0.62), (0.92, 0.62), (0.92, 0.50), (0.70, 0.50), (0.56, 0.24)][::-1])
    for a in () if m.lod else (-0.34, 0.20):
        flat([(a + 0.14 * math.cos(math.tau * k / 8), -0.48 + 0.14 * math.sin(math.tau * k / 8)) for k in range(8)])
