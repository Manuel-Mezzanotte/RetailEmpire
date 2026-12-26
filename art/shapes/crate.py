"""Il cartone: i colli, in tre misure e con l'etichetta del prodotto (AS-38), e la scatola in cui arriva un arredo (modelli.md, 7)."""
from kit import rounded
from style import fixtures as S

SIZES = {'crate-small': (0.38, 0.28, 0.24), 'crate-medium': (0.44, 0.33, 0.30), 'crate-large': (0.52, 0.38, 0.38)}      # larga, profonda, alta


def crate(m, w, d, h):
    m.define_zone('body', '#cf9f65', rough=0.8)
    m.define_zone('cap', 'second', rough=0.4)               # il nastro: ha il secondo colore del prodotto, come i tappi
    m.define_zone('hole', '#7d5730', rough=0.9)
    m.define_zone('label', 'main', rough=0.5)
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
        if not m.lod:                                       # il buco per le dita: una faccia scura sola, su cento scatole fa la differenza
            slot = [(s * (w / 2 + 0.0015), y, z + h * 0.52) for y, z in rounded(0.088, 0.030, 0.014, 2)]
            m.add(slot, [(s, 0, 0)] * len(slot), [list(range(len(slot)))[::s]], 'hole')
    for side, y in (('-y', -d / 2 - 0.0015), ('+y', d / 2 + 0.0015)):
        m.label_face((0, y, h * 0.5), w * 0.70, h * 0.66, 'label', side)
    m.stacks = True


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
