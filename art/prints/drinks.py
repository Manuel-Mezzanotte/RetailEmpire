"""Le bevande: che cosa è stampato su ognuna. Le stesse regole di packs.py."""
from . import foods as F
from . import marks as M
from . import pictures as P
from .page import Page
from .pen import circle, free, rect

WHITE, CREAM = P.WHITE, P.CREAM

PARTS = {
    'fontelieve': M.fontelieve('ink', 'wave'),
    'spumarola': M.spumarola('ink', 'edge', 'foam'),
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
    p.fill(ink, [rect(26, 126, 89, 18, 9)])
    p.name(WHITE, 33, 130.2, 75, 9.6, 'center', 'narrow')


def cola():
    """Cola: scura, con l'etichetta rossa e un'onda bianca."""
    p = plastic('#cf2e2b', '#3a1710', '#7a3d28', '#26100b', '#8a5a44')
    band(p, 'main', '#f5c518')
    with p.inside([rect(-1, 83, 143, 98)]):
        p.fill('#8a1f30', [free('M-1 158C22 146 46 148 70 156C96 165 120 164 143 152V184H-1Z')])
        p.fill(WHITE, [free('M-1 159C22 147 46 149 70 157C96 166 120 165 143 153V157C120 169 96 170 70 161C46 153 22 152 -1 164Z')])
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
    """Aranciata: il colore dell'arancia, con il frutto intero e la fetta."""
    p = plastic('#2c8340', '#f79a33', '#ffd08a', '#e07f1e', '#ffdcaa')
    soda(p, '#1f58b5', '#ffd75e', '#17448c')
    with p.inside([rect(-1, 83, 143, 98)]):
        for x in (54, 124.5):
            p.put(F.orange(), (x, 166), .88)
            p.put(F.citrus(), (x + 30, 168), .94, 12)
    return p


def lemonade():
    """Limonata: gialla chiara, con le fette di limone sul verde."""
    p = plastic('#2c8340', '#fbe27a', '#fff6c9', '#e9c64a', '#fff3bf')
    soda(p, '#2c8340', '#a4d35e', '#1b5533')
    with p.inside([rect(-1, 83, 143, 98)]):
        for x in (54, 124.5):
            p.put(F.citrus('#e0a90e', '#fffbe6', '#fbe06a', '#fff3b0'), (x, 167), .96, 20)
            p.put(F.citrus('#e0a90e', '#fffbe6', '#fbe06a', '#fff3b0'), (x + 29, 164), .78, -8)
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
    p.put(M.serravento(), (55, 50), .84)
    p.fill('main', [rect(21, 58, 68, 17)])
    p.line('#c4932a', .8, [[(21, 57.2), ((89, 57.2),)], [(21, 75.8), ((89, 75.8),)]])
    p.name(WHITE, 27, 62, 56, 9)
    p.put(P.grapes('#3d1838', '#6b2a5e', '#b07ab0'), (55, 101), .92)
    p.text('75 cl', '#5b1530', 68, 121, 15, 4.6, 'right')
    return p


PACKS = {
    'beer': beer, 'cola': cola, 'lemonade': lemonade, 'orange-soda': orange_soda, 'red-wine': red_wine, 'sparkling-water': sparkling_water, 'still-water': still_water,
}
