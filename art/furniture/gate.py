"""Transenne (kit-gate): 115, 174. Un arco di tubo che sta in fila con quello della casella accanto, e in mezzo un pannello del colore dell'azienda."""
import math

from style import fixtures as S

READY = ['115']


def gate(m, item):
    """Il divisorio per le code: lungo una casella, in mezzo. Le frecce sul pannello dicono da che parte va la fila."""
    m.define_zone('structure', paint=True, rough=0.4)
    m.define_zone('band', paint=True, rough=0.45)
    m.define_zone('foot', '#4d585c', rough=0.8)
    m.define_zone('mark', '#f7f7f2', rough=0.5)
    h, r, x1, bend = item.height, 0.024, 0.474, 0.110
    steps = 1 if m.lod else 4
    arc = [(x1 - bend + bend * math.cos(t), h - r - bend + bend * math.sin(t)) for t in (math.pi / 2 * k / steps for k in range(steps + 1))]
    path = [(x1, 0.010)] + arc + [(-x, z) for x, z in arc[::-1]] + [(-x1, 0.010)]
    m.tube([(x, 0, z) for x, z in path], r, 'structure', seg=10, caps=False)
    m.tube([(-x1, 0, 0.230), (x1, 0, 0.230)], 0.016, 'structure', seg=8, caps=False)
    m.box((0, 0, 0.600), (2 * x1 - 0.020, 0.026, 0.480), 'band', ch=S.soft)
    for x in (-x1, x1):
        m.box((x - math.copysign(0.011, x), 0, 0.0125), (0.070, 0.420, 0.025), 'foot', ch=S.soft, skip=('-z',))
    for s in (-1, 1):                                           # tre frecce per faccia, tutte dalla stessa parte del negozio
        for k in range(3):
            x, y, a, b, t = (k - 1) * 0.230 - 0.035, s * 0.0155, 0.085, 0.110, 0.060
            tip = [(x, 0.600 - b), (x + t, 0.600 - b), (x + t + a, 0.600), (x + t, 0.600 + b), (x, 0.600 + b), (x + a, 0.600)]
            for quad in ((0, 1, 2, 5), (5, 2, 3, 4)):
                p = [tip[i] for i in quad]
                m.add([(u, y, z) for u, z in (p if s < 0 else p[::-1])], [(0, s, 0)] * 4, [(0, 1, 2, 3)], 'mark')
