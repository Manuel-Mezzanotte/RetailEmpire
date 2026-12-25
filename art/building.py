"""I pezzi dell'edificio (docs/tecnica/modelli.md, 2 e 4): per ora il muro pieno e il pilastrino che chiude gli angoli.

L'origine è a terra, al centro del pezzo, sulla linea fra le caselle. Il fronte, verso -Y, è la faccia che dà fuori.
I colori di partenza hanno un nome, non un valore: li mette il gioco, che sa di che stanza è il muro.
"""
import math

from kit import Model, prune_zones
from style import fixtures as S

THICK, HIGH = 0.16, 3.2
PIECES = {'wall': 1.0, 'wall-corner': THICK - 0.002}            # quanto è largo ognuno


def zones(m):
    for side, wall in (('in', 'wall'), ('out', 'outside')):
        m.define_zone(f'{side}_wall', wall, rough=0.9)
        m.define_zone(f'{side}_band', 'band', rough=0.6)
        m.define_zone(f'{side}_trim', 'trim', rough=0.6)
        m.define_zone(f'{side}_skirting', 'frame', rough=0.6)


def ledge(z0, z1, out, r, both, seg):
    """Il profilo di una striscia che sporge dal muro: sporgenza e quota, con lo spigolo di sopra tondo, o tutti e due.

    Sopra il taglio dei muri (0,9 m) `seg` è 1: il gioco schiaccia lì ciò che sta sopra e scurisce solo le facce che guardano
    in su. Uno smusso netto a 45 gradi diventa scuro; uno spigolo tondo lascerebbe strisce del colore del filo sul bordo."""
    def arc(z, up):
        if seg == 0:
            return [(out, z)]
        steps = [math.radians(90 * k / seg) for k in range(seg + 1)]
        pts = [(out - r + r * math.cos(a), z - r + r * math.sin(a)) for a in steps]
        return pts if up else [(o, 2 * z - q) for o, q in pts][::-1]
    return [(-0.02, z0), *(arc(z0, False) if both else [(out, z0)]), *arc(z1, True), (-0.02, z1)]


def face(m, side, sign, half, lo, hi, axis):
    """Una faccia di un muro: battiscopa, fascia, parete, filo. `axis`: lungo quale asse corre."""
    skirt, band, trim = S.skirting, S.band, S.trim
    ends = () if not m.lod else ('lo', 'hi')
    for zone, z0, z1, (_, out, r), high in ((f'{side}_skirting', 0.0, skirt[0], skirt, False), (f'{side}_band', skirt[0] - 0.02, band[0], band, False),
                                            (f'{side}_trim', S.trim_at, S.trim_at + trim[0], trim, True)):
        outline = ledge(z0, z1, out, r, high, 0 if m.lod else 1 if high else S.rounds)
        m.prism([(sign * (half + o), z) for o, z in outline], axis, lo, hi, zone, ch=0, skip=ends, smooth=40 if high else 50)
    n = (0, sign, 0) if axis == 'x' else (sign, 0, 0)
    at = (lambda a, z: (a, sign * half, z)) if axis == 'x' else (lambda a, z: (sign * half, a, z))
    right = (sign < 0) == (axis == 'x')
    a, b = (lo, hi) if right else (hi, lo)
    m.add([at(a, band[0] - 0.03), at(b, band[0] - 0.03), at(b, HIGH), at(a, HIGH)], [n] * 4, [[0, 1, 2, 3]], f'{side}_wall')


def top(m, x, y):
    m.add([(-x, -y, HIGH), (x, -y, HIGH), (x, y, HIGH), (-x, y, HIGH)], [(0, 0, 1)] * 4, [[0, 1, 2, 3]], 'in_wall')


def wall(m, w):
    """Un muro pieno, largo una casella."""
    half = THICK / 2
    face(m, 'out', -1, half, -w / 2, w / 2, 'x')
    face(m, 'in', 1, half, -w / 2, w / 2, 'x')
    top(m, w / 2, half)
    for s in (-1, 1):                                           # le due testate: si vedono solo se un muro finisce nel vuoto
        q = [(s * w / 2, -s * half, 0), (s * w / 2, s * half, 0), (s * w / 2, s * half, HIGH), (s * w / 2, -s * half, HIGH)]
        m.add(q, [(s, 0, 0)] * 4, [[0, 1, 2, 3]], 'in_wall')


def wall_corner(m, w):
    """Il pilastrino. Davanti e dietro ha le zone «out», ai lati le «in»: il gioco dà alle prime la tinta del muro che corre
    lungo x, alle altre quella dell'altro muro. È un millimetro più stretto: dove si toccano si vede il muro."""
    half = w / 2
    for s in (-1, 1):
        face(m, 'out', s, half, -half, half, 'x')
        face(m, 'in', s, half, -half, half, 'y')
    top(m, half, half)


def building():
    """Tutti i pezzi, ognuno da vicino e da lontano, con un solo elenco di zone."""
    made = []
    for name, wide in PIECES.items():
        for lod, tag in enumerate(('near', 'far')):
            m = Model(f'{name}_{tag}', lod)
            zones(m)
            globals()[name.replace('-', '_')](m, wide)
            m.bake_shade()
            made.append(m)
    prune_zones(*made)
    return made
