"""Che cosa è stampato su ogni confezione. Una funzione per prodotto: ridà il foglio, in millimetri (docs/tecnica/modelli.md, 7).

Il foglio di un pacco è il davanti e, accanto, il fianco: girando intorno si ripete due volte, quindi il dietro è uguale al davanti.
Se si vede anche il sopra, sta in cima al foglio.
"""
from . import pictures as P
from .page import Page, steps
from .pen import circle, free, rect

NAVY, INK, WHITE = '#173a7a', '#2b3437', '#ffffff'

# i disegni che servono a più confezioni, o tante volte sulla stessa: i nomi al posto dei colori li decide chi li usa
PARTS = {
    'ventoro': P.ventoro('ink', 'wheat'),
    'allegrano': P.allegrano(),
    'malgabella': P.malgabella('ink', 'rock'),
    'malgabella-edge': P.malgabella('ink', 'rock', 'edge'),
    'penna': P.penna(),
    'grains': P.grains(),
    'bowl': P.bowl(),
    'cow': P.cow(),
    'mountains': P.mountains('rock', 'shade'),
    'table': P.table(),
    'barcode': P.barcode(),
}


def flour():
    """Farina, sacchetto di carta: 100 × 70 × 180, il sopra in cima al foglio."""
    p = Page(170, 216, '#23509a')
    # il sopra: la carta è ripiegata e incollata, con un triangolo per parte
    p.fill('#cbb086', [free('M0 0L30 20L0 40Z'), free('M100 0L70 20L100 40Z')])
    p.fill('#e9d5b2', [rect(-1, 13.5, 102, 13)])
    p.fill('#bfa275', [rect(-1, 26.5, 102, 1.6)])
    p.origin(0, 40)
    p.fill(P.CREAM, [free('M-1 99C14 87 32 87 50 95C70 104 86 103 100 95C118 86 150 89 171 99V110H-1Z')])
    p.fill('second', [free('M-1 104C14 92 32 92 50 100C70 109 86 108 100 100C118 91 150 94 171 104V177H-1Z')])
    p.use('ventoro', (50, 78), 1.3, ink=NAVY, wheat='#c27f1c')
    p.name(WHITE, 9, 111, 62, 13, 'left')
    p.fill(WHITE, [circle(84, 107, 12.5)])
    p.text('00', 'second', 74.5, 101.5, 19, 11)
    p.put(P.ear(6, '#f5c85a', '#d39a2c', 24), (90, 178), 1.02, 12)
    p.put(P.heap(wide=84, tall=33), (42, 177))
    p.put(P.scoop(), (45, 151), .78, -28)
    p.fill('#fffdf6', [free('M10 177C16 166 24 163 33 162C42 161 47 167 56 169C64 171 70 173 74 177Z')])
    p.text('1 kg', WHITE, 9, 129, 18, 5.4, 'left')
    # il fianco
    p.origin(100, 40)
    p.use('table', (15, 34))
    p.use('barcode', (18, 142), 1.13)
    p.use('ventoro', (35, 133), .52, ink=WHITE, wheat='#f5c85a')
    return p


def penne():
    """Penne, sacchetto con la saldatura in alto: 100 × 70 × 180."""
    p = Page(170, 180, '#f5c518')
    p.fill('#2f93cf', [rect(100, -1, 70, 182)])                             # il soffietto è più scuro: è dentro la piega
    p.fill('#cfe9f8', [rect(-1, -1, 172, 13)])
    p.line('#8cc7ea', .9, [[(x, -1), ((x, 12),)] for x in range(2, 170, 4)])
    p.use('allegrano', (50, 54), .9)
    p.name(NAVY, 12, 76, 76, 15)
    p.fill(WHITE, [free('M5 111C21 97.6 36 97.8 51 103.6C66 110 80 109.6 95 101V158C95 162.6 92.4 165 88 165H12C7.6 165 5 162.6 5 158Z')])
    with p.inside([free('M7 112C22 100 36 100 50 106C66 113 80 112 93 104V157C93 161 91 163 87 163H13C9 163 7 161 7 157Z')]):
        p.fill('#b87420', [rect(5, 98, 90, 67)])
        for x, y, turn in P.spread(90, 62, (21, 8.2)):
            p.use('penna', (5 + x, 102 + y), .62, turn)
    p.fill(NAVY, [rect(-1, 169, 172, 12)])
    p.text('500 g', WHITE, 8, 171.3, 22, 6, 'left')
    p.origin(100, 0)
    p.use('table', (15, 32))
    p.use('barcode', (18, 140), 1.13)
    p.use('allegrano', (35, 112), .6)
    return p


def rice():
    """Riso, mattoncino sottovuoto: 100 × 70 × 180. La pellicola è trasparente, con l'etichetta davanti e sopra."""
    p = Page(170, 216, '#f5c518', '#e2d3a8')
    with p.tiles(30, 30, 6, 8):
        p.use('grains')
    p.fill('main', [rect(9, -1, 82, 194, 4)])
    p.fill('#1f6a30', [rect(9, 24, 82, 3), rect(9, 14, 82, 1.2)])          # la piega in cima
    p.origin(0, 40)
    p.use('ventoro', (50, 53), 1.06, ink=WHITE, wheat='#f5c518')
    p.fill('second', [rect(9, 60, 82, 27)])
    p.name('#1b5533', 15, 64, 70, 19)
    p.use('bowl', (50, 113), 1.12)
    p.text('1 kg', WHITE, 15, 141, 16, 5, 'left')
    p.origin(100, 40)
    p.use('table', (17, 60), .9)
    p.use('barcode', (18, 96), 1.13)
    return p


def butter():
    """Burro, panetto incartato e sdraiato: sopra 92 × 66, davanti 42. Il davanti continua sotto il sopra."""
    p = Page(92, 110, '#1f58b5')
    p.fill('#ffe58a', [free('M-1 -1H93V22C76 14 62 16 48 24C32 33 14 32 -1 24Z')])
    p.use('malgabella-edge', (43, 26), .92, ink='second', rock='second', edge=WHITE)
    p.name('second', 6, 38, 42, 15, 'left')
    p.put(P.curl('#fff3c4', '#ffffff', '#e0a02a'), (71, 47), .9, -6)
    p.text('250 g', 'second', 6, 57, 18, 4.8, 'left')
    p.origin(0, 66)
    p.fill(WHITE, [rect(-1, 0, 94, 45)])
    p.use('mountains', (-6, 44), .86, rock='#8fb4e0', shade='#6b95cc')
    p.fill('#a4d35e', [free('M-1 45V38C16 32 34 33 50 37C66 41 80 40 93 35V45Z')])
    p.fill('main', [rect(-1, -1, 94, 4.5)])
    p.name('second', 16, 8, 60, 14)
    return p


def fresh_milk():
    """Latte fresco, etichetta della bottiglia: mezzo giro è 119 × 92, e davanti se ne vedono 76."""
    p = Page(119, 92, '#1f58b5')
    meadow(p, '#a4d35e', '#6fae3c', '#8fb4e0')
    p.use('malgabella', (59.5, 26.5), .84, ink=WHITE, rock='#8fb4e0')
    p.fill(WHITE, [rect(29.5, 33, 60, 17, 8.5)])
    p.name('main', 35, 36, 49, 11)
    p.use('cow', (59.5, 70), .98)
    p.text('1 L', WHITE, 24, 81.5, 9, 6)
    return p


def meadow(p, grass, dark, rock):
    """Il fondo del latte: monti, prato e margherite."""
    p.use('mountains', (-3, 74), 1.05, rock=rock, shade='#6b95cc')
    p.fill(dark, [free('M-1 72C20 62 40 63 60 68C82 73 100 71 120 64V93H-1Z')])
    p.fill(grass, [free('M-1 78C22 69 44 70 62 74C84 79 102 78 120 72V93H-1Z')])
    for x, y in ((10, 82), (22, 87), (36, 80), (86, 84), (98, 80), (110, 86)):
        p.fill(WHITE, [circle(x + dx, y + dy, 1.1) for dx, dy in ((1.4, 0), (-1.4, 0), (0, 1.4), (0, -1.4))])
        p.fill('#f5c518', [circle(x, y, 1)])


PACKS = {'flour': flour, 'penne': penne, 'rice': rice, 'butter': butter, 'fresh-milk': fresh_milk}


def parts():
    return {name: steps(picture) for name, picture in PARTS.items()}


def pages():
    return {name: make() for name, make in PACKS.items()}
