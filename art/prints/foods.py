"""I disegni della fase 2, con le stesse regole di pictures.py: strati di colore, misure in millimetri, y verso il basso."""
import math
import random

from . import pictures as P
from .pen import bend, circle, free, move, poly, rect

WHITE, CREAM = P.WHITE, P.CREAM


def blob(r, seed, bumps=9, rough=.08, ry=None):
    """Un tondo un po' irregolare, con il centro nell'origine: curve morbide fra punti a distanza diversa."""
    dice, ry = random.Random(seed), r if ry is None else ry
    spots = [(math.cos(math.tau * k / bumps) * r * (q := 1 + dice.uniform(-rough, rough)), math.sin(math.tau * k / bumps) * ry * q) for k in range(bumps)]
    out, n = [spots[0]], bumps
    for k in range(n):                                                      # da un punto al prossimo con una curva che passa liscia da tutti e due
        a, b, c, d = spots[k - 1], spots[k], spots[(k + 1) % n], spots[(k + 2) % n]
        out.append((tuple(q + (s - p) / 6 for p, q, s in zip(a, b, c)), tuple(q - (s - p) / 6 for p, q, s in zip(b, c, d)), c))
    return out


# ---------------------------------------------------------------- conserve
def plum_tomato(body='#dc3a2c', dark='#a81f1c', light='#ff7d62'):
    """Un pomodoro lungo già pelato, alto 40: il centro è nell'origine."""
    shape = free('M0 -18C8.6 -18 13 -11 13 -2C13 9 7.6 20 0 20C-7.6 20 -13 9 -13 -2C-13 -11 -8.6 -18 0 -18Z')
    return [(dark, [shape]), (body, move([shape], (-1, -1.1), .93)), (light, [free('M-9.8 -2C-9.8 -8 -7 -12.6 -3.4 -13.8C-6 -9.6 -7 -3 -6.2 5C-8.4 4.6 -9.8 1.6 -9.8 -2Z')]),
            (dark, [free('M5.6 -12C8.4 -6 8.6 3 6 10')], .9), (dark, [circle(0, -15.6, 3.4, 1.5)]), (light, [circle(-.4, -15, 2, .7)])]


def tuna(back='#17508f', side='#bfe3f2', belly='#ffffff', fin='#f5c518'):
    """Un tonno che salta verso sinistra, lungo 74: il centro è nell'origine."""
    body = free('M-36 2C-28 -9 -12 -14 4 -11.6C14 -10 22 -5.6 28 -.6C24 3.6 14 9 2 10.6C-12 12.4 -28 9.6 -36 2Z')
    return [(back, [free('M26 -1C30 -7 34 -12 39 -15C36.6 -8 36 -3 37.4 1C39 6 40 10 39.4 14C34 10.6 29 5 26 1.6Z'), free('M-6 -12C-3 -17.6 2 -20 7 -20.6C5 -17 5 -14 6.4 -10.8Z')]),
            (side, [body]), (back, [free('M-36 2C-28 -9 -12 -14 4 -11.6C14 -10 22 -5.6 28 -.6C18 -3.6 6 -3.6 -6 -1.6C-18 .6 -28 2 -36 2Z')]), (belly, [free('M-33 4.4C-24 6 -8 7.6 8 4.6C15 3.4 21 1.6 25.6 1.4C20 5.6 12 9.2 2 10.6C-11 12.4 -25 10.4 -33 4.4Z')]),
            (back, [free('M-15 1C-8 3 -3 7.4 0 13.4C-7 12.4 -13.6 7.6 -15 1Z')]), (fin, [free(f'M{x} {y}L{x + 3.2} {y - 2.6}L{x + 3} {y + .8}Z') for x, y in ((11, -8.8), (15.4, -7.2), (19.6, -5))]),
            (WHITE, [circle(-26.4, -1.8, 2.3)]), ('#20272a', [circle(-26.8, -1.8, 1.3)]), (back, [free('M-20.4 -6C-18 -2.6 -18 2.4 -20 5.6')], .9)]


def ring_pull(steel='#dfe6e8', dark='#8d9a9f'):
    """La linguetta ad anello di una scatoletta, larga 26 e vista da sopra: il perno è nell'origine, l'anello va in giù."""
    return [(dark, [circle(0, 13.6, 12.6)]), (steel, [circle(0, 12.9, 12.6)]), (dark, [circle(0, 15.2, 8)]), (steel, [rect(-5, -4, 10, 9, 4)]), (dark, [circle(0, 0, 2.2)]), (steel, [circle(-.3, -.4, 1.5)])]


def pull_tab(steel='#f4f7f8', shade='#aebabf', hole='#d5dde0'):
    """L'anello d'acciaio chiaro di un barattolo che si apre a strappo, largo 24 e visto da sopra: il perno è nell'origine, l'anello va in giù."""
    ring = free('M-6 -3C-6 -7 6 -7 6 -3C6 1 12 6 12 15C12 22.6 6.6 27 0 27C-6.6 27 -12 22.6 -12 15C-12 6 -6 1 -6 -3Z')
    return [(shade, move([ring], (.6, 1.4), 1.05)), (steel, [ring]), (shade, [circle(0, 15.6, 7.8, 7.2)]), (hole, [circle(0, 16.2, 7.2, 6.4)]), (shade, [circle(0, -.6, 2.6)]), (steel, [circle(-.3, -1, 1.7)])]


def berries(ink='#3c1a63', body='#6a3aa0', light='#b48fdd', green='#5f9a3c'):
    """Un mucchietto di more e mirtilli con due foglie, largo 54: il centro è nell'origine."""
    out = P.leaf(24, 14, green, '#c9e29a', -64, (-8, 2)) + P.leaf(24, 14, '#4b8231', '#c9e29a', 60, (8, 1)) + P.leaf(18, 11, '#7bb155', '#c9e29a', -8, (0, -6))
    for x, y, k in ((-10, 3, 1.1), (8.6, 2, 1.2)):
        spots = [(x + k * 4.3 * (c - (n - 1) / 2), y + k * 3.7 * (r - 2)) for r, n in enumerate((2, 3, 4, 3, 2)) for c in range(n)]
        out += [P.dots(ink, spots, 3.1 * k), P.dots(body, [(a - .3, b - .3) for a, b in spots], 2.4 * k), P.dots(light, [(a - 1, b - 1.1) for a, b in spots], .75 * k)]
    for x, y in ((-20.6, 9), (-1, 12.6), (20, 9.6)):
        out += [('#1d2f63', [circle(x, y, 5.2)]), ('#3b55a5', [circle(x - .6, y - .7, 4.3)]), ('#1d2f63', [poly([(x + math.cos(a) * r, y - 1 + math.sin(a) * r) for a, r in ((math.tau * k / 10, 2.3 if k % 2 == 0 else 1) for k in range(10))])]), ('#93a6de', [circle(x - 2.4, y - 2.4, .9)])]
    return out


def tomato(body='#dc3a2c', dark='#a81f1c', light='#ff8a70', green='#3f8f3a', pale='#6fb54c'):
    """Un pomodoro intero con il suo picciolo, largo 40: il centro è nell'origine."""
    shape = free('M0 -15C5 -18.6 13 -17.6 17 -11.6C21.6 -4.6 20.6 6.4 14 12.6C9 17 4 17.6 0 17C-4 17.6 -9 17 -14 12.6C-20.6 6.4 -21.6 -4.6 -17 -11.6C-13 -17.6 -5 -18.6 0 -15Z')
    star = [q for turn in (-96, -52, -8, 46, 92) for q in move([free('M0 1.6C3 -1.6 3.4 -6 .6 -11.6C-2.6 -7 -3.2 -2 0 1.6Z')], (0, -13.4), 1, turn)]
    return [(dark, [shape]), (body, move([shape], (-1, -1), .93)), (light, [free('M-15.4 -3C-15.4 -8 -12.4 -11.6 -8.6 -12.4C-11 -8.6 -12.4 -4 -11.6 1.6C-13.8 1 -15.4 -.6 -15.4 -3Z')]),
            (dark, [circle(0, -12.6, 7.4, 2.4)]), (green, star), (pale, [[(0, -13), ((1.6, -20.4),)]], 2)]


def chickpea(body='#ecc98a', dark='#b98c46', light='#f9e4b8'):
    """Un cece, largo 18: il centro è nell'origine."""
    shape = free('M1 -8C6 -8 9 -4.6 9 .2C9 5 5.4 8.2 .4 8.2C-4.8 8.2 -8 5 -8 .8C-8 -1.4 -9.4 -2.6 -10.4 -5.2C-7.4 -4.6 -5 -8 1 -8Z')
    return [(dark, move([shape], (.2, 1))), (body, [shape]), (light, [circle(2.6, -3.6, 3, 2)]), (dark, [free('M-8.4 -3.8C-4 -4.2 -2.4 -1 -3 3.4')], 1)]


def borlotto(body='#c8744c', dark='#7d3a22', light='#eeb092', streak='#96452b'):
    """Un fagiolo borlotto, lungo 24: il centro è nell'origine."""
    shape = free('M-5 -7.4C0 -8.8 7 -8 10.4 -4C13.4 -.2 12.4 5.6 8 6.6C4.6 7.2 3 4.2 0 4.2C-3 4.2 -4.6 7.2 -8 6.6C-12.6 5.6 -13 -4.6 -5 -7.4Z')
    return [(dark, move([shape], (.2, 1.3), 1.03)), (body, [shape]), (light, [free('M-9.4 -1C-7 -5.8 -2.6 -7 3 -6.4C-2 -5 -5 -3 -6.8 .8Z')]), (streak, [free('M3 1C5 -.6 7 0 9.6 -1.6'), free('M6 4C7.4 3 8.6 3 10 1.8')], 1.2)]


def pea(body='#74c043', dark='#3f8a26', light='#c8ee94'):
    """Un pisello, largo 15: il centro è nell'origine."""
    return [(dark, [circle(.2, .8, 7.6)]), (body, [circle(0, 0, 7.4)]), (light, [circle(-2.4, -2.7, 2.1, 1.7)])]


def pod(shell='#4f9a2f', inside='#a9dc6c', edge='#2f7020'):
    """Un baccello aperto con sei piselli, lungo 82: il centro è nell'origine."""
    out = [(edge, [free('M-41 -3C-30 -15 24 -17 39 -5L44 -9L42.4 -2C30 15 -24 17 -41 -3Z')]), (shell, [free('M-39.4 -3.4C-29 -13.6 23 -15.4 38.6 -4.4L41.4 -6L40.4 -2.6C29 12.8 -23 15 -39.4 -3.4Z')]), (inside, [free('M-33 -3C-22 -10 20 -11 34 -3C22 6.6 -20 8 -33 -3Z')])]
    for x, k in ((-22, .78), (-12.4, .94), (-1.4, 1.02), (9.8, .98), (20, .82)):
        out += P.moved(pea(), (x, -2.6), k)
    return out + [(shell, [free('M-39.4 -3.4C-23 8 24 7 40.4 -2.6C29 13 -23 15.2 -39.4 -3.4Z')]), (inside, [free('M-29 4.4C-12 10.4 14 9.6 29 4')], .9)]


def kernel(body='#f8cb30', dark='#d6921a', light='#fff0a0'):
    """Un chicco di mais, largo 13: il centro è nell'origine."""
    shape = poly([(-6.4, -5.4), (6.4, -5.4), (3.8, 6.4), (-3.8, 6.4)], [3.4, 3.4, 2, 2])
    return [(dark, move([shape], (.2, .9))), (body, [shape]), (light, [circle(-1.4, -2.6, 2.8, 1.5)])]


def mortar(stone='#eef0ea', shade='#c3c9c2', wood='#b97a3e', dark='#8a5526', paste='#5da53c', bright='#9ccc5a'):
    """Un mortaio di marmo pieno di pesto, con il pestello di legno: largo 46 e alto 46, con la base nell'origine."""
    return [(dark, [free('M7 -25L19 -47C20.6 -49.6 25 -47.4 23.6 -44.6L13 -23Z')]), (wood, [free('M8 -25L19.6 -46.4C20.8 -48 23.4 -46.6 22.6 -44.8L12 -23Z')]),
            (shade, [free('M-9 -3H9L12 0H-12Z'), free('M-23 -25H23C23 -12 14 -2.4 0 -2.4C-14 -2.4 -23 -12 -23 -25Z')]), (stone, [free('M-23 -25H14C15 -13 7 -4 -6 -3C-16.6 -5.4 -23 -14 -23 -25Z')]),
            (shade, [circle(0, -25, 23.4, 5.4)]), (stone, [circle(0, -25.6, 23.4, 5)]), ('#3d7a2c', [circle(0, -25.4, 19, 3.6)]), (paste, [free('M-18.6 -25.6C-14 -31 -6 -32.4 1 -30.6C8 -32 15 -29.4 18.6 -25.6C12 -22 -12 -22 -18.6 -25.6Z')]),
            (bright, [free('M-12 -27.6C-8 -30 -4 -30 -.6 -28.6'), free('M4 -27C7 -28.8 10 -28.6 12.6 -27')], 1.4), ('#fff3d0', [circle(-4.6, -26.4, 2.4, 1.5), circle(8.4, -25.2, 2.2, 1.4)])]


def pine_nut(body='#f6e3b4', dark='#cfa964'):
    """Un pinolo, lungo 12: il centro è nell'origine."""
    shape = free('M-6 .4C-5 -2.6 0 -3.6 3.6 -2.4C6 -1.4 6 1.6 3.6 2.4C0 3.6 -5 3 -6 .4Z')
    return [(dark, move([shape], (.2, .7))), (body, [shape])]


def fry(body='#f9cf4e', light='#ffe892', dark='#d99a22', long=40):
    """Una patatina fritta a bastoncino, in piedi: la base è nell'origine."""
    return [(dark, [poly([(-3.4, 0), (-3, -long), (1, -long - 1.6), (4, -long + .6), (4, 0)], .8)]), (body, [poly([(-3.4, 0), (-3, -long), (1.4, -long + .6), (1.4, 0)], .6)]), (light, [poly([(-3, -long), (1, -long - 1.6), (4, -long + .6), (1.4, -long + .8)], .4)])]


def dollop(sauce='#cf2e2b', dark='#9c1f18', light='#f0705c', wide=56):
    """Una cucchiaiata di salsa con il ricciolo in cima, larga 56 e alta 26: la base è nell'origine."""
    w = wide / 56
    shape = free('M-28 -3C-27 -9 -20 -10 -15 -13C-12 -18 -6 -18.4 -3 -21C-1.4 -23 -.6 -25.4 3.6 -27C2.6 -23.6 5.6 -22 8 -19.4C11 -16.4 14.6 -15.4 17 -11.4C22 -9.4 28 -8.4 28 -3C28 1.6 14 2.6 0 2.6C-14 2.6 -28 1.6 -28 -3Z')
    return [(dark, pen_wide([shape], w, 1.4)), (sauce, pen_wide([shape], w)), (light, pen_wide([free('M-21 -5C-12 -2.6 4 -3 13 -7.4'), free('M-10 -13C-4 -10.6 4 -11.6 9 -14.6')], w), 1.7)]


def pen_wide(loops, k, down=0.0):
    """Allarga un disegno di lato, e se serve lo abbassa."""
    return bend(loops, lambda p: (p[0] * k, p[1] + down))


def lemon(body='#fbdc3c', dark='#dba91a', light='#fff3a0', green='#4f9a3c'):
    """Un limone intero con una foglia, largo 42: il centro è nell'origine."""
    shape = free('M-15 -6C-11 -13 2 -15 10 -10C13 -8 15 -6.6 20 -5.4C22 -3 21 1 18 2.4C14 11 2 15 -8 11C-12 9.4 -14.6 7 -18.6 5.6C-21 3 -19.6 -2.6 -15 -6Z')
    return P.leaf(17, 9, green, '#c9e29a', 28, (11, -9)) + [(dark, [shape]), (body, move([shape], (-.7, -.9), .93)), (light, [free('M-11.6 -4C-8.6 -8.4 -3 -9.8 1.6 -9C-3.4 -7.4 -7 -4 -8.6 .4C-10.8 0 -12.4 -2 -11.6 -4Z')])]


# ---------------------------------------------------------------- bevande
def hops(body='#8fb04a', dark='#5d7f2b', light='#c3d98a'):
    """Un cono di luppolo con una foglia, alto 30: il gambo è nell'origine, il cono scende."""
    out = P.leaf(17, 12, dark, light, -62, (0, 1)) + [(dark, [free('M0 0C.6 -3 2 -5 4.6 -6.4')], 1.3)]
    for r, (y, n, wide) in enumerate(((24, 1, 0), (20, 2, 6), (15.4, 3, 11), (10.6, 3, 13), (6, 3, 11), (2.4, 2, 6))):
        for c in range(n):
            x = (c - (n - 1) / 2) * (wide / max(1, n - 1) if n > 1 else 0)
            out += moved_leaf(x, y, body if (c + r) % 2 else light, dark)
    return out


def moved_leaf(x, y, color, edge):
    """Una scaglia del luppolo, con la punta in giù."""
    scale = free('M0 7C-4.4 4 -4.8 -2.6 0 -4.4C4.8 -2.6 4.4 4 0 7Z')
    return [(edge, move([scale], (x, y + .7), 1.08)), (color, move([scale], (x, y)))]


def citrus(peel='#f5862b', pith='#fff3dc', flesh='#ffa64a', line='#ffd9a3', r=17):
    """Una fetta tonda di arancia o di limone: il centro è nell'origine."""
    out = [(peel, [circle(0, 0, r)]), (pith, [circle(0, 0, r * .88)])]
    for k in range(8):
        a0, a1, mid = math.tau * (k + .07) / 8, math.tau * (k + .93) / 8, math.tau * (k + .5) / 8
        far, near = r * .8, r * .13
        out.append((flesh, [poly([(math.cos(mid) * near, math.sin(mid) * near), (math.cos(a0) * far, math.sin(a0) * far), (math.cos(mid) * far * 1.05, math.sin(mid) * far * 1.05), (math.cos(a1) * far, math.sin(a1) * far)], [.5, 1.6, 4, 1.6])]))
    return out + [(line, [[(math.cos(a) * r * .34, math.sin(a) * r * .34), ((math.cos(a) * r * .62, math.sin(a) * r * .62),)] for a in (math.tau * (k + .5) / 8 for k in range(8))], .9)]


def orange(body='#f5862b', dark='#d9651a', light='#ffb563', green='#4f9a3c'):
    """Un'arancia intera con due foglie, larga 36: il centro è nell'origine."""
    return [(dark, [circle(0, 0, 18)]), (body, [circle(-.9, -.9, 16.7)]), (light, [circle(-6.6, -7, 4.6, 3.6)])] + P.leaf(17, 10, green, '#c9e29a', 38, (1, -15)) + P.leaf(14, 8.6, '#6fb54c', '#c9e29a', -52, (0, -15.4))


def apple(body='#d6342b', dark='#9d1c1c', light='#ff8d74', green='#4f9a3c', wood='#6b4424'):
    """Una mela intera con la foglia, larga 42: il centro è nell'origine."""
    shape = free('M0 -13C5 -17.6 14 -17 18.4 -10.6C22.6 -3.6 20 8.6 13.6 15.4C9.6 19.6 4.4 19.4 0 17.4C-4.4 19.4 -9.6 19.6 -13.6 15.4C-20 8.6 -22.6 -3.6 -18.4 -10.6C-14 -17 -5 -17.6 0 -13Z')
    return [(dark, [shape]), (body, move([shape], (-.9, -.8), .94)), (light, [free('M-15.6 -2C-16 -7.6 -12.6 -11.6 -8.6 -12C-11.6 -8.6 -12.6 -3.6 -11.4 2.6C-13.8 1.8 -15.4 .4 -15.6 -2Z')]), (dark, [circle(0, -12.4, 6, 2)]), (wood, [free('M0 -12C0 -16 1 -19.6 3.4 -22.6')], 2.2)] + P.leaf(18, 9.6, green, '#c9e29a', 62, (1.4, -16.6))


def apple_half(skin='#d6342b', flesh='#fff4d4', core='#ecd79c', seed='#6b3a1e'):
    """Mezza mela tagliata, larga 38: il centro è nell'origine."""
    shape = free('M0 -12C4.6 -16 13 -15.6 16.6 -9.6C20.4 -3.4 18 7.8 12.4 14C8.6 17.8 4 17.4 0 15.8C-4 17.4 -8.6 17.8 -12.4 14C-18 7.8 -20.4 -3.4 -16.6 -9.6C-13 -15.6 -4.6 -16 0 -12Z')
    return [(skin, [shape]), (flesh, move([shape], (0, 0), .88)), (core, [free('M0 -8C5.4 -6 8 -1 6.6 4C5.4 8 2.6 10 0 11.6C-2.6 10 -5.4 8 -6.6 4C-8 -1 -5.4 -6 0 -8Z')]), (flesh, [free('M0 -5.6C3.8 -4 5.6 -.6 4.6 3.2C3.8 6.2 2 7.8 0 9C-2 7.8 -3.8 6.2 -4.6 3.2C-5.6 -.6 -3.8 -4 0 -5.6Z')]), (seed, [circle(-2.2, 1.4, 1.3, 2.4), circle(2.2, 1.4, 1.3, 2.4)])]


PEAR = free('M0 -25C5.4 -25 7.4 -20 8 -15C8.8 -8.6 17 -3.6 17.6 7C18 17 10 22 0 22C-10 22 -18 17 -17.6 7C-17 -3.6 -8.8 -8.6 -8 -15C-7.4 -20 -5.4 -25 0 -25Z')


def pear(body='#b9cf3a', dark='#7f9420', light='#e6f08c', green='#3f8f3a', wood='#6b4424'):
    """Una pera intera con la foglia, larga 36 e alta 58: il centro è nell'origine."""
    return [(wood, [free('M0 -23C0 -27 .8 -30.6 3 -33.6')], 2.2)] + P.leaf(18, 9.6, green, '#c9e29a', 66, (1, -28)) + [(dark, [PEAR]), (body, move([PEAR], (-.8, -.5), .94)), (light, [free('M-12.6 8C-13 1 -7.6 -3.6 -5.4 -9C-6 -2 -9.4 3 -8 11.6C-10.4 11.6 -12.4 10.4 -12.6 8Z')]), (dark, [circle(5, 2, .8), circle(8.6, 9, .8), circle(1.6, 12, .8), circle(6, 16, .8), circle(2.6, -8, .7)])]


def pear_half(skin='#b9cf3a', flesh='#fffbe4', core='#eee0a4', seed='#6b3a1e'):
    """Mezza pera tagliata: la stessa grandezza di `pear`, senza foglia."""
    return [(skin, move([PEAR], (0, 0), .94)), (flesh, move([PEAR], (0, .3), .83)), (core, [free('M0 -2C4.6 0 7 4 6 8.4C5 12 2.4 13.6 0 15C-2.4 13.6 -5 12 -6 8.4C-7 4 -4.6 0 0 -2Z'), free('M-.7 -18H.7V0H-.7Z')]), (seed, [circle(-2.3, 7, 1.3, 2.5), circle(2.3, 7, 1.3, 2.5)])]


def flute(glass='#f3f7ea', wine='#f2d675', line='#b9a04a', bubble='#fffbe6'):
    """Un calice da spumante pieno a tre quarti, alto 62: la base è nell'origine."""
    return [(line, [circle(0, -1, 9.6, 2.4)]), (glass, [circle(0, -1.6, 9, 2)]), (line, [[(0, -2), ((0, -24),)]], 1.8), (line, [free('M-7.6 -61H7.6C8.6 -44 7 -29 0 -23C-7 -29 -8.6 -44 -7.6 -61Z')]), (glass, [free('M-6.6 -60H6.6C7.6 -44 6 -30.4 0 -24.6C-6 -30.4 -7.6 -44 -6.6 -60Z')]),
            (wine, [free('M-6.9 -50H6.9C6.6 -39 5 -30 0 -25.4C-5 -30 -6.6 -39 -6.9 -50Z')]), P.dots(bubble, [(-2.6, -46), (2, -42), (-1.4, -38), (2.4, -35), (0, -31)], .95)]


# ---------------------------------------------------------------- patatine, cereali, pizza
def chip(body='#fbd35e', dark='#d08f22', light='#ffedb0', seed=1):
    """Una patatina, larga 46: sottile, un po' piegata, con qualche bolla e il bordo tostato. Il centro è nell'origine."""
    edge, brown = blob(23, seed, 12, .045, 15), '#b06a1c'
    return [('#b9781f', move([edge], (.4, 1.1))), (body, [edge]), ('#f0b63c', [free('M22 2C20 11 8 15.6 -3 15C-9 14.6 -14 12.6 -17.6 9.4C-8 12 8 9 14 -1C17 -6 17 -9 15.4 -11.4C20 -9 23 -4 22 2Z')]),
            (light, [free('M-19.6 1C-19 -7 -9 -12.6 2 -12.4C-5 -10.6 -12 -6 -14 3C-16 5.4 -19.6 4.6 -19.6 1Z')]), (dark, [circle(-3, 1, 2.2, 1.5), circle(5.4, -5.6, 1.7, 1.2), circle(1.4, 7.4, 1.5, 1)], .7, 'chiuse'),
            (brown, move([free('M-21.6 5C-19 11 -14 13.6 -9 14.4C-14 15.4 -21 11 -21.6 5Z'), free('M12 -13C17 -11.4 21 -8 22 -3C23.4 -8 18 -13 12 -13Z')], (0, 0)))]


def flake(body='#f2b03d', dark='#c77d1a', light='#ffd883', seed=1):
    """Un fiocco di cereali, largo 20: il centro è nell'origine."""
    edge = blob(10, seed, 8, .16, 7.4)
    return [(dark, move([edge], (0, 1.1))), (body, [edge]), (light, [free('M-6.6 -.6C-5 -4.6 0 -5.6 4.6 -4C0 -3.4 -3.4 -1.4 -5 1.6C-6 1.2 -6.6 .4 -6.6 -.6Z')])]


def big_bowl(china='#1f58b5', shade='#17448c', ring='#ffffff', milk='#ffffff', cold='#e3edf3'):
    """Una tazza larga 150, piena di latte: l'origine è al centro dell'orlo. I cereali ci si mettono sopra."""
    return [(china, [free('M-76 0C-76 42 -44 70 0 70C44 70 76 42 76 0Z')]), (shade, [free('M76 0C76 42 44 70 0 70C-7 70 -14 69.3 -20.6 68C26 64 56 36 56 0Z')]), (shade, [free('M-26 66H26L30 76H-30Z')]),
            (ring, [free('M-74.6 12H74.6C74 15.8 73 19.4 71.6 22.8H-71.6C-73 19.4 -74 15.8 -74.6 12Z')]), (china, [circle(0, 0, 76, 15)]), (cold, [circle(0, 1, 70, 11.4)]), (milk, [circle(-2, .2, 66, 9.6)])]


def splash(milk='#ffffff', shade='#dbe7ee'):
    """Il latte che schizza, largo 90 e alto 60: la base è nell'origine."""
    crown = free('M-42 4C-40 -8 -46 -18 -52 -26C-44 -24 -36 -18 -32 -10C-31 -22 -34 -34 -30 -46C-24 -38 -22 -26 -19 -14C-14 -28 -10 -40 0 -54C4 -42 4 -28 6 -15C12 -24 20 -32 30 -36C26 -26 25 -16 25 -8C32 -14 40 -16 49 -15C43 -8 40 -2 40 5Z')
    return [(shade, move([crown], (1.4, 1.6))), (milk, [crown]), P.dots(shade, [(-38.6, -40), (14.6, -52.6), (41, -33)], 3.6), P.dots(milk, [(-39.2, -40.6), (14, -53.2), (40.4, -33.6)], 3.1)]


def pizza(seed=5):
    """La base di una margherita vista da sopra, di raggio 100: il cornicione e il pomodoro. Il resto ce lo mette chi la disegna."""
    crust, sauce = blob(100, seed, 14, .018), blob(83, seed + 1, 12, .03)
    return [('#a8641f', move([crust], (0, 2.4))), ('#dd9c48', [crust]), ('#f0bd6e', [blob(94, seed + 2, 14, .02)]), ('#d68f3c', [blob(87, seed + 3, 14, .02)]), ('#c8321f', [sauce]), ('#e04a2c', move([sauce], (-1, -1), .955))]


def cheese(seed=1):
    """Un fiocco di mozzarella sciolta, largo 34."""
    edge = blob(17, seed, 9, .14, 14.6)
    return [('#e7b45a', [edge]), ('#fff0c2', move([edge], (-.8, -1.2), .9)), ('#fffaf0', [blob(10, seed + 9, 7, .16)])]


def cherry():
    """Mezzo pomodorino, largo 21."""
    return [('#9c1f18', [circle(0, 1.2, 10.4)]), ('#d9352a', [circle(0, 0, 10.4)]), ('#f2705c', [circle(0, 0, 8)]), ('#ffd9a0', [circle(-3.2, 0, 1.5, 3.2), circle(3.2, 0, 1.5, 3.2)])]


def scorch():
    """Una bruciatura sul cornicione."""
    return [('#8a4a1a', [blob(5, 40, 7, .2, 3)]), ('#5d2d12', [blob(2.4, 60, 6, .2, 1.5)])]


def margherita(seed=5):
    """Dove sta ogni cosa su una pizza di raggio 100: disegno, x, y, grandezza, gradi."""
    dice, out = random.Random(seed), []
    for a in (math.tau * (k + dice.uniform(-.3, .3)) / 15 for k in range(15)):
        out.append(('scorch', math.cos(a) * 91, math.sin(a) * 91, dice.uniform(.7, 1.3), math.degrees(a) + 90))
    for i, (x, y) in enumerate(((0, 2), (-38, -28), (34, -40), (44, 18), (-46, 24), (2, -56), (-10, 50), (36, 54), (-62, -2), (64, -12), (-26, 2), (18, 22))):
        out.append(('cheese-a' if i % 2 else 'cheese-b', x + dice.uniform(-3, 3), y + dice.uniform(-3, 3), dice.uniform(.78, 1.1), dice.uniform(0, 360)))
    out += [('cherry', x, y, 1, turn) for x, y, turn in ((-22, -46, 20), (52, -40, -30), (22, -14, 60), (-52, 46, 10), (12, 64, 80), (-28, 26, 130), (62, 40, 40), (-66, -30, 0))]
    return out + [('basil', x, y, 1.45, turn) for x, y, turn in ((-8, -18, 10), (44, 0, 150), (-44, 6, -100), (18, 40, 70))]


def snowflake(color='#ffffff', r=12):
    """Un fiocco di neve: il centro è nell'origine."""
    lines = []
    for k in range(6):
        c, s = math.cos(math.tau * k / 6 + math.pi / 6), math.sin(math.tau * k / 6 + math.pi / 6)
        at = lambda out, side: (c * out - s * side, s * out + c * side)
        lines += [[(0, 0), (at(r, 0),)], [at(r * .9, r * .28), (at(r * .6, 0),), (at(r * .9, -r * .28),)]]
    return [(color, lines, r * .15)]


# ---------------------------------------------------------------- carne
def rib_steak(meat='#b5202b', dark='#85121e', light='#d9454a', fat='#f9eadb', bone='#f3e6d2', marrow='#d9a58f'):
    """Una costata con l'osso, larga 150 e alta 104: il centro è nell'origine."""
    edge = free('M-70 6C-76 -22 -58 -48 -24 -50C4 -52 22 -44 42 -40C62 -36 76 -22 73 0C70 24 50 44 22 48C-8 52 -24 40 -44 38C-60 36 -67 22 -70 6Z')
    lean = free('M-57 2C-60 -20 -44 -38 -20 -40C4 -42 20 -34 38 -30C54 -26 64 -16 62 0C59 18 44 34 20 37C-6 40 -20 28 -36 26C-50 24 -55 14 -57 2Z')
    eye = free('M-10 -34C10 -36 26 -30 40 -25C52 -20 58 -10 56 2C53 18 38 30 18 32C0 34 -6 22 -12 8C-16 -4 -20 -22 -10 -34Z')
    lines = ['M-50 -6C-40 -12 -32 -22 -24 -32', 'M-46 14C-36 10 -28 0 -22 -12', 'M0 -26C12 -22 20 -14 24 -4', 'M8 6C18 8 28 4 38 -4', 'M30 -18C38 -14 44 -8 47 0', 'M4 20C14 22 24 20 32 14', 'M-32 20C-26 16 -22 10 -19 4', 'M14 -14C16 -8 16 -4 14 2', 'M38 12C42 10 46 6 48 2']
    rib = [(('#d8c6ac'), [free('M-74 12C-80 -8 -74 -34 -58 -48C-54 -52 -46 -48 -50 -42C-62 -28 -66 -8 -62 10C-61 18 -72 20 -74 12Z')]), (bone, [free('M-75 10C-80 -9 -74 -34 -59 -47.6C-56 -50 -51 -48 -54 -44C-66 -29 -69 -9 -65 9C-64 15 -73 16 -75 10Z')]), (marrow, [circle(-69.6, 7.6, 3.4, 4.6)])]
    return [('#e6d2bd', move([edge], (1, 2.6))), (fat, [edge]), (dark, move([lean], (.6, .4), 1.1)), (meat, move([lean], (0, -.9), 1.075)), (fat, [eye], 2.4, 'chiuse'), (light, move([eye], (-.4, -.8), .93)), (meat, move([eye], (1.6, 2), .84)),
            (fat, [free(t) for t in lines], 1.3), ('#f0b9a8', [free('M-4 -12C2 -8 6 -4 7 2'), free('M26 22C32 20 36 16 39 11'), free('M-42 2C-38 0 -34 -4 -31 -9')], 1.1)] + rib


def rosemary(wood='#6b5a35', green='#4b7a3f', light='#7fa964'):
    """Un rametto di rosmarino lungo 46: parte dall'origine e va in su."""
    out = [(wood, [free('M0 0C1 -14 -1 -30 2 -44')], 1.4)]
    for k in range(11):
        for s in (-1, 1):
            out += P.leaf(11 - k * .35, 2.6, green if (k + s) % 2 else light, None, s * (46 - k * 2), (.4, -4 - k * 3.6))
    return out
