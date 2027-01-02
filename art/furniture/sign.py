"""Cartelli (kit-sign): 116, e più avanti 158, 207, 208, 210-212, 214, 221."""
import math

from furniture.emblem import emblem, flat_emblem
from style import fixtures as S

READY = ['116']


def sign(m, item):
    """Il segnale di cassa aperta: una lanterna appesa, con la spunta accesa sui quattro lati e sopra. Le facce guardano un po' in su: il gioco si guarda dall'alto."""
    m.define_zone('background', paint=True, rough=0.5)
    m.define_zone('lettering', paint=True, rough=0.5, glow=0.6)
    m.define_zone('border', paint=True, rough=0.45)
    m.define_zone('steel', '#9aa7ab', rough=0.4)
    low, high, wide, slim = -item.height, -0.430, 0.330, 0.235      # dove comincia e dove finisce la lanterna, e mezza larghezza in basso e in alto
    z0, z1 = low + 0.050, high - 0.040
    m.box((0, 0, low + 0.027), (2 * wide + 0.030, 2 * wide + 0.030, 0.054), 'border', ch=S.bevel)
    m.box((0, 0, high - 0.022), (2 * slim + 0.030, 2 * slim + 0.030, 0.044), 'border', ch=S.bevel)
    rise = math.atan2(wide - slim, z1 - z0)
    for k in range(4):
        c, s = round(math.cos(math.pi / 2 * k)), round(math.sin(math.pi / 2 * k))
        put = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
        m.add([put(*p) for p in ((-wide, -wide, z0), (wide, -wide, z0), (slim, -slim, z1), (-slim, -slim, z1))], [put(0, -math.cos(rise), math.sin(rise))] * 4, [(0, 1, 2, 3)], 'background')
        since, at = len(m.v), (0, -(wide + slim) / 2, (z0 + z1) / 2)
        emblem(m, 'check', at, 0.215, 'lettering')
        m.tilt(since, at, lean=-math.degrees(rise))
        m.tilt(since, (0, 0, 0), spin=90 * k)
    m.box((0, 0, high + 0.001), (2 * slim - 0.014, 2 * slim - 0.014, 0.010), 'background', ch=0, skip=('-z',))
    flat_emblem(m, 'check', (0, 0, high + 0.0090), 0.330, 'lettering')
    for x in (-0.200, 0.200):
        m.tube([(x, 0.200, high - 0.010), (x, 0.200, -0.010)], 0.009, 'steel', seg=6, caps=False)
    m.box((0, 0.200, -0.010), (0.520, 0.060, 0.020), 'steel', ch=0.004)
