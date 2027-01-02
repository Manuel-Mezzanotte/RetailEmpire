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


def brinaluna(ink='#ffffff', moon='#ffd75e', frost='#bfe3f2'):
    """Brinaluna: una falce di luna con la brina attorno, sopra il nome. Largo circa 78; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Brinaluna', .24, .14, -14, 'round', None, .1)
    rays = [[(x - math.cos(a) * r, -25 + y - math.sin(a) * r), ((x + math.cos(a) * r, -25 + y + math.sin(a) * r),)] for x, y, r in ((21, 0, 4.4), (-21, 1, 4.4), (32, 4.6, 2.8), (-32, 5.6, 2.8)) for a in (0, math.pi / 3, 2 * math.pi / 3)]
    return [(moon, [free('M4 -36.6C-3.6 -38.6 -11.6 -33 -11.6 -25C-11.6 -17 -3.6 -11.6 4 -13.6C-1 -16 -3.6 -20 -3.6 -25C-3.6 -30 -1 -34.2 4 -36.6Z')]), (frost, rays, 1.3), (ink, move(name, k=11.6))]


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



# ---------------------------------------------------------------- fase 2, giro 1
def tuffella(ink='#ffffff', edge='#8a1f30', splash='#ffffff'):
    """Tuffella: lettere gonfie che fanno uno schizzo, come chi si tuffa nella salsa. Largo circa 66; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Tuffella', .28, .19, -14, 'round', None, .13, 6)
    name = move(arched(move(name, k=13.6), -210), (0, 1.4))
    crown = free('M-17 -10.4C-16 -16 -18.6 -20 -22 -22.6C-17.4 -22.4 -13.4 -20.4 -11.4 -17.4C-10.6 -21.6 -10.6 -25 -8.6 -28.6C-6.6 -25 -5.4 -21.6 -4 -18.6C-2 -22.6 0 -26 3.4 -28.6C3.4 -24.6 3.8 -21.4 5 -18.4C7.4 -21.4 11.4 -24 16 -24.8C13.8 -21.6 13 -17.6 13.6 -10.4Z')
    return [(splash, [crown]), P.dots(splash, [(-14.6, -27), (9.6, -30)], 1.7), P.dots(splash, [(-2, -31.4), (20, -20)], 1.2), (edge, name, 4.8, 'chiuse'), (ink, name)]


def buonamadia(ink='#8a3d17', crust='#e09a3e', dark='#b5651d', light='#f7c877', paper='#fff6e0'):
    """Buonamadia: una pagnotta appena sfornata, con il nome sul nastro. Largo circa 92; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Buonamadia', .22, .13, -18, 'round', None, .1)
    loaf = free('M-34 -8C-38 -22 -26 -33 0 -33C26 -33 38 -22 34 -8Z')
    cuts = [free(f'M{x - 4} -13.6C{x - 5} -19 {x - 1} -25 {x + 5} -27.6C{x + 3.4} -22 {x + 3} -18 {x + 1.6} -13.6Z') for x in (-19, -2, 15)]
    ribbon = free('M-46 -12.6C-28 -16.4 28 -16.4 46 -12.6V5.4C28 1.6 -28 1.6 -46 5.4Z')
    return [(dark, [loaf]), (crust, move([loaf], (-.6, -1.2), .95)), (light, cuts), (paper, [ribbon]), (ink, [free('M-44 -10.2C-27 -13.8 27 -13.8 44 -10.2'), free('M-44 2.6C-27 -1 27 -1 44 2.6')], .7), (ink, move(arched(move(name, k=9.6), 420), (0, -2.2)))]


def fondenera(ink='#f0cf86', pod='#d99a3c', shade='#a9672c', leaf='#7fa964'):
    """Fondenera: la cabossa del cacao con due foglie, sopra lettere sottili. Largo circa 84; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('FONDENERA', .19, .065, -8, 'flat', (.34, .05), .12)
    shape = free('M0 -30C6.6 -28 9 -23 8.4 -18.6C7.8 -14.6 4 -12 0 -11C-4 -12 -7.8 -14.6 -8.4 -18.6C-9 -23 -6.6 -28 0 -30Z')
    ribs = [free('M0 -29.4V-11.6'), free('M-3 -28C-5.6 -23 -5.4 -17 -2.6 -12.4'), free('M3 -28C5.6 -23 5.4 -17 2.6 -12.4')]
    return P.leaf(17, 7.6, leaf, '#c9e29a', -74, (-3, -15)) + P.leaf(17, 7.6, leaf, '#c9e29a', 74, (3, -15)) + [(pod, [shape]), (shade, ribs, .9)] + [
        (ink, [[(s * 23, -14), ((s * 41, -14),)] for s in (-1, 1)], .8), (ink, move(name, k=9.8))]


def altafoglia(ink='#ffffff', leaf='#a4d35e', dark='#5d9a3a'):
    """Altafoglia: il germoglio del tè, due foglie e la punta. Largo circa 80; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Altafoglia', .17, .09, -24, 'round', None, .1, 6)
    bud = P.leaf(21, 7, leaf, None, 0, (0, -11)) + P.leaf(19, 9, dark, leaf, -52, (-.6, -11)) + P.leaf(19, 9, dark, leaf, 52, (.6, -11))
    return bud + [(ink, [free('M-38 -7.6C-30 -12 -22 -12.6 -17 -12'), free('M38 -7.6C30 -12 22 -12.6 17 -12')], 1), (ink, move(name, k=11.6, at=(0, 2)))]


def arabruna(ink='#ffffff', bean='#c98a4b', line='#4a2412', steam='#f0cf86'):
    """Arabruna: due chicchi di caffè e il vapore, sopra lettere piene. Largo circa 80; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('ARABRUNA', .25, .17, -10, 'flat', None, .1)
    grain = free('M0 -8C4.6 -8 6.6 -4 6.6 0C6.6 4.4 4 8 0 8C-4 8 -6.6 4.4 -6.6 0C-6.6 -4 -4.6 -8 0 -8Z')
    out = [(steam, [free(f'M{x} -24C{x - 3} -27 {x + 3} -30 {x} -34') for x in (-6, 0, 6)], 1.7)]
    for x, turn in ((-6.4, 58), (6.4, -58)):
        out += [(bean, move([grain], (x, -17), .9, turn)), (line, move([free('M0 -7.4C2.4 -3 -2.4 3 0 7.4')], (x, -17), .9, turn), 1.1)]
    return out + [(ink, [[(s * 18, -16.6), ((s * 39, -16.6),)] for s in (-1, 1)], 1.3), (ink, move(arched(move(name, k=10.8), 260), (0, 1)))]


def ronzalba(ink='#7a3d0e', gold='#f2a71b', wing='#dff1fa', dark='#3b2212'):
    """Ronzalba: un'ape che arriva lasciando la scia. Largo circa 74; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Ronzalba', .23, .13, -20, 'round', None, .1, 4)
    bee = [(dark, [free('M-9 .6L-13 1.4L-9 2.6Z')]), (wing, [move([circle(0, -6, 3.8, 6.2)], (1, -3), 1, 28)[0], move([circle(0, -6, 3.2, 5.4)], (-2, -3), 1, -18)[0]]), (gold, [circle(0, 0, 9.4, 6)]),
           (dark, [free('M-3.6 -5.5C-2.4 -2 -2.4 2 -3.6 5.5H-6C-4.8 2 -4.8 -2 -6 -5.5Z'), free('M1.6 -5.9C2.8 -2 2.8 2 1.6 5.9H-1C.2 2 .2 -2 -1 -5.9Z')]), (dark, [circle(7.6, -.6, 4, 3.9)]), (WHITE, [circle(8.9, -1.4, 1)]), (dark, [free('M8.4 -4C9.4 -6.4 11 -7.2 12.6 -7')], .8)]
    trail = [(-34 + 5 * k, -17 - 5.4 * math.sin(k * .95)) for k in range(7)]
    return [P.dots(ink, trail, .75)] + P.moved(bee, (11, -19.6), 1, -10) + [(ink, move(name, k=12))]


def pomalba(ink='#ffffff', edge='#1b5533', leaf='#a4d35e'):
    """Pomalba: lettere tonde con una foglia che nasce dalla «l». Largo circa 74; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('Pomalba', .28, .18, -12, 'round', None, .08)
    name = move(arched(move(name, k=14.6), 300), (0, 1))
    twig = [(edge, [free('M7 -13C6.4 -18 7.4 -21 9.6 -23.4')], 2.4)]
    return [(edge, name, 4.6, 'chiuse')] + twig + P.leaf(21, 12, leaf, edge, 62, (9, -19)) + P.leaf(15, 9, leaf, edge, -46, (7.6, -18)) + [(ink, name)]


def voltanera(ink='#ffffff', bolt='#f5d800', edge='#0d1b3f'):
    """Voltanera: il nome tagliato da un fulmine. Largo circa 84; l'origine è al centro, sulla riga di base del nome."""
    name, _ = word('VOLTANERA', .27, .17, -8, 'flat', None, .09, 14)
    flash = free('M9 -40L-13 -11H-3L-10 14L15 -18H4Z')
    name = move(name, k=11.6)
    return [(bolt, [flash]), (edge, name, 4, 'chiuse'), (ink, name)]


def birillina(ink='#ffffff', edge='#5b2f8a', sweets=('#ffd23f', '#ff7fb0', '#7fe0c0')):
    """Birillina: lettere che saltellano, con caramelle tonde al posto dei puntini. Largo circa 78; l'origine è al centro, sulla riga di base del nome."""
    out, spots, x, k = [], [], 0, 14.6
    for i, one in enumerate('Bırıllına'):
        loops, wide = word(one, .29, .2, -14, 'round', None, 0)
        up, turn = (.03, -.05, .05, -.03, .03, -.05)[i % 6], (-4, 3, -3, 5, -2, 4)[i % 6]
        x += wide / 2
        out += move(loops, (x, up), 1, turn)
        if one == 'ı':
            spots.append((x + .02 * turn, up - .98))
        x += wide / 2 + .12
    put = lambda p: ((p[0] - x / 2) * k, p[1] * k)
    name, spots = [[put(q[0])] + [tuple(put(p) for p in s) for s in q[1:]] for q in out], [put(p) for p in spots]
    return [(edge, name, 5, 'chiuse'), P.dots(edge, spots, 4.7), (ink, name)] + [(sweets[i % 3], [circle(*p, 2.6)]) for i, p in enumerate(spots)] + [P.dots(WHITE, [(a - .8, b - .9) for a, b in spots], .7)]
