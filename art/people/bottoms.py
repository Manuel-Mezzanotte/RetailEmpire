"""Pantaloni e gonne (docs/tecnica/modelli.md, 8.2). Ciò che resta scoperto della gamba lo porta con sé il pezzo."""
import math

import numpy as np
from mathutils import Vector

from people.piece import Piece, around, blend
from people.skeleton import FRONT, REST, SIDES, UP
from people.soft import Soft, ease
from style import people as S


def leg_axis(s, z):
    """Il punto dell'asse della gamba a una certa quota, e in che parte sta: sopra o sotto il ginocchio."""
    hip, knee, ankle = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
    return knee.lerp(hip, (z - knee.z) / (hip.z - knee.z)) if z > knee.z else ankle.lerp(knee, (z - ankle.z) / (knee.z - ankle.z))


def leg_bones(s, q):
    knee, hip = REST[f'shin_{s}'].z, REST[f'thigh_{s}'].z
    if q[2] < (knee + hip) / 2:
        return blend(f'shin_{s}', f'thigh_{s}', ease(knee - 0.05, knee + 0.05, q[2]))
    return blend(f'thigh_{s}', 'hips', ease(hip - 0.10, hip + 0.05, q[2])) if abs(q[0]) > 0.02 else {'hips': 1.0}


def trousers(p, lod, leg=S.leg, rows=None, end=None, turnup=None):
    """Pantaloni: il bacino, poi una gamba per parte.

    leg: i raggi a fianco, ginocchio e caviglia. rows: le quote degli anelli. end: dove finisce la stoffa, e quanto è largo l'orlo, che gira
    verso il dentro. turnup: il risvolto, da una quota a un'altra, con il suo raggio: è del secondo colore, e appena più largo."""
    seat = Soft(0.03).stack(S.seat, 2.3)
    cols, high = (8, S.seat_rows[::2]) if lod else (12, S.seat_rows)      # anche da lontano arrivano in alto quanto serve sotto la maglia
    points, bones, faces, zones, at = [], [], [], [], {}

    def put(q, bone):
        points.append(np.array(q, float))
        bones.append(bone)
        return len(points) - 1

    def band(last, ring, zone):
        for k in range(len(ring)):
            faces.append([last[k], last[(k + 1) % len(ring)], ring[(k + 1) % len(ring)], ring[k]])
            zones.append(zone)
        return ring
    for r, z in enumerate(high):
        for c in range(cols):
            a = 2 * math.pi * c / cols
            q = seat.exit((0, 0, z), (S.torso_round * math.cos(a), math.sin(a), 0))[0]
            at[r, c] = put(q, leg_bones('l' if q[0] > 0 else 'r', q))
        if r:
            band([at[r - 1, c] for c in range(cols)], [at[r, c] for c in range(cols)], 'first')
    crotch, quarter = put((0, 0, S.crotch), {'hips': 1.0}), cols // 4
    for s, x in SIDES:
        base, side = 0 if x > 0 else cols // 2, Vector((x, 0, 0))    # ogni anello parte dal fianco e gira verso il davanti
        ring = [at[len(high) - 1, (base - x * k) % cols] for k in range(quarter + 1)] + [crotch]
        ring += [at[len(high) - 1, (base + x * k) % cols] for k in range(quarter, 0, -1)]
        n = len(ring)
        way = [side * math.cos(2 * math.pi * k / n) + FRONT * math.sin(2 * math.pi * k / n) for k in range(n)]
        hip, knee, ankle = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
        tube = Soft(0.04).stack(S.seat, 2.3).cone(hip, knee, leg[0], leg[1]).cone(knee, ankle, leg[1], leg[2], blend=0.03)
        for z in rows or (S.leg_far if lod else S.leg_near):
            hits = tube.exit(leg_axis(s, z), np.array([tuple(d) for d in way]), far=0.25)
            hits[:, 0] = x * np.maximum(hits[:, 0] * x, 0.004)       # le due gambe non si toccano
            ring = band(ring, [put(q, leg_bones(s, q)) for q in hits], 'first')
        if turnup:
            top, low, wide = turnup
            for z, r in ((top, wide), (low, wide)) + (() if lod else ((low, wide - 0.022),)):
                ring = band(ring, [put(leg_axis(s, z) + d * r, {f'shin_{s}': 1.0}) for d in way], 'second')
        if end:
            z, r = end
            ring = band(ring, [put(q, leg_bones(s, q)) for q in (np.array(leg_axis(s, z) + d * r) for d in way)], 'first')

    def inside(m):
        q = leg_axis('l' if m.x > 0 else 'r', m.z)
        return (0, 0, m.z) if m.z > S.crotch + 0.01 else (q.x, q.y, m.z)
    p.shell(np.array(points), faces, zones, bones, core=inside)


def jeans(lod):
    """Pantaloni dritti con il risvolto."""
    p = Piece('pants_jeans', lod)
    trousers(p, lod, turnup=S.turnup)
    return p


def chinos(lod):
    """Pantaloni di cotone, dritti e senza risvolto, che si posano sulla scarpa."""
    p = Piece('pants_chinos', lod)
    trousers(p, lod, (0.091, 0.080, 0.077), [0.410, 0.300, 0.116] if lod else [0.440, 0.390, 0.345, 0.300, 0.255, 0.205, 0.150, 0.112], end=(0.120, 0.058))
    return p


def bare_legs(p, lod, top):
    """Le gambe nude, da sotto la stoffa fin dentro la scarpa."""
    rows = [(top, 0.064), (0.290, 0.060), (0.100, 0.046)] if lod else [(top, 0.066), (0.325, 0.062), (0.280, 0.060), (0.220, 0.060), (0.150, 0.049), (0.095, 0.046)]
    for s, x in SIDES:
        axis = [leg_axis(s, z) for z, _ in rows]
        p.loft([around(q, UP, (1, 0, 0), r, r, 5 if lod else 7) for q, (_, r) in zip(axis, rows)], 'skin', lambda q: leg_bones(s, q),
               core=lambda m: tuple(leg_axis(s, m.z)))


def shorts(lod):
    """Pantaloncini larghi fino al ginocchio."""
    p = Piece('pants_shorts', lod)
    trousers(p, lod, (0.095, 0.098, 0.098), [0.410, 0.322] if lod else [0.440, 0.385, 0.322], end=(0.328, 0.062))
    bare_legs(p, lod, 0.350)
    return p


def skirt(lod):
    """Una gonna a pieghe che si apre fino al ginocchio."""
    p, n = Piece('pants_skirt', lod), 10 if lod else 20
    p.hangs = True
    rows = [(0.640, 0.156, 0.126), (0.500, 0.192, 0.166), (0.322, 0.236, 0.208)] if lod else \
        [(0.640, 0.156, 0.126), (0.560, 0.176, 0.148), (0.480, 0.197, 0.171), (0.400, 0.217, 0.190), (0.322, 0.236, 0.208)]
    top, low = rows[0][0], rows[-1][0]

    def follow(q):
        """In cima segue il bacino. Più scende, più segue la gamba dalla sua parte: davanti quasi del tutto, così a chi si china si posa sulle
        cosce; di lato e dietro meno della metà, e fra le due gambe ancora meno, perché lì la stoffa pende."""
        ahead = -q[1] / math.hypot(q[0], q[1])                          # 1 davanti, 0 di lato, −1 dietro
        share = 0.45 + (0.43 if ahead > 0 else 0.12) * ahead
        share *= 0.62 + 0.38 * float(ease(0.0, 0.07, abs(q[0])))
        return blend('hips', 'thigh_l' if q[0] > 0 else 'thigh_r', share * float(ease(0.600, 0.420, q[2])))
    rings = []
    for z, w, d in rows:
        fold = 0.0 if lod else 0.050 * (top - z) / (top - low)          # le pieghe: una colonna sì e una no
        rings.append(np.array([(w * math.cos(a) * (1 + fold * (-1) ** k), d * math.sin(a) * (1 + fold * (-1) ** k), z) for k, a in enumerate(2 * math.pi * k / n for k in range(n))]))
    rings.append(np.array([(q[0] * 0.90, q[1] * 0.90, low + 0.010) for q in rings[-1]]))
    p.loft(rings, 'first', follow, core=lambda m: (0, 0, m.z), smooth=50 if lod else 32)
    bare_legs(p, lod, 0.385)
    return p
