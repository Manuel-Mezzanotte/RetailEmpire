"""I simboli del negozio in rilievo su un arredo: gli stessi disegni che usa il gioco."""
import json
import os

import kit

with open(os.path.join(kit.ROOT, 'src/shared/symbols/shop.json'), encoding='utf-8') as f:
    SHOP = json.load(f)


def emblem(m, name, at, size, zone, depth=0.004):
    """Un simbolo appoggiato su una faccia che guarda davanti. at: il suo mezzo, sulla faccia. size: quanto è grande, in metri."""
    x, y, z = at
    for outline, holes in kit.figures(kit.symbol_outlines(SHOP[name], 0.060 if m.lod else 0.014)):
        put = lambda loop: [(x + a * size, z + b * size) for a, b in loop]
        m.prism(put(outline), 'y', y - depth, y + 0.004, zone, ch=0, skip=('hi',), holes=[] if m.lod else [put(o) for o in holes])
