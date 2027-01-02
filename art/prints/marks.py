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


# ---------------------------------------------------------------- fase 2
def solcampo(ink='#ffffff', sun='#f5c518', field='#a4d35e', shade='#2c8340'):
    """Solcampo: il sole che si alza sui solchi del campo. Largo circa 66; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Solcampo', .25, .15, -14, 'round', None, .09)
    rays = [[(math.sin(a) * 15.4, -14 - math.cos(a) * 15.4), ((math.sin(a) * 19.6, -14 - math.cos(a) * 19.6),)] for a in (math.radians(-72 + 24 * k) for k in range(7))]
    return [(sun, [free('M-12.6 -13C-12.6 -20.6 -7 -26.4 0 -26.4C7 -26.4 12.6 -20.6 12.6 -13Z')]), (sun, rays, 2.2), (shade, [free('M-30 -10.6C-16 -16.4 16 -16.4 30 -10.6C16 -13 -16 -13 -30 -10.6Z')]),
            (field, [free('M-27 -9.6C-14 -14.4 14 -14.4 27 -9.6C14 -11.6 -14 -11.6 -27 -9.6Z')]), (ink, move(arched(move(name, k=11.4), 190), (0, 2.6)))]


def capolampo(ink='#ffffff', tower='#ffffff', stripe='#cf2e2b', light='#f5c518'):
    """Capolampo: il faro sul capo, con il suo raggio. Largo circa 74; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('CAPOLAMPO', .2, .09, -10, 'flat', (.3, .05), .1)
    beams = [free('M3 -29.4L34 -37V-22Z'), free('M-3 -29.4L-34 -37V-22Z')]
    return [(light, beams), (tower, [free('M-5 -12L-3.2 -26H3.2L5 -12Z'), rect(-4.4, -27.4, 8.8, 1.8, .6)]), (stripe, [free('M-4.5 -15.6L-4 -19.4H4L4.5 -15.6Z')]),
            (light, [rect(-2.4, -31.4, 4.8, 4, .5)]), (stripe, [free('M-3.6 -31.4C-3 -34.6 3 -34.6 3.6 -31.4Z')]), (ink, move(name, k=10))]


def moranda(ink='#5b2f8a', berry='#7a49ad', light='#b99ad9', green='#5f9a3c'):
    """Moranda: due more con le foglie sopra il nome. Largo circa 62; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Moranda', .22, .09, -24, 'round', None, .09, 8)
    out = P.leaf(13, 7.6, green, '#c9e29a', -70, (-2, -17)) + P.leaf(13, 7.6, green, '#c9e29a', 70, (2, -17))
    for x, y, k in ((-4.8, -15.6, 1), (5, -16.4, .9)):
        spots = [(x + k * 2.9 * (c - (n - 1) / 2), y + k * 2.5 * (r - 1.5)) for r, n in enumerate((2, 3, 3, 2)) for c in range(n)]
        out += [P.dots(ink, spots, 2.1 * k), P.dots(berry, spots, 1.6 * k), P.dots(light, [(a - .5, b - .6) for a, b in spots], .5 * k)]
    return out + [(ink, move(name, k=11))]


def bontalba(ink='#1f58b5', sun='#f5862b', rays='#ffd75e'):
    """Bontalba: il nome grosso e tondo, con il sole del mattino dietro. Largo circa 92; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Bontalba', .3, .2, -10, 'round', None, .07)
    spikes = [free(f'M{math.sin(a - .09) * 20:.2f} {-4 - math.cos(a - .09) * 20:.2f}L{math.sin(a) * 33:.2f} {-4 - math.cos(a) * 33:.2f}L{math.sin(a + .09) * 20:.2f} {-4 - math.cos(a + .09) * 20:.2f}Z') for a in (math.radians(-80 + 20 * k) for k in range(9))]
    name = move(name, k=15.4)
    return [(rays, spikes), (sun, [free('M-21 -6C-21 -18 -12 -25.6 0 -25.6C12 -25.6 21 -18 21 -6Z')]), (WHITE, name, 5, 'chiuse'), (ink, name)]


def crocandella(ink='#cf2e2b', edge='#ffffff'):
    """Crocandella: lettere grosse e inclinate, con il bordo. Largo circa 120; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Crocandella', .29, .2, -12, 'round', None, .07, 9)
    name = arched(move(name, k=17.6), 330)
    return [(edge, name, 5.4, 'chiuse'), (ink, name)]


def bracevera(ink='#ffffff', flame='#f5862b', core='#ffd75e'):
    """Bracevera: una fiamma al posto del camino, sopra il nome. Largo circa 104; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('BRACEVERA', .23, .1, -8, 'flat', (.26, .06), .1)
    fire = lambda k: move([free('M0 0C-7 0 -11 -4.6 -10 -10.4C-9.4 -14 -6.6 -15.6 -6.4 -20C-3.4 -18.6 -2 -16 -2 -13C.6 -16 2 -21 .6 -26C6.4 -22.6 11.4 -15 10.6 -8.4C10 -3 6 0 0 0Z')], k=k)
    return [(flame, move(fire(1), (0, -14.4))), (core, move(fire(.52), (.4, -14.6))), (ink, [[(s * 15, -18), ((s * 46, -18),)] for s in (-1, 1)], 1.2), (ink, move(name, k=12.4))]


def pratofranco(ink='#ffffff', grass='#a4d35e', horn='#f7ebc8'):
    """Pratofranco: la testa di un manzo fra l'erba alta. Largo circa 78; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Pratofranco', .2, .1, -16, 'round', None, .09)
    blades = [free(f'M{x - 1.1} -11.6Q{x + lean * .3} {-11.6 - tall * .6} {x + lean} {-11.6 - tall}Q{x + 1 + lean * .2} {-11.6 - tall * .5} {x + 1.1} -11.6Z')
              for x, lean, tall in ((-28, -3, 6), (-24, 2, 8), (-20, -2, 9.4), (-16, 2, 7.4), (-12, -1, 9), (12, 1, 9), (16, -2, 7.4), (20, 2, 9.4), (24, -2, 8), (28, 3, 6))]
    head = free('M0 -28C3.6 -28 5.6 -26.4 6.4 -24.4L10.6 -24.8C9.8 -21.6 7.6 -20.4 5.6 -20.4C5 -16.4 4.4 -14 3.6 -12.6C2.4 -10.8 -2.4 -10.8 -3.6 -12.6C-4.4 -14 -5 -16.4 -5.6 -20.4C-7.6 -20.4 -9.8 -21.6 -10.6 -24.8L-6.4 -24.4C-5.6 -26.4 -3.6 -28 0 -28Z')
    horns = [free('M4 -27C7.6 -27 10 -28.6 10.4 -32.4C12.6 -28.6 10.4 -24.8 6.2 -25Z'), free('M-4 -27C-7.6 -27 -10 -28.6 -10.4 -32.4C-12.6 -28.6 -10.4 -24.8 -6.2 -25Z')]
    return [(grass, blades), (horn, horns), (ink, [head]), (ink, move(name, k=10.6))]


def fontelieve(ink='#1f4f8f', wave='#4aaee6', light='#ffffff'):
    """Fontelieve: la sorgente che esce dalla roccia e diventa un filo d'acqua sotto il nome. Largo circa 80; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Fontelieve', .19, .09, -22, 'round', None, .09, 9)
    flow = free('M-36 7C-26 2.6 -14 2.4 -4 5C8 8 22 8.4 38 3.4C26 11.4 8 12 -6 8.6C-16 6.2 -26 5.6 -36 7Z')
    drop = free('M0 -28C3 -22.6 6 -19.6 6 -15.4C6 -12 3.4 -9.8 0 -9.8C-3.4 -9.8 -6 -12 -6 -15.4C-6 -19.6 -3 -22.6 0 -28Z')
    return [(wave, [flow]), (wave, move([drop], (0, -3), .8)), (light, [free('M-2.8 -16.2C-2.8 -18 -1.8 -19.4 -.9 -20.8C-1.4 -18 -1.6 -16.4 -1.2 -14.6C-2.2 -14.4 -2.8 -15.2 -2.8 -16.2Z')]), (ink, move(name, k=10.8))]


def spumarola(ink='#ffffff', edge='#8a1f30', foam='#ffffff'):
    """Spumarola: lettere gonfie come la schiuma, con le bollicine che salgono. Largo circa 86; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Spumarola', .3, .2, -14, 'round', None, .06, 11)
    name = move(arched(move(name, k=13.4), 240), (0, 2), 1, -6)
    return [(edge, name, 4.6, 'chiuse'), (ink, name), P.dots(foam, [(33, -19.6), (40, -14)], 2.1), P.dots(foam, [(37.6, -23.4), (27.6, -22.4), (43.6, -20)], 1.3)]


def orsalta(ink='#4a2412', bear='#4a2412', snout='#e9cf96', peak='#ffffff'):
    """Orsalta: la testa dell'orso davanti alla cima, sopra il nome. Largo circa 58; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('ORSALTA', .22, .1, -10, 'flat', (.3, .05), .09)
    head = [circle(0, -20.4, 8.6, 8), circle(-7, -27, 3.3), circle(7, -27, 3.3)]
    return [(peak, [free('M-26 -13.4L-11 -31L-4 -24L4 -34L14 -23.6L18 -27L27 -13.4Z')]), (bear, head), (snout, [circle(0, -17.6, 4.4, 3.5), circle(-7, -27, 1.5), circle(7, -27, 1.5)]),
            (bear, [circle(0, -19.4, 1.8, 1.3)]), (snout, [circle(-3.6, -22.6, .95), circle(3.6, -22.6, .95)]), (ink, move(arched(move(name, k=10.6), 150), (0, 1.8)))]


def serravento(ink='#5b1530', line='#c4932a', hill='#8a1f30'):
    """Tenuta Serravento: la collina con i cipressi piegati dal vento. Largo circa 58; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('SERRAVENTO', .15, .055, -8, 'flat', (.34, .045), .12)
    top, _ = word('TENUTA', .16, .07, -8, 'flat', (.3, .05), .34)
    trees = [free(f'M{x - 1.2 * k:.2f} {y}C{x - 2.4 * k:.2f} {y - 5 * k:.2f} {x - .2 * k:.2f} {y - 9 * k:.2f} {x + 2.4 * k:.2f} {y - 13 * k:.2f}C{x + 2.8 * k:.2f} {y - 8 * k:.2f} {x + 2.6 * k:.2f} {y - 4 * k:.2f} {x + 1.2 * k:.2f} {y}Z') for x, y, k in ((-9, -23.4, .8), (-3.4, -25, 1), (2.6, -25.2, .84), (8, -24.4, .66))]
    return [(hill, trees + [free('M-22 -19C-12 -26.6 8 -27.4 22 -20.6C10 -22.6 -8 -23 -22 -19Z')]), (line, [free('M-20 -16.6C-8 -20.4 8 -20 20 -17.4')], .7),
            (ink, move(top, (0, -10.4), 3.2)), (line, [[(s * 14, -12), ((s * 24, -12),)] for s in (-1, 1)], .6), (ink, move(name, k=8.2))]
