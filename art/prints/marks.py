"""I marchi sulle confezioni, tutti inventati da noi: nomi, disegni e lettere (docs/tecnica/modelli.md, 7). Strati come in pictures.py."""
import math

from . import pictures as P
from .letters import arched, word
from .pen import circle, free, move, rect

WHITE = P.WHITE


def ventoro(ink='#1d3f7a', wheat='#d99a2b', small=True):
    """Molino Ventoro: un mulino che ha le spighe per pale. Largo circa 62; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('VENTORO', .2, .075, -12, 'flat', (.36, .05), .1)
    out = P.moved(P.windmill(ink, wheat), (0, -19.5), .92) + [(ink, move(name, k=10.4))]
    if small:
        top, _ = word('MOLINO', .17, None, 0, 'flat', None, .34)
        out += [(ink, move(top, (0, -13.6), 3.1)), (ink, [[(s * 15, -15.1), ((s * 29, -15.1),)] for s in (-1, 1)], .8)]
    return out


def allegrano(ink='#ffffff', sign='#173a7a', edge='#f5c518', sun='#f5c518'):
    """Allegrano: un mezzo sole di spighe che sorge dietro il nome. Largo circa 92; l'origine è al centro dell'insegna."""
    rays = [layer for k in range(7) for layer in P.moved(P.ear(3, sun, sun, 0, False), (math.sin(math.radians(-66 + 22 * k)) * 14, -4 - math.cos(math.radians(-66 + 22 * k)) * 14), .74, -66 + 22 * k)]
    name, _ = word('ALLEGRANO', .2, .085, -12, 'flat', (.34, .05), .09)
    plate = [free('M-46 -9C-30 -15 30 -15 46 -9V9C30 14 -30 14 -46 9Z')]
    return rays + [(sun, [circle(0, -6, 12.5)]), (edge, [free('M-48 -10.6C-31 -17.4 31 -17.4 48 -10.6V10.6C31 16.4 -31 16.4 -48 10.6Z')]), (sign, plate), (ink, move(arched(move(name, k=10.6), 230), (0, 4.4)))]


def malgabella(ink='#ffffff', rock='#8fb4e0', edge=None, snow=WHITE):
    """Malgabella: la malga sotto le cime. Largo circa 80; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Malgabella', .215, .125, -20, 'round', None, .1, 10)
    name = move(name, k=10)
    out = P.moved(P.mountains(rock, rock, snow), (-24, -9.4), .42)
    if edge:                                        # un bordo chiaro tutto intorno: si stacca da qualunque fondo
        out += [(edge, name, 2.6, 'chiuse')]
    return out + [(ink, name)]


def dolcemare(ink='#1f4f8f', wave='#4aaee6', star='#f0834d'):
    """Dolcemare: il nome sul filo dell'onda, con la stella marina. Largo circa 76; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Dolcemare', .2, .11, -22, 'round', None, .1, 9)
    points = [(math.sin(math.radians(36 * k)) * (6.4 if k % 2 == 0 else 2.9), -math.cos(math.radians(36 * k)) * (6.4 if k % 2 == 0 else 2.9)) for k in range(10)]
    return [(wave, [free('M-38 6.4C-31 2.6 -25 2.6 -19 6.4C-13 10.2 -6 10.2 0 6.4C6 2.6 13 2.6 19 6.4C25 10.2 32 10.2 38 6.4')], 2.6), (star, move([P.poly(points, [1.2, .6] * 5)], (19.5, -13.4), 1, 14)), (ink, move(name, k=10.4))]


def collefronda(ink='#2f4a22', green='#6d8b34', light='#a9bf63'):
    """Collefronda: due righe larghe uguali sotto una collina di foglie. Largo circa 44 e alto 38; l'origine è al centro, sulla riga di base della seconda."""
    top, wide = word('COLLE', .19, .07, -10, 'flat', (.34, .05), .12)
    low, long = word('FRONDA', .2, .075, -10, 'flat', (.34, .05), .13)
    out, spots = [(green, [free('M-19 -24C-12 -30.6 12 -30.6 19 -24')], 1.1)], ((-15.6, -26.4, -62), (-9.6, -28.4, -40), (-3.4, -29, -16), (3.4, -29, 16), (9.6, -28.4, 40), (15.6, -26.4, 62))
    for k, (x, y, turn) in enumerate(spots):
        out += P.leaf(9.4, 5, (green, light)[k % 2], None, turn, (x, y))
    return out + [(ink, move(top, (0, -10.4), 44 / wide)), (ink, move(low, (0, 0), 44 / long))]


def biancaperla(ink='#17508f', pearl='#ffffff', shade='#b9d9ea', shell='#17508f'):
    """Biancaperla: una perla che nasce sopra il nome. Largo circa 84; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Biancaperla', .2, .1, -24, 'round', None, .1, 8)
    return [(shell, [free('M-15 -16C-12 -11.6 -6 -10 0 -10C6 -10 12 -11.6 15 -16C11 -14.4 6 -14 0 -14C-6 -14 -11 -14.4 -15 -16Z')]), (shade, [circle(0, -17.4, 5.6)]), (pearl, [circle(-.7, -18.1, 4.5)]), (ink, move(name, k=10.4))]


def nuvoli(ink='#1f58b5', puff='#ffffff', shade='#bcd9f0'):
    """Nuvolì: il nome dentro una nuvola, larga 84 e alta 44. L'origine è al centro."""
    name, _ = word('Nuvolì', .27, None, 0, 'round', None, .11)
    return P.cloud(puff, shade) + [(ink, move(name, (.6, 13.6), 14))]


def piumetta(ink='#8a3d17', plume='#e58a4d', vein='#ffffff'):
    """Piumetta: una piuma che sottolinea il nome. Largo circa 66; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Piumetta', .22, .13, -18, 'round', None, .1, 6)
    return [(plume, [free('M-31 9.4C-20 3 10 .6 34 4.4C31 6.4 27 7 24 8.6L26 9.4C20 12.6 12 12.8 7 12.4L9 14C-4 15.4 -16 13.4 -24 10.6Z')]), (vein, [free('M-37 11.4C-20 7.4 4 5.8 27 6')], .9), (ink, move(name, k=10.8))]


def sfoglianna(ink='#a3271f', wood='#d99a55', light='#f2c48a', dark='#a9672c'):
    """Sfoglianna: il nome sopra il mattarello. Largo circa 76; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Sfoglianna', .19, .08, -26, 'round', None, .09, 12)
    pin = [(dark, [rect(-37, 5.4, 74, 3.8, 1.9)]), (wood, [rect(-26, 3.2, 52, 8.4, 2.4)]), (light, [rect(-24, 4.2, 48, 1.9, .9)])]
    return pin + [(ink, move(name, k=11))]
