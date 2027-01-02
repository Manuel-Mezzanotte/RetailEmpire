"""Le lettere dei marchi inventati. Non sono un carattere: sono ossature nostre, che una penna ripassa ogni volta in modo diverso.

Un'ossatura è alta 1 come una maiuscola, con la y verso il basso e la riga di base a 0. Il nome dei prodotti lo scrive invece il gioco,
con Archivo (AS-39).
"""
import math

from . import pen
from .pen import arc, free

# tratti aperti di ogni lettera; le grazie sono punti (x, y): dove un'asta appoggia
CAPITALS = {
    'A': ([free('M.42 -1L.02 0'), free('M.42 -1L.82 0'), free('M.16 -.32H.68')], [(.02, 0), (.82, 0)]),
    'B': ([free('M.08 -1V0'), free('M.08 -1H.36C.53 -1 .62 -.91 .62 -.77C.62 -.63 .53 -.54 .36 -.54H.08'), free('M.36 -.54C.58 -.54 .7 -.44 .7 -.27C.7 -.1 .58 0 .36 0H.08')], [(.08, -1), (.08, 0)]),
    'C': ([arc(.46, -.5, .44, .5, -42, -318)], []),
    'D': ([free('M.08 -1V0'), free('M.08 -1H.32C.64 -1 .84 -.8 .84 -.5C.84 -.2 .64 0 .32 0H.08')], [(.08, -1), (.08, 0)]),
    'E': ([free('M.08 -1V0'), free('M.08 -1H.6'), free('M.08 -.52H.5'), free('M.08 0H.64')], [(.08, -1), (.08, 0)]),
    'F': ([free('M.08 -1V0'), free('M.08 -1H.6'), free('M.08 -.5H.5')], [(.08, -1), (.08, 0)]),
    'G': ([arc(.46, -.5, .44, .5, -42, -320), free('M.8 -.4V-.06'), free('M.54 -.42H.86')], []),
    'I': ([free('M.08 -1V0')], [(.08, -1), (.08, 0)]),
    'L': ([free('M.08 -1V0'), free('M.08 0H.58')], [(.08, -1), (.08, 0)]),
    'M': ([free('M.12 -1L.04 0'), free('M.12 -1L.5 -.12'), free('M.88 -1L.5 -.12'), free('M.88 -1L.96 0')], [(.04, 0), (.96, 0)]),
    'N': ([free('M.08 0V-1'), free('M.08 -1L.74 0'), free('M.74 0V-1')], [(.08, 0), (.74, -1)]),
    'O': ([arc(.48, -.5, .46, .5, -90, 270)], []),
    'P': ([free('M.08 -1V0'), free('M.08 -1H.4C.58 -1 .68 -.89 .68 -.73C.68 -.57 .58 -.46 .4 -.46H.08')], [(.08, -1), (.08, 0)]),
    'R': ([free('M.08 -1V0'), free('M.08 -1H.4C.58 -1 .67 -.89 .67 -.74C.67 -.59 .58 -.49 .4 -.49H.08'), free('M.38 -.49L.76 0')], [(.08, -1), (.08, 0), (.76, 0)]),
    'S': ([free('M.62 -.84C.56 -.95 .46 -1 .34 -1C.18 -1 .07 -.89 .07 -.75C.07 -.42 .63 -.6 .63 -.26C.63 -.1 .5 0 .33 0C.19 0 .08 -.06 .03 -.19')], []),
    'T': ([free('M0 -1H.76'), free('M.38 -1V0')], [(.38, 0)]),
    'U': ([free('M.08 -1V-.34C.08 -.12 .22 0 .42 0C.62 0 .76 -.12 .76 -.34V-1')], [(.08, -1), (.76, -1)]),
    'V': ([free('M.02 -1L.41 0'), free('M.8 -1L.41 0')], [(.02, -1), (.8, -1)]),
}
X = .66                                             # quanto è alta una minuscola
SMALL = {
    'a': ([arc(.33, -.33, .3, .33, -90, 270), free('M.65 -.66V-.26C.65 -.1 .72 0 .86 0')], []),
    'b': ([free('M.05 -1V0'), arc(.37, -.33, .31, .33, -90, 270)], []),
    'c': ([arc(.34, -.33, .31, .33, -48, -312)], []),
    'd': ([arc(.34, -.33, .31, .33, -90, 270), free('M.67 -1V0')], []),
    'e': ([free('M.05 -.34H.62'), free('M.64 -.34C.64 -.53 .52 -.66 .34 -.66C.16 -.66 .03 -.52 .03 -.33C.03 -.13 .17 0 .36 0C.48 0 .57 -.05 .63 -.13')], []),
    'f': ([free('M.46 -.96C.27 -1.04 .16 -.95 .16 -.76V0'), free('M0 -.64H.38')], []),
    'g': ([arc(.34, -.33, .31, .33, -90, 270), free('M.67 -.66V.04C.67 .22 .54 .32 .35 .32C.24 .32 .15 .29 .08 .23')], []),
    'i': ([free('M.05 -.66V0'), free('M.05 -.93V-.92')], []),
    'ı': ([free('M.05 -.66V0')], []),
    'l': ([free('M.05 -1V-.26C.05 -.1 .12 0 .27 0')], []),
    'n': ([free('M.05 -.66V0'), free('M.05 -.38C.05 -.56 .16 -.66 .32 -.66C.48 -.66 .57 -.56 .57 -.38V0')], []),
    'o': ([arc(.34, -.33, .32, .33, -90, 270)], []),
    'p': ([free('M.05 -.66V.32'), arc(.37, -.33, .31, .33, -90, 270)], []),
    'r': ([free('M.05 -.66V0'), free('M.05 -.34C.05 -.55 .17 -.66 .37 -.65')], []),
    'u': ([free('M.05 -.66V-.28C.05 -.1 .14 0 .3 0C.46 0 .57 -.1 .57 -.28V-.66'), free('M.57 -.3V0')], []),
    'v': ([free('M.02 -.66L.3 0'), free('M.58 -.66L.3 0')], []),
    't': ([free('M.16 -.92V-.26C.16 -.1 .23 0 .38 0'), free('M0 -.64H.36')], []),
    'm': ([free('M.05 -.66V0'), free('M.05 -.4C.05 -.57 .14 -.66 .27 -.66C.4 -.66 .48 -.57 .48 -.4V0'), free('M.48 -.4C.48 -.57 .57 -.66 .7 -.66C.83 -.66 .91 -.57 .91 -.4V0')], []),
    'z': ([free('M.04 -.66H.5'), free('M.5 -.66L.04 0'), free('M.04 0H.52')], []),
    's': ([free('M.47 -.55C.42 -.62 .35 -.66 .26 -.66C.14 -.66 .06 -.59 .06 -.49C.06 -.28 .49 -.4 .49 -.17C.49 -.06 .39 0 .26 0C.15 0 .07 -.04 .02 -.13')], []),
}
ACCENTS = {'è': ('e', free('M.26 -.96L.4 -.83')), 'é': ('e', free('M.44 -.96L.3 -.83')), 'ì': ('i', free('M-.12 -1.14L.09 -1')), 'ù': ('u', free('M.22 -.96L.36 -.83')), 'ò': ('o', free('M.25 -.96L.39 -.83'))}
SHAPES = CAPITALS | SMALL


def bones(letter):
    if letter in ACCENTS:
        base, mark = ACCENTS[letter]
        lines = SHAPES[base][0]
        return (lines[:1] if base == 'i' else lines) + [mark], []
    return SHAPES[letter]


def letter(name, thick, thin, tilt, ends, serif):
    """I contorni di una lettera. `serif`: quanto sono larghe e alte le grazie, o niente."""
    lines, feet = bones(name)
    lean = math.radians(tilt)
    h = math.hypot(thick * math.sin(lean), (thick if thin is None else thin) * math.cos(lean)) / 2      # mezzo spessore di un tratto orizzontale
    inside = lambda q: pen.bend([q], lambda p: (p[0], -h + p[1] * (1 - 2 * h) if p[1] <= 0 else p[1] - h))[0]
    out = []
    for line in lines:
        out.append(pen.brush(inside(line), thick, thin, tilt, cuts(line) if ends == 'flat' else ends))
    if serif:
        wide, tall = serif
        for x, y in feet:
            way = 1 if y < -.5 else -1              # la grazia sta dentro l'altezza della lettera, e si raccorda all'asta
            out.append(pen.free(f'M{x - wide / 2} {y}H{x + wide / 2}V{y + way * tall * .7}Q{x + thick * .55} {y + way * tall} {x + thick * .45} {y + way * tall * 2.4}'
                                f'H{x - thick * .45}Q{x - thick * .55} {y + way * tall} {x - wide / 2} {y + way * tall * .7}Z'))
    return [q if turned(q) else pen.back(q) for q in out]


def cuts(line):
    """Un'asta tagliata piatta arriva fino al filo della riga, anche se è storta: a quale quota si taglia ogni estremità."""
    out = []
    for end, near in ((line[0], line[1][0]), (line[-1][-1], (line[-1][-2:-1] or (line[-2][-1] if len(line) > 2 else line[0],))[0])):
        d = (end[0] - near[0], end[1] - near[1])
        out.append(end[1] if end[1] in (-1.0, -X, 0.0) and abs(d[1]) > .5 * math.hypot(*d) else 'flat')
    return out


def turned(loop):
    p = pen.flat(loop, 6)
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) > 0


def edges(loops, rows=26, low=-1.02, high=.02):
    """Quanto arriva a sinistra e a destra a ogni quota: serve per accostare due lettere a occhio e non con il righello."""
    left, right = [None] * rows, [None] * rows
    for q in loops:
        p = pen.flat(q, 8)
        for (x0, y0), (x1, y1) in zip(p, p[1:] + p[:1]):
            for i in range(rows):
                y = low + (high - low) * (i + .5) / rows
                if min(y0, y1) <= y < max(y0, y1):
                    x = x0 + (y - y0) * (x1 - x0) / (y1 - y0)
                    left[i] = x if left[i] is None else min(left[i], x)
                    right[i] = x if right[i] is None else max(right[i], x)
    return left, right


def word(text, thick=.2, thin=None, tilt=0.0, ends='round', serif=None, gap=.1, slant=0.0, sizes=None, low=-1.02):
    """Una parola: i contorni, alta 1 e centrata, con la riga di base a 0. `gap`: l'aria fra due lettere. `sizes`: quanto è grande ognuna."""
    out, before, x = [], None, 0.0
    for i, name in enumerate(text):
        k = sizes[i] if sizes else 1
        if name == ' ':
            x += .32
            before = None
            continue
        loops = pen.move(letter(name, thick / k, None if thin is None else thin / k, tilt, ends, serif), k=k)
        left, right = edges(loops, low=low)
        if before:                                  # lo spazio in mezzo ha la stessa area fra tutte le lettere; un vuoto profondo conta fino a un certo punto
            near = max((b - a for a, b in zip(left, before) if a is not None and b is not None), default=0)
            room = [min((a if a is not None else 9) - (b if b is not None else -9) + near, .34) for a, b in zip(left, before)]
            x = near + max(gap * .35, gap * 1.6 - sum(room) / len(room) * .6)
        else:
            x -= min(a for a in left if a is not None)
        out += pen.move(loops, at=(x, 0))
        before = [None if b is None else b + x for b in right]
        x = max(b for b in before if b is not None) + gap
    if slant:
        lean = math.tan(math.radians(slant))
        out = pen.bend(out, lambda p: (p[0] - p[1] * lean, p[1]))
    x0, _, x1, _ = pen.bounds(out)
    return pen.move(out, at=(-(x0 + x1) / 2, 0)), x1 - x0


def arched(loops, radius):
    """Piega una riga ad arco: il centro del cerchio sta `radius` più in basso (o più in alto, se è negativo)."""
    def to(p):
        a = p[0] / radius
        r = radius - p[1]
        return r * math.sin(a), radius - r * math.cos(a)
    return pen.bend(loops, to)
