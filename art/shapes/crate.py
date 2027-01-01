"""Il cartone: i colli, in tre misure e con l'etichetta del prodotto (AS-38), chiusi e aperti, e la scatola in cui arriva un arredo (modelli.md, 7)."""
import math

from kit import rounded
from style import fixtures as S

SIZES = {'crate-small': (0.38, 0.28, 0.24), 'crate-medium': (0.44, 0.33, 0.30), 'crate-large': (0.52, 0.38, 0.38)}      # larga, profonda, alta


def zones(m):
    m.define_zone('body', '#cf9f65', rough=0.8)
    m.define_zone('cap', 'second', rough=0.4)               # il nastro: ha il secondo colore del prodotto, come i tappi
    m.define_zone('hole', '#7d5730', rough=0.9)
    m.define_zone('label', 'main', rough=0.5)


def crate(m, w, d, h):
    zones(m)
    m.box((0, 0, h / 2), (w, d, h), 'body', ch=S.carton)
    tape, drop = S.tape, h * 0.24                           # il nastro chiude sopra e scende un poco sui due fianchi
    m.box((0, 0, h - 0.001), (w - 2 * S.carton, tape, 0.006), 'cap', ch=0.002, rounds=1, skip=('-z',))
    for s in (-1, 1):
        m.box((s * (w / 2 - 0.0005), 0, h - S.carton - drop / 2), (0.006, tape, drop), 'cap', ch=0.002, rounds=1, skip=(('+x', '-x')[s > 0],))
        c = S.carton
        flat = [(w / 2 - c, h + 0.002), (w / 2 + 0.0025, h - c)]                # il tratto sullo spigolo smussato
        (x0, z0), (x1, z1) = flat
        n = (s * (z0 - z1), 0, x1 - x0)
        q = [(s * x0, -tape / 2, z0), (s * x1, -tape / 2, z1), (s * x1, tape / 2, z1), (s * x0, tape / 2, z0)]
        m.add(q, [n] * 4, [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], 'cap')
    marks(m, w, d, h)
    m.stacks = True


def marks(m, w, d, h):
    """Il buco per le dita, una faccia scura sola che su cento scatole fa la differenza, e le due etichette. Uguali, aperto o chiuso."""
    for s in (-1, 1):
        if not m.lod:
            slot = [(s * (w / 2 + 0.0015), y, z + h * 0.52) for y, z in rounded(0.088, 0.030, 0.014, 2)]
            m.add(slot, [(s, 0, 0)] * len(slot), [list(range(len(slot)))[::s]], 'hole')
    for side, y in (('-y', -d / 2 - 0.0015), ('+y', d / 2 + 0.0015)):
        m.label_face((0, y, h * 0.5), w * 0.70, h * 0.66, 'label', side)


def opened(m, w, d, h):
    """Lo stesso collo, aperto e vuoto: i pezzi ce li mette il gioco. Le falde stanno quasi dritte, perché accanto può esserci un muro."""
    zones(m)
    thick, c = S.board, 0 if m.lod else S.carton
    long = d / 2                                            # quanto è lunga una falda: chiuse, le due grandi si toccano in mezzo
    x, y = w / 2 - thick, d / 2 - thick
    m.box((0, 0, h / 2), (w, d, h), 'body', ch=S.carton, skip=('+z',))
    # dentro: il fondo e i quattro fianchi, che guardano verso il mezzo
    m.add([(-x, -y, thick), (x, -y, thick), (x, y, thick), (-x, y, thick)], [(0, 0, 1)] * 4, [(0, 1, 2, 3)], 'body')
    for k, (turned, reach, half) in enumerate(((0, y, x), (1, x, y), (2, y, x), (3, x, y))):
        def at(u, out, z, turned=turned):                   # u lungo il lato, out quanto si sta in fuori dal mezzo; si gira di un quarto per volta
            return ((u, -out, z), (out, u, z), (-u, out, z), (-out, -u, z))[turned]

        def face(points, way, zone='body'):
            m.add([at(*p) for p in points], [at(*way)] * len(points), [tuple(range(len(points)))], zone)

        face([(-half, reach, h), (half, reach, h), (half, reach, thick), (-half, reach, thick)], (0, -1, 0))
        # la falda, una lastra che pende in fuori; ognuna un poco diversa, come succede aprendo una scatola
        lean = math.asin(S.flaps / long) - math.radians((0, 3, 1, 4)[k])
        side, tip = half + thick - c, (reach + thick + long * math.sin(lean), h + long * math.cos(lean))
        out, up = math.cos(lean), -math.sin(lean)           # dove guarda la faccia di fuori
        base, inner = (reach + thick, h), (tip[0] - thick * out, tip[1] - thick * up)
        face([(-side, *base), (side, *base), (side, *tip), (-side, *tip)], (0, out, up))
        face([(-side, *inner), (side, *inner), (side, reach, h), (-side, reach, h)], (0, -out, -up))
        if turned % 2 == 0:                                 # il nastro, tagliato in due: ne resta mezzo lungo l'orlo delle due falde grandi
            low, high = ((tip[0] + 0.002 * out - q * math.sin(lean), tip[1] + 0.002 * up - q * math.cos(lean)) for q in (S.tape / 2, 0.0))
            face([(-side, *low), (side, *low), (side, *high), (-side, *high)], (0, out, up), 'cap')
        else:                                               # e la coda che scendeva sul fianco
            half_tape, on = S.tape / 2, reach + thick + 0.002
            face([(-half_tape, on, h * 0.76), (half_tape, on, h * 0.76), (half_tape, on, h - 0.004), (-half_tape, on, h - 0.004)], (0, 1, 0), 'cap')
        if m.lod:
            continue
        face([(-side, *tip), (side, *tip), (side, *inner), (-side, *inner)], (0, math.sin(lean), math.cos(lean)))
        for s in (-1, 1):                                   # lo spessore della falda, ai due capi
            edge = [(s * side, *base), (s * side, *tip), (s * side, *inner), (s * side, reach, h)]
            face(edge if s < 0 else edge[::-1], (s, 0, 0))
        # l'angolo: il bordo del cartone fra il fianco smussato e l'interno
        inside, round_ = (half, reach), half + thick - c + c * math.sqrt(0.5)
        rim = [(half + thick - c, reach), (half + thick - c, reach + thick), (round_, reach + thick - c + c * math.sqrt(0.5)), (half + thick, reach + thick - c), (half, reach + thick - c)]
        for a, b in zip(rim, rim[1:]):
            face([(*inside, h), (*a, h), (*b, h)], (0, 0, 1))
    marks(m, w, d, h)
    m.hook('board_1_1', (0, 0, thick), size=[2 * x, 2 * y, h - thick])     # il fondo: si riempie come un'asse


PARCEL = (0.90, 0.90, 0.80)                             # larga, profonda, alta


def parcel(m):
    """La scatola in cui arriva un arredo: molto più grande dei colli, legata con due reggette, con le frecce che dicono qual è l'alto."""
    w, d, h = PARCEL
    m.define_zone('body', '#cf9f65', rough=0.8)
    m.define_zone('edge', '#e6c08a', rough=0.75)            # i paraspigoli, dove le reggette stringono
    m.define_zone('tape', '#ecd9b0', rough=0.45)
    m.define_zone('strap', '#39464b', rough=0.5)
    m.define_zone('print', '#7d5730', rough=0.9)
    thick = 0.005                                           # nastro, reggette e stampa stanno appena fuori dal cartone
    x, y, z = w / 2 - thick, d / 2 - thick, h - thick
    m.box((0, 0, z / 2), (2 * x, 2 * y, z), 'body', ch=0.016, skip=('-z',), cuts=((), (), (0.12,)))
    wrap(m, 'x', x, z, 0.0025, h - 0.20, 0, 0.080, 'tape')
    for s in (-1, 1):
        wrap(m, 'y', y, z, thick, 0.004, s * 0.27, 0.034, 'strap')
        for t in (-1, 1):
            wrap(m, 'y', y, z, 0.0025, h - 0.085, s * 0.27, 0.105, 'edge', side=t, inside=0.075)
    for side, at in (('-y', (0, -y)), ('+y', (0, y)), ('-x', (-x, 0)), ('+x', (x, 0))):
        arrows(m, side, at, 0.33)


def wrap(m, axis, reach, top, out, drop, across, width, zone, side=0, inside=0.0):
    """Una striscia lungo `axis` che passa sopra la scatola e scende fino a `drop`, seguendo gli spigoli smussati.

    out: quanto sta in fuori. across: dove passa, sull'altro asse. side: solo da una parte (-1 o 1), a cominciare da `inside` metri dallo spigolo."""
    e = 0 if m.lod else 0.016
    corner = [(reach - e, top + out), (reach - e * 0.29 + out * 0.7, top - e * 0.29 + out * 0.7), (reach + out, top - e)] if e else [(reach + out, top + out)]
    half = corner + [(reach + out, drop)]
    left = [(-a, b) for a, b in half[::-1]]
    path = [(reach - inside, top + out)] + half if side > 0 else left + [(inside - reach, top + out)] if side < 0 else left + half
    place = (lambda a, s, b: (a, s, b)) if axis == 'x' else (lambda a, s, b: (-s, a, b))
    for (a0, b0), (a1, b1) in zip(path, path[1:]):
        n = place(b0 - b1, 0, a1 - a0)
        s0, s1 = (across - width / 2, across + width / 2) if axis == 'x' else (-across - width / 2, -across + width / 2)
        m.add([place(a0, s0, b0), place(a1, s0, b1), place(a1, s1, b1), place(a0, s1, b0)], [n] * 4, [(0, 1, 2, 3)], zone)


def arrows(m, side, at, z):
    """Le due frecce «questo lato in alto», sopra la loro riga."""
    (rx, ry), n = {'-y': ((1, 0), (0, -1, 0)), '+y': ((-1, 0), (0, 1, 0)), '+x': ((0, 1), (1, 0, 0)), '-x': ((0, -1), (-1, 0, 0))}[side]
    x, y = at[0] + n[0] * 0.0025, at[1] + n[1] * 0.0025

    def flat(points):
        m.add([(x + rx * a, y + ry * a, z + b) for a, b in points], [n] * len(points), [list(range(len(points)))], 'print')

    for a in (-0.075, 0.075):
        flat([(a - 0.016, -0.080), (a + 0.016, -0.080), (a + 0.016, 0.020), (a - 0.016, 0.020)])
        flat([(a - 0.050, 0.020), (a + 0.050, 0.020), (a, 0.095)])
    flat([(-0.135, -0.120), (0.135, -0.120), (0.135, -0.100), (-0.135, -0.100)])
