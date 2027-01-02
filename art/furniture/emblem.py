"""I simboli del negozio in rilievo su un arredo: gli stessi disegni che usa il gioco."""
import json
import math
import os

from mathutils.geometry import tessellate_polygon

import kit

with open(os.path.join(kit.ROOT, 'src/shared/symbols/shop.json'), encoding='utf-8') as f:
    SHOP = json.load(f)


def emblem(m, name, at, size, zone, depth=0.004):
    """Un simbolo appoggiato su una faccia che guarda davanti. at: il suo mezzo, sulla faccia. size: quanto è grande, in metri."""
    x, y, z = at
    shapes = kit.figures(kit.symbol_outlines(SHOP[name], 0.040 if m.lod else 0.014))
    if m.lod:                                                   # da lontano solo la sagoma, dipinta sulla faccia
        outline, _ = max(shapes, key=lambda shape: len(shape[0]))
        turn = lambda a, b, c: (outline[b][0] - outline[a][0]) * (outline[c][1] - outline[a][1]) - (outline[b][1] - outline[a][1]) * (outline[c][0] - outline[a][0])
        tris = [(t, turn(*t)) for t in tessellate_polygon([[(a, b, 0) for a, b in outline]])]
        m.add([(x + a * size, y - 0.0022, z + b * size) for a, b in outline], [(0, -1, 0)] * len(outline), [t if s > 0 else t[::-1] for t, s in tris if abs(s) > 1e-6], zone)
        return
    for outline, holes in shapes:
        put = lambda loop: [(x + a * size, z + b * size) for a, b in loop]
        m.prism(put(outline), 'y', y - depth, y + 0.004, zone, ch=0, skip=('hi',), holes=[put(o) for o in holes])


def flat_emblem(m, name, at, size, zone):
    """Un simbolo dipinto su un piano, dritto per chi guarda dal davanti."""
    x, y, z = at
    for outline, holes in kit.figures(kit.symbol_outlines(SHOP[name], 0.040 if m.lod else 0.014)):
        put = lambda loop: [(x + a * size, y + b * size) for a, b in loop]
        m.prism(put(outline), 'z', z - 0.001, z, zone, ch=0, skip=('lo',), holes=[] if m.lod else [put(o) for o in holes], detail=True)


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
