"""Tavoli e banchi (kit-table): 117, e più avanti 067, 076-079, 082, 086, 094, 103, 136-138, 157."""
import math

from furniture.emblem import emblem
from style import fixtures as S

READY = ['117']


def table(m, item):
    """Il ripiano per imbustare: un piano basso contro il muro, due buste di carta già aperte in cui mettere la spesa, e sotto un vano."""
    m.define_zone('structure', paint=True, rough=0.5)
    m.define_zone('top', paint=True, rough=0.45)
    m.define_zone('inner', '#e8eeee', rough=0.7, glow=0.10)
    m.define_zone('foot', '#4d585c', rough=0.8)
    m.define_zone('paper', '#c99b62', rough=0.9)
    m.define_zone('fold', '#a97c48', rough=0.95)
    m.define_zone('steel', '#c3cccc', rough=0.35, metal=0.2)
    w, half, q = item.width, item.depth / 2, 0.600
    front, side, back = -half + 0.060, 0.045, half - 0.030
    m.box((0, (front + 0.050 + half) / 2, 0.050), (w, half - front - 0.050, 0.100), 'foot', ch=S.soft, skip=('-z', '+z'))
    for s in (-1, 1):
        m.box((s * (w / 2 - side / 2 - 0.0015), (front + half) / 2, (0.098 + q - 0.030) / 2), (side, half - front - 0.003, q - 0.128), 'structure', ch=S.soft, skip=('+z',))
    m.box((0, front + 0.030, 0.190), (w - 2 * side, 0.040, 0.180), 'structure', ch=S.soft, skip=('-x', '+x'))
    m.box((0, (front + 0.048 + half - 0.010) / 2, 0.262), (w - 2 * side, half - front - 0.058, 0.024), 'inner', ch=0, skip=('-x', '+x', '+y'), cuts=((-0.6, 0, 0.6), (-0.3, 0.1), ()))
    m.box((0, 0.120, (0.070 + q) / 2), (w - 2 * side, 0.030, q - 0.100), 'inner', ch=0, skip=('-x', '+x', '+y', '-z', '+z'), cuts=((-0.9, -0.6, 0, 0.6, 0.9), (), (0.30, 0.45)))
    m.box((0, half - 0.016, (0.070 + q) / 2), (w - 2 * side, 0.020, q - 0.100), 'structure', ch=0, skip=('-x', '+x', '-y', '-z', '+z'))
    m.box((0, (front - 0.020 + half) / 2, q - 0.022), (w, half - front + 0.020, 0.044), 'top', ch=S.bevel, cuts=((-0.5, 0, 0.5), (0,), ()))
    m.box((0, back - 0.002, q + 0.060), (w - 0.005, 0.060, 0.125), 'top', ch=S.bevel, skip=('-z',))
    for c in (-0.5, 0.5):
        emblem(m, 'basket', (c, front + 0.010, 0.190), 0.125, 'fold')
        m.tube([(c - 0.42, back - 0.020, q + 0.075), (c - 0.42, back - 0.090, q + 0.075), (c + 0.42, back - 0.090, q + 0.075), (c + 0.42, back - 0.020, q + 0.075)], 0.008, 'steel', seg=6, caps=False, detail=True)
        bag(m, (c + 0.17, 0.170, q), 12)
        bag(m, (c - 0.19, 0.200, q), -8)
    for c in (1, 2):
        m.hook(f'take_{c}', (c - 1.5, -half - 0.5, 0), boards=[])


def bag(m, at, spin):
    """Una busta di carta aperta, in piedi: quattro pareti sottili, il fondo e il bordo piegato."""
    x, y, z = at
    w, d, h, t = 0.270, 0.170, 0.300, 0.007
    since = len(m.v)
    rect = lambda a, b: [(x - a / 2, y - b / 2), (x + a / 2, y - b / 2), (x + a / 2, y + b / 2), (x - a / 2, y + b / 2)]
    m.prism(rect(w, d), 'z', z - 0.001, z + h, 'paper', ch=0, skip=('lo',), holes=[rect(w - 2 * t, d - 2 * t)])
    m.add([(a, b, z + 0.006) for a, b in rect(w - t, d - t)], [(0, 0, 1)] * 4, [(0, 1, 2, 3)], 'paper' if m.lod else 'fold')
    m.prism(rect(w + 0.006, d + 0.006), 'z', z + h - 0.040, z + h - 0.004, 'fold', ch=0, holes=[rect(w - 0.004, d - 0.004)])
    m.tilt(since, at, spin=spin)
