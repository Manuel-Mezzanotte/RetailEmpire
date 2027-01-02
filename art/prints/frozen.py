"""I surgelati e i gelati: che cosa è stampato su ognuno. Le stesse regole di packs.py; i disegni sono in cold.py.

Qui le misure sono quelle vere del prodotto, in millimetri: `k` le porta a quelle della forma, che è una per tutti e si rimpicciolisce."""
import math

from . import cold as C
from . import foods as F
from . import marks as M
from . import pictures as P
from .page import Page
from .pen import circle, free, rect

WHITE, CREAM = P.WHITE, P.CREAM

PARTS = {
    'brinaluna': M.brinaluna('ink', 'moon', 'frost'),
    'carrot-slice': C.carrot_slice(),
    'courgette-slice': C.courgette_slice(),
    'fry': F.fry(long=78),
    'ice-cone': C.ice_cone(),
    'ice-pop': C.ice_pop(),
    'lasagna': C.lasagna_slice(),
    'parsley': P.leaf(15, 11, '#3f9142', '#a9dc6c', -44) + P.leaf(15, 11, '#3f9142', '#a9dc6c', 44) + P.leaf(18, 12, '#5db552', '#c9e29a'),
    'prawn': C.prawn(),
    'raspberry': C.raspberry(),
    'veg-cube': C.veg_cube(),
}


def flakes(p, color, spots):
    """Qualche fiocco di neve: x, y e raggio. Dice «surgelato» senza una parola."""
    for x, y, r in spots:
        p.put(F.snowflake(color, r), (x, y))


def side(p, x, y, wide, tall):
    """Il fianco, in fondo: la tabella e il codice a barre. Dove comincia, e quanto è grande."""
    p.origin(x, y)
    p.use('table', (wide / 2 - 20 * .9, tall * .34), .9)
    p.use('barcode', (wide / 2 - 15, tall * .70))


def sunrays(p, x, y, n, half, color, long=330):
    p.fill(color, [free(f'M{x} {y}L{x + math.cos(a - half) * long:.1f} {y + math.sin(a - half) * long:.1f}L{x + math.cos(a + half) * long:.1f} {y + math.sin(a + half) * long:.1f}Z') for a in (math.tau * k / n for k in range(n))])


# ---------------------------------------------------------------- piatti pronti e verdure
def lasagna():
    """Lasagne, scatola quadrata e piatta: il sopra 240 × 240, e sotto il fianco, 40, uguale su tutti e quattro i lati."""
    p = Page(300, 350, '#1f4f8f', k=300 / 240)
    with p.inside([rect(-1, -1, 242, 242)]):
        p.fill('#c95a14', [circle(128, 158, 112)])
        p.fill('#c9d3d6', [circle(128, 161, 97, 78)])
        p.fill(WHITE, [circle(128, 157, 97, 78)])
        p.line('#dfe7e9', 2.4, [circle(128, 157, 82, 65)], True)
        p.use('lasagna', (126, 150), 1.06)
        p.use('basil', (96, 124), 1.5, -24)
    p.fill('second', [free('M-1 -1H242V38C196 48 156 49 120 44C78 38 38 41 -1 55Z')])
    p.fill('#8fd0f2', [free('M-1 55C38 41 78 38 120 44C156 49 196 48 242 38V42C196 52 156 53 120 48C78 42 38 45 -1 59Z')])
    p.use('bracevera', (62, 38.6), .86, ink=WHITE)
    p.name(WHITE, 122, 11, 108, 22)
    flakes(p, '#ffe3c2', ((20, 76, 9), (40, 69, 5.4), (22, 97, 6)))
    p.fill('#f5c518', [circle(31, 212, 21)])
    p.text('600 g', '#8a1f30', 14.6, 207.6, 33, 9)
    p.origin(0, 240)
    p.fill('second', [rect(-1, 33.6, 242, 8)])
    p.use('bracevera', (48, 28), .64, ink=WHITE)
    p.name(WHITE, 98, 7.4, 86, 19, 'left')
    with p.inside([rect(188, -1, 44, 34.6)]):
        p.use('lasagna', (211, 19), .30)
    return p


def minestrone():
    """Minestrone, busta gonfia: davanti 180 × 252, fianco 81. Le verdure a pezzi riempiono il fondo del sacchetto."""
    p = Page(290, 280, '#f5c518', k=200 / 180)
    p.fill('#1b5533', [rect(180, -1, 83, 254)])
    p.fill('#57a845', [free('M-1 96C50 78 130 78 181 96V253H-1Z')])
    p.use('solcampo', (90, 48), 1.06, ink=WHITE, sun='second')
    cubes = (('#ffa95c', '#f5862b', '#c9601a'), ('#fdf0c4', '#f0d894', '#cfae62'), ('#e3f0b4', '#a9cf6c', '#6b9a3a'))
    with p.inside([rect(-1, 20, 182, 219)]):
        for i, (x, y, turn) in enumerate(P.spread(184, 96, (23, 15), 11, 20, (3, 2))):
            bump = 126 + 14 * ((x - 90) / 90) ** 2 + y                    # il mucchio è più alto in mezzo
            kind = (i * 5 + int(x)) % 7
            if kind in (0, 3, 5):
                top, left, right = cubes[(0, 3, 5).index(kind)]
                p.use('veg-cube', (x, bump), 1.16, turn * .6, top=top, left=left, right=right)
            else:
                p.use(('', 'pea', 'carrot-slice', '', 'borlotto', '', 'courgette-slice')[kind], (x, bump), 1.3 if kind == 1 else 1, turn * .6)
    p.fill('#1b5533', [free('M9 70C60 60 120 60 171 70V102C120 92 60 92 9 102Z')])
    p.fill('second', [free('M7 66C60 56 120 56 173 66V98C120 88 60 88 7 98Z')])
    p.name('#1b5533', 20, 66.4, 140, 20)
    flakes(p, '#dff3cf', ((30, 32, 8), (149, 36, 9), (138, 23, 5)))
    p.fill(WHITE, [circle(139, 120, 14)])
    p.text('450 g', 'main', 128, 116.8, 22, 6.4)
    seams(p, 261, 252, '#1b5533', '#2c8340')
    side(p, 180, 0, 81, 252)
    return p


def seams(p, wide, tall, paper, line):
    """Le due saldature di una busta: una in alto e una in basso."""
    for y0, y1 in ((0, 13), (tall - 13, tall)):
        p.fill(paper, [rect(-1, y0 - 1, wide + 2, y1 - y0 + 2)])
        p.line(line, 1.2, [[(x, y0), ((x, y1),)] for x in range(3, wide, 6)])


def oven_fries():
    """Patatine da forno, busta gonfia: davanti 200 × 280, fianco 90. Un mucchio di bastoncini dorati sul blu: non è il sacchetto delle patatine da sgranocchiare."""
    p = Page(290, 280, '#1f58b5')
    p.fill('#dba914', [rect(200, -1, 92, 282)])
    with p.inside([rect(-1, 12, 202, 256)]):
        p.fill('second', [circle(100, 214, 118)])
        p.fill('#3f7fd6', [circle(100, 222, 104)])
        p.fill('#c98a1a', [free('M-1 246C40 226 160 226 201 246V270H-1Z')])        # in fondo al mucchio, fra una patatina e l'altra, c'è ombra
        for i, (x, y, turn) in enumerate(((28, 282, -36), (176, 284, 38), (52, 266, -20), (150, 266, 24), (8, 262, 62), (194, 262, -60), (100, 262, 4), (76, 270, -48), (126, 272, 50), (36, 246, 30), (166, 246, -32), (88, 250, 22), (114, 250, -26), (60, 256, 8), (140, 258, -6),
                                          (98, 284, -78), (60, 290, 74), (146, 292, -70), (24, 292, 48), (180, 296, -44), (104, 276, 34), (88, 292, -14), (122, 294, 12), (48, 298, -4), (160, 300, 6), (12, 300, 30), (70, 306, 24), (132, 306, -26), (190, 306, -16), (104, 308, 2), (34, 306, -30))):
            p.use('fry', (x, y), 1.3, turn)
    p.use('solcampo', (100, 54), 1.24, ink='second', sun='#cf2e2b')
    p.fill('#173a7a', [free('M10 76C60 66 140 66 190 76V118C140 108 60 108 10 118Z')])
    p.fill('second', [free('M8 72C60 62 140 62 192 72V114C140 104 60 104 8 114Z')])
    p.full(WHITE, 24, 70.6, 152, 32)
    flakes(p, '#8a6a06', ((32, 36, 8), (167, 40, 9), (156, 24, 5)))
    p.fill('#cf2e2b', [circle(155, 138, 17)])
    p.text('750 g', WHITE, 142, 134, 26, 8)
    seams(p, 290, 280, 'second', '#173a7a')
    side(p, 200, 0, 90, 280)
    return p


# ---------------------------------------------------------------- pesce
def waves(p, wide, y, color, step=30, tall=7, deep=300):
    """Il mare: una fascia con il bordo a onde, da `y` in giù."""
    line = f'M-1 {y}' + ''.join(f'Q{x + step / 4:.1f} {y - tall} {x + step / 2:.1f} {y}Q{x + step * 3 / 4:.1f} {y + tall} {x + step:.1f} {y}' for x in range(-1, int(wide) + step, step))
    p.fill(color, [free(f'{line}V{y + deep}H-1Z')])


def fish_sticks():
    """Bastoncini di pesce, scatola: il sopra 150 × 45, poi davanti 150 × 210 e fianco 45."""
    p = Page(260, 340, '#f5c518', k=200 / 150)
    p.fill('second', [rect(-1, 41, 152, 5)])
    p.use('capolampo', (75, 37), .88, ink=WHITE)
    p.origin(0, 45)
    with p.inside([rect(-1, 0, 151, 211)]):
        waves(p, 150, 92, '#3f86dc')
        waves(p, 150, 112, '#8fd0f2')
        p.fill('#c3d5de', [circle(75, 160, 68, 40)])
        p.fill(WHITE, [circle(75, 156, 68, 40)])
        p.put(F.citrus('#f5c518', '#fffbe0', '#ffe25a', '#fff6b0', 17), (122, 128), 1, 12)
        for x, y, turn, seed, cut in ((62, 140, -7, 1, False), (88, 154, 5, 2, False), (66, 172, -4, 3, True)):
            p.put(C.fish_stick(seed, cut), (x, y), 1.06, turn)
        p.use('parsley', (127, 180), 1.2, 20)
    p.use('capolampo', (75, 48), 1.18, ink=WHITE)
    p.fill('#173a7a', [rect(-1, 58, 152, 34)])
    p.fill('second', [rect(-1, 55, 152, 34)])
    p.full('main', 9, 59, 132, 26)
    flakes(p, '#8fd0f2', ((18, 20, 8), (132, 22, 9), (121, 9, 4.6)))
    p.fill('#cf2e2b', [circle(24, 192, 14.6)])
    p.text('300 g', WHITE, 12.6, 188.6, 23, 6.8)
    p.origin(150, 45)
    p.fill('#173a7a', [rect(0, -1, 46, 212)])
    side(p, 150, 45, 45, 210)
    return p


def cod():
    """Merluzzo, scatola: il sopra 150 × 45, poi davanti 150 × 210 e fianco 45. Il pesce intero in alto e i filetti nel piatto blu."""
    p = Page(260, 340, '#173a7a', k=200 / 150)
    p.fill('second', [rect(-1, -1, 152, 46)])
    p.use('capolampo', (75, 38), .88, ink=WHITE)
    p.origin(0, 45)
    with p.inside([rect(-1, 0, 151, 211)]):
        p.fill('#d8f0fb', [rect(-1, -1, 152, 54)])
        waves(p, 150, 54, 'main', deep=12)
        p.fill('#122e62', [circle(75, 166, 69, 40)])
        p.fill('#2a5fae', [circle(75, 162, 69, 40)])
        p.line('#6fa8e0', 1.6, [circle(75, 162, 60, 33)], True)
        p.put(F.citrus('#f5c518', '#fffbe0', '#ffe25a', '#fff6b0', 17), (30, 148), 1, 12)
        p.put(C.fillet(), (84, 148), .92, -6)
        p.put(C.fillet(), (72, 173), .98, 4)
        p.use('parsley', (122, 186), 1.24, 30)
    p.use('capolampo', (75, 43), 1.04, ink='second')
    p.put(C.cod_fish(), (75, 72), 1.16)
    p.fill('second', [rect(-1, 91, 152, 28)])
    p.fill(WHITE, [rect(-1, 89.4, 152, 1.8), rect(-1, 118.6, 152, 1.8)])
    p.name(WHITE, 12, 96, 126, 18)
    p.fill('#f5c518', [circle(127, 197, 13.6)])
    p.text('400 g', 'second', 116.4, 193.8, 21.4, 6.4)
    p.origin(150, 45)
    p.fill('second', [rect(0, -1, 46, 212)])
    side(p, 150, 45, 45, 210)
    return p


def shrimp():
    """Gamberi, busta gonfia: davanti 160 × 224, fianco 72. Un mucchio di gamberi sgusciati nel blu del mare."""
    p = Page(290, 280, '#173a7a', k=200 / 160)
    p.fill('#d9688f', [rect(160, -1, 74, 226)])
    with p.inside([rect(-1, 10, 162, 204)]):
        waves(p, 160, 104, '#8fd0f2')
        waves(p, 160, 118, '#2a5fae')
        for x, y, k, turn in ((34, 142, 1.06, 10), (80, 134, 1.1, -24), (126, 142, 1.06, 36), (14, 170, 1.06, -40), (58, 166, 1.16, 60), (104, 166, 1.16, -8), (148, 172, 1.06, 20), (34, 196, 1.1, 0), (82, 196, 1.16, 28), (128, 198, 1.1, -36)):
            p.use('prawn', (x, y), k, turn)
    p.use('capolampo', (80, 53), 1.02, ink='second')
    p.fill(WHITE, [free('M7 60C50 52 110 52 153 60V90C110 82 50 82 7 90Z')])
    p.fill('second', [free('M7 62C50 54 110 54 153 62V88C110 80 50 80 7 88Z')])
    p.name(WHITE, 22, 60.6, 116, 17)
    flakes(p, WHITE, ((25, 36, 7.4), (134, 39, 8), (126, 25, 4.6)))
    p.fill('#f5c518', [circle(124, 104, 12.6)])
    p.text('300 g', 'second', 114.4, 101, 19.4, 6)
    seams(p, 232, 224, 'second', '#3a62ad')
    side(p, 160, 0, 72, 224)
    return p


# ---------------------------------------------------------------- gelati
def ice_cream_cones():
    """Coni gelato, scatola: il sopra 180 × 54, poi davanti 180 × 252 e fianco 54."""
    p = Page(260, 340, '#f7ebc8', k=200 / 180)
    p.fill('second', [rect(-1, -1, 182, 55)])
    p.use('brinaluna', (90, 45), 1.06, ink='main', moon='#f5862b', frost='#c9a06a')
    p.origin(0, 54)
    with p.inside([rect(-1, 0, 181, 253)]):
        sunrays(p, 90, 166, 18, .087, '#8b5935')
        p.fill('second', [circle(90, 172, 72)])
        p.fill('#fffaf0', [circle(90, 172, 64)])
        p.use('ice-cone', (50, 170), 1.12, -17)
        p.put(C.ice_cone('#ffd3de', '#e59ab0', '#c2264f', '#ff86a6', nut='#fff3d6'), (132, 172), 1.12, 17)
        p.use('ice-cone', (91, 162), 1.24)
        for x, y, turn in ((24, 232, -20), (158, 234, 30), (42, 242, 50)):
            p.put(HAZELNUT, (x, y), .9, turn)
    p.use('brinaluna', (90, 55), 1.32, ink='second', moon='#ffb84d', frost='#d9b98c')
    p.fill('#4a2a17', [free('M-1 64C50 58 130 58 181 64V92C130 86 50 86 -1 92Z')])
    p.fill('#f5862b', [free('M-1 61C50 55 130 55 181 61V88C130 82 50 82 -1 88Z')])
    p.name(WHITE, 18, 61.6, 144, 18)
    p.fill('#f5862b', [circle(158, 112, 14.6)])
    p.text('× 6', WHITE, 147, 107.4, 22, 9.4)
    p.origin(180, 54)
    p.fill('#5d3218', [rect(0, -1, 55, 254)])
    side(p, 180, 54, 54, 252)
    return p


HAZELNUT = [('#7a431c', [circle(.3, 1.2, 11.6, 12)]), ('#b06a34', [circle(0, 0, 11.4, 11.8)]), ('#e2c096', [free('M-10.4 -4.6C-7 -12.6 7 -12.6 10.4 -4.6C5 -1.8 -5 -1.8 -10.4 -4.6Z')]), ('#d99a62', [free('M-8 1C-8 4 -6 7 -3.6 8.6'), free('M-3.4 0C-3.4 4 -2.4 6 -1 8')], 1.3)]


def sorbet():
    """Sorbetto al lampone, vaschetta: il coperchio 168 × 120, poi davanti 168 × 62 e fianco 120."""
    p = Page(240, 152, '#a3143d', k=140 / 168)
    p.fill('#fbd3e0', [rect(5, 5, 158, 110, 20)])
    p.put(C.sorbet_ball(), (48, 76), 1.04)
    p.put(C.sorbet_ball(), (122, 78), 1.04)
    p.put(C.sorbet_ball('#f8a3bd', '#dd6f93', '#ffdbe6'), (85, 82), 1.12)
    for x, y, k, turn in ((27, 100, .9, -24), (142, 101, .9, 20), (105, 104, .8, -50), (62, 105, .8, 40)):
        p.use('raspberry', (x, y), k, turn)
    p.use('basil', (86, 57), .8, 8)
    p.use('brinaluna', (62, 38), .86, ink='second', moon='#f5862b', frost='main')
    p.fill('second', [rect(100, 14, 58, 17, 8.5)])
    p.name(WHITE, 105, 18, 48, 9)
    p.origin(0, 120)
    p.fill('#fbd3e0', [free('M-1 46C30 38 60 52 90 46C120 40 140 50 169 45V63H-1Z')])
    p.use('brinaluna', (42, 34), .76, ink='second', moon='#ffd75e', frost=WHITE)
    p.fill('second', [rect(80, 14, 78, 23, 11)])
    p.name(WHITE, 87, 19.4, 64, 12)
    for x, k, turn in ((96, .6, -10), (112, .66, 14), (128, .6, 40), (30, .5, 20)):
        p.use('raspberry', (x, 49), k, turn)
    p.text('500 g', 'second', 46, 50, 24, 6)
    p.origin(168, 120)
    p.fill('#fbd3e0', [free('M1 45C30 50 50 40 78 46C100 51 110 48 121 46V63H1Z')])
    p.use('table', (16, 17), .9)
    p.use('barcode', (68, 21), 1.1)
    return p


def ice_pops():
    """Ghiaccioli, scatola: il sopra 170 × 51, poi davanti 170 × 238 e fianco 51. Cinque gusti a ventaglio."""
    p = Page(260, 340, '#1f58b5', k=200 / 170)
    p.fill('second', [rect(-1, -1, 172, 52)])
    p.use('brinaluna', (85, 43), 1.02, ink=WHITE, moon='#ffd75e', frost='#8fd0f2')
    p.origin(0, 51)
    tastes = (('#cf2e2b', '#9c1f1d', '#ff7d6b'), ('#3fae4c', '#2a7d37', '#a8e08a'), ('#f0467f', '#b8235a', '#ff9dbd'), ('#8a4fc4', '#62329a', '#c69cf0'), ('#ffd23f', '#d9a010', '#fff3a0'))
    with p.inside([rect(-1, 0, 171, 239)]):
        sunrays(p, 85, 240, 26, .06, '#ffa64a', 300)
        p.fill('#bfe3f2', [circle(85, 168, 76)])
        p.fill('#eaf7fd', [circle(85, 168, 68)])
        for i, (x, y, turn) in enumerate(((33, 176, -40), (137, 176, 40), (57, 162, -20), (113, 162, 20), (85, 156, 0))):
            body, dark, light = tastes[i]
            p.use('ice-pop', (x, y), 1.06, turn, body=body, dark=dark, light=light)
    p.use('brinaluna', (85, 53), 1.26, ink=WHITE, moon='#fff3a0', frost=WHITE)
    p.fill('#173a7a', [free('M-1 62C48 56 122 56 171 62V88C122 82 48 82 -1 88Z')])
    p.fill('second', [free('M-1 59C48 53 122 53 171 59V85C122 79 48 79 -1 85Z')])
    p.name(WHITE, 16, 59, 138, 17.6)
    p.fill('#cf2e2b', [circle(150, 219, 14)])
    p.text('× 10', WHITE, 138.8, 215, 22.4, 8)
    p.origin(170, 51)
    p.fill('#d96a14', [rect(0, -1, 52, 240)])
    side(p, 170, 51, 51, 238)
    return p


PACKS = {
    'cod': cod, 'fish-sticks': fish_sticks, 'ice-cream-cones': ice_cream_cones, 'ice-pops': ice_pops, 'lasagna': lasagna, 'minestrone': minestrone,
    'oven-fries': oven_fries, 'shrimp': shrimp, 'sorbet': sorbet,
}
