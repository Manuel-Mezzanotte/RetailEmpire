"""Ciò che una persona porta (docs/tecnica/modelli.md, 8.2): la busta della spesa di chi ha pagato (AS-90), la chiave di chi monta, il cestino e
il carrello di chi compra, con la spesa che li riempie in tre altezze (AS-89).

Ciò che pende da una mano si modella dritto, appeso sotto il palmo della posa di partenza, con il quarto numero a 1: il gioco lo sposta con
la mano e non lo gira.
"""
import math

import numpy as np
from mathutils import Euler, Matrix, Vector

from people.body import egg
from people.gear import brick
from people.piece import Piece, around, path
from people.skeleton import FRONT, UP, along, palm
from people.soft import ease
from people.tops import nearest
from style import people as S


def cord(p, line, thick, sides, how):
    """Un cordino: segue una linea spezzata, con gli anelli a metà di ogni piega."""
    line = [Vector(q) for q in line]
    rings = []
    for i, q in enumerate(line):
        a, b = (line[max(i, 1)] - line[max(i, 1) - 1]).normalized(), (line[min(i + 1, len(line) - 1)] - line[min(i, len(line) - 2)]).normalized()
        way = (a + b).normalized()
        across = Vector((1, 0, 0)) - way * way.x
        across.normalize()
        up, open_up = way.cross(across), 1 / max(0.6, way.dot(a))
        rings.append(np.array([q + (across * math.cos(t) + up * math.sin(t) * open_up) * thick for t in (2 * math.pi * k / sides for k in range(sides))]))
    p.loft(rings, 'third', core=lambda m: min(((a.lerp(b, k / 8)) for a, b in zip(line, line[1:]) for k in range(9)), key=lambda c: (c - m).length), smooth=70, **how)


def bag(lod):
    """La busta di carta: soffietti ai lati, i manici che si chiudono nella mano, e su ognuno dei due lati larghi il disco del negozio.
    `first` è la carta, `second` il colore del negozio, `third` la carta in ombra: dentro, e i manici."""
    p, q = Piece('bag', lod), S.bag
    hand = palm(1)
    mid = hand + Vector((q['out'], 0, -q['strap']))                  # il centro della bocca: un po' in fuori, perché la gamba la scosta
    how = dict(weights=lambda _: {'hand_l': 1.0}, spare=lambda _: 1.0)

    def ring(down, k, by=0.0):
        """Il contorno a una quota; k: 0 in fondo, 1 in cima; by: più stretto di quanto."""
        a, b, fold = q['wide'] / 2 * (0.95 + 0.05 * k) - by, q['deep'] / 2 * (0.93 + 0.07 * k) - by, q['fold'] * k
        flat = [(b, -a), (b, a), (0, a - fold), (-b, a), (-b, -a), (0, fold - a)] if not lod else [(b, -a), (b, a), (-b, a), (-b, -a)]
        return [mid + Vector((x, y, -down)) for x, y in flat]
    low, top = ring(q['high'], 0), ring(0, 1)
    n = len(top)
    walls = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    p.shell(low + top, walls + [tuple(range(n))[::-1]], 'first', core=mid - Vector((0, 0, q['high'] / 2)), smooth=20, **how)      # il fondo gira al contrario delle pareti: guarda in basso

    # dentro: il bordo di carta, le pareti e il fondo, in ombra
    out = lambda m: Vector((2 * m.x - mid.x, 2 * m.y - mid.y, m.z))   # un punto più in fuori: le facce guardano verso il mezzo
    if lod:
        p.shell(ring(0.012, 1), [tuple(range(n))], 'third', core=mid - Vector((0, 0, 1)), **how)
    else:
        lip, deep = ring(0, 1, 0.004), ring(0.055, 0.9, 0.004)
        p.shell(top + lip, walls, 'first', core=mid - Vector((0, 0, 1)), **how)
        p.shell(lip + deep, walls, 'third', core=out, smooth=20, **how)
        p.shell(deep, [tuple(range(n))], 'third', core=mid - Vector((0, 0, 1)), **how)

    # il disco sui due lati larghi: le sue coordinate vanno da 0 a 1, per chi ci vuole disegnare il simbolo
    r, high = q['disc']
    for x in (1, -1):
        a, b = (low[0], top[0]) if x > 0 else (low[-2 if not lod else -1], top[-2 if not lod else -1])
        up = Vector((b.x - a.x, 0, b.z - a.z)).normalized()          # la parete è appena inclinata, e il disco con lei
        k, out_way, m = high / q['high'], Vector((up.z, 0, -up.x)) * x, 8 if lod else 18
        centre = Vector((a.x + (b.x - a.x) * k, mid.y, a.z + (b.z - a.z) * k)) + out_way * 0.0025
        turns = [2 * math.pi * i / m for i in range(m)]
        points = [centre + Vector((0, 1, 0)) * math.cos(t) * r + up * math.sin(t) * r for t in turns]
        p.shell(points, [tuple(range(m))], 'second', core=centre - out_way, uv=[(0.5 + x * math.cos(t) / 2, 0.5 + math.sin(t) / 2) for t in turns], **how)

    # i manici: due cordini, uno per lato largo, che si stringono verso il palmo
    grip = hand - mid
    for x in (1, -1):
        side = lambda y, up, close: mid + Vector((x * (q['deep'] / 2 - 0.008), y, 0)).lerp(Vector((grip.x + x * 0.008, y * 0.62, grip.z - 0.012)), close) + Vector((0, 0, up))
        line = [side(0.060, -0.020, 0), side(0.058, 0.004, 0.02), side(0.056, 0, 1), side(-0.056, 0, 1), side(-0.058, 0.004, 0.02), side(-0.060, -0.020, 0)]
        cord(p, line[1:-1] if lod else line, 0.0065, 3 if lod else 4, how)
    return p


def wrench(lod):
    """La chiave di chi monta (AS-89): una chiave fissa impugnata per il manico, con la bocca dalla parte del pollice. Gira con la mano.
    `first` è l'acciaio, `second` la gomma dell'impugnatura."""
    p, q, (way, out) = Piece('wrench', lod), S.wrench, along(-1)
    (wide, thick), (r, mouth, deep) = q['bar'], q['head']
    middle = palm(-1) - out * thick * 0.3                             # il manico sta un po' dentro il palmo, come in un pugno chiuso

    def slab(outline, high, zone):
        """Un contorno (lungo la chiave, di traverso) con uno spessore."""
        n = len(outline)
        points = [middle + FRONT * a + way * b - out * h for h in (-high / 2, high / 2) for a, b in outline]
        faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        p.shell(points, faces, zone, lambda _: {'hand_r': 1.0}, smooth=40)

    low, grip, half = -q['behind'], q['grip'], wide / 2
    soft = 0 if lod else 0.008
    end = [(low + soft, -half), (grip, -half), (grip, half), (low + soft, half)] + ([] if lod else [(low, half - soft), (low, soft - half)])
    slab(end, thick * 1.3, 'second')
    slab([(grip - 0.003, -0.38 * wide), (q['reach'] - 0.5 * r, -0.30 * wide), (q['reach'] - 0.5 * r, 0.30 * wide), (grip - 0.003, 0.38 * wide)], thick * 0.85, 'first')
    # la testa: un tondo con la bocca aperta, un po' storta come nelle chiavi vere
    n, open_, turn = 5 if lod else 9, math.asin(mouth / 2 / r), math.radians(15)
    head = [(r * math.cos(a), r * math.sin(a)) for a in (open_ + (2 * math.pi - 2 * open_) * k / n for k in range(n + 1))] + [(-deep, -mouth / 2), (-deep, mouth / 2)]
    slab([(q['reach'] + x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)) for x, y in head], thick * 1.15, 'first')
    return p


# ---------------------------------------------------------------- cestino e carrello
HUNG = dict(weights=lambda _: {'hand_l': 1.0}, spare=lambda _: 1.0)
PUSHED = dict(weights=lambda _: {'prop': 1.0})               # mentre si spinge `prop` resta fermo: il carrello è modellato già al suo posto


def outline(back, front, cut, by=0.0):
    """Un contorno di otto punti, con gli angoli tagliati. back, front: dove sta quel lato, metà larghezza, quota. by: più stretto di quanto."""
    (y0, w0, z0), (y1, w1, z1) = back, front
    y0, y1, w0, w1, cut = y0 - by, y1 + by, w0 - by, w1 - by, cut - by * 0.6
    side = lambda y: w0 + (w1 - w0) * (y - y0) / (y1 - y0)
    high = lambda y: z0 + (z1 - z0) * (y - y0) / (y1 - y0)
    return [Vector((x, y, high(y))) for x, y in ((w0 - cut, y0), (side(y0 - cut), y0 - cut), (side(y1 + cut), y1 + cut), (w1 - cut, y1), (cut - w1, y1), (-side(y1 + cut), y1 + cut), (-side(y0 - cut), y0 - cut), (cut - w0, y0))]


def tub(p, rim, base, cut, thick, lip, how, shift=Vector()):
    """Una vasca di plastica con le pareti piene: fuori, il bordo spesso, dentro e il fondo. Niente fili: da lontano sfarfallerebbero."""
    move = lambda ring, up=0.0: [q + shift + Vector((0, 0, up)) for q in ring]
    low, top, inner, floor = move(outline(*base, cut * 0.8)), move(outline(*rim, cut)), move(outline(*rim, cut, thick)), move(outline(*base, cut * 0.8, thick), thick)
    n, middle = len(low), sum(low + top, Vector()) / (2 * len(low))
    walls = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    p.shell(low + top, walls + [tuple(range(n))[::-1]], 'first', core=middle, smooth=35, **how)
    out = lambda m: Vector((2 * m.x - middle.x, 2 * m.y - middle.y, m.z))
    p.shell(inner + floor, walls, 'first', core=out, smooth=35, **how)
    p.shell(floor, [tuple(range(n))], 'first', core=middle - Vector((0, 0, 1)), **how)
    wide, high, zone = lip
    edge = move(outline(*rim, cut, -wide))
    if p.lod:
        p.loft([[q - Vector((0, 0, high)) for q in top], edge, inner], zone, core=lambda m: middle + (m - middle) * 0.94 - Vector((0, 0, 0.012)), **how)
    else:
        under = [q - Vector((0, 0, high)) for q in edge]
        p.loft([under, edge, inner], zone, core=lambda m: middle + (m - middle) * 0.94 - Vector((0, 0, 0.012)), smooth=35, **how)
        p.loft([[q - Vector((0, 0, high)) for q in top], under], zone, core=lambda m: m + Vector((0, 0, 1)), **how)      # il bordo è chiuso anche sotto
    return low, top


def decal(p, a, b, c, d, u, v, size, zone, how, off=0.0025, m=0):
    """Qualcosa disegnato su una parete a quattro angoli (a, b in basso; d, c in alto), con il centro a u e v, da 0 a 1: un disco di m lati, con le
    coordinate per il simbolo, o un rettangolo largo e alto `size`."""
    at = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
    side = (b - a).normalized()
    up = ((c + d) - (a + b)).normalized()
    up = (up - side * up.dot(side)).normalized()
    way = side.cross(up)
    # una parete un po' storta è fatta di due triangoli, che stanno più in fuori o più in dentro del suo mezzo: il disegno le sta sopra tutt'e due
    at = at + way * (off + abs((a + c - b - d).dot(way)) / 4)
    if m:
        turns = [2 * math.pi * k / m for k in range(m)]
        p.shell([at + side * math.cos(t) * size + up * math.sin(t) * size for t in turns], [tuple(range(m))], zone, core=at - way, uv=[(0.5 + math.cos(t) / 2, 0.5 + math.sin(t) / 2) for t in turns], **how)
    else:
        x, y = size[0] / 2, size[1] / 2
        points = [(-x, x - y), (0, -y), (x, x - y), (x, y - x), (0, y), (-x, y - x)]
        p.shell([at + side * a + up * b for a, b in points], [tuple(range(6))], zone, core=at - way, **how)


def rod(p, points, r, zone, how, n, ends=('flat', 'flat'), count=None):
    """Un tondino che passa per quei punti."""
    at, dirs = path(points, count or len(points))
    p.loft([around(q, d, (0, 1, 0) if abs(d[1]) < 0.9 else UP, r, r, n, first=math.pi / n) for q, d in zip(at, dirs)], zone, core=nearest(at) if len(at) > 2 else lambda m: nearest(np.array(at))(m), ends=ends, smooth=65, **how)


def scooted(q):
    """Di quanto il cestino va più in fuori al fianco di una persona molto robusta. Il manico in alto resta nella mano."""
    return S.basket['aside'] * float(ease(0.02, S.basket['strap'] - 0.02, palm(1).z - q.z))


def basket(lod):
    """Il cestino: una vasca con le fessure, il disco del negozio sui due lati lunghi, e il manico nella mano sinistra. Il centro sta un po' in
    fuori: lo scosta la gamba, e il manico resta un po' storto. `first` è la plastica, `second` il disco, `third` il manico e le fessure."""
    p, q = Piece('basket', lod), S.basket
    p.aside = scooted
    hand, (w, l), (wb, lb), high = palm(1), q['rim'], q['base'], q['high']
    mid = hand + Vector((q['out'], 0, -q['strap']))           # il centro del bordo
    low, top = tub(p, ((l / 2, w / 2, 0), (-l / 2, w / 2, 0)), ((lb / 2, wb / 2, -high), (-lb / 2, wb / 2, -high)), 0.045, 0.012, (0.011, 0.026, 'first'), HUNG, mid)
    for a, b in ((2, 1), (6, 5)):                             # i due lati lunghi, visti da fuori
        wall = low[a], low[b], top[b], top[a]
        decal(p, *wall, 0.5, 0.46, q['disc'], 'second', HUNG, m=8 if lod else 14)
        for u in () if lod else (0.06, 0.20, 0.80, 0.94):
            decal(p, *wall, u, 0.46, (0.026, 0.082), 'third', HUNG)
    # il manico: un arco da un lato corto all'altro, che passa sotto le dita
    grip = hand + Vector((-0.024, 0, -0.032))
    side = lambda y, up, close: (mid + Vector((0, y, up))).lerp(Vector((grip.x, y, grip.z)), close)
    arch = [side(l / 2 + 0.008, -0.030, 0), side(l / 2 + 0.002, 0.030, 0.22), side(l / 2 - 0.055, 0, 0.90), side(0.070, 0, 1), side(-0.070, 0, 1), side(0.055 - l / 2, 0, 0.90), side(-l / 2 - 0.002, 0.030, 0.22), side(-l / 2 - 0.008, -0.030, 0)]
    rod(p, arch[0:1] + arch[2:6] + arch[7:] if lod else arch, 0.0125, 'third', HUNG, 4 if lod else 6, count=6 if lod else 12)
    return p


def cart(lod):
    """Il carrello: la vasca su un telaio di tubi grossi, quattro ruote, il manico all'altezza del gomito. Dietro, in basso, è aperto: lì passano i
    piedi di chi lo spinge. `first` è la plastica della vasca, `second` il colore del negozio, per manico, bordo e dischi, `third` telaio e ruote."""
    p, q = Piece('cart', lod), S.cart
    (y, z, half, r), rim, base = q['handle'], q['rim'], q['base']
    n = 3 if lod else 5
    low, top = tub(p, rim, base, 0.050, 0.013, (0.012, 0.030, 'second'), PUSHED)
    for a, b in ((2, 1), (6, 5)):
        wall = low[a], low[b], top[b], top[a]
        decal(p, *wall, 0.5, 0.45, q['disc'], 'second', PUSHED, m=8 if lod else 14)
        for u in () if lod else (0.08, 0.21, 0.79, 0.92):
            decal(p, *wall, u, 0.45, (0.034, 0.140), 'third', PUSHED)
    if not lod:
        wall = low[4], low[3], top[3], top[4]
        for u in (0.12, 0.37, 0.63, 0.88):
            decal(p, *wall, u, 0.45, (0.034, 0.120), 'third', PUSHED)
    # il manico, con i due bracci che arrivano al bordo
    rod(p, [(-half, y, z), (half, y, z)], r, 'second', PUSHED, 5 if lod else 8)
    for x in (-1, 1):
        rod(p, [(x * (half - 0.010), y - 0.004, z - 0.002), (x * (half - 0.004), rim[0][0] - 0.030, rim[0][2] - 0.012)], 0.0145, 'third', PUSHED, n)
        # il telaio: dal fondo della vasca alle ruote, e una stanga per parte
        (xb, yb), (xf, yf), wheel, thick = q['wheels']
        rod(p, [(x * (base[0][1] - 0.030), base[0][0] - 0.050, base[0][2] + 0.006), (x * (xb - 0.030), yb, 0.110)], 0.0145, 'third', PUSHED, n)
        rod(p, [(x * (base[1][1] - 0.030), base[1][0] + 0.050, base[1][2] + 0.006), (x * (xf - 0.030), yf + 0.010, 0.110)], 0.0145, 'third', PUSHED, n)
        rod(p, [(x * (xb - 0.030), yb + 0.020, 0.118), (x * (xf - 0.030), yf - 0.010, 0.118)], 0.0145, 'third', PUSHED, n)
        for cx, cy in ((xb, yb), (xf, yf)):
            at = Vector((x * cx, cy, wheel))
            m = 5 if lod else 9
            p.loft([around(at + Vector((side * thick / 2, 0, 0)), (1, 0, 0), UP, wheel, wheel, m, first=math.pi / m) for side in (-1, 1)], 'third', core=at, ends=('flat', 'flat'), smooth=40, **PUSHED)
            if not lod:
                p.loft([around(at + Vector((x * t, 0, 0)), (1, 0, 0), UP, 0.024, 0.024, 5) for t in (thick / 2 - 0.002, thick / 2 + 0.005)], 'first', core=at, ends=(None, 'flat'), smooth=40, **PUSHED)
    rod(p, [(0.030 - q['wheels'][1][0], q['wheels'][1][1] - 0.006, 0.118), (q['wheels'][1][0] - 0.030, q['wheels'][1][1] - 0.006, 0.118)], 0.0145, 'third', PUSHED, n)
    return p


# ---------------------------------------------------------------- la spesa
# Sei colori soli per tutto il mucchio: rosso, giallo, verde, blu, bianco e marrone (wardrobe.json, parte `load`). Ogni cosa nasce con la base
# nell'origine; `put` la porta al suo posto. I nomi delle sei zone, in ordine:
RED, YELLOW, GREEN, BLUE, WHITE, BROWN = 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'


def turned(p, put, rows, zones, how, n):
    """Una cosa tonda: rows sono quota e raggio, zones un colore per ogni tratto."""
    p.loft([[put((r * math.cos(t), r * math.sin(t), z)) for t in (2 * math.pi * k / n for k in range(n))] for z, r in rows], zones, core=put((0, 0, rows[-1][0] * 0.45)), ends=('flat', 'flat'), smooth=50, **how)


def boxed(p, put, wide, deep, bands, how):
    """Una scatola a fasce: bands sono quota di sopra e colore."""
    rows = [0.0] + [z for z, _ in bands]
    p.loft([[put((x * wide / 2, y * deep / 2, z)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in rows], [c for _, c in bands], core=put((0, 0, rows[-1] / 2)), ends=('flat', 'flat'), smooth=30, **how)


def round_(p, put, size, zone, how, seg, rows):
    points, faces = egg((0, 0, size[2]), size, seg, rows)
    p.shell([put(q) for q in points], faces, zone, core=put((0, 0, size[2])), smooth=100, **how)


def milk(p, put, how):
    """Un cartone di latte, con il tetto a punta e il tappo."""
    a, high = 0.036, 0.172
    boxed(p, put, 2 * a, 2 * a, [(high, BLUE)] if p.lod else [(0.050, WHITE), (0.120, BLUE), (high, WHITE)], how)
    roof = [(-a, -a, high), (a, -a, high), (a, a, high), (-a, a, high), (-a, 0, high + 0.045), (a, 0, high + 0.045)]
    p.shell([put(q) for q in roof], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], WHITE, core=put((0, 0, high)), smooth=20, **how)
    if not p.lod:
        b = a - 0.003                                       # più stretta del tetto: se no i fianchi stanno sullo stesso piano
        fin = [(-b, -0.004, high + 0.038), (b, -0.004, high + 0.038), (b, 0.004, high + 0.038), (-b, 0.004, high + 0.038)]
        p.loft([[put(q) for q in fin], [put((x, y, z + 0.022)) for x, y, z in fin]], BLUE, core=put((0, 0, high + 0.05)), ends=(None, 'flat'), smooth=20, **how)


def pasta(p, put, how):
    """Un pacco di pasta lungo e piatto: blu, con la finestra gialla."""
    boxed(p, put, 0.105, 0.050, [(0.240, BLUE)] if p.lod else [(0.060, BLUE), (0.165, YELLOW), (0.240, BLUE)], how)


def cereal(p, put, how):
    """Una scatola di cereali, con un tondo sul davanti e sul dietro."""
    wide, deep, high = 0.170, 0.058, 0.240
    boxed(p, put, wide, deep, [(high, RED)] if p.lod else [(0.042, YELLOW), (high, RED)], how)
    for side in () if p.lod else (-1, 1):
        turns = [2 * math.pi * k / 8 + math.pi / 8 for k in range(8)]
        p.shell([put((0.058 * math.cos(t), side * (deep / 2 + 0.002), 0.140 + 0.058 * math.sin(t))) for t in turns], [tuple(range(8))], WHITE, core=put((0, 0, 0.140)), **how)


def water(p, put, how):
    """Una bottiglia d'acqua, con l'etichetta e il tappo bianchi."""
    rows = [(0, 0.041), (0.170, 0.041), (0.225, 0.016), (0.255, 0.016)] if p.lod else [(0, 0.037), (0.010, 0.041), (0.070, 0.041), (0.140, 0.041), (0.175, 0.040), (0.220, 0.017), (0.232, 0.017), (0.256, 0.018)]
    turned(p, put, rows, [BLUE, BLUE, WHITE] if p.lod else [BLUE, BLUE, WHITE, BLUE, BLUE, BLUE, WHITE], how, 5 if p.lod else 8)


def can(p, put, how):
    """Un barattolo di pomodoro: la fascia rossa fra i due bordi chiari."""
    turned(p, put, [(0, 0.037), (0.105, 0.037)] if p.lod else [(0, 0.038), (0.012, 0.038), (0.094, 0.038), (0.106, 0.038)], RED if p.lod else [WHITE, RED, WHITE], how, 6 if p.lod else 8)


def jar(p, put, how):
    """Un vasetto, con il coperchio."""
    turned(p, put, [(0, 0.036), (0.085, 0.036), (0.108, 0.033)] if p.lod else [(0, 0.033), (0.010, 0.037), (0.078, 0.037), (0.088, 0.031), (0.090, 0.035), (0.110, 0.035)], [BROWN, YELLOW] if p.lod else [BROWN, BROWN, BROWN, YELLOW, YELLOW], how, 6 if p.lod else 8)


def lettuce(p, put, how):
    """Un cespo di insalata: tre foglie grosse attorno al cuore."""
    round_(p, put, (0.078, 0.074, 0.068), GREEN, how, 6 if p.lod else 8, 3 if p.lod else 4)
    for k in () if p.lod else range(3):
        t = 2 * math.pi * k / 3 + 0.4
        points, faces = egg((0.046 * math.cos(t), 0.046 * math.sin(t), 0.060), (0.050, 0.050, 0.055), 5, 3)
        p.shell([put(q) for q in points], faces, GREEN, core=put((0.046 * math.cos(t), 0.046 * math.sin(t), 0.060)), smooth=100, **how)


def apple(p, put, how, zone=RED):
    round_(p, put, (0.037, 0.037, 0.034), zone, how, 5 if p.lod else 6, 3 if p.lod else 4)


def orange(p, put, how):
    apple(p, put, how, BROWN)


def loaf(p, put, how):
    """Una pagnotta lunga, con i tagli."""
    round_(p, put, (0.062, 0.120, 0.046), BROWN, how, 6 if p.lod else 8, 3 if p.lod else 5)


def crisps(p, put, how):
    """Un sacchetto di patatine: gonfio in mezzo, piatto in cima e in fondo."""
    rows = [(0, 0.080, 0.006), (0.110, 0.078, 0.034), (0.225, 0.082, 0.006)] if p.lod else [(0, 0.082, 0.005), (0.022, 0.080, 0.010), (0.070, 0.077, 0.032), (0.150, 0.077, 0.032), (0.200, 0.081, 0.010), (0.226, 0.084, 0.005)]
    ring = lambda z, a, b: [put((x * a, y * b, z)) for x, y in ((-1, 0), (-0.6, -1), (0.6, -1), (1, 0), (0.6, 1), (-0.6, 1))]
    p.loft([ring(*q) for q in rows], YELLOW if p.lod else [RED, YELLOW, GREEN, YELLOW, RED], core=put((0, 0, 0.11)), ends=('flat', 'flat'), smooth=60, **how)


def bananas(p, put, how):
    """Un casco di tre banane, posato sulla pancia."""
    for k in (-1, 0) if p.lod else (-1, 0, 1):
        x = 0.030 * (k + 0.5 if p.lod else k)
        line = [(x * 0.4, -0.090, 0.066), (x, -0.055, 0.032), (x * 1.3, 0.005, 0.018), (x * 1.2, 0.060, 0.034), (x * 0.8, 0.088, 0.060)]
        at, dirs = path([put(q) for q in line], 3 if p.lod else 5)
        side = (put((1, 0, 0)) - put((0, 0, 0))).normalized()
        p.loft([around(q, d, side, r, r, 4 if p.lod else 5) for q, d, r in zip(at, dirs, (0.010, 0.021, 0.010) if p.lod else (0.007, 0.017, 0.020, 0.017, 0.007))], YELLOW, core=nearest(at), ends=('flat', 'flat'), smooth=60, **how)


def rolls(p, put, how):
    """Una confezione di rotoli di carta: bianca, con la fascia azzurra, e in cima si vedono i rotoli."""
    wide, deep, high = 0.190, 0.100, 0.200
    boxed(p, put, wide, deep, [(high, WHITE)] if p.lod else [(0.055, WHITE), (0.125, BLUE), (high, WHITE)], how)
    for x in () if p.lod else (-1, 1):
        p.loft([[put((x * 0.047 + r * math.cos(t), r * math.sin(t), high + z)) for t in (2 * math.pi * k / 8 for k in range(8))] for z, r in ((0, 0.041), (0.010, 0.036))], WHITE, core=put((x * 0.047, 0, high - 0.1)), ends=(None, 'flat'), smooth=40, **how)


# Dove sta ogni cosa: di traverso, per il lungo, quanto sopra il fondo, e i tre giri (in avanti, di lato, attorno) in gradi. In ogni elenco c'è
# anche tutto quello prima: la spesa cresce, non cambia. Niente entra in niente: ogni cosa sta nel punto più basso dove non tocca le altre.
SMALL = [[(milk, 0.036, -0.100, 0.000, 0, 0, 6), (can, -0.043, -0.076, 0.028), (apple, 0.036, -0.022, 0.000)],
         [(crisps, 0.001, 0.117, 0.040, -6, 0, 3), (jar, -0.038, 0.036, 0.000), (orange, 0.034, 0.052, 0.000)],
         [(lettuce, 0.016, 0.022, 0.109, 0, 0, 20), (orange, -0.041, -0.071, 0.136), (apple, -0.030, -0.151, 0.097)]]
LARGE = [[(milk, 0.100, -0.200, 0.012, 0, 0, 4), (loaf, -0.085, 0.140, 0.000, 0, 0, 6), (lettuce, 0.076, 0.071, 0.000), (can, 0.110, 0.180, 0.000), (apple, 0.020, 0.190, 0.000)],
         [(rolls, -0.037, -0.188, 0.012, 0, 0, -2), (cereal, -0.062, -0.096, 0.007, 0, 0, 2), (water, 0.066, -0.096, 0.007), (jar, 0.136, -0.061, 0.037), (crisps, -0.075, 0.013, 0.002, -12, 0, 176), (bananas, 0.017, 0.181, 0.091, 0, 0, 30)],
         [(lettuce, -0.043, -0.198, 0.220, 0, 0, 40), (pasta, 0.058, -0.029, 0.147), (loaf, -0.086, 0.124, 0.090, 0, 0, 40), (water, 0.107, 0.229, 0.159, 90, 0, 8), (orange, 0.024, 0.056, 0.127), (orange, 0.086, 0.184, 0.190)]]


def pile(name, lists, level, where, how, aside=None):
    """La spesa di un cestino o di un carrello. level: 0 poche cose, 1 metà, 2 pieno."""
    def make(lod):
        p = Piece(f'{name}_{("few", "half", "full")[level]}', lod)
        p.aside = aside
        for thing, x, y, z, *turns in (one for some in lists[:level + 1] for one in some):
            if lod and level and thing in (apple, orange):  # da lontano, in mezzo al resto, sono un punto
                continue
            m = Matrix.Translation(where() + Vector((x, y, z))) @ Euler([math.radians(a) for a in (turns + [0, 0, 0])[:3]], 'XYZ').to_matrix().to_4x4()
            thing(p, lambda q, m=m: m @ Vector(q), how)
        return p
    make.__name__ = f'{name}_{("few", "half", "full")[level]}'
    return make


IN_BASKET = lambda: palm(1) + Vector((S.basket['out'], 0, -S.basket['strap'] - S.basket['high'] + 0.014))
IN_CART = lambda: Vector((0, (S.cart['base'][0][0] + S.cart['base'][1][0]) / 2, S.cart['base'][0][2] + 0.030))
LOADS = [pile(name, lists, level, *more) for name, lists, *more in (('basket', SMALL, IN_BASKET, HUNG, scooted), ('cart', LARGE, IN_CART, PUSHED)) for level in range(3)]

CARRIED = (bag, wrench, basket, cart, *LOADS)
