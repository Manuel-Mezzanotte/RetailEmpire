"""Le confezioni (docs/tecnica/modelli.md, 7): una funzione per forma di forme.csv, con il nome della forma.

Tre zone: `body`, `cap` e `label`. `main` e `second` qui sono i due colori del prodotto. L'etichetta la scrive il gioco:
qui si dice solo dove va, e le sue coordinate vanno da 0 a 1 su un'etichetta intera.
"""
import math

from style import fixtures as S

from . import wrap

READY = ['shape-long-box', 'shape-bottle', 'shape-cup']         # il campione delle confezioni: le altre dopo la scelta dello stile
WHITE = '#f7f7f2'


def zones(m, body, cap='second', rough=0.5):
    m.define_zone('body', body, rough=rough)
    m.define_zone('cap', cap, rough=0.45)
    m.define_zone('label', 'main', rough=0.5)


def far(m, profile):
    """Da lontano di un profilo restano il primo e l'ultimo punto, con lo stesso ingombro."""
    if not m.lod:
        return profile
    wide = max(r for r, _ in profile)
    return [(wide, profile[0][1])] + ([(wide, profile[-1][1])] if profile[-1][1] > 0.05 and len(profile) > 2 else [])


def long_box(m, item):
    """Una scatola bassa e lunga, con le due testate dell'altro colore. L'etichetta sta davanti e, uguale, sopra."""
    zones(m, 'main')
    w, d, h, end = item.width, item.depth, item.height, 0.026
    m.box((0, 0, h / 2), (w - 2 * end + 0.004, d - 0.005, h - 0.006), 'body', ch=S.pack, rounds=1, skip=('-x', '+x'))
    for s, inner in ((-1, '+x'), (1, '-x')):
        m.box((s * (w - end) / 2, 0, h / 2), (end, d, h), 'cap', ch=S.pack, rounds=1)
    long, high = w - 2 * end - 0.006, h - 2 * S.pack - 0.002
    m.label_face((0, -d / 2 + 0.0005, h / 2), long, high, 'label')
    m.label_face((0, 0, h), long, high, 'label', '+z')
    m.stacks = True


def bottle(m, item):
    """Una bottiglia di plastica: l'etichetta fa il giro e si legge davanti e dietro."""
    zones(m, WHITE, rough=0.35)
    k, h, seg = item.width / 2, item.height, 12 if m.lod else 10
    low, high = S.bottle['label']
    base, neck, cap = (far(m, [(r * k, z * h) for r, z in S.bottle[part]]) for part in ('base', 'neck', 'cap'))
    m.lathe((0, 0, 0), base + [(k, low * h)], 'body', seg=seg, caps=(True, False), turn=0)
    m.label_band((0, 0, 0), k, low * h, high * h, 'label', seg=seg)
    m.lathe((0, 0, 0), [(k, high * h)] + neck[-1:] if m.lod else [(k, high * h)] + neck, 'body', seg=seg, caps=(False, False), turn=0, smooth=60)
    m.lathe((0, 0, 0), cap, 'cap', seg=seg, caps=(False, True), turn=0, smooth=50)
    long = 1 / math.cos(math.pi / (6 if m.lod else seg))        # nessun vertice cade proprio davanti: senza questo sarebbe profonda 8,6 cm invece di 9
    m.v = [(x, y * long, z) for x, y, z in m.v]


def cup(m, item):
    """Un vasetto che si allarga verso l'alto, con il coperchio dell'altro colore."""
    zones(m, WHITE, rough=0.35)
    k, h = item.width / 2, item.height
    (r0, low), (r1, high) = S.cup['label']
    foot, lid = S.cup['foot'] * k, far(m, [(r * k, z * h) for r, z in S.cup['lid']])
    m.lathe((0, 0, 0), [(foot, 0), (r0 * k, low * h)], 'body', seg=12, caps=(True, False), turn=0)
    m.label_band((0, 0, 0), r0 * k, low * h, high * h, 'label', seg=12, r1=r1 * k)
    if m.lod:
        m.lathe((0, 0, 0), [(r1 * k, high * h), lid[0]], 'body', seg=12, caps=(False, False), turn=0)
    else:
        m.lathe((0, 0, 0), [(r1 * k, high * h), (r1 * k, lid[0][1] + 0.001)], 'body', seg=12, caps=(False, False), turn=0)
        lid = [(r1 * k - 0.001, lid[0][1])] + lid
    m.lathe((0, 0, 0), lid, 'cap', seg=12, caps=(False, True), turn=0, smooth=50)
    m.stacks = True


# ---------------------------------------------------------------- le confezioni vere: il disegno è la confezione stessa (art/prints)
def printed(m, body='main', cap='second', rough=0.55):
    """Quasi tutto è stampato: `body` e `cap` sono i pezzi di un colore solo."""
    m.define_zone('body', body, rough=rough)
    m.define_zone('cap', cap, rough=0.45)
    m.define_zone('label', 'main', rough=rough)


def mm(item):
    return item.width * 1000, item.depth * 1000, item.height * 1000


def paper_bag(m, item):
    """Un pacco di carta: un po' gonfio, con la cima ripiegata e incollata. Foglio: il sopra (40), poi davanti e fianco."""
    printed(m, rough=0.85)
    w, d, h = mm(item)
    sheet, fold = (w + d, h + 36), h - 6
    at = lambda z, k, r: (z, w / 2 - k, d / 2 - k, r, sheet[1] - z)
    rings = [at(0, 1, 8), at(fold, 3, 6)] if m.lod else [at(0, 4, 6), at(6, 1, 8), at(h * .3, 0, 9), at(h * .68, .5, 9), at(h * .9, 2, 8), at(fold, 4.5, 6)]
    corners = 1 if m.lod else 2
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, (0, 0, w, 40), corners=corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)
    wrap.slab(m, -w / 2 + 4.6, w / 2 - 4.6, -11, 11, fold, h, sheet, (0, 13.5, w, 13))


def gusset_bag(m, item):
    """Un sacchetto con il soffietto ai fianchi e la saldatura in alto."""
    printed(m, rough=0.35)
    w, d, h = mm(item)
    sheet = (w + d, h)
    at = lambda z, a, b, r: (z * h, a * w / 2, b * d / 2, r, h - z * h)
    if m.lod:
        rings = [at(0, .96, .92, 9), at(.55, .99, .96, 9), at(.9, .95, .06, 1.5), at(1, .95, .05, 1.5)]
    else:
        rings = [at(0, .88, .82, 10), at(.04, .97, .96, 13), at(.28, 1, 1, 15), at(.56, .99, .93, 14), at(.76, .97, .66, 11), at(.915, .95, .06, 1.8), at(1, .95, .05, 1.6)]
    corners = 1 if m.lod else 2
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, None, 'cap', corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)


def vacuum_pack(m, item):
    """Un mattoncino sottovuoto: spigoli netti, e la pellicola che avanza piegata sopra."""
    printed(m, rough=0.3)
    w, d, h = mm(item)
    sheet, fold = (w + d, h + 36), h - 5
    at = lambda z, k, r: (z, w / 2 - k, d / 2 - k, r, sheet[1] - z)
    rings = [at(0, .6, 5), at(fold, 1.2, 5)] if m.lod else [at(0, 2.5, 4), at(4, 0, 6), at(h * .5, 1.1, 6), at(fold - 5, 0, 6), at(fold, 3, 4)]
    corners = 1 if m.lod else 2
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, (0, 0, w, 40), corners=corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)
    wrap.slab(m, -w / 2 + 3.4, w / 2 - 3.4, -d / 2 + 6, -d / 2 + 34, fold, h, sheet, (0, 14, w, 13))


def wrapped_block(m, item):
    """Un panetto incartato e sdraiato, con le due punte della carta ai lati. Foglio: il sopra, e sotto il davanti."""
    printed(m, rough=0.4)
    w, d, h = mm(item)
    wing, r = 7.5, 6 if not m.lod else 3
    long, sheet = w - 2 * wing, (w - 2 * wing, d + h)
    # la sezione, da dietro in basso fino a davanti in basso: y, z, normale, millimetri di foglio
    half, top = d / 2, h
    def side(front):
        s = -1 if front else 1
        turns = (0, 45, 90) if not m.lod else (0, 90)
        arc = [(s * (half - r + r * math.sin(math.radians(t))), top - r + r * math.cos(math.radians(t)), s * math.sin(math.radians(t)), math.cos(math.radians(t))) for t in turns]
        return arc + [(s * half, 0.0, s, 0.0)]
    put = lambda p, x: (x * wrap.MM, p[0] * wrap.MM, p[1] * wrap.MM)
    front, rear = side(True), side(False)
    along = [d - r + 2 * r * k / (len(front) - 2) for k in range(len(front) - 1)] + [d + h]
    def strip(points, marks, flip):
        for (p, a), (q, b) in zip(list(zip(points, marks)), list(zip(points, marks))[1:]):
            quad = [(p, -long / 2, 0, a), (p, long / 2, 1, a), (q, long / 2, 1, b), (q, -long / 2, 0, b)]
            order = [3, 2, 1, 0] if not flip else [0, 1, 2, 3]
            m.add([put(e, x) for e, x, _, _ in quad], [(0, e[2], e[3]) for e, *_ in quad], [order], 'label',
                  uvs=[(1 - u if flip else u, 1 - v / sheet[1]) for _, _, u, v in quad])
    strip(front, along, False)
    strip(rear, along, True)
    m.add([put(p, x) for p, x in ((front[0], -long / 2), (front[0], long / 2), (rear[0], long / 2), (rear[0], -long / 2))], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], 'label',
          uvs=[(0, 1 - along[0] / sheet[1]), (1, 1 - along[0] / sheet[1]), (1, 1 - r / sheet[1]), (0, 1 - r / sheet[1])])
    # le due testate: la carta si chiude verso una linea a metà altezza, e finisce in una punta piatta
    loop = [(p[0], p[1]) for p in front][::-1] + [(p[0], p[1]) for p in rear]
    for s in (-1, 1):
        x0, x1, x2 = s * long / 2, s * (long / 2 + wing * .45), s * w / 2
        mid, reach = h * .46, half * .84
        seam = [(-reach, mid), (reach, mid)]
        flat3 = lambda pts: m.add([(x * wrap.MM, y * wrap.MM, z * wrap.MM) for x, y, z in pts], [normal(pts)] * len(pts), [list(range(len(pts)))], 'body')
        def normal(pts):
            u, v = [b - a for a, b in zip(pts[0], pts[1])], [b - a for a, b in zip(pts[0], pts[2])]
            return (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        def face(pts):
            flat3(pts if s > 0 else pts[::-1])
        k = len(front)
        # sopra: dal bordo alto fino alla linea; sotto: uguale; ai lati un ventaglio
        top_a, top_b = loop[k - 1], loop[k]
        a, b = (x1, -reach, mid), (x1, reach, mid)
        face([(x0, *top_a), (x0, *top_b), b, a][::-1])
        face([(x0, *loop[0]), (x0, *loop[-1]), b, a])
        for i in range(k - 1):
            face([(x0, *loop[i]), a, (x0, *loop[i + 1])])
        for i in range(k, len(loop) - 1):
            face([(x0, *loop[i]), b, (x0, *loop[i + 1])])
        thick = 1.2
        tip = [(x1 - s * 2, -reach + 2), (x2, -reach + 5), (x2, reach - 5), (x1 - s * 2, reach - 2)]
        for z, way in ((mid + thick, 1), (mid - thick, -1)):
            pts = [(x, y, z) for x, y in tip]
            up = (way > 0) == (s > 0)
            m.add([(x * wrap.MM, y * wrap.MM, q * wrap.MM) for x, y, q in pts], [(0, 0, way)] * 4, [[0, 1, 2, 3] if up else [3, 2, 1, 0]], 'body')
        face([(x2, -reach + 5, mid - thick), (x2, reach - 5, mid - thick), (x2, reach - 5, mid + thick), (x2, -reach + 5, mid + thick)])
    m.add([put(p, x) for p, x in ((front[-1], -long / 2), (rear[-1], -long / 2), (rear[-1], long / 2), (front[-1], long / 2))], [(0, 0, -1)] * 4, [[0, 1, 2, 3]], 'body')


def milk_bottle(m, item):
    """Una bottiglia di plastica bianca, con le spalle lunghe e il tappo a vite: l'etichetta fa il giro e si ripete due volte."""
    printed(m, WHITE, rough=0.35)
    k, h, low, high = item.width / 2, item.height, 0.045, 0.60
    lathe = lambda profile, zone, caps, seg=12, smooth=60: m.lathe((0, 0, 0), [(r * k, z * h) for r, z in profile], zone, seg=seg, caps=caps, turn=0, smooth=smooth)
    if m.lod:
        lathe([(1, 0), (1, low)], 'body', (True, False))
        lathe([(1, high), (.44, .92)], 'body', (False, False))
        lathe([(.44, .92), (.44, 1)], 'cap', (False, True))
    else:
        lathe([(.88, 0), (1, low)], 'body', (True, False))
        lathe([(1, high), (.93, .715), (.46, .885), (.40, .93)], 'body', (False, False))
        lathe([(.47, .915), (.47, .985), (.42, 1)], 'cap', (False, True), 10, 50)
    m.label_band((0, 0, 0), k, low * h, high * h, 'label', seg=12)
    if m.lod:                                                   # con sei lati nessun vertice cade davanti: senza questo sarebbe meno profonda
        m.v = [(x, y / math.cos(math.pi / 6), z) for x, y, z in m.v]
