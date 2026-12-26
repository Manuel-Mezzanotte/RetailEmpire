"""Scaffali e gondole (kit-shelf): 001-010, 013-015, 105."""
from kit import board_levels, shelf_cell, split_shelves
from style import fixtures as S

READY = ['001', '002']
BACK = 0.26                                     # quanto è spesso il dietro, montanti e fondo: riempie lo spazio fra le assi e il muro


def shelf(m, item):
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('shelves', paint=True, rough=0.55)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('back', '#d5dbdb', rough=0.75)
    m.define_zone('foot', '#7d8a8e', rough=0.8)

    w, h = item.width - 0.002, item.height            # tutta la casella: due scaffali vicini sembrano uno solo
    inner, posts = w - 0.003, w - 0.006               # assi e montanti stanno più dentro della fascia e dei bordi: due facce mai sullo stesso piano
    front = -item.depth / 2 + 0.19                    # il bordo delle assi; la merce comincia 1 cm dopo, dove arriva il palmo
    rear = item.depth / 2 - BACK                      # qui comincia il fondo: il dietro sta sulla linea, e tocca il muro
    depth = rear - front
    middle = (front + rear) / 2
    crown = S.crown                                   # la fascia in alto, dove la mano non arriva
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, h - crown)
    step = levels[0] - levels[1]
    free = step - S.board

    # Montanti e fondo. Il fondo ha un taglio appena sopra e appena sotto ogni asse: l'ombra resta nell'angolo.
    joints = [c - item.width / 2 for c in range(1, item.width)]          # un montante anche in mezzo, a ogni metro
    for x in [s * (posts - S.post) / 2 for s in (-1, 1)] + joints:
        m.box((x, rear + BACK / 2 - 0.0015, (h - crown + 0.02) / 2), (S.post, BACK - 0.003, h - crown + 0.02), 'structure', skip=('-z', '+z'), cuts=((), (), levels))
    z0, z1 = S.plinth * 0.5, h - crown + 0.03
    near = [z for q in levels for z in (q - S.board - 0.03, q + 0.012, q + step * 0.5)]
    m.box((0, rear + BACK / 2, (z0 + z1) / 2), (w - 2 * S.post + 0.01, BACK - 0.02, z1 - z0), 'back', ch=0,
          cuts=((-w / 2 + S.post + 0.09, *[x + t for x in joints for t in (-S.post / 2 - 0.09, S.post / 2 + 0.09)], w / 2 - S.post - 0.09), (), near), skip=('-x', '+x', '-z', '+z'))

    # Lo zoccolo sta un po' indietro: si vede che lo scaffale appoggia.
    m.box((0, middle + 0.03, S.plinth / 2), (w - 0.03, depth - 0.04, S.plinth), 'foot', ch=S.soft, skip=('-z', '+z'))

    # Le assi, con il bordo davanti e le mensole che le reggono ai lati.
    for i, q in enumerate(levels):
        m.box((0, middle + 0.013, q - S.board / 2), (inner, depth - 0.014, S.board), 'shelves', ch=S.soft,
              cuts=((-w * 0.38, w * 0.38), (rear - 0.10, middle), ()), skip=('+y', '-y'))
        m.box((0, front + 0.009, q - S.lip / 2), (w, 0.022, S.lip), 'edges', ch=S.soft)
        if i < len(levels) - 1:
            for s in (-1, 1):                                               # in mezzo no: toglierebbero posto alla merce, e dall'alto non si vedono
                x, lo = s * (w / 2 - 0.02), q - S.board
                m.prism([(front + 0.10, lo + 0.005), (front + 0.10, lo - 0.018), (rear + 0.01, lo - 0.075), (rear + 0.01, lo + 0.005)],
                        'x', x - 0.0125, x + 0.0125, 'structure', ch=0.003, detail=True)

    m.box((0, rear + BACK / 2 - 0.0425, h - crown / 2), (w, BACK + 0.085, crown), 'edges')      # chiude il dietro anche da sopra

    # Ripiani, cartellini e posti delle persone.
    columns, shelves = split_shelves(item.shelves, item.width, len(levels))
    each = (w - 0.03) / columns
    for k, (col, rows) in enumerate(shelves, 1):
        x = -w / 2 + 0.015 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (x, middle, levels[row]), size=[round(each - 0.02, 4), round(depth - 0.02, 4), round(free, 4)])
        m.hook(f'price_{k}', (x, front - 0.002, levels[rows[0]] - S.lip / 2))
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0),
                   boards=[k for k in range(1, item.shelves + 1) if c in shelf_cell(k, item.shelves, item.width)])
