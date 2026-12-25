"""Scaffali e gondole (kit-shelf): 001-010, 013-015, 105."""
from kit import board_levels, shelf_cell, split_shelves
from style import fixtures as S

READY = ['001']                                 # il primo di ogni kit lo guarda il direttore prima che si facciano gli altri
DEEP = {'003', '008', '009', '010', '014'}      # assi da 80 cm: cose grandi (modelli.md, 7)


def shelf(m, item):
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('shelves', paint=True, rough=0.55)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('back', '#d5dbdb', rough=0.75)
    m.define_zone('foot', '#7d8a8e', rough=0.8)

    w, h = item.width - 0.004, item.height            # quasi tutta la casella: due scaffali vicini sembrano uno solo
    depth = 0.80 if item.code in DEEP else 0.55
    front = -item.depth / 2 + 0.20                    # il filo delle assi, 20 cm dentro le caselle: la mano ci arriva (M12)
    rear = front + depth                              # qui comincia il fondo
    middle = (front + rear) / 2
    crown = 0.15                                      # la fascia in alto, dove la mano non arriva
    levels = board_levels(item.clear, S.board + 0.01, S.plinth + S.board + 0.01, h - crown - item.clear - 0.02)
    step = levels[0] - levels[1]

    # Montanti e fondo. Il fondo ha un taglio appena sopra e appena sotto ogni asse: l'ombra resta nell'angolo.
    for s in (-1, 1):
        m.box((s * (w - S.post) / 2, rear + 0.045, h / 2), (S.post, 0.09, h), 'structure', skip=('-z',), cuts=((), (), levels))
    z0, z1 = S.plinth * 0.5, h - crown + 0.03
    near = [z for q in levels for z in (q - S.board - 0.03, q + 0.012, q + step * 0.5)]
    m.box((0, rear + 0.035, (z0 + z1) / 2), (w - 2 * S.post + 0.01, 0.05, z1 - z0), 'back', ch=0,
          cuts=((-w / 2 + S.post + 0.09, w / 2 - S.post - 0.09), (), near), skip=('-x', '+x', '-z', '+z'))

    # Lo zoccolo sta un po' indietro: si vede che lo scaffale appoggia.
    m.box((0, middle + 0.03, S.plinth / 2), (w - 0.03, depth - 0.04, S.plinth), 'foot', ch=S.soft, skip=('-z', '+z'))

    # Le assi, con il bordo davanti e le mensole che le reggono ai lati.
    for i, q in enumerate(levels):
        m.box((0, middle + 0.008, q - S.board / 2), (w, depth - 0.004, S.board), 'shelves', ch=S.soft,
              cuts=((-w * 0.38, w * 0.38), (rear - 0.10, middle), ()), skip=('+y',))
        m.box((0, front + 0.009, q - S.lip / 2), (w, 0.022, S.lip), 'edges', ch=S.soft)
        if i < len(levels) - 1:
            for s in (-1, 1):
                x, lo = s * (w / 2 - 0.02), q - S.board
                m.prism([(front + 0.10, lo + 0.005), (front + 0.10, lo - 0.018), (rear + 0.01, lo - 0.075), (rear + 0.01, lo + 0.005)],
                        'x', x - 0.0125, x + 0.0125, 'structure', ch=0.003, detail=True)

    m.box((0, rear - 0.02, h - crown / 2), (w, 0.13, crown), 'edges')

    # Ripiani, cartellini e posti delle persone.
    columns, shelves = split_shelves(item.shelves, item.width, len(levels))
    each = (w - 0.03) / columns
    for k, (col, rows) in enumerate(shelves, 1):
        x = -w / 2 + 0.015 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (x, middle + 0.01, levels[row]),
                   size=[round(each - 0.02, 4), round(depth - 0.03, 4), round(step - S.board - 0.012, 4)])
        m.hook(f'price_{k}', (x, front - 0.002, levels[rows[0]] - S.lip / 2))
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0),
                   boards=[k for k in range(1, item.shelves + 1) if c in shelf_cell(k, item.shelves, item.width)])
