"""Freezer a pozzetto e isole fredde (kit-chest-freezer): 025, 027, 028, 029, 032, 033. La merce si guarda e si prende da sopra."""
import math

from furniture.emblem import snowflake
from furniture.produce_crate import around
from kit import GLASS, rounded, shelf_cell
from style import fixtures as S

READY = ['025', '027', '028', '029', '032', '033']
LESS = 0.0012                                   # quanto stanno più in dentro i pezzi sotto: due facce mai sullo stesso piano
WALL = 0.080                                    # quanto sono spesse le pareti: dentro c'è l'isolante


def chest_freezer(m, item):
    frozen = item.code != '025'
    m.define_zone('panels', paint=True, rough=0.45)
    m.define_zone('frame', '#9cc4d8' if frozen else None, paint=True, rough=0.4)
    m.define_zone('handles', paint=True, rough=0.4)
    m.define_zone('bands', paint=True, rough=0.5)
    m.define_zone('inner', '#d9eef8' if frozen else '#fafcfc', rough=0.6, glow=0.20)
    m.define_zone('rail', '#f7f7f2', rough=0.5)
    m.define_zone('dark', '#59666b', rough=0.8)
    m.define_zone('glass', '#cfe6ee', rough=0.1)
    {'025': island, '032': ice_cream, '033': combo}.get(item.code, chest)(m, item)
    w, half, many = item.width, item.depth / 2, item.shelves
    for name in ('take', 'staff'):
        if item.customers == 'tutti':
            for k, (x, y) in enumerate(around(item), 1):
                m.hook(f'{name}_{k}', (x, y, 0), boards=list(range(1, many + 1)))
            continue
        own = many // (2 if item.customers == 'due-lati' else 1)
        for c in range(1, w + 1):
            mine = [n for n in range(1, own + 1) if c in shelf_cell(n, own, w)]
            m.hook(f'{name}_{c}', (-w / 2 + c - 0.5, -half - 0.5, 0), boards=mine)
            if own < many:                      # dietro si conta allo stesso modo, guardando quel lato
                m.hook(f'{name}_{w + c}', (w / 2 - c + 0.5, half + 0.5, 0), boards=[own + n for n in mine])


def only(face):
    return tuple(f for f in ('-x', '+x', '-y', '+y', '-z', '+z') if f != face)


def steps(a, b, most=0.5):
    """Dove tagliare una parete lunga: con dei punti in mezzo le ombre restano negli angoli."""
    n = max(2, math.ceil((b - a) / most))
    return [a + 0.07] + [a + (b - a) * k / n for k in range(1, n)] + [b - 0.07]


def well(m, x0, x1, y0, y1, q, top, lights=True):
    """Una vasca vista da dentro: il fondo e le quattro pareti chiare. Fuori non si vede niente."""
    xs, ys, zs = steps(x0, x1), steps(y0, y1), (q + 0.06,)
    x, y, z = (x0 + x1) / 2, (y0 + y1) / 2, (q + top) / 2
    m.box((x, y, q - 0.005), (x1 - x0, y1 - y0, 0.010), 'inner', ch=0, skip=only('+z'), cuts=(xs, ys, ()))
    m.box((x, y0 - 0.005, z), (x1 - x0, 0.010, top - q), 'inner', ch=0, skip=only('+y'), cuts=(xs, (), zs))
    m.box((x, y1 + 0.005, z), (x1 - x0, 0.010, top - q), 'inner', ch=0, skip=only('-y'), cuts=(xs, (), zs))
    m.box((x0 - 0.005, y, z), (0.010, y1 - y0, top - q), 'inner', ch=0, skip=only('+x'), cuts=((), ys, zs))
    m.box((x1 + 0.005, y, z), (0.010, y1 - y0, top - q), 'inner', ch=0, skip=only('-x'), cuts=((), ys, zs))


def ring(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def vents(m, x, y, z, turn=0):
    """La griglia del motore, in basso davanti: tre tagli scuri."""
    since = len(m.v)
    for k in range(3):
        m.box((x, y, z + 0.032 * k), (0.34, 0.006, 0.014), 'dark', ch=0.002, skip=('+y',), detail=True)
    m.tilt(since, (0, 0, 0), spin=turn)


def chest(m, item):
    """Il pozzetto: una cassa con la vasca profonda e, sopra, i coperchi di vetro che scorrono uno sull'altro. Quello a isola ha due lati e i coperchi curvi."""
    w, half, sides = item.width, item.depth / 2, 2 if item.customers == 'due-lati' else 1
    bays = item.shelves // sides
    rim = 0.800 if sides == 2 else 0.840                        # dove si appoggiano i coperchi
    q, x1, y0, y1 = rim - item.clear - 0.002, w / 2 - WALL, -half + WALL, half - WALL
    shell = 0.020                                               # di quanto la cassa sta in dentro rispetto al bordo, davanti
    back = half - shell if sides == 2 else half - LESS
    m.box((0, 0 if sides == 2 else 0.030, 0.050), (w, 2 * half - (0.12 if sides == 2 else 0.06), 0.100), 'dark', ch=S.soft)
    body = ring(-w / 2 + LESS, w / 2 - LESS, -half + shell, back)
    m.prism(body, 'z', 0.094, rim - 0.050, 'panels', ch=S.soft, skip=('hi',))
    m.prism(ring(-w / 2, w / 2, -half, half), 'z', rim - 0.056, rim, 'frame', ch=S.bevel, holes=[ring(-x1, x1, y0, y1)])
    well(m, -x1 - 0.002, x1 + 0.002, y0 - 0.002, y1 + 0.002, q, rim - 0.050)

    lane = 2 * x1 / bays
    for side in range(sides):
        since = len(m.v)
        m.box((0, -half + shell - 0.004, 0.585), (w - 0.10, 0.014, 0.170), 'bands', ch=0.004, skip=('+y',))
        for k in range(bays):
            snowflake(m, (-x1 + lane * (k + 0.5), -half + shell - 0.011, 0.585), 0.115, 'rail')
        m.tilt(since, (0, 0, 0), spin=180 * side)
        vents(m, w / 2 - 0.32, -half + shell - 0.002, 0.190, 180 * side)
    for k in range(1, bays):                                    # i divisori: bassi, la merce passa sopra
        m.box((-x1 + lane * k, 0, q + 0.110), (0.014, y1 - y0 + 0.004, 0.220), 'rail', ch=0.004, skip=('-y', '+y', '-z'))
    if sides == 2:
        m.box((0, 0, q + 0.150), (2 * x1 + 0.004, 0.024, 0.300), 'rail', ch=0.004, skip=('-x', '+x', '-z'))

    for side in range(sides):
        way = -1 if side else 1
        deep = (y1 - y0) / sides - 0.030
        for k in range(bays):
            n, x = side * bays + k + 1, way * (-x1 + lane * (k + 0.5))
            m.hook(f'board_{n}_1', (x, way * (y0 + 0.015 + deep / 2), q), size=[round(lane - 0.050, 4), round(deep, 4), item.clear], **({'back': True} if side else {}))
            m.hook(f'price_{n}', (x, way * (-half - 0.0005), rim - 0.028))

    # I coperchi: uno più alto e uno più basso, così quello che si apre passa sopra o sotto quello accanto.
    for k in range(bays):
        high, go = rim + 0.014 + 0.024 * (k % 2), 1 if k < bays - 1 else -1
        a, b = -x1 + lane * k - 0.022, -x1 + lane * (k + 1) + 0.022
        boards = [k + 1] + ([2 * bays - k] if sides == 2 else [])
        m.begin_part(f'pivot_{k + 1}', ((a + b) / 2, 0, high), kind='slide', amount=round(go * lane * 0.92, 4), boards=boards)
        lid(m, a, b, y0 - 0.035, y1 + 0.035, high, 0.050 if sides == 2 else 0, b if go < 0 else a, sides)
        m.end_part()


def lid(m, x0, x1, y0, y1, z, rise, edge, sides):
    """Un coperchio di vetro nel suo telaio. rise: di quanto è più alto in mezzo. edge: il lato da cui si tira, dove c'è la maniglia."""
    bar, n, mid = 0.036, 1 if not rise else 2 if m.lod else 8, (y0 + y1) / 2
    line = [(y0 + (y1 - y0) * k / n, z + rise * (1 - (2 * k / n - 1) ** 2)) for k in range(n + 1)]
    for s, x in ((1, x0), (-1, x1)):
        m.prism([(y, h - 0.010) for y, h in line] + [(y, h + 0.010) for y, h in line[::-1]], 'x', min(x, x + s * bar), max(x, x + s * bar), 'frame', ch=0.003 if not rise else 0)
    for s, y in ((1, y0), (-1, y1)):
        m.box(((x0 + x1) / 2, y + s * (bar / 2 + 0.0015), z + (0.004 if rise else -0.001)), (x1 - x0 - 2 * bar + 0.004, bar, 0.015 if not rise else 0.026), 'frame', ch=0.003, skip=('-x', '+x'))
    for (a, p), (b, q) in zip(line, line[1:]):
        m.add([(x0 + bar / 2, a, p), (x1 - bar / 2, a, p), (x1 - bar / 2, b, q), (x0 + bar / 2, b, q)], [(0, p - q, b - a)] * 4, [[0, 1, 2, 3]], 'glass', kind=GLASS)
    x = edge + (bar / 2 if edge == x0 else -bar / 2)
    for s in range(sides):
        y = mid - (y1 - y0) * (0 if sides == 1 else 0.30 * (1 if s else -1))
        up = z + rise * (1 - ((2 * y - y0 - y1) / (y1 - y0)) ** 2)
        m.box((x, y, up + 0.016), (0.026, 0.30, 0.026), 'handles', ch=S.soft, skip=('-z',))


def island(m, item):
    """L'isola refrigerata: ci si gira intorno. Dodici vaschette, sei per parte, il paracolpi e in mezzo un colmo che dà luce."""
    w, d, h, rim, q = item.width, item.depth, item.height, 0.800, 0.640
    seg, own = 2 if m.lod else 5, item.shelves // 2
    loop = lambda by: rounded(w - 2 * by, d - 2 * by, 0.160 - by, seg)
    m.prism(loop(0.050), 'z', 0, 0.110, 'dark', ch=S.soft)
    m.prism(loop(0.016), 'z', 0.100, rim - 0.056, 'panels', ch=S.soft, skip=('hi',))
    m.prism(loop(0.002), 'z', 0.240, 0.310, 'handles', ch=S.bevel)
    m.prism(loop(0.008), 'z', 0.480, 0.620, 'bands', ch=S.soft)
    x1, y1 = w / 2 - 0.100, d / 2 - 0.100
    hole = rounded(2 * x1, 2 * y1, 0.060, seg)
    m.prism(loop(0), 'z', rim - 0.062, rim, 'frame', ch=S.bevel, holes=[hole])
    well(m, -x1 - 0.002, x1 + 0.002, -y1 - 0.002, y1 + 0.002, q, rim - 0.056)
    lane = 2 * x1 / own
    for k in range(1, own):
        m.box((-x1 + lane * k, 0, q + 0.030), (0.014, 2 * y1 + 0.004, 0.060), 'rail', ch=0.004, skip=('-y', '+y', '-z'))

    # Il colmo: un pannello stretto con la fascia in cima, sotto cui corre la luce.
    m.box((0, 0, (q + h - 0.090) / 2), (2 * x1 + 0.004, 0.050, h - 0.090 - q), 'rail', ch=0, skip=('-x', '+x', '-z', '+z'), cuts=(steps(-x1, x1), (), (q + 0.06,)))
    m.box((0, 0, h - 0.050), (w - 0.120, 0.130, 0.100), 'bands', ch=S.bevel)
    for s in (-1, 1):
        m.box((s * (w / 2 - 0.085), 0, (rim - 0.01 + h - 0.090) / 2), (0.040, 0.070, h - 0.090 - rim + 0.02), 'frame', ch=0.004, skip=('-z', '+z'))
    deep = y1 - 0.060
    for side in (0, 1):
        way = -1 if side else 1
        for k in range(own):
            n, x = side * own + k + 1, way * (-x1 + lane * (k + 0.5))
            m.hook(f'board_{n}_1', (x, way * (-y1 + 0.012 + deep / 2), q), size=[round(lane - 0.040, 4), round(deep, 4), 0.30], **({'back': True} if side else {}))
            m.hook(f'price_{n}', (x, way * (-d / 2 - 0.0005), rim - 0.031))


def ice_cream(m, item):
    """La vetrina dei gelati: tre corsie che pendono verso chi compra, due coperchi di vetro inclinati e, sulla testata, tre coni."""
    for name, color in (('wafer', '#d9a154'), ('cream', '#fff3d6'), ('berry', '#f08bb0'), ('cocoa', '#6b4a3a')):
        m.define_zone(name, color, rough=0.6)
    w, h, half, wall, lean = item.width, item.height, item.depth / 2, 0.050, 12
    a, x1, y0, y1, q = math.radians(lean), w / 2 - wall, -0.420, 0.290, 0.610
    top = lambda y: 0.812 + (y - y0) * 0.30                     # il piano dei coperchi: sale verso il dietro
    m.box((0, 0.030, 0.050), (w, 2 * half - 0.06, 0.100), 'dark', ch=S.soft)
    flank = [(-half + 0.020, 0.094), (half - LESS, 0.094), (half - LESS, h - 0.190), (y1, h - 0.190), (y1, top(y1) - 0.020), (-half + 0.060, top(-half + 0.060) - 0.020), (-half + 0.020, top(-half + 0.060) - 0.050)]
    for s in (-1, 1):
        x = s * (w / 2 - wall / 2 - LESS)
        m.prism(flank, 'x', x - wall / 2, x + wall / 2, 'panels', ch=S.soft)
    front = top(y0) - 0.030
    m.box((0, -half + 0.0505, (0.110 + front) / 2), (2 * x1 + 0.006, 0.056, front - 0.110), 'panels', ch=S.soft, skip=('-x', '+x'))
    m.box((0, -half + 0.021, 0.500), (2 * x1 + 0.004, 0.018, 0.250), 'bands', ch=0.004, skip=('+y', '-x', '+x'))
    m.box((0, -half + 0.057, front + 0.012), (w, 0.112, 0.050), 'frame', ch=S.bevel)
    m.box((0, (y1 + half) / 2 - 3 * LESS, (0.110 + h - 0.190) / 2), (2 * x1 + 0.006, half - y1, h - 0.300), 'panels', ch=0, skip=('-x', '+x', '+z', '-y'))
    m.box((0, y1 - 0.005, (0.5 + top(y1)) / 2 + 0.02), (2 * x1 + 0.006, 0.010, top(y1) + 0.04 - 0.5), 'inner', ch=0, skip=only('-y'), cuts=((-0.3, 0, 0.3), (), (0.74, 0.90)))
    for s in (-1, 1):
        m.box((s * (x1 - 0.0015), (y0 + y1) / 2, 0.640), (0.004, y1 - y0, 0.300), 'inner', ch=0, skip=only('-x' if s > 0 else '+x'), cuts=((), (-0.2, 0.05), (0.56, 0.70)))

    # Il fondo inclinato, i divisori e la sponda che ferma la merce.
    mid, deep, since = (y0 + y1) / 2, (y1 - y0) / math.cos(a), len(m.v)
    lane = 2 * x1 / item.shelves
    m.box((0, mid, q - 0.012), (2 * x1 + 0.004, deep + 0.030, 0.024), 'inner', ch=0, skip=('-x', '+x', '-y', '+y'), cuts=([(k - 1) * lane + o for k in range(3) for o in (-0.1, 0, 0.1)], (mid - 0.25, mid, mid + 0.25), ()))
    for k in (1, 2):
        m.box((-x1 + lane * k, mid, q + 0.045), (0.014, deep + 0.02, 0.090), 'rail', ch=0.004, skip=('-z', '-y', '+y'))
    m.box((0, mid - deep / 2 + 0.084, q + 0.022), (2 * x1 + 0.004, 0.016, 0.050), 'rail', ch=0.004, skip=('-x', '+x', '-z'))
    m.tilt(since, (0, mid, q), lean)
    for k in range(3):
        x = -x1 + lane * (k + 0.5)
        long = deep - 0.125
        m.hook(f'board_{k + 1}_1', (x, mid + 0.034 * math.cos(a), q + 0.034 * math.sin(a)), size=[round(lane - 0.030, 4), round(long, 4), item.clear], lean=lean)
        m.hook(f'price_{k + 1}', (x, -half + 0.0005, front + 0.012))

    # La testata, con i tre coni.
    m.box((0, (y1 + half) / 2 - 0.004, h - 0.100), (w, half - y1 + 0.008, 0.200), 'bands', ch=S.bevel)
    for k, scoop in enumerate(('cream', 'berry', 'cocoa')):
        x, y, seg = (k - 1) * 0.28, y1 - 0.018, 12
        m.lathe((x, y, h - 0.180), [(0.006, 0), (0.050, 0.100)], 'wafer', seg=seg, caps=(False, False))
        ball = [(0.046, 0), (0.058, 0.014), (0.056, 0.036), (0.036, 0.060), (0, 0.068)]
        m.lathe((x, y, h - 0.086), ball[1:2] + ball[4:] if m.lod else ball, scoop, seg=seg, caps=(True, False))

    for k, (x0, x2) in enumerate(((-x1 - 0.022, 0.020), (-0.020, x1 + 0.022))):
        z = 0.008 + 0.024 * k
        m.begin_part(f'pivot_{k + 1}', ((x0 + x2) / 2, 0, top(0)), kind='slide', amount=0.42 * (-1 if k else 1), boards=[[1, 2], [3]][k])
        since, long = len(m.v), (y1 - y0) / math.cos(math.atan(0.30)) - 0.012
        lid(m, x0, x2, mid - long / 2, mid + long / 2, top(mid) + z, 0, x2 if k else x0, 1)
        m.tilt(since, (0, mid, top(mid)), math.degrees(math.atan(0.30)))
        m.end_part()


def combo(m, item):
    """Due lati uguali. In basso tre vasche, e sopra, un po' più indietro, un armadio con le ante di vetro e due ripiani uno sull'altro."""
    w, h, half = item.width, item.height, item.depth / 2
    own, rim, q, x1 = item.shelves // 2, 0.700, 0.460, w / 2 - WALL
    low, sky, face = 0.960, h - 0.190, -half + 0.150            # il fondo e il cielo dell'armadio, e il filo delle sue ante
    levels = [1.420, 1.040]
    m.box((0, 0, 0.050), (w, 2 * half - 0.12, 0.100), 'dark', ch=S.soft)
    m.prism(ring(-w / 2 + LESS, w / 2 - LESS, -half + 0.020, half - 0.020), 'z', 0.094, rim - 0.050, 'panels', ch=S.soft, skip=('hi',))
    hole = [ring(-x1, x1, -half + WALL, -0.034), ring(-x1, x1, 0.034, half - WALL)]
    m.prism(ring(-w / 2, w / 2, -half, half), 'z', rim - 0.056, rim, 'frame', ch=S.bevel, holes=hole)
    # i fianchi e la parete in mezzo tengono su l'armadio
    for s in (-1, 1):
        foot = rim if m.lod else rim - 0.010
        flank = [(-half + 0.030, foot), (half - 0.030, foot), (-face, low - 0.060), (-face, sky + (0 if m.lod else 0.05)), (face, sky + (0 if m.lod else 0.05)), (face, low - 0.060)]
        x = s * (w / 2 - 0.025 - (0 if m.lod else LESS))
        m.prism(flank, 'x', x - 0.025, x + 0.025, 'panels', ch=S.soft)
    m.box((0, 0, (rim - 0.01 + sky) / 2), (w - 0.10, 0.060, sky - rim + 0.01), 'inner', ch=0, skip=('-x', '+x', '-z', '+z'), cuts=(steps(-x1, x1), (), (0.84, 1.10, 1.25, 1.50, 1.66)))
    m.box((0, 0, low + 0.015), (w - 0.094, -2 * face - 0.012, 0.060), 'panels', ch=S.soft, skip=('-x', '+x'))
    m.box((0, 0, sky + 0.016), (w - 0.094, -2 * face, 0.012), 'inner', ch=0, skip=('-x', '+x', '-y', '+y'), cuts=(steps(-x1, x1), (-0.4, 0, 0.4), ()))
    under = 0.156 if m.lod else 0.060                           # da lontano finisce appena sotto le fasce: più in là i suoi angoli sarebbero al buio, e con loro tutto il tetto
    m.box((0, 0, h - 0.0995), (w - 4 * LESS, -2 * face - under, 0.191), 'panels', ch=S.soft, skip=('-z', '-y', '+y'), cuts=([c + o for c in (-w / 4, w / 4) for o in (-0.42, -0.29, 0.29, 0.42)], (-0.42, -0.29, 0.29, 0.42), ()))
    for k in range(2):
        fan(m, ((2 * k - 1) * w / 4, 0, h - 0.004))

    lane, door = 2 * x1 / (own - 2), (w - 0.100) / 4
    for side in (0, 1):
        since, way, spin = len(m.v), -1 if side else 1, 180 * side
        place = lambda x, y, z: (way * x, way * y, z)
        well(m, -x1 - 0.002, x1 + 0.002, -half + WALL - 0.002, -0.028, q, rim - 0.050)
        for k in range(1, own - 2):
            m.box((-x1 + lane * k, (-half + WALL - 0.03) / 2, q + 0.080), (0.014, half - WALL - 0.026, 0.160), 'rail', ch=0.004, skip=('-y', '+y', '-z'))
        m.box((0, -half + 0.016, 0.480), (w - 0.10, 0.014, 0.170), 'bands', ch=0.004, skip=('+y',))
        m.box((0, face + 0.030, h - 0.095), (w, 0.100, 0.190), 'bands', ch=S.bevel)
        for k in range(4) if not m.lod else (0, 3):
            snowflake(m, (-w / 2 + k + 0.5, face - 0.020, h - 0.095), 0.140, 'rail')
        depth = -face - 0.045 - 0.030                           # quanto sono profondi i ripiani dell'armadio
        for z in levels[:1]:
            m.box((0, face + 0.045 + depth / 2, z - 0.011), (w - 0.096, depth + 0.004, 0.022), 'inner', ch=0, skip=('-x', '+x', '+y'), cuts=(steps(-x1, x1), (-0.4,), ()))
            m.box((0, face + 0.0495, z - 0.012), (w - 0.098, 0.018, 0.042), 'rail', ch=0.004, skip=('-x', '+x'))
        m.box((0, face + 0.045 + depth / 2, levels[1] - 0.006), (w - 0.096, depth + 0.004, 0.012), 'inner', ch=0, skip=('-x', '+x', '+y', '-z'), cuts=(steps(-x1, x1), (-0.4,), ()))
        for k in (2, 3):                                        # due ante su quattro restano ferme: le parti mobili di un arredo sono al massimo quattro
            leaf(m, k, door, face, low + 0.050, sky - 0.004, w, True)
        m.tilt(since, (0, 0, 0), spin=spin)
        for k in (0, 1):
            left = k % 2 == 0
            x = -w / 2 + 0.050 + door * (k + (0 if left else 1)) + (0.016 if left else -0.016)
            m.begin_part(f'pivot_{2 * side + k + 1}', place(x, face + 0.016, 0), amount=-95 if left else 95, boards=[side * own + k + 1])
            since = len(m.v)
            leaf(m, k, door, face, low + 0.050, sky - 0.004, w)
            m.tilt(since, (0, 0, 0), spin=spin)
            m.end_part()
        more = {'back': True} if side else {}
        for k, z in enumerate(levels):
            n, deep = side * own + k + 1, depth - 0.030
            m.hook(f'board_{n}_1', place(0, face + 0.065 + deep / 2, z), size=[round(w - 0.24, 4), round(deep, 4), 0.34], **more)
            m.hook(f'price_{n}', place(0, face + 0.039, z - 0.012))
        for k in range(own - 2):
            n, deep = side * own + k + 3, half - WALL - 0.060
            m.hook(f'board_{n}_1', place(-x1 + lane * (k + 0.5), -half + WALL + 0.012 + deep / 2, q), size=[round(lane - 0.050, 4), round(deep, 4), 0.34], **more)
            m.hook(f'price_{n}', place(-x1 + lane * (k + 0.5), -half - 0.0005, rim - 0.028))


def leaf(m, k, door, face, z0, z1, w, still=False):
    """Un'anta di vetro dell'armadio, con la maniglia dalla parte che si apre."""
    left, x0 = k % 2 == 0, -w / 2 + 0.050 + door * k
    less = 0 if left else 0.0015                                # una sì e una no un filo più in dentro: dove si toccano, due facce mai sullo stesso piano
    a, b, y = x0 - 0.005, x0 + door + 0.005, face - 0.003 + S.leaf / 2 + less
    cx, cz, tall = (a + b) / 2, (z0 + z1) / 2, z1 - z0 - 2 * less
    for s in (-1, 1) if not m.lod else ():
        m.box((cx + s * (b - a - S.frame) / 2, y, cz), (S.frame, S.leaf, tall), 'frame', ch=S.soft + 0.003)
        m.box((cx, y, cz + s * (tall - S.frame - 0.003) / 2), (b - a - 2 * S.frame + 0.012, S.leaf - 0.004, S.frame), 'frame', ch=S.soft, skip=('-x', '+x'))
    if m.lod:                                                   # da lontano, di un'anta ferma basta il davanti
        hide = ('+y', '-z', '+z') + (('-x', '+x') if still else ())
        for s in (-1, 1):
            m.box((cx + s * (b - a - S.frame) / 2, y, cz), (S.frame, S.leaf, tall), 'frame', skip=hide)
            m.box((cx, y, cz + s * (tall - S.frame) / 2), (b - a - 2 * S.frame, S.leaf - 0.004, S.frame), 'frame', skip=('-x', '+x', '+y', '-z', '+z') if still else ('-x', '+x', '+y'))
    m.pane((cx, y, cz), b - a - 2 * S.frame + 0.006, tall - 2 * S.frame + 0.006, 'glass')
    x, out, mid, half = (b - 0.032 if left else a + 0.032), face - 0.050, 1.300, 0.220
    if m.lod:
        return m.box((x, out + 0.016, mid), (0.030, 0.032, 2 * half), 'handles', skip=('+y', '-z'))
    m.tube([(x, y, mid - half), (x, out + 0.022, mid - half), (x, out, mid - half + 0.026), (x, out, mid + half - 0.026), (x, out + 0.022, mid + half), (x, y, mid + half)], S.grip, 'handles', seg=8, caps=False)


def fan(m, at):
    """Una ventola sul tetto: dall'alto dice che è un freezer."""
    seg = 12 if m.lod else 20
    m.lathe(at, [(0.235, 0), (0.220, 0.024), (0.170, 0.024)], 'frame', seg=seg, caps=(False, False))
    m.lathe(at, [(0.172, 0.0235), (0.170, 0.024)], 'dark', seg=seg, caps=(False, True))
    m.lathe(at, [(0.055, 0.022), (0.048, 0.034)], 'frame', seg=12, caps=(False, True), detail=True)
