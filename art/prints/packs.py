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
    p.use('ventoro', (50, 75), 1.14, ink=NAVY, wheat='#c27f1c')
    p.name(WHITE, 12, 111, 57, 12.5, 'left')
    p.fill(WHITE, [circle(80, 106, 12)])
    p.text('00', 'second', 71, 100.6, 18, 10.6)
    p.put(P.ear(6, '#f5c85a', '#d39a2c', 24), (86, 178), 1.0, 10)
    p.put(P.heap(wide=84, tall=33), (42, 177))
    p.put(P.scoop(), (45, 151), .78, -28)
    p.fill('#fffdf6', [free('M10 177C16 166 24 163 33 162C42 161 47 167 56 169C64 171 70 173 74 177Z')])
    p.text('1 kg', WHITE, 12, 128.5, 18, 5.6, 'left')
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
    p.use('allegrano', (50, 55), .82)
    p.name(NAVY, 14, 76, 72, 15.5)
    p.fill(WHITE, [free('M8 110C23 97.6 37 97.8 51 103.6C66 110 78 109.6 92 101V151C92 155.6 89.4 158 85 158H15C10.6 158 8 155.6 8 151Z')])
    with p.inside([free('M10 111C24 100 37 100 50 106C66 113 78 112 90 104.4V150C90 154 88 156 84 156H16C12 156 10 154 10 150Z')]):
        p.fill('#a9651a', [rect(8, 98, 84, 60)])
        for x, y, turn in P.spread(84, 54, (23, 9)):
            p.use('penna', (8 + x, 103 + y), .68, turn)
    p.fill(NAVY, [rect(-1, 162, 172, 20)])
    p.text('500 g', WHITE, 13, 165.4, 24, 6.4, 'left')
    p.origin(100, 0)
    p.use('table', (15, 32))
    p.use('barcode', (18, 132), 1.13)
    p.use('allegrano', (35, 112), .54)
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
    p.fill('#ffe58a', [free('M-1 45V30C14 24 30 26 46 32C62 38 78 38 93 30V45Z')])
    p.fill('second', [rect(-1, 39.5, 94, 6)])
    p.name('second', 6, 11, 50, 16, 'left')
    p.put(P.curl('#fff3c4', '#ffffff', '#e0a02a'), (73, 19.5), .78, -6)
    return p


def fresh_milk():
    """Latte fresco, etichetta della bottiglia: mezzo giro è 119 × 92, e davanti se ne vedono 76."""
    p = Page(119, 92, '#1f58b5')
    meadow(p, '#a4d35e', '#6fae3c', '#8fb4e0')
    p.use('malgabella', (59.5, 24), .82, ink=WHITE, rock='#8fb4e0')
    p.fill(WHITE, [rect(31.5, 30, 56, 16, 8)])
    p.name('main', 37, 33, 45, 10)
    p.use('cow', (59.5, 70), .92)
    p.text('1 L', NAVY, 82, 81, 12, 6.4)
    return p


def meadow(p, grass, dark, rock):
    """Il fondo del latte: monti, prato e margherite."""
    p.use('mountains', (-3, 74), 1.05, rock=rock, shade='#6b95cc')
    p.fill(dark, [free('M-1 72C20 62 40 63 60 68C82 73 100 71 120 64V93H-1Z')])
    p.fill(grass, [free('M-1 78C22 69 44 70 62 74C84 79 102 78 120 72V93H-1Z')])
    for x, y in ((9, 82), (21, 87), (36, 80), (104, 80), (113, 87)):
        p.fill(WHITE, [circle(x + dx, y + dy, 1.1) for dx, dy in ((1.4, 0), (-1.4, 0), (0, 1.4), (0, -1.4))])
        p.fill('#f5c518', [circle(x, y, 1)])


PACKS = {'flour': flour, 'penne': penne, 'rice': rice, 'butter': butter, 'fresh-milk': fresh_milk}


def parts():
    return {name: steps(picture) for name, picture in PARTS.items()}


def pages():
    return {name: make() for name, make in PACKS.items()}
