"""Colazione: che cosa è stampato su ogni confezione. Le stesse regole di packs.py."""
from . import marks as M
from . import pictures as P
from . import treats as T
from .canned import weight
from .drinks import lid
from .page import Page
from .pen import circle, free, rect

WHITE = P.WHITE

PARTS = {
    'altafoglia': M.altafoglia('ink', 'leaf', 'dark'),
    'arabruna': M.arabruna(),
    'biscuit': T.biscuit(),
    'buonamadia': M.buonamadia(),
    'coffee-bean': T.coffee_bean(),
    'comb': T.comb(),
    'cup': T.cup('china', 'shade', 'drink', 'foam', 'line'),
    'fondenera': M.fondenera('ink', 'pod', 'shade', 'leaf'),
    'hazelnut': T.hazelnut(),
    'nut': T.kernel(),
    'oat': T.oat(),
    'raisin': T.raisin(),
    'round-biscuit': T.round_biscuit(),
    'rusk': T.rusk(),
}
CHINA = dict(china=WHITE, shade='#d9e0e2', line='#aebabf')


def seals(p, wide, tall, paper, line, step=6):
    """Le due saldature di un sacchetto, in cima e in fondo."""
    for y0, y1 in ((0, 13), (tall - 13, tall)):
        p.fill(paper, [rect(-1, y0 - 1, wide + 2, y1 - y0 + 2)])
        p.line(line, 1.2, [[(x, y0), ((x, y1),)] for x in range(3, wide, step)])


def coffee():
    """Caffè, mattoncino sottovuoto: il sopra 100 × 40, poi davanti 100 × 176 e fianco 70."""
    p = Page(170, 216, '#d9a92e')
    p.fill('#5a3219', [rect(100, -1, 72, 218)])
    p.fill('second', [rect(-1, 30, 172, 4)])
    p.origin(0, 40)
    p.use('arabruna', (50, 45), .94)
    p.fill('#a32024', [free('M-1 62C30 55 70 55 101 62V94C70 87 30 87 -1 94Z')])
    p.line('second', 1.8, [free('M-1 62C30 55 70 55 101 62'), free('M-1 94C30 87 70 87 101 94')])
    p.name(WHITE, 16, 64.6, 68, 20)
    p.fill('#f3e0bd', [free('M-1 98C30 91 70 91 101 98V178H-1Z')])
    p.put(T.steam('#c9a878'), (50, 119), .8)
    p.use('cup', (50, 126), 1.02, drink='#5a2f16', foam='#c98a4b', **CHINA)
    with p.inside([rect(-1, 90, 102, 87)]):
        for x, y, turn in ((8, 162, 30), (22, 167, 74), (36, 164, -24), (52, 169, 58), (66, 164, 12), (80, 168, -50), (94, 161, 36), (4, 148, -40), (97, 147, 70), (14, 174, 10), (44, 175, -70), (74, 176, 80)):
            p.use('coffee-bean', (x, y), .96, turn)
    weight(p, '250 g', 85, 112, 10, '#a32024')
    p.origin(100, 40)
    p.fill('#a32024', [rect(0, 62, 72, 32)])
    p.use('table', (15, 14), .94)
    p.use('barcode', (18, 112), 1.13)
    return p


def tea():
    """Tè, scatolina: il sopra 100 × 60, poi davanti 100 × 140 e fianco 60."""
    p = Page(160, 200, '#f5c518')
    p.fill('#1b5533', [rect(-1, -1, 102, 61)])
    p.use('altafoglia', (50, 42), 1.0, ink=WHITE, leaf='#a4d35e', dark='#5fae4a')
    p.origin(0, 60)
    p.use('altafoglia', (50, 41), 1.06, ink=WHITE, leaf='#c6ea86', dark='#8cc95a')
    p.fill('#eef6dc', [free('M-1 82C30 74 70 74 101 82V142H-1Z')])
    p.fill('second', [rect(-1, 53, 102, 24)])
    p.name('#1b5533', 24, 58.6, 52, 15)
    p.put(T.steam('#b5cf9a'), (46, 96), .6)
    p.use('cup', (46, 102), .94, drink='#c2621a', foam='#e0892e', **CHINA)
    p.put(T.tea_tag(), (55, 106), .98)
    for x, y, turn, long in ((84, 133, 40, 24), (80, 135, -10, 20), (12, 134, -34, 22)):
        p.put(P.leaf(long, long * .44, '#3f9a3a', '#c6ea86', turn), (x, y))
    p.text('25', '#1b5533', 82, 84, 12, 7)
    p.origin(100, 60)
    p.fill('#1b5533', [rect(0, 53, 62, 24)])
    p.use('table', (10, 12), .94)
    p.use('barcode', (13, 98), 1.13)
    return p


def cocoa():
    """Cacao, barattolo con il coperchio d'oro: la fascia 126 × 98, e davanti se ne vedono 80."""
    p = Page(126, 182, '#d9a92e')
    lid(p, 63, 42, 39, '#e3b94c', '#b8871f')
    p.use('fondenera', (63, 52), .62, ink='#6a1424', pod='#a8641f', shade='#7a4312', leaf='#4f7a34')
    p.origin(0, 84)
    p.fill('#a8344a', [rect(-1, 5, 128, 1.2)])
    p.use('fondenera', (63, 35.6), .82, ink='#f3d68f', pod='#d99a3c', shade='#a9672c', leaf='#8cb864')
    p.fill('second', [rect(-1, 41, 128, 19)])
    p.name('#5c1020', 39, 44.6, 48, 11.8)
    p.fill('#f7e6c8', [rect(-1, 60, 128, 40)])
    with p.inside([rect(-1, 60, 128, 38)]):
        p.put(P.heap('#8a4a2a', '#5f2e18', 74, 25), (66, 99))
        p.put(P.heap('#8a4a2a', '#5f2e18', 54, 18), (-4, 99))
        p.put(P.heap('#8a4a2a', '#5f2e18', 54, 18), (122, 99))
        p.use('pod-open', (82, 88), .6, -14)
    weight(p, '200 g', 45, 72, 8.4, '#8a1f30')
    return p


def muesli():
    """Muesli, sacchetto: davanti 200 × 280, fianco 90. In basso la finestra fa vedere i fiocchi."""
    p = Page(290, 280, '#1b5533')
    p.fill('#236b34', [rect(200, -1, 92, 282)])
    seals(p, 290, 280, 'second', '#3f8f52')
    p.fill('#a4d35e', [free('M-1 13H201V46C150 30 50 30 -1 46Z')])
    p.use('bontalba', (100, 84), 1.5, ink='#1f58b5', sun='#f5862b', rays='#ffd75e')
    p.fill('#fff3d6', [free('M-1 106C50 97 150 97 201 106V144C150 135 50 135 -1 144Z')])
    p.name('#1b5533', 36, 105.4, 128, 24)
    p.fill(WHITE, [free('M20 170C20 158 30 156 42 155C80 151 120 151 158 155C170 156 180 158 180 170V238C180 248 174 254 164 254H36C26 254 20 248 20 238Z')])
    with p.inside([free('M24 171C24 161 32 160 42 159C80 155 120 155 158 159C168 160 176 161 176 171V238C176 246 172 250 164 250H36C28 250 24 246 24 238Z')]):
        p.fill('#c99b55', [rect(18, 150, 164, 106)])
        for x, y, turn in P.spread(166, 100, (24, 17), 4, 60, (3, 2)):
            p.use('oat', (19 + x, 156 + y), 1.66, turn)
        for x, y, k, turn in ((40, 176, 1.5, 20), (96, 170, 1.4, -30), (152, 182, 1.5, 50), (66, 206, 1.5, -10), (126, 212, 1.5, 24), (38, 236, 1.4, 60), (98, 240, 1.5, -24), (162, 238, 1.4, 10)):
            p.use('raisin', (x, y), k, turn)
        for x, y, turn in ((68, 180, 0), (122, 186, 40), (94, 212, -30), (160, 212, 20), (44, 208, 50), (70, 240, 10), (132, 240, -20)):
            p.use('nut', (x, y), 1.14, turn)
    p.use('strawberry', (166, 160), 1.1, 20)
    p.use('strawberry', (148, 156), .86, -24)
    weight(p, '500 g', 46, 160, 15, '#f5862b')
    p.origin(200, 0)
    p.use('table', (25, 60))
    p.use('barcode', (28, 110), 1.13)
    return p


def cookies():
    """Biscotti, sacchetto: davanti 200 × 280, fianco 90. Il latte e una montagna di frollini."""
    p = Page(290, 280, '#7a3210')
    p.fill('#d96d18', [rect(200, -1, 92, 282)])
    seals(p, 290, 280, '#ffb467', '#d96d18')
    with p.inside([rect(-1, 13, 202, 254)]):
        p.fill('#ffc98a', [free('M-1 176C50 140 150 140 201 176V268H-1Z')])
        p.fill('#fff0d2', [free('M-1 186C50 150 150 150 201 186V268H-1Z')])
    p.use('buonamadia', (100, 82), 1.66)
    p.fill('second', [free('M14 104C66 96 134 96 186 104V137C134 129 66 129 14 137Z')])
    p.name(WHITE, 30, 104.6, 140, 21)
    with p.inside([rect(-1, 13, 292, 254)]):
        p.put(T.milk_glass(), (42, 234), 1.24)
        for i, (x, y, k, turn) in enumerate(((20, 262, 1.16, 10), (64, 264, 1.2, 40), (106, 262, 1.2, -20), (150, 264, 1.2, 15), (190, 262, 1.16, 50), (84, 232, 1.2, 0), (126, 230, 1.24, 30), (170, 234, 1.2, -14), (104, 200, 1.2, 20), (148, 202, 1.24, -30), (122, 170, 1.2, 10))):
            p.use('round-biscuit' if i % 3 == 1 else 'biscuit', (x, y), k, turn)
    weight(p, '700 g', 160, 164, 14, '#cf2e2b')
    p.origin(200, 0)
    p.use('table', (25, 60))
    p.use('barcode', (28, 110), 1.13)
    return p


def rusks():
    """Fette biscottate, scatola: il sopra 200 × 60, poi davanti 200 × 280 e fianco 60."""
    p = Page(260, 340, '#8a1f30')
    p.fill('second', [rect(-1, 53, 202, 7)])
    p.use('buonamadia', (100, 42), 1.06)
    p.origin(0, 60)
    p.use('buonamadia', (100, 72), 1.72)
    p.fill('#fff0d2', [free('M-1 138C50 124 150 124 201 138V282H-1Z')])
    p.fill('#f5c518', [free('M-1 94C50 84 150 84 201 94V134C150 122 50 122 -1 134Z')])
    p.full('#8a1f30', 18, 94.4, 164, 20, 'center', 'narrow')
    with p.inside([rect(-1, 0, 202, 281)]):
        p.fill('#f6dca8', [free('M-1 238C60 222 150 226 201 240V282H-1Z')])
        for x, y, k, turn in ((54, 196, 1.5, -18), (150, 192, 1.5, 16), (102, 186, 1.56, -2), (70, 234, 1.5, 10), (132, 236, 1.56, -8)):
            p.use('rusk', (x, y), k, turn)
        p.put(T.jammy(), (132, 236), 1.5, -8)
        p.use('strawberry', (176, 250), 1.1, 20)
        p.use('strawberry', (30, 256), 1.0, -18)
    weight(p, '300 g', 24, 156, 15, '#cf2e2b')
    p.origin(200, 60)
    p.fill('second', [rect(0, 94, 61, 38)])
    p.use('table', (10, 150))
    p.use('barcode', (13, 200), 1.13)
    return p


def honey():
    """Miele, vasetto: il vetro ambrato con il favo, l'etichetta a sei lati. Il coperchio è un tondo largo 70; la fascia 110 × 63, e davanti se ne vedono 70."""
    p = Page(110, 137, '#f5c518')
    with p.tiles(12.474, 21.6, 10, 7):
        p.use('comb', (0, 0), .9, line='#e3b455')
    p.fill('second', [rect(-1, -1, 112, 75)])
    with p.inside([circle(55, 37, 31)]):
        with p.tiles(13.86, 24, 8, 3):
            p.use('comb', line='#d99a12')
    p.line('#b97a10', 1.4, [circle(55, 37, 31)], True)
    p.origin(0, 74)
    p.fill('#fff8e4', [free('M14 31L26 4.6C26.6 3.4 27.4 3 28.6 3H81.4C82.6 3 83.4 3.4 84 4.6L96 31L84 57.4C83.4 58.6 82.6 59 81.4 59H28.6C27.4 59 26.6 58.6 26 57.4Z')])
    p.line('#c9820f', .9, [free('M17 31L28 6.6C28.4 5.6 29 5.2 30 5.2H80C81 5.2 81.6 5.6 82 6.6L93 31L82 55.4C81.6 56.4 81 56.8 80 56.8H30C29 56.8 28.4 56.4 28 55.4Z')], True)
    p.put(M.ronzalba(), (55, 30.4), .66)
    p.fill('#8f4a0c', [rect(20, 33, 70, 11.6, 1.4)])
    p.name(WHITE, 33, 35.4, 44, 6.8)
    p.put(T.dipper(), (61, 50.4), .34, 78)
    p.text('400 g', '#8f4a0c', 33, 49.4, 14, 4.2, 'left')
    return p


def hazelnut_spread():
    """Crema di nocciole, vasetto: si vede la crema scura; il coperchio è color cioccolato, così dall'alto non sembra miele. La fascia 110 × 63, e davanti se ne vedono 70."""
    p = Page(110, 137, '#4f2a14')
    p.fill('second', [rect(-1, -1, 112, 75)])
    p.line('#d9a92e', 1.8, [circle(55, 37, 29)], True)
    p.use('hazelnut', (48, 38), .96, -18)
    p.use('hazelnut', (64, 40), .84, 22)
    p.origin(0, 74)
    p.fill('#9a6038', [rect(6, -1, 3, 66, 1.4)])
    p.fill('#f3dcae', [free('M17 8C40 1 70 1 93 8V58C70 61 40 61 17 58Z')])
    p.use('fondenera', (55, 25.4), .62, ink='#7a3a12', pod='#c9822c', shade='#8f5418', leaf='#5f8f3a')
    p.fill('second', [free('M17 28.6C40 26.6 70 26.6 93 28.6V41C70 39 40 39 17 41Z')])
    p.line('#d9a92e', .9, [free('M17 28.6C40 26.6 70 26.6 93 28.6'), free('M17 41C40 39 70 39 93 41')])
    p.full('#f3d68f', 25, 30.4, 60, 6.4, 'center', 'narrow')
    with p.inside([free('M17 42C40 40 70 40 93 42V58C70 61 40 61 17 58Z')]):
        p.put(T.bread_spread(), (55, 52), .62, -6)
        for x, y, k, turn in ((28, 53, .6, -20), (39, 55, .5, 14), (82, 53, .6, 20), (71, 55.4, .5, -16)):
            p.use('hazelnut', (x, y), k, turn)
    return p


PACKS = {
    'cocoa': cocoa, 'coffee': coffee, 'cookies': cookies, 'hazelnut-spread': hazelnut_spread, 'honey': honey, 'muesli': muesli, 'rusks': rusks, 'tea': tea,
}
