"""Scaffali e gondole (kit-shelf): 001-010, 013-015, 105."""
from kit import board_levels, shelf_cell, split_shelves
from style import fixtures as S

READY = ['001', '002', '003', '004', '005', '006', '007']
BACK = 0.26                                     # quanto è spesso il dietro di uno scaffale a parete: riempie lo spazio fra le assi e il muro
EDGE = 0.19                                     # quanto sta in dentro il bordo delle assi: la merce comincia 1 cm dopo, dove arriva il palmo
NEARER = 0.075                                  # nelle gondole di meno: ci stanno i prodotti profondi 36 cm, e chi prende sta 11 cm più indietro
NORMAL = 2.0                                    # quanto sono alti gli scaffali a parete normali, 001 e 002
WITHIN = 0.0024                                 # montanti: 1 mm per lato più stretti di fascia, bordi, assi e zoccolo. Due facce mai sullo stesso piano


def shelf(m, item):
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('shelves', paint=True, rough=0.55)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('back', '#d5dbdb', rough=0.75)
    m.define_zone('foot', '#7d8a8e', rough=0.8)
    (gondola if item.customers == 'due-lati' else against_wall)(m, item)
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0), boards=in_reach(c, item))
        if item.customers == 'due-lati':        # dietro si conta allo stesso modo, guardando quel lato
            for c in range(1, item.width + 1):
                m.hook(f'{name}_{item.width + c}', (item.width / 2 - c + 0.5, item.depth / 2 + 0.5, 0), boards=[item.shelves // 2 + k for k in in_reach(c, item)])


def in_reach(cell, item):
    """I ripiani che si usano da una casella, su un lato (PA-124)."""
    own = item.shelves // (2 if item.customers == 'due-lati' else 1)
    return [k for k in range(1, own + 1) if cell in shelf_cell(k, own, item.width)]


def joints_of(item):
    """Un montante anche in mezzo, a ogni metro."""
    return [c - item.width / 2 for c in range(1, item.width)]


def against_wall(m, item):
    """Quello alto (003) ha le assi alla stessa quota degli altri, così accanto fanno una riga sola, e sopra una pensilina. Quello basso (004) finisce
    con una mensola sottile."""
    w, h = item.width, item.height                    # tutta la casella: due scaffali vicini si toccano, e in mezzo non si vede niente (AS-148)
    posts = w - WITHIN
    front, rear = -item.depth / 2 + EDGE, item.depth / 2 - BACK         # dove comincia il fondo: il dietro sta sulla linea, e tocca il muro
    tall, low = h > 2.1, h < 1.3
    crown = 0.30 if tall else 0.060 if low else S.crown                 # la fascia in alto, dove la mano non arriva
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, NORMAL - S.crown if tall else h if low else h - crown)
    step = levels[0] - levels[1]

    # Montanti e fondo. Il fondo ha un taglio appena sopra e appena sotto ogni asse: l'ombra resta nell'angolo.
    joints = joints_of(item)
    for x in [s * (posts - S.post) / 2 for s in (-1, 1)] + joints:
        m.box((x, rear + BACK / 2 - 0.0015, (h - crown + 0.02) / 2), (S.post, BACK - 0.003, h - crown + 0.02), 'structure', skip=('-z', '+z'), cuts=((), (), levels))
    z0, z1 = S.plinth * 0.5, h - crown + 0.03
    m.box((0, rear + BACK / 2, (z0 + z1) / 2), (w - 2 * S.post + 0.01, BACK - 0.02, z1 - z0), 'back', ch=0,
          cuts=(panel_cuts(w, joints), (), near(levels, step)), skip=('-x', '+x', '+z'))      # sotto è chiuso: non arriva a terra, e ci passerebbe il sole (M32)

    # Lo zoccolo sta un po' indietro: si vede che lo scaffale appoggia. Di lato no: fra due scaffali si vedrebbe il pavimento.
    plinth(m, w, (front + rear) / 2 + 0.03, rear - front - 0.04)
    bay(m, item, levels, front, rear, 0.006)
    if tall:
        m.prism([(0.5, h - crown), (0.16, h - crown), (-0.065, h - 0.180), (-0.090, h - 0.155), (-0.090, h - 0.115), (-0.068, h - 0.090), (0.185, h - 0.012), (0.240, h), (0.5, h)],
                'x', -w / 2, w / 2, 'edges', ch=S.bevel)
    else:
        over = 0.085 if crown > 0.1 else 0.012
        m.box((0, rear + (BACK - over) / 2, h - crown / 2), (w, BACK + over, crown), 'edges')      # chiude il dietro anche da sopra


def gondola(m, item):
    """Due lati uguali, schiena contro schiena. In cima resta solo una fascia stretta: la merce più in alto si vede anche da sopra."""
    w, h = item.width, item.height
    posts, spine, cap = w - WITHIN, 0.050, 0.074      # montanti, quanto è spesso il fondo che divide i due lati, la fascia sopra
    front, rear = -item.depth / 2 + NEARER, -cap / 2 - 0.004
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, h)
    step = levels[0] - levels[1]

    joints = joints_of(item)
    for x in [s * (posts - S.post) / 2 for s in (-1, 1)] + joints:
        m.box((x, 0, (h - S.crown + 0.02) / 2), (S.post, spine, h - S.crown + 0.02), 'structure', skip=('-z', '+z'), cuts=((), (), levels))
    z0, z1 = S.plinth * 0.5, h - S.crown + 0.03
    m.box((0, 0, (z0 + z1) / 2), (w - 2 * S.post + 0.01, spine - 0.02, z1 - z0), 'back', ch=0, cuts=(panel_cuts(w, joints), (), near(levels, step)), skip=('-x', '+x', '-z', '+z'))
    plinth(m, w, 0, -2 * front - 0.10)
    for side in (0, 1):
        bay(m, item, levels, front, rear, -rear, side)
    m.box((0, 0, h - S.crown / 2), (w, cap, S.crown), 'edges')


def plinth(m, w, middle, deep):
    """Largo quanto l'asse più bassa, e alto fino a lei: in mezzo si vedrebbe il pavimento."""
    high = S.plinth + 0.01
    m.box((0, middle, high / 2), (w, deep, high), 'foot', ch=S.soft, skip=('-z', '+z'))


def panel_cuts(w, joints):
    return (-w / 2 + S.post + 0.09, *[x + t for x in joints for t in (-S.post / 2 - 0.09, S.post / 2 + 0.09)], w / 2 - S.post - 0.09)


def near(levels, step):
    return [z for q in levels for z in (q - S.board - 0.03, q + 0.012, q + step * 0.5)]


def bay(m, item, levels, front, rear, into, side=0):
    """Le assi di un lato, con il bordo davanti e le mensole che le reggono, i loro punti e i cartellini.

    front e rear: da dove a dove sta la merce. into: di quanto le assi entrano nel dietro. side: 0 il fronte, 1 il lato opposto."""
    w, since, turn = item.width, len(m.v), -1 if side else 1
    depth, middle = rear - front, (front + rear) / 2
    free = levels[0] - levels[1] - S.board
    for i, q in enumerate(levels):
        # davanti l'asse è chiusa, anche se la copre il bordo: fra i due smussi si vedrebbe attraverso
        m.box((0, middle + 0.010 + into / 2, q - S.board / 2), (w, depth - 0.020 + into, S.board), 'shelves', ch=S.soft,
              cuts=((-w * 0.38, w * 0.38), (rear - 0.10, middle), ()), skip=('+y', '-y') if m.lod else ('+y',))
        m.box((0, front + 0.009, q - S.lip / 2), (w, 0.022, S.lip), 'edges', ch=S.soft)
        if i < len(levels) - 1:
            for s in (-1, 1):                                               # in mezzo no: toglierebbero posto alla merce, e dall'alto non si vedono
                x, lo = s * (w / 2 - 0.02), q - S.board
                m.prism([(front + 0.10, lo + 0.005), (front + 0.10, lo - 0.018), (rear + 0.01, lo - 0.075), (rear + 0.01, lo + 0.005)],
                        'x', x - 0.0125, x + 0.0125, 'structure', ch=0.003, detail=True)
    if side:
        m.tilt(since, (0, 0, 0), spin=180)

    own = item.shelves // (2 if item.customers == 'due-lati' else 1)
    columns, shelves = split_shelves(own, item.width, len(levels))
    each, more = (w - 0.032) / columns, {'back': True} if side else {}
    for k, (col, rows) in enumerate(shelves, 1 + side * own):
        x = -w / 2 + 0.016 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (turn * x, turn * middle, levels[row]), size=[round(each - 0.02, 4), round(depth - 0.02, 4), round(free, 4)], **more)
        m.hook(f'price_{k}', (turn * x, turn * (front - 0.002), levels[rows[0]] - S.lip / 2))
