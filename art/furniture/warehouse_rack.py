"""Scaffali del magazzino (kit-warehouse-rack): da 118 a 124. Grigio e antracite, senza i colori dell'azienda (AS-19)."""
from kit import board_levels, shelf_cell, split_shelves
from style import fixtures as S

READY = ['118']
GREY, DARK = '#c3cbcc', '#39464b'
POST, DECK, BEAM = S.post, 0.028, 0.060         # i montanti, il piano, la trave che lo regge. Fra due montanti stanno due colli medi
CRATE = 0.40                                    # quanto resta libero sopra un piano: il collo più alto è di 38 cm
LOW, HIGH = 0.13, 1.60                          # il primo piano e l'ultimo


def warehouse_rack(m, item):
    m.define_zone('structure', DARK, paint=True, rough=0.5)
    m.define_zone('shelves', GREY, paint=True, rough=0.55)
    m.define_zone('steel', '#8b979a', rough=0.5)                # ciò che tiene insieme: attacchi, piedini, traversi e croci
    w, h = item.width - 0.002, item.height
    thick = DECK + BEAM
    levels = board_levels(CRATE, thick, LOW, HIGH, h)
    front, rear = -item.depth / 2 + 0.001, item.depth / 2 - 0.001
    uprights = [(w - 0.006 - POST) * (c / item.width - 0.5) for c in range(item.width + 1)]
    frames(m, uprights, front, rear, h, levels)
    for x0, x1 in zip(uprights, uprights[1:]):
        back_cross(m, x0 + POST / 2, x1 - POST / 2, rear, levels)
        for q in levels:
            bay(m, x0 + POST / 2, x1 - POST / 2, front, rear, q)
    boards(m, item, levels, front, rear, thick)
    for c in range(1, item.width + 1):
        m.hook(f'staff_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0), boards=[k for k in range(1, item.shelves + 1) if c in shelf_cell(k, item.shelves, item.width)])


def frames(m, uprights, front, rear, h, levels):
    """Le spalle: due montanti con il piede, legati da due traversi e da una diagonale per ogni campata."""
    at = (front + 0.006 + POST / 2, rear - 0.003 - POST / 2)
    for x in uprights:
        for y in at:
            m.box((x, y, h / 2), (POST, POST, h), 'structure', skip=('-z',), cuts=((), (), [z for q in levels for z in (q - DECK - BEAM - 0.02, q + 0.02)]))
            m.box((x + (0.009 if x < 0 else -0.009 if x > 0 else 0), y + (0.009 if y < 0 else -0.009), 0.006), (POST + 0.024, POST + 0.024, 0.012), 'steel', ch=0.003, skip=('-z',), detail=True)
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


def bay(m, x0, x1, front, rear, q):
    """Un piano fra due spalle: la lamiera chiara, le due travi che la reggono e i loro attacchi."""
    wide, mid = x1 - x0, (x0 + x1) / 2
    y0, y1 = front + 0.010, rear - 0.034
    # il piano passa anche fra i montanti, 4 mm dentro il loro filo: se no il sole entra dalle fessure e lascia puntini chiari
    m.box((mid, (y0 + y1) / 2, q - DECK / 2), (wide + 2 * POST - 0.008, y1 - y0, DECK), 'shelves', ch=S.soft, cuts=((x0 + 0.10, mid, x1 - 0.10), (y0 + 0.12, 0, y1 - 0.12), ()))
    for y in (y0 + 0.024, y1 - 0.024):
        m.box((mid, y, q - DECK - BEAM / 2), (wide + 0.004, 0.036, BEAM), 'structure', ch=S.soft, skip=('-x', '+x', '+z'), detail=y > 0)
    for s, x in ((-1, x0), (1, x1)):
        m.box((x - s * 0.006, front + 0.010, q - DECK - BEAM / 2 - 0.004), (0.048, 0.016, BEAM + 0.036), 'steel', ch=0.004, skip=('+y',), detail=True)


def boards(m, item, levels, front, rear, thick):
    """Dove stanno i colli: un modulo può avere più piani (modelli.md, 3.2)."""
    columns, shelves = split_shelves(item.shelves, item.width, len(levels))
    each, step = (item.width - 0.002 - POST) / columns, levels[0] - levels[1]
    y0, y1 = front + 0.020, rear - 0.044
    for k, (col, rows) in enumerate(shelves, 1):
        x = -(item.width - 0.002 - POST) / 2 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (x, (y0 + y1) / 2, levels[row]), size=[round(each - POST - 0.008, 4), round(y1 - y0, 4), round(step - thick, 4)])
        m.hook(f'price_{k}', (x, front + 0.012, levels[rows[0]] - DECK - BEAM / 2))
