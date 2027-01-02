"""I disegni della colazione e degli snack: chicchi, tazze, biscotti, pane. Ogni funzione ridà gli strati di un disegno, come in pictures.py."""
import math

from . import pictures as P
from .pen import circle, free, move, poly, rect

WHITE = P.WHITE


# ---------------------------------------------------------------- colazione
def coffee_bean(body='#8a5430', dark='#4a2812', light='#b47a4c'):
    """Un chicco di caffè, lungo 18: il centro è nell'origine."""
    shape = free('M0 -9C5.2 -9 7 -4.4 7 0C7 5 4.4 9 0 9C-4.4 9 -7 5 -7 0C-7 -4.4 -5.2 -9 0 -9Z')
    return [(dark, move([shape], (.3, 1))), (body, [shape]), (light, [free('M-5.4 -1C-5.4 -4.4 -4 -7 -1.8 -7.6C-3.4 -5 -3.8 -2 -3.4 1C-4.8 1 -5.4 .4 -5.4 -1Z')]), (dark, [free('M0 -8.4C2.8 -3.4 -2.8 3.4 0 8.4')], 1.5)]


def cup(china='#ffffff', shade='#d9e0e2', drink='#5a2f16', foam='#c98a4b', line='#b9c4c8'):
    """Una tazza con il suo piattino, larga 66 e alta 40: l'origine è al centro dell'orlo."""
    return [(line, [circle(0, 27.4, 33, 6.4)]), (china, [circle(0, 26, 33, 6.2)]), (shade, [circle(0, 25.6, 19, 3.4)]), (shade, [free('M20 4.6C32 0 34.6 17.6 15.6 18')], 4.4), (china, [free('M20 4C32 -.6 34.6 17 15.6 17.4')], 3),
            (china, [free('M-22 0C-22 15 -14 25.6 0 25.6C14 25.6 22 15 22 0Z')]), (shade, [free('M22 0C22 15 14 25.6 0 25.6C-3 25.6 -5.8 25 -8.2 24C7 22.6 14.6 13 15 0Z')]),
            (line, [circle(0, 0, 22, 5.6)]), (china, [circle(0, -.3, 21.6, 5.2)]), (drink, [circle(0, .5, 19, 4)]), (foam, [circle(-1, .2, 15.6, 2.7)]), (drink, [free('M-9 .2C-5 -1.4 2 -1.4 6 0')], .9)]


def steam(color='#ffffff'):
    """Tre fili di vapore, alti 20: la base è nell'origine."""
    return [(color, [free(f'M{x} 0C{x - 5} -6 {x + 5} -12 {x} -{t}') for x, t in ((-8, 17), (0, 21), (8, 17))], 2.2)]


def tea_tag(paper='#ffffff', green='#2c8340', string='#e9e2cc'):
    """Il filo della bustina che scavalca l'orlo della tazza, con il cartellino: l'origine è sull'orlo."""
    return [(string, [free('M-4 -2C2 -5 6 2 5 11')], 1), (paper, [poly([(0, 11), (10, 10), (11, 23), (1, 24)], 1.4)])] + P.leaf(9, 5, green, WHITE, 20, (4, 21.4))


def comb(line='line'):
    """Un pezzo di favo che si ripete senza che si veda dove: largo 13,86 e alto 24."""
    return [(line, [free('M0 4L6.93 0L13.86 4V12L6.93 16L0 12'), free('M6.93 16V24')], 1.7)]


def dipper(wood='#c98a45', dark='#8f5723', light='#e9b876', honey='#f5a818', glow='#ffd45c'):
    """Il cucchiaio del miele, in piedi, con la goccia che scende: alto 66, e l'origine è al centro della testa."""
    rings = [(7, -11), (9.6, -6.6), (10.6, -2.2), (10.6, 2.2), (9.6, 6.6), (7, 11)]
    return [(dark, [rect(-2.3, -44, 4.8, 34, 2.2)]), (wood, [rect(-2.3, -44, 3.4, 34, 1.7)]), (dark, [rect(-w + 1.4, y - 2, 2 * w - 2.8, 5, 1) for w, y in rings]), (wood, [rect(-w, y - 1.7, 2 * w, 3.2, 1.6) for w, y in rings]),
            (light, [rect(-w + 1.4, y - 1.2, w * .6, 1.3, .6) for w, y in rings]),
            (honey, [free('M-10.4 1C-6 3.4 -2 .4 2 1.6C6 2.8 8 .4 10.6 1.4C11 8 9 12 5.4 13.4C3.6 14.4 3.6 18 2.2 21.4C1.2 24 -1.2 24 -2 21.4C-3 18 -3 14.4 -5.4 13.4C-9 12 -11 8 -10.4 1Z')]), (glow, [free('M-8 5C-7.8 8.6 -6.4 10.6 -4 11.6')], 1.5)]


def hazelnut(shell='#b06a34', dark='#7a431c', light='#d99a62', cap='#e2c096'):
    """Una nocciola, alta 24: il centro è nell'origine."""
    body = free('M0 -11C8 -11 12 -5 12 1C12 8 6 11 0 13.4C-6 11 -12 8 -12 1C-12 -5 -8 -11 0 -11Z')
    return [(dark, move([body], (.3, 1))), (shell, [body]), (light, [free('M-9 -1C-9 3 -7 6 -4.6 7.6'), free('M-4.4 -2C-4.4 2 -3.4 5 -2 7')], 1.3), (cap, [free('M-10.4 -4.6C-7 -12.6 7 -12.6 10.4 -4.6C5 -1.8 -5 -1.8 -10.4 -4.6Z')]), (light, [free('M-6 -6.4C-3 -5.6 3 -5.6 6 -6.4')], .9)]


def kernel(body='#f0d9ae', dark='#c49a5c', light='#fff2d6'):
    """Mezza nocciola sgusciata, larga 16: il centro è nell'origine."""
    return [(dark, [circle(.2, .9, 8)]), (body, [circle(0, 0, 7.8)]), (light, [circle(-2, -2.2, 3, 2.2)]), (dark, [free('M-3 3.6C-1 4.8 2 4.6 4 3')], .9)]


def biscuit(body='#e9a84c', dark='#b5701f', light='#f8cd84', chips='#4a2812', rim='#dc9438', lobes=12):
    """Un frollino a fiore con le gocce di cioccolato, largo 36: il centro è nell'origine."""
    ring = lambda r, dy=0: [(r * math.cos(math.tau * k / lobes), r * math.sin(math.tau * k / lobes) + dy) for k in range(lobes)]
    return [P.dots(dark, ring(13.6, 1.4), 4.4), (dark, [circle(0, 1.4, 14)]), P.dots(rim, ring(13.4), 4.2), (body, [circle(0, 0, 14.6)]), (light, [free('M-10.6 -3C-9.4 -8 -5 -10.8 0 -10.8')], 1.8),
            P.dots(chips, [(-5, -4), (4.6, -6), (0, 1.6), (7.4, 2.4), (-7.4, 4.6), (2, 8.4)], 1.9)]


def round_biscuit(body='#d98f3e', dark='#a0591b', light='#f0b86c', sugar='#fff3d6'):
    """Un biscotto tondo con il buco, e lo zucchero sopra: largo 32, il centro è nell'origine."""
    return [(dark, [circle(.2, 1.4, 16)]), (body, [circle(0, 0, 15.8)]), (light, [free('M-11.6 -3C-10.4 -8.4 -5.4 -11.6 0 -11.6')], 1.8), (dark, [circle(0, 0, 4.2)]), (light, [circle(.4, 1, 3.4, 3)]),
            P.dots(sugar, [(-8, 2), (-4, 8), (3, 9), (8.6, 4), (9, -4), (3, -9), (-3.6, -7), (-10, -2.4)], .9)]


def rusk(crust='#b5691f', body='#e6a547', crumb='#f5cd86', hole='#d3913c'):
    """Una fetta biscottata vista di piatto, larga 48 e alta 46: il centro è nell'origine."""
    shape = free('M-19 20V-4C-25 -8 -24 -21 -12 -22.4C-4 -23.4 4 -23.4 12 -22.4C24 -21 25 -8 19 -4V20C19 22 18 23 16 23H-16C-18 23 -19 22 -19 20Z')
    return [(crust, move([shape], (.4, 1.4))), (body, [shape]), (crumb, move([shape], (0, .2), .82)), P.dots(hole, [(-9, -10), (2, -13), (11, -8), (-3, -3), (7, 2), (-11, 3), (0, 8), (11, 11), (-8, 13)], 1.3)]


def jammy(jam='#c81f3a', dark='#8f1230', light='#ff8296'):
    """La marmellata spalmata sulla fetta biscottata: la stessa origine di `rusk`."""
    shape = free('M-12 -12C-6 -17 4 -14 9 -15C15 -14 15 -7 12 -3C14 3 14 9 10 13C4 17 -4 12 -9 14C-14 12 -12 5 -13 1C-15 -4 -15 -9 -12 -12Z')
    return [(dark, move([shape], (.3, 1))), (jam, [shape]), (light, [free('M-8.6 -8.6C-4 -11.4 2 -9.4 6 -10.6')], 2), (dark, [circle(3, 2, 2.4, 1.8), circle(-5, 6, 2, 1.6)])]


def oat(body='#f0d6a0', dark='#c49a56', light='#fff0cc'):
    """Un fiocco d'avena, largo 15: il centro è nell'origine."""
    return [(dark, [circle(.2, .9, 7.4, 5.4)]), (body, [circle(0, 0, 7.3, 5.2)]), (light, [free('M-5 -1C-3 -3.2 1 -3.8 4 -2.8C1 -2 -1.6 -.6 -3 1Z')]), (dark, [free('M-4.6 1.6C-1.4 .2 2.4 0 5.4 .8')], .9)]


def raisin(body='#4f2440', light='#8a5578'):
    """Un acino di uva passa, largo 10: il centro è nell'origine."""
    return [(body, [free('M-5 -1C-4 -4.4 2 -5 4.6 -2.6C6.4 0 4 3.8 .4 4C-3.4 4.4 -6 2.4 -5 -1Z')]), (light, [free('M-3 -.8C-1.6 -2.6 1 -2.8 2.8 -1.6'), free('M-1.6 1.6C0 .8 1.6 .8 3 1.2')], .9)]


def pod_open(shell='#d08a35', dark='#94551c', light='#eeb463', pulp='#fff0d8', bean='#7a3f22'):
    """Mezza cabossa di cacao, sdraiata e aperta, lunga 62: il centro è nell'origine."""
    out = [(dark, [free('M-31 0C-24 -14 14 -16 31 -1C16 15 -22 15 -31 0Z')]), (shell, [free('M-30 -.8C-23 -13.4 13.6 -15 29.6 -1.6C15 12.6 -21 13 -30 -.8Z')]), (light, [free('M-25 -4C-12 -11.6 10 -12 22 -5')], 1.6), (pulp, [free('M-23 0C-16 -8.4 12 -9 23 -.8C12 8.6 -15 8.4 -23 0Z')])]
    return out + [(bean, [circle(x, y, 3.9, 2.9) for x, y in ((-14, .2), (-6.4, -3), (-5.6, 3.2), (1.6, 0), (8.6, -3), (9.2, 3), (15.8, 0))])]


def milk_glass(glass='#dfeef5', milk='#ffffff', shade='#d7e3e9', line='#a9c3d0'):
    """Un bicchiere di latte, alto 62: la base è nell'origine."""
    return [(line, [free('M-18 -62H18L14.4 -1C14.2 .4 13 1 12 1H-12C-13 1 -14.2 .4 -14.4 -1Z')]), (glass, [free('M-16.8 -61H16.8L13.2 -1.6C13 -.6 12.4 0 11.4 0H-11.4C-12.4 0 -13 -.6 -13.2 -1.6Z')]),
            (milk, [free('M-16 -49H16L13 -3C12.8 -2 12.4 -1.4 11.4 -1.4H-11.4C-12.4 -1.4 -12.8 -2 -13 -3Z')]), (shade, [free('M8 -49H16L13 -3C12.8 -2 12.4 -1.4 11.4 -1.4H6Z')]), (shade, [circle(0, -49, 16, 2.6)]), (milk, [circle(0, -49.4, 15, 2)])]


def bread_spread(crust='#a8622a', crumb='#f7dfae', cream='#6b3a1e', dark='#4a2410', light='#9a6038'):
    """Una fetta di pane con la crema spalmata a onde, larga 50: il centro è nell'origine."""
    shape = free('M-20 17V-4C-27 -8 -25 -20 -13 -20.6H13C25 -20 27 -8 20 -4V17C20 20 18.6 21 16 21H-16C-18.6 21 -20 20 -20 17Z')
    top = free('M-15 -14C-8 -18 8 -18 15 -14C20 -10 16 -5 15 -2C17 4 15 10 15 14C8 18 2 13 -4 15C-10 17 -16 16 -15 11C-16 5 -14 2 -15 -2C-17 -6 -19 -11 -15 -14Z')
    return [(crust, [shape]), (crumb, move([shape], (0, 0), .88)), (dark, move([top], (.3, 1))), (cream, [top]), (light, [free('M-11 -9C-5 -13 3 -6 11 -11'), free('M-11 0C-4 -4 4 3 11 -2'), free('M-11 9C-5 5 3 11 10 7')], 2)]


# ---------------------------------------------------------------- snack e dolci
def cracker(body='#f4cf8a', dark='#c4862f', light='#fde8bb', hole='#bd8236'):
    """Un cracker con il bordo a onde, i buchi e il sale, largo 42: il centro è nell'origine."""
    waves = [q for k in range(6) for q in ((-15 + 6 * k, -18), (-15 + 6 * k, 18), (-18, -15 + 6 * k), (18, -15 + 6 * k))]
    return [P.dots(dark, [(x, y + 1.6) for x, y in waves], 3.1), (dark, [rect(-18, -16.4, 36, 36, 2)]), P.dots(body, waves, 3), (body, [rect(-18.4, -18.4, 36.8, 36.8, 2)]), (light, [free('M-15.4 8V-12C-15.4 -14.4 -14.4 -15.4 -12 -15.4H8')], 1.8),
            P.dots(hole, [(x, y) for x in (-9.6, 0, 9.6) for y in (-9.6, 0, 9.6)], 1.5), P.dots(WHITE, [(-5, -5), (5.4, -12), (13, 4), (-13, 5), (-4.4, 13), (5, 5.4), (12.6, -5)], 1)]


def ear(grain='#e9b23a', dark='#b97d17', light='#ffdf87'):
    """Una spiga di grano, alta 54: la base del gambo è nell'origine."""
    out = [(dark, [free('M0 0C1 -12 1 -24 0 -36')], 1.6)]
    for k in range(5):
        out += P.leaf(13, 6.4, grain, light, -34, (-.6, -18 - 6 * k)) + P.leaf(13, 6.4, grain, light, 34, (.6, -18 - 6 * k))
    return out + P.leaf(14, 6.4, grain, light, 0, (0, -42))


def breadstick(body='#e6b062', dark='#b3762a', light='#f8d698', seed='#fff3d6', long=120):
    """Un grissino sdraiato, lungo 120 e un po' storto: il centro è nell'origine."""
    w = long / 2
    line = free(f'M{-w} 1C{-w * .6:.1f} -3 {-w * .2:.1f} 3 {w * .2:.1f} 0C{w * .5:.1f} -2.4 {w * .8:.1f} 2 {w} -1')
    return [(dark, move([line], (0, 1.3)), 10.4), (body, [line], 9.4), (light, move([line], (0, -2.1)), 1.9), P.dots(seed, [(-w * .8, 1.6), (-w * .5, -.4), (-w * .22, 2.4), (w * .06, .8), (w * .34, 1), (w * .62, 1.6), (w * .86, 1)], 1)]


def tarallo(body='#dda24a', dark='#a2661f', light='#f4cd84'):
    """Un tarallo: un anello con le due punte incrociate, largo 38. Il centro è nell'origine."""
    ring, tips = free('M-4 11.4C-14 9 -16.4 -2 -10.6 -8.6C-5 -14.8 6 -14.6 11 -8C16 -1.4 13.4 9 4 11.4'), [free('M4 11.4C-1 12.4 -5 14 -8 17.4'), free('M-4 11.4C1 12.4 5 14 8 17.4')]
    return [(dark, move([ring], (.2, 1.5)), 11), (dark, move(tips, (.2, 1.5)), 9.4), (body, tips[:1], 8.4), (body, [ring], 9.8), (dark, [free('M-3.4 8.6C0 9 5 10.6 8 13.4')], 1.2), (body, tips[1:], 8), (light, [free('M-11.6 -4C-9 -10.4 -2 -12.6 4 -11')], 2.4)]


def popcorn(white='#fff9e8', shade='#ecd9a8', gold='#e3a63a'):
    """Un popcorn scoppiato, largo 30: il centro è nell'origine."""
    puffs = [(-1, -7.4, 7.4), (-8.6, -.4, 6.6), (7.6, -1, 7.2), (-3.6, 6.4, 6.4), (5, 6.6, 6)]
    return [(shade, [circle(x + .5, y + 1.5, r)]) for x, y, r in puffs] + [(white, [circle(x, y, r)]) for x, y, r in puffs] + [(shade, [free('M-5 -1.6C-3 -4 0 -4 1.4 -1.8'), free('M1.6 3.4C4 1.4 7 2 8 4'), free('M-8 4C-6.6 2 -4 2 -2.6 4')], 1.3), (gold, [circle(.2, .8, 2.6, 2)])]


def bucket(red='#cf2e2b', white='#ffffff'):
    """Un bicchierone di popcorn a righe, largo 96 e alto 80, vuoto: l'origine è al centro dell'orlo."""
    edge = lambda a, t: (-48 + 96 * a) * (1 - .26 * t)
    strips = [free(f'M{edge(k / 9, 0):.1f} 0L{edge((k + 1) / 9, 0):.1f} 0L{edge((k + 1) / 9, 1):.1f} 80L{edge(k / 9, 1):.1f} 80Z') for k in range(9)]
    return [(white, [free('M-48 0H48L35.5 80H-35.5Z')]), (red, strips[::2])]


def peanut(shell='#dca65a', dark='#a06c2c', light='#f2cb8c', line='#bd8540'):
    """Un'arachide nel guscio, lunga 40: il centro è nell'origine."""
    shape = free('M-20 -1C-20 -9 -12 -11.6 -6 -9C-2.4 -7.4 1 -7.4 5 -9.4C12 -12.4 20 -8.6 20 0C20 8.8 12 12.4 5 9.6C1 7.8 -2.4 7.6 -6 9C-12 11.4 -20 7.4 -20 -1Z')
    return [(dark, move([shape], (.3, 1.5))), (shell, [shape]), (light, [free('M-16.4 -3C-15 -7 -11 -8 -7.4 -6.6'), free('M5 -6.4C9 -8.8 14 -7.6 16 -3.6')], 1.9),
            (line, [free('M-16 2.6C-12 4.6 -8 4.4 -4 3.4'), free('M-4 0C0 1 4 1 8 0'), free('M5 5C9 6.6 13 5.4 16 2.6'), free('M-11 -2V6'), free('M10.6 -4V7')], 1.1)]


def sweet(body='body', dark='dark', light='light', wing='wing'):
    """Una caramella incartata, larga 54: il centro è nell'origine. I colori li decide chi la usa."""
    fans = [free('M10 0C15 -7 21 -11 27 -12C25 -8 26.4 -5 25.4 -1C26.4 3 25 7 27 11C21 10 15 6.6 10 0Z'), free('M-10 0C-15 -7 -21 -11 -27 -12C-25 -8 -26.4 -5 -25.4 -1C-26.4 3 -25 7 -27 11C-21 10 -15 6.6 -10 0Z')]
    return [(dark, move(fans, (.3, 1.3))), (wing, fans),
            (dark, [free('M13 0C17 -4 20 -6.4 24 -8'), free('M13 1C17 3.4 20 5.6 24 7.4'), free('M-13 0C-17 -4 -20 -6.4 -24 -8'), free('M-13 1C-17 3.4 -20 5.6 -24 7.4')], 1),
            (dark, [circle(.2, 1.3, 13.4, 11.6)]), (body, [circle(0, 0, 13.2, 11.4)]), (light, [free('M-5 -10.4C-1 -4 -1 4 -5 10.4C-7.4 9.6 -9 8.4 -10 7.4C-6.6 3 -6.6 -3 -10 -7.4C-8.8 -8.8 -7 -9.8 -5 -10.4Z'), free('M5 -10.4C9 -4 9 4 5 10.4C3.4 11 1.6 11.3 .4 11.3C4 4 4 -4 .4 -11.3C2 -11.3 3.6 -11 5 -10.4Z')]), (WHITE, [circle(-3, -6, 3, 1.5)])]


def gum(white='#ffffff', shade='#bcdcea', light='#eaf6fb'):
    """Una gomma confettata, larga 26: il centro è nell'origine."""
    return [(shade, [rect(-13, -6.6, 26, 15.6, 6.4)]), (white, [rect(-13, -8, 26, 15, 6.4)]), (light, [rect(-9.6, -3.4, 19.4, 8, 3.6)]), (white, [rect(-9, -5.6, 12, 2.4, 1.2)])]


def cereal_bar(body='#d9983f', dark='#a0641f', light='#f4cf86', choc='#5b2f18', gloss='#8a5230'):
    """Una barretta di cereali sdraiata, lunga 108, con il cioccolato sotto: il centro è nell'origine."""
    crumbs = [(-46 + 9.4 * k + (4 if r else 0), -7.4 + 8.6 * r) for r in range(2) for k in range(10)]
    return [(choc, [rect(-54, -11, 108, 30, 7)]), (gloss, [free('M-47 15.6H30')], 1.9), (dark, [rect(-54, -15, 108, 26, 7)]), (body, [rect(-54, -16, 108, 25, 7)]), (light, [circle(x, y, 4.6, 3.2) for x, y in crumbs[::2]]), (dark, [circle(x, y, 4, 2.8) for x, y in crumbs[1::4]]),
            P.dots(choc, [(x + 3, y + 2) for x, y in crumbs[3::4]], 2.5)]
