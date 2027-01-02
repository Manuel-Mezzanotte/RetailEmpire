"""Snack e dolci: che cosa è stampato su ogni confezione. Le stesse regole di packs.py."""
import math

from . import marks as M
from . import pictures as P
from . import treats as T
from .breakfast import seals
from .canned import weight
from .page import Page
from .pen import circle, free, rect

WHITE = P.WHITE

PARTS = {
    'birillina': M.birillina(),
    'breadstick': T.breadstick(),
    'cracker': T.cracker(),
    'ear': T.ear(),
    'gum': T.gum(),
    'pod-open': T.pod_open(),
    'peanut': T.peanut(),
    'squares': P.chocolate('#7d4526', '#a8683c', '#371a0a'),
    'popcorn': T.popcorn(),
    'sweet': T.sweet(),
    'tarallo': T.tarallo(),
}
SWEETS = [dict(body='#ff5f8f', dark='#b32759', light='#ffd0de', wing='#ff9dbb'), dict(body='#ffc62e', dark='#c4800e', light='#fff0b8', wing='#ffe07a'), dict(body='#39c2a5', dark='#14806a', light='#c6f4e8', wing='#8ce4d1'), dict(body='#ff8a2b', dark='#b8500e', light='#ffdcb8', wing='#ffbd80')]


def sunburst(p, x, y, paint, rays=18, half=.085, long=340):
    """I raggi che partono da un punto, dietro al marchio."""
    p.fill(paint, [free(f'M{x} {y}L{x + math.cos(a - half) * long:.0f} {y + math.sin(a - half) * long:.0f}L{x + math.cos(a + half) * long:.0f} {y + math.sin(a + half) * long:.0f}Z') for a in (math.tau * k / rays for k in range(rays))])


def crackers():
    """Cracker, scatola: il sopra 200 × 60, poi davanti 200 × 280 e fianco 60."""
    p = Page(260, 340, '#1b5533')
    p.fill('second', [rect(-1, 53, 202, 7)])
    p.use('buonamadia', (100, 42), 1.06)
    p.origin(0, 60)
    with p.inside([rect(-1, 0, 202, 281)]):
        p.fill('#fff6da', [free('M-1 142C50 128 150 128 201 142V282H-1Z')])
        p.fill('#d8eeb0', [free('M-1 246C60 232 150 236 201 248V282H-1Z')])
        for x, y, k, turn in ((18, 262, 1.5, -26), (34, 268, 1.3, -8), (184, 262, 1.5, 26), (168, 268, 1.3, 10)):
            p.use('ear', (x, y), k, turn)
        for x, y, k, turn in ((62, 184, 1.36, -16), (140, 180, 1.36, 14), (100, 192, 1.44, 4), (72, 236, 1.44, 10), (130, 236, 1.5, -12)):
            p.use('cracker', (x, y), k, turn)
    p.use('buonamadia', (100, 74), 1.72)
    p.fill('second', [free('M-1 96C50 86 150 86 201 96V134C150 122 50 122 -1 134Z')])
    p.name(WHITE, 30, 95.4, 140, 21)
    weight(p, '500 g', 26, 158, 15, '#f5862b')
    p.origin(200, 60)
    p.fill('second', [rect(0, 96, 61, 36)])
    p.use('table', (10, 150))
    p.use('barcode', (13, 200), 1.13)
    return p


def breadsticks():
    """Grissini, scatola lunga e sdraiata: il sopra 280 × 80, poi davanti 280 × 50 e il fianco corto, 80."""
    p = Page(360, 130, '#f5c518')
    p.fill('#fff0d2', [free('M150 -1H281V81H134C146 54 162 26 150 -1Z')])
    with p.inside([free('M150 -1H281V81H134C146 54 162 26 150 -1Z')]):
        for x, y, turn in ((214, 8, -5), (222, 21, 3), (206, 33, -3), (222, 46, 4), (208, 59, -4), (216, 73, 2)):
            p.use('breadstick', (x, y), 1.1, turn)
    p.line('second', 2.4, [free('M150 -1C162 26 146 54 134 81')])
    p.use('buonamadia', (72, 42), 1.14)
    p.name('second', 22, 56, 100, 14)
    p.origin(0, 80)
    p.fill('#5a3219', [rect(-1, 43, 362, 8)])
    p.use('buonamadia', (50, 31), .74)
    p.name('second', 96, 12, 92, 18, 'left')
    p.text('250 g', WHITE, 96, 33.6, 30, 6, 'left')
    with p.inside([rect(194, -1, 87, 44)]):
        p.fill('#fff0d2', [free('M206 -1H282V44H196C204 30 212 14 206 -1Z')])
        for y, turn in ((6, 4), (17, -4), (28, 3), (39, -3)):
            p.use('breadstick', (262, y), 1, turn)
    p.origin(280, 80)
    p.use('table', (8, 3), .82)
    p.use('barcode', (42, 12), 1)
    return p


def taralli():
    """Taralli, sacchetto trasparente in basso: davanti 200 × 280, fianco 90."""
    p = Page(290, 280, '#56701f')
    p.fill('#a3761d', [rect(200, -1, 92, 282)])
    with p.inside([rect(-1, 148, 292, 120)]):
        p.fill('#f6e3b8', [rect(-1, 148, 292, 120)])
        for x, y, turn in P.spread(290, 110, (43, 33), 6, 70, (3, 2)):
            p.use('tarallo', (x, 166 + y), 1.3, turn)
    p.fill('main', [free('M-1 130H201V152C150 164 50 164 -1 152Z')])
    p.fill('#a3761d', [rect(200, 130, 92, 24)])
    p.line('second', 3, [free('M-1 152C50 164 150 164 201 152')])
    seals(p, 290, 280, '#56701f', '#7f9a3c')
    p.use('buonamadia', (100, 80), 1.66)
    p.fill('second', [free('M12 102C66 94 134 94 188 102V138C134 130 66 130 12 138Z')])
    p.name(WHITE, 32, 103.4, 136, 22)
    p.put(P.olives(), (100, 160), 1.0)
    weight(p, '350 g', 156, 170, 14, '#cf2e2b')
    p.origin(200, 0)
    p.use('table', (25, 40))
    p.use('barcode', (28, 92), 1.13)
    return p


def popcorn():
    """Popcorn, sacchetto a righe come il bicchierone del cinema: davanti 200 × 280, fianco 90."""
    p = Page(290, 280, '#f5c518')
    p.fill('#ffe9e4', [rect(x, -1, 14, 282) for x in range(9, 200, 28)])
    p.fill('#a8211f', [rect(200, -1, 92, 282)])
    seals(p, 290, 280, 'second', '#d19c0c')
    p.fill('main', [free('M8 62C60 44 140 44 192 62V102C140 92 60 92 8 102Z')])
    p.use('crocandella', (100, 84), .98, -3, ink='main', edge=WHITE)
    p.fill('second', [free('M8 104C60 94 140 94 192 104V144C140 134 60 134 8 144Z')])
    p.name('#8a1f30', 26, 104.6, 148, 23)
    with p.inside([rect(-1, 13, 292, 254)]):
        p.fill('#fff6da', [circle(100, 214, 78)])
        p.put(T.bucket('#1f58b5'), (100, 192), 1.02)
        for x, y, k, turn in ((60, 190, 1.3, 20), (84, 194, 1.3, 80), (110, 192, 1.3, -30), (138, 190, 1.3, 50), (72, 172, 1.3, -20), (98, 170, 1.36, 10), (124, 172, 1.3, 120), (86, 154, 1.2, 60), (112, 153, 1.2, -60), (40, 164, 1.06, 30), (30, 204, 1, 80), (170, 200, 1, 20), (36, 236, .9, 40)):
            p.use('popcorn', (x, y), k, turn)
    weight(p, '100 g', 156, 162, 14, '#1f58b5')
    p.origin(200, 0)
    p.use('table', (25, 60))
    p.use('barcode', (28, 110), 1.13)
    return p


def peanuts():
    """Arachidi, sacchetto: davanti 200 × 280, fianco 90. Color sabbia con il blu, e in basso le arachidi che si vedono dalla finestra."""
    p = Page(290, 280, '#1f58b5')
    p.fill('#c9a468', [rect(200, -1, 92, 282)])
    seals(p, 290, 280, 'second', '#6f9be0')
    with p.inside([rect(-1, 13, 202, 254)]):
        sunburst(p, 100, 112, '#efd9ae')
    p.use('crocandella', (100, 78), .96, -4, ink='#cf2e2b', edge=WHITE)
    p.fill('second', [free('M-1 98C50 88 150 88 201 98V138C150 128 50 128 -1 138Z')])
    p.name(WHITE, 30, 98, 140, 22)
    with p.inside([free('M22 196C22 164 56 148 100 148C144 148 178 164 178 196V236C178 250 172 256 160 256H40C28 256 22 250 22 236Z')]):
        p.fill('#8a5a2c', [rect(18, 140, 164, 120)])
        for x, y, turn in P.spread(170, 110, (37, 24), 11, 60, (3, 2)):
            p.use('peanut', (16 + x, 154 + y), 1.14, turn)
    p.line('second', 4, [free('M22 196C22 164 56 148 100 148C144 148 178 164 178 196V236C178 250 172 256 160 256H40C28 256 22 250 22 236Z')], True)
    weight(p, '250 g', 160, 158, 14, '#cf2e2b')
    p.origin(200, 0)
    p.use('table', (25, 60))
    p.use('barcode', (28, 110), 1.13)
    return p


def chocolate():
    """Cioccolato, tavoletta quadrata: il sopra 300 × 300, e sotto il bordo, 50, uguale su tutti e quattro i lati."""
    p = Page(300, 350, '#d9a92e')
    with p.inside([rect(-1, -1, 302, 302)]):
        p.fill('#4f2a14', [free('M-1 176C80 150 220 150 301 176V302H-1Z')])
        for x, y, k, turn in ((66, 262, 2.7, -14), (150, 236, 2.9, 7), (236, 262, 2.7, -8)):
            p.use('squares', (x, y), k, turn)
        p.use('pod-open', (70, 200), 1.24, -18)
        p.use('pod-open', (236, 196), 1.1, 160)
    p.use('fondenera', (150, 92), 2.5, ink='#f3d68f', pod='#d99a3c', shade='#a9672c', leaf='#8cb864')
    p.fill('#a32024', [free('M-1 112C80 98 220 98 301 112V166C220 152 80 152 -1 166Z')])
    p.line('second', 3, [free('M-1 112C80 98 220 98 301 112'), free('M-1 166C80 152 220 152 301 166')])
    p.name(WHITE, 46, 114, 208, 30)
    p.fill('second', [circle(262, 34, 24)])
    p.text('100 g', '#4f2a14', 244, 29, 36, 10)
    p.origin(0, 300)
    p.fill('second', [rect(-1, -1, 302, 4)])
    p.use('fondenera', (62, 38), .94, ink='#f3d68f', pod='#d99a3c', shade='#a9672c', leaf='#8cb864')
    p.name(WHITE, 124, 15, 150, 22, 'left')
    return p


def candy():
    """Caramelle, sacchetto: davanti 200 × 280, fianco 90. Caramelle di quattro colori che cadono a pioggia."""
    p = Page(290, 280, '#ffd23f')
    p.fill('#5b2f8a', [rect(200, -1, 92, 282)])
    seals(p, 290, 280, 'second', '#d9a210')
    with p.inside([rect(-1, 13, 202, 254)]):
        sunburst(p, 100, 120, '#8d5dbf', 16)
        p.fill('#f2e6ff', [free('M-1 190C50 160 150 160 201 190V268H-1Z')])
    p.use('birillina', (100, 86), 1.96)
    p.fill('second', [free('M10 106C60 96 140 96 190 106V144C140 134 60 134 10 144Z')])
    p.name('#5b2f8a', 24, 106, 152, 21)
    with p.inside([rect(-1, 13, 202, 254)]):
        for i, (x, y, k, turn) in enumerate(((28, 246, 1.3, -20), (76, 254, 1.3, 14), (126, 250, 1.3, -12), (176, 250, 1.3, 24), (52, 214, 1.3, 30), (102, 214, 1.4, -8), (154, 212, 1.3, 18), (78, 176, 1.24, -34), (132, 174, 1.24, 26), (24, 176, 1.06, 40), (178, 168, 1.06, -40))):
            p.use('sweet', (x, y), k, turn, **SWEETS[(i * 3 + i // 4) % 4])
    p.origin(200, 0)
    p.use('table', (25, 60))
    p.use('barcode', (28, 110), 1.13)
    return p


def snack_bars():
    """Barrette ai cereali, scatolina: il sopra 100 × 60, poi davanti 100 × 140 e fianco 60."""
    p = Page(160, 200, '#1f58b5')
    p.fill('#ffe07a', [rect(-1, -1, 102, 61)])
    p.use('bontalba', (50, 42), .8, ink='second', sun='#f5862b', rays='#fff1b8')
    p.origin(0, 60)
    with p.inside([rect(-1, 0, 102, 141)]):
        sunburst(p, 50, 40, '#ffb063', 16)
    p.use('bontalba', (50, 37), .84, ink='second', sun='#ffd75e', rays='#fff1b8')
    p.fill('second', [free('M-1 49C26 44 74 44 101 49V71C74 66 26 66 -1 71Z')])
    p.name(WHITE, 12, 50, 76, 12)
    with p.inside([rect(-1, 0, 102, 141)]):
        p.fill('#fff6da', [free('M-1 84C26 74 74 74 101 84V142H-1Z')])
        for x, y, turn in ((46, 99, -10), (50, 119, 6)):
            p.put(T.cereal_bar(), (x, y), .8, turn)
        p.use('strawberry', (84, 128), .74, 20)
        p.use('hazelnut', (18, 129), .66, -20)
        p.use('hazelnut', (32, 132), .58, 24)
    weight(p, '150 g', 86, 80, 8.6, '#cf2e2b')
    p.origin(100, 60)
    p.fill('second', [rect(0, 49, 62, 20)])
    p.use('table', (10, 10), .94)
    p.use('barcode', (13, 90), 1.13)
    return p


def chewing_gum():
    """Gomme da masticare, scatolina: il sopra 100 × 60, poi davanti 100 × 140 e fianco 60."""
    p = Page(160, 200, '#12407f')
    p.fill('second', [rect(-1, 51, 102, 9)])
    p.use('birillina', (50, 36), .96)
    p.origin(0, 60)
    p.use('birillina', (50, 30), 1.02)
    p.fill('#e6f7ff', [free('M-1 66C26 76 74 76 101 66V142H-1Z')])
    p.fill('second', [free('M-1 40C26 50 74 50 101 40V66C74 76 26 76 -1 66Z')])
    p.name(WHITE, 11, 50.6, 78, 12)
    for x, y, turn, long in ((26, 116, -62, 32), (30, 122, -24, 28), (76, 116, 62, 32), (72, 122, 26, 28)):
        p.put(P.leaf(long, long * .6, '#2c9a52', '#b6ecc0', turn), (x, y))
    for x, y, k, turn in ((34, 98, 1.14, -16), (66, 96, 1.14, 14), (50, 111, 1.24, -4), (28, 127, 1.14, 12), (74, 127, 1.14, -14)):
        p.use('gum', (x, y), k, turn)
    p.origin(100, 60)
    p.fill('second', [rect(0, 41, 62, 25)])
    p.use('table', (10, 8), .86)
    p.use('barcode', (13, 90), 1.13)
    return p


PACKS = {
    'breadsticks': breadsticks, 'candy': candy, 'chewing-gum': chewing_gum, 'chocolate': chocolate, 'crackers': crackers, 'peanuts': peanuts, 'popcorn': popcorn, 'snack-bars': snack_bars, 'taralli': taralli,
}
