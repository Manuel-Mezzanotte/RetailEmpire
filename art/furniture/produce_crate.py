"""Espositori di cassette per l'ortofrutta (kit-produce-crate): 034-041, 043, 044, 107."""
from kit import shelf_cell
from style import fixtures as S

READY = ['036', '037', '038']
TOP, SUNK = 0.800, 0.095                        # il bordo delle cassette, e quanto sta più in basso il fondo, dove posa la merce
WALL, FRONT = 0.024, 0.060                      # quanto sono spesse le sponde, e quanto stanno in dentro dal filo della casella
LESS = 0.0012                                   # ogni pezzo più in dentro di quello sopra: due facce mai sullo stesso piano


def produce_crate(m, item):
    """Un banco chiuso, con le cassette di legno in fila: un piano solo, tutto in vista, e dietro un'alzata bassa. Le cassette si contano da sinistra."""
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('crates', paint=True, rough=0.7)              # il legno chiaro (AS-18)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('inside', '#74502e', rough=0.8)               # il legno in ombra, fra una tavoletta e l'altra
    m.define_zone('liner', '#55803f', rough=0.9)                # il tappetino d'erba sotto la frutta: si vede quando finisce
    m.define_zone('foot', '#7d8a8e', rough=0.8)

    w, h, half = item.width, item.height, item.depth / 2
    front, rear, bed = -half + FRONT, half - 0.075, TOP - SUNK
    low = TOP - 0.185                                           # dove comincia la cassetta
    wood, body = w - 2 * LESS, w - 4 * LESS

    # Il banco: lo zoccolo in dentro, la cassa e, davanti, tre tavole larghe.
    m.box((0, 0.045, 0.055), (w, item.depth - 0.09, 0.11), 'foot', ch=S.soft, skip=('-z', '+z'))
    m.box((0, 0.045, (0.11 + low) / 2), (body, item.depth - 0.09, low - 0.11), 'structure', skip=('-z', '+z'), cuts=((), (), (0.18, low - 0.06)))
    boards = 3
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

    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-w / 2 + c - 0.5, -half - 0.5, 0), boards=[n for n in range(1, many + 1) if c in shelf_cell(n, many, item.width)])
