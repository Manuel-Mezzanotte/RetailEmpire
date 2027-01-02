"""I pezzi dell'edificio (docs/tecnica/modelli.md, 2 e 4): muri, finestre, vetrate, porte con le loro ante, e il pilastrino degli angoli.

L'origine è a terra, al centro del pezzo. Il fronte, verso -Y, è la faccia che dà fuori. Il gioco mette i muri di dentro sulla linea fra le
caselle, e quelli esterni 8 cm più in fuori: la loro faccia interna sta sulla linea, e un arredo la tocca.
I colori di partenza hanno un nome, non un valore: li mette il gioco, che sa di che stanza è il muro.

I muri verso la telecamera si abbassano: il gioco schiaccia a 0,9 m ciò che sta sopra e colora le facce che guardano in su. È lì che si
guarda quasi sempre, quindi il taglio si disegna apposta: il quarto numero di ogni vertice dice che cosa farne.
"""
import math

from kit import Model, prune_zones
from style import fixtures as S

HIGH = 3.2
OUTER, INNER = 0.08, 0.04                                       # mezzo spessore di un muro esterno, e di uno di dentro
INSIDE = {'partition', 'partition-corner', 'interior-door', 'low-wall', 'glass-partition', 'partition-with-window', 'interior-double-door'}
PIECES = {'wall': 1.0, 'partition': 1.0, 'wall-corner': 2 * OUTER - 0.002, 'partition-corner': 2 * INNER - 0.002, 'wall-with-window': 1.0, 'wall-with-large-window': 2.0,      # quanto è largo ognuno
          'window': 1.0, 'door': 2.0, 'interior-door': 1.0, 'door-leaf': 0.915, 'interior-door-leaf': 0.845,
          'low-wall': 1.0, 'glass-partition': 1.0, 'partition-with-window': 1.0, 'interior-double-door': 2.0, 'interior-double-door-leaf': 0.915}
HEAD, LOW_HEAD = 2.40, 2.10                                     # dove finiscono in alto le aperture: verso fuori e dentro
LOW = 0.86                                                      # quanto è alto il muretto: sta tutto sotto il taglio dei muri, e così non cambia mai
FRAME, PROUD = 0.06, 0.02                                       # il telaio: quanto è largo, e quanto sporge dal muro
SLIM, POST = 0.06, 0.04                                         # le vetrate: mezzo spessore, e mezzo montante (l'altra metà sta nella vetrata vicina)
# il quarto numero: un taglio scuro, un taglio azzurro, e ciò che c'è solo quando il muro è alto
WALL_CUT, GLASS_CUT, HIGH_ONLY = 0.0, 1.0, 0.4
# le ante di una porta: a che distanza dal centro sta il cardine, di quanti gradi è girata da chiusa, e quanti ne gira per aprirsi verso l'interno
LEAVES = {'door': {'leaf': 'door-leaf', 'hinges': [{'x': -0.925, 'closed': 0, 'open': 95}, {'x': 0.925, 'closed': 180, 'open': -95}]},
          'interior-door': {'leaf': 'interior-door-leaf', 'hinges': [{'x': -0.4275, 'closed': 0, 'open': 95}]},
          'interior-double-door': {'leaf': 'interior-double-door-leaf', 'hinges': [{'x': -0.925, 'closed': 0, 'open': 95}, {'x': 0.925, 'closed': 180, 'open': -95}]}}


def zones(m):
    for side, wall in (('in', 'wall'), ('out', 'outside')):
        m.define_zone(f'{side}_wall', wall, rough=0.9)
        m.define_zone(f'{side}_band', 'band', rough=0.6)
        m.define_zone(f'{side}_trim', 'trim', rough=0.6)
        m.define_zone(f'{side}_skirting', 'frame', rough=0.6)
    m.define_zone('frame', 'frame', rough=0.45)
    m.define_zone('handle', 'trim', rough=0.4)
    m.define_zone('plate', '#9aa5a8', rough=0.4)                # la lamiera in basso sulle porte interne, dove le urtano i carrelli
    m.define_zone('glass', '#cfe6ee', rough=0.1)


# ---------------------------------------------------------------- i muri
def flat(m, points, normal, zone):
    """Una faccia piana, girata dalla parte giusta."""
    a, b, c = points[:3]
    u, v = [q - p for p, q in zip(a, b)], [q - p for p, q in zip(b, c)]
    turn = sum(n * (u[(k + 1) % 3] * v[(k + 2) % 3] - u[(k + 2) % 3] * v[(k + 1) % 3]) for k, n in enumerate(normal))
    m.add(points if turn > 0 else points[::-1], [normal] * len(points), [list(range(len(points)))], zone)


def ledge(z0, z1, out, low=False, high=True):
    """Il profilo di una striscia che sporge, in (sporgenza, quota): lo smusso va dal filo della striscia fino al muro."""
    return ([(0, z0), (out, z0 + out)] if low else [(out, z0)]) + ([(out, z1 - out), (0, z1)] if high else [(out, z1)])


def strip(m, zone, sign, axis, lo, hi, profile, corner=False, foot=None):
    """Una striscia lungo un muro. `corner`: le estremità girano l'angolo, invece di essere chiuse. `foot`: da che quota tocca il muro."""
    along = axis == 'x'
    at = lambda a, o, z: (a, sign * (m.half + o), z) if along else (sign * (m.half + o), a, z)
    turned = lambda o, z: (0, sign * o, z) if along else (sign * o, 0, z)
    slopes = []
    for (o0, z0), (o1, z1) in zip(profile, profile[1:]):
        long = math.hypot(o1 - o0, z1 - z0)
        slopes.append(((z1 - z0) / long, (o0 - o1) / long))
    verts, norms, faces = [], [], []
    for i, (o, z) in enumerate(profile):
        near = slopes[max(0, i - 1):i + 1]                      # lo spigolo sembra tondo: la normale è a metà fra le due facce
        n = turned(sum(q[0] for q in near), sum(q[1] for q in near))
        for a in (lo - o, hi + o) if corner else (lo, hi):
            verts.append(at(a, o, z))
            norms.append(n)
    for i in range(len(slopes)):
        q = [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2]
        faces.append(q if (sign < 0) == along else q[::-1])
    m.add(verts, norms, faces, zone)
    if not corner:
        ring = [(0, z) for z in (profile[0][1] if foot is None else foot, profile[-1][1])]
        ring = [ring[0]] * (profile[0][0] > 0) + profile + [ring[1]] * (profile[-1][0] > 0)
        for a, way in ((lo, -1), (hi, 1)):
            flat(m, [at(a, o, z) for o, z in ring], (way, 0, 0) if along else (0, way, 0), zone)


def rows(z0, z1):
    """Le strisce di colore di una faccia vista da lontano, fra due quote."""
    marks = [(0, 'skirting'), (S.skirting[0], 'band'), (S.band[0], 'wall'), (S.trim_at, 'trim'), (S.trim_at + S.trim[0], 'wall'), (HIGH, '')]
    return [(max(z0, a), min(z1, b), what) for (a, what), (b, _) in zip(marks, marks[1:]) if min(z1, b) - max(z0, a) > 0.001]


def face(m, side, sign, lo, hi, axis='x', hole=None, corner=False):
    """Una faccia di un muro: battiscopa, fascia, parete, filo. `hole`: mezza larghezza dell'apertura, da che quota a che quota.

    Da lontano le strisce non sporgono: sono solo colori."""
    (skirt, skirt_out, _), (band, band_out, _), (trim, trim_out, _) = S.skirting, S.band, S.trim
    along, n = axis == 'x', (0, sign, 0) if axis == 'x' else (sign, 0, 0)

    def wall(a, b, z0, z1, zone=f'{side}_wall'):
        if b - a > 0.001 and z1 - z0 > 0.001:
            flat(m, [(p, sign * m.half, z) if along else (sign * m.half, p, z) for p, z in ((a, z0), (b, z0), (b, z1), (a, z1))], n, zone)

    if not hole:
        pieces = [(lo, hi, 0, HIGH)]
    else:                                                       # il muro sotto, di fianco e sopra: se l'apertura comincia sopra la fascia, la fascia è una sola
        half, bottom, top_ = hole
        side_ = bottom if bottom > band else 0
        pieces = [(lo, hi, 0, side_), (-half, half, side_, bottom), (lo, -half, side_, top_), (half, hi, side_, top_), (lo, hi, top_, HIGH)]
    for a, b, z0, z1 in pieces:
        if b - a < 0.001 or z1 - z0 < 0.001:
            continue
        if m.lod:
            for p, q, what in rows(z0, z1):
                wall(a, b, p, q, f'{side}_{what}')
        elif z0 > 0:
            wall(a, b, z0, z1)
        else:
            strip(m, f'{side}_skirting', sign, axis, a, b, ledge(0, skirt, skirt_out), corner)
            strip(m, f'{side}_band', sign, axis, a, b, ledge(skirt - band_out, min(band, z1), band_out, high=z1 >= band), corner, skirt)     # nasce dallo smusso del battiscopa
            wall(a, b, band - 0.03, z1)
    if not m.lod:
        m.mark = HIGH_ONLY
        strip(m, f'{side}_trim', sign, axis, lo, hi, ledge(S.trim_at, S.trim_at + trim, trim_out, low=True), corner)
        m.mark = WALL_CUT


def top(m, x0, x1, y=None, zone='in_wall'):
    y = y or m.half
    flat(m, [(x0, -y, HIGH), (x1, -y, HIGH), (x1, y, HIGH), (x0, y, HIGH)], (0, 0, 1), zone)


def ends(m, w, z0=0.0):
    """Le due testate: si vedono se un muro finisce nel vuoto, o accanto a una vetrata, che è più sottile."""
    for s in (-1, 1):
        flat(m, [(s * w / 2, y, z) for y, z in ((-m.half, z0), (m.half, z0), (m.half, HIGH), (-m.half, HIGH))], (s, 0, 0), 'in_wall')


def cut(m, x0, x1, y0, y1, z, mark):
    """Una faccia nascosta dentro un pezzo pieno: si vede solo quando il muro si abbassa, ed è il bordo del taglio."""
    m.mark, start = mark, len(m.v)
    flat(m, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, 1), 'frame')
    m.mark = WALL_CUT
    m.cuts += range(start, len(m.v))


# ---------------------------------------------------------------- telai e vetri
def bar(m, axis, lo, hi, u, v, zone='frame', ends=False, square=()):
    """Un profilo del telaio, con gli spigoli morbidi. u, v: da dove a dove va negli altri due assi, in ordine alfabetico.
    `square`: gli spigoli vivi, dove tocca un altro pezzo (0 = u e v bassi, poi in senso antiorario)."""
    c = 0 if m.lod else S.soft + 0.003
    (u0, u1), (v0, v1) = u, v
    corners = [((u0, v0), (0, c), (c, 0)), ((u1, v0), (-c, 0), (0, c)), ((u1, v1), (0, -c), (-c, 0)), ((u0, v1), (c, 0), (0, -c))]
    outline = []
    for k, (p, a, b) in enumerate(corners):
        outline += [p] if not c or k in square else [(p[0] + q[0], p[1] + q[1]) for q in (a, b)]
    m.prism(outline, axis, lo, hi, zone, ch=0, skip=() if ends else ('lo', 'hi'))


def pane(m, x0, x1, z0, z1):
    m.pane(((x0 + x1) / 2, 0, (z0 + z1) / 2), x1 - x0, z1 - z0, 'glass')


def line(m, x0, x1, y=0.006):
    """Un filo del colore della fascia, incollato sul vetro alla stessa quota: la facciata resta una sola, e il vetro si vede."""
    z1 = S.band[0]
    for side, sign in (('out', -1), ('in', 1)):
        flat(m, [(x, sign * y, z) for x, z in ((x0, z1 - 0.055), (x1, z1 - 0.055), (x1, z1), (x0, z1))], (0, sign, 0), f'{side}_band')


def framed(m, half, bottom, top_):
    """Il telaio di una finestra: due montanti, l'architrave, il davanzale che sporge."""
    o, deep, low = half + FRAME, (-m.deep, m.deep), bottom < 0.9
    for s in (-1, 1):
        x = sorted((s * half, s * o))
        bar(m, 'z', bottom, top_, x, deep)
        if low:
            cut(m, *x, *deep, top_ - 0.05, WALL_CUT)
    m.mark = HIGH_ONLY
    bar(m, 'x', -o, o, deep, (top_, top_ + FRAME), ends=True)
    m.mark = WALL_CUT if low else HIGH_ONLY
    bar(m, 'x', -o - 0.025, o + 0.025, (-m.deep - 0.028, m.deep + 0.012), (bottom - 0.05, bottom), ends=True)
    m.mark = WALL_CUT
    if low:
        cut(m, -half, half, -0.015, 0.015, top_ + FRAME / 2, GLASS_CUT)
    else:                                                       # il taglio passa nel parapetto: i due fili del muro, e il vetro in mezzo
        slot = 0.045 if m.half == OUTER else 0.0225
        for y0, y1, mark in ((-m.half, -slot, WALL_CUT), (-slot, slot, GLASS_CUT), (slot, m.half, WALL_CUT)):
            cut(m, -o + 0.02, o - 0.02, y0, y1, bottom - 0.02, mark)


# ---------------------------------------------------------------- i pezzi
def wall(m, w):
    """Un muro pieno, largo una casella. Il divisorio è uguale: quali strisce si vedono lo decide il gioco, con i colori."""
    face(m, 'out', -1, -w / 2, w / 2)
    face(m, 'in', 1, -w / 2, w / 2)
    top(m, -w / 2, w / 2)
    ends(m, w)


def wall_corner(m, w):
    """Il pilastrino. Davanti e dietro ha le zone «out», ai lati le «in»: il gioco dà alle prime la tinta del muro che corre
    lungo x, alle altre quella dell'altro muro. È un millimetro più stretto: dove si toccano si vede il muro."""
    half = w / 2
    for s in (-1, 1):
        face(m, 'out', s, -half, half, corner=True)
        face(m, 'in', s, -half, half, 'y', corner=True)
    top(m, -half, half, half)


def opened(m, w, hole):
    """Un muro con un'apertura: facce, testate, e la parte sopra, che c'è solo quando il muro è alto."""
    face(m, 'out', -1, -w / 2, w / 2, hole=hole)
    face(m, 'in', 1, -w / 2, w / 2, hole=hole)
    half = hole[0]
    if w / 2 - half > 0.001:
        for a, b in ((-w / 2, -half), (half, w / 2)):
            top(m, a, b)
        ends(m, w)
    else:
        ends(m, w, hole[2] + 0.02)                                  # più sotto c'è la testata dell'architrave
    m.mark = HIGH_ONLY
    top(m, -half, half)
    m.mark = WALL_CUT


def reveal(m, half, z0, z1):
    """Lo spessore del muro intorno a un'apertura: da lontano fa da telaio."""
    for s in (-1, 1):
        flat(m, [(s * half, y, z) for y, z in ((-m.half, z0), (m.half, z0), (m.half, z1), (-m.half, z1))], (-s, 0, 0), 'frame')
    for z, way, mark in ((z1, -1, HIGH_ONLY), (z0, 1, HIGH_ONLY if z0 > 0.9 else WALL_CUT)):
        if z > 0:
            m.mark = mark
            flat(m, [(x, y, z) for x, y in ((-half, -m.half), (half, -m.half), (half, m.half), (-half, m.half))], (0, 0, way), 'frame')
    m.mark = WALL_CUT


def with_window(m, w, half, bottom, head=HEAD):
    hole = (half + FRAME - 0.02, bottom - 0.03, head + FRAME - 0.02)
    opened(m, w, hole)
    if not m.lod:
        framed(m, half, bottom, head)
        pane(m, -half - 0.005, half + 0.005, bottom - 0.005, head + 0.005)
        return
    reveal(m, *hole)
    pane(m, -hole[0], hole[0], hole[1], hole[2])
    if bottom > 0.9:
        cut(m, -hole[0], hole[0], -m.half, m.half, bottom - 0.05, GLASS_CUT)


def wall_with_window(m, w):
    """Anche il divisorio con finestra: dentro, in alto finisce in riga con le porte interne."""
    with_window(m, w, w / 2 - 0.15, 1.0, LOW_HEAD if m.half == INNER else HEAD)


def low_wall(m, w):
    """Il muretto: battiscopa e fascia come gli altri muri, e sopra un piano chiaro che sporge un poco."""
    x, (skirt, skirt_out, _), (band, band_out, _) = w / 2, S.skirting, S.band
    for side, sign in (('out', -1), ('in', 1)):
        part = lambda z0, z1, zone: flat(m, [(a, sign * m.half, z) for a, z in ((-x, z0), (x, z0), (x, z1), (-x, z1))], (0, sign, 0), zone)
        if m.lod:
            for z0, z1, what in rows(0, LOW - 0.04):
                part(z0, z1, f'{side}_{what}')
            continue
        strip(m, f'{side}_skirting', sign, 'x', -x, x, ledge(0, skirt, skirt_out))
        strip(m, f'{side}_band', sign, 'x', -x, x, ledge(skirt - band_out, band, band_out), False, skirt)
        part(band - 0.03, LOW - 0.035, f'{side}_wall')
    for s in (-1, 1):
        flat(m, [(s * x, y, z) for y, z in ((-m.half, 0), (m.half, 0), (m.half, LOW - 0.04), (-m.half, LOW - 0.04))], (s, 0, 0), 'in_wall')
    bar(m, 'x', -x, x, (-m.deep, m.deep), (LOW - 0.04, LOW), ends=True)


def wall_with_large_window(m, w):
    """Due vetri, con un montante in mezzo."""
    half = w / 2 - 0.16
    with_window(m, w, half, 0.5)
    line(m, -half, half)
    bar(m, 'z', 0.5, HEAD, (-0.022, 0.022), (-0.045, 0.045))
    if not m.lod:
        cut(m, -0.022, 0.022, -0.045, 0.045, HEAD + 0.02, WALL_CUT)


def glass_wall(m, w):
    """La parete di vetro interna: una vetrata con la traversa all'altezza delle porte di dentro."""
    window(m, w, LOW_HEAD)


def window(m, w, head=HEAD):
    """Una vetrata da terra al soffitto. I due montanti sono larghi la metà: l'altra metà sta nel pezzo vicino, e in fila sembra una sola."""
    half = w / 2 - POST
    for s, square in ((-1, (0, 3)), (1, (1, 2))):               # verso il pezzo vicino lo spigolo è vivo
        x = sorted((s * half, s * w / 2))
        bar(m, 'z', 0, HIGH, x, (-SLIM, SLIM), square=square)
        top(m, *x, SLIM, 'frame')
    bar(m, 'x', -half, half, (-SLIM, SLIM), (0, 0.08), square=(0, 1))
    m.mark = HIGH_ONLY
    if not m.lod:                                               # la traversa, all'altezza delle porte e delle finestre
        bar(m, 'x', -half, half, (-0.045, 0.045), (head, head + FRAME))
    bar(m, 'x', -half, half, (-SLIM, SLIM), (HIGH - 0.08, HIGH), square=(2, 3))
    m.mark = WALL_CUT
    pane(m, -half - 0.005, half + 0.005, 0.075, HIGH - 0.075)
    line(m, -half, half)
    cut(m, -half, half, -0.015, 0.015, HIGH - 0.04, GLASS_CUT)


def doorway(m, w, head):
    """Il telaio di una porta, con il muro sopra. L'apertura è libera: le ante sono pezzi a parte, e le muove il gioco."""
    half = w / 2 - 0.07
    opened(m, w, (w / 2, 0, head + 0.05))
    for s, square in ((-1, (0, 3)), (1, (1, 2))):
        x = sorted((s * half, s * w / 2))
        bar(m, 'z', 0, head, x, (-m.deep, m.deep), square=square)
        cut(m, *x, -m.deep, m.deep, head - 0.05, WALL_CUT)
    m.mark = HIGH_ONLY
    bar(m, 'x', -w / 2, w / 2, (-m.deep, m.deep), (head, head + 0.07), ends=True)
    m.mark = WALL_CUT


def door(m, w):
    doorway(m, w, HEAD)


def interior_door(m, w):
    doorway(m, w, LOW_HEAD)


def interior_double_door(m, w):
    doorway(m, w, LOW_HEAD)


def door_leaf(m, w):
    """Un'anta dell'ingresso: tutta di vetro, con il telaio e un maniglione. Gira intorno all'origine, e da chiusa va verso +X."""
    side, thick, low, high = 0.07, 0.022, 0.015, HEAD - 0.012
    for x in ((0, side), (w - side, w)):
        bar(m, 'z', low, high, x, (-thick, thick), ends=not m.lod)
        cut(m, *x, -thick, thick, high - 0.03, WALL_CUT)
    pane(m, side - 0.005, w - side + 0.005, low + (0 if m.lod else 0.125), high - 0.075)
    line(m, side, w - side)
    if m.lod:                                                   # filo e maniglione restano: a 28 metri si vedono, e il cambio di forma si noterebbe
        for s in (-1, 1):
            flat(m, [(w - side / 2 + a, s * 0.045, z) for a, z in ((-0.021, 0.625), (0.021, 0.625), (0.021, 1.375), (-0.021, 1.375))], (0, s, 0), 'handle')
        return
    bar(m, 'x', side, w - side, (-thick, thick), (low, low + 0.13))
    m.mark = HIGH_ONLY
    bar(m, 'x', side, w - side, (-thick, thick), (high - 0.08, high))
    m.mark = WALL_CUT
    cut(m, side, w - side, -0.012, 0.012, high - 0.04, GLASS_CUT)
    for s in (-1, 1):
        x = w - side / 2
        m.tube([(x, 0, 0.62), (x, s * 0.044, 0.65), (x, s * 0.044, 1.35), (x, 0, 1.38)], 0.017, 'handle', seg=6, caps=False)


def interior_door_leaf(m, w):
    """Un'anta della porta fra sala e retro: bianca, con l'oblò e la lamiera in basso. Si apre dalle due parti, e gira come quella dell'ingresso."""
    thick, low, high = 0.022, 0.015, LOW_HEAD - 0.012
    part = lambda z0, z1, **more: m.prism([(0, z0), (w, z0), (w, z1), (0, z1)], 'y', -thick, thick, 'frame', smooth=30, **more)
    eye, r, seg = (w / 2, 1.52), 0.135, 8 if m.lod else 14
    if m.lod:                                                   # da lontano l'oblò è un disco grigio
        part(low, high, ch=0)
        for s in (-1, 1):
            turns = [2 * math.pi * (k + 0.5) / seg for k in range(seg)]
            flat(m, [(eye[0] + r * math.cos(t), s * (thick + 0.002), eye[1] + r * math.sin(t)) for t in turns], (0, s, 0), 'plate')
    else:                                                       # in due pezzi: quello con l'oblò sta tutto sopra il taglio dei muri
        ring = [(eye[0] + r * math.cos(2 * math.pi * (k + 0.5) / seg), eye[1] + r * math.sin(2 * math.pi * (k + 0.5) / seg)) for k in range(seg)]
        part(low, 1.1, ch=0.006)
        part(1.1, high, ch=0.006, holes=[ring])
        pane(m, eye[0] - r, eye[0] + r, eye[1] - r, eye[1] + r)
    for s in (-1, 1):
        flat(m, [(x, s * (thick + 0.002), z) for x, z in ((0.03, 0.04), (w - 0.03, 0.04), (w - 0.03, 0.34), (0.03, 0.34))], (0, s, 0), 'plate')
    cut(m, 0, w, -thick, thick, high - 0.03, WALL_CUT)


def interior_double_door_leaf(m, w):
    """La stessa anta, larga metà dell'ingresso interno."""
    interior_door_leaf(m, w)


def even(m, wall_):
    """Le pareti di ogni pezzo hanno l'ombra del muro pieno alla stessa quota: due pezzi vicini non mostrano la giuntura."""
    tone = {}
    for name, v, light in zip(wall_.zone, wall_.v, wall_.shade):
        tone.setdefault(wall_.zones[name], {}).setdefault(round(v[2], 4), []).append(light)
    for i, z in enumerate(m.zone):
        known = tone.get(m.zones[z], {}) if m.zones[z][:3] in ('in_', 'out') else {}
        if not known or i in m.cuts or m.n[i][2] > 0.9:
            continue
        marks = sorted(known)
        q = min(max(m.v[i][2], marks[0]), marks[-1])
        k = next((k for k in range(1, len(marks)) if q <= marks[k]), 0)
        light = [sum(known[p]) / len(known[p]) for p in marks]
        m.shade[i] = light[0] if not k else light[k - 1] + (light[k] - light[k - 1]) * (q - marks[k - 1]) / (marks[k] - marks[k - 1])


def building():
    """Tutti i pezzi, ognuno da vicino e da lontano, con un solo elenco di zone."""
    made, plain = [], {}
    for name, wide in PIECES.items():
        for lod, tag in enumerate(('near', 'far')):
            m = Model(f'{name}_{tag}', lod)
            m.half = INNER if name in INSIDE else OUTER
            m.deep, m.cuts = m.half + PROUD, []
            zones(m)
            globals()[name.replace('partition', 'wall').replace('-', '_')](m, wide)
            m.bake_shade()
            for i in m.cuts:                                    # stanno dentro un pezzo pieno: l'ombra le farebbe nere
                m.shade[i] = 1.0
            even(m, plain.setdefault(lod, m))
            made.append(m)
    prune_zones(*made)
    return made
