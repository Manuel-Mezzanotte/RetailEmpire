"""Ciò che sta intorno al lotto (AS-68): tre alberi, un cespuglio, una siepe e due case semplici. È lo sfondo: forme tonde, pochi triangoli, e
colori spenti, così la prima cosa che si vede resta il negozio.

Ogni cosa è un pezzo a sé, con l'origine in mezzo, a terra, e il fronte verso −Y. Dove sta, quanto è grande e di che colore è lo decide il gioco
(docs/tecnica/negozio-3d.md, 5.1): qui ci sono solo i colori di partenza.
"""
import math

import numpy as np
from mathutils import Vector

from people.soft import Soft, ease, relax
from style import fixtures as S


def zones(m):
    m.define_zone('trunk', '#a39080', rough=0.9)
    m.define_zone('leaves', '#86a472', rough=0.9)
    m.define_zone('walls', '#e4d9c8', rough=0.85)
    m.define_zone('base', '#bab2a5', rough=0.85)                    # zoccolo, gradini, comignolo
    m.define_zone('roof', '#a68479', rough=0.8)
    m.define_zone('trim', '#f3efe6', rough=0.6)                     # cornici e bordo del tetto
    m.define_zone('glass', '#8fa7b0', rough=0.25)
    m.define_zone('door', '#7f8f86', rough=0.6)                     # porta, persiane, basculante
    return m


# ---------------------------------------------------------------- il verde
def ball(parts):
    """Una palla di triangoli quasi uguali: i versi dei vertici e le facce. `parts`: in quanti pezzi si divide ogni spigolo dell'icosaedro."""
    g = (1 + math.sqrt(5)) / 2
    corners = [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]
    sides = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
             (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    points, faces, known = [], [], {}
    for side in sides:
        a, b, c = (Vector(corners[i]).normalized() for i in side)
        at = {}
        for i in range(parts + 1):
            for j in range(parts + 1 - i):
                p = (a * (parts - i - j) + b * i + c * j).normalized()
                key = tuple(round(q, 5) + 0.0 for q in p)
                if key not in known:
                    known[key] = len(points)
                    points.append(tuple(p))
                at[i, j] = known[key]
        for i in range(parts):
            for j in range(parts - i):
                faces.append([at[i, j], at[i + 1, j], at[i, j + 1]])
                if i + j < parts - 1:
                    faces.append([at[i + 1, j], at[i + 1, j + 1], at[i, j + 1]])
    return np.array(points), faces


def crown(m, lobes, middle, spine, near, far, blend, foot=0.78):
    """Una chioma: più palle fuse insieme, coperte da una pelle sola. Da lontano ha meno vertici, ma le stesse gobbe nella luce.

    La pelle si cerca guardando fuori dal tronco: `middle` è la quota da cui si guarda, `spine` di quanto si sale e si scende per chi guarda in su e
    in giù. foot: quanto è scura in basso, dove la luce non arriva."""
    skin = Soft(blend)
    for x, y, z, r, *flat in lobes:
        skin.ball((x, y, z), (r, r, r * (flat[0] if flat else 1)))

    def cover(parts):
        ways, faces = ball(parts)
        p = skin.exit(np.outer(ways[:, 2] * spine, (0, 0, 1)) + (0, 0, middle), ways, far=4, steps=300)
        return relax(p, faces, skin, range(len(p)), turns=8, pull=0.4), faces
    (whole, _), (p, faces) = cover(near), cover(far if m.lod else near)
    low, high = whole.min(0), whole.max(0)
    n = skin.slope(p, 0.02)
    if m.lod:
        p = widened(p, low, high)
    since = len(m.v)
    m.add([tuple(q) for q in p], [tuple(q) for q in n], faces, 'leaves')
    return lambda: shaded(m, since, len(p), lambda q: foot + (1 - foot) * float(ease(low[2], low[2] + (high[2] - low[2]) * 0.65, q[2])))


def widened(p, low, high):
    """Con meno vertici una forma tonda si restringe: si riporta alla misura che ha da vicino."""
    a, b = p.min(0), p.max(0)
    return low + (p - a) * (high - low) / (b - a)


def shaded(m, since, count, how):
    """Scurisce, oltre all'ombra cotta, i vertici aggiunti da `since` in poi."""
    for i in range(since, since + count):
        m.shade[i] *= how(m.v[i])


def soft(m, keep):
    """Su una faccia grande l'ombra cotta sta solo nei vertici, e si spalma: se ne tiene una parte, zona per zona."""
    parts = {m.zones.index(zone): part for zone, part in keep.items()}
    m.shade = [1 - (1 - q) * parts.get(z, 1) for q, z in zip(m.shade, m.zone)]


def trunk(m, r, high, seg=9):
    if m.lod:
        m.lathe((0, 0, 0), [(r * 0.95, 0), (r * 0.62, high)], 'trunk', seg=5, caps=(False, False), turn=0)
    else:
        m.lathe((0, 0, 0), [(r * 1.5, 0), (r * 1.12, 0.10), (r * 0.92, 0.34), (r * 0.76, high * 0.6), (r * 0.62, high)], 'trunk', seg=seg, caps=(False, False))


def around(count, radius, z, r, start=0.0, wobble=0.0):
    """Palle in cerchio, un po' più su e un po' più giù l'una dall'altra: sempre le stesse."""
    out = []
    for k in range(count):
        a = math.radians(start + 360 * k / count)
        up = wobble * math.sin(2.4 * k + start)
        out.append((radius * math.cos(a), radius * math.sin(a), z + up, r * (1 + 0.09 * math.sin(3.7 * k + 1 + start))))
    return out


def tree_round(m):
    """L'albero di tutte le strade: una chioma larga a gobbe, su un tronco che lascia passare la gente."""
    trunk(m, 0.15, 2.4)
    lobes = [(0, 0, 3.25, 1.30, 0.92)] + around(6, 0.95, 2.62, 0.80, 20, 0.12) + around(5, 0.78, 3.72, 0.80, 50, 0.10) + [(0.10, -0.06, 4.36, 0.80)]
    return [crown(m, lobes, 3.2, 0.3, 6, 4, 0.16)]


def tree_tall(m):
    """Alto e stretto, come un carpino: sta bene in fila, e rompe la linea dei tetti."""
    trunk(m, 0.13, 1.8)
    wide = lambda z: 1.04 * math.sqrt(max(0.0, 1 - ((z - 3.3) / 4.1) ** 2))         # un uovo, più largo in basso
    lobes = [(0, 0, z, wide(z)) for z in (2.15, 2.95, 3.75, 4.55, 5.35, 6.10)]
    lobes += [(0.55 * wide(z) * math.cos(a), 0.55 * wide(z) * math.sin(a), z, 0.62 * wide(z)) for z, a in ((2.1 + 0.42 * k, 2.4 * k) for k in range(10))]
    return [crown(m, lobes, 4.0, 1.9, 6, 4, 0.24, foot=0.74)]


def tree_pine(m):
    """Un abete da giardino: quattro gonne una sull'altra, ognuna con l'orlo ondulato."""
    trunk(m, 0.12, 1.0, 7)
    tiers, top, foot, widest = 4, 5.4, 0.62, 1.42

    def skirts(seg, whole):
        v, faces = [], []
        for t in range(tiers):
            low = foot + (top - foot) * (t / tiers) ** 0.94 * 0.90
            high = top if t == tiers - 1 else low + (top - foot) / tiers * 1.62
            out = widest * (1 - (low - foot) / (top - foot) * 0.96)
            rows = [(out * 0.52, low + 0.10, 0), (out, low, 0.045), (out * 0.90, low + 0.17, 0.045), (0.02 if t == tiers - 1 else out * 0.20, high, 0)]
            if whole:
                ring(v, faces, rows, seg, 4.5 * t)
            else:                                                   # l'orlo è doppio: se no la gonna prende la luce di chi guarda in giù
                ring(v, faces, rows[:2], seg, 4.5 * t)
                ring(v, faces, rows[1::2], seg, 4.5 * t)
        return np.array(v), faces
    near, _ = skirts(16, True)
    p, faces = skirts(16, True) if not m.lod else skirts(9, False)
    if m.lod:
        p = widened(p, near.min(0), near.max(0))
    since = len(m.v)
    m.add([tuple(q) for q in p], rounded_normals(p, faces), faces, 'leaves')
    return [lambda: shaded(m, since, len(p), lambda q: 0.74 + 0.26 * min(1.0, math.hypot(q[0], q[1]) / 0.75 + max(0.0, q[2] - 4.0)))]


def ring(v, faces, rows, seg, turn):
    """Una gonna: file di punti intorno al tronco, (raggio, quota, onda), chiusa in cima."""
    first = len(v)
    for r, z, w in rows:
        for a in (2 * math.pi * k / seg for k in range(seg)):
            far = r * (1 + w * math.cos(4 * a + turn))
            v.append((far * math.cos(a), far * math.sin(a), z))
    for i in range(len(rows) - 1):
        for k in range(seg):
            j = (k + 1) % seg
            faces.append([first + i * seg + k, first + i * seg + j, first + (i + 1) * seg + j, first + (i + 1) * seg + k])


def rounded_normals(v, faces, most=math.inf):
    """A ogni vertice il verso medio delle sue facce, più peso alle grandi, ma non oltre `most` metri quadrati: così gli spigoli sono tondi."""
    n = [Vector() for _ in v]
    for f in faces:
        p = [Vector(v[i]) for i in f]
        area = sum(((p[i] - p[0]).cross(p[i + 1] - p[0]) for i in range(1, len(p) - 1)), Vector())
        for i in f:
            n[i] += area.normalized() * min(area.length, most)
    return [tuple(q.normalized()) for q in n]


def bush(m):
    """Un cespuglio basso, per i giardini e i piedi delle case."""
    lobes = [(0, 0, 0.36, 0.50, 0.95)] + around(5, 0.36, 0.30, 0.34, 10, 0.04) + [(0.08, 0.02, 0.62, 0.32)]
    return [crown(m, lobes, 0.36, 0.0, 3, 2, 0.08, foot=0.80)]


def hedge(m):
    """Una siepe potata, lunga due metri: il gioco la allunga spostandone i due capi, che restano tondi. Lungo x è uguale dappertutto."""
    half, deep, high, q = 1.0, 0.34, 0.92, 0.16
    side = [(-deep, 0), (-deep, high - q), (-deep + q * 0.3, high - q * 0.3), (-deep + q, high), (deep - q, high), (deep - q * 0.3, high - q * 0.3), (deep, high - q), (deep, 0)]
    if m.lod:
        side = [(-deep, 0), (-deep, high - q * 0.6), (-deep + q * 0.6, high), (deep - q * 0.6, high), (deep, high - q * 0.6), (deep, 0)]
    # una fetta in fondo e una in cima, più piccole: i capi sono tondi anche visti da sopra
    slices = [(-half, 0.0), (-half + 0.05, 0.6), (-half + 0.16, 1.0), (half - 0.16, 1.0), (half - 0.05, 0.6), (half, 0.0)] if not m.lod else [(-half, 0.3), (-half + 0.12, 1.0), (half - 0.12, 1.0), (half, 0.3)]
    v, faces, wide = [], [], len(side)
    for x, full in slices:
        cut = 0.13 * (1 - full)
        v += [(x, y * (1 - cut / deep), max(0.0, z - (cut if z > 0 else 0))) for y, z in side]
    for i in range(len(slices) - 1):
        for k in range(wide - 1):
            faces.append([i * wide + k, i * wide + k + 1, (i + 1) * wide + k + 1, (i + 1) * wide + k][::-1])
    faces += [list(range(wide)), [(len(slices) - 1) * wide + k for k in range(wide)][::-1]]
    m.add(v, rounded_normals(v, faces, 0.12), faces, 'leaves')
    count = len(v)
    return [lambda: soft(m, {'leaves': 0.45}), lambda: shaded(m, 0, count, lambda q: 0.82 + 0.18 * min(1.0, q[2] / 0.7))]


# ---------------------------------------------------------------- le case
SIDES = {'-y': ((1, 0), (0, -1)), '+y': ((-1, 0), (0, 1)), '+x': ((0, 1), (1, 0)), '-x': ((0, -1), (-1, 0))}


def plate(m, side, wall, across, z, w, h, out, zone, flat=False, open_below=False):
    """Un pezzo appoggiato a una parete: cornice, vetro, persiana. `wall`: quanto dista la parete dal centro; `across`: dove sta, verso destra di
    chi la guarda. Da lontano, e se è `flat`, ce n'è solo la faccia davanti. `open_below`: arriva a terra, e sotto non si vede."""
    (rx, ry), (nx, ny) = SIDES[side]
    if m.lod or flat:
        x, y = rx * across + nx * (wall + out), ry * across + ny * (wall + out)
        corner = lambda a, b: (x + rx * a * w / 2, y + ry * a * w / 2, z + b * h / 2)
        m.add([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], [(nx, ny, 0)] * 4, [[0, 1, 2, 3]], zone)
        return
    deep = out + 0.03                                               # entra un poco nella parete: dietro non serve la faccia
    x, y = rx * across + nx * (wall + out - deep / 2), ry * across + ny * (wall + out - deep / 2)
    back = {'-y': '+y', '+y': '-y', '-x': '+x', '+x': '-x'}[side]
    m.box((x, y, z), (w if rx else deep, w if ry else deep, h), zone, ch=0.0, skip=(back, '-z') if open_below else (back,))


def window(m, side, wall, across, sill, w, h, shutters=0.0):
    """Una finestra: cornice, vetro, e da vicino il telaio in mezzo e il davanzale. `shutters`: quanto è larga ogni persiana aperta; 0, niente."""
    middle = sill + h / 2
    plate(m, side, wall, across, middle, w + 0.18, h + 0.18, 0.035, 'trim')
    plate(m, side, wall, across, middle, w, h, 0.040, 'glass', flat=True)
    for s in (-1, 1) if shutters else ():
        plate(m, side, wall, across + s * (w / 2 + 0.11 + shutters / 2), middle, shutters, h + 0.10, 0.050, 'door')
    if not m.lod:
        plate(m, side, wall, across, middle, 0.055, h, 0.045, 'trim', flat=True)
        plate(m, side, wall, across, sill - 0.13, w + 0.30, 0.07, 0.11, 'trim')


def door(m, side, wall, across, w=0.98, h=2.12, floor=0.16):
    plate(m, side, wall, across, floor + h / 2 + 0.05, w + 0.24, h + 0.10, 0.035, 'trim', open_below=True)
    plate(m, side, wall, across, floor + h / 2, w, h, 0.040, 'door', flat=True)
    if not m.lod:
        plate(m, side, wall, across, floor + h * 0.74, w * 0.56, h * 0.26, 0.045, 'glass', flat=True)


def plinth(m, walls):
    """Lo zoccolo: un giro solo intorno alle pareti, perché due lati uno sull'altro nell'angolo sfarfallerebbero."""
    (x0, y0), (x1, y1) = walls
    out, high = 0.045, 0.34
    c, w = ((x0 + x1) / 2, (y0 + y1) / 2, high / 2), (x1 - x0 + 2 * out, y1 - y0 + 2 * out, high)
    m.box(c, w, 'base', ch=0.02, rounds=1, skip=('-z',))


ROWS = 8.0              # quanti metri di falda vale 1 nel quarto numero dei vertici
RIDGE = 0.4             # il colmo non sta a zero: zero vuol dire che lì non ci sono tegole


def tiled(m, since, across, middle, tilt):
    """Scrive nelle falde quanto si è scesi dal colmo: le file di tegole le disegna il gioco (docs/tecnica/negozio-3d.md, 5.1).

    across: l'asse che scende; middle: dove passa il colmo; tilt: di quanto scende ogni metro."""
    for i in range(since, len(m.v)):
        if m.n[i][2] > 0.6:
            m.spare[i] = (RIDGE + abs(m.v[i][across] - middle) * math.hypot(1, tilt)) / ROWS


def slab(m, axis, wide, eaves, ridge, lo, hi, over, thick, middle=0.0):
    """Un tetto a due falde: una V rovesciata, tirata lungo `axis`. `over`: quanto sporge oltre le pareti; `middle`: dove passa il colmo."""
    t = (ridge - eaves) / (wide / 2)
    far, up = wide / 2 + over, thick * 0.55
    edge = eaves - over * t + up
    outline = [(middle - far, edge - thick), (middle, ridge + up - thick), (middle + far, edge - thick), (middle + far, edge), (middle, ridge + up), (middle - far, edge)]
    since = len(m.v)
    m.prism(outline, axis, lo, hi, 'roof', ch=0.05, smooth=20)
    tiled(m, since, 1 if axis == 'x' else 0, middle, t)


def soft_walls(m):
    soft(m, {'walls': 0.20 if m.lod else 0.45, 'door': 0.45, 'trim': 0.70})


def body(m, axis, wide, eaves, ridge, lo, hi, middle=0.0):
    """Le pareti sotto un tetto a due falde. Vicino a terra e sotto la gronda c'è un taglio in più: lì cambia l'ombra."""
    h = wide / 2
    cut = [] if m.lod else [0.5, eaves - 0.55]
    foot = 0.03                                                     # sotto c'è lo zoccolo
    outline = [(middle - h, foot), (middle + h, foot)] + [(middle + h, z) for z in cut] + [(middle + h, eaves), (middle, ridge), (middle - h, eaves)] + [(middle - h, z) for z in cut[::-1]]
    m.prism(outline, axis, lo, hi, 'walls', ch=0.03, smooth=20)


def stack(m, x, y, foot, top, side=0.62):
    """Un comignolo con il suo cappello."""
    m.box((x, y, (foot + top) / 2), (side, side, top - foot), 'base', ch=0.02, rounds=1, skip=('-z', '+z'))
    m.box((x, y, top + 0.05), (side + 0.18, side + 0.18, 0.16), 'trim', ch=0.03, rounds=1)


def house_low(m):
    """Una casa a un piano, con il lato lungo sulla strada: porta in mezzo sotto una tettoia, due finestre con le persiane."""
    w, d, eaves, ridge = 10.0, 7.4, 2.95, 5.10
    body(m, 'x', d, eaves, ridge, -w / 2, w / 2)
    slab(m, 'x', d, eaves, ridge, -w / 2 - 0.42, w / 2 + 0.42, 0.50, 0.24)
    plinth(m, ((-w / 2, -d / 2), (w / 2, d / 2)))
    door(m, '-y', d / 2, 0.55)
    window(m, '-y', d / 2, -2.75, 0.95, 1.70, 1.35, 0.55)
    window(m, '-y', d / 2, 3.35, 0.95, 1.10, 1.35, 0.50)
    window(m, '+y', d / 2, -2.9, 0.95, 1.10, 1.35, 0.50)
    window(m, '+y', d / 2, 2.9, 0.95, 1.10, 1.35, 0.50)
    door(m, '+y', d / 2, 0.0, 1.70)
    window(m, '+x', w / 2, 0.0, 1.05, 1.10, 1.20)
    window(m, '-x', w / 2, 0.0, 1.05, 1.10, 1.20)
    stack(m, 2.9, 1.15, 3.9, 5.55)
    # la tettoia sopra la porta e i due gradini
    m.box((0.55, -d / 2 - 0.50, 2.50), (1.90, 1.00, 0.14), 'roof', ch=0.04, rounds=1)
    m.box((0.55, -d / 2 - 0.55, 0.08), (1.80, 1.10, 0.16), 'base', ch=0.03, rounds=1, skip=('-z',))
    if not m.lod:
        for s in (-1, 1):
            m.box((0.55 + s * 0.80, -d / 2 - 0.88, 1.30), (0.11, 0.11, 2.30), 'trim', ch=0.015, rounds=1, skip=('-z', '+z'))
    return [lambda: soft_walls(m)]


def house_tall(m):
    """Una casa a due piani, con la punta del tetto sulla strada e di fianco l'autorimessa."""
    w, d, eaves, ridge, x0 = 6.8, 8.4, 5.35, 7.95, -1.6
    left, right, way = x0 - w / 2, x0 + w / 2, -0.45                # `way`: la porta, a quattro metri giusti dal mezzo dell'autorimessa
    body(m, 'y', w, eaves, ridge, -d / 2, d / 2, x0)
    slab(m, 'y', w, eaves, ridge, -d / 2 - 0.42, d / 2 + 0.42, 0.45, 0.24, middle=x0)
    # l'autorimessa: un tetto a una falda, che si appoggia alla casa
    ww, front, back, high, low = 3.4, -d / 2 + 1.1, d / 2 - 1.0, 3.25, 2.55
    m.prism([(right - 0.05, 0), (right + ww, 0), (right + ww, low), (right - 0.05, high)], 'y', front, back, 'walls', ch=0.03, smooth=20)
    t, since = (high - low) / ww, len(m.v)
    m.prism([(right - 0.02, high - 0.06), (right + ww + 0.40, low - 0.40 * t - 0.06), (right + ww + 0.40, low - 0.40 * t + 0.14), (right - 0.02, high + 0.14)], 'y', front - 0.40, back + 0.35, 'roof', ch=0.045, smooth=20)
    tiled(m, since, 0, right, t)
    mid = right + ww / 2 + 0.05
    plate(m, '-y', -front, mid, 1.16, 2.62, 2.32, 0.035, 'trim', open_below=True)
    plate(m, '-y', -front, mid, 1.10, 2.40, 2.20, 0.040, 'door', flat=True)
    for z in () if m.lod else (0.56, 1.10, 1.64):
        plate(m, '-y', -front, mid, z, 2.40, 0.035, 0.045, 'trim', flat=True)
    plinth(m, ((left, -d / 2), (right, d / 2)))
    door(m, '-y', d / 2, way)
    window(m, '-y', d / 2, x0 - 1.55, 0.95, 1.70, 1.35, 0.0)
    for s in (-1, 1):
        window(m, '-y', d / 2, x0 + s * 1.65, 3.55, 1.05, 1.35, 0.45)
        window(m, '+y', d / 2, -x0 + s * 1.65, 3.55, 1.05, 1.35, 0.45)
    door(m, '+y', d / 2, -x0 + 1.2, 1.60)
    window(m, '+y', d / 2, -x0 - 1.65, 0.95, 1.05, 1.35, 0.0)
    window(m, '-x', -left, -1.9, 0.95, 1.05, 1.35, 0.0)
    window(m, '-x', -left, 1.9, 3.55, 1.05, 1.35, 0.0)
    # l'oblò sotto la punta
    if m.lod:
        plate(m, '-y', d / 2, x0, 6.35, 0.78, 0.78, 0.035, 'trim')
    else:
        m.lathe((x0, -d / 2 + 0.02, 6.35), [(0.46, -0.07), (0.46, 0)], 'trim', seg=14, axis='y', caps=(True, False))
        m.lathe((x0, -d / 2 + 0.02, 6.35), [(0.34, -0.08), (0.34, 0)], 'glass', seg=14, axis='y', caps=(True, False))
    stack(m, x0 - 1.5, 1.6, 6.2, 8.35)
    m.box((way, -d / 2 - 0.45, 0.08), (1.60, 0.90, 0.16), 'base', ch=0.03, rounds=1, skip=('-z',))
    m.box((way, -d / 2 - 0.40, 2.58), (1.60, 0.80, 0.13), 'roof', ch=0.04, rounds=1)
    return [lambda: soft_walls(m)]


def short(m):
    """Numeri corti, che si comprimono bene: posti a due millimetri, versi e ombre a un centesimo."""
    m.v = [tuple(round(q * 512) / 512 for q in p) for p in m.v]
    m.n = [tuple(round(q * 96) / 96 for q in n) for n in m.n]
    m.shade = [round(q * 80) / 80 for q in m.shade]


PIECES = {'tree_round': tree_round, 'tree_tall': tree_tall, 'tree_pine': tree_pine, 'bush': bush, 'hedge': hedge, 'house_low': house_low, 'house_tall': house_tall}
# fin dove si cerca ciò che fa ombra, in metri: su cose così grandi le ombre degli arredi non si vedrebbero
REACH = {'bush': 0.5, 'hedge': 0.6}


def outdoor(model):
    """Tutti i pezzi, da vicino e da lontano. `model` fa una forma vuota."""
    made = []
    for name, build in PIECES.items():
        for lod, detail in enumerate(('near', 'far')):
            m = zones(model(f'{name}_{detail}', lod))
            after = build(m)
            m.bake_shade(rays=64, reach=REACH.get(name, 1.5))
            for more in after:
                more()
            short(m)
            made.append(m)
    return made
