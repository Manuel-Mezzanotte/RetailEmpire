"""I disegni sulle confezioni: ognuno è un elenco di strati, (colore, forma) oppure (colore, linee, spessore), dove «chiuse» come quarto
valore vuol dire che la linea torna all'inizio. Misure in millimetri, y verso il basso."""
import math
import random

from . import pen
from .letters import arched, word
from .pen import arc, circle, free, move, poly, rect

WHITE, CREAM = '#ffffff', '#fbf3dc'


def together(*pictures):
    return [layer for picture in pictures for layer in picture]


def moved(picture, at=(0, 0), k=1.0, turn=0.0, flip=False):
    return [(layer[0], move(layer[1], at, k, turn, flip), *([layer[2] * k, *layer[3:]] if len(layer) > 2 else ())) for layer in picture]


def inked(picture, color):
    return [(color, *layer[1:]) for layer in picture]


# ---------------------------------------------------------------- campi e molino
def ear(pairs=5, light='#f5c85a', dark='#d39a2c', stem=14, awns=True):
    """Una spiga dritta: la base del gambo è nell'origine, la punta in alto."""
    grain = lambda s, y: move([free('M0 0C2.6 -.6 3.6 -3.4 2.6 -6.6C.6 -5.6 -.6 -2.6 0 0')], (0.2 * s, y), 1, 14 * s, s < 0)
    out, top = [(dark, [[(0, 0), ((0, -stem - pairs * 3.6),)]], 1.1)], -stem - pairs * 3.6
    if awns:
        out.append((dark, [[(s * 1.5, -stem - 3.6 * k - 4), ((s * (4.6 + .2 * k), -stem - 3.6 * k - 12.5),)] for k in range(pairs) for s in (-1, 1)] + [[(0, top - 4), ((0, top - 11),)]], .45))
    for s, color in ((-1, light), (1, dark)):
        out.append((color, [q for k in range(pairs) for q in grain(s, -stem - 3.6 * k)]))
    return out + [(light, [free(f'M0 {top + 1.5}C2 {top - 1} 1.8 {top - 4.5} 0 {top - 6.5}C-1.8 {top - 4.5} -2 {top - 1} 0 {top + 1.5}Z')])]


def windmill(wall, sails, roof=None):
    """Un mulino a vento con le pale fatte di spighe, alto 40: la base della torre è nell'origine."""
    out = [(wall, [free('M-7 0L-4.6 -19H4.6L7 0Z')]), (roof or wall, [free('M-5.6 -19C-5.2 -25 -2.6 -27 0 -27C2.6 -27 5.2 -25 5.6 -19Z')])]
    blade = [(sails, [q for k in range(4) for s in (-1, 1) for q in move([free('M0 0C1.7 -.4 2.4 -2.3 1.7 -4.6C.3 -3.8 -.4 -1.8 0 0')], (.1 * s, -4 - 2.7 * k), 1, 16 * s, s < 0)]
              + [free('M0 -14.4C1.3 -16 1.2 -18.4 0 -20C-1.2 -18.4 -1.3 -16 0 -14.4Z')]), (sails, [[(0, 0), ((0, -16),)]], .8)]
    for turn in (38, 128, 218, 308):
        out += moved(blade, (0, -21.5), .92, turn)
    return out + [(sails, [circle(0, -21.5, 1.7)])]


def scoop(wood='#c98a4b', dark='#9c6230', light='#e3ab6e'):
    """Una paletta di legno, distesa verso destra, larga 60."""
    return [(dark, [rect(12, -1.6, 27, 5.4, 2.7)]), (wood, [rect(12, -2.6, 27, 5.2, 2.6)]), (light, [rect(14, -2, 23, 1.3, .6)]),
            (dark, [free('M-20 -8.4H8C15 -8.4 17 -4 17 .6C17 5 14 10 7 10H-14C-20 10 -23 4 -20 -8.4Z')]),
            (wood, [free('M-20 -9.4H8C15 -9.4 17 -4.6 17 -.4C17 4 14 8.6 7 8.6H-14C-20 8.6 -23 2.6 -20 -9.4Z')]),
            (light, [free('M-19.6 -9.4H8C12 -9.4 14.6 -7.9 15.9 -5.8H-20.4C-20.4 -7 -20.1 -8.2 -19.6 -9.4Z')])]


def heap(white='#fffdf6', shade='#e9dfc8', wide=68, tall=26):
    """Un mucchio di farina, con la base nell'origine."""
    w, h = wide / 2, tall
    return [(white, [free(f'M{-w} 0C{-w * .92} {-h * .3} {-w * .62} {-h * .36} {-w * .42} {-h * .66}C{-w * .26} {-h * .98} {-w * .1} {-h} {w * .06} {-h * .98}C{w * .26} {-h * .94} {w * .34} {-h * .62} {w * .56} {-h * .46}C{w * .8} {-h * .3} {w * .96} {-h * .22} {w} 0Z')]),
            (shade, [free(f'M{w * .1} {-h * .97}C{w * .28} {-h * .92} {w * .34} {-h * .62} {w * .56} {-h * .46}C{w * .8} {-h * .3} {w * .96} {-h * .22} {w} 0H{w * .5}C{w * .46} {-h * .24} {w * .24} {-h * .34} {w * .2} {-h * .58}C{w * .18} {-h * .76} {w * .2} {-h * .88} {w * .1} {-h * .97}Z')])]


# ---------------------------------------------------------------- pasta e riso
def penna(body='#f3c451', light='#ffe08f', dark='#cf9128', inside='#a8691c'):
    """Una penna distesa, lunga 38 e alta 10, con il taglio a destra."""
    return [(dark, [free('M-14 -5H18.6L14 5.4H-18C-20.4 4 -17.6 -4 -14 -5Z')]), (body, [free('M-14 -5H18.6L15.2 3.2H-18.4C-18.6 .4 -16.4 -4.3 -14 -5Z')]), (light, [free('M-14.2 -4H17.6L16.8 -2H-15.8C-15.4 -2.9 -14.8 -3.6 -14.2 -4Z')]),
            (dark, [[(-15.6, .4), ((14, .4),)]], .5), (light, [move([circle(0, 0, 2.5, 5.7)], (16.3, .2), 1, 23)[0]]), (inside, [move([circle(0, 0, 1.5, 4.4)], (16.3, .2), 1, 23)[0]])]


def spread(wide, tall, step, seed=3, tilt=26, loose=(2, 1)):
    """Dove stanno, e quanto sono girate, tante cose uguali in un sacchetto: x, y, gradi. A file sfalsate, un po' in disordine."""
    dice, out = random.Random(seed), []
    for r in range(math.ceil(tall / step[1]) + 1):
        for c in range(-1, math.ceil(wide / step[0]) + 1):
            out.append((c * step[0] + (r % 2) * step[0] / 2 + dice.uniform(-loose[0], loose[0]), r * step[1] + dice.uniform(-loose[1], loose[1]),
                        dice.uniform(-tilt, tilt) + (180 if dice.random() < .5 else 0)))
    return out


def grains(side=30, step=5, seed=5, white='#fffaec', shade='#cdbb8f'):
    """Un quadrato di chicchi di riso che si ripete senza che si veda dove."""
    dice, dark, light = random.Random(seed), [], []
    n = round(side / step)
    for r in range(n):
        for c in range(n):
            x, y, turn = (c + (r % 2) / 2) * step + dice.uniform(-.9, .9), r * step + dice.uniform(-.8, .8), dice.uniform(0, 180)
            way = (math.cos(math.radians(turn)) * 1.9, math.sin(math.radians(turn)) * 1.9)
            for q, dy in ((dark, .8), (light, 0)):
                q.append([(x - way[0], y - way[1] + dy), ((x + way[0], y + way[1] + dy),)])
    return [(shade, dark, 2.6), (white, light, 2.4)]


def bowl(china='#ffffff', shade='#cfdbe0', ring='#1f58b5'):
    """Una ciotola larga 52 con una montagnola di riso. L'origine è al centro dell'orlo."""
    dice = random.Random(8)
    spots = [(dice.uniform(-21, 21), dice.uniform(-13, -1)) for _ in range(90)]
    spots = [(x, y) for x, y in spots if y > -15 * (1 - (x / 23) ** 2) + 1.4]
    grain = lambda x, y: (lambda t: [(x - math.cos(t) * 1.3, y - math.sin(t) * 1.3), ((x + math.cos(t) * 1.3, y + math.sin(t) * 1.3),)])(dice.uniform(0, math.pi))
    return [('#e6d8b2', [free('M-23 1C-23 -8 -14 -16 0 -16C14 -16 23 -8 23 1Z')]), ('#fffaec', [grain(*p) for p in spots], 1.8),
            (shade, [free('M-9 19H9L10.5 23H-10.5Z')]), (china, [free('M-26 -1H26C26 12 15 21 0 21C-15 21 -26 12 -26 -1Z')]),
            (shade, [free('M26 -1C26 12 15 21 0 21C-3 21 -6 20.6 -8.7 20C6 19 17 11 18.5 -1Z')]), (ring, [free('M-25.6 3H25.6C25.3 5 24.7 6.9 23.8 8.6H-23.8C-24.7 6.9 -25.3 5 -25.6 3Z')])]


# ---------------------------------------------------------------- monti e latte
def mountains(rock='#8fb4e0', shade='#6b95cc', snow='#ffffff'):
    """Tre cime larghe 120, con la base nell'origine a sinistra."""
    return [(shade, [free('M-6 0L20 -25L30 -17L46 -34L62 -19L72 -27L100 -6L126 0Z')]), (rock, [free('M-6 0L20 -25L24 -14L22 0Z'), free('M30 0L36 -20L46 -34L52 -19L50 0Z'), free('M66 0L67 -17L72 -27L80 -12L78 0Z')]),
            (snow, [free('M20 -25L27 -19.4L23.5 -17L21 -19L17.5 -15L13 -18.3Z'), free('M46 -34L55 -25.6L50.6 -22.6L47 -25.6L42.6 -20.4L37.6 -25.1Z'), free('M72 -27L79.5 -21.4L75.6 -19L72.4 -21.4L69 -17.6L66 -22.4Z')])]


def cow(coat='#ffffff', spot='#2b3437', nose='#f2a9b4'):
    """Il muso di una mucca, largo 34, con il centro fra gli occhi."""
    return [('#e8d3a6', [free('M-9 -11C-13 -13 -14 -17 -12.6 -20C-10 -18.6 -7.6 -16 -6.6 -12.6Z'), free('M9 -11C13 -13 14 -17 12.6 -20C10 -18.6 7.6 -16 6.6 -12.6Z')]),
            (spot, [free('M-10 -8C-15 -13 -20 -11 -22 -8C-20 -3.4 -15 -2.6 -10 -4Z')]), (coat, [free('M10 -8C15 -13 20 -11 22 -8C20 -3.4 15 -2.6 10 -4Z')]), (nose, [free('M12 -7C14.6 -9.4 17.4 -9 19 -7.6C17 -5.4 14.6 -5 12 -5.6Z')]),
            (coat, [free('M0 -14C8 -14 11.6 -9.6 11 -3C10.6 2 9 6 9.6 11C10 17 5 19 0 19C-5 19 -10 17 -9.6 11C-9 6 -10.6 2 -11 -3C-11.6 -9.6 -8 -14 0 -14Z')]),
            (spot, [free('M-1.6 -14C-8.6 -13.6 -11.5 -9.4 -11 -3C-10.7 .4 -9.8 3.4 -9.4 6.4C-4.6 5 -2.6 .6 -3 -4C-3.2 -8 -2.6 -11.4 -1.6 -14Z')]),
            (nose, [free('M0 5C6.6 5 11.6 8 11.4 13C11.2 18 6 20.4 0 20.4C-6 20.4 -11.2 18 -11.4 13C-11.6 8 -6.6 5 0 5Z')]),
            ('#8a4b57', [circle(-4.4, 11.6, 1.5, 2), circle(4.4, 11.6, 1.5, 2)]), (coat, [circle(-6, -2, 2.6, 3)]), ('#2b3437', [circle(-6, -1.6, 1.7, 2.1), circle(6, -1.6, 1.7, 2.1)]), (WHITE, [circle(-5.4, -2.4, .7), circle(6.6, -2.4, .7)])]


def curl(body='#ffe07a', light='#fff2b5', dark='#e9ab2b'):
    """Un ricciolo di burro, largo 40, con il centro nell'origine."""
    out = [(dark, [free('M-18 6C-20 -4 -14 -12 -4 -13L13 -15C20 -15 22 -8 21 -1C20 7 15 11 8 12L-8 14C-14 14 -17 11 -18 6Z')]), (body, [free('M-18 4C-20 -5 -14 -13 -4 -14L13 -16C20 -16 22 -9 21 -2C20 5 15 9 8 10L-8 12C-14 12 -17 9 -18 4Z')]),
           (light, [free('M-12 -9C-9 -12 -6 -13 -3 -13.4L13 -15.4C16 -15.4 18 -14.4 19.2 -12.4L-4 -9.4C-7 -9 -10 -8 -12 -5.4Z')])]
    out.append((dark, [free('M4 -14.8C8 -8 8 2 4 10.4'), free('M12 -15.8C16 -9 16 0 12 9')], 1.1))
    return out + [(light, [circle(-7, -.6, 10.2, 11.2)]), (dark, [free('M-7 9C-13 8.6 -15.4 3 -14.6 -2C-13.6 -8 -8.4 -10.4 -4.2 -9C.4 -7.4 1.2 -2 -.6 1.6C-2.4 5 -7 5.4 -9.4 2.8C-11.4 .4 -10.4 -3.6 -7.6 -4.4C-5.4 -5 -3.4 -3.4 -3.8 -1.2')], 1.5)]


# ---------------------------------------------------------------- ciò che sta su ogni confezione vera
def table(wide=40, rows=6, ink='#2b3437', paper='#ffffff'):
    """La tabella dei valori nutrizionali: righe, non parole. L'origine è l'angolo in alto a sinistra."""
    step, dice = 4.4, random.Random(rows)
    tall = 6.5 + step * rows
    return [(paper, [rect(0, 0, wide, tall, 1.4)]), (ink, [rect(2.4, 2.2, wide * .62, 2, .4)]), (ink, [[(2.6, 7.6 + step * r), ((2.6 + wide * dice.uniform(.3, .46), 7.6 + step * r),)] for r in range(rows)]
            + [[(wide - 8, 7.6 + step * r), ((wide - 2.8, 7.6 + step * r),)] for r in range(rows)], 1.1)]


def barcode(wide=30, tall=17, seed=4, ink='#20272a'):
    dice, x, bars = random.Random(seed), 3.0, []
    while x < wide - 4:
        w = dice.choice((.9, .9, 1.7, 2.4))
        bars.append(rect(x, 2.4, min(w, wide - 3 - x), tall - 4.8))
        x += w + dice.choice((.9, 1.3, 1.9))
    return [(WHITE, [rect(0, 0, wide, tall, 1)]), (ink, bars)]


# ---------------------------------------------------------------- i marchi, inventati da noi
def ventoro(ink='#1d3f7a', wheat='#d99a2b', small=True):
    """Molino Ventoro: un mulino che ha le spighe per pale. Largo circa 62; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('VENTORO', .2, .075, -12, 'flat', (.36, .05), .1)
    out = moved(windmill(ink, wheat), (0, -19.5), .92) + [(ink, move(name, k=10.4))]
    if small:
        top, _ = word('MOLINO', .17, None, 0, 'flat', None, .34)
        out += [(ink, move(top, (0, -13.6), 3.1)), (ink, [[(s * 15, -15.1), ((s * 29, -15.1),)] for s in (-1, 1)], .8)]
    return out


def allegrano(ink='#ffffff', sign='#173a7a', edge='#f5c518', sun='#f5c518'):
    """Allegrano: un mezzo sole di spighe che sorge dietro il nome. Largo circa 92; l'origine è al centro dell'insegna."""
    rays = [layer for k in range(7) for layer in moved(ear(3, sun, sun, 0, False), (math.sin(math.radians(-66 + 22 * k)) * 14, -4 - math.cos(math.radians(-66 + 22 * k)) * 14), .74, -66 + 22 * k)]
    name, _ = word('ALLEGRANO', .2, .085, -12, 'flat', (.34, .05), .09)
    plate = [free('M-46 -9C-30 -15 30 -15 46 -9V9C30 14 -30 14 -46 9Z')]
    return rays + [(sun, [circle(0, -6, 12.5)]), (edge, [free('M-48 -10.6C-31 -17.4 31 -17.4 48 -10.6V10.6C31 16.4 -31 16.4 -48 10.6Z')]), (sign, plate), (ink, move(arched(move(name, k=10.6), 230), (0, 4.4)))]


def malgabella(ink='#ffffff', rock='#8fb4e0', edge=None, snow=WHITE):
    """Malgabella: la malga sotto le cime. Largo circa 80; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Malgabella', .215, .125, -20, 'round', None, .1, 10)
    name = move(name, k=10)
    out = moved(mountains(rock, rock, snow), (-24, -9.4), .42)
    if edge:                                        # un bordo chiaro tutto intorno: si stacca da qualunque fondo
        out += [(edge, name, 2.6, 'chiuse')]
    return out + [(ink, name)]
