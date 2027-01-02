"""Conserve, colazione, snack, pizza e carne: che cosa è stampato su ognuno. Le stesse regole di packs.py; i surgelati stanno in frozen.py."""
import math

from . import cold as C
from . import foods as F
from . import marks as M
from . import pictures as P
from .drinks import lid
from .page import Page
from .pen import circle, free, rect

WHITE, CREAM = P.WHITE, P.CREAM

PARTS = {
    'basil': P.basil(),
    'bontalba': M.bontalba('ink', 'sun', 'rays'),
    'bracevera': M.bracevera('ink'),
    'capolampo': M.capolampo('ink'),
    'cheese-a': F.cheese(3),
    'cheese-b': F.cheese(12),
    'cherry': F.cherry(),
    'chicken-leg': C.chicken_leg(),
    'chip-a': F.chip(seed=3),
    'chip-b': F.chip('#f8c94e', '#c9861c', '#ffe59a', 8),
    'crocandella': M.crocandella('ink', 'edge'),
    'flake-a': F.flake(seed=2),
    'flake-b': F.flake('#e79c2c', '#b56c14', '#ffcb6b', 7),
    'patty': C.patty(),
    'pizza': F.pizza(),
    'plum-tomato': F.plum_tomato(),
    'sausage': C.sausage(),
    'scorch': F.scorch(),
}


def peeled_tomatoes():
    """Pelati, barattolo: il coperchio, un tondo largo 80, e sotto la fascia, 126 × 98; davanti se ne vedono 80."""
    p = Page(126, 182, '#f5c518')
    lid(p, 63, 42, 39)
    p.line('#c3cdd0', 1, [circle(63, 42, 23)], True)
    p.origin(0, 84)
    p.use('solcampo', (63, 33.4), .94, ink=WHITE, sun='#f5c518')
    p.fill('#fff3d6', [free('M-1 62C20 55 42 54 63 58C85 62 106 61 127 55V100H-1Z')])
    for x, y, turn, k in ((38, 80, -38, .80), (88, 80, 38, .80), (51, 81, -14, .86), (75, 81, 14, .86), (63, 82, 2, .90), (1, 81, 30, .80), (15, 83, -8, .80), (112, 83, 10, .80), (126, 81, -28, .80)):
        p.use('plum-tomato', (x, y), k, turn)
    p.use('basil', (63, 73), .66)
    p.fill('#1b5533', [rect(-1, 40, 128, 17.4)])
    p.fill('second', [rect(-1, 38.6, 128, 1.6), rect(-1, 57.2, 128, 1.6)])
    p.name(WHITE, 39, 43.2, 48, 11)
    return p


def canned_tuna():
    """Tonno, scatoletta: il coperchio stampato, un tondo largo 90, e sotto la fascia, 141 × 30."""
    p = Page(141, 124, '#f5c518')
    p.fill('main', [circle(70.5, 47, 46)])
    p.line('second', 2, [circle(70.5, 47, 40.6)], True)
    p.fill('#4aaee6', [free('M30.6 55C42 50 52 50 62 54C74 59 90 59 110.4 52C108 72 92 86.6 70.5 86.6C49 86.6 33 72 30.6 55Z')])
    p.put(F.tuna(), (69.5, 65), .68, -4)
    p.use('capolampo', (70.5, 31.6), .52, ink=WHITE)
    p.name(WHITE, 46, 36, 49, 13)
    p.put(F.ring_pull(), (70.5, 87), .46, 180)
    p.origin(0, 94)
    p.fill('second', [rect(-1, -1, 143, 3.6), rect(-1, 27, 143, 4)])
    p.name(WHITE, 46, 7.2, 49, 15.6)
    for x in (22, 119):
        p.put(F.tuna(), (x, 15), .42)
    return p


def jam():
    """Confettura, vasetto di vetro: il coperchio a quadretti, e sotto la fascia, 110 × 63, con l'etichetta di carta; davanti se ne vedono 70."""
    p = Page(110, 137, '#5b2f8a')
    with p.inside([rect(-1, -1, 112, 74)]):
        p.fill(WHITE, [rect(-1, -1, 112, 75)])
        for k in range(10):
            p.fill('#b99ad9', [rect(15 + 9 * k, -1, 4.5, 75)])
        for k in range(8):
            p.fill('#b99ad9', [rect(14, 2.5 + 9 * k, 82, 4.5)])
        p.fill('second', [rect(15 + 9 * i, 2.5 + 9 * k, 4.5, 4.5) for i in range(10) for k in range(8)])
    p.origin(0, 74)
    p.fill('#8f5cc4', [rect(5.4, -1, 3.4, 66)])
    p.fill('#9f72cf', [circle(13, 40, 2.4), circle(99, 16, 2), circle(102, 47, 2.8)])
    p.fill('#fffaf0', [rect(20, 4, 70, 56, 7)])
    p.line('second', 1, [rect(22.4, 6.4, 65.2, 51.2, 5)], True)
    p.put(M.moranda(), (55, 29.4), .76)
    p.fill('second', [rect(22.4, 33.4, 65.2, 10.6)])
    p.name(WHITE, 28, 35.8, 54, 5.9)
    p.put(F.berries(), (55, 50.4), .38)
    return p


def potato_chips():
    """Patatine, sacchetto: davanti 200 × 280, fianco 90."""
    p = Page(290, 280, '#2c8340')
    rays = [free(f'M100 150L{100 + math.cos(a - .075) * 330:.1f} {150 + math.sin(a - .075) * 330:.1f}L{100 + math.cos(a + .075) * 330:.1f} {150 + math.sin(a + .075) * 330:.1f}Z') for a in (math.tau * k / 20 for k in range(20))]
    with p.inside([rect(-1, -1, 202, 282)]):
        p.fill('#ffd94a', rays)
    p.fill('#eab30f', [rect(200, -1, 92, 282)])
    for y0, y1 in ((0, 13), (267, 280)):
        p.fill('second', [rect(-1, y0 - 1, 292, y1 - y0 + 2)])
        p.line('#1b5533', 1.2, [[(x, y0), ((x, y1),)] for x in range(3, 290, 6)])
    for x, y, paint in ((101.4, 78.2, '#8a1f30'), (100, 76, '#cf2e2b')):                  # non fino ai lati: lì il sacchetto gira, e le lettere si stringono
        p.use('crocandella', (x, y), .92, -4, ink=paint, edge=paint if paint != '#cf2e2b' else WHITE)
    with p.inside([rect(-1, 13, 292, 254)]):
        spots = P.spread(206, 62, (31, 17), 9, 34, (3, 2))
        for i, (x, y, turn) in enumerate(spots):
            p.use('chip-a' if i % 2 else 'chip-b', (x - 3, 196 + y), 1.12, turn)
        for i, (x, y, turn) in enumerate(((45, 172, -24), (148, 176, 18), (98, 182, 6), (176, 178, -30), (20, 184, 30))):
            p.use('chip-b' if i % 2 else 'chip-a', (x, y), 1.34, turn)
    p.fill('#1b5533', [free('M24 107.4C66 100 134 100 176 107.4V139.4C134 132 66 132 24 139.4Z')])
    p.fill('second', [free('M22 103.4C66 96 134 96 178 103.4V135.4C134 128 66 128 22 135.4Z')])
    p.name(WHITE, 36, 105, 128, 19.6)
    p.fill('#cf2e2b', [circle(156, 157, 15)])
    p.text('150 g', WHITE, 144, 153.4, 24, 7)
    p.origin(200, 0)
    p.use('table', (25, 60))
    p.use('barcode', (28, 110), 1.13)
    return p


def cereal():
    """Cereali, scatola: il sopra 200 × 60, poi davanti 200 × 280 e fianco 60."""
    p = Page(260, 340, '#1f58b5')
    p.fill('second', [rect(-1, -1, 202, 61)])
    p.use('bontalba', (100, 41), .94, ink='second', sun='#f5862b', rays='#ffd75e')
    p.origin(0, 60)
    rays = [free(f'M100 92L{100 + math.cos(a - .09) * 330:.1f} {92 + math.sin(a - .09) * 330:.1f}L{100 + math.cos(a + .09) * 330:.1f} {92 + math.sin(a + .09) * 330:.1f}Z') for a in (math.tau * k / 16 for k in range(16))]
    with p.inside([rect(-1, 0, 201, 281)]):
        p.fill('#ffe07a', rays)
    p.use('bontalba', (100, 64), 1.66, ink='second', sun='#f5862b', rays='#fff1b8')
    p.fill('second', [free('M-1 84C50 76 150 76 201 84V120C150 112 50 112 -1 120Z')])
    p.name(WHITE, 30, 85.4, 140, 21.4)
    with p.inside([rect(-1, 0, 201, 281)]):
        p.put(F.big_bowl(), (100, 200), 1.18)
        p.put(F.splash(), (58, 196), .92, -8)
        for i, (x, y, turn) in enumerate(P.spread(134, 15, (17, 7), 12, 40, (2, 1.5))):
            if abs(x - 66) < 64:
                p.use('flake-a' if i % 2 else 'flake-b', (34 + x, 190 + y), 1.06, turn)
        for i, (x, y, turn) in enumerate(((120, 158, 20), (144, 146, -30), (161, 167, 60), (132, 174, 0), (100, 168, 40), (112, 138, -14), (172, 142, 24), (84, 178, -50))):
            p.use('flake-b' if i % 2 else 'flake-a', (x, y), 1.34, turn)
        p.put(P.strawberry(), (157, 192), .98, 24)
        p.put(P.strawberry(), (134, 196), .8, -30)
    p.fill('#cf2e2b', [circle(26, 142, 18)])
    p.text('375 g', WHITE, 12, 138, 28, 8)
    p.origin(200, 60)
    p.fill('second', [rect(0, -1, 61, 282)])
    p.fill('main', [rect(0, 84, 61, 30)])
    p.use('table', (10, 130))
    p.use('barcode', (13, 176), 1.13)
    return p


def margherita(p, x, y, k):
    """Una pizza intera: la base e, sopra, ogni cosa al suo posto."""
    p.use('pizza', (x, y), k)
    for part, a, b, size, turn in F.margherita():
        p.use(part, (x + a * k, y + b * k), size * k, turn)


def frozen_pizza():
    """Pizza surgelata, scatola quadrata e piatta: il sopra 300 × 300, e sotto il fianco, 50, uguale su tutti e quattro i lati."""
    p = Page(300, 350, '#1f4f8f')
    with p.inside([rect(-1, -1, 302, 302)]):
        p.fill('#a81f22', [circle(188, 196, 150)])
        p.fill('#e9dcc4', [circle(188, 198, 134)])
        p.fill('#fbf3e1', [circle(188, 195, 133)])
        margherita(p, 188, 195, 1.22)
    p.fill('second', [free('M-1 -1H302V46C246 58 196 60 150 54C98 47 48 50 -1 66Z')])
    p.fill('#8fd0f2', [free('M-1 66C48 50 98 47 150 54C196 60 246 58 302 46V50C246 62 196 64 150 58C98 51 48 54 -1 70Z')])
    p.use('bracevera', (84, 40), 1.16, ink=WHITE)
    for x, y, r in ((24, 92, 11), (48, 84, 6.4), (28, 120, 7.4)):
        p.put(F.snowflake('#f7c9c5', r), (x, y))
    p.name(WHITE, 166, 12, 120, 30)
    p.fill('#f5c518', [circle(38, 262, 25)])
    p.text('400 g', '#8a1f30', 18, 256.6, 40, 11)
    p.origin(0, 300)
    p.fill('second', [rect(-1, 42, 302, 9)])
    p.use('bracevera', (64, 33), .86, ink=WHITE)
    p.name(WHITE, 122, 8.6, 106, 24, 'left')
    with p.inside([rect(228, -1, 62, 43)]):
        margherita(p, 258, 40, .44)
    return p


# i due vassoi, chiaro e scuro: il colore di sotto, il bordo, il fondo e la riga di luce
DARK, PALE = ('#2b2f33', '#363b40', '#2b2f33', '#454b51'), ('#e6ecee', '#f2f5f5', '#dbe3e6', '#ffffff')


def sticker(p, weight, x=32, ink='main'):
    """L'etichetta bianca incollata sulla pellicola, uguale su ogni vaschetta: la marca, il nome, il codice a barre e il peso."""
    p.fill(WHITE, [rect(x, 80, 96, 44, 3)])
    p.fill('main', [rect(x, 80, 96, 20, 3), rect(x, 88, 96, 12)])
    p.put(M.pratofranco(), (x + 32, 98), .62)
    p.name('#26292c', x + 5, 104, 86, 9.4, 'left')
    p.use('barcode', (x + 64, 82.4), .9)
    p.text(weight, ink, x + 5, 116.4, 26, 5.2, 'left')


def tray(second, film, floor, shine):
    """Una vaschetta vista da sopra, 220 × 150: il bordo sotto la pellicola, il fondo e una riga di luce."""
    p = Page(220, 150, second, film)
    p.fill(floor, [rect(15, 15, 190, 120, 14)])
    p.fill(shine, [rect(20, 19, 180, 3, 1.5)])
    return p


def steak():
    """Bistecca, vaschetta: tutto ciò che si vede da sopra, 220 × 150. La pellicola è tesa sul vassoio scuro; l'etichetta è incollata sopra."""
    p = tray(*DARK)
    p.put(F.rosemary(), (182, 62), .92, 24)
    p.put(F.rib_steak(), (112, 74), 1.12, -5)
    sticker(p, '350 g')
    return p


def chicken():
    """Pollo, vaschetta chiara: tre cosce in fila, con la pelle dorata."""
    p = tray(*PALE)
    for x, y, turn in ((70, 50, -58), (114, 52, -58), (158, 54, -58)):
        p.use('chicken-leg', (x + 4, y + 20), .98, turn)
    p.put(F.rosemary(), (196, 124), .8, -28)
    sticker(p, '900 g', ink='#8a6a06')
    return p


def burger_patties():
    """Hamburger, vaschetta scura: due dischi di carne, uno accanto all'altro."""
    p = tray(*DARK)
    for x, turn in ((63, 0), (157, 140)):
        p.use('patty', (x, 70), .98, turn)
    p.put(F.rosemary(), (110, 52), .7, 6)
    sticker(p, '400 g', 62)
    return p


def sausages():
    """Salsicce, vaschetta chiara: cinque salsicce di traverso, una accanto all'altra."""
    p = tray(*PALE)
    for k in range(5):
        p.use('sausage', (44 + 33 * k, 74), .88, 90 + (-3, 2, -2, 3, -2)[k])
    sticker(p, '500 g', 88)
    return p


def ground_beef():
    """Macinato, vaschetta chiara: il mattoncino a fili, come esce dal tritacarne."""
    p = tray(*PALE)
    p.put(C.mince(174, 104), (110, 75))
    sticker(p, '500 g', ink='#b8235a')
    return p


PACKS = {
    'burger-patties': burger_patties, 'canned-tuna': canned_tuna, 'cereal': cereal, 'chicken': chicken, 'frozen-pizza': frozen_pizza, 'ground-beef': ground_beef,
    'jam': jam, 'peeled-tomatoes': peeled_tomatoes, 'potato-chips': potato_chips, 'sausages': sausages, 'steak': steak,
}
