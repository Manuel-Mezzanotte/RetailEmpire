"""Pannelli a ganci (kit-hook-panel): 011. Un pannello forato con le file di ganci, e la merce che pende."""
import math

from kit import shelf_cell, split_shelves
from style import fixtures as S

READY = ['011']
STEEL, HOLE = '#a7b1b4', '#aab4b6'
FACE, TIPS, GOODS = 0.335, 0.160, 0.050        # quanto è spesso il dietro, quanto stanno in dentro le punte, e quanto più in là comincia la merce: le punte le restano davanti
TOP, UNDER = (1.66, 0.90), 0.35                 # le due file alte, e quanto più in basso è l'altra dello stesso ripiano: per la merce piccola
ROD, EACH = 0.0135, 0.1175                      # mezzo ferro di un gancio, e ogni quanto ce n'è uno: un pezzo stretto pende sempre da qualcosa
WITHIN = 0.0024                                 # montanti e zoccolo, un filo più stretti della fascia: due facce mai sullo stesso piano


def hook_panel(m, item):
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('panel', paint=True, rough=0.7)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('steel', STEEL, rough=0.4)
    m.define_zone('holes', HOLE, rough=0.9)
    w, h, face, tip = item.width, item.height, item.depth / 2 - FACE, TIPS - item.depth / 2
    body(m, w, h, face, tip)
    columns, shelves = split_shelves(item.shelves, item.width, len(TOP))
    each = (w - 0.032) / columns
    for k, (col, rows) in enumerate(shelves, 1):
        x, row = -w / 2 + 0.016 + each * (col + 0.5), TOP[rows[0]]
        for b, z in enumerate((row, row - UNDER), 1):
            hooks(m, x, each, z, face, tip, columns, col == 0)
            # sotto la prima fila è libero fin dove comincia il ripiano di sotto: i pezzi alti passano davanti alla seconda
            m.hook(f'board_{k}_{b}', (x, (face - 0.024 + tip + GOODS) / 2, z), size=[round(each - 0.02, 4), round(face - 0.024 - tip - GOODS, 4), 0.70 if b == 1 else round(UNDER - 2 * ROD - 0.005, 4)], hang=True)
        m.hook(f'price_{k}', (x, tip - 0.006, row + 0.020))
    for name in ('take', 'staff'):
        for c in range(1, w + 1):
            m.hook(f'{name}_{c}', (-w / 2 + c - 0.5, -item.depth / 2 - 0.5, 0), boards=[k for k in range(1, item.shelves + 1) if c in shelf_cell(k, item.shelves, w)])


def body(m, w, h, face, tip):
    """Il pannello fra due montanti, la fascia in cima allineata con quella degli scaffali, e un piede pieno che scende verso il davanti."""
    top, rear, posts = h - S.crown, 0.5, w - WITHIN
    for s in (-1, 1):
        m.box((s * (posts - S.post) / 2, (face - 0.014 + rear - 0.003) / 2, (top + 0.02) / 2), (S.post, rear - face + 0.011, top + 0.02), 'structure', skip=('-z', '+z'))
    rows = [z for row in TOP for z in (row - UNDER - 0.10, row - UNDER + 0.02, row - 0.10, row + 0.02)]
    m.box((0, (face + rear - 0.010) / 2, (0.05 + top + 0.03) / 2), (w - 2 * S.post + 0.01, rear - 0.010 - face, top - 0.02), 'panel', ch=0, cuts=((-w / 2 + 0.14, w / 2 - 0.14), (), rows), skip=('-x', '+x', '+z'))
    m.prism([(tip + 0.050, 0), (rear - 0.02, 0), (rear - 0.02, 0.140), (face - 0.03, 0.140), (tip + 0.090, 0.085), (tip + 0.050, 0.055)], 'x', 0.0025 - w / 2, w / 2 - 0.0025, 'structure', ch=0.003)
    m.box((0, (face - 0.010 + rear) / 2, h - S.crown / 2), (w, rear - face + 0.010, S.crown), 'edges')
    if m.lod:
        return
    at = [(x, z) for z in [0.245 + 0.0875 * k for k in range(16)] for x in [EACH * (k + 0.5) for k in range(-4 * w, 4 * w)] if all(abs(z - q) > 0.045 for row in TOP for q in (row + 0.01, row - UNDER + 0.01))]
    for x, z in at:                                                     # i fori: dove non c'è un gancio se ne può mettere uno
        ring = [(x + 0.0135 * math.cos(math.tau * (k + 0.5) / 6), face - 0.0018, z + 0.0135 * math.sin(math.tau * (k + 0.5) / 6)) for k in range(6)]
        m.add(ring, [(0, -1, 0)] * 6, [tuple(range(6))], 'holes')


def hooks(m, x, wide, z, face, tip, columns, first):
    """Una fila di ganci che escono da una barra. z: il filo di sotto, da dove pende la merce. Le punte salgono, con un tappo di colore."""
    bar = lambda x, wide: m.box((x, face - 0.007, z + 0.016), (wide - 0.03, 0.026, 0.044), 'edges', ch=S.soft, skip=('+y',))
    n = round(wide / EACH)
    if m.lod:                                                           # da lontano una barra sola per tutta la fila, e ferri dritti che salgono quanto la punta
        if first:
            bar(0, columns * wide)
        for k in range(n):
            at = x + (k - (n - 1) / 2) * EACH
            rod(m, [(at, face - 0.010, z + ROD), (at, tip, z + ROD + 0.030)], ROD + 0.002, 'steel')
        return
    bar(x, wide)
    for k in range(n):
        at = x + (k - (n - 1) / 2) * EACH
        rod(m, [(at, face - 0.010, z + ROD), (at, tip + 0.040, z + ROD), (at, tip + 0.014, z + ROD + 0.030)], ROD, 'steel')
        rod(m, [(at, tip + 0.022, z + ROD + 0.022), (at, tip + 0.004, z + ROD + 0.044)], ROD + 0.006, 'edges', True)


def rod(m, points, r, zone, closed=False):
    """Un ferro fra due punti o più, tutti alla stessa x: a sei lati, e da lontano a tre, con il piatto sotto."""
    n = 3 if m.lod else 6
    verts, norms, faces = [], [], []
    for i, (x, y, z) in enumerate(points):
        a, b = points[max(i - 1, 0)], points[min(i + 1, len(points) - 1)]
        long = math.hypot(b[1] - a[1], b[2] - a[2])
        up = ((b[2] - a[2]) / long, -(b[1] - a[1]) / long)              # di traverso al ferro, verso l'alto
        for k in range(n):
            t = math.tau * (k + (0.5 if n == 6 else 0)) / n
            s, c = math.sin(t), math.cos(t) if n == 6 or k == 0 else -1
            norms.append((s, c * up[0], c * up[1]))
            verts.append((x + s * r, y + c * r * up[0], z + c * r * up[1]))
    for i in range(len(points) - 1):
        faces += [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for k in range(n)]
    if closed:
        last, d = (len(points) - 1) * n, (0, points[-1][1] - points[-2][1], points[-1][2] - points[-2][2])
        long = math.hypot(*d)
        base = len(verts)
        verts += verts[last:last + n]
        norms += [tuple(v / long for v in d)] * n
        faces.append(tuple(range(base + n - 1, base - 1, -1)))
    m.add(verts, norms, faces, zone)
