"""I disegni dei surgelati e della carne: bastoncini, pesce, gamberi, lasagne, coni, ghiaccioli, pollo, salsicce. Le regole sono quelle di foods.py."""
import math
import random

from . import pictures as P
from .foods import blob
from .pen import circle, free, move, poly, rect

WHITE = '#ffffff'


# ---------------------------------------------------------------- pesce
def fish_stick(seed=1, cut=False, body='#e79c2c', dark='#a8641f', light='#ffcb6b'):
    """Un bastoncino impanato e sdraiato, lungo 96 e alto 22: il centro è nell'origine. `cut`: la punta a destra è spezzata e si vede il merluzzo."""
    dice = random.Random(seed)
    spots = lambda n, y0, y1: [(dice.uniform(-43, 30 if cut else 43), dice.uniform(y0, y1)) for _ in range(n)]
    out = [(dark, [rect(-48, -8.6, 96, 20, 5)]), (body, [rect(-48, -11, 96, 19, 5)]), (light, [rect(-46, -10, 92, 7, 3.4)]), P.dots(dark, spots(16, -1, 6), .95), P.dots('#fff0c2', spots(10, -8.6, -4.6), .9)]
    if cut:
        out += [('#c9d6da', move([blob(10.6, seed + 4, 9, .08, 10.4)], (40, .4))), ('#fdfdfa', move([blob(9.6, seed + 4, 9, .08, 9)], (39.6, -.8))),
                ('#cfdde2', [free('M34 -5C37 -2 37 3 34.6 6'), free('M39.6 -7.4C42.6 -3 42.6 2 40 6.4'), free('M45 -5C47 -2 47 1 45.4 4')], 1)]
    return out


def fillet(body='#fdfdfa', shade='#b9cfd8', line='#cbdbe1', blush='#f6ded4'):
    """Un filetto di merluzzo, largo 120 e alto 46: il centro è nell'origine."""
    shape = free('M-58 8C-62 -6 -46 -20 -20 -22C8 -25 40 -20 56 -8C64 -1 60 10 46 14C20 22 -20 24 -44 19C-52 17 -57 14 -58 8Z')
    flakes = [free(f'M{x - 7} {-19 + abs(x) * .07}C{x + 4} {-10} {x + 5} 4 {x - 5} {19 - abs(x) * .1}') for x in (-36, -21, -6, 9, 24, 38)]
    return [(shade, move([shape], (.6, 3.6))), (body, [shape]), (blush, [free('M-50 6C-40 12 -8 15 20 12C30 11 42 8 50 4C46 10 30 15 8 17C-16 19 -44 16 -50 6Z')]), (line, flakes, 1.7)]


def cod_fish(back='#6f7f52', side='#b9bd8c', belly='#f4f1df', spot='#566440'):
    """Un merluzzo intero che nuota verso sinistra, lungo 92: tre pinne sopra, due sotto, e il barbiglio. Il centro è nell'origine."""
    body = free('M-45 2C-38 -9 -22 -14 -4 -12C12 -10.6 26 -5 38 -2V3.6C26 6 12 11 -4 12.6C-20 14 -38 10 -45 2Z')
    fins = ['M-22 -11C-18 -20 -10 -21 -6 -19L-4 -11Z', 'M-1 -11C3 -18 10 -18 13 -16L14 -8.4Z', 'M17 -8C20 -13 25 -13 28 -11.4L29 -4.4Z', 'M0 11.6C5 18 11 17 14 15L15 8.6Z', 'M18 8C22 12.6 26 12 28.6 10.4L29 5Z', 'M36 -1.6L48 -11C45.6 -4 45.6 5.6 48 12.6L36 3Z']
    return [(back, [free(t) for t in fins]), (side, [body]), (back, [free('M-45 2C-38 -9 -22 -14 -4 -12C12 -10.6 26 -5 38 -2C24 -3 10 -5 -6 -4.6C-22 -4 -36 -1 -45 2Z')]), (belly, [free('M-43 4C-30 7 -12 7 6 5.6C18 4.6 28 3.4 37 3.4C26 6 12 11 -4 12.6C-20 14 -36 11 -43 4Z')]),
            P.dots(spot, [(-16, -7), (-8, -3), (0, -8), (7, -2.6), (14, -5), (-22, -2), (22, -2)], 1.2), (back, [free('M-27 -7C-24 -2 -24 4 -27 9'), free('M-41 6C-42 8.6 -41.4 10.6 -40 12')], 1.1),
            (side, [free('M-19 3C-12 4 -8 7 -7 11C-13 11 -18 8 -19 3Z')]), (WHITE, [circle(-34, -1.6, 2.5)]), ('#20272a', [circle(-34.4, -1.6, 1.4)])]


def prawn(body='#ff8f66', dark='#d2502c', light='#ffcdb4', tail='#e2492c'):
    """Un gambero sgusciato e arricciato, con la coda, largo 46: il centro è nell'origine."""
    shape = free('M-2 -20C14 -21 23 -10 22 3C21 15 11 22 -1 21.5C-4.4 21 -4.6 14 -1 13.4C6 13 11 9 11 2C11 -4.6 6 -8 -1 -7.4C-7 -7 -10 -3 -16 -4C-21.6 -5.6 -21 -13 -15 -16.6C-11 -19 -6 -20 -2 -20Z')
    rings = ['M-5 -19C-5.6 -15 -5 -11 -3.4 -8', 'M6.4 -18C4.6 -14 4.6 -10 5.4 -6.6', 'M16 -11.4C12.6 -9.4 10.4 -6.4 9.4 -3.6', 'M21.6 1C17.6 .4 14 .8 11.4 2', 'M18 13C15 10.4 12 9 9 8.6', 'M8 20C7 17 5.6 15 3.6 12.8']
    return [(tail, [free('M1 14L-12 10.6C-10.6 13.6 -11 15.6 -14 17.4C-11 18 -10.4 20 -12 23.6L2 20.6Z')]), (dark, move([shape], (.5, 1.5))), (body, [shape]), (light, [free('M-15 -12.6C-9 -17.6 5 -18 11 -12.6C4 -14.4 -6 -14 -15 -12.6Z'), free('M17.6 -5C20 0 19 8 15 12.6C16.6 7 17.4 1 17.6 -5Z')]), (dark, [free(t) for t in rings], 1.1)]


# ---------------------------------------------------------------- piatti e verdure
def lasagna_slice(sheet='#f6cf6a', ragu='#a8321c', cream='#fff3d6', crust='#e39a34', burnt='#a8581c'):
    """Una porzione di lasagne di tre quarti, larga 150 e alta 92: si vedono gli strati. Il centro è nell'origine."""
    top, front, side = [(-72, -12), (-44, -46), (76, -46), (60, -12)], [(-72, -12), (60, -12), (59, 40), (-70, 40)], [(60, -12), (76, -46), (75, 2), (59, 40)]
    out = [(ragu, [poly(front, 2)]), ('#87240f', [poly(side, 2)])]
    for k, y in enumerate((-8, 7, 22, 36)):                                 # ogni sfoglia ondeggia un po', e sotto ha la besciamella
        wave = lambda d, h: free(f'M-71 {y + d}C-50 {y + d - 3} -30 {y + d + 3} -6 {y + d}C18 {y + d - 3} 38 {y + d + 2} 60 {y + d}V{y + d + h}C38 {y + d + h + 2} 18 {y + d + h - 3} -6 {y + d + h}C-30 {y + d + h + 3} -50 {y + d + h - 3} -71 {y + d + h}Z')
        lean = lambda d, h: poly([(60, y + d), (76, y + d - 33 + k * 1.2), (76, y + d + h - 33 + k * 1.2), (60, y + d + h)])
        out += ([(cream, [wave(3, 3.4)]), ('#e4d3ac', [lean(3, 3.4)])] if k < 3 else []) + [(sheet, [wave(-1.6, 4.6)]), ('#d3a546', [lean(-1.6, 4.6)])]
    drips = free('M-73 -12C-70 -4 -66 2 -62 1C-58 0 -58 -8 -52 -8C-46 -8 -46 6 -40 6C-34 6 -35 -7 -28 -7C-21 -7 -20 -1 -14 -1C-8 -1 -8 -8 -1 -8C6 -8 5 9 11 9C17 9 16 -6 23 -6C30 -6 31 2 37 2C43 2 43 -7 49 -7C54 -7 56 -3 61 -12L77 -46C60 -52 -30 -52 -45 -46Z')
    out += [('#c9812a', move([drips], (0, 1.4))), (crust, [drips]), ('#f8cf78', [poly([(x * .93 + .4, y * .86 - 4.2) for x, y in top], 7)])]
    out += [(ragu, move([blob(r, s, 8, .16, r * .5)], at)) for r, s, at in ((11, 2, (-36, -22)), (8, 5, (34, -18)), (9, 8, (2, -38)), (7, 11, (54, -36)))]
    out += [(burnt, move([blob(r, s, 7, .2, r * .5)], at)) for r, s, at in ((6, 21, (-12, -18)), (5, 22, (18, -28)), (6, 23, (-34, -38)), (5, 24, (46, -26)), (4, 25, (28, -42)), (4, 26, (-58, -16)))]
    return out


def carrot_slice(body='#f5862b', dark='#c9601a', light='#ffb066'):
    """Una rondella di carota, larga 22: il centro è nell'origine."""
    return [(dark, [circle(.3, 1.8, 11, 9.4)]), (body, [circle(0, 0, 11, 9.4)]), (light, [circle(0, 0, 6, 5)]), (body, [circle(0, 0, 3.6, 3)])]


def courgette_slice(peel='#2c7a36', body='#e3f0b4', seed='#b5cf74'):
    """Una rondella di zucchina, larga 24: il centro è nell'origine."""
    return [('#1b5533', [circle(.3, 1.8, 12, 10.2)]), (peel, [circle(0, 0, 12, 10.2)]), (body, [circle(0, -.2, 9.8, 8.1)]), P.dots(seed, [(math.cos(math.tau * k / 7) * 5.2, math.sin(math.tau * k / 7) * 4.2) for k in range(7)], 1.1)]


def veg_cube(top='top', left='left', right='right', s=9):
    """Un cubetto di verdura, largo 16: il centro è nell'origine."""
    w = s * .87
    return [(left, [poly([(-w, -s / 2), (0, 0), (0, s), (-w, s / 2)], 1)]), (right, [poly([(0, 0), (w, -s / 2), (w, s / 2), (0, s)], 1)]), (top, [poly([(0, -s), (w, -s / 2), (0, 0), (-w, -s / 2)], 1)])]


# ---------------------------------------------------------------- gelati
def ice_cone(cream='#fff3d6', shade='#e2cfa4', choc='#5d3218', gloss='#8d5630', waffle='#e0a04a', line='#a8641f', nut='#e9c27c'):
    """Un cono gelato con il ricciolo, il cioccolato e la granella, alto 150: il centro è nell'origine."""
    half, tall = 25, 92
    left, right = (lambda t: (-half * (1 - t), tall * t)), (lambda t: (half * (1 - t), tall * t))
    net = [[p(t), (q(min(t + .26, .97)),)] for t in (-.08, .06, .2, .34, .48, .62, .76) for p, q in ((left, right), (right, left))]
    net = [q if q[0][1] >= 0 else [((q[0][0] * .55), 0), q[1]] for q in net]
    out = [(line, [poly([(-half, 0), (half, 0), (1.6, tall + 3), (-1.6, tall + 3)], 2)]), (waffle, [poly([(-half + 1.6, 0), (half - 3.4, 0), (0, tall - 3)], 1)]), (line, net, 1.5), (line, [rect(-28, -4, 56, 11, 4)]), (waffle, [rect(-28, -6, 56, 10.6, 4)]), ('#f6c987', [rect(-25, -5, 50, 3, 1.5)])]
    body = free('M-27 -4C-33 -11 -29 -21 -20 -22C-24 -30 -17 -38 -9 -38C-11 -46 -4 -53 6 -58C4 -52 10 -49 11 -44C12 -41 11 -39 9 -37C18 -37 24 -30 20 -22C29 -21 33 -11 27 -4C18 1 -18 1 -27 -4Z')
    sauce = free('M-22 -23C-24 -31 -17 -38 -9 -38C-11 -46 -4 -53 6 -58C4 -52 10 -49 11 -44C12 -41 11 -39 9 -37C18 -37 24 -30 21 -23C23 -18 22 -12 18 -12C14 -12 15 -19 10 -19C5 -19 6 -9 1 -9C-4 -9 -3 -20 -8 -20C-13 -20 -12 -14 -17 -14C-21 -14 -23 -18 -22 -23Z')
    out += [(shade, move([body], (.4, 1.6))), (cream, [body]), (shade, [free('M-24 -12C-10 -5 12 -5 26 -13')], 2), ('#40200d', move([sauce], (.3, 1.2))), (choc, [sauce]), (gloss, [free('M-15 -26C-15 -31 -11 -34 -6 -34'), free('M-3 -43C-2 -47 1 -50 3 -52')], 2.2), (gloss, [free('M-16 -24C-6 -20 8 -21 17 -27')], 1.3)]
    return out + [(nut, [poly([(x - 1.8, y), (x + .2, y - 1.8), (x + 2, y + .2), (x - .2, y + 1.6)]) for x, y in ((-10, -29), (-2, -31), (7, -31), (14, -28), (-4, -24), (4, -26), (11, -23), (0, -40), (5, -43), (-14, -20), (17, -19))])]


def ice_pop(body='body', dark='dark', light='light', wood='#e6bd80', grain='#b98848'):
    """Un ghiacciolo sullo stecco, alto 112 e largo 38: il centro è nell'origine."""
    shape = free('M-19 28V-34C-19 -49 -10 -56 0 -56C10 -56 19 -49 19 -34V28C19 31 17 33 14 33H-14C-17 33 -19 31 -19 28Z')
    return [(grain, [rect(-5, 28, 11, 28, 5)]), (wood, [rect(-5.6, 28, 10.4, 27, 5)]), (dark, move([shape], (.8, 1.6))), (body, [shape]), (dark, [free('M-6.4 -36V22'), free('M7.4 -36V22')], 3.6), (light, [free('M-8 -36V22'), free('M5.8 -36V22')], 1.2),
            (light, [free('M-15.6 20V-33C-15.6 -42 -12 -48 -7.6 -50C-10.6 -45 -11.4 -40 -11.4 -33V20C-11.4 23 -15.6 23 -15.6 20Z')])]


def raspberry(body='#e0285c', dark='#a3143d', light='#ff86a6', green='#4f9a3c'):
    """Un lampone, alto 32: il centro è nell'origine."""
    beads = [(x, y) for y, row in ((-5, (-9, -3, 3, 9)), (.6, (-10.4, -5.2, 0, 5.2, 10.4)), (6, (-7.8, -2.6, 2.6, 7.8)), (11, (-4.6, 0, 4.6)), (14.6, (0,))) for x in row]
    out = [(dark, [free('M0 19C-8 17 -14.6 8 -14.6 -1C-14.6 -8 -8 -11 0 -11C8 -11 14.6 -8 14.6 -1C14.6 8 8 17 0 19Z')]), P.dots(body, beads, 3.3), P.dots(light, [(x - 1, y - 1.1) for x, y in beads], 1)]
    for turn in (-80, -40, 0, 40, 80):
        out += P.leaf(9, 5, green if turn % 80 else '#6fb54c', None, turn, (0, -8))
    return out


def sorbet_ball(body='#f2698f', dark='#c93f68', light='#ffb0c6'):
    """Una pallina di sorbetto, larga 62: il centro è nell'origine."""
    foot = free('M-31 15C-34 8 -28 5 -25 8C-22 2 -14 4 -12 9C-8 4 0 4 3 9C6 3 14 3 17 8C20 3 27 5 27 9C32 7 35 14 31 18C22 27 -22 27 -31 15Z')
    return [(dark, move([foot], (.4, 2))), (dark, [circle(.6, -2.2, 26.4, 25.4)]), (body, [circle(0, -4, 25.6, 24.6)]), (body, [foot]), (light, [free('M-19 -8C-18 -17 -10 -23 -2 -24C-8 -19 -12 -13 -13 -5C-15 -4 -18 -5 -19 -8Z')]), (dark, [free('M-10 2C-4 5 2 1 8 4'), free('M4 -14C9 -12 12 -15 16 -12'), free('M-2 -5C3 -3 8 -6 13 -3')], 1.3)]


# ---------------------------------------------------------------- carne
def chicken_leg(body='#f3b98a', dark='#c98350', light='#ffdcbb', bone='#fbf1df', fold='#dd9a68'):
    """Una coscia di pollo con la pelle, lunga 118: la polpa a sinistra, l'osso a destra. Il centro è nell'origine."""
    shape = free('M-57 2C-60 -17 -44 -31 -24 -30C-4 -29 10 -18 24 -11C31 -8 38 -7 44 -6.6C47 -3 47 4 44 7C34 8 24 12 12 18C-6 28 -28 33 -44 24C-52 19 -56 12 -57 2Z')
    joint = free('M42 -6C48 -7 50 -13 55 -12C60 -11 60 -5 57 -2C61 0 61 7 56 8.6C51 10 48 7 42 7Z')
    return [(dark, move([shape, joint], (.8, 3))), ('#e0cfae', [joint]), (bone, move([joint], (-.4, -1.2), .96)), (body, [shape]), (light, [free('M-50 -2C-49 -14 -38 -23 -23 -23C-12 -23 0 -17 10 -11C-4 -13 -20 -14 -31 -9C-39 -5 -44 2 -46 9C-49 6 -50 2 -50 -2Z')]),
            (fold, [free('M-30 19C-16 20 0 14 12 7'), free('M-10 -4C0 -3 10 -1 18 2'), free('M30 -6C32 -2 32 3 30 7')], 1.8), P.dots(fold, [(-38, 12), (-26, 4), (-16, 12), (-4, 6), (-34, 2), (4, 0), (16, 8), (-22, -4)], 1.1)]


def patty(seed=3, meat='#b03a34', dark='#7c1f20', light='#cf5d50', fat='#f0c3b4'):
    """Un hamburger crudo e tondo, largo 92, visto un po' dall'alto: il centro è nell'origine."""
    dice, edge = random.Random(seed), blob(46, seed, 16, .022, 42)
    spots = [(math.cos(a) * r, math.sin(a) * r * .9) for a, r in ((dice.uniform(0, math.tau), 38 * math.sqrt(dice.random())) for _ in range(54))]
    return [(dark, move([edge], (.6, 4))), (meat, [edge]), (light, move([blob(40, seed + 1, 14, .03, 36)], (-1, -2))), (meat, move([blob(36, seed + 2, 14, .05, 32)], (.6, -.4))), P.dots(dark, spots[:18], 1.7), P.dots(light, spots[18:38], 1.9), P.dots(fat, spots[38:], 1.8)]


def sausage(body='#c65a45', dark='#8c3023', light='#ea9a80', fat='#f3cdb8', twine='#f7ebc8'):
    """Una salsiccia fresca un po' curva, lunga 128 e spessa 27, legata alle punte: il centro è nell'origine."""
    shape = free('M-58 5C-61 -2 -56 -10 -48 -12C-18 -19 18 -19 48 -12C56 -10 61 -2 58 5C56 12 49 14 42 12C14 7 -14 7 -42 12C-49 14 -56 12 -58 5Z')
    tips = [free('M-57 0L-66 -5C-64 -1 -64 3 -66 7L-57 5Z'), free('M57 0L66 -5C64 -1 64 3 66 7L57 5Z')]
    return [(dark, tips), (dark, move([shape], (0, 2.6))), (body, [shape]), (light, [free('M-50 -6C-20 -14 20 -14 50 -6C20 -10 -20 -10 -50 -6Z')]), P.dots(fat, [(-42, 3), (-31, -2), (-22, 2), (-9, -3), (-1, 1), (12, -3), (22, 1), (33, -2), (43, 3), (-14, 4), (16, 4)], 1.5),
            (twine, [free('M-57.6 -2.6C-55.6 0 -55.6 4 -57 7'), free('M57.6 -2.6C55.6 0 55.6 4 57 7')], 2)]


def mince(wide=150, tall=86, seed=4, body='#d9504c', dark='#96221f', light='#f08a7c', fat='#fbdcd0'):
    """Il macinato appena uscito dal tritacarne, a fili ondulati: un mattoncino largo `wide` e alto `tall`, con il centro nell'origine."""
    dice, edge = random.Random(seed), poly([(-wide / 2, -tall / 2), (wide / 2, -tall / 2), (wide / 2, tall / 2), (-wide / 2, tall / 2)], 16)
    step, worms, shine, pale = 8.2, [], [], []
    for k in range(int((tall - 8) / step) + 1):                            # una fila di fili alla volta; ognuna comincia un po' più in là
        y, x = -tall / 2 + 7.4 + k * step, -wide / 2 + dice.uniform(5, 13)
        while x < wide / 2 - 9:
            long = min(dice.uniform(17, 30), wide / 2 - 5 - x)
            bow = dice.choice((-1, 1)) * dice.uniform(1.6, 3)
            loop = free(f'M{x:.1f} {y:.1f}Q{x + long / 2:.1f} {y + bow * 2:.1f} {x + long:.1f} {y:.1f}')
            (pale if dice.random() < .15 else worms).append(loop)
            shine.append(free(f'M{x + 2:.1f} {y - 1.5:.1f}Q{x + long / 2:.1f} {y + bow * 2 - 1.6:.1f} {x + long - 2:.1f} {y - 1.5:.1f}'))
            x += long + 6.4
    return [(dark, move([edge], (.6, 2.4))), (dark, [edge]), (body, worms, 6.6), (fat, pale, 6.2), (light, shine, 1.5)]
