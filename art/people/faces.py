"""I visi (docs/tecnica/modelli.md, 8.2): cinque, e di ognuno tre umori (AS-87). Sono disegni piatti, in un quadrato di 24 × 24 largo quanto la
zona `face`: il gioco li dipinge sulla pelle. `hair` è il colore dei capelli; un colore di otto cifre lascia vedere la pelle sotto.
"""
import json
import math

DARK, WHITE, LINE, LIP, MOUTH, TONGUE = '#2b211d', '#ffffff', '#5e2019', '#dc8878', '#6d2620', '#d9776a'
SHADE, FRECKLE, BLUSH = '#5a2a1a46', '#8a451f8c', '#d8483a12'
f = lambda v: f'{round(v, 2):g}'


# ---------------------------------------------------------------- segni
def oval(x, y, rx, ry):
    k = 0.5523
    return (f'M{f(x - rx)} {f(y)}C{f(x - rx)} {f(y - ry * k)} {f(x - rx * k)} {f(y - ry)} {f(x)} {f(y - ry)}C{f(x + rx * k)} {f(y - ry)} {f(x + rx)} {f(y - ry * k)} {f(x + rx)} {f(y)}'
            f'C{f(x + rx)} {f(y + ry * k)} {f(x + rx * k)} {f(y + ry)} {f(x)} {f(y + ry)}C{f(x - rx * k)} {f(y + ry)} {f(x - rx)} {f(y + ry * k)} {f(x - rx)} {f(y)}Z')


def stroke(p0, p1, p2, w0, w1, w2):
    """Una pennellata: curva da p0, verso p1, fino a p2, con tre spessori e le punte tonde."""
    def across(a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        long = math.hypot(dx, dy)
        return -dy / long, dx / long
    n0, n1, n2 = across(p0, p1), across(p0, p2), across(p1, p2)
    at = lambda p, m, w: (p[0] + m[0] * w / 2, p[1] + m[1] * w / 2)
    a0, a1, a2 = at(p0, n0, w0), at(p1, n1, w1), at(p2, n2, w2)
    b0, b1, b2 = at(p0, n0, -w0), at(p1, n1, -w1), at(p2, n2, -w2)
    e0 = (p0[0] - n0[1] * w0 * 0.75, p0[1] + n0[0] * w0 * 0.75)
    e2 = (p2[0] + n2[1] * w2 * 0.75, p2[1] - n2[0] * w2 * 0.75)
    s = lambda q: f'{f(q[0])} {f(q[1])}'
    return f'M{s(a0)}Q{s(a1)} {s(a2)}Q{s(e2)} {s(b2)}Q{s(b1)} {s(b0)}Q{s(e0)} {s(a0)}Z'


def mirrored(draw):
    """Un segno per parte: `draw` riceve -1 e 1."""
    return ''.join(draw(x) for x in (-1, 1))


def layer(fill, path):
    return dict(fill=fill, path=path)


# ---------------------------------------------------------------- le parti
def eyes(y=10.8, open_=1.0, size=1.0, lashes=False):
    """Il bianco tutto intorno, sempre: senza, sulle pelli più scure gli occhi sparirebbero (AS-80)."""
    at = lambda x: 12 + x * 5.0
    lid = lambda x: stroke((at(x) - x * 1.95 * size, y - 1.15 * open_ * size), (at(x) + x * 0.1, y - 3.55 * open_ * size), (at(x) + x * 2.25 * size, y - 0.95 * open_ * size), 0.35, 0.75, 0.45)
    lash = lambda x: ''.join(stroke((at(x) + x * a, y - b * open_), (at(x) + x * (a + 0.5), y - (b + 0.25) * open_), (at(x) + x * c, y - d * open_), 0.5, 0.4, 0.16)
                             for a, b, c, d in ((2.15, 0.95, 3.35, 1.55), (1.75, 1.65, 2.75, 2.65), (1.05, 2.15, 1.75, 3.35)))
    return [layer(WHITE, mirrored(lambda x: oval(at(x), y, 2.05 * size, 2.35 * open_ * size))),
            layer(DARK, mirrored(lambda x: oval(at(x) - x * 0.22, y + 0.1, 1.32 * size, 1.78 * open_ * size))),
            layer(WHITE, mirrored(lambda x: oval(at(x) - x * 0.22 - 0.42, y - 0.62 * open_, 0.46, 0.5))),
            layer(DARK, mirrored(lambda x: lid(x) + (lash(x) if lashes else '')))]


def brows(inner, middle, outer, thick=1.0, wide=1.0):
    """Da quota a quota: verso il naso, in mezzo, verso la tempia. Scendono verso il naso solo nella faccia scontenta (AS-87)."""
    return [layer('hair', mirrored(lambda x: stroke((12 + x * 2.9, inner), (12 + x * 5.3, middle), (12 + x * (5.1 + 2.5 * wide), outer), thick, thick * 1.35, thick * 0.65)))]


def grin(wide, top, low):
    """Il contorno di una bocca aperta."""
    a, b = 12 - wide, 12 + wide
    return f'M{f(a)} {f(top)}Q12 {f(top + 1.1)} {f(b)} {f(top)}Q{f(b - 0.1)} {f(low)} 12 {f(low)}Q{f(a + 0.1)} {f(low)} {f(a)} {f(top)}Z'


def smile(wide=3.3, top=17.5, low=21.0, teeth=1.3):
    """Una bocca aperta che ride: dentro, denti e lingua."""
    a, b, sag = 12 - wide, 12 + wide, 1.1
    cut = wide * (1 - 0.5 * teeth / (low - top)) - 0.25
    return [layer(MOUTH, grin(wide, top, low)),
            layer(WHITE, f'M{f(a + 0.5)} {f(top + 0.18)}Q12 {f(top + sag)} {f(b - 0.5)} {f(top + 0.18)}Q{f(12 + cut)} {f(top + teeth)} 12 {f(top + teeth + 0.2)}Q{f(12 - cut)} {f(top + teeth)} {f(a + 0.5)} {f(top + 0.18)}Z'),
            layer(TONGUE, f'M{f(12 - wide * 0.52)} {f(low - 0.45)}Q12 {f(low - 1.65)} {f(12 + wide * 0.52)} {f(low - 0.45)}Q{f(12 + wide * 0.3)} {f(low)} 12 {f(low)}Q{f(12 - wide * 0.3)} {f(low)} {f(12 - wide * 0.52)} {f(low - 0.45)}Z')]


def lips(y, bend, wide=2.3, full=0.8):
    """Una bocca chiusa: la linea scura si stacca dalle pelli chiare, il labbro chiaro da quelle scure (AS-80)."""
    middle = y + bend
    return [layer(LIP, stroke((12 - wide * 0.62, y + 0.52 + bend * 0.38), (12, middle + 0.75), (12 + wide * 0.62, y + 0.52 + bend * 0.38), full * 0.7, full * 1.35, full * 0.7)),
            layer(LINE, stroke((12 - wide, y), (12, middle), (12 + wide, y), 0.5, 0.85, 0.5))]


def beard(hole):
    """Barba corta e baffi, del colore dei capelli, tutto attorno alla bocca. Sale sulle guance a punta e resta dentro la zona del viso: più in
    là il disegno finirebbe di colpo. `hole`: il contorno della bocca, che gira al contrario e quindi resta aperto."""
    side = lambda x: [f'{f(12 + x * a)} {f(b)}' for a, b in ((8.8, 11.4), (9.7, 16.4), (7.6, 20.2), (5.2, 23.5), (4.2, 15.0), (6.4, 15.7), (7.9, 14.4))]
    tip, a, b, c, d, e, g = side(-1)
    Tip, A, B, C, D, E, G = side(1)
    return [layer('hair', f'M{tip}Q{a} {b}Q{c} 12 23.5Q{C} {B}Q{A} {Tip}Q{G} {E}Q{D} 12 15.6Q{d} {e}Q{g} {tip}Z' + hole)]


def lines(mood):
    """Le rughe: accanto agli occhi, sotto, e dal naso alla bocca. Sono un'ombra, quindi vanno bene su ogni pelle."""
    lift = {'happy': -0.35, 'calm': 0.0, 'upset': 0.3}[mood]
    at = lambda x: 12 + x * 5.0
    return [layer(SHADE, mirrored(lambda x: ''.join((
        stroke((at(x) + x * 2.75, 10.5), (at(x) + x * 3.4, 10.2 + lift), (at(x) + x * 4.1, 9.7 + lift), 0.35, 0.40, 0.2),
        stroke((at(x) + x * 2.75, 11.5), (at(x) + x * 3.4, 11.6), (at(x) + x * 4.1, 11.9 + lift), 0.35, 0.40, 0.2),
        stroke((at(x) - x * 1.5, 13.75), (at(x), 14.7), (at(x) + x * 1.7, 13.7), 0.25, 0.5, 0.25),
        stroke((12 + x * 2.6, 15.0), (12 + x * 4.4, 16.2 + lift), (12 + x * 4.7, 18.6 + lift), 0.3, 0.5, 0.25))))),
            layer(SHADE, stroke((8.6, 2.9), (12, 2.3), (15.4, 2.9), 0.3, 0.45, 0.3))]


def dots(where):
    return layer(FRECKLE, mirrored(lambda x: ''.join(oval(12 + x * a, b, r, r) for a, b, r in where)))


# ---------------------------------------------------------------- i visi
def owner():
    """Il primo: gli occhi grandi, un sorriso aperto."""
    return {'happy': eyes() + brows(4.9, 3.7, 6.7) + smile(),
            'calm': eyes() + brows(5.6, 4.7, 7.1) + lips(18.5, 1.2),
            'upset': eyes(open_=0.92) + brows(7.6, 6.0, 6.0) + lips(19.6, -1.6)}


def lashes():
    """Ciglia lunghe, sopracciglia sottili, labbra piene."""
    look = lambda open_=1.0: eyes(open_=open_, lashes=True)
    return {'happy': look() + brows(4.4, 3.3, 6.0, 0.72) + smile(3.0, 17.6, 20.7, 1.2),
            'calm': look() + brows(5.2, 4.2, 6.5, 0.72) + lips(18.4, 1.0, 2.0, 1.25),
            'upset': look(0.92) + brows(7.2, 5.5, 5.6, 0.72) + lips(19.4, -1.3, 1.9, 1.2)}


def freckles():
    """Lentiggini e guance rosse: il più giovane."""
    skin = [layer(BLUSH, mirrored(lambda x, k=k: oval(12 + x * 6.3, 15.0, 2.5 * k, 1.75 * k))) for k in (1.0, 0.75, 0.5)]
    skin.append(dots(((2.9, 13.9, 0.24), (4.2, 14.7, 0.30), (5.6, 14.0, 0.26), (6.2, 15.3, 0.32), (7.6, 14.5, 0.26), (4.9, 16.0, 0.22))))
    return {'happy': skin + eyes(size=1.06) + brows(4.6, 3.6, 5.9, 0.95, 0.85) + smile(3.7, 17.1, 20.9, 1.5),
            'calm': skin + eyes(size=1.06) + brows(5.3, 4.6, 6.4, 0.95, 0.85) + lips(18.2, 1.5, 2.6),
            'upset': skin + eyes(size=1.02, open_=0.94) + brows(7.2, 5.8, 5.6, 0.95, 0.85) + lips(19.4, -1.5, 2.1)}


def bearded():
    """Barba corta e baffi, sopracciglia folte."""
    closed = lambda y, bend: f'M9.5 {f(y + 0.1)}Q12 {f(y + bend - 0.9)} 14.5 {f(y + 0.1)}Q12 {f(y + bend * 0.6 + 2.2)} 9.5 {f(y + 0.1)}Z'
    return {'happy': eyes(open_=0.96) + brows(5.2, 4.1, 6.7, 1.35) + smile(3.0, 17.9, 20.9, 1.25) + beard(grin(2.9, 18.0, 20.8)),
            'calm': eyes(open_=0.96) + brows(5.9, 5.0, 7.1, 1.35) + lips(18.7, 0.9, 2.1) + beard(closed(18.7, 0.9)),
            'upset': eyes(open_=0.88) + brows(7.8, 6.3, 6.1, 1.35) + lips(19.5, -1.2, 2.0) + beard(closed(19.5, -1.2))}


def elder():
    """Rughe leggere, sopracciglia cespugliose, occhi un po' più stretti."""
    return {'happy': lines('happy') + eyes(open_=0.84) + brows(5.3, 4.0, 6.9, 1.5) + smile(2.9, 17.7, 20.3, 1.2),
            'calm': lines('calm') + eyes(open_=0.84) + brows(6.0, 5.0, 7.4, 1.5) + lips(18.6, 0.9, 2.2, 0.7),
            'upset': lines('upset') + eyes(open_=0.78) + brows(7.9, 6.3, 6.4, 1.5) + lips(19.5, -1.3, 2.1, 0.7)}


FACES = {'owner': owner, 'lashes': lashes, 'freckles': freckles, 'beard': bearded, 'elder': elder}


def merged(layers):
    """Ciò che ha il colore dei capelli va per ultimo, come nel gioco, che lo dipinge a parte sopra al resto (docs/tecnica/negozio-3d.md, 4.4).
    Poi gli strati vicini con lo stesso colore diventano uno solo; due ombre una sull'altra invece si sommano, e restano due."""
    out = []
    for one in sorted(layers, key=lambda one: one['fill'] == 'hair'):
        if out and out[-1]['fill'] == one['fill'] and len(one['fill']) < 9:
            out[-1]['path'] += one['path']
        else:
            out.append(dict(one))
    return out


def save(path):
    faces = {name: {mood: merged(layers) for mood, layers in make().items()} for name, make in FACES.items()}
    line = lambda one: '      ' + json.dumps(one, ensure_ascii=False)
    body = ',\n'.join(f'  {json.dumps(name)}: {{\n' + ',\n'.join(f'    {json.dumps(mood)}: [\n' + ',\n'.join(line(one) for one in layers) + '\n    ]' for mood, layers in moods.items()) + '\n  }'
                      for name, moods in faces.items())
    with open(path, 'w', encoding='utf-8') as out:
        out.write('{\n' + body + '\n}\n')
    return faces
