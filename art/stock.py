"""La merce sui ripiani e le etichette, come le mette il gioco. Serve solo alle anteprime.

Gli stessi conti di src/world/shelving.ts e src/world/labels.ts, riscritti in Python: se là cambia una misura, si cambia qui.
"""
import csv
import math
import os
from collections import namedtuple

import drawing

DARK, BAND, LINE, CAPITALS = '#103536', 0.12, 1.04, 0.69
MOST, GAP, PILE, BIGGEST, HANDY, CROOKED = 40, 0.02, 0.6, 2, 1.0, 0.07
BELOW, PLUMP, STEP, COVER, RISE, AIR = 0.7, 1.6, 0.02, 0.56, 0.7, 0.006


def table(name, key):
    with open(os.path.join(drawing.ROOT, 'docs/catalogo', name + '.csv'), encoding='utf-8', newline='') as f:
        return {row[key]: row for row in csv.DictReader(f, delimiter=';')}


PRODUCTS, SHAPES, FURNITURE = table('prodotti', 'id'), table('forme', 'id'), table('arredi', 'codice')


class Product:
    def __init__(self, name):
        row = PRODUCTS[name]
        self.name, self.shape = name, row['forma']
        shape, data = SHAPES[self.shape], dict(p.split('=', 1) for p in row['dati'].split())
        self.own = tuple(float(shape[k]) / 100 for k in ('larga_cm', 'profonda_cm', 'alta_cm'))
        self.size = tuple(float(v) / 100 for v in data['misure'].split('x')) if 'misure' in data else self.own
        self.space, self.crate = float(row['ingombro']), int(row['pezzi_collo'])
        self.text = row['etichetta_it']
        load = self.space * self.crate
        self.box = 'crate-small' if load <= 10 else 'crate-medium' if load <= 20 else 'crate-large'


# Un'asse, o una fila di ganci: il punto, le misure, e i tre dati di `board_k_b` (modelli.md, 3.2).
Board = namedtuple('Board', 'x y z wide deep clear back lean hang', defaults=(False, 0, False))


def on(b, x, y, up, turn):
    """Da un posto sull'asse a uno nell'arredo: (x, y, z, gradi attorno, gradi in avanti, se guarda dietro). Prima si inclina l'asse, poi la si gira se guarda dietro."""
    a, way = math.radians(b.lean), -1 if b.back else 1
    return b.x + way * x, b.y + way * (y * math.cos(a) - up * math.sin(a)), b.z + y * math.sin(a) + up * math.cos(a), turn, b.lean, b.back


def shelve(boards, size, stacks, capacity):
    """Dove sta ogni pezzo: (x, y, z, gradi, gradi in avanti, se guarda dietro) negli assi di Blender, e di quanto è ingrandito. Su un gancio la sua cima sta al punto."""
    wide, deep, high = size
    wanted = min(capacity, MOST)

    def fits(b, k):
        along = lambda space, one: math.floor((space + GAP) / (one * k + GAP) + 1e-6)
        layers = 0 if high * k > b[5] + 1e-6 else max(1, math.floor(min(b[5], PILE) / (high * k) + 1e-6)) if stacks and not b.hang else 1
        return along(b[3], wide), layers, along(b[4], deep)
    # la grandezza che copre di più il davanti; a parità, la più grande: `sizeFor` di shelving.ts
    sizes = {float(BIGGEST)}
    for b in boards:
        for n in range(1, wanted + 1):
            for k in (((b[3] + GAP) / n - GAP) / wide, ((b[4] + GAP) / n - GAP) / deep, min(b[5], PILE if n > 1 else b[5]) / n / high):
                if 1 < k < BIGGEST:
                    sizes.add(k)
    scale, most = 1.0, 0.0
    for k in sorted(sizes, reverse=True):
        fit = [fits(b, k) for b in boards]
        covers = min(sum(c * q for c, q, r in fit if r), wanted) * k * k
        if sum(c * q * r for c, q, r in fit) >= wanted and covers > most * 1.02:
            scale, most = k, covers
    fit = [fits(b, scale) for b in boards]
    handy = sorted(range(len(boards)), key=lambda i: (abs(boards[i][2] - HANDY), i))
    columns, placed, added = [0] * len(boards), 0, True
    while added and placed < wanted:
        added = False
        for i in handy:
            if fit[i][1] and fit[i][2] and columns[i] < fit[i][0] and placed < wanted:
                columns[i], placed, added = columns[i] + 1, placed + 1, True
    spots, crooked = [], min(CROOKED, GAP / 3 / (max(wide, deep) * scale / 2))
    for comfort, i in enumerate(handy):
        b = boards[i]
        for c in range(columns[i]):
            x = ((c + 0.5) / columns[i] - 0.5) * b.wide
            for turn in range(fit[i][1] * fit[i][2]):
                layer, line = turn % fit[i][1], turn // fit[i][1]
                y = line * (deep * scale + GAP) + deep * scale / 2 - b.deep / 2
                shake = ((len(spots) * 7919 + 31) % 97) / 48 - 1
                spots.append(((line, layer, comfort, abs(b.x + x)), on(b, x, y, (layer - b.hang) * high * scale, math.degrees(shake * crooked))))
    spots.sort(key=lambda s: s[0])
    return [s for _, s in spots[:wanted]], scale


def heap(boards, size, capacity, lay='heap'):
    """I freschi, come `heapUp` di shelving.ts: i posti, dal primo che si riempie, e di quanto sono ingranditi. lay: a mucchio, a tegole o a strati."""
    wanted = min(capacity, MOST)
    handy = sorted(boards, key=lambda b: abs(b[2] - HANDY))
    chosen, best = None, 0
    for i in range(round((PLUMP - 1) / STEP) + 1):
        scale = 1 + i * STEP
        k = [v * scale for v in size]
        beds = [(b, bed(b, *k, lay)) for b in handy]
        below = sum(c * n - (0 if even else n // 2) for _, (c, n, _, even, _, _) in beds)
        spots = [spot for b, plan in beds for spot in heap_on(b, plan, *k, lay)]
        good = min(wanted, len(spots)) * 1e6 + (1e4 if lay == 'heap' and below <= wanted * BELOW else -1e4 * math.ceil(wanted / below) if lay == 'layers' else 0) + min(below, wanted) * scale * scale if below else 0
        if good > best * (1 + 1e-9):
            chosen, best = (spots, scale), good
    spots, scale = chosen
    spots.sort(key=lambda s: s[0])
    around = math.pi if size[0] == size[1] else min(CROOKED, AIR / max(size[:2]) / scale) if lay == 'layers' else CROOKED
    return [on(b, *at, math.degrees((((i * 7919 + 31) % 97) / 48 - 1) * around)) for i, (_, b, at) in enumerate(spots[:wanted])], scale


def bed(b, wide, deep, high, lay):
    """Lo strato di sotto: colonne, file, se sono sfalsate, se sono tutte uguali, e i due passi."""
    air = AIR if lay == 'layers' else 0
    columns = math.floor((b[3] + air) / (wide + air) + 1e-6)
    if columns < 1 or deep > b[4] + 1e-6 or high > b[5] + 1e-6:
        return 0, 0, False, True, 0, 0
    roomy = lay == 'heap' and columns > 1 and b[3] >= (columns + 0.5) * wide - 1e-6
    shifted = roomy or (lay == 'heap' and columns > 3)
    step = deep + air if lay == 'layers' else deep * (COVER if lay == 'tiles' else math.sqrt(0.75) if shifted else 1)
    lines = 1 + math.floor((b[4] - deep) / step + 1e-6)
    even = not shifted or (roomy and lines > 1)
    across = wide + air if lay == 'layers' else (b[3] - wide) / (columns - (0.5 if shifted and even else 1)) if columns > 1 else 0
    return columns, lines, shifted, even, across, (b[4] - deep) / (lines - 1) if lines > 1 else 0


def heap_on(b, plan, wide, deep, high, lay):
    """I posti di un'asse: (ordine, asse, posto sull'asse). A strati quanti ce ne stanno, se no tre al massimo."""
    w, d, clear, (columns, lines, shifted, even, across, along), spots = b.wide, b.deep, b.clear, plan, []
    a, c = across / wide, along / deep
    into = ((c * c - a * a / 4) / (2 * c) if shifted else c / 2) if lines > 1 else 0
    rise = high * (1 if lay == 'layers' else RISE if lay == 'tiles' else max(0.3, math.sqrt(max(0, 1 - into ** 2 - (a * a / 4 if shifted else 0)))))

    def put(layer, line, column, half):
        x = (wide / 2 - w / 2 if shifted and even else -(columns - 1) / 2 * across) + (column + half) * across
        y = d / 2 - deep / 2 - (line * along + (into * deep if layer == 1 and lay != 'layers' else 0))
        spots.append(((0, line, abs(x)) if not layer else (layer, -line, abs(x)) if lay == 'layers' else (layer, math.hypot(x, y)), b, (x, -y, layer * rise)))
    for line in range(lines):
        odd = 0.5 if shifted and line % 2 else 0
        here = columns - (1 if odd and not even else 0)
        for column in range(here):
            put(0, line, column, odd)
        if lay == 'layers':
            for layer in range(1, math.floor(clear / high + 1e-6)):
                for column in range(here):
                    put(layer, line, column, 0)
            continue
        if line < lines - 1 and rise + high <= clear + 1e-6:
            for column in range(here - 1 if shifted else here):
                put(1, line, column, odd + 0.5 if shifted else 0)
        if 0 < line < lines - 1 and 2 * rise + high <= clear + 1e-6:
            for column in range(1 if shifted else 0, here - (1 if shifted else 0)):
                put(2, line, column, odd)
    return spots


def light(color):
    c = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in drawing.rgb(color).tolist()]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ink_on(color):
    contrast = lambda a, b: (max(light(a), light(b)) + 0.05) / (min(light(a), light(b)) + 0.05)
    return '#ffffff' if contrast(color, '#ffffff') >= contrast(color, DARK) else DARK


def label(text, main, second, symbol, aspect, round_, write, tall=320):
    """`write(testo)`: i contorni di una riga alta 1 come carattere, centrati, con la y verso il basso, e quanto è larga."""
    safe, high = aspect * (0.7 if round_ else 0.9), 1 - BAND
    ink, page = ink_on(main), drawing.Sheet(max(32, round(tall * aspect)), tall, main)
    put = lambda loops, x, y, k, color, up=False: page.fill(
        [[((x + (b if up else a) * k) * tall, (y + (-a if up else b) * k) * tall) for a, b in q] for q in loops], color)
    page.fill([[(0, high * tall), (page.wide, high * tall), (page.wide, tall), (0, tall)]], second)

    def fit(x, y, width, height, up):
        along, across = (height, width) if up else (width, height)
        lines = [text]
        size = min(across / LINE, along / write(text)[1])
        return x, y, size, lines, up
    if aspect > 1.9:
        radius = min(high * 0.4, safe * 0.2)
        left, gap = aspect / 2 - safe / 2, radius * 0.35
        at = (left + radius, high / 2)
        room = fit(left + radius * 2 + gap + (safe - radius * 2 - gap) / 2, high / 2, safe - radius * 2 - gap, high * 0.62, False)
    else:
        up = aspect < 0.4
        radius = min(high * (0.14 if up else 0.29), safe * 0.42)
        at, start = (aspect / 2, 0.05 + radius), 0.05 + radius * 2 + 0.03
        room = fit(aspect / 2, (start + high) / 2, safe, high - start - 0.02, up)
    put([[(math.cos(math.tau * k / 48), math.sin(math.tau * k / 48)) for k in range(48)]], *at, radius, ink)
    put([[(a - 12, b - 12) for a, b in q] for q in drawing.outlines(symbol)], *at, radius * 1.36 / 24, main)
    x, y, size, lines, up = room
    for line in lines:
        put([[(a, b + CAPITALS / 2) for a, b in q] for q in write(line)[0]], x, y, size, ink, up)
    return page
