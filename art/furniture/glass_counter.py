"""Vetrine dei freschi (kit-glass-counter): 023, 024, 026, 050-054."""
import math
import random

from kit import GLASS, shelf_cell
from style import fixtures as S

READY = ['023', '024']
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
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-w / 2 + c - 0.5, -half - 0.5, 0), boards=[n for n in range(1, many + 1) if c in shelf_cell(n, many, item.width)])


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
