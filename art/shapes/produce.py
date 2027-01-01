"""I freschi sfusi: frutta, verdura e pesce (docs/tecnica/modelli.md, 7). Niente scritte (AS-36): la voglia la fanno il colore e la forma.

Ognuno è una pelle morbida tirata fra sezioni: `loft` mette in fila gli anelli, `soft` liscia le normali anche dove cambia colore, così la
luce passa da una zona all'altra senza uno spigolo. Le misure sono in millimetri. `main` è il colore del prodotto.
"""
import math
import random

from mathutils import Matrix, Vector

from . import wrap

LEAF, DARK_LEAF, STEM = '#5f9a3c', '#3f7a35', '#54463c'


def mm(item):
    return item.width * 1000, item.depth * 1000, item.height * 1000


def skin(m, **zones):
    """Le zone di un fresco. Un colore, oppure (colore, quanto è opaco)."""
    for name, look in zones.items():
        start, rough = look if isinstance(look, tuple) else (look, .5)
        m.define_zone(name, start, rough=rough)


def soft(m, faces, hard=70):
    """Facce di zone diverse, con la luce che ci scorre sopra: (zona, punti). Due facce che si piegano di meno di `hard` gradi sono una sola."""
    spot = lambda p: tuple(round(v, 2) for v in p)
    todo, around = [], {}
    for zone, f in faces:
        f = [p for i, p in enumerate(f) if spot(p) != spot(f[i - 1])]
        p = [Vector(q) for q in f]
        n = sum(((p[i] - p[0]).cross(p[i + 1] - p[0]) for i in range(1, len(p) - 1)), Vector())
        if len(f) < 3 or n.length < .05:
            continue
        todo.append((zone, f, n))
        for q in f:
            around.setdefault(spot(q), []).append(n)
    limit = math.cos(math.radians(hard))
    for zone in dict.fromkeys(z for z, *_ in todo):
        at, verts, norms, out = {}, [], [], []
        for z, f, n in todo:
            if z != zone:
                continue
            way, face = n.normalized(), []
            for q in f:
                lit = sum((o for o in around[spot(q)] if o.normalized().dot(way) > limit), Vector()).normalized()
                key = (spot(q), spot(lit))
                if key not in at:
                    at[key] = len(verts)
                    verts.append(tuple(v * wrap.MM for v in q))
                    norms.append(tuple(lit))
                face.append(at[key])
            out.append(face)
        m.add(verts, norms, out, zone)


def settle(m, item):
    """Porta la forma finita alle misure giuste, in mezzo e a terra: disegnandola non serve contare i millimetri."""
    size = (item.width, item.depth, item.height)
    low, high = ([f(p[a] for p in m.v) for a in range(3)] for f in (min, max))
    k = [v / (b - a) for v, a, b in zip(size, low, high)]
    m.v = [tuple((p[a] - low[a]) * k[a] - (size[a] / 2 if a < 2 else 0) for a in range(3)) for p in m.v]
    m.n = [tuple(Vector(c / q for c, q in zip(n, k)).normalized()) for n in m.n]


def loft(rings, zone, tips=(None, None), close=True):
    """Le facce fra anelli con lo stesso numero di punti, in senso antiorario visti da dove si arriva. `zone`: un nome, o una funzione di (fascia,
    colonna). `tips`: i due punti che chiudono le teste, se ci sono."""
    name, n, out = zone if callable(zone) else lambda band, k: zone, len(rings[0]), []
    for i, (low, high) in enumerate(zip(rings, rings[1:])):
        out += [(name(i, k), [low[k], low[(k + 1) % n], high[(k + 1) % n], high[k]]) for k in range(n if close else n - 1)]
    if tips[0]:
        out += [(name(-1, k), [tips[0], rings[0][(k + 1) % n], rings[0][k]]) for k in range(n)]
    if tips[1]:
        out += [(name(len(rings) - 1, k), [rings[-1][k], rings[-1][(k + 1) % n], tips[1]]) for k in range(n)]
    return out


def spun(r, z, seg, turn=.5, wave=lambda k: 1, lift=lambda k: 0):
    """Un anello intorno all'asse verticale. `wave` e `lift`: quanto ogni punto sta più in fuori, e più in alto."""
    return [(r * wave(k) * math.cos(math.tau * (k + turn) / seg), r * wave(k) * math.sin(math.tau * (k + turn) / seg), z + lift(k)) for k in range(seg)]


def leaf(at, way, long, wide, zone, bend=-.25, lean=0):
    """Una foglia sottile, piegata sulla costa: due facce sopra e due sotto. way: gradi, verso dove punta."""
    c, s = math.cos(math.radians(way)), math.sin(math.radians(way))
    put = lambda a, b, z: (at[0] + a * c - b * s, at[1] + a * s + b * c, at[2] + z)
    root, tip, mid = put(0, 0, 0), put(long, 0, long * bend + lean), long * .45
    left, right, rib = put(mid, wide / 2, wide * .12 + lean * .5), put(mid, -wide / 2, wide * .12 + lean * .5), put(mid, 0, lean * .6)
    top = [(zone, [root, right, rib]), (zone, [root, rib, left]), (zone, [rib, right, tip]), (zone, [rib, tip, left])]
    return top + [(z, [(x, y, v - .8) for x, y, v in f[::-1]]) for z, f in top]


def stalk(points, r, zone, seg=4):
    """Un gambo: una spezzata che va verso l'alto, chiusa in cima."""
    rings = [[(x + k * math.cos(math.tau * (i + .5) / seg), y + k * math.sin(math.tau * (i + .5) / seg), z) for i in range(seg)] for (x, y, z), k in zip(points, r)]
    return loft(rings, zone) + [(zone, rings[-1])]


def lobed(seg, lobes, deep):
    """Gli spicchi di una mela o di un pomodoro: ogni tanti punti uno rientra."""
    return lambda k: 1 - deep * (.5 - .5 * math.cos(math.tau * lobes * (k + .5) / seg + math.pi))


# ---------------------------------------------------------------- frutta
def ball(m, item, profile, zone, seg=12, dip=.84, wave=None, far=None):
    """Un frutto tondo: (raggio, quota) in parti della metà e dell'altezza, chiuso sotto, e con la fossetta del picciolo in cima. `far`: il
    profilo da lontano, se non basta prendere il fondo, la pancia e la spalla."""
    w, _, h = mm(item)
    k, flat = w / 2, lambda _: 1
    if m.lod:
        seg, profile, dip = 7, far or [profile[0], *profile[len(profile) // 2 - 1:][:2]], .97
    rings = [spun(r * k, z * h, seg, 0, (wave or flat) if r < .9 and not m.lod else flat) for r, z in profile]
    faces = loft(rings, zone, (None, (0, 0, dip * h)))
    return faces + [(zone(0, 0) if callable(zone) else zone, rings[0][::-1])]


def stem_and_leaf(m, item, top, long=.36):
    """Il picciolo con la sua foglia; da lontano resta la foglia, che è un triangolo."""
    w, _, h = mm(item)
    if m.lod:
        tri = [(-2, -3, h * .975), (w * .30, w * .04, h * .99), (w * .12, w * .22, h * .99)]
        return [('leaf', tri), ('leaf', [(x, y, z - 2) for x, y, z in tri[::-1]])]
    return stalk([(0, 0, .81 * h), (w * .05, 0, h)], (1.9, 2.7), 'stem') + leaf((1, 0, top * h), 28, w * long, w * long / 2, 'leaf')


def round_produce(m, item):
    """Un frutto tondo qualsiasi, con il picciolo e una foglia: ne cambia solo il colore."""
    skin(m, skin=('main', .34), stem=STEM, leaf=LEAF)
    m.loose = True
    faces = ball(m, item, [(.42, 0), (.86, .15), (1, .46), (.90, .74), (.52, .91)], 'skin')
    soft(m, faces + stem_and_leaf(m, item, .90))
    settle(m, item)


def apples(m, item):
    """Una mela: rosso scuro in basso, più chiara verso le spalle, e gialla nella fossetta intorno al picciolo."""
    skin(m, skin=('main', .26), blush=('#b92d2a', .26), dip=('#dba83c', .4), stem=STEM, leaf=LEAF)
    m.loose = True
    paint = (lambda band, k: ('skin', 'skin', 'blush', 'dip')[band]) if m.lod else (lambda band, k: 'skin' if band < 3 else 'blush' if band < 5 else 'dip')
    faces = ball(m, item, [(.44, 0), (.82, .13), (1, .45), (.945, .70), (.74, .875), (.40, .925)], paint, 12, dip=.86, wave=lobed(12, 4, .06), far=[(.5, 0), (1, .45), (.86, .80), (.40, .925)])
    soft(m, faces + stem_and_leaf(m, item, .93))
    settle(m, item)


def oranges(m, item):
    """Un'arancia: una sfera, con il suo bottone verde in cima."""
    skin(m, skin=('main', .42), stem='#4b7a2c')
    m.loose = True
    w, _, h = mm(item)
    faces = ball(m, item, [(.40, 0), (.80, .12), (.985, .36), (.985, .62), (.78, .87), (.34, .985)], 'skin', 12, dip=.97)
    if not m.lod:
        star = [(r * math.cos(math.tau * k / 10), r * math.sin(math.tau * k / 10), h * z) for k in range(10) for r, z in (((6.6, .99), (3.2, 1))[k % 2],)]
        faces.append(('stem', star))
    soft(m, faces)
    settle(m, item)


def tomatoes(m, item):
    """Un pomodoro: appena costoluto, lucido, con la stella verde e il picciolo."""
    skin(m, skin=('main', .2), leaf=DARK_LEAF)
    m.loose = True
    w, _, h = mm(item)
    faces = ball(m, item, [(.46, 0), (.88, .15), (1, .44), (.90, .72), (.50, .885)], 'skin', 12, dip=.80, wave=lobed(12, 6, .10))
    if not m.lod:
        for k in range(5):
            faces += leaf((0, 0, .875 * h), 72 * k + 12, w * .31, w * .13, 'leaf', -.10, 3.4)
        faces += stalk([(0, 0, .82 * h), (w * .04, 0, h)], (2.2, 2.4), 'leaf')
    else:
        star = [(w * .19 * math.cos(math.tau * k / 4), w * .19 * math.sin(math.tau * k / 4), h * .985) for k in range(4)]
        faces += [('leaf', star), ('leaf', [(x, y, z - 2) for x, y, z in star[::-1]])]
    soft(m, faces)
    settle(m, item)


def bananas(m, item):
    """Un casco di banane, sdraiato con la pancia in su: partono tutte dallo stesso gambo."""
    skin(m, skin=('main', .42), tip=STEM, stem='#8f8b32')
    m.loose = True
    w, d, h = mm(item)
    many, seg, faces = 3 if m.lod else 4, 3 if m.lod else 5, []
    for i in range(many):
        f = i / (many - 1) - .5                                             # da davanti a dietro
        reach, side = w - 20, lambda t: f * (18 + (d - 50) * math.sin(min(t, .8) / .8 * math.pi / 2))
        spine = []
        for t in ((0, .5, 1) if m.lod else (0, .24, .58, .92, 1)):
            arch = math.sin(math.pi * (.16 + .80 * t))
            spine.append(Vector((-w / 2 + 12 + reach * t * (1 - .09 * abs(f)), side(t), 16 + (h - 33.5) * arch * (1 - .16 * abs(f)))))
        thick = (11, 20, 9) if m.lod else (9, 18, 20.5, 10.5, 6)
        rings = []
        for k, (p, r) in enumerate(zip(spine, thick)):
            way = (spine[min(k + 1, len(spine) - 1)] - spine[max(k - 1, 0)]).normalized()
            across = Vector((0, 0, 1)).cross(way).normalized()
            up = way.cross(across)
            rings.append([tuple(p + across * (r * math.cos(math.tau * (q + .5) / seg)) + up * (r * math.sin(math.tau * (q + .5) / seg))) for q in range(seg)])
        faces += loft(rings, lambda band, k, last=len(rings) - 2: 'tip' if band == last and not m.lod else 'skin') + [('tip' if not m.lod else 'skin', rings[-1])]
    soft(m, faces, 85)
    x, z = -w / 2, 24
    m.box(((x + 11) * wrap.MM, 0, (z + 6) * wrap.MM), (22 * wrap.MM, 34 * wrap.MM, 24 * wrap.MM), 'stem', 0)
    settle(m, item)


def punnet(m, item):
    """Un cestino di cartone pieno di fragole, una sull'altra."""
    skin(m, skin=('main', .26), leaf='#3f6d28', tray=('#b9c98a', .8), rim=('#dbe6b4', .8))
    m.stacks = True
    w, d, h = mm(item)
    a, b, high = w / 2, d / 2, h * .60
    ring = lambda k, z: [(-a + k, -b + k, z), (a - k, -b + k, z), (a - k, b - k, z), (-a + k, b - k, z)]
    faces = loft([ring(8, 0), ring(0, high)], 'tray')
    if m.lod:
        faces += [('skin', ring(6, high)[:])] + loft([ring(0, high), ring(6, high)], 'rim') + loft([ring(10, high), ring(26, h)], 'skin') + [('skin', ring(26, h))]
        faces += [('leaf', [(x - 9, y - 7, h + 2), (x + 9, y - 5, h + 2), (x, y + 9, h + 2)]) for x, y in ((-46, -14), (-10, 12), (24, -16), (50, 10))]
        soft(m, faces, 40)
        settle(m, item)
        return
    faces += loft([ring(0, high), ring(4, high), ring(6, high - 11)], lambda band, k: ('rim', 'tray')[band]) + [('skin', ring(6, high - 11))]
    dice = random.Random(4)
    spots = [(x, y, high - 3) for x in (-58, 0, 58) for y in (-25, 25)] + [(x, y, h - 21) for x, y in ((-31, 2), (30, -2))]
    for x, y, z in spots:
        faces += strawberry((x + dice.uniform(-3, 3), y + dice.uniform(-3, 3), z), dice.uniform(0, 360), dice.uniform(70, 150))
    soft(m, faces, 100)
    settle(m, item)


def strawberry(at, spin, lean):
    """Una fragola, girata e sdraiata: cinque lati, la punta da una parte e il ciuffo dall'altra."""
    turn = Matrix.Rotation(math.radians(spin), 3, 'Z') @ Matrix.Rotation(math.radians(lean), 3, 'Y')
    put = lambda p: tuple(Vector(at) + turn @ Vector(p))
    wide, tuft = [put(p) for p in spun(23, 8, 5)], [put(p) for p in spun(13, 20, 5)]
    return loft([wide, tuft], 'skin', (put((0, 0, -25)), None)) + [('leaf', tuft)]


# ---------------------------------------------------------------- verdura
def leafy(m, item):
    """Un cespo di lattuga: tre giri di foglie arricciate, una dentro l'altra, dal verde di fuori al cuore chiaro."""
    skin(m, skin=('main', .5), leaf=('#77b03a', .5), heart=('#e3f2b4', .5), root='#f3efd8')
    m.loose = True
    w, d, h = mm(item)
    seg, k = 8 if m.lod else 15, w / 2
    petal = lambda deep, shift: (lambda i: 1 - deep * ((i + shift) % 3 == 0) + .03 * ((i + shift) % 3 == 1)) if not m.lod else (lambda i: 1)
    drop = lambda by, shift: (lambda i: -by * ((i + shift) % 3 == 0) + by * .22 * ((i + shift) % 3 == 1)) if not m.lod else (lambda i: 0)
    ring = lambda r, z, deep=0, by=0, shift=0: [(x, y * d / w, q) for x, y, q in spun(r * k, z * h, seg, 0, petal(deep, shift), drop(by, shift))]
    if m.lod:
        rings, names = [ring(.34, 0), ring(.99, .62), ring(.66, .90)], ('leaf', 'skin', 'heart')
        soft(m, loft(rings, lambda band, _: names[band], (None, (0, 0, h))) + [('root', rings[0][::-1])], 62)
        settle(m, item)
        return
    plan = [('root', ring(.34, 0)), ('leaf', ring(.80, .17)), ('leaf', ring(.985, .55, .17, 22)), ('skin', ring(.70, .44, .05, 8)), ('skin', ring(.80, .83, .16, 20, 1)), ('heart', ring(.46, .66, .05, 6, 1)), ('heart', ring(.50, .975, .18, 16, 2))]
    rings = [q for _, q in plan]
    faces = loft(rings, lambda band, _: plan[min(band + 1, len(plan) - 1)][0], (None, (0, 0, .80 * h)))
    soft(m, faces + [('root', rings[0][::-1])], 62)
    settle(m, item)


def long_produce(m, item):
    """Un ortaggio lungo, in piedi: una zucchina, con il suo gambo in cima."""
    skin(m, skin=('main', .32), stem='#a9bf63')
    w, _, h = mm(item)
    k, seg = w / 2, 4 if m.lod else 8
    low, cut = ([(.8, 0), (1, .45), (.66, .88)], [(.66, .88), (.54, 1)]) if m.lod else ([(.55, 0), (.88, .04), (1, .30), (.92, .62), (.66, .88)], [(.66, .88), (.50, .93), (.54, 1)])
    rings, cut = ([spun(r * k, z * h, seg, 0) for r, z in plan] for plan in (low, cut))
    faces = loft(rings, 'skin') + [('skin', rings[0][::-1])] + loft(cut, 'stem') + [('stem', cut[-1])]
    soft(m, faces)
    settle(m, item)


# ---------------------------------------------------------------- pesce
def body(plan, seg, shade):
    """Il corpo di un pesce sdraiato su un fianco: (x, mezza altezza, mezzo spessore) dalla testa, che è a sinistra, alla coda. Il dorso è
    dalla parte di dietro. `shade(fascia, gradi)`: la zona, dove 0 è il dorso, 90 il fianco che si vede da sopra e 180 il ventre."""
    rings = [[(x, tall * math.cos(math.tau * (q + .5) / seg), thick * (1 + math.sin(math.tau * (q + .5) / seg))) for q in range(seg)] for x, tall, thick in plan]
    return loft(rings, lambda band, q: shade(band, 360 * (q + 1) / seg % 360)) + [(shade(0, 90), rings[0][::-1])]


def plate(points, z, thick, zone):
    """Una pinna: un foglio sottile. I punti in senso antiorario da sopra; `z`: la sua quota, una per tutti o una per punto."""
    n, z = len(points), z if isinstance(z, (list, tuple)) else [z] * len(points)
    top, low = ([(x, y, q + side * thick / 2) for (x, y), q in zip(points, z)] for side in (1, -1))
    return [(zone, top), (zone, low[::-1])] + [(zone, [low[i], low[(i + 1) % n], top[(i + 1) % n], top[i]]) for i in range(n)]


def round_eye(face, r):
    """L'occhio in mezzo a una faccia del muso: un anello chiaro e la pupilla, appena sollevati."""
    p = [Vector(q) for q in face]
    up, mid = (p[1] - p[0]).cross(p[2] - p[0]).normalized(), sum(p, Vector()) / len(p)
    along = (p[1] - p[0]).normalized()
    disc = lambda k, off: [tuple(mid + up * off + along * (k * math.cos(math.tau * q / 7)) + up.cross(along) * (k * math.sin(math.tau * q / 7))) for q in range(7)]
    return [('ring', disc(r, 1.2)), ('eye', disc(r * .6, 2.2))]


def whole(m, item, back, belly, plump, gold=None):
    """Un pesce intero: il dorso scuro, il fianco del colore del prodotto, il ventre chiaro, la testa con l'opercolo e l'occhio."""
    skin(m, skin=('main', .2), back=(back, .22), belly=(belly, .22), gill=(gold or back, .25), fin=(back, .4), ring=('#f4e7b0', .3), eye=('#171d20', .12))
    m.stacks = True
    w, d, h = mm(item)
    a, b, c, seg = w / 2, d * .43 * plump, h / 2, 6 if m.lod else 10
    side = lambda q: 'back' if q < 80 or q > 300 else 'belly' if 130 < q < 260 else 'skin'
    shade = lambda band, q: 'gill' if band == (1 if m.lod else 2) and 30 < q < 170 else side(q)
    plan = [(-a, .16 * b, .22 * c), (-a * .86, .52 * b, .62 * c), (-a * .585, .88 * b, .93 * c), (-a * .55, .90 * b, .95 * c), (-a * .20, b, c), (a * .34, .66 * b, .68 * c), (a * .72, .20 * b, .24 * c)]
    faces = body([plan[k] for k in ((0, 2, 3, 4, 6) if m.lod else range(7))], seg, shade)
    tail = plate([(a * .70, -.19 * b), (a, -d * .47), (a * .87, 0), (a, d * .47), (a * .70, .19 * b)], .24 * c, 3.4, 'fin')
    faces += tail[:2] if m.lod else tail
    if not m.lod:
        faces += plate([(-a * .30, .93 * b), (a * .30, .66 * b), (a * .22, d * .40), (-a * .16, d / 2)], c, 3.4, 'fin')
        faces += plate([(a * .06, -.84 * b), (a * .02, -d * .47), (a * .20, -d / 2), (a * .34, -.60 * b)], .8 * c, 3.4, 'fin')
        faces += plate([(-a * .50, -.10 * b), (-a * .44, -.52 * b), (-a * .06, -.66 * b), (-a * .14, -.30 * b)], [1.96 * c, 1.90 * c, 1.90 * c, 1.985 * c], 2.6, 'fin')
        faces += round_eye(faces[seg + 2][1], .062 * d)
    soft(m, faces)
    settle(m, item)


def fish(m, item):
    """Un branzino, e chi non ha un disegno suo: lungo e snello."""
    whole(m, item, '#47555d', '#eef3f2', .86)


def sea_bream(m, item):
    """Un'orata: più alta, con la fascia d'oro sulla testa."""
    whole(m, item, '#6c7d87', '#f6f8f5', 1, gold='#e3ab34')


def salmon(m, item):
    """Un filetto di salmone con la sua pelle: la polpa rosa con le venature chiare, appena bombata."""
    skin(m, flesh=('#f4845c', .24), vein=('#fccdb4', .3), hide=('#8d9aa1', .25))
    m.stacks = True
    w, d, h = mm(item)
    a, b, seg = w / 2, d / 2, 3 if m.lod else 11
    wide = lambda t: 1 - .55 * max(0, t - .52) ** 1.25 / .48 ** 1.25 - .22 * max(0, .14 - t) / .14
    tall = lambda t: h * (1 - .50 * max(0, t - .35) / .65 - .12 * max(0, .2 - t) / .2)
    cuts = [0, .30, .36, .68, .74, 1] if m.lod else [0, .025, .16, .185, .32, .345, .48, .505, .64, .665, .80, .825, 1]
    rings = []
    for t in cuts:
        x, y, z = -a + w * t, b * wide(t), tall(t)
        bow = 9 if 0 < t < 1 else 0                                         # le venature sono a V, con la punta verso la testa
        ring = [(x, -y, 0), (x, -y, z * .34), (x + bow, -y * .86, z * .80), (x - bow, 0, z), (x + bow, y * .86, z * .80), (x, y, z * .34), (x, y, 0)]
        rings.append([ring[k] for k in ((0, 1, 3, 5, 6) if m.lod else range(7))][::-1])      # visti dalla testa, in senso antiorario
    last = len(rings[0]) - 2
    vein = lambda band, k: 'hide' if k in (0, last) else 'vein' if band % 2 == m.lod else 'flesh'
    faces = loft(rings, vein, close=False)
    faces += [('flesh', rings[0][::-1]), ('flesh', rings[-1])]
    soft(m, faces, 50)
    settle(m, item)


def seafood(m, item):
    """Un mucchietto qualsiasi di mare: quello dei calamari."""
    squid(m, item)


def squid(m, item):
    """Tre calamari uno accanto all'altro: il mantello bianco rosato, le due alette in punta e i tentacoli."""
    skin(m, skin=('main', .22), blush=('#eebfb9', .24), eye=('#20272a', .2))
    m.stacks = True
    w, d, h = mm(item)
    for y, lift, turn in ((-.27, 0, 3), (.27, 0, -3), (0, .36, 2)):
        since, faces, seg, r = len(m.v), [], 3 if m.lod else 6, h * .30
        ring = lambda x, k: [(x, y * d + r * k * math.cos(math.tau * (q + .5) / seg), lift * h + r * (.96 + k * math.sin(math.tau * (q + .5) / seg))) for q in range(seg)]
        plan = [(-w * .48, .12), (-w * .20, .82), (w * .16, .94), (w * .20, .62)] if not m.lod else [(-w * .48, .2), (w * .14, .95)]
        rings = [ring(x, k) for x, k in plan]
        faces += loft(rings, lambda band, q: 'blush' if band == 2 and not m.lod else 'skin') + [('skin', rings[0][::-1]), ('blush' if not m.lod else 'skin', rings[-1])]
        z = lift * h + r
        if not m.lod:
            faces += plate([(-w * .47, y * d), (-w * .24, y * d - r * 1.9), (-w * .14, y * d), (-w * .24, y * d + r * 1.9)], z + r * .25, 3, 'blush')
            for k in (-1, 0, 1):
                arm = [[(x, y * d + k * r * (.42 + spread) + e * math.cos(math.tau * (q + .5) / 3), z - r * .2 + up + e * math.sin(math.tau * (q + .5) / 3)) for q in range(3)] for x, e, spread, up in ((w * .18, r * .34, 0, 0), (w * (.49 - .03 * abs(k)), r * .12, .35, -r * .55))]
                faces += loft(arm, 'blush') + [('blush', arm[-1])]
        else:
            faces += loft([ring(w * .14, .8), ring(w * .49, .2)], 'blush') + [('blush', ring(w * .49, .2))]
        soft(m, faces)
        m.tilt(since, (0, y * d * wrap.MM, 0), 0, turn)
    settle(m, item)


def mussels(m, item):
    """Un mucchio di cozze: gusci neri con il filo azzurro, qualcuna aperta con il frutto arancione."""
    skin(m, skin=('main', .2), rim=('#5d6f93', .25), meat=('#f0913a', .3), pearl=('#dfe3ee', .2))
    m.stacks = True
    w, d, h = mm(item)
    dice = random.Random(3)
    spots = [(x, y, 0) for y in (-.5, 0, .5) for x in (-.5, 0, .5) if x or y] + [(-.26, -.24, 1), (.28, -.20, 1), (0, .26, 1)] if not m.lod else [(-.5, -.5, 0), (.5, -.5, 0), (-.5, .5, 0), (.5, .5, 0)]
    long, across, high = (w * .36, d * .31, h * .52) if not m.lod else (w * .5, d * .5, h)
    shell = [(-.5, 0), (.12, -.46), (.5, -.14), (.5, .14), (.12, .46)] if not m.lod else [(-.5, 0), (.2, -.5), (.5, 0), (.2, .5)]
    for i, (x, y, up) in enumerate(spots):
        since, z0 = len(m.v), up * h * .44
        ring = lambda k, z, on=0: [((p * k + on) * long, q * k * across, z0 + z * high) for p, q in shell]
        if up:                                                              # quelle di sopra sono aperte, con il frutto dentro
            faces = loft([ring(.6, .1, .03), ring(1, .62), ring(.80, .44, .01)], lambda band, _: ('skin', 'pearl')[band]) + [('pearl', ring(.80, .44, .01))]
            faces += loft([ring(.56, .46, .05)], 'meat', (None, (long * .07, 0, z0 + high * .92)))
        else:
            faces = loft([ring(1, 0), ring(.94, .42)], 'skin')
            if m.lod and i % 3 == 0:                                        # da lontano resta una macchia arancione
                faces += loft([ring(.94, .42), ring(.56, 1)], 'pearl') + [('meat', ring(.56, 1))]
            else:
                faces += loft([ring(.94, .42)], 'rim' if i % 3 == 1 else 'skin', (None, (-long * .02, 0, z0 + high)))
        soft(m, faces, 60 if up else 100)
        m.tilt(since, (0, 0, z0 * wrap.MM), 0, dice.uniform(-20, 20) + (180 if i % 2 else 0) if not m.lod else 0)
        m.v[since:] = [(px + x * (w - long) * .96 * wrap.MM, py + y * (d - across) * .96 * wrap.MM, pz) for px, py, pz in m.v[since:]]
    settle(m, item)


# Chi ha un file suo, e non quello della sua forma: con una forma sola per tutti, mele, arance e pomodori sarebbero palline colorate.
OWN = {'apples': apples, 'mussels': mussels, 'oranges': oranges, 'salmon': salmon, 'sea-bream': sea_bream, 'tomatoes': tomatoes}
