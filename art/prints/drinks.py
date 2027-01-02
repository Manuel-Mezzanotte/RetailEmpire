"""Le bevande: che cosa è stampato su ognuna. Le stesse regole di packs.py."""
from . import foods as F
from . import marks as M
from . import pictures as P
from .page import Page
from .pen import circle, free, rect

WHITE, CREAM = P.WHITE, P.CREAM

PARTS = {
    'apple': F.apple(),
    'apple-half': F.apple_half(),
    'flute': F.flute(),
    'fontelieve': M.fontelieve('ink', 'wave'),
    'lemon-slice': F.citrus('#e0a90e', '#fffbe6', '#fbe06a', '#fff3b0'),
    'lime-slice': F.citrus('#4f9a2c', '#f4fbe0', '#a9d65a', '#dff2b4'),
    'pear': F.pear(),
    'pear-half': F.pear_half(),
    'pomalba': M.pomalba(WHITE, 'edge', 'leaf'),
    'serravento': M.serravento('ink', 'line', 'hill'),
    'spumarola': M.spumarola('ink', 'edge', 'foam'),
    'voltanera': M.voltanera(),
}


def plastic(second, drink, light, shade, empty):
    """Una bottiglia di plastica vista attraverso: 141 × 276, dal fondo al collo; davanti se ne vedono 90. L'etichetta va da 90 a 190."""
    p = Page(141, 276, second, drink)
    p.fill(empty, [rect(-1, -1, 143, 29)])                                  # in cima c'è un dito d'aria
    p.fill(light, [rect(-1, 28, 143, 2.2)])
    p.origin(0, 8)
    for x in (27, 98):                                                      # la luce corre lungo la plastica, davanti e di lato
        p.fill(light, [rect(x, 27, 6, 52, 3), rect(x, 186, 6, 66, 3)])
        p.fill(shade, [rect(x + 54, 30, 5, 48, 2.5), rect(x + 54, 186, 5, 66, 2.5)])
    p.line(shade, 1.6, [[(-1, y), ((142, y),)] for y in (192, 207, 222, 237)])
    p.line(light, 1.1, [[(-1, y + 1.7), ((142, y + 1.7),)] for y in (192, 207, 222, 237)])
    return p


def band(p, paper, edge):
    """La fascia di carta, con un filo sopra e uno sotto."""
    p.fill(paper, [rect(-1, 82, 143, 100)])
    p.fill(edge, [rect(-1, 80.6, 143, 2.4), rect(-1, 181, 143, 2.4)])


def still_water():
    """Acqua naturale: la sorgente e le cime. Il tappo è blu."""
    p = plastic('#1f4f8f', '#c4e7f7', '#eefaff', '#9fd3ec', '#e4f5fc')
    water(p, '#1f4f8f', '#8fd0f2', '#2f8cc9')
    return p


def sparkling_water():
    """Acqua frizzante: la stessa etichetta in verde, con le bollicine."""
    p = plastic('#1b5533', '#bfe6c8', '#effbf1', '#93cda2', '#e2f5e6')
    water(p, '#1b5533', '#a4d9b0', '#5fb070')
    p.dots('main', [(30, 101), (36, 92), (104, 95), (111, 103), (98, 89)], 2)
    p.dots('main', [(34, 108), (43, 97), (107, 88), (115, 95)], 1.2)
    return p


def water(p, ink, rock, shade):
    """L'etichetta dell'acqua: il cielo bianco con il marchio, poi il colore del prodotto con le montagne, e il nome in una fascia scura."""
    band(p, WHITE, ink)
    with p.inside([rect(-1, 83, 143, 98)]):
        p.fill('main', [free('M-1 122C22 114 46 115 70.5 120C96 125 120 124 143 117V183H-1Z')])
        p.put(P.mountains(rock, shade), (-4, 183), 1.24)
    p.use('fontelieve', (70.5, 109), .86, ink=ink, wave='main')
    p.fill(ink, [rect(25, 126, 91, 18, 9)])
    p.full(WHITE, 30.5, 130.2, 80, 9.6, 'center', 'narrow')


def cola():
    """Cola: scura, con l'etichetta rossa e le bollicine della famiglia che salgono da una fascia dritta."""
    p = plastic('#cf2e2b', '#3a1710', '#7a3d28', '#26100b', '#8a5a44')
    band(p, 'main', '#f5c518')
    with p.inside([rect(-1, 83, 143, 98)]):
        p.fill('#8a1f30', [rect(-1, 163, 143, 20)])
        p.fill('#f5c518', [rect(-1, 161.4, 143, 1.8)])
        for r, spots in ((3.4, ((31, 156), (109, 151), (16, 138), (128, 143))), (2.3, ((23, 147), (101, 156), (117, 133), (37, 149), (8, 153), (136, 155))), (1.5, ((28, 138), (110, 141), (94, 153), (121, 156), (44, 156), (14, 128), (133, 131), (122, 122)))):
            p.dots('#f08a7e', spots, r)
    p.use('spumarola', (68, 111), .84, ink=WHITE, edge='#8a1f30', foam=WHITE)
    p.name(WHITE, 36, 124, 69, 23)
    p.text('1,5 L', WHITE, 58, 170, 25, 6.6)
    return p


def soda(p, paper, wave, edge):
    """L'etichetta delle bibite alla frutta: il marchio e il nome sul colore scuro, la frutta su quello del prodotto."""
    band(p, paper, 'main')
    with p.inside([rect(-1, 83, 143, 98)]):
        p.fill('main', [free('M-1 145C22 136 46 136 70 143C96 151 120 151 143 140V184H-1Z')])
        p.fill(wave, [free('M-1 142.4C22 133.4 46 133.4 70 140.4C96 148.4 120 148.4 143 137.4V140C120 151 96 151 70 143C46 136 22 136 -1 145Z')])
    p.use('spumarola', (68, 107.6), .80, ink=WHITE, edge=edge, foam=wave)
    p.name(WHITE, 32, 120.4, 77, 11.4)


def orange_soda():
    """Aranciata: il colore dell'arancia, e un'etichetta crema con il frutto, la sua foglia e la fetta."""
    p = plastic('#2c8340', '#f79a33', '#ffd08a', '#e07f1e', '#ffdcaa')
    band(p, '#fff3da', '#2c8340')
    with p.inside([rect(-1, 83, 143, 98)]):
        p.fill('#ffd9a0', [free('M-1 158C22 150 46 150 70 156C96 163 120 163 143 153V184H-1Z')])
        for x in (54, 124.5):
            p.put(F.orange(), (x, 163.5), .86)
            p.put(F.citrus(), (x + 30, 166), .94, 12)
    p.use('spumarola', (68, 107.6), .80, ink=WHITE, edge='#d9540f', foam='main')
    p.name('#1b5533', 32, 120.4, 77, 11.4)
    return p


def lemonade():
    """Limonata: gialla chiara, con le fette di limone sul verde."""
    p = plastic('#2c8340', '#fbe27a', '#fff6c9', '#e9c64a', '#fff3bf')
    soda(p, '#2c8340', '#a4d35e', '#1b5533')
    with p.inside([rect(-1, 83, 143, 98)]):
        for x in (54, 124.5):
            p.use('lemon-slice', (x, 167), .96, 20)
            p.use('lemon-slice', (x + 29, 164), .78, -8)
    return p


def lid(p, x, y, r, paint='#dbe2e4', line='#a9b5b9'):
    """Il coperchio di latta visto da sopra: gli anelli stampati nel metallo, e il pezzo che si apre."""
    p.fill(paint, [circle(x, y, r + 1.5)])
    p.line(line, 1, [circle(x, y, r * .93), circle(x, y, r * .80)], True)
    return p


def beer():
    """Birra, lattina da mezzo litro: il coperchio (64), poi la fascia, 94 × 143; davanti se ne vedono 60."""
    p = Page(94, 207, '#4a2412')
    lid(p, 47, 32, 26)
    p.fill('#b4c0c4', [circle(47, 43.4, 9.4, 7)])
    p.line('#8d9a9f', .8, [circle(47, 43.4, 9.4, 7)], True)
    p.origin(0, 64)
    p.fill('#e9cf96', [rect(-1, -1, 96, 12)])
    p.fill('second', [rect(-1, 11, 96, 1.8), rect(-1, 129, 96, 15)])
    p.fill('#e9cf96', [rect(-1, 126, 96, 1.8)])
    p.fill('second', [circle(47, 56, 30, 38)])
    p.fill('#f7ebc8', [circle(47, 56, 28, 36)])
    p.line('main', .8, [circle(47, 56, 25.8, 33.8)], True)
    p.put(M.orsalta(snout='#f7ebc8', peak='#d9c08a'), (47, 58), .80)
    for s in (-1, 1):
        p.put(P.ear(4, '#e0b04a', '#b98424', 9), (47 + s * 3, 86), .62, s * 44)
    p.put(F.hops(), (47, 74.5), .54)
    p.fill('second', [free('M6 92C32 98 62 98 88 92L84 102.4L88 113C62 119 32 119 6 113L10 102.4Z')])
    p.name('#f7ebc8', 23, 98.6, 48, 12.6)
    p.text('50 cl', '#e9cf96', 35, 133.4, 24, 6)
    return p


def red_wine():
    """Vino rosso: l'etichetta di carta su un vetro scuro. Mezzo giro è 110 × 144, e davanti se ne vedono 70."""
    p = Page(110, 144, '#7a1a33', '#22382a')
    p.fill('#35523f', [rect(9.4, -1, 3, 147)])
    p.fill('#f9f1dd', [free('M21 10C36 7 74 7 89 10V131H21Z')])
    p.line('#c4932a', .9, [free('M23.6 13C38 10.2 72 10.2 86.4 13V128.4H23.6Z')], True)
    p.use('serravento', (55, 50), .84, ink='#5b1530', line='#c4932a', hill='#8a1f30')
    p.fill('main', [rect(21, 58, 68, 17)])
    p.line('#c4932a', .8, [[(21, 57.2), ((89, 57.2),)], [(21, 75.8), ((89, 75.8),)]])
    p.name(WHITE, 27, 62, 56, 9)
    p.put(P.grapes('#3d1838', '#6b2a5e', '#b07ab0'), (55, 101), .92)
    p.text('75 cl', '#5b1530', 68, 121, 15, 4.6, 'right')
    return p


def iced_tea():
    """Tè freddo: il colore dell'ambra, l'etichetta chiara con il limone e le foglie di tè."""
    p = plastic('#f5862b', '#b4641f', '#e3a055', '#8f4a12', '#e2bd92')
    band(p, '#fff6dc', 'main')
    with p.inside([rect(-1, 83, 143, 98)]):
        p.fill('#f9cf62', [free('M-1 148C22 139 46 139 70 146C96 154 120 154 143 143V184H-1Z')])
        for x in (54, 124.5):
            for dx, dy, turn, long in ((-16, -2, -50, 26), (31, -6, 44, 26), (12, -12, 4, 20)):
                p.put(P.leaf(long, long * .46, '#3f9a3a', '#c6ea86', turn), (x + dx, 168 + dy))
            p.use('lemon-slice', (x, 167), .98, 16)
            p.use('lemon-slice', (x + 27, 170), .8, -10)
    p.use('altafoglia', (70.5, 110), .74, ink='#1b5533', leaf='#a4d35e', dark='#4f9a3c')
    p.fill('main', [free('M-1 121C46 117 96 117 143 121V140C96 136 46 136 -1 140Z')])
    p.name(WHITE, 34, 121.6, 73, 12.6)
    return p


def lemon_lime_soda():
    """Gassosa: trasparente, con il limone e il lime sul bianco, e il tappo giallo."""
    p = plastic('#f5c518', '#e3f2f0', WHITE, '#bcd9d8', '#f1f9f8')
    soda(p, '#0f8594', '#a4d35e', '#0a5560')
    with p.inside([rect(-1, 83, 143, 98)]):
        for x in (54, 124.5):
            p.use('lime-slice', (x + 29, 165), .88, -8)
            p.use('lemon-slice', (x, 167), 1, 20)
    p.fill('#0f8594', [rect(-1, 181, 143, 2.4)])
    return p


def energy_drink():
    """Bevanda energetica, lattina da mezzo litro con una scossa che le gira intorno: il coperchio (64), poi la fascia, 94 × 143; davanti se ne vedono 60."""
    p = Page(94, 207, '#0d1b3f')
    lid(p, 47, 32, 26)
    p.fill('#f5d800', [circle(47, 43.4, 9.4, 7)])
    p.line('#b39c00', .8, [circle(47, 43.4, 9.4, 7)], True)
    p.origin(0, 64)
    with p.inside([rect(-1, -1, 96, 145)]):
        for y, paint, thick in ((18, 'second', 7), (30, '#4f8be8', 2.4), (121, 'second', 7)):       # la scossa gira intorno alla lattina
            p.line(paint, thick, [free(f'M-6 {y}' + ''.join(f'L{x} {y + (-6 if i % 2 else 6)}' for i, x in enumerate(range(5, 104, 11))))])
    p.use('voltanera', (47, 72), .60)
    p.fill('#f5d800', [rect(14, 91, 66, 17, 2)])
    p.name('second', 20, 94.6, 54, 9.8)
    p.text('50 cl', WHITE, 35, 133, 24, 6)
    return p


def juice(second, leaf, pale, field, spots):
    """Un succo di Pomalba, cartone da un litro: il sopra 90 × 60, poi davanti 90 × 200 e fianco 60."""
    p = Page(150, 260, second)
    p.use('pomalba', (45, 56), .5, edge='second', leaf=leaf)                 # sotto la piega, che corre a metà del sopra
    p.origin(0, 60)
    with p.inside([rect(-1, 0, 92, 201)]):
        p.fill(pale, [free('M-1 92C26 82 64 82 91 92V202H-1Z')])
        p.fill(field, [free('M-1 176C26 164 64 166 91 174V202H-1Z')])
    p.use('pomalba', (45, 50), .84, edge='second', leaf=leaf)
    p.fill('second', [free('M-1 64C26 57 64 57 91 64V90C64 83 26 83 -1 90Z')])
    p.name(WHITE, 8, 66, 74, 13)
    with p.inside([rect(-1, 0, 92, 201)]):
        for name, x, y, k, turn in spots:
            p.use(name, (x, y), k, turn)
    p.text('1 L', 'second', 66, 97, 16, 8)
    p.origin(90, 60)
    p.fill('second', [rect(0, 64, 62, 20)])
    p.use('table', (10, 20), .94)
    p.use('barcode', (13, 150), 1.13)
    return p


def apple_juice():
    """Succo di mela: verde, con le mele rosse."""
    return juice('#1b5533', '#c6ea86', '#f3f8dc', '#a4d35e', (('apple', 24, 132, .9, -12), ('apple', 66, 140, .96, 14), ('apple', 30, 174, 1.14, -4), ('apple-half', 67, 178, 1.1, 10)))


def pear_juice():
    """Succo di pera: giallo, con le pere verdi."""
    return juice('#a34a10', '#7fb23c', '#fffadf', '#ffe38a', (('pear', 22, 138, .86, -14), ('pear', 68, 140, .9, 12), ('pear', 34, 170, 1.0, -6), ('pear-half', 66, 174, 1.0, 12)))


def white_wine():
    """Vino bianco: vetro chiaro, capsula verde, e la stessa etichetta del rosso con l'uva bianca."""
    p = Page(110, 144, '#3f6b3a', '#c9c873')
    p.fill('#e6e5a8', [rect(9.4, -1, 3, 147)])
    p.fill('main', [free('M21 10C36 7 74 7 89 10V131H21Z')])
    p.line('#c4932a', .9, [free('M23.6 13C38 10.2 72 10.2 86.4 13V128.4H23.6Z')], True)
    p.use('serravento', (55, 50), .84, ink='#2f4a22', line='#c4932a', hill='#8aa844')
    p.fill('second', [rect(21, 58, 68, 17)])
    p.line('#c4932a', .8, [[(21, 57.2), ((89, 57.2),)], [(21, 75.8), ((89, 75.8),)]])
    p.name(WHITE, 27, 62, 56, 9)
    p.put(P.grapes('#7f9a2a', '#b9cf52', '#edf5b0', '#4f7a2c'), (55, 101), .92)
    p.text('75 cl', '#2f4a22', 68, 121, 15, 4.6, 'right')
    return p


def sparkling_wine():
    """Spumante: vetro scuro, stagnola d'oro, e un'etichetta a scudo con due calici che brindano."""
    p = Page(110, 144, '#d9a92e', '#1d3a29')
    p.fill('#33573f', [rect(7.4, -1, 3, 147)])
    shield = lambda k: [free(f'M{21 + k} {12 + k}C34 {12 + k} 47 {9 + k} 55 {4 + k}C63 {9 + k} 76 {12 + k} {89 - k} {12 + k}V{104 - k}C{89 - k} {120 - k} 72 {128 - k} 55 {136 - k}C38 {128 - k} {21 + k} {120 - k} {21 + k} {104 - k}Z')]
    p.fill('main', shield(0))
    p.fill('#fffaf0', shield(2.4))
    p.line('main', .9, shield(4.6), True)
    p.use('serravento', (55, 50), .74, ink='#1d3a29', line='#c4932a', hill='#8aa844')
    p.fill('#1d3a29', [rect(21, 56, 68, 16)])
    p.fill('main', [rect(21, 55, 68, 1.6), rect(21, 71.4, 68, 1.6)])
    p.name('#f3d68f', 28, 59.6, 54, 8.6)
    p.use('flute', (41.4, 119), .68, 13)
    p.use('flute', (68.6, 119), .68, -13)
    p.dots('main', [(55, 77), (38, 84), (72, 84), (33, 95), (77, 95), (55, 104), (55, 126)], 1.1)
    return p


PACKS = {
    'apple-juice': apple_juice, 'beer': beer, 'cola': cola, 'energy-drink': energy_drink, 'iced-tea': iced_tea, 'lemonade': lemonade, 'lemon-lime-soda': lemon_lime_soda, 'orange-soda': orange_soda,
    'pear-juice': pear_juice, 'red-wine': red_wine, 'sparkling-water': sparkling_water, 'sparkling-wine': sparkling_wine, 'still-water': still_water, 'white-wine': white_wine,
}
