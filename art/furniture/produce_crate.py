"""Espositori di cassette per l'ortofrutta (kit-produce-crate): 034-040, 043, 045."""
import math

from furniture.emblem import emblem
from kit import rounded, shelf_cell
from style import fixtures as S

READY = ['034', '035', '036', '037', '038', '039', '040', '043', '045']
HIGH, SUNK = 0.800, 0.095                       # il bordo delle cassette, e quanto sta più in basso il fondo, dove posa la merce
WALL, FRONT = 0.024, 0.060                      # quanto sono spesse le sponde, e quanto stanno in dentro dal filo della casella
LESS = 0.0012                                   # ogni pezzo più in dentro di quello sopra: due facce mai sullo stesso piano


def produce_crate(m, item):
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('crates', paint=True, rough=0.7)              # il legno chiaro (AS-18)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('inside', '#74502e', rough=0.8)               # il legno in ombra, fra una tavoletta e l'altra
    m.define_zone('liner', '#55803f', rough=0.9)                # il tappetino d'erba sotto la frutta: si vede quando finisce
    m.define_zone('foot', '#7d8a8e', rough=0.8)
    {'035': lectern, '039': island, '040': tiers, '043': organic, '045': herbs}.get(item.code, bench)(m, item)
    boards, many = list(range(1, item.shelves + 1)), item.shelves
    for name in ('take', 'staff'):
        if item.customers == 'tutti':           # da ogni parte si arriva a tutte le cassette
            for k, (x, y) in enumerate(around(item), 1):
                m.hook(f'{name}_{k}', (x, y, 0), boards=boards)
            continue
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0), boards=[n for n in boards if c in shelf_cell(n, many, item.width)])


def around(item):
    """Le caselle intorno a un'isola, nell'ordine delle regole: davanti, dietro, sinistra e destra, ogni lato contato guardandolo."""
    w, d = item.width / 2, item.depth / 2
    along = lambda long: [-long + c + 0.5 for c in range(round(2 * long))]
    return [(x, -d - 0.5) for x in along(w)] + [(-x, d + 0.5) for x in along(w)] + [(-w - 0.5, -z) for z in along(d)] + [(w + 0.5, z) for z in along(d)]


def bench(m, item):
    """Un banco chiuso, con le cassette di legno in fila: un piano solo, tutto in vista, e dietro un'alzata bassa. Le cassette si contano da sinistra.
    Quello da una cassetta sola (034) è basso, e la cassetta è larga quanto lui."""
    w, h, half, TOP = item.width, item.height, item.depth / 2, 0.500 if item.code == '034' else HIGH
    front, rear, bed = -half + FRONT, half - 0.075, TOP - SUNK
    low = TOP - 0.185                                           # dove comincia la cassetta
    wood, body = w - 2 * LESS, w - 4 * LESS

    # Il banco: lo zoccolo in dentro, la cassa e, davanti, tre tavole larghe.
    m.box((0, 0.045, 0.055), (w, item.depth - 0.09, 0.11), 'foot', ch=S.soft, skip=('-z', '+z'))
    m.box((0, 0.045, (0.11 + low) / 2), (body, item.depth - 0.09, low - 0.11), 'structure', skip=('-z', '+z'), cuts=((), (), (0.18, low - 0.06)))
    boards = int((low - 0.165) / 0.145)
    step = (low - 0.030 - 0.135) / boards
    for i in range(1 if m.lod else boards):                     # da lontano una sola, alta quanto tutte
        high = step * boards if m.lod else step
        m.box((0, -half + 0.083, 0.135 + high * (i + 0.5)), (w - 0.10, 0.022, high - 0.016), 'crates', ch=S.soft, skip=('+y',))

    # L'alzata dietro: arriva in cima, e da davanti fa da sfondo alla frutta.
    m.box((0, half - 0.030, (low + h - 0.055) / 2), (body, 0.060, h - 0.055 - low), 'structure', skip=('-z', '+z'), cuts=((), (), (TOP + 0.01,)))
    m.box((0, half - 0.034, h - 0.0275), (w, 0.068, 0.055), 'edges', ch=S.soft)

    # Le cassette: fondo, sponde, due tavolette davanti con l'ombra in mezzo, e i quattro pezzi d'angolo.
    lane, many = w / item.shelves, item.shelves
    m.box((0, (front + rear) / 2, bed - 0.010), (wood - 0.01, rear - front - 0.01, 0.020), 'liner', ch=0, skip=('-x', '+x', '-y', '+y', '-z'),
          cuts=([-w / 2 + lane * k + o for k in range(many) for o in (0.03, lane / 2, lane - 0.03)], (front + 0.05, 0, rear - 0.05), ()))
    m.box((0, rear + 0.007, (low + TOP) / 2 + 0.006), (wood - WALL, 0.020, TOP - low + 0.012), 'crates', ch=0.004, skip=('-z', '+y'), cuts=((), (), (bed + 0.01,)))
    for k in range(many + 1):
        edge = k in (0, many)
        x = -w / 2 + lane * k + (WALL / 2 + LESS if k == 0 else -WALL / 2 - LESS if k == many else 0)
        m.box((x, (front + rear) / 2 + 0.003, (low + TOP) / 2), (WALL if edge else WALL + 0.010, rear - front, TOP - low), 'crates', ch=0.004, skip=('-z', '+y'), cuts=((), (), (bed + 0.01,)))
    m.box((0, front + 0.016, (low + TOP - 0.03) / 2), (wood - 0.03, 0.014, TOP - 0.03 - low), 'inside', ch=0, skip=('-x', '+x', '-z'), cuts=((), (), (bed + 0.006,)))
    for k in range(many):
        x0, x1 = -w / 2 + lane * k, -w / 2 + lane * (k + 1)
        for z, high in ((low + 0.040, 0.066), (TOP - 0.060, 0.072)):
            m.box(((x0 + x1) / 2, front + 0.004, z), (lane - 0.018, 0.020, high), 'crates', ch=0.004, skip=('+y',))
        for s in (0, 1):                                        # i pezzi d'angolo, un po' più alti: si impilano lì
            x = (x0 + 0.030, x1 - 0.030)[s]
            m.box((x, front - 0.004, (low + TOP) / 2 + 0.006), (0.034, 0.016, TOP - low + 0.018), 'crates', ch=0.004, skip=('+y', '-z'), detail=True)
        m.hook(f'board_{k + 1}_1', ((x0 + x1) / 2, (front + rear) / 2 + 0.013, bed), size=[round(lane - WALL - 0.026, 4), round(rear - front - 0.040, 4), 0.45])
        m.hook(f'price_{k + 1}', ((x0 + x1) / 2, -half + 0.0235, low - 0.0125))

    # Il bordo davanti, sotto le cassette: porta i cartellini.
    m.box((0, -half + 0.048, low - 0.0125), (w, 0.046, 0.060), 'edges', ch=S.soft)


def row(m, at, lane, deep, names, lean=0, spin=0, price=True, clear=0.34, high=SUNK):
    """Cassette di legno in fila, che possono pendere verso chi compra: fondo, sponde, due tavolette davanti, i pezzi d'angolo e, sotto, il bordo con i
    cartellini. `at`: il mezzo del fondo, dove posa la merce. lane e deep: quanto è larga e profonda ognuna, da fuori a fuori. names: i loro numeri, da
    sinistra per chi le guarda da davanti. spin: 180 se guardano dietro. Ciò che si può è un pezzo solo per tutta la fila: fra due cassette niente fessure."""
    (x, y, q), since, low, many = at, len(m.v), 0.052, len(names)
    wide, front, rear = lane * many, y - deep / 2, y + deep / 2
    middle = [x + (k + 0.5) * lane - wide / 2 for k in range(many)]
    m.box((x, y, q - 0.010), (wide - 2 * WALL + 0.004, deep - 2 * WALL + 0.004, 0.020), 'liner', ch=0, skip=('-x', '+x', '-y', '+y', '-z'),
          cuts=([c + o for c in middle for o in (0.06 - lane / 2, 0, lane / 2 - 0.06)], (front + 0.07, y, rear - 0.07), ()))
    m.box((x, y, q - low / 2 - 0.008), (wide - 0.012, deep - 0.012, low - 0.010), 'inside', ch=0, skip=('+z',))
    m.box((x, rear - WALL / 2, q + (high - low) / 2), (wide - 2 * WALL + 0.012, WALL, high + low - 0.006), 'crates', ch=0.004, skip=('-x', '+x', '-z'), cuts=((), (), (q + 0.01,)))
    for s in (-1, 1):
        m.box((x + s * (wide - WALL) / 2, y + 0.003, q + (high - low) / 2), (WALL, deep - 0.012, high + low), 'crates', ch=0.004, cuts=((), (), (q + 0.01,)))
    for c in middle[1:]:
        m.box((c - lane / 2, y + 0.002, q + high / 2 - 0.009), (WALL + 0.010, deep - 0.016, high + 0.007), 'crates', ch=0.004, skip=('-z', '-y', '+y'), cuts=((), (), (q + 0.01,)))
    m.box((x, front + 0.018, q + (high - 0.022 - low) / 2), (wide - 2 * WALL + 0.004, 0.014, high - 0.022 + low), 'inside', ch=0, skip=('-x', '+x', '-z', '-y', '+z') if m.lod else ('-x', '+x', '-z'), cuts=((), (), (q + 0.006,)))
    tall = (high + low - 0.016) / (1 if m.lod else 2)
    for c in (x,) if m.lod else middle:                         # da lontano la sponda davanti è una sola
        for z in (q + (high - low) / 2,) if m.lod else (q - low + tall / 2, q + high - 0.004 - tall / 2):
            m.box((c, front + 0.006, z), ((wide if m.lod else lane) - 0.016, 0.020, tall), 'crates', ch=0.004, skip=('-z',))
        for s in (-1, 1):                                       # i pezzi d'angolo, un po' più alti: si impilano lì
            m.box((c + s * (lane / 2 - 0.029), front - 0.006, q + (high - low) / 2 + 0.005), (0.034, 0.014, high + low + 0.016), 'crates', ch=0.004, skip=('-z',), detail=True)
    if price:
        m.box((x, front + 0.012, q - low - 0.025), (wide - 0.002, 0.050, 0.050), 'edges', ch=S.soft)
    m.tilt(since, at, lean, spin)
    a, way = math.radians(lean), -1 if spin else 1
    more = ({'lean': lean} if lean else {}) | ({'back': True} if spin else {})
    for c, name in zip(middle, names):
        on = lambda along, up: (x + way * (c - x), y + way * (along * math.cos(a) - up * math.sin(a)), q + along * math.sin(a) + up * math.cos(a))
        m.hook(f'board_{name}_1', on(0.004, 0), size=[round(lane - 2 * WALL - 0.020, 4), round(deep - 2 * WALL - 0.030, 4), clear], **more)
        m.hook(f'price_{name}', on(-deep / 2 - 0.0145, -low - 0.025))


def foot(m, item, seen=False):
    """Lo zoccolo: largo quanto le caselle, e in dentro solo davanti. seen: sopra è scoperto."""
    m.box((0, 0.045, 0.055), (item.width, item.depth - 0.09, 0.11), 'foot', ch=S.soft, skip=() if seen else ('+z',))


def flat(m, loop, z, zone):
    """Un fondo con gli angoli tondi: solo la faccia di sopra, con dei punti anche in mezzo, dove c'è più luce."""
    x, y = (sum(p[k] for p in loop) / len(loop) for k in (0, 1))
    inner, n = [(x + (a - x) * 0.6, y + (b - y) * 0.6) for a, b in loop], len(loop)
    rings = [loop] if m.lod else [loop, inner]
    verts = [(a, b, z) for ring in rings for a, b in ring] + [(x, y, z)]
    last = (len(rings) - 1) * n
    faces = [(last + k, last + (k + 1) % n, len(verts) - 1) for k in range(n)]
    if not m.lod:
        faces += [f for k in range(n) for f in ((k, (k + 1) % n, n + (k + 1) % n), (k, n + (k + 1) % n, n + k))]
    m.add(verts, [(0, 0, 1)] * len(verts), faces, zone)


def lectern(m, item):
    """Una cassetta sola, grande e sdraiata verso chi compra su un piede stretto, come un leggio."""
    h, half, lean, q = item.height, item.depth / 2, 20, 0.690
    a, deep = math.radians(lean), 0.760
    at = (0, -0.020, q)
    under = lambda y: q + (y - at[1]) * math.tan(a) - 0.062
    foot(m, item, True)
    # i due fianchi seguono la cassetta, e sotto si tirano indietro: davanti resta il posto per i piedi
    front, rear = at[1] - deep / 2 * math.cos(a) + 0.02, half
    shape = [(-0.22, 0.110), (rear, 0.110), (rear, h - 0.055), (rear - 0.085, h - 0.055), (rear - 0.110, under(rear - 0.110)), (front + 0.03, under(front + 0.03)), (front + 0.05, under(front) - 0.055)]
    m.prism(shape, 'x', -item.width / 2 + LESS, item.width / 2 - LESS, 'structure', ch=S.soft)
    for s in (-1, 1):                                           # due doghe di legno che salgono dal piede alla cassetta
        x = s * 0.30
        since = len(m.v)
        m.box((x, 0, 0.215), (0.16, 0.022, 0.43), 'crates', ch=S.soft)
        for i in range(since, len(m.v)):                        # seguono la pendenza del davanti
            px, py, pz = m.v[i]
            m.v[i] = (px, py - 0.22 - 0.008 - (pz / 0.43) * 0.100, pz * 0.86 + 0.115)
    m.box((0, rear - 0.050, h - 0.0275), (item.width, 0.100, 0.055), 'edges', ch=S.soft)
    row(m, at, item.width - 0.004, deep, [1], lean)


def island(m, item):
    """Si gira tutto intorno: quattro cassette per parte, sdraiate come due falde, e in mezzo un colmo. Gli angoli sono tondi e le tavole fanno il giro."""
    w, h, lean, deep, q = item.width, item.height, 13, 0.840, 0.700
    a, seg = math.radians(lean), 2 if m.lod else 5
    loop = lambda wide, r: rounded(wide, wide, r, seg)
    m.prism(loop(w - 0.16, 0.10), 'z', 0, 0.11, 'foot', ch=0.004, skip=('lo', 'hi'))
    if not m.lod:
        m.prism(loop(w - 0.022, 0.130), 'z', 0.110, 0.545, 'inside', ch=0)
    boards = 3
    tall = 0.395 / boards
    for i in range(1 if m.lod else boards):
        high = tall * boards if m.lod else tall
        m.prism(loop(w - 0.010, 0.135), 'z', 0.130 + high * i + 0.008, 0.130 + high * (i + 1) - 0.008, 'crates', ch=S.soft, skip=() if m.lod else ('lo', 'hi'))
    m.prism(loop(w, 0.140), 'z', 0.521, 0.572, 'edges', ch=S.soft)
    y = (0.040 + deep / 2 * math.cos(a)) + 0.012
    under = lambda d: q + (y - d) * math.tan(a) - 0.052         # la quota sotto le cassette, a `d` metri dal mezzo
    roof = [(-0.83, 0.535), (0.83, 0.535), (0.83, under(0.83)), (0.045, under(0.045)), (-0.045, under(0.045)), (-0.83, under(0.83))]
    m.prism(roof, 'x', -w / 2 + 0.075, w / 2 - 0.075, 'inside', ch=0.004)
    # Le due testate: un fianco di legno da bordo a bordo, che sale fin sotto le cassette. Senza, di lato si vedrebbe il vuoto sotto la pendenza.
    over = lambda d: under(d) + 0.014
    cheek = [(-0.845, 0.560), (0.845, 0.560), (0.845, over(0.845)), (0.030, over(0.030)), (-0.030, over(0.030)), (-0.845, over(0.845))]
    for s in (-1, 1):
        m.prism(cheek, 'x', s * (w / 2 - 0.0795) - 0.017, s * (w / 2 - 0.0795) + 0.017, 'crates', ch=0.004)
        m.box((s * (w / 2 - 0.0795), 0, (0.750 + h - 0.055) / 2), (0.039, 0.160, h - 0.055 - 0.750), 'structure', ch=0, skip=('-y', '+y', '-z', '+z', '+x' if s < 0 else '-x'))
    lane = (w - 0.130) / (item.shelves // 2)
    own = item.shelves // 2
    for side in (0, 1):
        row(m, (0, y if side else -y, q), lane, deep, [side * own + k + 1 for k in range(own)], lean, 180 * side, price=False)
    m.box((0, 0, (0.765 + h - 0.055) / 2), (w - 0.144, 0.070, h - 0.055 - 0.765), 'structure', ch=0, skip=('-z', '+z'))
    m.box((0, 0, h - 0.0275), (w - 0.120, 0.110, 0.055), 'edges', ch=S.soft)


def tiers(m, item):
    """Tre file di cassette una sopra l'altra, a gradoni, fra due fianchi: ognuna pende, e sta un po' più indietro di quella sotto."""
    w, h, half, lean, side = item.width, item.height, item.depth / 2, 18, 0.030
    a, lane, rows = math.radians(lean), item.width / 2 - side, [(1.155, -0.325, 0.500), (0.765, -0.387, 0.540), (0.375, -0.430, 0.560)]   # quota in mezzo, dove comincia, quanto è profonda
    foot(m, item)
    less, low = (0, 0.110) if m.lod else (LESS, 0.100)
    flank = [(-0.415, low), (half - LESS, low), (half - LESS, h - 0.055), (half - 0.240, h - 0.055), (0.180, 1.345), (-0.315, 1.185), (-0.415, 0.400)]
    for s in (-1, 1):
        m.prism(flank, 'x', s * (w / 2 - side / 2 - less) - side / 2, s * (w / 2 - side / 2 - less) + side / 2, 'structure', ch=S.soft)
    back = [(0.070, 0.125), (half - 0.004, 0.125), (half - 0.004, h - 0.055), (half - 0.246, h - 0.055), (0.1445, 1.335)]
    m.prism(back, 'x', -w / 2 + side + LESS, w / 2 - side - LESS, 'structure', ch=0.004, skip=('lo', 'hi'))
    q, front, deep = rows[-1]
    under = lambda d: q + (d - front - deep / 2 * math.cos(a)) * math.tan(a) - 0.060
    m.prism([(-0.395, 0.110), (0.080, 0.110), (0.080, under(0.080)), (-0.380, under(-0.380)), (-0.395, 0.180)], 'x', -w / 2 + side + LESS, w / 2 - side - LESS, 'structure', ch=0.004, skip=('lo', 'hi'))
    m.box((0, half - 0.128, h - 0.0275), (w, 0.256, 0.055), 'edges', ch=S.soft)
    for r, (q, front, deep) in enumerate(rows):
        row(m, (0, front + deep / 2 * math.cos(a), q), lane, deep, [r + 1, r + 4], lean, clear=0.29)


def organic(m, item):
    """Il banco del contadino: quattro cesti tondi e intrecciati su un tavolo di legno, e dietro una lavagna con una foglia."""
    w, h, half, lean, q, deep = item.width, item.height, item.depth / 2, 14, 0.700, 0.700
    m.define_zone('slate', '#3f5750', rough=0.85)
    m.define_zone('chalk', '#eef3ea', rough=0.9)
    a, y = math.radians(lean), -0.080
    foot(m, item)
    # Il tavolo: due fianchi pieni con il piano in pendenza, e in mezzo, più in dentro, le doghe.
    under = lambda d: q + (d - y) * math.tan(a) - 0.066
    side = [(-half + 0.094, 0.100), (half - LESS, 0.100), (half - LESS, h - 0.055), (half - 0.062, h - 0.055), (half - 0.110, under(half - 0.110) + 0.010), (-half + 0.070, under(-half + 0.070) + 0.010), (-half + 0.070, under(-half + 0.070) - 0.060)]
    for s in (-1, 1):
        m.prism(side, 'x', s * (w / 2 - 0.0262) - 0.025, s * (w / 2 - 0.0262) + 0.025, 'structure', ch=S.soft)
    top = [(-half + 0.060, under(-half + 0.060) - 0.050), (half - 0.050, under(half - 0.050) - 0.050), (half - 0.050, under(half - 0.050) + 0.002), (-half + 0.060, under(-half + 0.060) + 0.002)]
    m.prism(top, 'x', -w / 2 + 0.042, w / 2 - 0.042, 'structure', ch=0.004, skip=('lo', 'hi'))
    m.box((0, 0.060, 0.330), (w - 0.09, 0.780, 0.480), 'inside', ch=0, skip=('-x', '+x'))
    many = 1 if m.lod else 8
    wide = (w - 0.072) / many
    for k in range(many):
        m.box((-w / 2 + 0.036 + wide * (k + 0.5), -0.335, 0.325), (wide - (0 if m.lod else 0.014), 0.022, 0.440), 'crates', ch=0.004, skip=('+y', '-z'))
    m.box((0, -half + 0.045, under(-half + 0.060) - 0.022), (w, 0.050, 0.058), 'edges', ch=S.soft)

    # La lavagna: la cornice è il dietro del banco, e la foglia si legge anche da lontano.
    z0, z1 = under(half - 0.110) + 0.01, h - 0.055
    m.box((0, half - 0.0335, (0.112 + z1) / 2), (w - 0.100, 0.061, z1 - 0.112), 'slate', ch=0, skip=('-x', '+x', '+z'), cuts=((), (), (z0 + 0.03,)))
    m.box((0, half - 0.040, h - 0.0275), (w, 0.080, 0.055), 'edges', ch=S.soft)
    emblem(m, 'leaf', (0, half - 0.064, (z0 + 0.03 + z1) / 2), 0.245, 'chalk')
    lane = (w - 0.110) / item.shelves
    for k in range(item.shelves):
        x = -w / 2 + 0.055 + lane * (k + 0.5)
        basket(m, (x, y, q), lane - 0.024, deep, lean)
        m.hook(f'board_{k + 1}_1', (x, y, q), size=[round(lane - 0.110, 4), round(deep - 0.090, 4), 0.34], lean=lean)
        m.hook(f'price_{k + 1}', (x, -half + 0.018, under(-half + 0.060) - 0.022))


def basket(m, at, wide, deep, lean, high=0.090):
    """Un cesto di vimini: il bordo arrotolato, due trecce più chiare che girano intorno, e in mezzo l'ombra."""
    (x, y, q), since, seg = at, len(m.v), 1 if m.lod else 3
    loop = lambda by: [(x + a, y + b) for a, b in rounded(wide - 2 * by, deep - 2 * by, 0.110 - by, seg)]
    flat(m, loop(0.010), q, 'liner')
    ring = lambda out, inn, z0, z1, zone, **how: m.prism(loop(out), 'z', z0, z1, zone, holes=[loop(inn)], **how)
    if m.lod:
        ring(0, 0.028, q - 0.052, q + high, 'crates', ch=0, skip=('lo',))
    else:
        ring(0.006, 0.026, q - 0.060, q + high - 0.02, 'inside', ch=0, skip=('hi',))
        for z in (q - 0.046, q + 0.006):
            ring(0.0, 0.020, z, z + 0.040, 'crates', ch=0, skip=('lo',))
        ring(-0.006, 0.030, q + high - 0.034, q + high, 'crates', ch=0.010)
    m.tilt(since, at, lean)


def herbs(m, item):
    """Un tavolino da serra: sopra tre vassoi bassi per le erbe, sotto i vasi di coccio, che dicono da soli che cosa si vende qui."""
    w, h, half, q = item.width, item.height, item.depth / 2, 0.720
    m.define_zone('clay', '#c96f4a', rough=0.8)
    m.define_zone('herb', '#5f9e3f', rough=0.7)
    post, back = 0.050, half - 0.040
    foot(m, item, True)
    for s in (-1, 1):
        x = s * (w / 2 - post / 2)
        m.box((x, -half + 0.1185, 0.0475 + q / 2), (post, post, q - 0.125), 'structure', ch=S.soft, skip=('-z',))
        m.box((x, half - 0.0262, (0.11 + h - 0.055) / 2), (post, 0.050, h - 0.165), 'structure', ch=S.soft, skip=('-z', '+z'))
        m.box((x, 0.035, q - 0.080), (post - 0.010, 0.80, 0.070), 'structure', ch=0.004, skip=('-y', '+y'))
    m.box((0, back + 0.016, (0.10 + h - 0.05) / 2), (w - 2 * post + 0.01, 0.022, h - 0.15), 'inside', ch=0, skip=('-x', '+x', '-z', '+z'), cuts=((), (), (q - 0.05, q + 0.06)))
    slats = 1 if m.lod else 4                                   # il graticcio dietro: doghe larghe, con l'ombra in mezzo
    for k in range(slats):
        tall = (h - 0.055 - 0.760) / slats
        m.box((0, back - 0.004, 0.760 + tall * (k + 0.5)), (w - 2 * post + 0.016, 0.022, tall - (0 if m.lod else 0.014)), 'crates', ch=0.004, skip=('+y', '-x', '+x'))
    m.box((0, half - 0.034, h - 0.0275), (w, 0.068, 0.055), 'edges', ch=S.soft)
    m.box((0, -half + 0.062, q - 0.040), (w, 0.052, 0.060), 'edges', ch=S.soft)
    m.box((0, 0.015, q - 0.032), (w - 0.020, 0.845, 0.030), 'structure', ch=0, skip=('-y',))
    lane, front, rear, high = (w - 0.016) / 3, -half + 0.080, back - 0.016, 0.050
    y = (front + rear) / 2
    m.box((0, y, q - 0.009), (3 * lane - 0.02, rear - front - 0.01, 0.018), 'liner', ch=0, skip=('-z', '-x', '+x', '-y', '+y'), cuts=([(k - 1) * lane + o for k in range(3) for o in (-0.1, 0, 0.1)], (front + 0.06, y, rear - 0.06), ()))
    for k in range(4):                                          # le sponde dei vassoi: fra due ce n'è una sola
        m.box(((k - 1.5) * lane - (k // 3) * 0.009 + (k == 0) * 0.009, y, q + (high - 0.018) / 2), (0.018 if k in (0, 3) else 0.026, rear - front - 0.006, high + 0.018), 'crates', ch=0.004, skip=('-z',))
    for s in (-1, 1):
        m.box((0, y + s * ((rear - front) / 2 - 0.009), q + (high - 0.018) / 2), (3 * lane - 0.008, 0.018, high + 0.0245), 'crates', ch=0.004, skip=('-z',))
    for k in range(3):
        x = (k - 1) * lane
        m.hook(f'board_{k + 1}_1', (x, y, q), size=[round(lane - 0.058, 4), round(rear - front - 0.050, 4), 0.34])
        m.hook(f'price_{k + 1}', (x, -half + 0.034, q - 0.040))
        pot(m, (x, -0.16, 0.110), 0.118, k)


def pot(m, at, r, k):
    """Un vaso di coccio con il suo cespuglio."""
    x, y, z = at
    m.lathe((x, y, z), [(r * 0.68, 0), (r * 0.94, 0.150)], 'clay', seg=6 if m.lod else 10, caps=(True, False))
    m.lathe((x, y, z), [(r * 0.94, 0.146), (r * 1.10, 0.148), (r * 1.10, 0.190), (r * 0.9, 0.192)], 'clay', seg=12, caps=(False, False), detail=True)
    bush = [(r * 0.90, 0.178), (r * 1.20, 0.240), (r * 1.08, 0.320), (r * 0.60, 0.376), (0, 0.392)]
    m.lathe((x, y, z), bush[:1] + bush[2::2] if m.lod else bush, 'herb', seg=7 if m.lod else 9, caps=(True, False), turn=0.5 + k * 0.3)
