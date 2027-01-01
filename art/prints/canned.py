"""Conserve e salse: che cosa è stampato su ognuna. Le stesse regole di packs.py."""
from . import foods as F
from . import marks as M
from . import pictures as P
from .drinks import lid
from .page import Page
from .pen import circle, free, rect

WHITE, CREAM, FIR = P.WHITE, P.CREAM, '#1b5533'

PARTS = {
    'borlotto': F.borlotto(),
    'chickpea': F.chickpea(),
    'kernel': F.kernel(),
    'pea': F.pea(),
    'pine-nut': F.pine_nut(),
    'solcampo': M.solcampo('ink', 'sun'),
    'tomato': F.tomato(),
    'tuffella': M.tuffella('ink', 'edge', 'ink'),
}


def easy_open(p, x, y, r):
    """Il coperchio che si apre a strappo, visto da sopra."""
    lid(p, x, y, r)
    p.line('#c3cdd0', 1, [circle(x, y, r * .6)], True)
    p.put(F.ring_pull(), (x, y + r * .66), .66, 180)


def vegetables(part, ink, sun, second, steps, k=1.0):
    """I legumi e il mais di Solcampo: il marchio sul colore del prodotto, il nome sulla fascia verde, e sotto il barattolo pieno. Davanti se ne
    vedono 80 di 126. `steps`: ogni quanto sta un pezzo, di lato e in giù."""
    p = Page(126, 182, second)
    easy_open(p, 63, 42, 39)
    p.origin(0, 84)
    p.use('solcampo', (63, 33.4), .94, ink=ink, sun=sun)
    p.fill('#fff3d6', [rect(-1, 56, 128, 44)])
    with p.inside([rect(-1, 57, 128, 42)]):
        for x, y, turn in P.spread(126, 36, steps, 7, 70, (1.6, 1)):
            if x < 124:                                                     # a cavallo del bordo si vedrebbe tagliato: dietro ricomincia da capo
                p.use(part, (x + 2, y + 64), k, turn)
    p.fill(FIR, [rect(-1, 40, 128, 17.4)])
    p.fill('#f5c518', [rect(-1, 38.6, 128, 1.6), rect(-1, 57.2, 128, 1.6)])
    p.name(WHITE, 39, 43.2, 48, 11)
    return p


def weight(p, text, x, y, r=10, paint='#cf2e2b', ink=WHITE):
    """Il tondo con il peso."""
    p.fill(WHITE, [circle(x, y, r + 1.4)])
    p.fill(paint, [circle(x, y, r)])
    p.text(text, ink, x - r * .78, y - r * .3, r * 1.56, r * .6)


def chickpeas():
    """Ceci, barattolo: il rosmarino accanto, come sulle confezioni vere."""
    p = vegetables('chickpea', FIR, '#f5862b', FIR, (19, 14), 1.24)
    p.put(F.rosemary(), (36, 97), .82, 52)
    weight(p, '400 g', 90, 84)
    return p


def beans():
    """Fagioli borlotti, barattolo."""
    p = vegetables('borlotto', WHITE, '#f5c518', FIR, (24, 13.6), 1.16)
    p.put(P.leaf(25, 11, '#5f8f3a', '#c9e29a') + P.leaf(19, 9, '#86b356', '#dcefb6', 52), (35, 97), 1, -12)
    weight(p, '400 g', 90, 84)
    return p


def peas():
    """Piselli, barattolo: un baccello aperto sopra agli altri."""
    p = vegetables('pea', WHITE, '#f5c518', FIR, (16.4, 12.6), 1.24)
    p.put(F.pod(), (57, 80), .78, -8)
    weight(p, '400 g', 95, 88, 9)
    return p


def sweetcorn():
    """Mais, barattolo: la pannocchia sdraiata sui chicchi."""
    p = vegetables('kernel', FIR, '#f5862b', FIR, (14.6, 13), 1.24)
    p.fill('#3f7a2c', [free('M26 82C36 64 74 66 88 80C76 96 38 98 26 82Z')])
    p.put(P.corn(), (30, 82), .92, 88)
    weight(p, '300 g', 95, 88, 9)
    return p


def tomato_puree():
    """Passata, bottiglia di vetro: si vede il rosso, e l'etichetta è chiara. Mezzo giro è 110 × 144, e davanti se ne vedono 70."""
    p = Page(110, 144, '#f5c518')
    p.fill('#e8574a', [rect(23, -1, 3.4, 146, 1.7)])
    p.fill('#fff6e0', [rect(-1, 12, 112, 118)])
    p.fill('#f5c518', [rect(-1, 10.4, 112, 1.8), rect(-1, 129.8, 112, 1.8)])
    p.use('solcampo', (55, 46), .80, ink='main', sun='#f5b518')
    p.fill(FIR, [rect(-1, 56, 112, 18.6)])
    p.name(WHITE, 26, 60.2, 58, 10.4)
    with p.inside([rect(-1, 74, 112, 55.6)]):
        p.fill('#ffe3c4', [free('M-1 108C22 101 40 101 55 104C74 108 92 107 111 102V131H-1Z')])
        for x, y, k, turn in ((6, 103, .84, -8), (104, 105, .84, 10), (33, 104, 1, -12), (78, 104, 1, 10), (55, 110, 1.12, 2)):
            p.use('tomato', (x, y), k, turn)
        p.use('basil', (55, 93), .96)
        p.use('basil', (91, 93), .6, 24)
    weight(p, '700 g', 79, 84, 8.4, FIR)
    return p


def pesto():
    """Pesto, vasetto: il verde si vede dal vetro, l'etichetta di carta è chiara. Il coperchio è un tondo largo 70; la fascia 110 × 63."""
    p = Page(110, 137, '#d9a92e')
    p.fill('second', [rect(-1, -1, 112, 75)])
    p.fill('#f3d67c', [circle(55, 37, 28)])
    p.line(FIR, 1.4, [circle(55, 37, 24)], True)
    p.put(P.basil(), (55, 46), 1.0)
    p.origin(0, 74)
    p.dots('#6fb54c', [(x, y) for x, y, _ in P.spread(112, 62, (9, 8), 5, 0, (3, 2))], 1.5)
    p.dots(FIR, [(x + 4, y + 3) for x, y, _ in P.spread(112, 62, (11, 9), 8, 0, (3, 2))], 1.2)
    p.fill('#fffaf0', [rect(17, 3, 76, 58, 5)])
    p.line('second', .9, [rect(19, 5, 72, 54, 3.6)], True)
    p.use('collefronda', (55, 28.6), .64, ink='#2f4a22', green='#6d8b34', light='#a9bf63')
    p.fill('main', [rect(19.4, 31.4, 71.2, 11)])
    p.name(WHITE, 32, 33.9, 46, 6.2)
    p.use('basil', (43, 57), .74, -14)
    p.use('basil', (68, 57), .74, 14)
    for x, y, turn in ((51, 50, 20), (59, 48.6, -30), (55.6, 54.4, 4), (80, 49, 50), (29, 50, -20)):
        p.use('pine-nut', (x, y), .66, turn)
    return p


def sauce(second, deep, ink, edge, badge, text):
    """Il flacone di Tuffella: davanti 80 e fianco 50, dal fondo al collo 189. Il flacone è del colore della salsa, con una luce di lato; il nome sta
    su un nastro, e sotto c'è un posto per il disegno."""
    p = Page(130, 189, second)
    p.fill(deep, [rect(80, -1, 52, 191)])
    p.origin(0, 10)
    p.use('tuffella', (39.6, 64), .84, ink=ink, edge=edge)
    p.fill(badge, [free('M4 104C4 84 76 84 76 104V160C76 167 72 170 66 170H14C8 170 4 167 4 160Z')])
    p.fill(edge, [free('M1 76.6C26 70.6 54 70.6 79 76.6V95C54 89 26 89 1 95Z')])
    p.name(text, 9, 76, 62, 12)
    p.origin(80, 10)
    p.use('table', (6, 62), .94)
    p.use('barcode', (8, 108), 1.13)
    p.origin(0, 10)
    return p


def ketchup():
    """Ketchup, flacone rosso con il tappo verde, come un pomodoro: le patatine si tuffano nella salsa."""
    p = sauce('#2c8340', '#b3211f', WHITE, '#8a1f30', '#fff3d6', WHITE)
    with p.inside([free('M4 104C4 84 76 84 76 104V160C76 167 72 170 66 170H14C8 170 4 167 4 160Z')]):
        for x, y, turn, long in ((47, 146, -16, 40), (55, 148, 4, 44), (63, 150, 20, 38)):
            p.put(F.fry(long=long), (x, y), 1, turn)
        p.use('tomato', (22, 128), 1.04, -10)
        p.put(F.dollop(wide=70), (43, 167), 1)
    p.text('500 g', WHITE, 29, 158.6, 24, 6)
    return p


def mayonnaise():
    """Maionese, flacone color crema con il tappo blu: l'uovo, il limone e il ricciolo di salsa."""
    p = sauce('#1f58b5', '#ead9a6', WHITE, '#1f58b5', '#ffd75e', WHITE)
    with p.inside([free('M4 104C4 84 76 84 76 104V160C76 167 72 170 66 170H14C8 170 4 167 4 160Z')]):
        p.put(P.egg(), (22, 127), 1.6, -12)
        p.put(F.lemon(), (56, 131), .92, -10)
        p.put(F.dollop('#fffaf0', '#dcc894', '#eadcb4', 72), (40, 168), 1)
    p.text('500 g', '#1f4f8f', 29, 158.6, 24, 6)
    return p


PACKS = {
    'beans': beans, 'chickpeas': chickpeas, 'ketchup': ketchup, 'mayonnaise': mayonnaise, 'peas': peas, 'pesto': pesto, 'sweetcorn': sweetcorn, 'tomato-puree': tomato_puree,
}
