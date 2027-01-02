"""Vetrine dei freschi (kit-glass-counter): 023, 024, 026, 050-054."""
import math
import random

from kit import GLASS, shelf_cell
from style import fixtures as S

READY = ['023', '024', '026']
TOP = 0.820                                     # il piano, dove posa la merce
SIDE, LESS = 0.050, 0.0012                      # i fianchi, e di quanto ogni pezzo sta più in dentro di quello sopra: due facce mai sullo stesso piano
ICE = 0.040                                     # quanto è alto il letto di ghiaccio


def glass_counter(m, item):
    """Un piano solo, con i ripiani uno accanto all'altro. Davanti il vetro è basso, dietro è chiuso e liscio; sopra la merce non c'è niente (AS-146)."""
    m.define_zone('structure', paint=True, rough=0.45)
    m.define_zone('front', paint=True, rough=0.45)
    m.define_zone('shelves', paint=True, rough=0.4)
    m.define_zone('edges', paint=True, rough=0.45)
    m.define_zone('base', paint=True, rough=0.6)
    m.define_zone('inner', '#f3f8f9', rough=0.5, glow=0.20)     # le pareti dentro, un poco luminose
    m.define_zone('light', '#ffffff', rough=1.0, glow=1.0)
    m.define_zone('ice', '#eaf5fa', rough=0.28, glow=0.10)
    m.define_zone('shine', '#c9e3ef', rough=0.2, glow=0.06)     # le scaglie in ombra
    m.define_zone('lemon', '#f5c518', rough=0.4)
    m.define_zone('pulp', '#fbe88a', rough=0.35)
    m.define_zone('herb', '#2f6f2f', rough=0.6)
    m.define_zone('glass', '#cfe6ee', rough=0.1)

    w, h, half = item.width, item.height, item.depth / 2
    if item.code == '026':
        corner(m, item)
        return places(m, item)
    y0, y1, iced_ = -half + 0.060, half - 0.100, item.code == '024'      # da dove a dove va la vasca
    inside, rim, top = w - 2 * SIDE, TOP + 0.075, TOP - ICE - 0.010      # il bordo della vasca, dove si appoggia il vetro, e la cima della cassa
    cheek, body = w - 2 * LESS, w - 4 * LESS

    # Sotto: la base in dentro, la cassa, e il pannello davanti nei colori del negozio.
    m.box((0, 0.045, 0.065), (w, item.depth - 0.09, 0.13), 'base', ch=0.003, skip=('-z', '+z'))
    m.box((0, 0.010, (0.13 + top) / 2), (cheek, item.depth - 0.02, top - 0.13), 'structure', cuts=((), (), (0.3, 0.6)))
    m.box((0, -half + 0.012, (0.205 + rim - 0.145) / 2), (w - 0.13, 0.024, rim - 0.145 - 0.205), 'front', ch=S.bevel, skip=('+y',), cuts=((), (), (0.4,)))

    # La vasca: i fianchi, il dietro alto con la fascia, il piano.
    back, cap = half - 0.100, h - 0.110
    for s in (-1, 1):
        x = s * (cheek - SIDE) / 2
        m.prism([(-half + 0.008, top), (back + 0.004, top), (back + 0.004, cap + 0.01), (back - 0.02, cap + 0.01), (y0 + 0.10, rim + 0.03), (-half + 0.008, rim)],
                'x', x - SIDE / 2, x + SIDE / 2, 'structure', ch=S.soft)
    m.box((0, half - 0.050, (top + cap) / 2), (body, 0.100, cap - top), 'structure', skip=('+z', '-z'), ch=0.004, cuts=((), (), (TOP + 0.1, TOP + 0.3)))
    wall(m, inside + 0.004, TOP - ICE, cap, back - 0.005)
    m.box((0, half - 0.085, h - 0.055), (w, 0.170, 0.110), 'front', ch=S.bevel)
    m.box((0, half - 0.140, cap - 0.0035), (inside - 0.02, 0.050, 0.014), 'light', ch=0, skip=('+z',))
    if iced_:                                                   # un gradino chiaro in fondo: i ripiani che si dipingono, qui, sono questo
        m.box((0, y1 - 0.020, TOP + 0.018), (inside + 0.004, 0.042, 0.072), 'shelves', ch=S.soft, skip=('-x', '+x', '+y', '-z'))
    else:
        m.box((0, (y0 + y1) / 2, TOP - 0.015), (inside + 0.004, y1 - y0 + 0.02, 0.030), 'shelves', ch=0, skip=('-x', '+x', '-y', '+y', '-z'), cuts=((-inside / 2 + 0.05, 0, inside / 2 - 0.05), (y0 + 0.05, y1 - 0.06), ()))

    # Il bordo davanti, con i cartellini, e sopra il vetro: basso, e un po' sdraiato verso chi compra.
    m.box((0, -half + 0.033, rim - 0.045), (w, 0.062, 0.090), 'edges', ch=S.bevel)
    a, b = (-half + 0.030, rim - 0.01), (-half + 0.052, rim + 0.105)
    n = (0, -(b[1] - a[1]), b[0] - a[0])
    m.add([(-inside / 2, *a), (inside / 2, *a), (inside / 2, *b), (-inside / 2, *b)], [n] * 4, [[0, 1, 2, 3]], 'glass', kind=GLASS)

    many, gap = item.shelves, 0.018
    lane = inside / many
    deep0, deep1 = y0 + (0.150 if iced_ else 0.088), y1 - 0.045       # davanti al pesce resta una striscia di ghiaccio, con i limoni
    if iced_:
        iced(m, inside + 0.004, lane, many, y0 + 0.002, y1 - 0.020, deep0, deep1)
    for k in range(many):
        x = -inside / 2 + lane * (k + 0.5)
        if k and not iced_:
            m.box((x - lane / 2, (y0 + y1) / 2, TOP + 0.012), (0.008, y1 - y0 - 0.02, 0.028), 'edges', ch=0.003, skip=('-z',), detail=True)
        m.hook(f'board_{k + 1}_1', (x, (deep0 + deep1) / 2, TOP), size=[round(lane - gap, 4), round(deep1 - deep0, 4), 0.30])
        m.hook(f'price_{k + 1}', (x, -half + 0.001, rim - 0.045))
    places(m, item)


def places(m, item):
    """Dove sta chi prende e chi riempie, e a quali ripiani arriva."""
    w, half, many = item.width, item.depth / 2, item.shelves
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-w / 2 + c - 0.5, -half - 0.5, 0), boards=[n for n in range(1, many + 1) if c in shelf_cell(n, many, item.width)])


def corner(m, item):
    """Il banco d'angolo: il davanti rientra in mezzo, come se abbracciasse chi compra, con un piano basso e uno alto. Dietro riempie l'angolo fino ai muri."""
    w, h, half = item.width, item.height, item.depth / 2
    x1, n, low, high, wall_ = w / 2 - SIDE + 0.002, 6 if m.lod else 12, 0.600, 0.985, 0.220       # low e high: i due piani. wall_: dov'è la parete in fondo
    xs = [x1 * (2 * k / n - 1) for k in range(n + 1)]
    bend = lambda x: 0.130 * (1 - (x / x1) ** 2)
    front = lambda by: [(x, -half + by + bend(x)) for x in xs]

    def sheet(by0, by1, z0, z1, zone, ch=S.soft, skip=()):
        """Un pezzo curvo come il davanti, da `by0` a `by1` metri dal filo."""
        slim = 0.950 / x1                                       # un filo più stretto della cassa: due facce mai sullo stesso piano
        m.prism([(x * slim, y) for x, y in front(by0) + front(by1)[::-1]], 'z', z0, z1, zone, ch=ch, skip=skip)

    def deck(by, back, z, zone):
        """Un piano curvo davanti e dritto dietro: a strisce, così in mezzo è luminoso."""
        line = front(by)
        for (xa, ya), (xb, yb) in zip(line, line[1:]):
            rows = [0, 1] if m.lod else [0, 0.12, 0.5, 0.88, 1]
            for s, t in zip(rows, rows[1:]):
                m.add([(xa, ya + (back - ya) * s, z), (xb, yb + (back - yb) * s, z), (xb, yb + (back - yb) * t, z), (xa, ya + (back - ya) * t, z)], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], zone)
    m.define_zone('dark', '#59666b', rough=0.8)
    m.prism([(-w / 2, -half + 0.060)] + front(0.060) + [(w / 2, -half + 0.060), (w / 2, half), (-w / 2, half)], 'z', 0, 0.13, 'base', ch=0.003, skip=('hi',))
    less, foot, roof = (0, 0.13, h - 0.110) if m.lod else (LESS, 0.120, h - 0.050)
    cheek = [(-half + 0.012, foot), (-half + 0.012, 0.690), (-half + 0.100, 0.745), (-half + 0.135, 0.900), (-half + 0.135, 1.020), (-half + 0.190, 1.060), (0.020, 1.170), (0.020, roof), (half - LESS, roof), (half - LESS, foot)]
    for s in (-1, 1):
        x = s * (w / 2 - SIDE / 2 - less)
        m.prism(cheek, 'x', x - SIDE / 2, x + SIDE / 2, 'structure', ch=S.soft)
    inside = 2 * x1 + 0.004
    m.prism(front(0.026) + [(x1, half - 0.004), (-x1, half - 0.004)], 'z', 0.120, low - 0.012, 'structure', ch=0, skip=('hi',))
    sheet(0.012, 0.050, 0.190, 0.490, 'front', ch=S.bevel)
    sheet(0.002, 0.070, low - 0.070, low + 0.075, 'edges', ch=S.bevel)
    deck(0.060, wall_, low, 'shelves')
    for (xa, ya), (xb, yb) in zip(front(0.030), front(0.030)[1:]):
        m.add([(xa, ya, low + 0.065), (xb, yb, low + 0.065), (xb, yb + 0.022, low + 0.165), (xa, ya + 0.022, low + 0.165)], [(0, -1, 0.22)] * 4, [[0, 1, 2, 3]], 'glass', kind=GLASS)

    # Il piano alto, con la sua luce sotto, e la parete chiara in fondo.
    m.prism(front(0.076) + [(x1, wall_ + 0.004), (-x1, wall_ + 0.004)], 'z', high - 0.026, high - 0.002, 'structure', ch=0, skip=('hi',))
    deck(0.076, wall_, high, 'shelves')
    sheet(0.060, 0.086, high - 0.046, high + 0.012, 'edges')
    m.box((0, -0.560, high - 0.032), (inside - 0.10, 0.050, 0.020), 'light', ch=0, skip=('+z',))
    for z0, z1 in ((low, high - 0.026), (high, h - 0.100)):
        cuts = ((-0.9, -0.45, 0, 0.45, 0.9), (), (z0 + 0.06, z1 - 0.05))
        m.box((0, wall_ + 0.004, (z0 + z1) / 2), (inside, 0.008, z1 - z0), 'inner', ch=0, skip=('-x', '+x', '+y', '-z', '+z'), cuts=cuts)
    m.box((0, half - 0.008, (low - 0.012 + h - 0.100) / 2), (inside, 0.004, h - 0.088 - low), 'structure', ch=0, skip=('-x', '+x', '-y', '-z', '+z'))

    # In cima: la fascia curva e, dietro, il tetto con la griglia del motore.
    top = h - 0.110
    line = [(x, 0.010 + bend(x)) for x in xs]
    m.prism([(-w / 2, 0.010)] + line + [(w / 2, 0.010), (w / 2, 0.260), (-w / 2, 0.260)], 'z', top, h, 'front', ch=S.bevel)
    m.box((0, (0.258 + half) / 2 - 0.004, h - 0.064), (w - 4 * LESS, half - 0.258, 0.088), 'structure', skip=('-y',), cuts=((-0.62, -0.50, 0.50, 0.62), (0.42, 0.84), ()))
    m.box((0, 0.630, h - 0.005), (1.0, 0.36, 0.040), 'edges', ch=S.bevel, skip=('-z',))
    for i in range(3):
        m.box((0, 0.630 + (i - 1) * 0.095, h + 0.016), (0.86, 0.036, 0.008), 'dark', skip=('-z',), ch=0.002, detail=True)

    lane = 2 * x1 / 3
    for k in range(3):
        x = (k - 1) * lane
        for row, (q, y0) in enumerate(((high, -half + 0.212), (low, -half + 0.200))):
            deep = (wall_ - 0.030 if row else 0) - y0
            m.hook(f'board_{2 * k + row + 1}_1', (x, y0 + deep / 2, q), size=[round(lane - 0.060, 4), round(deep, 4), 0.30])
        m.hook(f'price_{2 * k + 1}', (x, -half + 0.0575 + bend(x), high - 0.017))
        m.hook(f'price_{2 * k + 2}', (x, -half - 0.0005 + bend(x), low - 0.010))


def wall(m, wide, z0, z1, y):
    """La parete chiara in fondo, divisa in riquadri anche da lontano: le ombre restano negli angoli, e in mezzo è luminosa."""
    xs, zs = (-wide / 2, -wide / 2 + 0.06, 0, wide / 2 - 0.06, wide / 2), (z0, TOP + 0.10, z1 - 0.06, z1)
    at = lambda i, j: i * len(zs) + j
    m.add([(x, y, z) for x in xs for z in zs], [(0, -1, 0)] * (len(xs) * len(zs)), [[at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] for i in range(len(xs) - 1) for j in range(len(zs) - 1)], 'inner')


def iced(m, inside, lane, many, y0, y1, deep0, deep1):
    """Il letto di ghiaccio: scaglie grosse, quasi in piano sotto il pesce, e più alte dove finisce un ripiano e comincia l'altro."""
    dice = random.Random(24)
    low = TOP - ICE
    if m.lod:
        m.box((0, (y0 + y1) / 2, (low + TOP) / 2), (inside + 0.004, y1 - y0, ICE), 'ice', ch=0, skip=('-z', '-x', '+x', '-y', '+y'))
        return
    columns = [-inside / 2] + [x for k in range(many) for x in (-inside / 2 + lane * (k + t) for t in (.045, .27, .50, .73, .955, 1))]
    rows = [y0, y0 + .05, y0 + .10, deep0 + .008, *[deep0 + (deep1 - deep0) * t for t in (.13, .26, .38, .50, .62, .74, .87)], deep1 - .008, y1]
    seam = lambda i: i % 6 == 0
    high = {}
    for i, x in enumerate(columns):
        for j, y in enumerate(rows):
            end, edge = i in (0, len(columns) - 1), j in (0, len(rows) - 1)
            up = dice.uniform(.012, .026) if seam(i) or edge else dice.uniform(-.0022, .0026)
            high[i, j] = (x + (0 if end else dice.uniform(-.004, .004)), y + (0 if edge else dice.uniform(-.005, .005)), TOP + up)
    for i in range(len(columns) - 1):
        for j in range(len(rows) - 1):
            a, b, c, d = high[i, j], high[i + 1, j], high[i + 1, j + 1], high[i, j + 1]
            for t in ((a, b, c), (a, c, d)) if (i + j) % 2 else ((a, b, d), (b, c, d)):
                flat(m, t, 'shine' if dice.random() < .24 else 'ice')
    # Le scaglie più grosse, sparse sulle creste; fra un pesce e l'altro, davanti e dietro, limone e prezzemolo.
    for k in range(many + 1):
        x = -inside / 2 + lane * k
        for y in [y0 + .05 + (y1 - y0 - .1) * t for t in (.14, .32, .50, .68, .86)]:
            if abs(x) < inside / 2 - .01:
                flake(m, x + dice.uniform(-.008, .008), y + dice.uniform(-.03, .03), TOP + .016, dice.uniform(.011, .017), dice)
    for k in range(many + 1):
        x = -inside / 2 + lane * k
        if 0 < k < many:
            parsley(m, x, y0 + .066, TOP + .020, dice, 1.35)
            slice_of_lemon(m, x + .060, y0 + .060, TOP + .046, .040, 44, -8)
            parsley(m, x + dice.uniform(-.006, .006), y1 - .075, TOP + .022, dice, 1.1)
        if k < many:
            slice_of_lemon(m, x + lane / 2 - .035, y0 + .052, TOP + .040, .036, 38, 10)
            parsley(m, x + lane / 2 + .035, y0 + .070, TOP + .014, dice)


def flat(m, t, zone):
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = t
    n = ((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax))
    m.add(list(t), [n] * 3, [[0, 1, 2]], zone)


def flake(m, x, y, z, r, dice):
    """Una scheggia: quattro lati e una punta storta."""
    turn = dice.uniform(0, math.pi)
    foot = [(x + r * math.cos(turn + q * math.pi / 2), y + r * math.sin(turn + q * math.pi / 2), z - .012) for q in range(4)]
    tip = (x + r * dice.uniform(-.5, .5), y + r * dice.uniform(-.5, .5), z + r * dice.uniform(.5, .9))
    for q in range(4):
        flat(m, (foot[q], foot[(q + 1) % 4], tip), 'ice' if q % 2 else 'shine')


def slice_of_lemon(m, x, y, z, r, lean, spin):
    """Mezzo limone appoggiato sul ghiaccio, con il taglio verso chi guarda."""
    since = len(m.v)
    m.lathe((x, y, z - .004), [(r * .55, -r * .55), (r, 0)], 'lemon', seg=10, caps=(True, False))
    m.lathe((x, y, z - .004), [(r, 0), (r * .84, .0016)], 'lemon', seg=10, caps=(False, False))
    m.lathe((x, y, z - .004), [(r * .84, .0016), (r * .80, .0020)], 'pulp', seg=10, caps=(False, True))
    m.tilt(since, (x, y, z), lean, spin)


def parsley(m, x, y, z, dice, big=1):
    """Un ciuffo di prezzemolo: cinque foglie aperte a ventaglio."""
    for q in range(5):
        a = math.tau * q / 5 + dice.uniform(-.2, .2)
        c, s, r = math.cos(a), math.sin(a), dice.uniform(.024, .032) * big
        root, left, right, tip = (x, y, z), (x + r * .6 * c - r * .42 * s, y + r * .6 * s + r * .42 * c, z + .014), (x + r * .6 * c + r * .42 * s, y + r * .6 * s - r * .42 * c, z + .014), (x + r * c, y + r * s, z + .008)
        for t in ((root, right, left), (left, right, tip)):
            flat(m, t, 'herb')
            flat(m, tuple((px, py, pz - .0016) for px, py, pz in (t[0], t[2], t[1])), 'herb')
