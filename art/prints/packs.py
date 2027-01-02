"""Che cosa è stampato su ogni confezione. Una funzione per prodotto: ridà il foglio, in millimetri (docs/tecnica/modelli.md, 7).

Il foglio di un pacco è il davanti e, accanto, il fianco: girando intorno si ripete due volte, quindi il dietro è uguale al davanti.
Se si vede anche il sopra, sta in cima al foglio. Quanto è grande lo decide la forma (art/shapes/packages.py).
"""
from . import breakfast, canned, drinks, frozen, meals, snacks
from . import marks as M
from . import pictures as P
from .page import Page, steps
from .pen import circle, free, rect

NAVY, INK, WHITE, CREAM = '#173a7a', '#2b3437', '#ffffff', P.CREAM

# i disegni che servono a più confezioni, o tante volte sulla stessa: i nomi al posto dei colori li decide chi li usa
PARTS = {
    'allegrano': M.allegrano(),
    'barcode': P.barcode(),
    'biancaperla': M.biancaperla('ink', 'pearl', 'shade', 'ink'),
    'collefronda': M.collefronda('ink', 'green', 'light'),
    'cow': P.cow(),
    'dolcemare': M.dolcemare('ink', 'wave', 'star'),
    'grains': P.grains(),
    'malgabella': M.malgabella('ink', 'rock'),
    'malgabella-edge': M.malgabella('ink', 'rock', 'edge'),
    'mountains': P.mountains('rock', 'shade'),
    'nuvoli': M.nuvoli('ink', 'puff', 'shade'),
    'penna': P.penna(),
    'piumetta': M.piumetta('ink', 'plume', 'vein'),
    'sfoglianna': M.sfoglianna('ink'),
    'strawberry': P.strawberry(),
    'table': P.table(),
    'tortellino': P.tortellino(),
    'ventoro': M.ventoro('ink', 'wheat'),
}


def crimps(p, wide, y0, y1, paper, line, step=4):
    """Una saldatura: una striscia più chiara con le sue righe."""
    p.fill(paper, [rect(-1, y0 - 1, wide + 2, y1 - y0 + 1)])
    p.line(line, .9, [[(x, y0), ((x, y1),)] for x in range(2, wide, step)])


def back(p, x, y, table, bars, **mark):
    """Il fianco: la tabella, il codice a barre e, se c'è, il marchio piccolo. x, y: dove comincia il fianco; poi a che altezza stanno."""
    p.origin(x, y)
    p.use('table', (15, table))
    p.use('barcode', (18, bars), 1.13)
    if mark:
        p.use(mark.pop('name'), mark.pop('at'), mark.pop('k'), **mark)


# ---------------------------------------------------------------- dispensa
def spaghetti():
    """Spaghetti, pacco lungo e sdraiato: sopra 280 × 80, davanti 50. Il davanti è ciò che si vede sullo scaffale."""
    p = Page(280, 130, '#f5c518')
    for x in (-1, 263):                                                     # le due saldature in testa
        p.fill('#4f7fcc', [rect(x, -1, 18, 132)])
        p.line('#2a5fae', .9, [[(x + 3 + 4 * k, -1), ((x + 3 + 4 * k, 131),)] for k in range(4)])
    p.fill(WHITE, [free('M130 7H230C234 7 236 9 236 13V67C236 71 234 73 230 73H118C129 60 111 46 120 31C126 22 124 14 130 7Z')])
    with p.inside([free('M131.4 9H230C232.6 9 234 10.4 234 13V67C234 69.6 232.6 71 230 71H121.6C131 59 113.4 46 122 31.6C128 22 126.4 15 131.4 9Z')]):
        p.put(P.strands(126, 66), (112, 7))
    p.use('allegrano', (82, 32), .72)
    p.name(WHITE, 48, 50, 68, 13)
    p.fill('second', [circle(221, 59, 10.5)])
    p.text('1 kg', NAVY, 212, 56, 18, 6)
    p.origin(0, 80)
    p.fill(NAVY, [rect(18, 43.5, 244, 8)])
    p.use('allegrano', (68, 25), .5)
    p.name(WHITE, 96, 12.5, 82, 15, 'left')
    p.text('1 kg', 'second', 96, 32, 20, 5.6, 'left')
    p.fill(WHITE, [free('M188 6H232C234.6 6 236 7.4 236 10V33C236 35.6 234.6 37 232 37H182C189 29 178 17 188 6Z')])
    with p.inside([free('M189 7.8H232C233.6 7.8 234.4 8.6 234.4 10V33C234.4 34.4 233.6 35.2 232 35.2H185.4C191.4 27 180.4 18 189 7.8Z')]):
        p.put(P.strands(60, 32), (178, 6))
    return p


def penne():
    """Penne, sacchetto con la saldatura in alto: 100 × 70 × 180."""
    p = Page(170, 180, '#f5c518')
    p.fill('#2f93cf', [rect(100, -1, 70, 182)])                             # il soffietto è più scuro: è dentro la piega
    crimps(p, 170, 0, 12, '#cfe9f8', '#8cc7ea')
    p.use('allegrano', (50, 55), .78)
    p.name(NAVY, 14, 76, 72, 15.5)
    p.fill(WHITE, [free('M8 110C23 97.6 37 97.8 51 103.6C66 110 78 109.6 92 101V151C92 155.6 89.4 158 85 158H15C10.6 158 8 155.6 8 151Z')])
    with p.inside([free('M10 111C24 100 37 100 50 106C66 113 78 112 90 104.4V150C90 154 88 156 84 156H16C12 156 10 154 10 150Z')]):
        p.fill('#a9651a', [rect(8, 98, 84, 60)])
        for x, y, turn in P.spread(84, 54, (23, 9)):
            p.use('penna', (8 + x, 103 + y), .68, turn)
    p.fill(NAVY, [rect(-1, 162, 172, 20)])
    p.text('500 g', WHITE, 18, 165.4, 24, 6.4, 'left')
    back(p, 100, 0, 32, 132, name='allegrano', at=(35, 112), k=.54)
    return p


def rice():
    """Riso, mattoncino sottovuoto: 100 × 70 × 180. La pellicola è trasparente, con l'etichetta davanti e sopra."""
    p = Page(170, 216, '#f5c518', '#e2d3a8')
    with p.tiles(30, 30, 6, 8):
        p.use('grains')
    p.fill('main', [rect(9, -1, 82, 194, 4)])
    p.fill('#1f6a30', [rect(9, 24, 82, 3), rect(9, 14, 82, 1.2)])          # la piega in cima
    p.origin(0, 40)
    p.use('ventoro', (50, 53), 1.02, ink=WHITE, wheat='#f5c518')
    p.fill('second', [rect(9, 60, 82, 27)])
    p.name('#1b5533', 15, 64, 70, 19)
    p.put(P.bowl(), (50, 113), 1.12)
    p.text('1 kg', WHITE, 15, 141, 16, 5, 'left')
    p.origin(100, 40)
    p.use('table', (17, 60), .9)
    p.use('barcode', (18, 96), 1.13)
    return p


def paper_top(p, dark, light, line):
    """La cima di un pacco di carta: ripiegata e incollata, con un triangolo per parte."""
    p.fill(dark, [free('M0 0L30 20L0 40Z'), free('M100 0L70 20L100 40Z')])
    p.fill(light, [rect(-1, 13.5, 102, 13)])
    p.fill(line, [rect(-1, 26.5, 102, 1.6)])


def flour():
    """Farina, pacco di carta: 100 × 70 × 180, il sopra in cima al foglio."""
    p = Page(170, 216, '#23509a')
    paper_top(p, '#cbb086', '#e9d5b2', '#bfa275')
    p.origin(0, 40)
    p.fill(CREAM, [free('M-1 99C14 87 32 87 50 95C70 104 86 103 100 95C118 86 150 89 171 99V110H-1Z')])
    p.fill('second', [free('M-1 104C14 92 32 92 50 100C70 109 86 108 100 100C118 91 150 94 171 104V177H-1Z')])
    p.use('ventoro', (50, 75), 1.14, ink=NAVY, wheat='#c27f1c')
    p.name(WHITE, 12, 111, 57, 12.5, 'left')
    p.fill(WHITE, [circle(80, 106, 12)])
    p.text('00', 'second', 71, 100.6, 18, 10.6)
    p.put(P.ear(6, '#f5c85a', '#d39a2c', 24), (86, 178), 1.0, 10)
    p.put(P.heap(wide=84, tall=33), (42, 177))
    p.put(P.scoop(), (45, 151), .78, -28)
    p.fill('#fffdf6', [free('M10 177C16 166 24 163 33 162C42 161 47 167 56 169C64 171 70 173 74 177Z')])
    p.text('1 kg', WHITE, 12, 128.5, 18, 5.6, 'left')
    back(p, 100, 40, 34, 142, name='ventoro', at=(35, 133), k=.52, ink=WHITE, wheat='#f5c85a')
    return p


def sugar():
    """Zucchero, pacco di carta bianca come la farina, con una fascia rosa e le zollette."""
    p = Page(170, 216, '#a3195b', '#fdf8f4')
    paper_top(p, '#e6dad6', WHITE, '#d9c7c6')
    p.origin(0, 40)
    p.use('dolcemare', (50, 38), 1.12, ink='second', wave='main', star='#f7a13b')
    p.fill('main', [free('M-1 72C16 62 33 62 50 68C68 74 84 74 100 67C118 60 148 62 171 72V177H-1Z')])
    p.fill('second', [rect(-1, 82, 172, 25)])
    p.name(WHITE, 9, 87, 82, 15)
    p.put(P.cubes(s=13), (32, 166), 1)
    p.put(P.spoon(), (62, 130), .84, -16)
    p.text('1 kg', 'second', 68, 158, 22, 7)
    back(p, 100, 40, 24, 144, name='dolcemare', at=(35, 128), k=.68, ink='second', wave=WHITE, star='#f7a13b')
    return p


def salt():
    """Sale, scatola di cartoncino: 100 × 60 × 140 sul foglio. Le saline, con il cielo chiaro e il mare."""
    p = Page(160, 200, '#1f6fb5')
    p.fill('second', [rect(-1, -1, 102, 61)])                               # il coperchio
    p.line('#5a9bd4', 1.2, [[(0, 46), ((100, 46),)]])
    p.use('dolcemare', (50, 27), .92, ink=WHITE, wave='#8fd0f2', star='#f7a13b')
    p.origin(0, 60)
    p.use('dolcemare', (50, 30), 1.06, ink='#1f4f8f', wave='#4aaee6', star='#f0834d')
    p.fill('second', [rect(-1, 47, 162, 27)])
    p.name(WHITE, 14, 51.5, 72, 18)
    p.fill('#cfeaf8', [rect(-1, 74, 162, 68)])
    p.fill('#ffe08a', [circle(82, 89, 8.5)])
    p.put(P.saltworks(wide=162), (-1, 116))
    p.text('1 kg', WHITE, 8, 128, 22, 7, 'left')
    p.origin(100, 60)
    p.fill('main', [rect(0, 74, 62, 68)])
    p.use('table', (10, 80))
    p.use('barcode', (13, 117), 1.13)
    return p


def olive_oil():
    """Olio d'oliva, bottiglia quadrata: davanti 70 e fianco 70, dal fondo alle spalle 180. Il vetro è verde, l'etichetta chiara."""
    p = Page(140, 180, '#d9a92e')
    for x in (0, 70):                                                       # il vetro: più scuro in mezzo, con una luce lungo lo spigolo
        p.fill('#1d5f2d', [rect(x + 12, -1, 58, 182)])
        p.fill('#5fb070', [rect(x + 4, 6, 3.4, 160, 1.7)])
    p.fill(CREAM, [rect(9, 24, 52, 140, 2.5)])
    p.line('second', 1.2, [[(12, 27), ((58, 27),), ((58, 161),), ((12, 161),)]], True)
    p.use('collefronda', (35, 71), .92, ink='#2f4a22', green='#6d8b34', light='#a9bf63')
    p.put(P.olives(), (33.8, 92), .62)
    p.fill('main', [rect(9, 110, 52, 20)])
    p.name(WHITE, 13, 114, 44, 12, 'center', 'narrow')
    p.put(P.drop(), (25, 156.5), .86)
    p.text('1 L', '#2f4a22', 36, 142, 20, 9)
    p.origin(70, 0)
    p.fill(CREAM, [rect(12, 60, 46, 80, 2.5)])
    p.use('table', (17, 66), .9)
    p.use('barcode', (20, 109), 1)
    return p


def vinegar():
    """Aceto, etichetta di una bottiglia tonda: mezzo giro è 110 × 144, e davanti se ne vedono 70."""
    p = Page(110, 144, '#e8b53a', CREAM)
    p.fill('second', [rect(-1, 4, 112, 2.2), rect(-1, 137.6, 112, 2.2)])
    p.use('collefronda', (55, 53), 1.04, ink='#5b1530', green='#6d8b34', light='#a9bf63')
    p.fill('main', [rect(-1, 60, 112, 23)])
    p.name(WHITE, 24, 64.5, 62, 14)
    p.put(P.grapes(), (55, 111), .98)
    p.text('1 L', '#5b1530', 74, 126, 14, 6)
    return p


def polenta():
    """Polenta, sacchetto trasparente con il cartoncino in cima: 100 × 70 × 180. Dietro l'etichetta si vede la farina gialla."""
    p = Page(170, 180, '#d95a1a')
    grain = [(x + 2, y + 2) for x, y, _ in P.spread(24, 24, (4, 4), 5, 0, (1.4, 1.4))]
    with p.tiles(28, 28, 7, 6):                                             # la grana della farina
        p.dots('#e2a911', grain[::2], .9)
        p.dots('#ffe27a', grain[1::2], .8)
    p.fill('second', [rect(-1, -1, 172, 43)])
    p.fill('#b8460f', [rect(-1, 39, 172, 3.4)])
    p.dots('#b8460f', [(24, 7), (76, 7)], 1.7)                              # i due punti metallici
    p.use('ventoro', (50, 35), .64, ink=WHITE, wheat='#ffd75e')
    p.fill(CREAM, [rect(10, 56, 80, 110, 6)])
    p.fill('second', [rect(10, 62, 80, 24)])
    p.name(WHITE, 17, 67.3, 66, 13.6)
    p.put(P.corn(), (50, 156), 1.0)
    p.text('1 kg', '#b8460f', 17, 155, 18, 6, 'left')
    p.origin(100, 0)
    p.fill(CREAM, [rect(10, 60, 50, 74, 4)])
    p.use('table', (15, 66))
    p.use('barcode', (18, 110), 1.13)
    return p


def couscous():
    """Couscous, busta che sta in piedi: 140 × 42 × 196. Un arco chiaro, con il piatto dentro."""
    p = Page(182, 196, '#a8391a')
    p.fill('second', [rect(-1, -1, 184, 76)])
    p.line('#c65a35', 1.2, [[(-1, 7), ((183, 7),)]])                         # dove si strappa
    p.use('ventoro', (70, 63), 1.02, ink=WHITE, wheat='#ffc56b')
    p.fill('#ffc56b', [free(f'M{x} 76Q{x + 5} 84 {x + 10} 76Z') for x in range(-4, 184, 10)])
    p.fill(CREAM, [free('M22 173V122C22 104 32 98 42 95C52 92 62 90 70 84C78 90 88 92 98 95C108 98 118 104 118 122V173Z')])
    p.line('#ffc56b', 2, [free('M26 173V123C26 107 35 101.6 44 98.8C53 96 62 94 70 89C78 94 87 96 96 98.8C105 101.6 114 107 114 123V173')])
    p.put(P.couscous(), (70, 146), 1.22)
    p.fill('second', [rect(-1, 166, 184, 31)])
    p.name(WHITE, 20, 172, 74, 12.6, 'left')
    p.text('500 g', '#ffc56b', 98, 173.6, 22, 9, 'right')
    return p


# ---------------------------------------------------------------- frigo
def fresh_milk():
    """Latte fresco, etichetta della bottiglia: mezzo giro è 119 × 142, e davanti se ne vedono 76."""
    p = Page(119, 142, '#1f58b5')
    p.use('malgabella', (59.5, 40), .84, ink=WHITE, rock='#8fb4e0')
    p.fill(WHITE, [rect(25.5, 50, 68, 22, 11)])
    p.name('main', 32, 54.5, 55, 13)
    meadow(p, 121, '#a4d35e', '#6fae3c', '#8fb4e0', '#6b95cc')
    p.use('cow', (59.5, 112), 1.16)
    p.text('1 L', NAVY, 84, 128, 14, 7.5)
    return p


def lactose_free_milk():
    """Latte senza lattosio: la stessa bottiglia, verde chiaro, con il bicchiere e il cuore al posto della mucca."""
    p = Page(119, 142, '#1b5533')
    p.use('malgabella', (59.5, 40), .84, ink='second', rock='#6fae3c')
    p.fill(WHITE, [rect(23.5, 47.5, 72, 26, 11)])
    p.full('second', 29, 51, 61, 19, 'center', 'narrow')
    meadow(p, 121, '#5da53c', '#3f8f38', '#7fbf45', '#62a63a')
    p.put(P.heart('#e8456b'), (81, 101), 1.15, 10)
    p.put(P.glass('#3f8f38'), (54, 134), 1.2)
    p.text('1 L', WHITE, 84, 128, 14, 7.5)
    return p


def meadow(p, y, grass, dark, rock, shade):
    """Il fondo del latte: monti, prato e margherite. y: dove comincia il prato."""
    p.use('mountains', (-3, y - 1), 1.05, rock=rock, shade=shade)
    p.fill(dark, [free(f'M-1 {y - 3}C20 {y - 13} 40 {y - 12} 60 {y - 7}C82 {y - 2} 100 {y - 4} 120 {y - 11}V143H-1Z')])
    p.fill(grass, [free(f'M-1 {y + 3}C22 {y - 6} 44 {y - 5} 62 {y - 1}C84 {y + 4} 102 {y + 3} 120 {y - 3}V143H-1Z')])
    daisies = [(x, y + dy) for x, dy in ((9, 8), (21, 14), (35, 6), (103, 6), (112, 14))]
    p.dots(WHITE, [(x + a, z + b) for x, z in daisies for a, b in ((1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5))], 1.25)
    p.dots('#f5c518', daisies, 1.1)


def yogurt():
    """Yogurt, vasetto con la stagnola: sopra un tondo largo 70, sotto la fascia, mezzo giro è 110 × 58."""
    p = Page(110, 132, '#d8286b', WHITE)
    p.fill('main', [rect(-1, -1, 112, 75)])
    p.fill('#ffd3e2', [circle(55, 37, 31)])
    p.use('nuvoli', (55, 30), .62, ink='#1f58b5', puff=WHITE, shade='main')
    p.use('strawberry', (47, 55), .56, -16)
    p.use('strawberry', (63, 56), .5, 18)
    p.origin(0, 74)
    p.fill('main', [free('M-1 32C14 25 32 25 48 31C66 38 88 38 111 29V60H-1Z')])
    p.use('nuvoli', (55, 16.5), .62, ink='#1f58b5', puff='#e3f1fb', shade='#a9cfea')
    p.use('strawberry', (31, 42), .62, -14)
    p.use('strawberry', (80, 41), .56, 16)
    p.name(WHITE, 40, 37, 32, 9)
    return p


def butter():
    """Burro, panetto incartato e sdraiato: sopra 91 × 66, davanti 42. Il davanti continua sotto il sopra."""
    p = Page(91, 108, '#1f58b5')
    p.fill('#ffe58a', [free('M-1 -1H93V22C76 14 62 16 48 24C32 33 14 32 -1 24Z')])
    p.use('malgabella-edge', (43, 26), .92, ink='second', rock='second', edge=WHITE)
    p.name('second', 6, 38, 42, 15, 'left')
    p.put(P.curl('#fff3c4', '#ffffff', '#e0a02a'), (71, 47), .9, -6)
    p.text('250 g', 'second', 6, 57, 18, 4.8, 'left')
    p.origin(0, 66)
    p.fill('#ffe58a', [free('M-1 43V29C14 23 30 25 46 31C62 37 78 37 93 29V43Z')])
    p.fill('second', [rect(-1, 38, 94, 6)])
    p.name('second', 6, 11, 50, 16, 'left')
    p.put(P.curl('#fff3c4', '#ffffff', '#e0a02a'), (72.5, 18.5), .76, -6)
    return p


def cream():
    """Panna, cartone piccolo con la cima piegata: davanti 90, fianco 60, alto 200; il sopra in cima al foglio."""
    p = Page(150, 260, '#cf2e2b')
    p.fill('second', [rect(-1, -1, 92, 62)])
    p.line('#e4716b', 1.4, [[(0, 0), ((22, 30),), ((0, 60),)], [(90, 0), ((68, 30),), ((90, 60),)]])
    p.origin(0, 60)
    p.use('malgabella', (45, 44), .94, ink='#1f58b5', rock='#8fb4e0')
    p.fill('second', [free('M-1 62C14 56 30 56 45 60C60 64 76 64 91 59C110 54 132 56 151 62V94C132 88 110 86 91 91C76 96 60 96 45 92C30 88 14 88 -1 94Z')])
    p.name(WHITE, 10, 67.5, 70, 18)
    p.fill('#bfe3f2', [free('M-1 170C14 162 30 162 45 168C62 174 78 174 91 168C110 160 132 162 151 170V202H-1Z')])
    p.put(P.swirl(), (31, 178), 1.24)
    p.put(P.jug(), (61, 122), .96)
    p.text('200 ml', '#1f58b5', 48, 183, 34, 8, 'right')
    p.origin(90, 60)
    p.use('table', (8, 100), 1.1)
    p.use('barcode', (11, 142), 1.25)
    return p


def mozzarella():
    """Mozzarella, busta di pellicola: davanti 120, fianco 60, alta 130."""
    p = Page(180, 130, '#17508f')
    crimps(p, 180, 0, 13, '#c9e8f8', '#8cc7ea')
    p.use('biancaperla', (60, 47), .94, ink=WHITE, pearl=WHITE, shade='#a9d8f2')
    p.fill(WHITE, [free('M-1 88C18 76 40 74 60 78C82 82 102 80 121 72C140 66 162 72 181 88V131H-1Z')])
    p.fill('second', [rect(16, 56, 88, 16, 8)])
    p.name(WHITE, 22, 59.2, 76, 9.6)
    p.put(P.basil(), (86, 105), .8, 18)
    p.put(P.mozzarella(), (49, 98), .98)
    p.text('125 g', 'second', 74, 113.5, 20, 6.6, 'right')
    return p


def ricotta():
    """Ricotta, vaschetta tonda: il coperchio è un tondo largo 110, la fascia mezzo giro, 173 × 56."""
    p = Page(173, 170, '#f7f7f2')
    p.fill('main', [rect(-1, -1, 175, 115)])
    p.fill(WHITE, [circle(86.5, 57, 47)])
    p.fill('#dff0d8', [free('M41.5 71C56 63 72 63 87 69C102 75 118 74 131.5 68C127 90 109 104 86.5 104C65 104 47 91 41.5 71Z')])
    p.use('biancaperla', (86.5, 42), .88, ink='main', pearl='#eef7ea', shade='#a9d8a0')
    p.put(P.ricotta(), (86.5, 97), 1.1)
    p.put(P.basil(), (118, 88), .72, 24)
    p.name('main', 57, 49, 59, 12)
    p.origin(0, 114)
    p.fill('main', [rect(-1, 0, 175, 58)])
    p.fill(WHITE, [free('M-1 42C28 36 58 36 86 40C116 44 146 44 175 38V58H-1Z')])
    p.use('biancaperla', (86.5, 20), .82, ink=WHITE, pearl=WHITE, shade='#a9d8a0')
    p.name(WHITE, 56, 25.5, 62, 11)
    p.text('250 g', 'main', 71, 46, 32, 6)
    return p


def eggs():
    """Uova, portauova di polpa grigia: sopra 250 × 72, poi la piega e il davanti del coperchio, in tutto 106."""
    p = Page(250, 106, '#e0762a')
    p.fill(CREAM, [rect(10, 3, 230, 100, 6)])
    p.fill('second', [rect(10, 79, 230, 24, 6), rect(10, 77, 230, 12)])
    p.fill('#ffe6a3', [circle(43, 40, 27)])
    p.put(P.hen(), (44, 66), .96)
    p.use('piumetta', (124, 30), 1.12, ink='#8a3d17', plume='second', vein=CREAM)
    p.name('#8a3d17', 82, 51, 84, 18)
    for x, y, turn, shell in ((191, 44, -10, '#f0c9a0'), (221, 45, 12, '#e8b98a'), (206, 49, 0, '#f7dcc0')):
        p.put(P.egg(shell), (x, y), 1.5, turn)
    p.name(WHITE, 82, 85, 84, 13)
    p.text('10', WHITE, 214, 84.5, 18, 13, 'right')
    p.text('10', WHITE, 18, 84.5, 18, 13, 'left')
    return p


def pudding():
    """Budino, coppetta trasparente: la stagnola, e sotto gli strati, il cioccolato e la panna."""
    p = Page(110, 132, '#e3b04b', '#fbf3e6')
    p.fill('main', [rect(-1, -1, 112, 75)])
    p.fill('#5a331b', [circle(55, 37, 31)])
    p.use('nuvoli', (55, 29), .62, ink='#7a4a2b', puff=WHITE, shade='#c79b6a')
    p.put(P.chocolate(), (47, 55), .62, -14)
    p.put(P.swirl(), (66, 63), .5)
    p.origin(0, 74)
    p.fill('main', [free('M-1 21C6 14 13 14 20 20C27 26 34 26 41 20C48 14 55 14 62 20C69 26 76 26 83 20C90 14 97 14 104 20C107 23 109 24 111 24V60H-1Z')])
    p.fill('#8f5a35', [free('M-1 21C6 14 13 14 20 20C27 26 34 26 41 20C48 14 55 14 62 20C69 26 76 26 83 20C90 14 97 14 104 20C107 23 109 24 111 24V28C109 28 107 27 104 24C97 18 90 18 83 24C76 30 69 30 62 24C55 18 48 18 41 24C34 30 27 30 20 24C13 18 6 18 -1 25Z')])
    p.use('nuvoli', (55, 19), .58, ink='#7a4a2b', puff=WHITE, shade='#d9c3a5')
    p.name('#fbf3e6', 36, 36.5, 38, 9.5)
    return p


def fresh_pasta():
    """Pasta fresca, vaschetta in piedi: in cima al foglio ciò che si vede da sopra nel guscio (52), poi il davanti, 170 × 140."""
    p = Page(170, 192, '#a3271f')

    def filled(x, y, wide, tall, seed):
        p.fill('#b9781f', [rect(x, y, wide, tall)])
        for a, b, turn in P.spread(wide, tall, (17, 14.5), seed, 70):
            p.use('tortellino', (x + a, y + b), .78, turn)
    with p.inside([rect(-1, -1, 172, 54)]):
        filled(-1, -1, 172, 54, 4)
    p.origin(0, 52)
    p.fill('main', [rect(-1, 0, 172, 142)])
    window = 'M12 66C36 54 62 56 85 62C110 68 134 68 158 58V120C158 126 154 129 148 129H22C16 129 12 126 12 120Z'
    p.fill(WHITE, [free(window)])
    with p.inside([free('M14.4 67.6C38 57 62 58.6 85 64.6C110 71 134 71 155.6 62V120C155.6 124.4 152.6 126.6 148 126.6H22C17.4 126.6 14.4 124.4 14.4 120Z')]):
        filled(8, 56, 154, 76, 9)
    p.use('sfoglianna', (85, 28), 1.12, ink='second')
    p.fill('second', [free('M18 44H152L146 53L152 62H18L24 53Z')])
    p.name(WHITE, 30, 47.4, 110, 11)
    p.fill('second', [circle(141, 115, 13)])
    p.text('250 g', WHITE, 131, 112, 20, 5.6)
    return p


PACKS = {
    'butter': butter, 'couscous': couscous, 'cream': cream, 'eggs': eggs, 'flour': flour, 'fresh-milk': fresh_milk, 'fresh-pasta': fresh_pasta,
    'lactose-free-milk': lactose_free_milk, 'mozzarella': mozzarella, 'olive-oil': olive_oil, 'penne': penne, 'polenta': polenta, 'pudding': pudding,
    'rice': rice, 'ricotta': ricotta, 'salt': salt, 'spaghetti': spaghetti, 'sugar': sugar, 'vinegar': vinegar, 'yogurt': yogurt,
}


# Qui sopra ci sono le confezioni della fase 1; dalla 2 in poi c'è un programma per famiglia, così in tanti ci disegnano insieme.
for more in (breakfast, canned, drinks, frozen, meals, snacks):
    PARTS |= more.PARTS
    PACKS |= more.PACKS


def parts():
    return {name: steps(picture) for name, picture in sorted(PARTS.items())}


def pages():
    return {name: make() for name, make in sorted(PACKS.items())}
