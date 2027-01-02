"""Le confezioni (docs/tecnica/modelli.md, 7): una funzione per forma di forme.csv, con il nome della forma.

Una cosa tonda si riconosce dal suo contorno: da vicino i triangoli vanno tutti nei lati, da 16 a 36. Quindi niente fondo, che non si vede
mai, e i bordi dei coperchi sono un giro solo, che la luce fa sembrare smussato (`rim`).

Il disegno è la confezione stessa: la zona `label` copre quasi tutto, e ciò che c'è stampato lo dice il foglio del prodotto (art/prints/packs.py).
`body` e `cap` sono i pezzi di un colore solo: `main` e `second` qui sono i due colori del prodotto. Le misure sono in millimetri.
"""
import math

import kit

from . import wrap

WHITE = '#f7f7f2'
OCTAGON = 0.586                                     # quanto dev'essere tondo un quadrato, in parti della sua metà, per diventare un ottagono


def printed(m, body='main', cap='second', rough=0.55):
    m.define_zone('body', body, rough=rough)
    m.define_zone('cap', cap, rough=0.45)
    m.define_zone('label', 'main', rough=rough)


STEEL = '#c9d1d4'                                   # la latta di barattoli e scatolette


def tinned(m):
    """Le zone di ciò che è di latta: bordi, fondo e coperchio sono di metallo, l'etichetta no."""
    m.define_zone('body', STEEL, rough=0.38, metal=0.25)
    m.define_zone('label', 'main', rough=0.45)


def mm(item):
    return item.width * 1000, item.depth * 1000, item.height * 1000


def paper(m, wide, tall):
    """Quanto è grande il foglio di questa forma: quello di ogni suo prodotto dev'essere uguale (build.py se ne accorge)."""
    m.sheet = (round(wide), round(tall))
    return m.sheet


def turned(m, k, h, profile, zone, caps=(False, False), seg=12, smooth=50):
    """Un pezzo tondo: (raggio, quota), in parti di k e h. Un punto cade sempre davanti, così la forma è profonda quanto è larga."""
    m.lathe((0, 0, 0), [(r * k * wrap.MM, z * h * wrap.MM) for r, z in profile], zone, seg=seg * (2 if m.lod else 1), caps=caps, turn=0, smooth=smooth)


def rim(m, k, low, high, zone='cap', seg=12):
    """Il bordo di un coperchio o di un tappo: (raggio, quota) del giro di sotto e di quello di sopra, in parti di k e in metri. In cima le
    normali guardano già un po' in su: la luce ci gira sopra come su uno spigolo smussato, senza un giro di triangoli in più."""
    verts, norms = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for (r, z), up in ((low, 0), (high, math.radians(40))):
            verts.append((r * k * math.cos(a), r * k * math.sin(a), z))
            norms.append((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)))
    m.add(verts, norms, [[2 * i, 2 * j, 2 * j + 1, 2 * i + 1] for i, j in ((i, (i + 1) % seg) for i in range(seg))], zone)


# ---------------------------------------------------------------- pacchi, sacchetti e scatole
def paper_bag(m, item):
    """Un pacco di carta: un po' gonfio, con la cima ripiegata e incollata. Foglio: il sopra (40), poi davanti e fianco."""
    printed(m, rough=0.85)
    w, d, h = mm(item)
    sheet, fold = paper(m, w + d, h + 36), h - 6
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
    sheet = paper(m, w + d, h)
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
    sheet, fold = paper(m, w + d, h + 36), h - 5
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
    long, sheet = w - 2 * wing, paper(m, w - 2 * wing, d + h)
    m.stacks = True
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


def pasta_pack(m, item):
    """Un pacco lungo di pellicola, sdraiato, con le due saldature piatte in testa. Foglio: il sopra, e sotto il davanti."""
    printed(m, rough=0.3)
    m.stacks = True
    w, d, h = mm(item)
    sheet, mid = paper(m, w, d + h), h * .46
    # ogni sezione, da una testa al centro: dove, mezza profondità, da che quota a che quota, quanto è tonda sopra
    half = [(w / 2, d * .44, mid - 1, mid + 1, 0), (w / 2 - 36, d / 2, 0, h, 0)] if m.lod else \
        [(w / 2, d * .43, mid - .9, mid + .9, .6), (w / 2 - 17, d * .45, mid - 1.3, mid + 1.3, .9), (w / 2 - 27, d * .475, h * .13, h * .87, 13), (w / 2 - 44, d / 2, 0, h, 16)]

    def ring(x, b, z0, z1, r):
        """Da davanti in basso, passando sopra, fino a dietro in basso: y, z, e la riga del foglio. Dietro si rilegge il davanti."""
        a = r * .293
        if m.lod:
            front, rear = [(-b, z0, d + h), (-b, z1, d), (b, z1, 0)], [(b, z1, d), (b, z0, d + h)]
        else:
            front = [(-b, z0, d + h), (-b, z1 - r, d + r), (-b + a, z1 - a, d), (-b + r, z1, d - r), (b - r, z1, r), (b - a, z1 - a, 0)]
            rear = [(b - a, z1 - a, d), (b, z1 - r, d + r), (b, z0, d + h)]
        return [[(x, y, z, x + w / 2, s) for y, z, s in front], [(x, y, z, w / 2 - x, s) for y, z, s in rear]]
    rings = [ring(-x, *more) for x, *more in half] + [ring(x, *more) for x, *more in half[::-1]]
    bands = list(zip(rings, rings[1:]))
    wrap.skin(m, [[p[k], q[k], q[k + 1], p[k + 1]] for a, b in bands for p, q in zip(a, b) for k in range(len(p) - 1)], sheet=sheet, inside=(0, 0, mid))
    under = [[a[0][0][:3], b[0][0][:3], b[1][-1][:3], a[1][-1][:3]] for a, b in bands if a[0][0][2] + b[0][0][2] > 0]
    tips = [[c[:3] for c in a[0]] + [c[:3] for c in a[1][1:]] for a in (rings[0], rings[-1])]
    wrap.skin(m, under + tips, 'body', inside=(0, 0, mid))


def brick_pack(m, item):
    """Un pacco di caffè sottovuoto: lo stesso mattoncino del riso, più rigido. Foglio: il sopra (40), poi davanti e fianco."""
    vacuum_pack(m, item)


def header_bag(m, item):
    """Un sacchetto trasparente chiuso da un cartoncino piegato a cavallo della cima. Foglio: davanti e fianco."""
    printed(m, rough=0.35)
    w, d, h = mm(item)
    sheet, corners = paper(m, w + d, h), 1 if m.lod else 2
    at = lambda z, a, b, r: (z * h, a * w / 2, b * d / 2, r, h - z * h)
    bag = [at(0, .96, .92, 9), at(.52, .99, .94, 9), at(.785, .92, .12, 1.5)] if m.lod else \
        [at(0, .86, .80, 10), at(.045, .97, .96, 13), at(.26, 1, 1, 15), at(.50, .985, .92, 14), at(.68, .95, .52, 11), at(.785, .92, .12, 2)]
    card = [at(.765, .97, .24, 1), at(1, .97, .06, 1)]
    wrap.wrap(m, bag, sheet, corners=corners)
    wrap.lid(m, bag[0], sheet, None, 'body', corners, up=False)
    wrap.wrap(m, card, sheet, corners=1)
    wrap.lid(m, card[0], sheet, None, 'cap', 1, up=False)
    wrap.lid(m, card[1], sheet, None, 'cap', 1)


def stand_up_pouch(m, item):
    """Una busta che sta in piedi da sola: larga e gonfia in basso, saldata in cima. Foglio: davanti e fianco."""
    printed(m, rough=0.4)
    w, d, h = mm(item)
    sheet, corners = paper(m, w + d, h), 1 if m.lod else 2
    at = lambda z, a, b: (z * h, a * w / 2, b * d / 2, max(.8, b * d / 2 - .6), h - z * h)
    rings = [at(0, .97, .95), at(.45, 1, .95), at(1, .985, .07)] if m.lod else \
        [at(0, .90, .80), at(.04, .97, .97), at(.17, 1, 1), at(.42, 1, .90), at(.68, 1, .52), at(.90, 1, .08), at(.975, 1, .07), at(1, .93, .06)]
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, None, 'body', corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)


def pouch(m, item):
    """Una busta di pellicola piena di liquido: due saldature, e la pancia in basso. Foglio: davanti e fianco."""
    printed(m, rough=0.25)
    w, d, h = mm(item)
    sheet, corners = paper(m, w + d, h), 1 if m.lod else 2
    at = lambda z, a, b, r: (z * h, a * w / 2, b * d / 2, r, h - z * h)
    rings = [at(0, .92, .80, 10), at(.40, 1, .98, 14), at(.88, .95, .07, 1.4), at(1, .95, .06, 1.4)] if m.lod else \
        [at(0, .80, .52, 9), at(.055, .93, .86, 16), at(.24, 1, 1, 22), at(.48, .99, .92, 20), at(.72, .965, .52, 12), at(.875, .95, .07, 1.7), at(1, .95, .06, 1.5)]
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, None, 'cap', corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)


def small_box(m, item):
    """Una scatola di cartoncino con gli spigoli vivi. Foglio: il sopra, poi davanti e fianco."""
    printed(m, rough=0.7)
    w, d, h = mm(item)
    sheet, corners = paper(m, w + d, d + h), 1 if m.lod else 2
    at = lambda z, k: (z, w / 2 - k, d / 2 - k, 1.6, sheet[1] - z)
    rings = [at(0, 0), at(h, 0)] if m.lod else [at(0, 0), at(h - 1.4, 0), at(h, 1.4)]
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, (0, 0, w, d), corners=corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)


def long_box(m, item):
    """Una scatola lunga e bassa, sdraiata: se ne mettono più file. Foglio: il sopra, poi davanti e fianco."""
    small_box(m, item)
    m.stacks = True


def carton(m, item):
    """Un cartone per bevande: un mattoncino, con la cima piegata e incollata. Foglio: il sopra, poi davanti e fianco."""
    printed(m, WHITE, rough=0.5)
    w, d, h = mm(item)
    sheet, corners, top = paper(m, w + d, d + h), 1 if m.lod else 2, h - 5
    at = lambda z, k: (z, w / 2 - k, d / 2 - k, 1.8, sheet[1] - z)
    rings = [at(0, 0), at(h, 0)] if m.lod else [at(0, 0), at(top - 1.6, 0), at(top, 1.6)]
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, (0, 0, w, d), corners=corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)
    if not m.lod:                                               # la piega, dove il cartone è saldato: corre da un fianco all'altro
        wrap.slab(m, -w / 2 + 1, w / 2 - 1, -8, 9, top, h, sheet, (1, d / 2 - 9, w - 2, 17))


# ---------------------------------------------------------------- vetro, vasetti e vaschette
def square_bottle(m, item):
    """Una bottiglia di vetro a base quadrata, con il collo lungo. Foglio: davanti e fianco, dal fondo alle spalle: è stampato anche il vetro."""
    printed(m, rough=0.2)
    w, d, h = mm(item)
    top = h * .60
    sheet, corners = paper(m, w + d, top), 1 if m.lod else 3
    at = lambda z, k, r=None: (z * h, w / 2 * k, d / 2 * k, w / 2 * k * (OCTAGON if m.lod else .9) if r is None else r, top - z * h)
    if m.lod:
        label, neck, cap = [at(0, 1, 9), at(.60, 1, 9)], [at(.60, 1, 9), at(.76, .42), at(.885, .40)], [at(.885, .46), at(1, .44)]
    else:
        label = [at(0, 1, 11), at(.60, 1, 11)]
        neck = [at(.60, 1, 11), at(.655, .94, 14), at(.72, .60), at(.76, .39), at(.90, .345)]
        cap = [at(.885, .43), at(.985, .43), at(1, .37)]
    wrap.wrap(m, label, sheet, corners=corners)
    if m.lod:
        wrap.lid(m, label[0], sheet, None, 'body', corners, up=False)
    wrap.wrap(m, neck, sheet, 'body', corners, 60)
    wrap.wrap(m, cap, sheet, 'cap', corners)
    wrap.lid(m, cap[-1], sheet, None, 'cap', corners)


def glass_bottle(m, item):
    """Una bottiglia di vetro tonda, con le spalle corte e il collo lungo. L'etichetta fa il giro e si ripete due volte."""
    printed(m, 'main', rough=0.2)
    w, _, h = mm(item)
    k, low, high, seg = w / 2, .075, .555, 8 if m.lod else 16
    sheet = paper(m, math.pi * k, (high - low) * h)
    wrap.band(m, [(k, 0 if m.lod else low * h, sheet[1]), (k, high * h, 0)], sheet, seg)
    if m.lod:                                                   # l'etichetta arriva fino a terra: con la base sarebbero 70 triangoli
        turned(m, k, h, [(1, high), (.34, .797)], 'body', seg=seg)                         # entra nel tappo, che ha meno lati: se no si vede attraverso
        turned(m, k, h, [(.40, .775), (.40, 1)], 'cap', (False, True), 6)
    else:
        turned(m, k, h, [(.93, 0), (1, low)], 'body', seg=seg)
        turned(m, k, h, [(1, high), (.88, .665), (.40, .775)], 'body', seg=seg, smooth=60)
        turned(m, k, h, [(.405, .765), (.35, .875)], 'body', seg=10)
        rim(m, k * wrap.MM, (.43, .855 * h * wrap.MM), (.40, h * wrap.MM), seg=10)
        wrap.disc(m, .40 * k, h, sheet, (0, 0), 10, 'cap')


def cup(m, item):
    """Un vasetto che si allarga verso l'alto, chiuso con la stagnola. Foglio: il coperchio, un tondo, e sotto la fascia che fa il giro."""
    printed(m, WHITE, rough=0.4)
    m.stacks = True
    w, _, h = mm(item)
    k, seg, low, high = w / 2, 8 if m.lod else 24, .07, .80
    sheet = paper(m, math.pi * k, w + 4 + (high - low) * h)
    if m.lod:
        wrap.band(m, [(.68 * k, 0, sheet[1]), (.94 * k, .86 * h, w + 4)], sheet, seg)
        turned(m, k, h, [(1, .86), (.99, 1)], 'cap', seg=seg)
    else:
        turned(m, k, h, [(.66, 0), (.70, low)], 'body', seg=seg)
        wrap.band(m, [(.70 * k, low * h, sheet[1]), (.90 * k, high * h, w + 4)], sheet, seg)
        rim(m, k * wrap.MM, (1, .82 * h * wrap.MM), (.97, h * wrap.MM), seg=seg)       # comincia dove, guardando dall'alto, non si vede sotto
        tab(m, .985 * k, .955 * h, .77 * h, 14, -48)
    wrap.disc(m, (.99 if m.lod else .97) * k, h, sheet, (sheet[0] / 2, k + 2), seg)


def tab(m, r, z1, z0, wide, turn):
    """La linguetta della stagnola, piegata in giù: a che distanza dal centro, da che quota a che quota, quanto larga, verso dove."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    put = lambda out, side, z: (out * c - side * s, out * s + side * c, z)
    a = wide / 2
    outer = [put(r, -a, z1), put(r, a, z1), put(r, a * .7, z0), put(r, -a * .7, z0)]
    inner = [put(r - 3, -a, z1), put(r - 3, a, z1), put(r - 1.2, a * .7, z0), put(r - 1.2, -a * .7, z0)]
    sides = [[outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]] for i in range(4)]
    wrap.skin(m, [outer, inner] + sides, 'cap', hard=20, inside=put(r - 1.2, 0, (z0 + z1) / 2))


def dessert_cup(m, item):
    """Una coppetta trasparente con il piede: si vedono gli strati. Foglio come per il vasetto."""
    printed(m, WHITE, rough=0.3)
    m.stacks = True
    w, _, h = mm(item)
    k, seg, low, high = w / 2, 8 if m.lod else 20, .15, .88
    sheet = paper(m, math.pi * k, w + 4 + (high - low) * h)
    if m.lod:
        turned(m, k, h, [(.76, 0), (.70, low)], 'body', (True, False), seg)
        wrap.band(m, [(.70 * k, low * h, sheet[1]), (.97 * k, high * h, w + 4)], sheet, seg)
        turned(m, k, h, [(1, high), (.99, 1)], 'cap', seg=seg)
    else:
        turned(m, k, h, [(.76, 0), (.62, low)], 'body', seg=seg)
        wrap.band(m, [(.62 * k, low * h, sheet[1]), (.90 * k, .40 * h, sheet[1] - .25 * h), (.965 * k, high * h, w + 4)], sheet, seg)
        rim(m, k * wrap.MM, (1, high * h * wrap.MM), (.975, h * wrap.MM), seg=seg)
    wrap.disc(m, (.99 if m.lod else .975) * k, h, sheet, (sheet[0] / 2, k + 2), seg)


def round_tub(m, item):
    """Una vaschetta tonda e bassa, che si allarga in alto, con il coperchio che sporge. Foglio come per il vasetto."""
    printed(m, WHITE, rough=0.45)
    m.stacks = True
    w, _, h = mm(item)
    k, seg, high = w / 2, 8 if m.lod else 36, .80
    sheet = paper(m, math.pi * k, w + 4 + high * h)
    foot = .80 * k
    wrap.band(m, [(foot, 0, sheet[1]), (.93 * k, high * h, w + 4)], sheet, seg)
    if m.lod:
        wrap.skin(m, [[(foot * math.cos(2 * math.pi * i / seg), foot * math.sin(2 * math.pi * i / seg), 0) for i in range(seg)]], 'body', inside=(0, 0, h))
        turned(m, k, h, [(1, high), (.99, 1)], 'cap', seg=seg)
    else:
        rim(m, k * wrap.MM, (1, high * h * wrap.MM), (.975, h * wrap.MM), seg=seg)
    wrap.disc(m, (.99 if m.lod else .975) * k, h, sheet, (sheet[0] / 2, k + 2), seg)


def tub(m, item):
    """Una vaschetta rettangolare con gli angoli tondi, più stretta in basso, e il coperchio che sporge. Foglio: il coperchio, poi davanti e fianco."""
    printed(m, WHITE, rough=0.45)
    m.stacks = True
    w, d, h = mm(item)
    sheet, corners, high = paper(m, w + d, d + h * .74), 2 if m.lod else 4, h * .74
    at = lambda z, k, r: (z, w / 2 - k, d / 2 - k, r, sheet[1] - z)
    body = [at(0, 13, 17), at(high, 4.5, 21)]
    edge = [at(h * .70, 0, 24), at(h, 1, 23)] if m.lod else [at(h * .70, 0, 24), at(h - 2.4, 0, 24), at(h, 2.4, 22)]
    wrap.wrap(m, body, (sheet[0] - 18, sheet[1]), corners=corners)          # la vaschetta è un po' più stretta del coperchio: il disegno la segue
    wrap.lid(m, body[0], sheet, None, 'body', corners, up=False)
    wrap.wrap(m, edge, sheet, 'cap', corners)
    wrap.lid(m, edge[-1], sheet, (2, 2, w - 4, d - 4), corners=corners)


def egg_carton(m, item):
    """Un portauova di polpa di carta per dieci: sotto le conche, sopra il coperchio stampato. Foglio: il coperchio, poi il suo davanti."""
    printed(m, rough=0.9)
    m.stacks = True
    w, d, h = mm(item)
    a, b, rim, lip = w / 2, d / 2, h * .54, 2.4
    sheet = paper(m, w, d + 6)
    # il coperchio visto di fianco: quanto rientra, a che quota, la riga del foglio
    side = [(1, rim, d + 6), (14, h, d - 28)] if m.lod else [(2, rim + lip, d + 6), (7, h - 8, d - 17), (14, h, d - 28)]
    lid, ends = [], []
    for (k0, z0, s0), (k1, z1, s1) in zip(side, side[1:]):
        for way in (1, -1):                                     # davanti e, girato, dietro
            lid.append([(way * x, way * -(b - k), z, x + a, s) for x, k, z, s in ((-a + k0, k0, z0, s0), (a - k0, k0, z0, s0), (a - k1, k1, z1, s1), (-a + k1, k1, z1, s1))])
            ends.append([(way * (a - k0), -(b - k0), z0), (way * (a - k0), b - k0, z0), (way * (a - k1), b - k1, z1), (way * (a - k1), -(b - k1), z1)])
    k = side[-1][0]
    lid.append([(-a + k, -b + k, h, k, d - 2 * k), (a - k, -b + k, h, w - k, d - 2 * k), (a - k, b - k, h, w - k, 0), (-a + k, b - k, h, k, 0)])
    wrap.skin(m, lid, sheet=sheet, inside=(0, 0, rim))

    def between(k0, z0, k1, z1):
        """Le quattro facce fra due rettangoli, uno rientrato di k0 e l'altro di k1."""
        ring = lambda k, z: [(-a + k, -b + k, z), (a - k, -b + k, z), (a - k, b - k, z), (-a + k, b - k, z)]
        low, high = ring(k0, z0), ring(k1, z1)
        return [[low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]] for i in range(4)]
    if m.lod:
        wrap.skin(m, ends + between(12, 0, 0, rim), 'body', inside=(0, 0, rim))
        return
    wrap.skin(m, ends + between(0, rim - lip, 0, rim + lip), 'body', inside=(0, 0, rim))
    wrap.skin(m, between(0, rim + lip, 2, rim + lip), 'body', inside=(0, 0, 0))
    wide, deep, low, spots = a / 5 - 1, b / 2 - 1, .58, [(-1, -1), (-1, .34), (-.46, 1), (.46, 1), (1, .34), (1, -1)]
    for i in range(5):
        for s in (-1, 1):                                       # una conca: cinque facce, quella verso il centro non si vede
            x, y = -a + (2 * i + 1) * a / 5, s * b / 2
            ring = lambda k, z: [(x + u * wide * k, y + s * v * deep * k, z) for u, v in spots]
            down, up = ring(low, 0), ring(1, rim - lip)
            wrap.skin(m, [[down[k], down[k + 1], up[k + 1], up[k]] for k in range(5)], 'body', inside=(x, y, rim / 2))
    for s in (-1, 1):                                           # la costa in mezzo: fra una conca e l'altra non si vede attraverso
        wrap.skin(m, [[(-a * .97, s * .5, 0), (a * .97, s * .5, 0), (a * .97, s * .5, rim), (-a * .97, s * .5, rim)]], 'body', inside=(0, 0, rim / 2))


def upright_tray(m, item):
    """Una vaschetta sigillata che sta in piedi: davanti la pellicola stampata, dietro il guscio trasparente. Foglio: il sopra del guscio, poi il davanti."""
    printed(m, '#efc766', WHITE, rough=0.35)
    w, d, h = mm(item)
    edge, front = 3, -d / 2
    top = d - edge
    sheet = paper(m, w, h + top)
    spots = [(x, z + h / 2) for x, z in kit.rounded(w, h, 14, 1 if m.lod else 2)]
    wrap.skin(m, [[(x, front, z, x + w / 2, top + h - z) for x, z in spots]], sheet=sheet, inside=(0, 0, h / 2))
    ring = lambda points, y: [(x, y, z) for x, z in points]
    around = lambda p, q: [[p[i], p[(i + 1) % len(p)], q[(i + 1) % len(q)], q[i]] for i in range(len(p))]

    def shell(x, z, y):
        """Il guscio, a una certa distanza dal davanti: un ottagono, da vicino; appoggia in basso come la pellicola."""
        if m.lod:
            return [(-x, y, 1), (x, y, 1), (x, y, z), (-x, y, z)]
        return [(-x + 10, y, 1), (x - 10, y, 1), (x, y, 11), (x, y, z - 16), (x - 16, y, z), (-x + 16, y, z), (-x, y, z - 16), (-x, y, 11)]
    out = ring(spots, front), ring(spots, front + edge)         # il bordo della pellicola, e dietro solo ciò che avanza attorno al guscio
    near, rear, above = shell(w / 2 - 9, h - 9, front + edge), shell(w / 2 - 19, h - 17, d / 2), 2 if m.lod else 4
    if m.lod:                                                   # un angolo tagliato è due punti: il guscio, che ne ha uno, li prende tutti e due
        inner = [near[i // 2] for i in range(len(spots))]
    else:
        inner = [near[k] for i in range(4) for k in (2 * i - 1, 2 * i - 1, 2 * i)]
    wrap.skin(m, around(*out) + around(out[1], [(x, front + edge, z) for x, _, z in inner]), 'cap', hard=50, inside=(0, front + edge / 2, h / 2))
    quads = around(near, rear)
    wrap.skin(m, [[(x, y, z, x + w / 2, d / 2 - y) for x, y, z in quads.pop(above)]], sheet=sheet, inside=(0, 0, 0))
    wrap.skin(m, quads + [rear], 'body', hard=30, inside=(0, 0, h / 2))


def milk_bottle(m, item):
    """Una bottiglia di plastica bianca, con le spalle lunghe e il tappo a vite: l'etichetta fa il giro e si ripete due volte."""
    printed(m, WHITE, rough=0.35)
    k, h, low, high = item.width / 2, item.height, 0.045, 0.60
    paper(m, math.pi * k / wrap.MM, (high - low) * h / wrap.MM)
    lathe = lambda profile, zone, caps, seg=12, smooth=60: m.lathe((0, 0, 0), [(r * k, z * h) for r, z in profile], zone, seg=seg, caps=caps, turn=0, smooth=smooth)
    seg = 12 if m.lod else 16
    if m.lod:
        lathe([(1, 0), (1, low)], 'body', (True, False))
        lathe([(1, high), (.44, .92)], 'body', (False, False))
        lathe([(.44, .92), (.44, 1)], 'cap', (False, True))
    else:
        lathe([(.88, 0), (1, low)], 'body', (False, False), seg)
        lathe([(1, high), (.93, .715), (.44, .905)], 'body', (False, False), seg)
        rim(m, k, (.48, .895 * h), (.45, h), seg=seg)
        wrap.disc(m, .45 * k / wrap.MM, h / wrap.MM, (1, 1), (0, 0), seg, 'cap')
    m.label_band((0, 0, 0), k, low * h, high * h, 'label', seg=seg)
    if m.lod:                                                   # con sei lati nessun vertice cade davanti: senza questo sarebbe meno profonda
        m.v = [(x, y / math.cos(math.pi / 6), z) for x, y, z in m.v]


# ---------------------------------------------------------------- ciò che il negozio usa
def bag_bundle(m, item):
    """Cinquanta buste di carta stese una sull'altra, tenute da una fascetta: a sinistra il fondo ripiegato, a destra i manici (AS-149).
    Carta, manici e disco sono quelli della busta che il cliente porta via (art/people/carried.py): da lontano si capisce che cos'è."""
    m.define_zone('paper', '#d3ad78', rough=0.9)
    m.define_zone('fold', '#b48c58', rough=0.9)             # la carta in ombra, fra una busta e l'altra e dove il fondo è piegato
    m.define_zone('cord', '#8f7048', rough=0.9)
    m.define_zone('band', '#f7f7f2', rough=0.7)
    m.define_zone('disc', 'second', rough=0.6)              # il colore del negozio
    m.stacks = True
    w, d, h = item.width, item.depth, item.height
    left, mouth, side, top = -w / 2, w / 2 - 0.050, d / 2 - 0.0015, h - 0.0035
    sheet = lambda dx, dy, by=0.0: [(x + dx, y + dy) for x, y in ((left + 0.002 + by, -side + 0.001 + by), (mouth - by, -side + 0.001 + by), (mouth - by, side - 0.001 - by), (left + 0.002 + by, side - 0.001 - by))]
    if m.lod:
        m.prism(sheet(0, 0), 'z', 0.001, top, 'paper')
    else:                                                   # tre mazzetti di fogli, messi un po' storti
        tall = (top - 0.001 - 2 * 0.002) / 3
        for k, (dx, dy) in enumerate(((0.001, 0.001), (-0.002, -0.001), (0.0, 0.0))):
            z = 0.001 + k * (tall + 0.002)
            m.prism(sheet(dx, dy), 'z', z, z + tall, 'paper', ch=0.0012 if k == 2 else 0, skip=('lo',) if k == 2 else ())
        m.prism(sheet(0, 0, 0.004), 'z', 0.002, top - 0.002, 'fold', ch=0, skip=('lo', 'hi'))
    # il fondo, ripiegato sulla busta di sopra; la fascetta; il disco
    a, b, cut = left + 0.004, left + 0.092, 0.034
    y = side - 0.003
    flap = [(a, -y), (b - cut, -y), (b, cut - y), (b, y - cut), (b - cut, y), (a, y)]
    if m.lod:
        m.add([(*q, top + 0.0015) for q in flap], [(0, 0, 1)] * 6, [list(range(6))], 'fold')
    else:
        m.prism(flap, 'z', top, top + 0.002, 'fold', ch=0.0008, skip=('lo',))
    m.box((left + 0.045, 0, (0.0005 + h) / 2), (0.036, d, h - 0.0005), 'band', ch=0.0, skip=('-z',))
    r, n, x = 0.056, 8 if m.lod else 40, (b + mouth) / 2
    m.add([(x + r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), top + 0.0015) for k in range(n)], [(0, 0, 1)] * n, [list(range(n))], 'disc')
    # i manici: escono dalla bocca e ci tornano
    thick = 0.0065
    turns = (180, 142, 112, 90, 68, 38, 0) if not m.lod else (180, 115, 65, 0)
    loop = [(mouth - 0.004 + (w / 2 - thick - mouth + 0.004) * math.sin(math.radians(t)) ** 0.7, 0.052 * math.cos(math.radians(t))) for t in turns]
    for z in ((0.008, 0.0195) if not m.lod else (0.0135,)):
        m.tube([(px, py, z) for px, py in loop], thick, 'cord', seg=5 if not m.lod else 4, caps=False)


# ---------------------------------------------------------------- latta, vasetti di vetro e bottiglie
def can(m, item):
    """Un barattolo di latta: l'etichetta di carta fa il giro, fra due bordi d'acciaio. Foglio: il coperchio, un tondo, e sotto la fascia."""
    tin(m, item, 8 if m.lod else 20, .045, .94)


def flat_can(m, item):
    """Una scatoletta bassa: si guarda soprattutto da sopra, quindi il coperchio è stampato tutto."""
    tin(m, item, 8 if m.lod else 20, .10, .84)


def tin(m, item, seg, low, high):
    """Un cilindro di latta: quanti lati, e fra che quote sta la stampa. Gli anelli del coperchio e la linguetta sono disegnati sul foglio."""
    tinned(m)
    m.stacks = True
    w, _, h = mm(item)
    k, waist = w / 2, .972
    sheet = paper(m, math.pi * k, w + 4 + (high - low) * h)
    if m.lod:
        wrap.band(m, [(waist * k, 0, sheet[1]), (waist * k, high * h, w + 4)], sheet, seg)
        turned(m, k, h, [(1, high), (1, 1)], 'body', seg=seg)
    else:
        turned(m, k, h, [(1, 0), (waist, low)], 'body', seg=seg)
        wrap.band(m, [(waist * k, low * h, sheet[1]), (waist * k, high * h, w + 4)], sheet, seg)
        turned(m, k, h, [(waist, high), (1, high + (1 - high) * .45)], 'body', seg=seg)
        rim(m, k * wrap.MM, (1, (high + (1 - high) * .45) * h * wrap.MM), (.965, h * wrap.MM), 'body', seg)
    wrap.disc(m, (1 if m.lod else .965) * k, h, sheet, (sheet[0] / 2, k + 2), seg)


def drink_can(m, item):
    """Una lattina da mezzo litro: stampata tutta, con il collo che si stringe e la linguetta. Foglio: il coperchio, e sotto la fascia."""
    tinned(m)
    m.stacks = True
    w, _, h = mm(item)
    k, seg, low, high = w / 2, 8 if m.lod else 18, .05, .945
    sheet = paper(m, math.pi * k, w + 4 + (high - low) * h)
    if m.lod:
        wrap.band(m, [(k, 0, sheet[1]), (k, .88 * h, w + 4 + .065 * h), (.865 * k, h, w + 4)], sheet, seg)
        wrap.disc(m, .865 * k, h, sheet, (sheet[0] / 2, k + 2), seg)
        return
    turned(m, k, h, [(.80, 0), (1, low)], 'body', seg=seg)
    wrap.band(m, [(k, low * h, sheet[1]), (k, .86 * h, w + 4 + .085 * h), (.845 * k, high * h, w + 4)], sheet, seg)
    lip = h - 1.3
    rim(m, k * wrap.MM, (.90, (high * h - .5) * wrap.MM), (.865, lip * wrap.MM), 'body', seg)
    wrap.disc(m, .865 * k, lip, sheet, (sheet[0] / 2, k + 2), seg)
    spots = [(-4.6, -14), (4.6, -14), (5.6, 2), (-5.6, 2)]                  # la linguetta: appena staccata dal coperchio
    up, down = [(x, y, h) for x, y in spots], [(x, y, lip) for x, y in spots]
    wrap.skin(m, [up] + [[down[i], down[(i + 1) % 4], up[(i + 1) % 4], up[i]] for i in range(4)], 'body', hard=20, inside=(0, -6, lip))


def jar(m, item):
    """Un vasetto di vetro con il coperchio a vite: si vede il colore di ciò che c'è dentro. Foglio: il coperchio, e sotto la fascia."""
    printed(m, rough=0.16)
    m.stacks = True
    w, _, h = mm(item)
    k, seg, low, high = w / 2, 8 if m.lod else 20, .07, .70
    sheet = paper(m, math.pi * k, w + 4 + (high - low) * h)
    if m.lod:
        wrap.band(m, [(k, 0, sheet[1]), (k, high * h, w + 4)], sheet, seg)
        turned(m, k, h, [(1, high), (.90, .785)], 'body', seg=seg)
        turned(m, k, h, [(.94, .785), (.94, 1)], 'cap', seg=seg)
    else:
        turned(m, k, h, [(.88, 0), (1, low)], 'body', seg=seg)
        wrap.band(m, [(k, low * h, sheet[1]), (k, high * h, w + 4)], sheet, seg)
        turned(m, k, h, [(1, high), (.86, .80)], 'body', seg=seg)
        rim(m, k * wrap.MM, (.94, .785 * h * wrap.MM), (.915, h * wrap.MM), seg=seg)
    wrap.disc(m, (.94 if m.lod else .915) * k, h, sheet, (sheet[0] / 2, k + 2), seg)


def bottle(m, item):
    """Una bottiglia di plastica, con le spalle lunghe e il tappo a vite. Foglio: mezzo giro, dal fondo al collo: è stampato anche ciò che
    si vede attraverso la plastica, così la cola è scura e l'acqua è chiara."""
    printed(m, rough=0.22)
    w, _, h = mm(item)
    k, top = w / 2, .92 * h
    sheet = paper(m, math.pi * k, top)
    at = lambda r, z: (r * k, z * h, sheet[1] - z * h)
    if m.lod:
        wrap.band(m, [at(1, 0), at(1, .60), at(.36, .92)], sheet, 8)
        turned(m, k, h, [(.40, .92), (.38, 1)], 'cap', (False, True), 6)
        return
    wrap.band(m, [at(.90, 0), at(1, .04), at(1, .60), at(.84, .745), at(.33, .92)], sheet, 18)
    rim(m, k * wrap.MM, (.41, .912 * h * wrap.MM), (.385, h * wrap.MM), seg=12)
    wrap.disc(m, .385 * k, h, sheet, (0, 0), 12, 'cap')


def squeeze_bottle(m, item):
    """Un flacone di plastica morbida, ovale, con le spalle tonde e un tappo largo che si apre a scatto. Foglio: davanti e fianco, dal fondo al collo."""
    printed(m, rough=0.24)
    w, d, h = mm(item)
    sheet, corners = paper(m, w + d, .86 * h), 1 if m.lod else 5
    at = lambda z, a, b: (z * h, a * w / 2, b * d / 2, (.55 if m.lod else .96) * b * d / 2, (.86 - z) * h)
    body, cap = ([at(0, .97, .95), at(.66, 1, .97), at(.86, .60, .70)], [at(.85, .58, .74), at(1, .54, .66)]) if m.lod else \
        ([at(0, .95, .93), at(.58, 1, 1), at(.775, .87, .92), at(.865, .54, .70)], [at(.85, .58, .77), at(1, .53, .69)])
    wrap.wrap(m, body, sheet, corners=corners, hard=75, oval=True)
    wrap.wrap(m, cap, sheet, 'cap', corners, soft=40, oval=True)
    wrap.lid(m, cap[-1], sheet, None, 'cap', corners)


def sauce_bottle(m, item):
    """La bottiglia della passata: lo stesso foglio di `glass_bottle`, ma il collo è corto e largo, e il tappo basso. Sedici lati fino in cima: tappo e
    spalle sono ciò che si vede di più dall'alto."""
    printed(m, 'main', rough=0.18)
    w, _, h = mm(item)
    k, low, high, seg = w / 2, .075, .555, 8 if m.lod else 16
    sheet = paper(m, math.pi * k, (high - low) * h)
    wrap.band(m, [(k, 0, sheet[1]), (k, high * h, 0)], sheet, seg)
    if m.lod:
        turned(m, k, h, [(1, high), (.56, .81)], 'body', seg=seg)
        turned(m, k, h, [(.66, .775), (.62, .92)], 'body', seg=6)
        turned(m, k, h, [(.70, .92), (.67, 1)], 'cap', (False, True), 6)
        return
    turned(m, k, h, [(1, high), (.94, .70), (.60, .815), (.58, .93)], 'body', seg=seg, smooth=75)
    rim(m, k * wrap.MM, (.69, .92 * h * wrap.MM), (.66, h * wrap.MM), seg=seg)
    wrap.disc(m, .66 * k, h, sheet, (0, 0), seg, 'cap')


def wine_bottle(m, item, glass='#22382a'):
    """La bottiglia del vino: le stesse misure di `glass_bottle` e lo stesso foglio, ma spalle alte, vetro scuro e capsula lunga."""
    printed(m, glass, rough=0.16)
    w, _, h = mm(item)
    k, low, high, seg = w / 2, .075, .555, 8 if m.lod else 16
    sheet = paper(m, math.pi * k, (high - low) * h)
    wrap.band(m, [(k, 0 if m.lod else low * h, sheet[1]), (k, high * h, 0)], sheet, seg)
    if m.lod:
        turned(m, k, h, [(1, high), (.357, .76)], 'body', seg=seg)                         # entra nella capsula, che ha meno lati: se no si vede attraverso
        turned(m, k, h, [(.42, .74), (.42, 1)], 'cap', (False, True), 6)
        return
    turned(m, k, h, [(.95, 0), (1, low)], 'body', seg=seg)
    turned(m, k, h, [(1, high), (.93, .655), (.41, .755)], 'body', seg=seg, smooth=60)
    rim(m, k * wrap.MM, (.43, .745 * h * wrap.MM), (.40, h * wrap.MM), seg=seg)
    wrap.disc(m, .40 * k, h, sheet, (0, 0), seg, 'cap')


def white_wine(m, item):
    """Il vino bianco: la bottiglia del rosso, in vetro chiaro."""
    wine_bottle(m, item, '#c9c873')


def sparkling_bottle(m, item):
    """La bottiglia dello spumante: le spalle scendono lunghe, e la stagnola copre collo e tappo, con il rigonfio della gabbietta. Lo stesso foglio."""
    printed(m, '#1d3a29', rough=0.16)
    w, _, h = mm(item)
    k, low, high, seg = w / 2, .075, .555, 8 if m.lod else 16
    sheet = paper(m, math.pi * k, (high - low) * h)
    wrap.band(m, [(k, 0 if m.lod else low * h, sheet[1]), (k, high * h, 0)], sheet, seg)
    if m.lod:
        turned(m, k, h, [(1, high), (.46, .7575)], 'body', seg=seg)                        # come sopra: entra nella stagnola
        turned(m, k, h, [(.56, .72), (.46, 1)], 'cap', (False, True), 6)
        return
    turned(m, k, h, [(.95, 0), (1, low)], 'body', seg=seg)
    turned(m, k, h, [(1, high), (.60, .70)], 'body', seg=seg, smooth=60)
    turned(m, k, h, [(.65, .69), (.37, .895), (.47, .93)], 'cap', seg=12, smooth=60)        # fuori dal vetro, che ha più lati
    rim(m, k * wrap.MM, (.47, .93 * h * wrap.MM), (.42, h * wrap.MM), seg=12)
    wrap.disc(m, .42 * k, h, sheet, (0, 0), 12, 'cap')


# ---------------------------------------------------------------- patatine, cereali, surgelati, carne
def pillow_bag(m, item):
    """Un sacchetto gonfio d'aria, con una saldatura in alto e una in basso. Foglio: davanti e fianco."""
    printed(m, rough=0.24)
    w, d, h = mm(item)
    sheet, corners = paper(m, w + d, h), 1 if m.lod else 2
    at = lambda z, a, b, r: (z * h, a * w / 2, b * d / 2, r, h - z * h)
    rings = [at(0, .93, .07, 1.4), at(.13, .98, .74, 9), at(.66, 1, .96, 12), at(.94, .95, .08, 1.5), at(1, .95, .06, 1.4)] if m.lod else \
        [at(0, .93, .06, 1.4), at(.045, .94, .09, 2), at(.115, .975, .62, 12), at(.26, 1, .95, 21), at(.50, .99, 1, 22), at(.72, .99, .86, 19), at(.87, .97, .48, 11), at(.945, .95, .08, 2), at(1, .95, .06, 1.4)]
    wrap.wrap(m, rings, sheet, corners=corners)
    wrap.lid(m, rings[-1], sheet, None, 'body', corners)
    wrap.lid(m, rings[0], sheet, None, 'body', corners, up=False)


def box(m, item):
    """Una scatola alta e sottile, di cartoncino. Foglio: il sopra, poi davanti e fianco."""
    small_box(m, item)


def flat_box(m, item):
    """Una scatola quadrata e piatta, sdraiata. Foglio: il sopra e, sotto, un fianco; i quattro fianchi sono uguali."""
    printed(m, rough=0.5)
    m.stacks = True
    w, d, h = mm(item)
    sheet, corners, soft = paper(m, w, d + h), 1 if m.lod else 2, 0 if m.lod else 1.6
    top = h - soft
    for k in range(4):                                                      # un fianco alla volta, girato di un quarto
        c, s = round(math.cos(k * math.pi / 2)), round(math.sin(k * math.pi / 2))
        put = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
        a, b = (w / 2, d / 2) if k % 2 == 0 else (d / 2, w / 2)
        faces = [[(*put(-a + 1, -b, 0), 1, d + h), (*put(a - 1, -b, 0), w - 1, d + h), (*put(a - 1, -b, top), w - 1, d + soft), (*put(-a + 1, -b, top), 1, d + soft)]]
        if soft:
            faces.append([(*put(-a + 1, -b, top), 1, d + soft), (*put(a - 1, -b, top), w - 1, d + soft), (*put(a - soft, -b + soft, h), w - soft, d - soft), (*put(-a + soft, -b + soft, h), soft, d - soft)])
        faces.append([(*put(a - 1, -b, 0), w - 1, d + h), (*put(a, -b + 1, 0), w, d + h), (*put(a, -b + 1, top), w, d + soft), (*put(a - 1, -b, top), w - 1, d + soft)])
        if soft:                                                            # la punta dell'angolo, in cima
            faces.append([(*put(a - 1, -b, top), w - 1, d + soft), (*put(a, -b + 1, top), w, d + soft), (*put(a - soft, -b + soft, h), w - soft, d - soft)])
        wrap.skin(m, faces, sheet=sheet, hard=50, inside=(0, 0, h / 2))
    a, b = w / 2 - soft, d / 2 - soft
    flat = [(-a, -b), (a, -b), (a, b), (-a, b)] if soft else [(-a + 1, -b), (a - 1, -b), (a, -b + 1), (a, b - 1), (a - 1, b), (-a + 1, b), (-a, b - 1), (-a, -b + 1)]
    wrap.skin(m, [[(x, y, h, x + w / 2, d / 2 - y) for x, y in flat]], sheet=sheet, inside=(0, 0, 0))
    wrap.skin(m, [[(x, y, 0) for x, y in flat]], 'body', inside=(0, 0, h))


def meat_tray(m, item):
    """Una vaschetta di carne: il vassoio ha il secondo colore, e la pellicola tesa sopra brilla. Foglio: tutto ciò che si vede da sopra."""
    m.define_zone('body', 'second', rough=0.6)
    m.define_zone('label', 'main', rough=0.14)
    m.lay = 'layers'                                            # in vetrina a strati: prima tutto il piano
    w, d, h = mm(item)
    sheet, corners = paper(m, w, d), 1 if m.lod else 3
    lip = h * .70

    def ring(k, z, r):
        """Un rettangolo tondo rientrato di k, a una quota: ogni punto sa dove cade sul foglio."""
        return [(x, y, z, x + w / 2, d / 2 - y) for x, y, *_ in wrap.outline(w / 2 - k, d / 2 - k, r, corners)]
    between = lambda p, q: [[p[i], p[(i + 1) % len(p)], q[(i + 1) % len(q)], q[i]] for i in range(len(p))]
    bare = lambda faces: [[c[:3] for c in f] for f in faces]
    if m.lod:
        foot, edge, up = ring(16, 0, 14), ring(0, lip, 24), ring(20, h, 16)
        wrap.skin(m, bare(between(foot, edge) + [foot]), 'body', inside=(0, 0, lip))
        wrap.skin(m, between(edge, up) + [up], sheet=sheet, inside=(0, 0, 0))
        return
    foot, edge, over = ring(15, 0, 14), ring(0, lip - 2, 22), ring(0, lip, 22)
    wrap.skin(m, bare(between(foot, edge) + between(edge, over) + [foot]), 'body', hard=50, inside=(0, 0, lip / 2))
    rise, top = ring(9, lip + 1.5, 16), ring(24, h, 18)                     # il bordo della pellicola, poi la pancia che fa la carne
    wrap.skin(m, between(over, rise) + between(rise, top) + [top], sheet=sheet, hard=50, inside=(0, 0, 0))


# Chi ha un file suo, e non quello della sua forma (docs/tecnica/modelli.md, 7): il prodotto, e la funzione che lo fa.
OWN = {'red-wine': wine_bottle, 'sparkling-wine': sparkling_bottle, 'tomato-puree': sauce_bottle, 'white-wine': white_wine}
