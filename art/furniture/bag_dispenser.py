"""Distributore di sacchetti (kit-bag-dispenser): 189. Ci si gira intorno: un rotolo per lato."""
import math

from furniture.emblem import emblem
from furniture.produce_crate import around
from style import fixtures as S

READY = ['189']


def bag_dispenser(m, item):
    m.define_zone('shell', paint=True, rough=0.5)
    m.define_zone('foot', '#4d585c', rough=0.8)
    m.define_zone('steel', '#c3cccc', rough=0.35, metal=0.2)
    m.define_zone('roll', '#f4f7ee', rough=0.6)
    m.define_zone('film', '#dcebd0', rough=0.5)
    m.define_zone('core', '#5e452c', rough=0.9)
    m.define_zone('mark', '#3f9b4f', rough=0.5)
    h = item.height
    m.lathe((0, 0, 0), [(0.255, 0), (0.255, 0.022), (0.235, 0.036), (0.060, 0.050)], 'foot', seg=16 if m.lod else 28, caps=(False, True))
    m.tube([(0, 0, 0.040), (0, 0, h - 0.300)], 0.034, 'steel', seg=14, caps=False)
    m.box((0, 0, h - 0.170), (0.300, 0.300, 0.250), 'shell', ch=S.bevel)
    m.box((0, 0, h - 0.022), (0.360, 0.360, 0.044), 'shell', ch=S.bevel)
    for k in range(4):
        since = len(m.v)
        emblem(m, 'leaf', (0, -0.150, h - 0.130), 0.130, 'mark')
        # il rotolo sotto il segno, su un perno, con il primo sacchetto che pende
        y, z, r, long = -0.262, h - 0.330, 0.062, 0.230
        for s in (-1, 1):
            m.prism([(y - 0.020, z - 0.020), (y + 0.022, z - 0.020), (-0.140, h - 0.270), (-0.140, h - 0.205), (y - 0.020, z + 0.020)], 'x', s * (long / 2 + 0.014) - 0.005, s * (long / 2 + 0.014) + 0.005, 'steel', ch=0, detail=True)
        sides = 7 if m.lod else 16
        ring = [(y + r * math.cos(math.tau * (i + 0.5) / sides), z + r * math.sin(math.tau * (i + 0.5) / sides)) for i in range(sides)]
        m.prism(ring, 'x', -long / 2, long / 2, 'roll', ch=0)
        for s in (-1, 1):
            tip = [(y + 0.022 * math.cos(math.tau * i / 8), z + 0.022 * math.sin(math.tau * i / 8)) for i in range(8)]
            m.add([(s * (long / 2 + 0.002), b, c) for b, c in (tip if s > 0 else tip[::-1])], [(s, 0, 0)] * 8, [tuple(range(8))], 'core') if not m.lod else None
        hang = [(y - r - 0.004, z + 0.005), (y - r - 0.022, z - 0.290), (y - r - 0.016, z - 0.290), (y - r + 0.004, z + 0.005)]
        m.prism(hang if m.lod else [(y - r - 0.004, z + 0.005), (y - r - 0.030, z - 0.120), (y - r - 0.022, z - 0.290), (y - r - 0.018, z - 0.290), (y - r - 0.024, z - 0.120), (y - r + 0.004, z + 0.005)], 'x', -long / 2 + 0.010, long / 2 - 0.010, 'film', ch=0)
        m.tilt(since, (0, 0, 0), spin=90 * k)
    for name in ('take', 'staff'):
        for k, (x, y) in enumerate(around(item), 1):
            m.hook(f'{name}_{k}', (x, y, 0), boards=[])
