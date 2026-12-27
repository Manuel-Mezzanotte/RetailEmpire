"""Ciò che una persona porta (docs/tecnica/modelli.md, 8.2). Per adesso la busta della spesa di chi ha pagato (AS-90).

Ciò che pende da una mano si modella dritto, appeso sotto il palmo della posa di partenza, con il quarto numero a 1: il gioco lo sposta con
la mano e non lo gira.
"""
import math

import numpy as np
from mathutils import Vector

from people.piece import Piece
from people.skeleton import FRONT, along, palm
from style import people as S


def cord(p, line, thick, sides, how):
    """Un cordino: segue una linea spezzata, con gli anelli a metà di ogni piega."""
    line = [Vector(q) for q in line]
    rings = []
    for i, q in enumerate(line):
        a, b = (line[max(i, 1)] - line[max(i, 1) - 1]).normalized(), (line[min(i + 1, len(line) - 1)] - line[min(i, len(line) - 2)]).normalized()
        way = (a + b).normalized()
        across = Vector((1, 0, 0)) - way * way.x
        across.normalize()
        up, open_up = way.cross(across), 1 / max(0.6, way.dot(a))
        rings.append(np.array([q + (across * math.cos(t) + up * math.sin(t) * open_up) * thick for t in (2 * math.pi * k / sides for k in range(sides))]))
    p.loft(rings, 'third', core=lambda m: min(((a.lerp(b, k / 8)) for a, b in zip(line, line[1:]) for k in range(9)), key=lambda c: (c - m).length), smooth=70, **how)


def bag(lod):
    """La busta di carta: soffietti ai lati, i manici che si chiudono nella mano, e su ognuno dei due lati larghi il disco del negozio.
    `first` è la carta, `second` il colore del negozio, `third` la carta in ombra: dentro, e i manici."""
    p, q = Piece('bag', lod), S.bag
    hand = palm(1)
    mid = hand + Vector((q['out'], 0, -q['strap']))                  # il centro della bocca: un po' in fuori, perché la gamba la scosta
    how = dict(weights=lambda _: {'hand_l': 1.0}, spare=lambda _: 1.0)

    def ring(down, k, by=0.0):
        """Il contorno a una quota; k: 0 in fondo, 1 in cima; by: più stretto di quanto."""
        a, b, fold = q['wide'] / 2 * (0.95 + 0.05 * k) - by, q['deep'] / 2 * (0.93 + 0.07 * k) - by, q['fold'] * k
        flat = [(b, -a), (b, a), (0, a - fold), (-b, a), (-b, -a), (0, fold - a)] if not lod else [(b, -a), (b, a), (-b, a), (-b, -a)]
        return [mid + Vector((x, y, -down)) for x, y in flat]
    low, top = ring(q['high'], 0), ring(0, 1)
    n = len(top)
    walls = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    p.shell(low + top, walls + [tuple(range(n))[::-1]], 'first', core=mid - Vector((0, 0, q['high'] / 2)), smooth=20, **how)      # il fondo gira al contrario delle pareti: guarda in basso

    # dentro: il bordo di carta, le pareti e il fondo, in ombra
    out = lambda m: Vector((2 * m.x - mid.x, 2 * m.y - mid.y, m.z))   # un punto più in fuori: le facce guardano verso il mezzo
    if lod:
        p.shell(ring(0.012, 1), [tuple(range(n))], 'third', core=mid - Vector((0, 0, 1)), **how)
    else:
        lip, deep = ring(0, 1, 0.004), ring(0.055, 0.9, 0.004)
        p.shell(top + lip, walls, 'first', core=mid - Vector((0, 0, 1)), **how)
        p.shell(lip + deep, walls, 'third', core=out, smooth=20, **how)
        p.shell(deep, [tuple(range(n))], 'third', core=mid - Vector((0, 0, 1)), **how)

    # il disco sui due lati larghi: le sue coordinate vanno da 0 a 1, per chi ci vuole disegnare il simbolo
    r, high = q['disc']
    for x in (1, -1):
        a, b = (low[0], top[0]) if x > 0 else (low[-2 if not lod else -1], top[-2 if not lod else -1])
        up = Vector((b.x - a.x, 0, b.z - a.z)).normalized()          # la parete è appena inclinata, e il disco con lei
        k, out_way, m = high / q['high'], Vector((up.z, 0, -up.x)) * x, 8 if lod else 18
        centre = Vector((a.x + (b.x - a.x) * k, mid.y, a.z + (b.z - a.z) * k)) + out_way * 0.0025
        turns = [2 * math.pi * i / m for i in range(m)]
        points = [centre + Vector((0, 1, 0)) * math.cos(t) * r + up * math.sin(t) * r for t in turns]
        p.shell(points, [tuple(range(m))], 'second', core=centre - out_way, uv=[(0.5 + x * math.cos(t) / 2, 0.5 + math.sin(t) / 2) for t in turns], **how)

    # i manici: due cordini, uno per lato largo, che si stringono verso il palmo
    grip = hand - mid
    for x in (1, -1):
        side = lambda y, up, close: mid + Vector((x * (q['deep'] / 2 - 0.008), y, 0)).lerp(Vector((grip.x + x * 0.008, y * 0.62, grip.z - 0.012)), close) + Vector((0, 0, up))
        line = [side(0.060, -0.020, 0), side(0.058, 0.004, 0.02), side(0.056, 0, 1), side(-0.056, 0, 1), side(-0.058, 0.004, 0.02), side(-0.060, -0.020, 0)]
        cord(p, line[1:-1] if lod else line, 0.0065, 3 if lod else 4, how)
    return p


def wrench(lod):
    """La chiave di chi monta (AS-89): una chiave fissa impugnata per il manico, con la bocca dalla parte del pollice. Gira con la mano.
    `first` è l'acciaio, `second` la gomma dell'impugnatura."""
    p, q, (way, out) = Piece('wrench', lod), S.wrench, along(-1)
    (wide, thick), (r, mouth, deep) = q['bar'], q['head']
    middle = palm(-1) - out * thick * 0.3                             # il manico sta un po' dentro il palmo, come in un pugno chiuso

    def slab(outline, high, zone):
        """Un contorno (lungo la chiave, di traverso) con uno spessore."""
        n = len(outline)
        points = [middle + FRONT * a + way * b - out * h for h in (-high / 2, high / 2) for a, b in outline]
        faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        p.shell(points, faces, zone, lambda _: {'hand_r': 1.0}, smooth=40)

    low, grip, half = -q['behind'], q['grip'], wide / 2
    soft = 0 if lod else 0.008
    end = [(low + soft, -half), (grip, -half), (grip, half), (low + soft, half)] + ([] if lod else [(low, half - soft), (low, soft - half)])
    slab(end, thick * 1.3, 'second')
    slab([(grip - 0.003, -0.38 * wide), (q['reach'] - 0.5 * r, -0.30 * wide), (q['reach'] - 0.5 * r, 0.30 * wide), (grip - 0.003, 0.38 * wide)], thick * 0.85, 'first')
    # la testa: un tondo con la bocca aperta, un po' storta come nelle chiavi vere
    n, open_, turn = 5 if lod else 9, math.asin(mouth / 2 / r), math.radians(15)
    head = [(r * math.cos(a), r * math.sin(a)) for a in (open_ + (2 * math.pi - 2 * open_) * k / n for k in range(n + 1))] + [(-deep, -mouth / 2), (-deep, mouth / 2)]
    slab([(q['reach'] + x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)) for x, y in head], thick * 1.15, 'first')
    return p


CARRIED = (bag, wrench)
