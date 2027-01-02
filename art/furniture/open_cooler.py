"""Frigoriferi aperti a muro (kit-open-cooler): 019, 020, 041. Si prende senza aprire niente."""
import math

from furniture.emblem import emblem
from kit import shelf_cell, split_shelves
from style import fixtures as S

READY = ['019', '020', '041']
LESS = 0.0012                                   # quanto stanno più in dentro, per lato, i fianchi: due facce mai sullo stesso piano


def open_cooler(m, item):
    """Un murale: la vasca in basso sporge, i ripiani salgono un po' più indietro, e sopra una pensilina con la luce. I fianchi seguono questa linea."""
    green = item.code == '041'                                  # quello della verdura: assi inclinate con il tappetino verde, e la foglia in cima
    m.define_zone('panels', paint=True, rough=0.45)
    m.define_zone('frame', paint=True, rough=0.4)
    m.define_zone('bands', paint=True, rough=0.5)
    m.define_zone('shelves', '#e6ecee', paint=True, rough=0.45, glow=0.10)
    m.define_zone('inner', '#eef5e4' if green else '#fafcfc', rough=0.6, glow=0.20)
    m.define_zone('rail', '#f7f7f2', rough=0.5)
    if green:
        m.define_zone('mat', '#5f9440', rough=0.9)
    m.define_zone('dark', '#59666b', rough=0.8)
    m.define_zone('light', '#ffffff', rough=1.0, glow=1.0)
    w, h, half, wall, rear = item.width, item.height, item.depth / 2, 0.045, 0.360
    inside, foot, sky, lean = w - 2 * wall, 0.115, 1.775, 13 if green else 0       # sky: dove finisce lo spazio per la merce

    # La base, i fianchi sagomati, il dietro con i tubi del freddo: davanti è l'interno chiaro, dietro tocca il muro.
    m.box((0, (half - 0.420) / 2, foot / 2), (w, half + 0.420, foot), 'dark', ch=S.soft, skip=('+z',))
    line = [(-0.462, foot - 0.010), (-0.462, 0.335), (-0.452, 0.370), (-0.380, 0.500), (-0.345, 0.620), (-0.345, 1.580), (-0.365, 1.660), (-0.430, 1.790), (-0.430, sky + 0.130)]
    less = LESS
    if m.lod:                                                   # da lontano i fianchi arrivano al filo, sopra la base e dietro la fascia
        line, less = [(-0.462, foot), (-0.462, 0.335), (-0.345, 0.560), (-0.345, sky + 0.130)], 0
    flank = line + [(half - LESS, sky + 0.130), (half - LESS, line[0][1])]
    for s in (-1, 1):
        x = s * (w / 2 - wall / 2 - less)
        m.prism(flank, 'x', x - wall / 2, x + wall / 2, 'panels', ch=S.soft)
    m.box((0, (rear + half) / 2 - 0.002, (foot + sky) / 2 + 0.027), (inside + 0.006, half - rear - 0.004, sky - foot + 0.066), 'panels', ch=0, skip=('-x', '+x', '-y', '+z'))
    cuts = [-w / 2 + k + o for k in range(w) for o in (0.12, 0.5, 0.88)]
    m.box((0, rear + 0.002, (0.285 + sky) / 2), (inside + 0.006, 0.004, sky - 0.285), 'inner', ch=0, skip=('-x', '+x', '+y', '-z', '+z'), cuts=(cuts, (), (0.62, 0.72, 0.98, 1.10, 1.34, 1.50)))

    # La pensilina: la fascia, sotto la luce, sopra il tetto con il motore.
    m.box((0, -0.400, (sky + h) / 2), (w, 0.090, h - sky), 'bands', ch=S.bevel)
    m.box((0, (half - 0.362) / 2 - 0.002, sky + 0.1225), (w - 4 * LESS, half + 0.360, 0.125), 'panels', skip=('-z', '-y'), cuts=((-w * 0.33, w * 0.33), (-0.20, half - 0.12), ()))
    m.box((0, (rear - 0.360) / 2, sky + 0.011), (inside + 0.006, rear + 0.364, 0.014), 'inner', ch=0, skip=('-x', '+x', '-y', '+y'), cuts=(cuts, (), ()))
    m.box((0, -0.290, sky - 0.008), (inside - 0.060, 0.060, 0.030), 'light', ch=S.soft, skip=('+z',))
    motors = 1 if w < 4 else 2
    for k in range(motors):
        x = (k - (motors - 1) / 2) * w / 2
        m.box((x, 0.130, sky + 0.205), (1.0, 0.36, 0.050), 'frame', skip=('-z',), ch=S.bevel)
        for i in range(3):
            m.box((x, 0.130 + (i - 1) * 0.095, sky + 0.231), (0.86, 0.036, 0.008), 'dark', skip=('-z',), ch=0.002, detail=True)

    # La vasca in basso: il davanti alto quanto la merce che ci sta dentro, con il paraurti.
    levels = [(1.365, -0.330), (1.005, -0.342), (0.645, -0.355), (0.305, -0.420)] if green else [(1.440, -0.325), (1.060, -0.338), (0.680, -0.352), (0.300, -0.425)]
    m.box((0, -0.443, 0.200), (inside + 0.006, 0.030, 0.200), 'panels', ch=S.soft, skip=('-x', '+x', '-z'))
    m.box((0, -0.447, 0.311), (inside + 0.006, 0.046, 0.062), 'frame', ch=S.bevel, skip=('-x', '+x'))
    m.box((0, (rear - 0.430) / 2, 0.190), (inside + 0.004, rear + 0.430, 0.176), 'dark', ch=0, skip=('-x', '+x', '+z'))
    for row, (q, front) in enumerate(levels):
        last, since, mid = row == len(levels) - 1, len(m.v), (front + rear) / 2
        if not last:
            m.box((0, mid + 0.006, q - 0.0155), (inside + 0.006, rear - front + 0.012, 0.025), 'shelves', ch=0.004, skip=('-x', '+x', '+y'), cuts=(cuts, (rear - 0.12,), ()))
        else:
            m.box((0, mid, q - 0.0155), (inside + 0.006, rear - front + 0.010, 0.025), 'shelves', ch=0, skip=('-x', '+x', '-y', '+y'), cuts=(cuts, (front + 0.10, rear - 0.12), ()))
        high = 0.064 if green else 0.050
        if not last or green:
            m.box((0, front + 0.007, q - 0.0315 + high / 2), (inside + 0.004, 0.018, high), 'rail', ch=0.004, skip=('-x', '+x'))
        if green:
            m.box((0, mid + 0.004, q - 0.002), (inside - 0.030, rear - front - 0.046, 0.004), 'mat', ch=0, skip=('-z',), cuts=(cuts, (front + 0.10, rear - 0.12), ()))
        m.tilt(since, (0, mid, q), lean)

    columns, shelves = split_shelves(item.shelves, w, len(levels))
    each, a = inside / columns, math.radians(lean)
    for k, (col, rows) in enumerate(shelves, 1):
        x = -inside / 2 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            q, front = levels[row]
            mid, deep = (front + rear) / 2, rear - front - 0.060
            step = 0.300 if green else item.clear + 0.02
            m.hook(f'board_{k}_{b}', (x, mid + 0.006 * math.cos(a), q + (0 if green else -0.003)), size=[round(each - 0.050, 4), round(deep, 4), step], **({'lean': lean} if lean else {}))
        q, front = levels[rows[0]]
        last = rows[0] == len(levels) - 1
        m.hook(f'price_{k}', (x, -0.4705, 0.311) if last else (x, (front + rear) / 2 - ((rear - front) / 2 + 0.0025) * math.cos(a) , q - (rear - front) / 2 * math.sin(a) + (0.0015 if green else -0.0055)))
    if green:
        for x in (-0.95, 0, 0.95):
            emblem(m, 'leaf', (x, -0.445, (sky + h) / 2), 0.130, 'rail')
    for name in ('take', 'staff'):
        for c in range(1, w + 1):
            m.hook(f'{name}_{c}', (-w / 2 + c - 0.5, -half - 0.5, 0), boards=[n for n in range(1, item.shelves + 1) if c in shelf_cell(n, item.shelves, w)])
