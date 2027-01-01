"""Scaffali del magazzino (kit-warehouse-rack): da 118 a 124. Grigio e antracite, senza i colori dell'azienda (AS-19)."""
import math

from kit import board_levels, shelf_cell, split_shelves
from style import fixtures as S

READY = ['118', '124']
GREY, DARK = '#c3cbcc', '#39464b'
POST, DECK, BEAM = S.post, 0.028, 0.060         # i montanti, il piano, la trave che lo regge. Fra due montanti stanno due colli medi
CRATE = 0.40                                    # quanto resta libero sopra un piano: il collo più alto è di 38 cm
LOW, HIGH = 0.13, 1.60                          # il primo piano e l'ultimo
WITHIN = 0.0012                                 # quanto pannelli e piani stanno dentro il filo dei montanti: due facce mai sullo stesso piano


def warehouse_rack(m, item):
    m.define_zone('structure', DARK, paint=True, rough=0.5)
    m.define_zone('shelves', GREY, paint=True, rough=0.55)
    m.define_zone('steel', '#8b979a', rough=0.5)                # ciò che tiene insieme: attacchi, piedini, traversi e croci
    (cooled if item.climate == 'freddo' else open_rack)(m, item)
    for c in range(1, item.width + 1):
        m.hook(f'staff_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0), boards=[k for k in range(1, item.shelves + 1) if c in shelf_cell(k, item.shelves, item.width)])


def open_rack(m, item):
    w, h = item.width, item.height
    levels = board_levels(CRATE, DECK + BEAM, LOW, HIGH, h)
    front, rear = -item.depth / 2 + 0.001, item.depth / 2 - 0.001
    uprights = [(w - POST) * (c / item.width - 0.5) for c in range(item.width + 1)]      # due scaffali vicini si toccano: in mezzo non si vede niente (AS-148)
    frames(m, uprights, front, rear, h, levels)
    bays = [(x0 + POST / 2, x1 - POST / 2) for x0, x1 in zip(uprights, uprights[1:])]
    for x0, x1 in bays:
        back_cross(m, x0, x1, rear, levels)
    for q in levels:
        deck(m, bays, front, rear, q)
    boards(m, item, levels, front, rear)


def cooled(m, item):
    """Lo scaffale refrigerato: gli stessi montanti e gli stessi piani dentro tre pannelli isolanti. Dietro, in alto, soffia il freddo: due
    ventole e un fiocco di neve su una faccia inclinata verso chi guarda dall'alto."""
    m.define_zone('shell', '#c3ced2', rough=0.5)                # i pannelli isolanti e la cassa del freddo
    m.define_zone('inside', '#d3e8f1', rough=0.6, glow=0.16)
    m.define_zone('dark', '#2b363a', rough=0.7)
    m.define_zone('ice', '#1f86c8', rough=0.5)
    w, h, panel = item.width, item.height, 0.042
    front, rear = -item.depth / 2 + 0.001, item.depth / 2 - 0.001
    low, lip, slope = 1.70, 1.745, (-0.075, 0.170)              # la cassa: dove comincia, da dove sale la faccia inclinata, e fra quali profondità
    levels = board_levels(CRATE, DECK + BEAM, LOW, HIGH, low)
    uprights = [(w - POST) * (c / item.width - 0.5) for c in range(item.width + 1)]
    tall, wall = 1.66, rear - panel                             # i montanti davanti; dove comincia il pannello dietro

    # Tre pannelli. I due fianchi scendono verso il davanti: da sopra e di lato si vede che cosa c'è sui piani.
    for s in (-1, 1):
        x0, x1 = sorted((s * w / 2, s * (w / 2 - panel)))
        m.prism([(front + 0.0515, 0.03), (rear, 0.03), (rear, h - 0.012), (slope[1] + 0.01, h - 0.012), (slope[0] - 0.012, lip + 0.02), (front + 0.0515, tall - 0.03)], 'x', x0, x1, 'shell', ch=S.soft)      # comincia dietro il montante: sono tutti e due sul filo
        m.box((s * (w / 2 - panel + 0.0015), (front + 0.044 + wall) / 2, (LOW + tall - 0.05) / 2), (0.006, wall - front - 0.044, tall - 0.05 - LOW), 'inside', ch=0,
              cuts=((), (-0.2, 0.2), edges(levels)), skip=(('-x', '+x')[s > 0], '-y', '+y', '-z', '+z'))
    m.box((0, rear - panel / 2 - 0.0015, h / 2), (w - 0.02, panel - 0.003, h - 0.06), 'shell', ch=0, skip=('-x', '+x', '-y', '-z', '+z'))
    m.box((0, wall - 0.003, (LOW + low) / 2), (w - 2 * panel, 0.006, low - LOW + 0.01), 'inside', ch=0, cuts=((-w / 4, 0, w / 4), (), edges(levels)), skip=('-x', '+x', '+y', '-z', '+z'))

    # Davanti tre montanti, e i piani come negli altri scaffali.
    for x in uprights:
        m.box((x, front + 0.006 + POST / 2, tall / 2), (POST, POST, tall), 'structure', skip=('-z',), cuts=((), (), [z for q in levels for z in (q - DECK - BEAM - 0.02, q + 0.02)]))
    base = 0.03 + (0 if m.lod else S.soft)                      # fino a dove comincia il fianco dei pannelli: tutti e due sul filo
    m.box((0, (front + rear) / 2 + 0.03, base / 2), (w, rear - front - 0.10, base), 'structure', ch=S.soft, skip=('-z', '+z'))
    for q in levels:
        deck(m, [(x0 + POST / 2, x1 - POST / 2) for x0, x1 in zip(uprights, uprights[1:])], front, wall + 0.032, q, within=0.02)      # qui finisce dentro i pannelli
    boards(m, item, levels, front, wall + 0.032)

    # La cassa del freddo, da un fianco all'altro.
    m.prism([(slope[0], low), (rear - 0.006, low), (rear - 0.006, h - 0.022), (slope[1], h - 0.022), (slope[0], lip)], 'x', -w / 2 + panel - 0.004, w / 2 - panel + 0.004, 'shell', ch=0, skip=('lo', 'hi'))
    since, middle = len(m.v), (0, (slope[0] + slope[1]) / 2, (lip + h - 0.022) / 2)
    for c in range(item.width):
        fan(m, ((c - (item.width - 1) / 2) * 1.10, *middle[1:]), 0.142)
    snowflake(m, middle, 0.135)
    m.tilt(since, middle, lean=math.degrees(math.atan2(h - 0.022 - lip, slope[1] - slope[0])))


def fan(m, c, r):
    """Una ventola vista da sopra: l'anello, il fondo scuro, cinque pale e il mozzo."""
    x, y, z = c
    m.lathe((x, y, z), [(r, 0.007), (r - 0.024, 0.007)] if m.lod else [(r, 0.0), (r, 0.020), (r - 0.024, 0.020), (r - 0.024, 0.004)], 'steel', seg=20, caps=(False, False))
    sides = 10 if m.lod else 20
    rim = [math.tau * (k + 0.5) / sides for k in range(sides)]
    m.add([(x + (r - 0.022) * math.cos(a), y + (r - 0.022) * math.sin(a), z + 0.004) for a in rim], [(0, 0, 1)] * sides, [list(range(sides))], 'dark')
    blades, reach = 5, r - 0.045
    for k in range(blades):
        turn = math.tau * k / blades
        p = [(q * math.cos(turn + math.radians(a)), q * math.sin(turn + math.radians(a))) for q, a in ((0.02, -30), (reach, -2), (reach, 42), (0.02, 30))]
        m.add([(x + a, y + b, z + 0.008) for a, b in p], [(0, 0, 1)] * 4, [(0, 1, 2, 3)], 'steel')
    m.lathe((x, y, z), [(0.034, 0.004), (0.034, 0.014)], 'steel', seg=10, caps=(False, True), detail=True)


def snowflake(m, c, r):
    """Il segno del freddo, piatto: sei braccia attaccate a un esagono, ognuna con due rametti. Nessun pezzo ne copre un altro."""
    x, y, z = c
    half = r * 0.085                                            # mezza larghezza di un braccio
    core = half / math.tan(math.radians(30))

    def flat(points):
        m.add([(x + a, y + b, z + 0.004) for a, b in points], [(0, 0, 1)] * len(points), [list(range(len(points)))], 'ice')

    flat([(core / math.cos(math.radians(30)) * math.cos(math.radians(60 * k)), core / math.cos(math.radians(30)) * math.sin(math.radians(60 * k))) for k in range(6)])
    for k in range(6):
        t = math.radians(60 * k + 30)
        ex, ey = (math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t))
        put = lambda a, b: (ex[0] * a + ey[0] * b, ex[1] * a + ey[1] * b)
        flat([put(core, -half), put(r, -half), put(r, half), put(core, half)])
        for s in (-1, 1):                                       # un rametto a 60 gradi, che parte dal fianco del braccio
            a0, long, wide = r * 0.52, r * 0.27, half * 2.3          # fra lui e quello del braccio accanto resta più di un centimetro: una fessura sfarfalla
            q = [put(a0, s * half), put(a0 + wide, s * half), put(a0 + wide + long * 0.5, s * (half + long * 0.866)), put(a0 + long * 0.5, s * (half + long * 0.866))]
            flat(q if s > 0 else q[::-1])


def edges(levels):
    return [z for q in levels for z in (q - DECK - 0.02, q + 0.02)]


def frames(m, uprights, front, rear, h, levels):
    """Le spalle: due montanti con il piede, legati da due traversi e da una diagonale per ogni campata."""
    at = (front + 0.006 + POST / 2, rear - 0.003 - POST / 2)
    for x in uprights:
        for y in at:
            m.box((x, y, h / 2), (POST, POST, h), 'structure', skip=('-z',), cuts=((), (), [z for q in levels for z in (q - DECK - BEAM - 0.02, q + 0.02)]))
            m.box((x + (0.0132 if x < 0 else -0.0132 if x > 0 else 0), y + (0.009 if y < 0 else -0.009), 0.006), (POST + 0.024, POST + 0.024, 0.012), 'steel', ch=0.003, skip=('-z',), detail=True)
        y0, y1 = at[0] + POST / 2 - 0.004, at[1] - POST / 2 + 0.004
        rungs = [0.22, (levels[0] + levels[-1]) / 2 - 0.06, levels[0] - 0.12]
        for z in rungs:
            bar(m, x, (y0, z), (y1, z))
        for k, (a, b) in enumerate(zip(rungs, rungs[1:])):
            ends = ((y0, a + 0.05), (y1, b - 0.05)) if k % 2 else ((y1, a + 0.05), (y0, b - 0.05))
            bar(m, x, *ends)


def bar(m, x, a, b, wide=0.032, thick=0.016):
    """Un traverso piatto nel piano di una spalla, da un montante all'altro. I capi sono tagliati dritti: entrano nei montanti."""
    (ay, az), (by, bz) = sorted((a, b))
    rise = wide / 2 * ((by - ay) ** 2 + (bz - az) ** 2) ** 0.5 / (by - ay)
    m.prism([(ay, az - rise), (by, bz - rise), (by, bz + rise), (ay, az + rise)], 'x', x - thick / 2, x + thick / 2, 'steel', ch=0.003)


def back_cross(m, x0, x1, rear, levels):
    """La croce sul dietro: tiene dritto lo scaffale, e dice subito che è da magazzino."""
    z0, z1, wide = 0.20, levels[0] - 0.14, 0.034
    for k, (a, b) in enumerate((((x0, z0), (x1, z1)), ((x0, z1), (x1, z0)))):
        y = rear - 0.012 - k * 0.013
        rise = wide / 2 * ((x1 - x0) ** 2 + (z1 - z0) ** 2) ** 0.5 / (x1 - x0)
        m.prism([(a[0] - 0.004, a[1] - rise), (b[0] + 0.004, b[1] - rise), (b[0] + 0.004, b[1] + rise), (a[0] - 0.004, a[1] + rise)], 'y', y - 0.006, y + 0.006, 'steel', ch=0.003)


def deck(m, bays, front, rear, q, within=WITHIN):
    """Un piano: la lamiera chiara, tutta in un pezzo, e fra due montanti le due travi che la reggono, con i loro attacchi."""
    y0, y1, x0, x1 = front + 0.0125, rear - 0.034, bays[0][0], bays[-1][1]
    # la lamiera passa anche fra i montanti, 1 mm dentro il loro filo: se no il sole entra dalle fessure e lascia puntini chiari
    m.box(((x0 + x1) / 2, (y0 + y1) / 2, q - DECK / 2), (x1 - x0 + 2 * (POST - within), y1 - y0, DECK), 'shelves', ch=S.soft,
          cuts=([x for a, b in bays for x in (a + 0.10, (a + b) / 2, b - 0.10)], (y0 + 0.12, 0, y1 - 0.12), ()))
    for a, b in bays:
        for y in (y0 + 0.024, y1 - 0.024):
            m.box(((a + b) / 2, y, q - DECK - BEAM / 2), (b - a + 0.004, 0.036, BEAM), 'structure', ch=S.soft, skip=('-x', '+x', '+z'), detail=y > 0)
        for s, x in ((-1, a), (1, b)):
            m.box((x - s * 0.006, front + 0.010, q - DECK - BEAM / 2 - 0.004), (0.048, 0.016, BEAM + 0.036), 'steel', ch=0.004, skip=('+y',), detail=True)


def boards(m, item, levels, front, rear):
    """Dove stanno i colli: un modulo può avere più piani (modelli.md, 3.2)."""
    columns, shelves = split_shelves(item.shelves, item.width, len(levels))
    each, step = (item.width - 0.002 - POST) / columns, levels[0] - levels[1]
    y0, y1 = front + 0.020, rear - 0.044
    for k, (col, rows) in enumerate(shelves, 1):
        x = -(item.width - 0.002 - POST) / 2 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (x, (y0 + y1) / 2, levels[row]), size=[round(each - POST - 0.008, 4), round(y1 - y0, 4), round(step - DECK - BEAM, 4)])
        m.hook(f'price_{k}', (x, front + 0.012, levels[rows[0]] - DECK - BEAM / 2))
