"""Supporti con un palo in mezzo (kit-spinner): 044. Le altre girelle arrivano con la fase 3."""
import math

from mathutils import Vector

from furniture.produce_crate import flat
from kit import rounded
from style import fixtures as S

READY = ['044']


def spinner(m, item):
    """La palma delle banane: un tronco ad anelli, tre ripiani tondi davanti che si stringono a salire, e in cima le foglie. Si riconosce da lontano."""
    m.define_zone('structure', '#c08a4e', paint=True, rough=0.7)
    m.define_zone('shelves', '#f4f5f2', paint=True, rough=0.5)
    m.define_zone('leaves', '#4f9a3a', rough=0.6)
    m.define_zone('foot', '#7d8a8e', rough=0.8)
    w, half, stem = item.width, item.depth / 2, 0.310            # stem: dove sta il tronco
    if m.lod:                                                   # vuoto sotto la pedana: pieno, avrebbe gli angoli al buio, e con loro tutto il bordo
        square = lambda x, y0, y1: [(-x, y0), (x, y0), (x, y1), (-x, y1)]
        m.prism(square(w / 2, -half, half), 'z', 0, 0.090, 'foot', ch=0, skip=('lo',), holes=[square(w / 2 - 0.060, 0.080 - half, half - 0.060)])
    else:
        m.box((0, 0, 0.045), (w, item.depth, 0.090), 'foot', ch=S.soft)
    m.box((0, 0.010, 0.115), (w - 0.10, item.depth - 0.12, 0.060), 'structure', ch=S.bevel, skip=('-z',))

    rings, low, high = 1 if m.lod else 8, 0.130, 1.500
    tall = (high - low) / rings
    for k in range(rings):                                      # ogni anello è più largo in cima, come le foglie tagliate di una palma vera
        r = 0.120 - 0.040 * k / rings
        m.lathe((0, stem, low + tall * k), [(r * 0.92, 0), (r * 0.75, tall)] if m.lod else [(r * 0.84, 0), (r, tall - 0.014), (r * 0.94, tall)], 'structure', seg=6 if m.lod else 12, caps=(False, True))

    rear, thick = 0.400, S.thin
    for k, (q, front, wide) in enumerate([(1.065, -0.325, 0.800), (0.710, -0.375, 0.880), (0.355, -0.430, 0.960)], 1):
        y = (front + rear) / 2
        loop = lambda by, r=0.300: [(a, b + y) for a, b in rounded(wide - 2 * by, rear - front - 2 * by, (r - by, r - by, 0.060, 0.060), 2 if m.lod else 6)]
        if m.lod:
            m.prism(loop(0), 'z', q - 0.024, q, 'structure', ch=0, skip=('hi',))
            flat(m, loop(0), q, 'shelves')
        else:
            m.prism(loop(0.010), 'z', q - thick, q, 'shelves', ch=0)
            m.prism(loop(0), 'z', q - 0.024, q + 0.022, 'structure', ch=0.006, holes=[loop(0.022)])
        long = 0.500
        m.hook(f'board_1_{k}', (0, front + 0.045 + long / 2, q), size=[round(wide - 0.190, 4), long, 0.330])
    m.hook('price_1', (0, -0.3755, 0.710 - 0.001))
    crown(m, Vector((0, stem, high - 0.010)), half)
    for name in ('take', 'staff'):
        m.hook(f'{name}_1', (0, -half - 0.5, 0), boards=[1])


def crown(m, top, half):
    """Le foglie: salgono un poco e ricadono, ognuna piegata in mezzo. Dietro sono più corte, per non uscire dalla casella."""
    many, steps = 6 if m.lod else 9, 2 if m.lod else 4
    for k in range(many):
        a = 2 * math.pi * (k + 0.5) / many
        way, side = Vector((math.sin(a), -math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0))
        reach = min(0.490 / abs(way.x) if abs(way.x) > 0.01 else 9, ((half - 0.01 - top.y) if way.y > 0 else 0.52) / abs(way.y) if abs(way.y) > 0.01 else 9, 0.56)
        line = []
        for i in range(steps + 1):
            t = i / steps
            middle = top + way * (reach * t) + Vector((0, 0, 0.360 * t - 0.440 * t * t + 0.060 * (k % 2) * t * (1 - t) + 0.002 * k))
            line.append((middle, 0.098 * math.sin(math.pi * min(1, 0.16 + t * 0.84)) ** 0.7 if i < steps else 0.0))
        for (p, r), (q, s) in zip(line, line[1:]):
            drop, under = Vector((0, 0, -0.35)), Vector((0, 0, -1))
            for hand in (-1, 1):
                a0, a1 = p + (side * hand + drop) * r, q + (side * hand + drop) * s
                face(m, [p, q, a1, a0] if s else [p, q, a0], -under)
            l0, r0, l1, r1 = (p + (side * -1 + drop) * r, p + (side + drop) * r, q + (side * -1 + drop) * s, q + (side + drop) * s)
            face(m, [l0, r0, r1, l1] if s else [l0, r0, q], under)


def face(m, points, toward):
    """Una faccia della foglia, girata da quella parte."""
    points = [Vector(p) for p in points]
    for i in range(1, len(points) - 1):
        tri = [points[0], points[i], points[i + 1]]
        n = (tri[1] - tri[0]).cross(tri[2] - tri[0]).normalized()
        if n.dot(toward) < 0:
            tri, n = tri[::-1], -n
        m.add([tuple(p) for p in tri], [tuple(n)] * 3, [(0, 1, 2)], 'leaves')
