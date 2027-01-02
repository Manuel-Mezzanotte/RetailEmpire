"""Bilancia per prodotti sfusi (kit-scale): 180."""
from furniture.emblem import emblem
from style import fixtures as S

READY = ['180']
TOP = 0.820


def scale(m, item):
    """Il piatto grande a portata di mano, e dietro lo schermo con i disegni da toccare e la bocca da cui esce l'etichetta."""
    m.define_zone('shell', paint=True, rough=0.5)
    m.define_zone('counter', '#f7f7f2', rough=0.4)
    m.define_zone('foot', '#4d585c', rough=0.8)
    m.define_zone('steel', '#cbd3d3', rough=0.3, metal=0.25)
    m.define_zone('dark', '#39464b', rough=0.5)
    m.define_zone('screen', '#d3efec', rough=0.3, glow=0.55)
    m.define_zone('fruit', '#e0532f', rough=0.5, glow=0.35)
    m.define_zone('leaf', '#3f9b4f', rough=0.5, glow=0.35)
    m.define_zone('sun', '#f0b429', rough=0.5, glow=0.35)
    w, h, half = item.width, item.height, item.depth / 2
    front = -half + 0.050
    m.box((0, (front + 0.060 + half) / 2, 0.050), (w, half - front - 0.060, 0.100), 'foot', ch=S.soft, skip=('-z', '+z'))
    m.box((0, (front + half) / 2, (0.098 + TOP - 0.035) / 2), (w - 0.003, half - front - 0.003, TOP - 0.133), 'shell', ch=S.bevel, skip=('+z',), cuts=((), (), (0.3, 0.6)))
    m.box((0, (front - 0.015 + half) / 2, TOP - 0.022), (w, half - front + 0.015, 0.044), 'counter', ch=S.bevel, cuts=((-0.2, 0.2), (0,), ()))
    emblem(m, 'apple', (0, front + 0.0015, 0.440), 0.360, 'leaf')

    # il piatto, su un collo più stretto
    y = -0.150
    m.box((0, y, TOP + 0.020), (0.300, 0.240, 0.044), 'dark', ch=0.006, skip=('-z',))
    m.box((0, y, TOP + 0.054), (0.520, 0.420, 0.024), 'steel', ch=S.soft)
    for s in (-1, 1):
        m.box((s * 0.251, y, TOP + 0.074), (0.014, 0.416, 0.024), 'steel', ch=0.004, skip=('-z',), detail=True)

    # la colonna con lo schermo, girato verso chi pesa, e un cartello in cima che si vede da lontano
    y = 0.300
    m.box((0, y, TOP + 0.070), (0.520, 0.240, 0.146), 'dark', ch=S.bevel, skip=('-z',))
    m.add([(a, y - 0.1225, TOP + b) for a, b in ((0.060, 0.050), (0.210, 0.050), (0.210, 0.068), (0.060, 0.068))], [(0, -1, 0)] * 4, [(0, 1, 2, 3)], 'counter')
    since, mid = len(m.v), (0, y + 0.010, TOP + 0.300)
    m.box(mid, (0.640, 0.050, 0.360), 'shell', ch=S.soft)
    face = mid[1] - 0.025
    m.add([(a, face - 0.0025, mid[2] + b) for a, b in ((-0.290, -0.150), (0.290, -0.150), (0.290, 0.150), (-0.290, 0.150))], [(0, -1, 0)] * 4, [(0, 1, 2, 3)], 'screen')
    for k, (name, zone) in enumerate((('apple', 'fruit'), ('carrot', 'sun'), ('leaf', 'leaf'))):
        emblem(m, name, ((k - 1) * 0.185, face - 0.0025, mid[2]), 0.150, zone)
    m.tilt(since, mid, lean=-24)
    m.hook('take_1', (0, -half - 0.5, 0), boards=[])
