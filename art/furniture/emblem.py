"""I simboli del negozio in rilievo su un arredo: gli stessi disegni che usa il gioco."""
import json
import math
import os

import kit

with open(os.path.join(kit.ROOT, 'src/shared/symbols/shop.json'), encoding='utf-8') as f:
    SHOP = json.load(f)


def emblem(m, name, at, size, zone, depth=0.004):
    """Un simbolo appoggiato su una faccia che guarda davanti. at: il suo mezzo, sulla faccia. size: quanto è grande, in metri."""
    x, y, z = at
    shapes = kit.figures(kit.symbol_outlines(SHOP[name], 0.040 if m.lod else 0.014))
    for outline, holes in shapes if not m.lod else [max(shapes, key=lambda shape: len(shape[0]))]:      # da lontano solo la sagoma
        put = lambda loop: [(x + a * size, z + b * size) for a, b in loop]
        m.prism(put(outline), 'y', y - depth, y + 0.004, zone, ch=0, skip=('hi',), holes=[] if m.lod else [put(o) for o in holes])


def snowflake(m, at, size, zone):
    """Un fiocco di neve: dice da lontano che lì dentro c'è il gelo. È dipinto sulla faccia: sei braccia e, da vicino, le punte a freccia."""
    x, y, z = at
    thin, notch = 0.0575, 0.0575 / math.tan(math.pi / 6)        # mezza larghezza di un braccio, e dove due braccia vicine si incontrano

    def put(turn, points):
        c, s = math.cos(turn), math.sin(turn)
        m.add([(x + size * (c * u - s * v), y - 0.0022, z + size * (s * u + c * v)) for u, v in points], [(0, -1, 0)] * len(points), [tuple(range(len(points)))], zone)
    if m.lod:                                                   # da lontano un'asta intera e quattro mezze
        put(math.pi / 2, [(-0.5, -thin), (0.5, -thin), (0.5, thin), (-0.5, thin)])
        for k in (0, 2, 3, 5):
            put(math.pi * (k / 3 + 1 / 6), [(notch, -thin), (0.5, -thin), (0.5, thin), (notch, thin)])
        return
    put(0, [(math.hypot(notch, thin) * math.cos(math.pi * k / 3), math.hypot(notch, thin) * math.sin(math.pi * k / 3)) for k in range(6)])
    for k in range(6):
        turn = math.pi * (k / 3 + 1 / 6)
        put(turn, [(notch, -thin), (0.5, -thin), (0.5, thin), (notch, thin)])
        put(turn, [(0.23, thin), (0.35, thin), (0.47, thin + 0.12), (0.35, thin + 0.12)])
        put(turn, [(0.35, -thin), (0.23, -thin), (0.35, -thin - 0.12), (0.47, -thin - 0.12)])
