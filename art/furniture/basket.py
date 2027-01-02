"""Cesti e cestelli (kit-basket): 012, 042. Vasche di plastica con il bordo tondo e le fessure, come il cestino di chi compra, ma grandi."""
import math

from mathutils import Vector

from furniture.produce_crate import around, flat
from furniture.shelf import BACK, skeleton
from kit import board_levels, rounded
from style import fixtures as S

READY = ['012', '042']
SLOT = '#4b5558'                                # le fessure, del colore di quelle del carrello
THICK, LIP, FLOOR = 0.014, (0.014, 0.030), 0.022      # quanto sono spesse le pareti, di quanto sporge e quanto è alto il bordo, quanto è spesso il fondo
LOW, HIGH = 0.085, 0.140                        # quanto è alta una vasca davanti e dietro: davanti è bassa, e la merce si vede


def basket(m, item):
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('baskets', paint=True, rough=0.45)
    m.define_zone('back', '#d5dbdb', rough=0.75)
    m.define_zone('foot', '#4d585c', rough=0.8)
    m.define_zone('slots', SLOT, rough=0.8)
    if item.code == '042':
        return bin(m, item)
    tiers(m, item)
    for name in ('take', 'staff'):
        m.hook(f'{name}_1', (0, -item.depth / 2 - 0.5, 0), boards=list(range(1, item.shelves + 1)))



def bin(m, item):
    """Il cestone di angurie e meloni: otto lati, il fondo alto, così i frutti arrivano alla mano, e un bordo grosso. Ci si gira intorno."""
    w, h, bed, cut = item.width, item.height, 0.560, 0.180
    m.define_zone('liner', '#d8b25f', rough=0.9)                # la paglia sul fondo
    loop = lambda by: rounded(w - 2 * by, w - 2 * by, cut - 0.586 * by, 1)
    m.prism(loop(0.045), 'z', 0, 0.075, 'foot', ch=S.soft)
    m.prism(loop(0.016), 'z', 0.065, bed - 0.016, 'structure', ch=0, skip=('hi',))
    m.prism(loop(0.016), 'z', bed - 0.016, h - 0.060, 'structure', ch=0, skip=('lo', 'hi'), holes=[loop(0.050)])
    flat(m, loop(0.046), bed, 'liner')
    m.prism(loop(0), 'z', h - 0.075, h, 'baskets', ch=S.bevel, holes=[loop(0.064)])
    m.prism(loop(0.004), 'z', 0.110, 0.175, 'baskets', ch=S.soft)
    if not m.lod:
        up, flank, slant = Vector((0, 0, 1)), w / 2 - 0.016, (w - cut) / 2 - 0.0113
        for k in range(4):                                      # le fessure: tre sui lati dritti, una sugli angoli
            a = k * math.pi / 2
            out, side = Vector((math.sin(a), -math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0))
            for x in (-0.19, 0, 0.19):
                slot(m, out * flank + side * x + up * 0.445, side, up, (0.050, 0.300))
            out, side = (out + side).normalized(), (side - out).normalized()
            slot(m, out * slant * math.sqrt(2) + up * 0.445, side, up, (0.050, 0.300))
    m.hook('board_1_1', (0, 0, bed), size=[0.660, 0.660, 0.45])
    m.hook('price_1', (0, -w / 2 - 0.0005, h - 0.0375))
    for name in ('take', 'staff'):
        for k, (x, y) in enumerate(around(item), 1):
            m.hook(f'{name}_{k}', (x, y, 0), boards=[1])


def tiers(m, item):
    """Lo scaffale a cestelli: quattro vasche una sopra l'altra su due montanti, sempre più corte a salire. In cima solo un cappello sottile."""
    h, rear, cap = item.height, 0.5 - BACK, 0.050
    levels = board_levels(item.clear, FLOOR, S.plinth + 0.055, 1.44, h)
    skeleton(m, item.width, h - cap, levels, -0.36, rear, wide=0)
    m.box((0, (rear + 0.010 - 0.345) / 2, (levels[-1] - FLOOR + 0.004) / 2), (item.width, rear + 0.010 + 0.345, levels[-1] - FLOOR + 0.004), 'foot', ch=S.soft, skip=('-z', '+y'))
    m.box((0, rear + BACK / 2 - 0.006, h - cap / 2), (item.width, BACK + 0.012, cap), 'structure')
    free = levels[0] - levels[1] - FLOOR
    for k, q in enumerate(levels, 1):
        front, half = -0.352 - 0.028 * (k - 1), item.width / 2 - 0.030
        bed = tub(m, q, front, rear + 0.014, half, 0.085)
        m.hook(f'board_{k}_1', (0, (bed[0] + rear - 0.006) / 2, q), size=[round(2 * bed[1], 4), round(rear - 0.006 - bed[0], 4), round(free, 4)])
        m.hook(f'price_{k}', (0, front - LIP[0] - 0.003, q + LOW - LIP[1] / 2))


def tub(m, q, front, back, half, r):
    """Una vasca che si stringe verso il fondo: pareti piene, il bordo arrotolato in fuori e le fessure. Dietro entra nel pannello.

    q: la quota del fondo, dove sta la merce. Restituisce dove comincia la merce, e metà della larghezza che le resta."""
    lean, side, seg = 0.030, 0.015, 1 if m.lod else 3                   # di quanto si stringe davanti, e di lato: lì poco, o fra la vasca e il montante si vedrebbe uno spicchio
    up = lambda y: LOW + (HIGH - LOW) * (y - front) / (back - front)

    def ring(by, high=None, low=0):
        """Il contorno visto da sopra, `by` più in dentro: aperto dietro. high: quanto sopra il fondo, o il filo del bordo. low: 1 dove è già stretto."""
        wide = half - by - side * low
        corners = rounded(2 * wide, 2, (r - by, r - by, 0, 0), seg)[:2 * seg + 2]
        line = [(-wide, back)] + [(x, y + 1 + front + by + lean * low) for x, y in corners] + [(wide, back)]
        return [(x, y, q + (up(y) if high is None else high)) for x, y in line]
    middle = Vector((0, (front + back) / 2, q + 0.05))
    out = lambda p: Vector((p.x, p.y - middle.y, 0))
    wide, high = LIP
    lower = lambda line, by: [(x, y, z - by) for x, y, z in line]
    under, rim, edge, inner, bed = ring(0, -FLOOR, 1), ring(0), ring(-wide), ring(THICK), ring(THICK, 0, 1)
    strip(m, under, lower(rim, high), 'baskets', out)
    strip(m, lower(rim, high), lower(edge, high), 'baskets', lambda p: Vector((0, 0, -1)))
    strip(m, lower(edge, high), edge, 'baskets', out)
    strip(m, edge, inner, 'baskets', lambda p: Vector((0, 0, 1)))
    strip(m, bed, inner, 'baskets', lambda p: -out(p))
    m.add(bed, [(0, 0, 1)] * len(bed), [tuple(range(len(bed)))], 'baskets')
    m.add(under, [(0, 0, -1)] * len(under), [tuple(range(len(under)))[::-1]], 'baskets')
    if not m.lod:
        t = (0.036 + FLOOR) / (LOW - high + FLOOR)                      # a che altezza della parete davanti stanno le fessure
        for x in range(-2, 3):                                          # anche nel fondo: una vasca vuota si riconosce dall'alto
            for y in (-0.16, 0.0, 0.16):
                slot(m, Vector((x * 0.155, (front + back) / 2 + 0.01 + y, q - 0.0017)), Vector((1, 0, 0)), Vector((0, 1, 0)), (0.040, 0.100))
        for k in range(-3, 4):
            slot(m, Vector((k * 0.105, front + lean * (1 - t), q + 0.036 - 0.004)), Vector((1, 0, 0)), Vector((0, -lean, LOW - high + FLOOR)), (0.034, 0.046))
        for s in (-1, 1):
            for y in (front + 0.16, front + 0.27, front + 0.38):
                slot(m, Vector((s * (half - side * (1 - (0.036 + FLOOR) / (up(y) - high + FLOOR))), y, q + 0.036)), Vector((0, s, 0)), Vector((s * side, 0, up(y) - high + FLOOR)), (0.034, 0.060))
    return front + lean + THICK + 0.004 + (r - THICK) * 0.30, half - side - THICK - 0.012


def strip(m, a, b, zone, toward):
    """Una striscia fra due contorni aperti con gli stessi punti, morbida lungo il giro. toward: da che parte guarda, punto per punto."""
    a, b = [Vector(p) for p in a], [Vector(p) for p in b]
    n, flat = len(a), []
    for i in range(n - 1):
        face = (b[i + 1] - a[i]).cross(b[i] - a[i + 1]).normalized()
        flat.append(face if face.dot(toward((a[i] + b[i + 1]) / 2)) > 0 else -face)
    turned = (b[1] - a[0]).cross(b[0] - a[1]).dot(flat[0]) < 0
    norms = [(flat[max(i - 1, 0)] + flat[min(i, n - 2)]).normalized() for i in range(n)]
    m.add([tuple(p) for p in a + b], [tuple(p) for p in norms * 2], [(i, n + i, n + i + 1, i + 1) if turned else (i, i + 1, n + i + 1, n + i) for i in range(n - 1)], zone)


def slot(m, at, side, up, size):
    """Una fessura disegnata su una parete: un rettangolo scuro con le due estremità a punta."""
    up = up.normalized()
    way = side.cross(up).normalized()
    at, (x, y) = at + way * 0.0035, (size[0] / 2, size[1] / 2)
    points = [at + side * a + up * b for a, b in ((-x, x - y), (0, -y), (x, x - y), (x, y - x), (0, y), (-x, y - x))]
    m.add([tuple(p) for p in points], [tuple(way)] * 6, [tuple(range(6))], 'slots')
