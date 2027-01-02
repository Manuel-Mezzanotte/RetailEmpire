"""Casse con chi serve (kit-checkout): 108-111. Il cliente paga, e chi serve sta, sempre alla prima casella da sinistra guardando il fronte."""
import math

import kit
from furniture.emblem import SHOP, emblem
from style import fixtures as S

READY = ['108', '109', '110', '111']
TOP = 0.75                                      # il piano: è il gomito di chi serve (AS-14)
BAGS = (0.34, 0.22, 0.32)                       # il posto delle buste (ME-112): la pila intera ci sta appena ingrandita


LANE = (-0.405, 0.035)                          # da dove a dove va il nastro, dal davanti verso il dietro
SLIM = 0.075                                    # dove finisce dietro il banco del nastro: è meno profondo del posto di chi serve


def checkout(m, item):
    zones(m)
    {'checkout-compact': compact, 'checkout-belt-short': belt, 'checkout-belt-long': belt, 'checkout-express': express}[item.id](m, item)
    front = -item.depth / 2 - 0.5
    for c in range(1, item.width + 1):
        x = -item.width / 2 + c - 0.5
        m.hook(f'take_{c}', (x, front, 0), boards=[])   # il cliente dalle buste non prende: gliele dà chi serve
        m.hook(f'staff_{c}', (-x, -front, 0), boards=[1])     # contati da dietro: chi serve sta di fronte a take_1, cioè all'ultimo


def spare(m, at):
    """L'angolo libero del piano: lì si posa una pianta (195, 204)."""
    m.hook('top_1', (*at, TOP), size=[0.22, 0.22])


def zones(m):
    m.define_zone('front', paint=True, rough=0.5)
    m.define_zone('numberSign', paint=True, rough=0.45)
    m.define_zone('counter', '#f7f7f2', rough=0.4)
    m.define_zone('shell', '#e6eaea', rough=0.6)
    m.define_zone('foot', '#7d8a8e', rough=0.8)
    m.define_zone('mat', '#a3aeb1', rough=0.85)
    m.define_zone('steel', '#cbd3d3', rough=0.35, metal=0.2)
    m.define_zone('dark', '#39464b', rough=0.5)
    m.define_zone('pane', '#1f2b30', rough=0.12)
    m.define_zone('beam', '#e8503f', rough=0.6, glow=0.8)
    m.define_zone('screen', '#d3efec', rough=0.3, glow=0.55)
    m.define_zone('button', '#2f9e6e', rough=0.4, glow=0.45)
    m.define_zone('paper', '#ffffff', rough=0.8)


def compact(m, item):
    """Il cliente posa la spesa davanti a sinistra; chi serve ha il lettore in mezzo, le buste da una parte e lo schermo dall'altra."""
    body(m)
    goods(m, (-0.215, -0.235), (0.50, 0.34))
    scanner(m, (0.025, 0.285), (0.22, 0.25))
    tray(m, (-0.300, 0.300))
    till(m, (0.315, 0.265))
    printer(m, (0.405, 0.005))
    card_reader(m, (0.12, -0.44, 0.88))
    number_sign(m, (0.375, -0.365), item.height)
    spare(m, (0.200, -0.100))


def belt(m, item):
    """A sinistra il posto di chi serve, con davanti lo scivolo della spesa già passata. Il nastro arriva da destra, e la fila gli corre lungo."""
    m.define_zone('belt', '#4d5a5f', rough=0.9)
    m.define_zone('seam', '#6b797e', rough=0.9)
    w = item.width
    x0 = -w / 2 + 0.5                                   # il mezzo della prima casella: lì si paga e lì si serve
    body(m, w)
    slide(m, (x0 - 0.455, x0 - 0.045), (-0.300, 0.110))
    lane(m, x0 + 0.190, w / 2 - 0.045)
    scanner(m, (x0 + 0.025, 0.285), (0.22, 0.25))
    tray(m, (x0 - 0.290, 0.300))
    till(m, (x0 + 0.310, 0.265))
    printer(m, (x0 + 0.060, 0.060))
    card_reader(m, (x0 + 0.12, -0.44, 0.88))
    number_sign(m, (x0 - 0.365, -0.370), item.height)
    spare(m, (x0 + 0.070, -0.150))
    emblem(m, 'cart', ((x0 + 0.5 + w / 2) / 2, -0.485, 0.420), 0.250, 'counter')


def express(m, item):
    """Solo cestini: il banco ha il davanti tondo e al posto del nastro una culla larga quanto un cestino, con il suo segno."""
    body(m, curve=0.24)
    x, y, size = -0.190, -0.200, (0.500, 0.360)
    if m.lod:
        for z, out, zone in ((0.0020, 0.050, 'front'), (0.0040, 0, 'mat')):
            loop = kit.rounded(size[0] + out, size[1] + out, 0.060 + out / 2, 1)
            m.add([(x + a, y + b, TOP + z) for a, b in loop], [(0, 0, 1)] * len(loop), [tuple(range(len(loop)))], zone)
    else:
        m.prism([(x + a, y + b) for a, b in kit.rounded(size[0] + 0.050, size[1] + 0.050, 0.085, 4)], 'z', TOP - 0.002, TOP + 0.030, 'front', ch=0.006, skip=('lo',),
                holes=[[(x + a, y + b) for a, b in kit.rounded(*size, 0.060, 4)]])
        goods(m, (x, y), (size[0] + 0.004, size[1] + 0.004), 0.054)
    flat_emblem(m, 'basket', (x, y, TOP + 0.0068), 0.230, 'counter')
    scanner(m, (0.025, 0.285), (0.22, 0.25))
    tray(m, (-0.290, 0.300))
    till(m, (0.310, 0.265))
    printer(m, (0.400, 0.005))
    card_reader(m, (0.12, -0.44, 0.88))
    number_sign(m, (0.330, -0.300), item.height)
    spare(m, (0.190, -0.080))
    emblem(m, 'basket', (0, -0.485, 0.420), 0.250, 'counter')


def flat_emblem(m, name, at, size, zone):
    """Un simbolo dipinto su un piano, dritto per chi guarda dal davanti."""
    x, y, z = at
    for outline, holes in kit.figures(kit.symbol_outlines(SHOP[name], 0.040 if m.lod else 0.014)):
        put = lambda loop: [(x + a * size, y + b * size) for a, b in loop]
        m.prism(put(outline), 'z', z - 0.001, z, zone, ch=0, skip=('lo',), holes=[] if m.lod else [put(o) for o in holes], detail=True)


def plate(m, c, size, zone, side='+z', detail=False):
    """Una faccia sola, posata su un'altra: schermi, tasti, la luce del lettore. Sta almeno 2 mm più in fuori di ciò che ha sotto."""
    if m.lod and detail:
        return
    (x, y, z), (a, b) = c, (size[0] / 2, size[1] / 2)
    right, up, out = {'+z': ((1, 0, 0), (0, 1, 0), (0, 0, 1)), '+y': ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), '-y': ((1, 0, 0), (0, 0, 1), (0, -1, 0))}[side]
    corners = [tuple(c[k] + i * a * right[k] + j * b * up[k] for k in range(3)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m.add(corners, [out] * 4, [(0, 1, 2, 3)], zone)


def corners(points, seg):
    """Una linea chiusa con gli angoli tondi. points: (x, y, raggio), in senso antiorario. Vanno bene anche gli angoli rientranti."""
    line = []
    for k, (x, y, r) in enumerate(points):
        if r <= 1e-4:
            line.append((x, y))
            continue
        (ax, ay, _), (bx, by, _) = points[k - 1], points[(k + 1) % len(points)]
        la, lb = math.hypot(ax - x, ay - y), math.hypot(bx - x, by - y)
        a, b = ((ax - x) / la, (ay - y) / la), ((bx - x) / lb, (by - y) / lb)           # per angoli retti: il centro sta sulla somma dei due lati
        for i in range(seg + 1):
            t = math.pi / 2 * i / seg
            line.append((x + r * (a[0] + b[0]) - r * (b[0] * math.cos(t) + a[0] * math.sin(t)), y + r * (a[1] + b[1]) - r * (b[1] * math.cos(t) + a[1] * math.sin(t))))
    return line


def body(m, cells=1, curve=0.10):
    """Il banco: davanti un grembiule del colore dell'azienda che gira intorno agli angoli, dietro il vano per le gambe di chi serve.
    Con più caselle il vano resta nella prima da sinistra, e da lì in poi c'è il banco del nastro, chiuso e meno profondo."""
    seg = 2 if m.lod else 5
    y0, y1, wide, low, high = -0.485, 0.435, 0.960, 0.105, TOP - S.board - 0.008
    mid, right, side = (1 - cells) / 2, cells / 2 - 0.020, 0.040
    inside = wide / 2 - 0.007 - 0.040
    notch = mid + inside + side                                         # dove finisce il posto di chi serve
    plain = cells == 1 and curve <= 0.10
    if plain:
        apron = lambda out: [(x, y + (y0 - 0.24) / 2) for x, y in kit.rounded(wide + 2 * out, -0.24 - y0 + 2 * out, (curve + out, curve + out, 0, 0), seg)]
    elif cells == 1:
        apron = lambda out: corners([(-right - out, y0 - out, curve + out), (right + out, y0 - out, curve + out), (right + out, -0.24 + out, 0), (-right - out, -0.24 + out, 0)], seg)
    else:
        apron = lambda out: corners([(-right - out, y0 - out, curve + out), (right + out, y0 - out, curve + out), (right + out, SLIM - 0.025 + out, 0.06 + out), (notch - 0.004 - out, SLIM - 0.025 + out, 0),
                                     (notch - 0.004 - out, -0.24 + out, 0), (-right - out, -0.24 + out, 0)], seg)
    m.prism(apron(0), 'z', low, high - 0.004, 'front', ch=S.bevel)     # chiuso anche sotto: lo zoccolo è più stretto, e di lato ci passerebbe il sole (M32)
    for out, z0, z1, zone in ((0.006, 0.575, 0.610, 'counter'), (0.010, 0.205, 0.255, 'foot'))[:1 if m.lod and not plain else 2]:    # la riga chiara e il paracolpi, dove urtano i carrelli
        m.prism(apron(out), 'z', z0, z1, zone, ch=0.003, skip=('lo', 'hi') if m.lod else ('lo',))

    for s in (-1, 1):
        m.box((mid + s * (inside + side / 2), (-0.262 + y1) / 2, (low + high) / 2 + 0.001), (side, y1 + 0.262, high - low - 0.002), 'shell', ch=S.soft, skip=('+z', '-y'))
    m.box((mid, 0.155, (low + high) / 2), (2 * inside, 0.03, high - low), 'shell', ch=0, skip=('-x', '+x', '-y', '-z', '+z'), cuts=((mid - 0.3, mid + 0.3), (), (0.25, 0.45, 0.6)))
    m.box((mid, 0.295, low + 0.010), (2 * inside, 0.255, 0.020), 'shell', ch=0.004, skip=('-x', '+x', '-y'))
    # sotto lo schermo la cassettiera: da dietro si capisce che è un posto di lavoro
    x = mid + inside - 0.155
    m.box((x, 0.275, 0.560), (0.300, 0.270, 0.310), 'shell', ch=0, skip=('+x', '-y', '+z', '-z'))
    for z, tall in ((0.632, 0.140), (0.482, 0.140)):
        m.box((x, 0.415, z), (0.284, 0.020, tall), 'counter', ch=S.soft, skip=('-y',), detail=True)
        m.box((x, 0.429, z + tall / 2 - 0.036), (0.120, 0.014, 0.026), 'dark', ch=0.004, skip=('-y',), detail=True)

    if cells == 1:
        foot = [(x, y - 0.030) for x, y in kit.rounded(0.880, 0.830, (max(0.07, curve - 0.03), max(0.07, curve - 0.03), 0.01, 0.01), seg)]
        top = [(x, y - 0.0175) for x, y in kit.rounded(0.984, 0.955, (curve + 0.012, curve + 0.012, 0.030, 0.030), seg)]
    else:
        foot = corners([(-right + 0.04, y0 + 0.04, 0.07), (right - 0.04, y0 + 0.04, 0.07), (right - 0.04, SLIM - 0.065, 0.01), (notch - 0.03, SLIM - 0.065, 0), (notch - 0.03, 0.385, 0.01), (-right + 0.04, 0.385, 0.01)], seg)
        top = corners([(-right - 0.012, -0.495, 0.112), (right + 0.012, -0.495, 0.112), (right + 0.012, SLIM, 0.080), (notch + 0.012, SLIM, 0.030), (notch + 0.012, 0.460, 0.030), (-right - 0.012, 0.460, 0.030)], seg)
    m.prism(foot, 'z', 0, low + 0.002, 'foot', ch=0, skip=('lo', 'hi'))
    m.prism(top, 'z', high, TOP, 'counter', ch=S.bevel)


def lane(m, x0, x1):
    """Il nastro: un telaio d'acciaio e, in mezzo, la gomma scura che alle due punte gira in giù. È tutto il posto della spesa."""
    y0, y1 = LANE
    rail, mid, deep = 0.026, (y0 + y1) / 2, y1 - y0
    for y in (y0 + rail / 2, y1 - rail / 2):
        m.box(((x0 + x1) / 2, y, TOP + 0.010), (x1 - x0, rail, 0.024), 'steel', ch=0.005, skip=('-z',))
    for x, s in ((x0, 1), (x1, -1)):
        m.box((x + s * 0.011, mid, TOP + 0.004), (0.022, deep - 2 * rail + 0.004, 0.012), 'steel', ch=0.003, skip=('-z', '-y', '+y'), detail=True)
    a, b, top, half = x0 + 0.026, x1 - 0.026, TOP + 0.014, deep / 2 - rail
    bend = [(a, TOP - 0.001), (a, TOP + 0.004), (a + 0.004, TOP + 0.010), (a + 0.012, top)]
    line = [(a, TOP - 0.001), (a, top)] if m.lod else bend
    line = line + [(a + b - x, z) for x, z in line[::-1]]
    m.prism(line, 'y', mid - half - 0.002, mid + half + 0.002, 'belt', ch=0, skip=('lo', 'hi'))
    many = round((b - a - 0.06) / 0.20)
    for k in range(many):                                       # le righe della gomma: si capisce che scorre
        plate(m, (a + 0.03 + (b - a - 0.06) * (k + 0.5) / many, mid, top + 0.002), (0.010, 2 * half), 'seam', detail=True)
    long = b - a - 0.060
    m.hook('goods_1', ((a + b) / 2, mid, top), size=[round(long, 4), round(2 * half - 0.020, 4)])


def slide(m, xs, ys):
    """Lo scivolo d'acciaio dove finisce la spesa già passata: tre sponde basse e i rulli in mezzo."""
    (x0, x1), (y0, y1) = xs, ys
    x, y = (x0 + x1) / 2, (y0 + y1) / 2
    plate(m, (x, y, TOP + 0.004), (x1 - x0 - 0.010, y1 - y0 - 0.010), 'mat')
    m.box((x0 + 0.007, y, TOP + 0.018), (0.014, y1 - y0, 0.040), 'steel', ch=0.005, skip=('-z',))
    for b in (y0 + 0.007, y1 - 0.007):
        m.box((x + 0.005, b, TOP + 0.018), (x1 - x0 - 0.018, 0.014, 0.040), 'steel', ch=0.005, skip=('-z', '-x'), detail=True)
    for k in range(6):
        plate(m, (x0 + 0.050 + k * 0.062, y, TOP + 0.007), (0.030, y1 - y0 - 0.050), 'steel', detail=True)


def goods(m, at, size, rim=0.02):
    """Il tappetino dove compare la spesa di chi paga."""
    x, y = at
    if m.lod:
        plate(m, (x, y, TOP + 0.004), size, 'mat')
    m.prism([(x + a, y + b) for a, b in kit.rounded(*size, 0.030, 3)], 'z', TOP - 0.002, TOP + 0.005, 'mat', ch=0.002, skip=('lo',), detail=True)
    m.hook('goods_1', (x, y, TOP + 0.005), size=[round(size[0] - rim, 4), round(size[1] - rim, 4)])


def scanner(m, at, size):
    """Il vetro che legge i codici, a filo del piano in una cornice d'acciaio."""
    x, y = at
    m.box((x, y, TOP + 0.002), (*size, 0.014), 'steel', ch=0.004, skip=('-z',))
    plate(m, (x, y, TOP + 0.0115), (size[0] - 0.050, size[1] - 0.050), 'pane')
    plate(m, (x, y, TOP + 0.0140), (0.026, size[1] - 0.095), 'beam')


def tray(m, at):
    """Il posto delle buste, con una sponda dalla parte del cliente. Vuoto si vede: resta il fondo scuro."""
    x, y = at
    w, d, high = BAGS[0] + 0.030, BAGS[1] + 0.020, 0.075
    m.box((x, y + 0.004, TOP + 0.005), (w - 0.006, d - 0.010, 0.014), 'dark', ch=0.004, skip=('-z',))
    m.box((x, y - d / 2 + 0.006, TOP + high / 2), (w, 0.012, high), 'steel', ch=0.004, skip=('-z',))
    for s in (-1, 1):
        m.prism([(y - d / 2 + 0.010, TOP - 0.001), (y + d / 2 - 0.004, TOP - 0.001), (y + d / 2 - 0.004, TOP + 0.024), (y - d / 2 + 0.010, TOP + high - 0.008)],
                'x', x + s * (w / 2 - 0.006) - 0.006, x + s * (w / 2 - 0.006) + 0.006, 'steel', ch=0.003, detail=True)
    m.hook('board_1_1', (x, y + 0.006, TOP + 0.012), size=list(BAGS), back=True)


def till(m, at):
    """Il cassetto dei soldi e lo schermo, girato verso chi serve; dietro ce n'è uno piccolo per il cliente."""
    x, y = at
    m.box((x, y, TOP + 0.042), (0.300, 0.290, 0.086), 'dark', ch=0.008, skip=('-z',))
    m.box((x, y + 0.145, TOP + 0.042), (0.268, 0.012, 0.058), 'steel', ch=0.004, skip=('-y',), detail=True)
    since, z = len(m.v), TOP + 0.245
    m.box((x, y - 0.035, TOP + 0.120), (0.070, 0.036, 0.100), 'dark', ch=S.soft, skip=('-z', '+z'))
    face, y = len(m.v), y - 0.035
    m.box((x, y, z), (0.300, 0.030, 0.205), 'dark', ch=0.007)
    plate(m, (x, y + 0.017, z), (0.268, 0.173), 'screen', '+y')
    plate(m, (x, y + 0.019, z + 0.066), (0.268, 0.041), 'button', '+y')
    plate(m, (x - 0.085, y + 0.019, z - 0.050), (0.070, 0.056), 'button', '+y')
    for row in range(3):
        plate(m, (x + 0.050, y + 0.019, z + 0.022 - row * 0.036), (0.140, 0.020), 'mat', '+y', detail=True)
    plate(m, (x, y - 0.017, z + 0.035), (0.150, 0.052), 'screen', '-y')
    m.tilt(face, (x, y, z), lean=14)
    m.tilt(since, (x, y, z), spin=16)


def printer(m, at):
    """La stampante, con lo scontrino che esce verso il cliente."""
    x, y = at
    m.box((x, y, TOP + 0.045), (0.110, 0.130, 0.092), 'dark', ch=0.012, skip=('-z',))
    slip = [(y - 0.012, TOP + 0.090), (y - 0.018, TOP + 0.122), (y - 0.036, TOP + 0.140), (y - 0.058, TOP + 0.143)]
    m.prism(slip + [(b, z + 0.004) for b, z in slip[::-1]], 'x', x - 0.028, x + 0.028, 'paper', ch=0, detail=True, smooth=80)


def card_reader(m, hand):
    """Il lettore delle carte, sul suo piede e rivolto al cliente. `hand`: dove arriva il palmo di chi paga (`pay`)."""
    x, y, z = hand
    y += 0.022
    m.tube([(x, y + 0.050, TOP - 0.002), (x, y + 0.050, z - 0.060), (x, y + 0.010, z - 0.026)][::2 if m.lod else 1], 0.013, 'steel', seg=8, caps=False)
    m.lathe((x, y + 0.050, TOP), [(0.036, -0.001), (0.036, 0.008), (0.030, 0.012)], 'steel', seg=12, caps=(False, True), detail=True)
    since = len(m.v)
    m.box((x, y, z - 0.014), (0.086, 0.150, 0.030), 'dark', ch=0.008)
    plate(m, (x, y + 0.036, z + 0.0035), (0.062, 0.044), 'screen')
    plate(m, (x, y - 0.025, z + 0.0035), (0.062, 0.048), 'steel', detail=True)
    plate(m, (x, y - 0.056, z + 0.0035), (0.062, 0.014), 'button', detail=True)      # attaccato alla tastiera: una riga di 2 mm sfarfallerebbe
    m.tilt(since, (x, y, z - 0.014), lean=36)
    m.hook('pay_1', hand)


def number_sign(m, at, top):
    """Il numero della cassa: un cubo su un palo, che si legge da ogni parte."""
    x, y = at
    size = 0.215
    m.tube([(x, y, TOP - 0.002), (x, y, top - size + 0.012)], 0.016, 'steel', seg=8, caps=False)
    m.lathe((x, y, TOP), [(0.050, -0.001), (0.050, 0.008), (0.042, 0.013)], 'steel', seg=14, caps=(False, True), detail=True)
    m.box((x, y, top - size / 2), (size, size, size), 'numberSign', ch=0.014)
    out = size / 2 + 0.002
    for k, (dx, dy) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
        m.hook(f'text_{k + 1}', (x + dx * out, y + dy * out, top - size / 2), size=[0.18, 0.16], show='number', turn=k * 90)
