"""Ciò che va su ruote: il camion del fornitore e le automobili dei clienti. Nella fase 2 si aggiungono moto e biciclette.

Il fronte guarda -Y, l'origine è a terra e al centro. Le ruote e le porte sono parti mobili del pezzo, come le ante di un frigo."""
import math

import kit
from mathutils import Vector

CAB, WHITE, DARK, STEEL = '#6f9cb8', '#f1f1eb', '#39464b', '#aab4b6'
WHEEL = 0.40                                                    # il raggio delle ruote
AXLES = (-2.28, 1.74)                                           # dove stanno i due assi, dal davanti al dietro
BOX = {'half': 1.03, 'low': 0.80, 'high': 2.78, 'front': -1.40, 'rear': 3.02}       # il cassone, misurato da fuori
FLOOR = 0.86                                                    # il piano di carico
HINGE = (1.058, 3.045)                                          # il cardine delle porte: appena fuori dal cassone, così si aprono fino in fondo


# Le automobili: dove stanno gli assi, il raggio delle ruote, e fin dove arriva di lato una ruota
CAR_AXLES, CAR_WHEEL, CAR_OUT = (-1.08, 1.07), 0.315, 0.835


def vehicles():
    made = [build(kit.Model(f'{name}_{detail}', lod)) for name, build in (('truck', truck), ('car_small', small_car)) for lod, detail in enumerate(('near', 'far'))]
    kit.prune_zones(*made)
    return made, {}


# ---------------------------------------------------------------- forme tonde
def bent(corners, step):
    """Un contorno chiuso con gli angoli tondi. corners: (y, z, raggio) in senso antiorario; step: un punto ogni quanti gradi di curva."""
    out = []
    for i, (y, z, r) in enumerate(corners):
        p = Vector((y, z))
        a, b = ((Vector(corners[k % len(corners)][:2]) - p).normalized() for k in (i - 1, i + 1))
        half = a.angle(b) / 2
        if r <= 0:
            out.append((y, z))
            continue
        centre = p + (a + b).normalized() * (r / math.sin(half))
        first, last = (math.atan2(q.y, q.x) for q in (p + a * (r / math.tan(half)) - centre, p + b * (r / math.tan(half)) - centre))
        sweep = (last - first + math.pi) % math.tau - math.pi
        count = max(1, round(abs(math.degrees(sweep)) / step))
        out += [(centre.x + r * math.cos(first + sweep * k / count), centre.y + r * math.sin(first + sweep * k / count)) for k in range(count + 1)]
    return out


def pillow(m, outline, half, r, zone, steps=3, under=(), crisp=()):
    """Una sagoma (y, z) larga da -half a half, con i fianchi che curvano dentro come un cuscino: il raggio è `r`.

    under: i numeri dei lati che stanno sotto, in ombra: prendono il colore scuro. crisp: i punti dove il fianco arriva dritto fino al bordo,
    senza curvare, come l'arco sopra la ruota di un'automobile."""
    if m.lod:
        m.prism(outline, 'x', -half, half, zone, ch=0)
        return
    n = len(outline)
    way = [Vector((outline[(i + 1) % n][1] - outline[i][1], outline[i][0] - outline[(i + 1) % n][0])).normalized() for i in range(n)]
    bend = []                                                   # verso dove guarda ogni punto; quando l'angolo è vivo, uno per lato
    for i in range(n):
        middle = (way[i - 1] + way[i]).normalized()
        bend.append((middle, 0 if i in crisp else 1 / max(0.3, middle.dot(way[i])), way[i - 1].dot(way[i]) > math.cos(math.radians(50))))
    rings = [(half - r + r * math.sin(a), r - r * math.cos(a), math.sin(a), math.cos(a)) for a in (math.pi / 2 * k / steps for k in range(steps + 1))]
    rings = [(-x, inset, -s, c) for x, inset, s, c in rings[::-1]] + rings
    parts = {}

    def put(which, i, ring, normal):
        verts, norms, _, at = parts.setdefault(which, ([], [], [], {}))
        x, inset, s, c = rings[ring]
        key = (i, ring, round(normal.x, 4), round(normal.y, 4))
        if key not in at:
            at[key] = len(verts)
            (y, z), (middle, grow, _) = outline[i], bend[i]
            verts.append((x, y - middle.x * inset * grow, z - middle.y * inset * grow))
            norms.append((s, normal.x * c, normal.y * c) if grow else (0, normal.x, normal.y))
        return at[key]

    for i in range(n):
        which, j = 'dark' if i in under else zone, (i + 1) % n
        a, b = (bend[k][0] if bend[k][2] else way[i] for k in (i, j))
        last = len(rings) - 1                                   # fra due punti senza curva il lato è dritto: basta una fascia sola, da un fianco all'altro
        for low, high in [(0, last)] if i in crisp and j in crisp else [(k, k + 1) for k in range(last)]:
            parts.setdefault(which, ([], [], [], {}))[2].append([put(which, i, low, a), put(which, j, low, b), put(which, j, high, b), put(which, i, high, a)])
    for which, (verts, norms, faces, _) in parts.items():
        m.add(verts, norms, faces, which)
    for s in (-1, 1):
        flat = [(y - v.x * r * grow, z - v.y * r * grow) for (y, z), (v, grow, _) in zip(outline, bend)]
        m.add([(s * half, y, z) for y, z in flat], [(s, 0, 0)] * n, [t if (turn > 0) == (s > 0) else t[::-1] for t, turn in kit._filled([flat])], zone)


def soft(m, w, h, r):
    """Un rettangolo con gli angoli tondi; da lontano con gli angoli vivi."""
    return kit.rounded(w, h, 0 if m.lod else r, 3)


def toward(verts, face, normal):
    """La stessa faccia, con i punti nell'ordine che la fa guardare verso `normal`."""
    a, b, c = (Vector(verts[i]) for i in face[:3])
    return face if (b - a).cross(c - b).dot(Vector(normal)) > 0 else face[::-1]


def zones(m):
    """Le zone di tutto il file: sono le stesse per ogni veicolo."""
    m.define_zone('cab', CAB, rough=0.42)
    m.define_zone('box', WHITE, rough=0.55)
    m.define_zone('dark', DARK, rough=0.6)                      # telaio, paraurti, specchi, mascherina
    m.define_zone('steel', STEEL, rough=0.45)                   # la cornice del cassone, le barre delle porte, i cerchi
    m.define_zone('window', '#2f4652', rough=0.18)
    m.define_zone('inside', '#dde2e0', rough=0.7, glow=0.10)
    m.define_zone('tyre', '#2a3033', rough=0.85)
    m.define_zone('lamp', '#fff3d2', rough=0.3, glow=0.25)
    m.define_zone('stop', '#c7453b', rough=0.4, glow=0.10)
    m.define_zone('paint', '#e5483b', rough=0.22)               # la vernice di un'automobile: il colore lo sceglie il gioco (AS-69)
    m.define_zone('pane', '#8fc3d6', rough=0.10)                # i vetri di un'automobile, chiari, e il riflesso del cielo
    m.define_zone('gleam', '#dff2f8', rough=0.10, glow=0.10)
    m.define_zone('band', '#2f62c4', rough=0.5)                 # le due fasce blu della targa


# ---------------------------------------------------------------- il camion
def truck(m):
    """Un camioncino con il cassone: la cabina tonda, le ruote grandi e due porte dietro che si aprono fino ai fianchi."""
    zones(m)
    cab(m)
    cargo(m)
    below(m)
    for k, y in enumerate(AXLES, 1):
        m.begin_part(f'pivot_{k}', (0, y, WHEEL), 'roll', radius=WHEEL)
        for s in (-1, 1):
            wheel(m, s, y, 0.27 if k == 1 else 0.40)
        m.end_part()
    m.bake_shade()                                              # le ombre del cassone si fanno a porte aperte: è allora che ci si guarda dentro
    shade = m.shade
    for k, s in ((3, -1), (4, 1)):
        m.begin_part(f'pivot_{k}', (s * HINGE[0], HINGE[1], FLOOR), 'turn', -s * 265)
        door(m, s)
        m.end_part()
    m.bake_shade()
    m.shade[:len(shade)] = shade
    even_wheels(m)
    if not m.lod:
        m.hook('truck_load_1', (0, (BOX['front'] + BOX['rear']) / 2 + 0.03, FLOOR), size=[1.88, BOX['rear'] - BOX['front'] - 0.14, 1.80], back=True)
    return m


def cab(m):
    y0, y1, foot, nose, top = -3.12, -1.50, 0.46, 1.24, 2.26
    slope = (0.40, 1.02)                                        # il parabrezza: di quanto va indietro, e di quanto sale
    r, half, step = 0.15, 1.00, 60 if m.lod else 22
    body = bent([(y1, foot, 0.17), (y1, top + 0.03, 0.19), (y0 + slope[0], top, 0.30), (y0, nose, 0.26), (y0, foot, 0.17)], step)
    arch, count = WHEEL + 0.07, 3 if m.lod else 9               # l'arco sopra la ruota
    a0 = math.asin((foot - WHEEL) / arch)
    turn = [a0 + (math.pi - 2 * a0) * k / count for k in range(count, -1, -1)]
    first = len(body)
    body += [(AXLES[0] + arch * math.cos(a), WHEEL + arch * math.sin(a)) for a in turn]
    pillow(m, body, half, r, 'cab', under=range(first, first + count))

    # Il parabrezza e i due vetri di lato: lastre scure appena in fuori, con gli angoli tondi.
    long = math.hypot(*slope)
    at = [y0 + slope[0] * 0.47, nose + slope[1] * 0.47]
    since = len(m.v)
    m.prism([(x, at[1] + z) for x, z in soft(m, 1.62, 0.76, 0.09)], 'y', at[0] - 0.014, at[0] + 0.02, 'window', ch=0.008, skip=('hi',))
    m.tilt(since, (0, at[0], at[1]), lean=-math.degrees(math.atan2(slope[0], slope[1])))
    side = [(-2.93, 1.38), (-1.86, 1.38), (-1.86, 2.05), (-2.93 + 0.67 * slope[0] / slope[1], 2.05)]
    side = side if m.lod else bent([(*p, 0.08) for p in side], 45)
    for s in (-1, 1):
        lo, hi = sorted((s * (half - 0.02), s * (half + 0.012)))
        m.prism(side, 'x', lo, hi, 'window', ch=0.007, skip=(('hi', 'lo')[s > 0],))
        m.box((s * (half + 0.012), -1.98, 1.22), (0.034, 0.17, 0.038), 'dark', ch=0.008, skip=(('+x', '-x')[s > 0],), detail=True)

    # Davanti: la mascherina, i fari, il paraurti con la targa.
    m.prism([(x, z + 0.93) for x, z in soft(m, 0.94, 0.20, 0.07)], 'y', y0 - 0.016, y0 + 0.02, 'dark', ch=0.007, skip=('hi',))
    for z in (0.895, 0.965):
        m.box((0, y0 - 0.018, z), (0.78, 0.014, 0.026), 'steel', ch=0, skip=('+y',), detail=True)
    for s in (-1, 1):
        m.prism([(s * 0.68 + x, z + 0.93) for x, z in soft(m, 0.29, 0.21, 0.085)], 'y', y0 - 0.028, y0 + 0.02, 'lamp', ch=0.012, skip=('hi',))
    bumper = bent([(y0 + 0.24, 0.34, 0), (y0 + 0.24, 0.68, 0), (y0 - 0.075, 0.68, 0.075), (y0 - 0.075, 0.34, 0.075)], 90 if m.lod else 45)
    pillow(m, bumper, 1.02, 0.07, 'dark')
    m.box((0, y0 - 0.080, 0.51), (0.46, 0.016, 0.115), 'box', ch=0.005, skip=('+y',), detail=True)

    # Il muso del cassone sale piano dal tetto: così l'aria non ci sbatte, e dall'alto cabina e cassone sono una cosa sola.
    wind = bent([(y1 + 0.02, top - 0.40, 0), (y1 + 0.02, 2.71, 0.14), (y1 - 0.24, 2.71, 0.30), (y0 + slope[0] + 0.25, top - 0.01, 0), (y0 + slope[0] + 0.25, top - 0.40, 0)], step)
    pillow(m, wind, 0.86, 0.13, 'cab', steps=2)
    for s in (-1, 1):                                           # gli specchi, con il loro braccio
        m.tube([(s * (half - 0.04), -2.80, 1.94), (s * (half + 0.10), -2.86, 1.94), (s * (half + 0.10), -2.86, 1.80)], 0.016, 'dark', seg=6, detail=True)
        m.box((s * (half + 0.10), -2.86, 1.66), (0.15, 0.075, 0.36), 'dark', ch=0.026)


def cargo(m):
    """Il cassone: una scatola vuota aperta dietro, bianca di fuori e chiara dentro."""
    half, low, high, front, rear = (BOX[k] for k in ('half', 'low', 'high', 'front', 'rear'))
    wall, tall = 0.05, high - low
    corner = (0, 0, 0.085, 0.085)
    shell = [(x, z + (low + high) / 2) for x, z in kit.rounded(2 * half, tall, corner, 1 if m.lod else 3)]
    m.prism(shell, 'y', front, rear, 'box', ch=0.03, skip=('hi',))
    m.prism([(x, z + (low + high) / 2) for x, z in kit.rounded(2 * half + 0.012, tall + 0.012, corner, 1 if m.lod else 3)], 'y', rear - 0.075, rear - 0.004, 'steel', ch=0.008, skip=('lo',) if m.lod else (),
            holes=[[(-half + wall - 0.002, FLOOR - 0.002), (half - wall + 0.002, FLOOR - 0.002), (half - wall + 0.002, high - wall + 0.002), (-half + wall - 0.002, high - wall + 0.002)]])
    # dentro: il pianale, i due fianchi, il soffitto e il fondo, girati verso chi guarda. Arrivano 2 mm sopra la cornice, così lo smusso non fa un solco
    x, y0, y1, z0, z1 = half - wall, front + wall, rear - 0.060, FLOOR, high - wall
    deep = [y0 + (y1 - y0) * k / 3 for k in range(4)] if not m.lod else [y0, y1]

    def sheet(a, b, normal, zone):
        """Una faccia lunga dal fondo alle porte, da `a` a `b` in (x, z)."""
        verts = [(q[0], y, q[1]) for y in deep for q in (a, b)]
        m.add(verts, [normal] * len(verts), [toward(verts, [2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2], normal) for k in range(len(deep) - 1)], zone)

    sheet((x, z0), (-x, z0), (0, 0, 1), 'steel')
    sheet((-x, z0), (-x, z1), (1, 0, 0), 'inside')
    sheet((x, z1), (x, z0), (-1, 0, 0), 'inside')
    sheet((-x, z1), (x, z1), (0, 0, -1), 'inside')
    end = [(-x, y0, z0), (x, y0, z0), (x, y0, z1), (-x, y0, z1)]
    m.add(end, [(0, 1, 0)] * 4, [toward(end, [0, 1, 2, 3], (0, 1, 0))], 'inside')

    # Di fuori: una fascia del colore della cabina e il segno del fornitore, una scatola, sui fianchi e sul tetto.
    middle = (front + rear) / 2
    for s in (-1, 1):
        lo, hi = sorted((s * (half - 0.004), s * (half + 0.006)))
        if m.lod:
            flat = [(s * (half + 0.007), middle - 0.035 + a * (rear - front - 0.16) / 2, 1.02 + b * 0.10) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            m.add(flat, [(s, 0, 0)] * 4, [toward(flat, [0, 1, 2, 3], (s, 0, 0))], 'cab')
        else:
            m.box((s * (half + 0.001), middle - 0.035, 1.02), (0.012, rear - front - 0.16, 0.20), 'cab', ch=0.003, skip=(('+x', '-x')[s > 0],))
        parcel(m, lambda u, v, s=s: (s * (half + 0.006), middle + s * u * 1.06, 1.94 + v * 1.06), (s, 0, 0))
    parcel(m, lambda u, v: (-u * 1.34, middle - v * 1.34, high + 0.006), (0, 0, 1))            # dritto per chi guarda il camion da dietro, fermo allo scarico


def parcel(m, place, normal):
    """Una scatola vista di spigolo: due fianchi e il coperchio, con il nastro lasciato vuoto. place: dal foglio (u, v) al suo posto."""
    a, gap = 0.5, 0.032                                         # il lato della scatola, e l'aria fra una faccia e l'altra
    cx, sy = a * math.cos(math.radians(30)), a * math.sin(math.radians(30))
    g = gap / 2
    right = [(g, -a + g), (cx, -sy + g * 0.15), (cx, sy - g * 1.6), (g, -g * 1.6)]
    lid = lambda p, q: (cx * (p - q), sy * (p + q))             # il coperchio, in due coordinate che seguono i suoi lati
    e = gap * 0.95
    halves = [[lid(e, e), lid(1 - e, e), lid(1 - e, 0.38), lid(e, 0.38)], [lid(e, 0.62), lid(1 - e, 0.62), lid(1 - e, 1 - e), lid(e, 1 - e)]]
    for face in (right, [(-x, z) for x, z in right][::-1], *halves):
        verts = [place(*p) for p in face]
        m.add(verts, [normal] * 4, [toward(verts, [0, 1, 2, 3], normal)], 'cab')


def below(m):
    """Sotto il cassone: il telaio, le protezioni fra le ruote, il paraurti dietro con le luci."""
    m.box((0, 0.02, 0.62), (1.20, 5.80, 0.36), 'dark', ch=0, skip=('+z',))         # chiuso sotto: fra le ruote ci passerebbe il sole (M32)
    m.box((0, -1.45, 1.28), (1.66, 0.14, 1.44), 'dark', ch=0, skip=('-z', '-y', '+y'))       # fra cabina e cassone non si vede la strada
    for s in (-1, 1):
        y0, y1 = AXLES[0] + 0.86, AXLES[1] - 0.52
        guard = [((y0 + y1) / 2 + y, 0.56 + z) for y, z in soft(m, y1 - y0, 0.44, (0.07, 0.07, 0, 0))]
        lo, hi = sorted((s * 0.60, s * 0.97))
        m.prism(guard, 'x', lo, hi, 'dark', ch=0.02, skip=(('hi', 'lo')[s > 0],))
        m.box((s * 0.80, AXLES[1] + 0.52, 0.58), (0.38, 0.035, 0.40), 'dark', ch=0.01, detail=True)       # il paraspruzzi
        m.box((s * 0.78, 3.105, 0.64), (0.30, 0.07, 0.13), 'stop', ch=0.02, skip=('-y',) if m.lod else ())
    bar = [(3.00, 0.52), (3.12, 0.52), (3.12, 0.76), (3.00, 0.76)]
    bar = bar if m.lod else bent([(y, z, 0.04 if y > 3.05 else 0) for y, z in bar], 45)
    pillow(m, bar, 1.00, 0.035, 'dark', steps=2)


def wheel(m, s, y, wide, out=1.00, r=WHEEL, seg=16):
    """Una ruota: la gomma tonda di spalla, il cerchio incassato e cinque fori, che quando gira si vedono girare. `out`: fin dove arriva di lato."""
    rim, side, k0 = r * 0.62, lambda x: s * x, r / WHEEL
    if m.lod:
        ring(m, side, (y, r), [(r, out - wide), (r, out)], 8, 'tyre', s)
        disc(m, side(out), (y, r), r, 8, 'tyre', s)
        disc(m, side(out + 0.004), (y, r), rim, 6, 'steel', s)
        disc(m, side(out - wide), (y, r), r, 8, 'tyre', -s)          # dietro è chiusa: di lato, da lì, ci passerebbe il sole (M32)
        return
    disc(m, side(out - wide), (y, r), r, seg, 'tyre', -s)
    ring(m, side, (y, r), [(r, out - wide), (r, out - 0.075 * k0), (r - 0.026 * k0, out - 0.016), (r - 0.075 * k0, out), (rim, out - 0.012)], seg, 'tyre', s)
    ring(m, side, (y, r), [(rim, out - 0.012), (rim - 0.024 * k0, out - 0.008), (rim - 0.042 * k0, out - 0.055)], seg, 'steel', s)
    disc(m, side(out - 0.055), (y, r), rim - 0.042 * k0, seg, 'steel', s)
    for k in range(5):                                          # i fori: tondi scuri, a un quinto di giro uno dall'altro
        a = math.tau * k / 5 + math.pi / 2
        spot = [(y + k0 * (0.138 * math.cos(a) + 0.047 * math.cos(t)), r + k0 * (0.138 * math.sin(a) + 0.047 * math.sin(t))) for t in (math.tau * i / 7 for i in range(7))]
        m.add([(side(out - 0.050), *p) for p in spot], [(s, 0, 0)] * 7, [list(range(7))[::s]], 'dark')
    ring(m, side, (y, r), [(0.068 * k0, out - 0.055), (0.052 * k0, out - 0.014)], 9, 'steel', s)
    disc(m, side(out - 0.014), (y, r), 0.052 * k0, 9, 'steel', s)


def ring(m, side, axle, profile, seg, zone, s):
    """Una fascia tonda intorno a un asse che va lungo x, in `axle` (y, z): profile = (raggio, distanza dal centro) dall'interno verso fuori."""
    (y, high), verts, norms, faces = axle, [], [], []
    slope = [Vector((b[1] - a[1], a[0] - b[0])).normalized() for a, b in zip(profile, profile[1:])]      # (quanto guarda in fuori dal raggio, quanto lungo x)
    for i in range(len(profile) - 1):
        n0 = slope[i] if i == 0 or slope[i - 1].dot(slope[i]) < 0.6 else (slope[i - 1] + slope[i]).normalized()
        n1 = slope[i] if i == len(profile) - 2 or slope[i + 1].dot(slope[i]) < 0.6 else (slope[i + 1] + slope[i]).normalized()
        base = len(verts)
        for (r, x), n in ((profile[i], n0), (profile[i + 1], n1)):
            for k in range(seg):
                a = math.tau * k / seg
                verts.append((side(x), y + r * math.cos(a), high + r * math.sin(a)))
                norms.append((s * n.y, n.x * math.cos(a), n.x * math.sin(a)))
        for k in range(seg):
            j = (k + 1) % seg
            faces.append([base + k, base + j, base + seg + j, base + seg + k][::s])
    m.add(verts, norms, faces, zone)


def disc(m, x, axle, r, seg, zone, s):
    y, high = axle
    m.add([(x, y + r * math.cos(math.tau * k / seg), high + r * math.sin(math.tau * k / seg)) for k in range(seg)], [(s, 0, 0)] * seg, [list(range(seg))[::s]], zone)


def door(m, s):
    """Una porta del cassone, chiusa: s dice da che parte ha il cardine. Le due barre si toccano solo quando è aperta contro il fianco."""
    less = 0 if s < 0 else 0.0015                               # chiuse si sovrappongono di 6 mm: fra due pezzi vicini niente fessure (M30)
    x0, x1, z0, z1 = -0.003, 1.012, BOX['low'] + 0.03 + less, BOX['high'] - 0.045 - less
    y0, y1 = BOX['rear'] + 0.002 + less, BOX['rear'] + 0.048 - less
    m.box((s * (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), 'box', ch=0.012, cuts=((), (), (z0 + 0.25, z1 - 0.25)))
    for x in (0.13, 0.52):
        m.tube([(s * x, y1 + 0.012, z0 + 0.03), (s * x, y1 + 0.012, z1 - 0.03)], 0.016, 'steel', seg=6, detail=True)
        for z in (z0 + 0.10, z1 - 0.10):
            m.box((s * x, y1 + 0.009, z), (0.075, 0.044, 0.050), 'steel', ch=0, skip=('-y',), detail=True)
    m.box((s * 0.24, y1 + 0.016, 1.30), (0.26, 0.022, 0.034), 'dark', ch=0, skip=('-y',), detail=True)             # la maniglia della barra
    for z in (z0 + 0.22, (z0 + z1) / 2, z1 - 0.22):
        m.box((s * 1.015, HINGE[1], z), (0.10, 0.034, 0.075), 'steel', ch=0, detail=True)


def even_wheels(m, axles=AXLES, high=WHEEL):
    """Una ruota gira: la sua ombra cotta dev'essere uguale tutto intorno, se no si vedrebbe girare anche quella."""
    groups = {}
    for i, part in enumerate(m.part):
        if part in (1, 2):
            x, y, z = m.v[i]
            groups.setdefault((part, x > 0, m.zone[i], round(math.hypot(y - axles[part - 1], z - high), 3), round(x, 3), round(m.n[i][0], 2)), []).append(i)
    for same in groups.values():
        mean = sum(m.shade[i] for i in same) / len(same)
        for i in same:
            m.shade[i] = mean


# ---------------------------------------------------------------- le automobili
def small_car(m):
    """Un'utilitaria da giocattolo: corta, alta e tonda, i fari grandi, i vetri chiari con un riflesso."""
    zones(m)
    front, rear, belt, roof, step = -1.72, 1.70, 0.94, 1.54, 60 if m.lod else 20
    nose, bow = ((front - 0.01, 0.57), (front + 0.20, 0.86)), ((front + 0.06, 0.24), (front - 0.01, 0.57))      # i tratti della sagoma dove stanno fari e targhe
    tail, back = ((rear + 0.02, 0.58), (rear - 0.16, belt + 0.03)), ((rear - 0.05, 0.24), (rear + 0.02, 0.58))
    lower = bent([(*back[0], 0.17), (*back[1], 0.30), (*tail[1], 0.24), (-0.80, belt + 0.02, 0.60), (*nose[1], 0.34), (*nose[0], 0.25), (*bow[0], 0.17)], step)
    arch, count = CAR_WHEEL + 0.05, 3 if m.lod else 9           # gli archi sopra le ruote
    a0 = math.asin((0.24 - CAR_WHEEL) / arch)
    turn, under, crisp = [a0 + (math.pi - 2 * a0) * k / count for k in range(count, -1, -1)], [], []
    for y in CAR_AXLES:
        under += range(len(lower) + 1, len(lower) + count - 1)   # il primo e l'ultimo tratto sono il bordo tondo sotto: restano del colore dell'auto
        crisp += range(len(lower), len(lower) + count + 1)
        lower += [(y + arch * math.cos(a), CAR_WHEEL + arch * math.sin(a)) for a in turn]
    pillow(m, lower, 0.87, 0.16, 'paint', under=under, crisp=crisp)
    # L'abitacolo entra un po' nella scocca. Sopra la cintura tutto si stringe verso il tetto.
    glass = ((-1.00, belt - 0.17), (-0.30, roof), (1.00, roof - 0.02), (1.55, belt - 0.17))      # da davanti a dietro: base e cima del parabrezza, cima e base del lunotto
    pillow(m, bent([(*glass[3], 0), (*glass[2], 0.36), (*glass[1], 0.38), (*glass[0], 0)], step), 0.78, 0.17, 'paint')
    for (low, high), wide, tall, middle in (((glass[0], glass[1]), 1.22, 0.57, 0.555), ((glass[3], glass[2]), 1.16, 0.42, 0.56)):
        ahead, at = low[0] < 0, [low[k] + (high[k] - low[k]) * middle for k in (0, 1)]
        since, out = len(m.v), -1 if ahead else 1
        y0, y1 = sorted((at[0] + out * 0.014, at[0] - out * 0.02))
        m.prism([(x, at[1] + z) for x, z in soft(m, wide, tall, 0.13)], 'y', y0, y1, 'pane', ch=0.007, skip=('hi' if ahead else 'lo',))
        gleam(m, [(0, at[1])], tall, lambda x, z: (x * -out, at[0] + out * 0.020, z), (0, out, 0))
        m.tilt(since, (0, *at), lean=-math.degrees(math.atan2(high[0] - low[0], high[1] - low[1])))
    panes = ([(-0.60, 0.995), (0.28, 0.995), (0.28, 1.36), (-0.26, 1.36)], [(0.37, 0.995), (1.20, 0.995), (1.00, 1.35), (0.37, 1.36)])
    for s in (-1, 1):
        lo, hi = sorted((s * 0.76, s * 0.794))
        for pane in panes:
            m.prism(pane if m.lod else bent([(*p, 0.08) for p in pane], 40), 'x', lo, hi, 'pane', ch=0.006, skip=(('hi', 'lo')[s > 0],))
        gleam(m, [(-0.02, 1.178), (0.72, 1.178)], 0.345, lambda y, z, s=s: (s * 0.800, y, z), (s, 0, 0))
    m.v = [(x * (1 - 0.19 * max(0, z - belt) / (roof - belt)), y, z) for x, y, z in m.v]

    # Il muso e la coda: fari tondi con la cornice, una bocca scura, i fanali rossi; un filo di paraurti che gira sui fianchi e, sopra, la targa.
    for s in (-1, 1):
        plate(m, s * 0.555, 0.690, nose, 0.300, 0.280, 0.138, 'steel', True, ch=0)
        plate(m, s * 0.555, 0.690, nose, 0.235, 0.218, 0.108, 'lamp', proud=0.026)
        plate(m, s * 0.600, 0.775, tail, 0.170, 0.235, 0.080, 'stop')
        m.box((s * 0.885, -0.60, 1.015), (0.21, 0.12, 0.135), 'paint', ch=0.040)                  # gli specchi
        m.box((s * 0.872, 0, 0.345), (0.024, 1.28, 0.075), 'dark', ch=0, skip=(('+x', '-x')[s > 0],), detail=True)       # la fascia che protegge le porte
        for y in (0.17, 0.96):
            m.box((s * 0.874, y, 0.815), (0.022, 0.15, 0.034), 'steel', ch=0, skip=(('+x', '-x')[s > 0],), detail=True)
    plate(m, 0, 0.640, nose, 0.52, 0.075, 0.036, 'dark', ch=0)
    number(m, 0.495, bow)
    number(m, 0.530, back)
    for y, out, end in ((front + 0.025, -1, CAR_AXLES[0] - 0.335), (rear - 0.015, 1, CAR_AXLES[1] + 0.335)):       # gira di lato fino all'arco della ruota
        bar = [(end, 0.230, 0), (y, 0.230, 0.045), (y, 0.350, 0.045), (end, 0.350, 0)]
        pillow(m, [q[:2] for q in bar[::out]] if m.lod else bent(bar[::out], 45), 0.90, 0.040, 'steel', steps=2)

    # Sotto è chiusa, scura: fra le ruote non passa il sole (M32).
    m.box((0, -0.005, 0.40), (1.16, 3.00, 0.44), 'dark', ch=0, skip=('+z',))
    for k, y in enumerate(CAR_AXLES, 1):
        m.begin_part(f'pivot_{k}', (0, y, CAR_WHEEL), 'roll', radius=CAR_WHEEL)
        for s in (-1, 1):
            wheel(m, s, y, 0.20, CAR_OUT, CAR_WHEEL, 16)
        m.end_part()
    m.bake_shade()
    even_wheels(m, CAR_AXLES, CAR_WHEEL)
    return m


def gleam(m, spots, tall, place, normal):
    """Il riflesso su un vetro: una striscia larga e una sottile, in diagonale. spots: il mezzo di ognuno; `place`: dal vetro al suo posto."""
    if m.lod:
        return
    for x, z in spots:
        for at, wide in ((-0.05, 0.085), (0.055, 0.030)):
            up = tall * 0.37
            verts = [place(x + at + a * wide + b * up * 0.45, z + b * up) for a, b in ((-.5, -1), (.5, -1), (.5, 1), (-.5, 1))]
            m.add(verts, [normal] * 4, [toward(verts, [0, 1, 2, 3], normal)], 'gleam')


def number(m, z, line):
    """Una targa: bianca, con le due fasce blu e i segni scuri al posto delle lettere."""
    plate(m, 0, z, line, 0.46, 0.108, 0, 'box', True)
    if not m.lod:
        for x, wide, high, zone in ((-0.205, 0.040, 0.090, 'band'), (0.205, 0.040, 0.090, 'band'), (-0.130, 0.050, 0.052, 'dark'), (-0.065, 0.050, 0.052, 'dark'), (0.015, 0.060, 0.052, 'dark'), (0.085, 0.050, 0.052, 'dark'), (0.145, 0.040, 0.052, 'dark')):
            mark(m, x, z, line, wide, high, zone)


def mark(m, x, z, line, wide, high, zone):
    """Un segno piatto sulla targa, dritto sul tratto `line` della sagoma."""
    (y0, z0), (y1, z1) = line
    out, long = 1 if y0 > 0 else -1, math.hypot(y1 - y0, z1 - z0)
    up, normal = ((y1 - y0) / long, (z1 - z0) / long), (0, out * (z1 - z0) / long, -out * (y1 - y0) / long)
    at = (y0 + (y1 - y0) * (z - z0) / (z1 - z0) + normal[1] * 0.020, z + normal[2] * 0.020)
    verts = [(x + a * wide / 2, at[0] + b * high / 2 * up[0], at[1] + b * high / 2 * up[1]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m.add(verts, [normal] * 4, [toward(verts, [0, 1, 2, 3], normal)], zone)


def plate(m, x, z, line, wide, high, r, zone, detail=False, proud=0.014, ch=0.007):
    """Un faro, una targa, una mascherina: una lastra con gli angoli tondi appoggiata alla carrozzeria. line: il tratto della sagoma su cui sta,
    dal basso all'alto, in (y, z): la lastra ne segue la pendenza e sporge di `proud`, 14 mm."""
    (y0, z0), (y1, z1) = line
    y, out, since = y0 + (y1 - y0) * (z - z0) / (z1 - z0), 1 if y0 > 0 else -1, len(m.v)
    near, far = sorted((y + out * proud, y - out * 0.05))
    m.prism([(x + a, z + b) for a, b in soft(m, wide, high, r)], 'y', near, far, zone, ch=ch, skip=('hi' if out < 0 else 'lo',), detail=detail)
    m.tilt(since, (x, y, z), lean=-math.degrees(math.atan2(y1 - y0, z1 - z0)))
