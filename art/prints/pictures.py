"""I disegni sulle confezioni: ognuno è un elenco di strati. Uno strato è (colore, forma), oppure (colore, linee, spessore), con «chiuse» in
fondo se le linee tornano all'inizio, oppure `dots(…)`. Misure in millimetri, y verso il basso."""
import math
import random

from . import pen
from .pen import circle, free, move, poly, rect

WHITE, CREAM = '#ffffff', '#fbf3dc'


def moved(picture, at=(0, 0), k=1.0, turn=0.0, flip=False):
    return [(layer[0], move(layer[1], at, k, turn, flip), *([layer[2] * k, *layer[3:]] if len(layer) > 2 else ())) for layer in picture]


def dots(color, spots, r):
    """Tanti tondini uguali. Nel foglio ognuno è solo il suo centro: pesa un ottavo di un cerchio."""
    return color, [[spot] for spot in spots], r, 'tondini'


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


# ---------------------------------------------------------------- mare, sale e zucchero
def strands(wide, tall, seed=6, light='#ffdf8c', body='#efbc4c', dark='#c98a2a'):
    """Spaghetti distesi, tutti per il lungo. L'origine è l'angolo in alto a sinistra."""
    dice, lines = random.Random(seed), {dark: [], light: []}
    for k in range(round(tall / 2.6) + 1):
        y = k * 2.6 + dice.uniform(-.3, .3)
        lines[dark].append([(0, y), ((wide, y + dice.uniform(-.8, .8)),)])
        lines[light].append([(0, y + 1.3), ((wide, y + 1.3 + dice.uniform(-.8, .8)),)])
    return [(body, [rect(0, 0, wide, tall)]), (dark, lines[dark], .8), (light, lines[light], .9)]


def cubes(top='#ffffff', left='#f3dfe7', right='#dfb9c9', s=9):
    """Tre zollette, una sopra due. L'origine è in mezzo, dove appoggiano."""
    out, w = [], s * .87
    for x, y in ((-w * 1.12, 0), (w * 1.12, s * .1), (.6, -s * 1.42)):
        y -= s
        out += [(left, [poly([(x - w, y - s / 2), (x, y), (x, y + s), (x - w, y + s / 2)], .8)]), (right, [poly([(x, y), (x + w, y - s / 2), (x + w, y + s / 2), (x, y + s)], .8)]),
                (top, [poly([(x, y - s), (x + w, y - s / 2), (x, y), (x - w, y - s / 2)], .8)])]
    return out


def spoon(metal='#9aa8ad', light='#e4eaec', sugar='#ffffff', shade='#ecd3de'):
    """Un cucchiaio colmo, disteso, con il manico a destra: largo 74, con il centro della paletta nell'origine."""
    return [(metal, [free('M12 -1.6C22 -3.4 38 -4.2 52 -4.6C57 -4.6 57 1.4 52 1.6C38 2 24 3.4 12 3.6Z')]), (light, [free('M14 -1C24 -2.6 38 -3.2 52 -3.6C54 -3.6 54.6 -2.4 54 -1.6C40 -1.2 26 -.2 14 1Z')]),
            (sugar, [free('M-17 1C-15 -5 -10 -6 -7 -10C-3 -14.6 4 -13 7 -8.6C9.6 -5 14 -4 16 1Z')]), (shade, [free('M1 -12.4C5 -12 6.6 -9.4 8 -7.4C10 -5 14 -4 16 1H4C7 -3 3.6 -8 1 -12.4Z')]),
            (metal, [free('M-19 -.6H17.6C17 6.6 9 10.6 -1 10.6C-11 10.6 -18.4 6.4 -19 -.6Z')]), (light, [free('M-16.6 1.4C-15 6.4 -9 8.6 -2 8.6C-8 6.6 -11.6 4.6 -12.6 1.4Z')])]


def saltworks(sea='#4aaee6', deep='#2f8cc9', pile='#ffffff', shade='#cfe3f0', wide=110):
    """Le saline: mucchi di sale che si specchiano nell'acqua. L'origine è a sinistra, sul filo dell'acqua."""
    out = [(sea, [rect(0, 0, wide, 60)])]
    for x, w, h in ((14, 26, 13), (92, 30, 15), (50, 48, 25)):
        out += [(pile, [free(f'M{x - w / 2} 0C{x - w * .3} {-h * .4} {x - w * .14} {-h} {x} {-h}C{x + w * .14} {-h} {x + w * .3} {-h * .4} {x + w / 2} 0Z')]),
                (shade, [free(f'M{x + w * .02} {-h}C{x + w * .15} {-h * .97} {x + w * .3} {-h * .4} {x + w / 2} 0H{x + w * .12}C{x + w * .16} {-h * .3} {x + w * .1} {-h * .7} {x + w * .02} {-h}Z')]),
                ('#8fd0f2', [free(f'M{x - w / 2} 1.6H{x + w / 2}C{x + w * .3} {h * .3} {x + w * .12} {h * .62} {x} {h * .62}C{x - w * .12} {h * .62} {x - w * .3} {h * .3} {x - w / 2} 1.6Z')])]
    return out + [(deep, [[(x, y), ((x + w, y),)] for x, y, w in ((3, 9, 14), (74, 11, 18), (28, 17, 20), (88, 22, 16), (58, 26, 22), (6, 27, 18))], 1.3)]


# ---------------------------------------------------------------- olio, aceto, mais
def leaf(long, wide, color, vein=None, turn=0.0, at=(0, 0)):
    """Una foglia a punta che parte da `at` e va verso l'alto, poi girata."""
    out = [(color, [free(f'M0 0C{wide * .62} {-long * .26} {wide * .5} {-long * .74} 0 {-long}C{-wide * .5} {-long * .74} {-wide * .62} {-long * .26} 0 0Z')])]
    if vein:
        out.append((vein, [[(0, -long * .1), ((0, -long * .84),)]], .5))
    return moved(out, at, 1, turn)


def olives(green='#6d8b34', light='#a9bf63', wood='#6b5a35', fruit='#3f4d1e', shine='#8fa052'):
    """Un rametto d'ulivo largo 58, con tre olive. L'origine è al centro."""
    stem = free('M-28 5C-14 -3 6 -6 28 -7')
    out = [(wood, [stem], 1.1)]
    for x, y, turn, long, color in ((-22, 1.6, -38, 15, green), (-20, .8, 140, 13, light), (-11, -2.2, -26, 16, light), (-8, -3, 152, 13, green), (1, -4.8, -18, 16, green), (4, -5, 158, 13, light),
                                    (12, -6, 14, 15, light), (15, -6.4, 150, 14, green), (22, -6.8, 36, 14, green), (27, -7, 84, 14, light)):
        out += leaf(long, 6.4, color, None, turn, (x, y))
    for x, y in ((-14.6, 9), (-1.4, 9.6), (9.4, 6.4)):
        out += [(wood, [[(x, y - 5), ((x + .8, y - 11),)]], .8), (fruit, [circle(x, y, 5, 6.2)]), (shine, [circle(x - 1.7, y - 2.2, 1.3, 2)])]
    return out


def drop(color='#e0a92a', light='#ffe38a', edge='#b97f14'):
    """Una goccia d'olio alta 24, con la base nell'origine."""
    shape = lambda k: free(f'M0 {-24 * k}C{3 * k} {-17 * k} {8.6 * k} {-13 * k} {8.6 * k} {-7.6 * k}C{8.6 * k} {-2.8 * k} {4.8 * k} 0 0 0C{-4.8 * k} 0 {-8.6 * k} {-2.8 * k} {-8.6 * k} {-7.6 * k}C{-8.6 * k} {-13 * k} {-3 * k} {-17 * k} 0 {-24 * k}Z')
    return [(edge, [shape(1)]), (color, move([shape(.88)], (0, -.9))), (light, [free('M-5.6 -8C-5.6 -11 -3.4 -13.4 -1.6 -16C-2.4 -12 -3 -9 -2.6 -5.6C-4.2 -5 -5.6 -6 -5.6 -8Z')])]


def grapes(dark='#5b1530', body='#8f2447', light='#c9628a', green='#6d8b34', wood='#6b5a35'):
    """Un grappolo alto 44 con due foglie: l'origine è al centro."""
    out = [(wood, [free('M0 -13C.4 -17 1.6 -20 4 -23')], 1.8)]
    out += vine(green, (-9.6, -14.6), .92, -28) + vine('#8aa844', (11, -13.4), .8, 34)
    rows = [(-9, (-11, -3.7, 3.7, 11)), (-2, (-7.4, 0, 7.4)), (4.6, (-10.6, -3.6, 3.6, 10.6)), (11, (-7, 0, 7)), (17.4, (-3.4, 3.4)), (22.6, (0,))]
    for y, xs in rows:                              # una fila alla volta: quella sotto copre un po' quella sopra
        out += [dots(dark, [(x, y) for x in xs], 4.7), dots(body, [(x - .5, y - .5) for x in xs], 3.8), dots(light, [(x - 1.7, y - 1.8) for x in xs], 1.1)]
    return out


def vine(color, at=(0, 0), k=1.0, turn=0.0):
    """Una foglia di vite, larga 20."""
    half = 'M0 6C2 3 5 5 8.6 3.6C7.6 1.4 8.6 .4 10.4 -1.6C7.6 -2.4 7 -3.6 7.6 -6.6C5 -6 3.6 -6.4 2.8 -9.6C1.6 -8 .8 -8.4 0 -11.4'
    right = free(half)
    left = [(-right[0][0], right[0][1])] + [tuple((-x, y) for x, y in s) for s in right[1:]]
    return moved([(color, [right + pen.back(left)[1:]]), ('#4d6624', [[(0, 6), ((0, -8),)], [(0, 1), ((6, -1),)], [(0, 1), ((-6, -1),)]], .6)], at, k, turn)


def corn(kernel='#f7cf3c', light='#ffe88a', dark='#d99a1c', green='#5f8f33', pale='#8fb955'):
    """Una pannocchia con le sue foglie aperte, alta 62: la base è nell'origine."""
    out = leaf(34, 20, pale, None, -34, (-2, 0)) + leaf(34, 20, pale, None, 34, (2, 0))
    out.append((dark, [free('M0 -2C8.6 -2 11 -12 10.6 -26C10.2 -42 6 -58 0 -62C-6 -58 -10.2 -42 -10.6 -26C-11 -12 -8.6 -2 0 -2Z')]))
    seeds, shine = [], []
    for r in range(13):                             # tredici file di chicchi, sempre più corte verso la punta
        y = -9 - r * 3.9
        half = 10.4 * math.sqrt(max(0, 1 - ((y + 24) / 38) ** 2)) if y < -24 else 10.4
        n = 5 if half > 7.4 else 4 if half > 5 else 3 if half > 3 else 1
        for c in range(n):
            x = (c - (n - 1) / 2) * 2 * half / n
            seeds.append((x, y))
            if c == n // 2 - 1 or n == 1:
                shine.append((x - .3, y - .7))
    out += [dots(kernel, seeds, 1.85), dots(light, shine, .7)]
    return out + leaf(30, 19, green, None, -15, (-5, 1)) + leaf(30, 19, green, None, 15, (5, 1)) + leaf(21, 17, pale, None, 0, (0, 1.6))


def couscous(china='#ffffff', shade='#d9d3c6', ring='#c8502c', grain='#f3cd6e', dark='#d9a23c'):
    """Un piatto di couscous con le verdure, largo 66: l'origine è al centro dell'orlo."""
    dice = random.Random(11)
    spots = [(dice.uniform(-25, 25), dice.uniform(-19, -1)) for _ in range(170)]
    spots = [(x, y) for x, y in spots if y > -20 * (1 - (x / 27) ** 2) + 1.6]
    out = [(dark, [free('M-28 1C-27 -10 -16 -20 0 -20C16 -20 27 -10 28 1Z')]), dots(grain, spots, 1.15)]
    for x, y, turn in ((-15, -10, 20), (3, -16.4, -14), (17, -8.6, 30), (-3, -5, 8)):      # carote a rondelle
        out += moved([('#d9621b', [circle(0, .7, 4.5, 3.4)]), ('#f58a34', [circle(0, 0, 4.5, 3.2)]), ('#ffb063', [circle(0, 0, 2, 1.4)])], (x, y), 1, turn)
    for x, y, turn in ((-7.6, -14.4, -24), (10.6, -11.6, 16), (-19.4, -4.4, -10), (9, -3.6, -18)):   # zucchine a mezzaluna
        out += moved([('#3f7a35', [free('M-4.6 1.6C-4.6 -4.6 4.6 -4.6 4.6 1.6Z')]), ('#d6e8a4', [free('M-3.4 1.6C-3.4 -2.8 3.4 -2.8 3.4 1.6Z')])], (x, y), 1, turn)
    peas = ((-11.4, -5.6), (15.6, -3.2), (-1.6, -11.2), (20, -5.4))                          # ceci
    out += [dots('#c9812a', [(x, y + .4) for x, y in peas], 2.3), dots('#efc27a', [(x - .3, y) for x, y in peas], 1.9)]
    out += leaf(9, 6.4, '#4f9a3c', '#c9e29a', -26, (0, -18)) + leaf(9, 6.4, '#6fb54c', '#c9e29a', 30, (.6, -18))
    return out + [(shade, [free('M-11 13H11L13 17H-13Z')]), (china, [free('M-33 -1H33C32 9 18 15 0 15C-18 15 -32 9 -33 -1Z')]), (shade, [free('M33 -1C32 9 18 15 0 15C-3 15 -6 14.9 -9 14.5C8 13.6 22 8.6 25 -1Z')]),
                  (ring, [free('M-32.3 2.4H32.3C31.7 4 30.6 5.4 29.2 6.7H-29.2C-30.6 5.4 -31.7 4 -32.3 2.4Z')])]


# ---------------------------------------------------------------- dal frigo
def heart(color='#ffffff', k=1.0):
    """Un cuore largo 20 e alto 18, con il centro nell'origine."""
    return [(color, move([free('M0 9C-7 4.4 -10 .6 -10 -3.6C-10 -7 -7.6 -9 -5 -9C-2.8 -9 -1 -7.8 0 -5.8C1 -7.8 2.8 -9 5 -9C7.6 -9 10 -7 10 -3.6C10 .6 7 4.4 0 9Z')], k=k))]


def glass(edge='#b9cfe0', body='#e4f0f8', milk='#ffffff', shade='#e3e4ee'):
    """Un bicchiere di latte alto 40, con la base nell'origine."""
    return [(edge, [poly([(-12.6, -40), (12.6, -40), (9.6, 0), (-9.6, 0)], [1.4, 1.4, 3, 3])]), (body, [poly([(-11.4, -39), (11.4, -39), (8.6, -1.4), (-8.6, -1.4)], [1, 1, 2, 2])]),
            (milk, [poly([(-10.9, -32), (10.9, -32), (8.5, -2), (-8.5, -2)], [1, 1, 2, 2])]), (shade, [poly([(4.6, -32), (10.9, -32), (8.5, -2), (3.4, -2)], [0, 1, 2, 0])]),
            (shade, [circle(0, -32, 10.9, 1.9)]), (milk, [circle(-.6, -32.2, 9.8, 1.4)]), (WHITE, [poly([(-8.6, -28), (-6.6, -28), (-5.4, -7), (-7.2, -7)], .9)])]


def strawberry(body='#e0352f', dark='#b3211f', light='#ff7a68', green='#4f9a3c', seed='#ffd98a'):
    """Una fragola alta 30, con il centro nell'origine."""
    seeds = [(-6.4, -4), (-.6, -5), (5.4, -4), (-8.4, 1), (-3, .6), (2.6, .8), (8, 1), (-5.4, 5.8), (0, 6), (5.4, 5.8), (-2.4, 10.4), (2.6, 10.4)]
    out = [(dark, [free('M0 16C-7 13 -13.4 5 -13.4 -2.6C-13.4 -8.6 -8.4 -11 -4 -10H4C8.4 -11 13.4 -8.6 13.4 -2.6C13.4 5 7 13 0 16Z')]), (body, [free('M-1 14.6C-7.4 11.6 -12.6 4.4 -12.6 -2.8C-12.6 -8 -8.2 -10 -4 -9.2H3C7 -10 10.6 -8 10.6 -3C10.6 4 5 11.6 -1 14.6Z')]),
           (light, [free('M-10.6 -3C-10.6 -6.4 -8.4 -7.8 -6 -7.6C-8.4 -5.6 -9 -2 -8.2 1.6C-9.8 .4 -10.6 -1.4 -10.6 -3Z')]), dots(seed, seeds, .95)]
    for turn in (-74, -38, 0, 38, 74):
        out += leaf(9.4, 5.6, green if turn % 4 else '#6fb54c', None, turn, (0, -8.4))
    return out + [(green, [free('M-1 -9C-1 -12 0 -14.6 2 -16.4L3.8 -15C2.2 -13.4 1.4 -11.4 1.4 -9Z')])]


def cloud(color='#ffffff', shade=None):
    """Una nuvola larga 84 e alta 40, con il centro nell'origine."""
    puffs = [(-28, 5, 13.6), (-13, -5.6, 15), (8, -8.6, 17), (27, 3.6, 14.6)]
    body = [circle(*p) for p in puffs] + [rect(-41, 0, 82, 19, 9.5)]
    return ([(shade, move(body, (0, 2.6)))] if shade else []) + [(color, body)]


def swirl(cream='#ffffff', shade='#e6e0d2', dark='#c9bda6'):
    """Un ciuffo di panna fatto con la bocchetta a stella, alto 33 e largo 42, con la base nell'origine."""
    out = []
    for w, y, h in ((21, 0, 12.4), (15.6, -8.6, 11), (10, -16.4, 9.4)):
        n = 5 if w > 18 else 4 if w > 12 else 3
        body = free(f'M{-w} {y - h * .3}C{-w * 1.02} {y - h * .8} {-w * .7} {y - h} {-w * .3} {y - h}H{w * .3}C{w * .7} {y - h} {w * 1.02} {y - h * .8} {w} {y - h * .3}C{w * .96} {y + h * .2} {-w * .96} {y + h * .2} {-w} {y - h * .3}Z')
        out += [(dark, move([body], (0, 1.1))), (cream, [body])]
        step = 1.5 * w / n                          # le coste girano tutte dallo stesso lato
        out.append((shade, [free(f'M{x - step * .3} {y - h * .74}C{x + step * .3} {y - h * .66} {x + step * .42} {y - h * .3} {x + step * .2} {y - h * .1}') for x in (step * (k - (n - 1) / 2) for k in range(n))], 1.7))
    return out + [(dark, [free('M-4.6 -23.4C-5 -28 -2.4 -31 1.6 -34.4C1.4 -31 5.4 -29 4.8 -23.6C2.4 -22 -2 -22 -4.6 -23.4Z')]), (cream, [free('M-4.6 -24.4C-5 -29 -2.4 -32 1.6 -35.4C1.4 -32 5.4 -30 4.8 -24.6C2.4 -23 -2 -23 -4.6 -24.4Z')])]


def jug(china='#ffffff', shade='#d5dfe6', edge='#a9bac5', cream='#fff8e6', band='#1f58b5'):
    """Un bricco inclinato che versa la panna: largo 62 e alto 52, con il centro nell'origine."""
    body = free('M-11 -17H15C16.6 -8 20 -3 20 5C20 15 13 20 2 20C-9 20 -16 15 -16 5C-16 -3 -12.6 -8 -11 -17Z')
    pot = [(edge, [free('M17 -9C27 -13 33 -6 29 2C26.6 7 22.6 9.4 18.6 9.6L19.4 5.2C22.4 4.6 24.4 2.6 25.4 -.4C26.8 -5 23.6 -7.6 18 -5Z')]), (china, [body, free('M-11 -17C-14 -17 -18 -18.4 -21 -21C-17 -21.4 -13 -21.4 -9 -21H14.6C15.4 -20 15.4 -18 15 -17Z')]),
           (shade, [free('M9 -17H15C16.6 -8 20 -3 20 5C20 15 13 20 2 20C-.4 20 -2.6 19.8 -4.6 19.3C5 18 11 12 11 3C11 -5 9.4 -10 9 -17Z')]), (band, [free('M-15.9 3H20C20.1 5.6 19.8 7.9 19 10H-15.1C-15.8 7.9 -16.1 5.6 -15.9 3Z')])]
    return moved(pot, (4, 1), .96, -34) + [(cream, [free('M-22 -4.6C-25.4 -5 -27 -2.6 -27 2V26H-22V4C-22 0 -21 -1.4 -18.4 -3.4Z')]), (edge, [[(-24.4, 2), ((-24.4, 26),)]], .7)]


def mozzarella(white='#ffffff', shade='#dce6ec', edge='#a9c0cd', cut='#fbf8ef'):
    """Una mozzarella intera e, accanto, le fette con il pomodoro: larga 74, con il centro nell'origine."""
    out = [(edge, [circle(-17, 1.4, 18.6, 16.6)]), (shade, [circle(-17, 0, 18.6, 16.6)]), (white, [circle(-19.4, -2.2, 15, 13)])]
    for x, red in ((4, True), (12, False), (20, True), (28, False)):
        if red:
            out += [('#a92320', [circle(x + 1, 3, 8.6, 13.4)]), ('#cf2e2b', [circle(x, 2.4, 8.6, 13.4)]), ('#f0635a', [circle(x - .6, 2.4, 6.6, 11)])]
        else:
            out += [(edge, [circle(x + 1.2, 1.8, 9, 14.4)]), (shade, [circle(x + .4, 1, 9, 14.4)]), (cut, [circle(x - .8, 1, 8.2, 13.6)]), (white, [circle(x - 1.4, -.4, 5.8, 10)])]
    return out


def basil(green='#3f8f3a', light='#6fb54c', vein='#c9e29a'):
    """Un ciuffo di basilico largo 32: le foglie partono dall'origine."""
    return leaf(17, 13, green, vein, -58) + leaf(17, 13, green, vein, 58) + leaf(18, 13, light, vein, 0)


def ricotta(white='#ffffff', shade='#e2e8e0', dark='#bccabd'):
    """Una ricotta appena tolta dalla fuscella, con le sue righe: larga 50 e alta 28, con la base nell'origine."""
    body = free('M-25 -2C-24 -12 -21 -20 -17 -25C-14 -27.6 14 -27.6 17 -25C21 -20 24 -12 25 -2C20 1.6 -20 1.6 -25 -2Z')
    out = [(dark, move([body], (0, 1.5))), (white, [body]), (shade, [free('M8 -27C13 -27 16.4 -26 17 -25C21 -20 24 -12 25 -2C21.6 .4 14 1 6 1C13 -6 13 -19 8 -27Z')])]
    for a, y in ((24, -5.4), (22.6, -10.6), (20.8, -15.8), (18.6, -20.6)):
        out.append((dark, [free(f'M{-a} {y}C{-a * .5} {y + 2.2} {a * .5} {y + 2.2} {a} {y}')], 1))
    return out + [(dark, [circle(0, -24.6, 16.8, 2.9)]), (white, [circle(0, -25.3, 16.4, 2.5)])]


def hen(body='#c8622c', dark='#9a4318', light='#e58a4d', comb='#cf2e2b', beak='#f5b52e'):
    """Una gallina di profilo che guarda a sinistra, alta 50, con i piedi nell'origine."""
    return [(beak, [[(-3, -8), ((-3, -1),)], [(5, -8), ((5, -1),)], [(-3, -1), ((-7, 0),)], [(-3, -1), ((0, 0),)], [(5, -1), ((1.4, 0),)], [(5, -1), ((8.4, 0),)]], 1.5),
            (dark, [free('M14 -20C18 -30 24 -38 31 -38C30 -34 30.6 -32 32 -29.6C29.6 -28 29.4 -26 30 -23C26 -21 22 -16 16 -14Z')]),
            (comb, [free('M-18 -43C-20.4 -47 -17.6 -49.6 -15.4 -48C-15 -51.4 -11 -51.6 -10.4 -48.4C-8 -49.6 -6 -47.6 -7.4 -44Z')]),
            (body, [free('M-14 -45C-9.4 -45 -6.4 -42 -5.6 -37.6C-4.6 -32 0 -29.4 7 -29C15 -28.6 21 -26 22 -19.6C22.4 -10.6 13 -6 1 -6C-11 -6 -19.4 -12.6 -20 -22.6C-20.2 -27 -19 -31 -19.6 -36.4C-20.2 -41 -18 -45 -14 -45Z')]),
            (light, [free('M-1 -23C5 -25.4 13 -24 17.4 -19C14 -12.4 4.6 -10.4 -1.6 -14C-5 -16.4 -4.6 -21.4 -1 -23Z')]), (dark, [free('M2 -19C6 -20 10.4 -19 14 -16.6'), free('M1.4 -15.4C5 -14.6 8 -14.4 11 -15')], .9),
            (beak, [free('M-19.4 -40.4L-25.4 -37.6L-19.4 -35.4Z')]), (comb, [free('M-19 -35.4C-21.4 -33 -21 -29 -18.8 -28.6C-16.6 -29 -16.6 -33 -17.6 -35.4Z')]), (WHITE, [circle(-14.6, -39.6, 1.7)]), ('#2b1b12', [circle(-15, -39.6, 1)])]


def egg(shell='#f0c9a0', shade='#dba877', light='#fbe6cd'):
    """Un uovo in piedi alto 24, con il centro nell'origine."""
    shape = free('M0 -12.6C5.4 -12.6 9 -4 9 2C9 8 5 12 0 12C-5 12 -9 8 -9 2C-9 -4 -5.4 -12.6 0 -12.6Z')
    return [(shade, [shape]), (shell, move([shape], (-.8, -.7), .92)), (light, [circle(-3.4, -3, 2, 3.4)])]


def chocolate(body='#6b3b20', light='#8f5530', dark='#45220f'):
    """Quattro quadretti di cioccolato, larghi 30, con il centro nell'origine."""
    out = [(dark, [rect(-15, -10, 30, 20.6, 1.6)]), (body, [rect(-15, -10.6, 30, 20, 1.6)])]
    for x in (-14, .4):
        for y in (-9.6, -.4):
            out += [(light, [rect(x, y, 13.6, 8.4, .8)]), (body, [rect(x + 1.8, y + 1.7, 10, 5, .6)])]
    return out


def tortellino(body='#f6cd62', light='#ffe6a0', dark='#c98a26', hole='#a8691c'):
    """Un tortellino largo 25 e alto 22, con il centro nell'origine: l'anello, con la punta del cappello in alto."""
    ring = free('M0 -11.6C2.6 -8.6 5.4 -6.4 8.4 -4.4C12 -2 13 1.4 11.8 4.6C10 9 5 10.6 0 10.6C-5 10.6 -10 9 -11.8 4.6C-13 1.4 -12 -2 -8.4 -4.4C-5.4 -6.4 -2.6 -8.6 0 -11.6Z')
    return [(dark, move([ring], (0, 1.1))), (body, [ring]), (light, [free('M0 -9.6C2 -7.2 4.4 -5.2 7 -3.6C4 -4.4 2 -4.6 0 -4.6C-3 -4.6 -6.4 -3.6 -8.6 -.4C-9.6 1.2 -10.4 2.4 -10.8 1.6C-10.8 -.6 -9.6 -2.2 -7.6 -3.5C-4.8 -5.2 -2 -7.2 0 -9.6Z')]),
            (hole, [circle(.4, 2.4, 4.8, 2.5)]), (dark, [free('M-6.4 -.6C-3 -3.2 4 -3.2 7.2 -.4'), free('M-1.4 5.6C-1 7.4 -1.6 9 -2.8 10.2')], .9)]
