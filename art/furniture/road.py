"""Ciò che è dipinto o steso a terra nel piazzale (kit-road): 260-263, 266-273. L'asfalto non c'è: è del terreno, e c'è già."""
import math

READY = ['260', '272']
UP = 0.005                                      # quanto sta sopra il terreno: più in basso sfarfalla con lui, più in alto copre i segni del gioco (M2)
LINE, INSIDE, CURVE = 0.10, 0.08, 0.38          # larga la striscia, distante dal filo delle caselle, e il raggio degli angoli, da fuori


def road(m, item):
    {'parking-space': parking, 'sidewalk': pavement}[item.id](m, item)


def flat(m, outline, faces, zone):
    """Una figura stesa a terra, che si vede solo da sopra: punti (x, y) in senso antiorario."""
    m.add([(x, y, UP) for x, y in outline], [(0, 0, 1)] * len(outline), faces, zone)


def parking(m, item):
    """Una striscia sola, aperta davanti, da dove entra l'auto. Ogni posto ha la sua: due vicini ne hanno due, e chi parcheggia sta nel mezzo."""
    m.define_zone('paint', '#eef0ec', rough=0.85)
    x, y = item.width / 2 - INSIDE, item.depth / 2 - INSIDE
    steps = 3 if m.lod else 8

    def path(inset):
        r = CURVE - inset
        turn = [math.radians(90 * k / steps) for k in range(steps + 1)]
        right = [(x - CURVE + r * math.cos(a), y - CURVE + r * math.sin(a)) for a in turn]
        left = [(-x + CURVE - r * math.sin(a), y - CURVE + r * math.cos(a)) for a in turn]
        return [(x - inset, -y), *right, *left, (-x + inset, -y)]

    outer, inner = path(0), path(LINE)
    n = len(outer)
    flat(m, outer + inner, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], 'paint')


def pavement(m, item):
    """Una casella di marciapiede: metà di ogni fuga è sua, l'altra metà della casella accanto."""
    m.define_zone('slab', '#cfcabf', rough=0.95)
    m.define_zone('joint', '#bcb7ad', rough=0.95)
    x, y = item.width / 2, item.depth / 2
    gap = 0.012
    out, slab = [(-x, -y), (x, -y), (x, y), (-x, y)], [(-x + gap, -y + gap), (x - gap, -y + gap), (x - gap, y - gap), (-x + gap, y - gap)]
    flat(m, slab, [(0, 1, 2, 3)], 'slab')
    flat(m, out + slab, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], 'joint')
