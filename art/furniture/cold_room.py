"""Celle (kit-cold-room): 125, 126. Stanze di pannelli isolanti, aperte sopra perché il gioco si guarda dall'alto: davanti le porte con
l'oblò, dietro di loro i piani dei colli, in fondo la macchina del freddo."""
import math

import kit
from furniture.emblem import snowflake
from furniture.warehouse_rack import fan
from kit import board_levels, shelf_cell, split_shelves
from style import fixtures as S

READY = ['125', '126']
WALL = 0.090                                    # quanto sono spessi i pannelli
RACK = 1.240                                    # quanto sono profondi i piani: ci stanno i 5 colli di un modulo, e quindi pieno sembra pieno
DECK, LIP = 0.028, 0.060                        # il piano, e il bordo davanti dove sta il cartellino
DOOR, SILL, HEAD = 0.062, 0.070, 2.050          # quanto è spessa una porta, da dove parte e dove finisce
IN = 0.0030                                     # di quanto i pannelli stanno dentro il filo


def cold_room(m, item):
    frozen = item.climate == 'gelo'
    m.define_zone('walls', paint=True, rough=0.5)
    m.define_zone('door', paint=True, rough=0.45)
    m.define_zone('inside', '#cfe6f4' if frozen else '#e9f3f6', rough=0.6, glow=0.14)
    m.define_zone('seam', '#a9b8bd', rough=0.7)
    m.define_zone('steel', '#c9d3d6', rough=0.35, metal=0.2)
    m.define_zone('shelf', '#dfe6e8', rough=0.5, glow=0.10)
    m.define_zone('dark', '#39464b', rough=0.7)
    m.define_zone('snow', '#1f86c8', rough=0.5)
    m.define_zone('screen', '#9be7c4', rough=0.3, glow=0.7)
    m.define_zone('glass', '#cfe6ee', rough=0.1)
    w, h, half = item.width, item.height, item.depth / 2
    front, rear, inner = -half + 0.055, half - WALL, w - 2 * WALL
    room(m, w, h, half, front, rear)

    low, high = 0.165, 1.600
    columns, shelves = split_shelves(item.shelves, w, item.shelves // w)
    tall = item.shelves // w
    levels = [high - (high - low) / (tall - 1) * k for k in range(tall)]
    y0 = front + DOOR + 0.045
    y1 = y0 + RACK
    racks(m, item, w, inner, levels, y0, y1, shelves, inner / columns)
    machine(m, w, h, inner, y1, rear, levels[0])
    doors(m, item, w, inner, front, tall)
    for c in range(1, w + 1):
        m.hook(f'staff_{c}', (-w / 2 + c - 0.5, -half - 0.5, 0), boards=[k for k in range(1, item.shelves + 1) if c in shelf_cell(k, item.shelves, w)])


def room(m, w, h, half, front, rear):
    """Tre pareti, l'architrave sopra le porte, il pavimento rialzato e un profilo d'acciaio che gira in cima."""
    wide, top, deep = w / 2 - IN, h - 0.050, half - front
    middle = (front + half) / 2
    for s in (-1, 1):
        x = s * (wide - (WALL - IN) / 2)
        m.box((x, middle - IN / 2, top / 2), (WALL - IN, deep - IN, top), 'walls', ch=S.soft, skip=('-z', '+z'), cuts=((), (0,), (0.25, 1.4)))
        m.box((s * (w / 2 - WALL + 0.001), (front + DOOR + 0.02 + rear) / 2, (0.10 + top) / 2), (0.006, rear - front - DOOR - 0.02, top - 0.10), 'inside', ch=0,
              cuts=((), [-half + 0.5 + k * 0.5 for k in range(1, round(4 * half) - 1)], (0.7, 1.2, 1.7, 2.1)), skip=(('-x', '+x')[s > 0], '-y', '+y', '-z', '+z'))
        for k in range(1, round(2 * half)):                     # le giunte dei pannelli, una per casella
            y = -half + k
            m.add([(s * (w / 2 - 0.0012), y + a, z) for a, z in ((-0.006, 0.02), (0.006, 0.02), (0.006, top - 0.01), (-0.006, top - 0.01))], [(s, 0, 0)] * 4, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], 'seam') if not m.lod else None
    m.box((0, rear + (WALL - IN) / 2, top / 2), (w - 2 * WALL, WALL - IN, top), 'walls', ch=0, skip=('-z', '+z', '-x', '+x', '-y'), cuts=((), (), (0.25, 1.4)))
    m.box((0, rear - 0.003, (0.10 + top) / 2), (w - 2 * WALL + 0.006, 0.006, top - 0.10), 'inside', ch=0, skip=('-x', '+x', '+y', '-z', '+z'), cuts=([-w / 2 + 0.5 * k for k in range(1, 2 * w)], (), (1.7, 2.1)))
    for k in range(1, w):
        x = -w / 2 + k
        m.add([(x + a, half - 0.0012, z) for a, z in ((0.006, 0.02), (-0.006, 0.02), (-0.006, top - 0.01), (0.006, top - 0.01))], [(0, 1, 0)] * 4, [(0, 1, 2, 3)], 'seam') if not m.lod else None
    m.box((0, middle + 0.02, 0.050), (w - 2 * WALL + 0.01, deep - 0.05, 0.100), 'dark', ch=0.004, skip=('-z', '-x', '+x', '+y'))

    # l'architrave, con i fiocchi e il termometro
    z0 = HEAD + 0.006
    m.box((0, front + 0.062, (z0 + top) / 2), (w - 2 * WALL + 0.004, 0.120, top - z0), 'walls', ch=0, skip=('-x', '+x', '+z'))
    for k in range(w):
        snowflake(m, (-w / 2 + k + 0.5, front + 0.002, (z0 + top) / 2 + 0.004), 0.180, 'snow')
    x = w / 2 - WALL - 0.110
    m.box((x, front - 0.008, (z0 + top) / 2 + 0.004), (0.150, 0.020, 0.090), 'dark', ch=0.004, skip=('+y',))
    m.add([(x + a, front - 0.0205, (z0 + top) / 2 + 0.004 + b) for a, b in ((-0.058, -0.028), (0.058, -0.028), (0.058, 0.028), (-0.058, 0.028))], [(0, -1, 0)] * 4, [(0, 1, 2, 3)], 'screen')

    rect = lambda x, a, b: [(-x, a), (x, a), (x, b), (-x, b)]
    m.prism(rect(w / 2, front - 0.006, half), 'z', top - 0.002, h, 'steel', ch=S.soft, holes=[rect(w / 2 - WALL - 0.008, front + 0.130, half - WALL - 0.008)])


def racks(m, item, w, inner, levels, y0, y1, shelves, lane):
    """I piani dei colli: una lamiera intera per livello, e i montanti fra una colonna e l'altra."""
    step = levels[0] - levels[1]
    for x in [lane * (c - w / 2) for c in range(w + 1)]:
        x = max(-inner / 2 + 0.022, min(inner / 2 - 0.022, x))
        m.box((x, y0 + 0.022, (0.098 + levels[0]) / 2), (0.040, 0.040, levels[0] - 0.098), 'steel', ch=0.004, skip=('-z', '+z'), cuts=((), (), [z for q in levels for z in (q - DECK - LIP - 0.02, q + 0.02)]))
    for q in levels:
        m.box((0, (y0 + y1) / 2 + 0.006, q - DECK / 2), (inner + 0.004, y1 - y0 - 0.004, DECK), 'shelf', ch=0, skip=('-x', '+x', '+y'),
              cuts=([lane * (c - w / 2) + o for c in range(w) for o in (0.12, lane / 2, lane - 0.12)], (y0 + 0.15, (y0 + y1) / 2, y1 - 0.15), ()))
        m.box((0, y0 + 0.016, q - LIP / 2 - 0.004), (inner + 0.004, 0.024, LIP), 'steel', ch=0.004, skip=('-x', '+x'))
    for k, (col, rows) in enumerate(shelves, 1):
        x = -inner / 2 + lane * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (x, (y0 + y1) / 2 + 0.010, levels[row]), size=[round(lane - 0.050, 4), round(y1 - y0 - 0.050, 4), round(step - DECK - LIP, 4)])
        m.hook(f'price_{k}', (x, y0 + 0.0035, levels[rows[0]] - LIP / 2 - 0.004))


def machine(m, w, h, inner, y0, rear, top):
    """La macchina del freddo, in fondo alla stanza: da sopra si vedono le ventole. Il davanti è lo schienale dei piani."""
    deep, over = rear - y0, h - 0.330
    slope = 0.220 if deep > 0.8 else 0.110                       # nella cella piccola c'è posto solo per le ventole
    m.prism([(y0, 0.098), (rear + 0.002, 0.098), (rear + 0.002, over), (y0 + slope, over), (y0, over - slope * 0.8)], 'x', -inner / 2 - 0.002, inner / 2 + 0.002, 'inside', ch=0, skip=('lo', 'hi'))
    flat = (y0 + slope, rear)
    big = min(0.36, (flat[1] - flat[0]) / 2 - 0.030)
    for k in range(w):
        fan(m, (inner / w * (k + 0.5) - inner / 2, (flat[0] + flat[1]) / 2, over), big)
    for k in range(0 if m.lod or slope < 0.2 else w):                          # le bocche da cui esce l'aria, sulla faccia inclinata
        since, mid = len(m.v), (inner / w * (k + 0.5) - inner / 2, y0 + slope / 2, over - slope * 0.4)
        for i in (-1, 0, 1):
            m.add([(mid[0] + a, mid[1] + i * 0.055 + b, mid[2] + 0.004) for a, b in ((-0.30, -0.012), (0.30, -0.012), (0.30, 0.012), (-0.30, 0.012))], [(0, 0, 1)] * 4, [(0, 1, 2, 3)], 'dark')
        m.tilt(since, mid, lean=math.degrees(math.atan2(0.8, 1)))


def doors(m, item, w, inner, front, tall):
    """Una porta per casella, spessa e con l'oblò grande: la merce si vede anche da davanti. Ognuna chiude la sua colonna."""
    lane, z0, z1, seg = inner / w, SILL, HEAD, 1 if m.lod else 4
    for k in range(w):
        left = k % 2 == 0
        less = 0 if left else 0.0016
        x0, x1 = -inner / 2 + lane * k, -inner / 2 + lane * (k + 1)
        x0, x1 = x0 - 0.004, x1 + 0.004                          # chiusa entra di 4 mm in ciò che ha intorno: una fessura lì sfarfallerebbe
        cx, y = (x0 + x1) / 2, front + 0.004 + less
        m.begin_part(f'pivot_{k + 1}', (x0 + 0.030 if left else x1 - 0.030, y + DOOR / 2, 0), amount=-95 if left else 95, boards=range(k * tall + 1, (k + 1) * tall + 1))
        port = [(cx + a, 1.190 + b) for a, b in kit.rounded(x1 - x0 - 0.240, 1.360, 0.110, seg)]
        m.prism([(x0, z0 + less), (x1, z0 + less), (x1, z1 + 0.012 - less), (x0, z1 + 0.012 - less)], 'y', y, y + DOOR - 2 * less, 'door', ch=S.bevel, holes=[port])
        ring = [(cx + a, 1.190 + b) for a, b in kit.rounded(x1 - x0 - 0.190, 1.410, 0.135, seg)]
        m.prism(ring, 'y', y - 0.008, y + 0.010, 'seam', ch=0.004, holes=[port], detail=True)
        m.pane((cx, y + DOOR / 2, 1.190), x1 - x0 - 0.200, 1.400, 'glass')
        gx, grip = (x1 - 0.060 if left else x0 + 0.060), y - 0.040          # la maniglia, dalla parte che si apre
        m.tube([(gx, y + 0.004, 0.880), (gx, grip + 0.018, 0.880), (gx, grip, 0.900), (gx, grip, 1.300), (gx, grip + 0.018, 1.320), (gx, y + 0.004, 1.320)], 0.014, 'steel', seg=8, caps=False)
        for z in (0.300, 1.850) if not m.lod else ():           # le cerniere
            hx = x0 + 0.062 if left else x1 - 0.062
            m.box((hx, y - 0.005, z), (0.090, 0.014, 0.060), 'steel', ch=0.004, skip=('+y',))
        m.end_part()
