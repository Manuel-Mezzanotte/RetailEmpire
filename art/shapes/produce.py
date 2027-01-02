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
def ball(m, item, profile, zone, seg=16, dip=.84, wave=None, far=None):
    """Un frutto tondo: (raggio, quota) in parti della metà e dell'altezza, chiuso sotto, e con la fossetta del picciolo in cima. `far`: il
    profilo da lontano, se non basta prendere il fondo, la pancia e la spalla."""
    w, _, h = mm(item)
    k, flat = w / 2, lambda _: 1
    if m.lod:
        seg, profile, dip = 7, far or [profile[0], *profile[(len(profile) - 1) // 2:][:2]], .97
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
    m.lay = 'heap'
    faces = ball(m, item, [(.42, 0), (.86, .15), (1, .46), (.90, .74), (.52, .91)], 'skin')
    soft(m, faces + stem_and_leaf(m, item, .90))
    settle(m, item)


def apples(m, item):
    """Una mela: rosso scuro in basso, più chiara verso le spalle, e gialla nella fossetta intorno al picciolo."""
    skin(m, skin=('main', .26), blush=('#b92d2a', .26), dip=('#dba83c', .4), stem=STEM, leaf=LEAF)
    m.lay = 'heap'
    paint = (lambda band, k: ('skin', 'skin', 'blush', 'dip')[band]) if m.lod else (lambda band, k: 'skin' if band < 3 else 'blush' if band < 5 else 'dip')
    faces = ball(m, item, [(.44, 0), (.82, .13), (1, .45), (.945, .70), (.74, .875), (.40, .925)], paint, 16, dip=.86, wave=lobed(16, 4, .06), far=[(.5, 0), (1, .45), (.86, .80), (.40, .925)])
    soft(m, faces + stem_and_leaf(m, item, .93))
    settle(m, item)


def oranges(m, item):
    """Un'arancia: una sfera, con il suo bottone verde in cima."""
    skin(m, skin=('main', .42), stem='#4b7a2c')
    m.lay = 'heap'
    w, _, h = mm(item)
    faces = ball(m, item, [(.40, 0), (.80, .12), (.985, .36), (.985, .62), (.78, .87), (.34, .985)], 'skin', 16, dip=.97)
    if not m.lod:
        star = [(r * math.cos(math.tau * k / 10), r * math.sin(math.tau * k / 10), h * z) for k in range(10) for r, z in (((6.6, .99), (3.2, 1))[k % 2],)]
        faces.append(('stem', star))
    soft(m, faces)
    settle(m, item)


def tomatoes(m, item):
    """Un pomodoro: appena costoluto, lucido, con la stella verde e il picciolo."""
    skin(m, skin=('main', .2), leaf=DARK_LEAF)
    m.lay = 'heap'
    w, _, h = mm(item)
    faces = ball(m, item, [(.46, 0), (.88, .15), (1, .44), (.90, .72), (.50, .885)], 'skin', 18, dip=.80, wave=lobed(18, 6, .10))
    if not m.lod:
        for k in range(5):
            faces += leaf((0, 0, .875 * h), 72 * k + 12, w * .31, w * .13, 'leaf', -.10, 3.4)
        faces += stalk([(0, 0, .82 * h), (w * .04, 0, h)], (2.2, 2.4), 'leaf')
    else:
        star = [(w * .19 * math.cos(math.tau * k / 4), w * .19 * math.sin(math.tau * k / 4), h * .985) for k in range(4)]
        faces += [('leaf', star), ('leaf', [(x, y, z - 2) for x, y, z in star[::-1]])]
    soft(m, faces)
    settle(m, item)


def moved(faces, put):
    """Le stesse facce, con ogni punto spostato da `put`: per piegare un collo, o per sdraiare una forma disegnata in piedi."""
    return [(zone, [tuple(put(Vector(p))) for p in f]) for zone, f in faces]


def pears(m, item):
    """Una pera in piedi: la pancia bassa, il collo lungo e un po' piegato, il picciolo legnoso e una foglia."""
    skin(m, skin=('main', .32), stem=STEM, leaf=DARK_LEAF)
    m.lay = 'heap'
    w, _, h = mm(item)
    top = h * .86
    if m.lod:
        faces = ball(m, item, [], 'skin', dip=.86, far=[(.55, 0), (1, .27), (.44, .66), (.30, .84)])
    else:
        faces = ball(m, item, [(.40, 0), (.80, .06), (1, .22), (.97, .36), (.72, .53), (.47, .66), (.38, .78), (.22, .855)], 'skin', 16, dip=.835)
    bent = lambda p: p + Vector((w * .16 * max(0, p.z / h - .40) ** 1.5 / .46, 0, 0))
    if m.lod:
        faces += [('stem', [(-3, -2, top - 4), (3, -2, top - 4), (2, 0, h)]), ('stem', [(3, 2, top - 4), (-3, 2, top - 4), (2, 0, h)])]
    else:
        faces += stalk([(0, 0, top - 4), (1, 0, top + 7), (5, 1, h)], (2.1, 1.9, 3.1), 'stem', 5)
    tri = leaf((2, 0, top + 4), 205, w * .44, w * .22, 'leaf', -.30, 2)
    soft(m, moved(faces + (tri[1:3] + tri[5:7] if m.lod else tri), bent))
    settle(m, item)


def lemons(m, item):
    """Un limone sdraiato di traverso: le due punte, una con il suo capezzolo, l'altra con il picciolo e una foglia."""
    skin(m, skin=('main', .36), stem=STEM, leaf=LEAF)
    m.lay = 'heap'
    w, _, h = mm(item)
    r, long, seg = h / 2, w * 1.16, 6 if m.lod else 14
    plan = [(.34, .05), (.95, .30), (.95, .66), (.30, .90)] if m.lod else [(.20, .035), (.50, .09), (.82, .22), (1, .42), (.98, .58), (.78, .77), (.44, .89), (.25, .945), (.17, .985)]
    rings = [spun(r * k, long * (t - .5), seg, 0) for k, t in plan]
    faces = loft(rings, 'skin', ((0, 0, -long * .5), (0, 0, long * .5)))
    if not m.lod:
        faces += stalk([(0, 0, -long * .46), (0, 0, -long * .53)], (3.4, 3), 'stem', 6)
    # La foglia parte dal picciolo e si appoggia sulla buccia, dalla parte che resterà in cima.
    on = lambda t, turn, out: (-r * out * math.cos(turn), r * out * math.sin(turn), long * (t - .5))
    root, left, right, rib, tip = on(0, 0, .30), on(.19, -.30, 1.06), on(.22, .44, 1.08), on(.20, .06, .99), on(.47, .30, 1.28)
    green = [[root, left, tip], [root, tip, right]] if m.lod else [[root, left, rib], [root, rib, right], [rib, left, tip], [rib, tip, right]]
    faces += [('leaf', f) for f in green] + [('leaf', [(x + .9, y, z) for x, y, z in f[::-1]]) for f in green]
    # In piedi e poi sdraiato, di traverso: così nel mucchio ognuno è girato a modo suo.
    down = Matrix.Rotation(math.radians(45), 3, 'Z') @ Matrix.Rotation(math.radians(84), 3, 'Y')
    soft(m, moved(faces, lambda p: down @ p))
    settle(m, item)


def kiwis(m, item):
    """Un kiwi con la cima tagliata: la buccia marrone e, sul taglio, il verde vivo, il cuore chiaro e i semi neri. Intero, da lontano
    sembrerebbe una patata; nel mucchio ognuno guarda da una parte, così se ne vedono di interi e di tagliati."""
    skin(m, skin=('main', .85), edge=('#a7c95a', .5), flesh=('#7dbb2e', .3), heart=('#eef0c4', .4), seed='#20261c')
    m.lay = 'heap'
    w, _, h = mm(item)
    r, long, seg, cut = w * .46, w * 1.06, 7 if m.lod else 14, .70
    plan = [(.45, .03), (1, .45), (.90, cut)] if m.lod else [(.30, .015), (.66, .09), (.92, .25), (1, .45), (.97, .60), (.90, cut)]
    rings = [spun(r * k, long * t, seg, 0) for k, t in plan]
    flat = lambda k, up=0: spun(r * k, long * cut + up, seg, 0)
    faces = loft(rings, 'skin', ((0, 0, 0), None))
    if m.lod:
        faces += loft([rings[-1], flat(.76)], 'edge') + [('flesh', flat(.76)), ('heart', [(x, y, z + 1.2) for x, y, z in flat(.34)[::2]])]
    else:
        faces += loft([rings[-1], flat(.82, .6), flat(.34, .6)], lambda band, k: ('edge', 'flesh')[band]) + [('heart', flat(.34, .6))]
        for k in range(12):
            a, near, far = math.tau * (k + .5) / 12, r * .43, r * (.60 if k % 2 else .56)
            out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)) * r * .055
            mid, up = (near + far) / 2, Vector((0, 0, long * cut + 1.4))
            faces.append(('seed', [tuple(out * near + up), tuple(out * mid * 1.06 - side + up)[:3], tuple(out * far + up), tuple(out * mid * 1.06 + side + up)]))
    lean = Matrix.Rotation(math.radians(38), 3, 'X')
    soft(m, moved(faces, lambda p: lean @ p), 50)
    settle(m, item)


def large_produce(m, item):
    """Un'anguria: coricata, con le strisce chiare e mosse che vanno da una punta all'altra, e il mozzicone del gambo."""
    skin(m, skin=('main', .22), pale=('#a9d65c', .24), stem='#7a6b4a')
    m.lay = 'heap'
    w, _, h = mm(item)
    r, many = w / 2, 5 if m.lod else 9
    plan = [(.66, .12), (1, .5), (.66, .88)] if m.lod else [(.36, .035), (.66, .125), (.87, .255), (.98, .41), (.98, .59), (.87, .745), (.66, .875), (.36, .965)]
    rings = []
    for i, (k, t) in enumerate(plan):                                       # le strisce chiare sono strette, e a ogni giro si spostano e si allargano
        push, grow = (0, .62) if m.lod else ((.10, .54), (-.06, .66), (.04, .58), (-.10, .68))[i % 4]
        rings.append([(r * k * math.cos(a), r * k * math.sin(a), w * (t - .5)) for q in range(many) for a in (math.tau * (q + push) / many, math.tau * (q + push + grow) / many)])
    faces = loft(rings, lambda band, k: 'pale' if k % 2 else 'skin', ((0, 0, -w / 2), (0, 0, w / 2)))
    if not m.lod:
        faces += stalk([(0, 0, w * .48), (3, 2, w * .53), (12, 5, w * .57)], (6, 4.5, 5.5), 'stem', 5)
    down = Matrix.Rotation(math.radians(66), 3, 'Y')
    soft(m, moved(faces, lambda p: down @ p))
    settle(m, item)


def melons(m, item):
    """Un melone retato: tondo, gli spicchi beige, i solchi verdi fra uno e l'altro, e il picciolo, un po' girato verso chi guarda."""
    skin(m, skin=('main', .6), groove=('#8aa552', .6), stem='#66604a')
    m.lay = 'heap'
    w, _, h = mm(item)
    r, lobes = w / 2, 5 if m.lod else 9
    plan = [(.62, .10), (1, .48), (.62, .88)] if m.lod else [(.36, .025), (.72, .13), (.95, .33), (.99, .56), (.84, .78), (.50, .94)]
    rings = [[(r * k * deep * math.cos(a), r * k * deep * math.sin(a), h * t) for q in range(lobes) for off, deep in (((0, 1), (.26, 1)) if m.lod else ((0, .97), (.20, .97), (.60, 1.01)))
              for a in (math.tau * (q + off) / lobes,)] for k, t in plan]
    faces = loft(rings, lambda band, k: 'groove' if k % (2 if m.lod else 3) == 0 else 'skin', ((0, 0, 0), (0, 0, h * (1 if m.lod else .975))))
    if not m.lod:
        faces += stalk([(0, 0, h * .95), (2, 0, h * 1.03), (9, 2, h * 1.09)], (7, 5, 6), 'stem', 5)
    lean = Matrix.Rotation(math.radians(28), 3, 'X')
    soft(m, moved(faces, lambda p: lean @ p), 60)
    settle(m, item)


def grapes(m, item):
    """Un grappolo sdraiato: largo dove c'è il raspo, a punta verso chi guarda, gli acini uno accanto all'altro e una foglia di vite."""
    skin(m, skin=('main', .26), deep=('#5f3596', .26), stem='#6e6350', leaf=LEAF)
    m.lay = 'heap'
    w, d, h = mm(item)
    r, seg = 18.5, 5 if m.lod else 4
    body = ((-.86, .16), (.10, .94), (.52, .62)) if not m.lod else ((-.60, .46), (.42, .84))            # il mezzo del grappolo, che si vede appena fra gli acini
    rings = [[(w / 2 * k * math.sin(math.tau * q / seg), d / 2 * y, h * (.34 + .38 * min(1, k * 1.1) * math.cos(math.tau * q / seg))) for q in range(seg)] for y, k in body]
    faces = loft(rings, 'skin' if m.lod else 'deep', ((0, -d * .46, h * .28), None) if m.lod else (None, None)) + [('deep', rings[-1])] + ([] if m.lod else [('deep', rings[0][::-1])])

    def berry(x, y, z, size, zone, n, turn, under=False):
        """Un acino: la mezza sfera che si vede, e poco più. Chi sporge dal grappolo è chiuso anche sotto, se no il sole ci passa (M32)."""
        rim = lambda k, up: [(x + size * k * math.cos(math.tau * (q + turn) / n), y + size * k * math.sin(math.tau * (q + turn) / n), z + size * up) for q in range(n)]
        rims = [rim(.9, 0)] if m.lod else [rim(1, -.25), rim(.80, .56)]
        return loft(rims, zone, (None, (x, y, z + size))) + ([(zone, rims[0][::-1])] if under else [])
    above = [(y, n, (k - (n - 1) / 2)) for y, n in ((-.82, 1), (-.55, 2), (-.26, 3), (.04, 4), (.33, 3)) for k in range(n)]
    sides = [(-.38, 1.25), (-.02, 1.90), (.34, 1.86)]
    if m.lod:
        for k, (y, x, up) in enumerate(((-.78, 0, .5), (-.36, -.8, .9), (-.28, .8, .9), (.08, 0, 1), (.10, -1.5, .7), (.16, 1.5, .7))):
            faces += berry(x * r * 1.9, d / 2 * y, (h - r * 1.5) * up, r * 1.5, 'skin' if k in (1, 5) else 'deep', 4, .5, True)
        green = [(-44, d * .16, h * .80), (4, d * .10, h * .96), (8, d * .36, h * .66), (-34, d * .36, h * .50)]
        faces += [('leaf', green), ('leaf', [(x, y, z - 2) for x, y, z in green[::-1]])]
    else:
        for i, (y, n, x) in enumerate(above):
            faces += berry(x * r * 1.86 + (i % 3 - 1) * 1.2, d / 2 * y, (h - r) * (1 - .075 * x * x - (.28 if y < -.8 else .10 if y < -.5 else .06 if y > .3 else 0)), r, 'deep' if i in (1, 5, 7, 11) else 'skin', 6, i * .31, i < 3)
        for i, (y, x) in enumerate(sides):
            for s in (-1, 1):
                faces += berry(s * x * r * 1.46, d / 2 * y + s * 3, h * .26, r, 'skin' if (i + s) % 3 else 'deep', 5, i * .3 + s, True)
        faces += stalk([(0, d * .20, h * .40), (4, d * .5, h * .56)], (5, 4.2), 'stem')
        # La foglia di vite, appoggiata sugli acini di dietro: cinque punte, quella di mezzo più lunga.
        mid, edge = Vector((-w * .20, d * .26, h * .93)), []
        for q, far in enumerate((40, 19, 34, 17, 27, 27, 17, 34, 19)):
            g = math.radians(200 + 40 * q)
            edge.append(mid + Vector((far * math.cos(g), far * math.sin(g), -far * (.42 if math.sin(g) > .2 else .10))))
        faces += [('leaf', [tuple(mid), tuple(edge[q]), tuple(edge[(q + 1) % 9])]) for q in range(9)] + [('leaf', [tuple(p - Vector((0, 0, 1))) for p in edge[::-1]])]
    soft(m, faces, 100)
    settle(m, item)


def bananas(m, item):
    """Un casco di banane, sdraiato con la pancia in su: partono tutte dallo stesso gambo."""
    skin(m, skin=('main', .38), tip=STEM, stem='#a8a03a')
    m.lay = 'heap'
    w, d, h = mm(item)
    many, seg, last, faces = 3 if m.lod else 4, 3 if m.lod else 6, 3 if m.lod else 6, []
    for i in range(many):
        f, rings = i / (many - 1) - .5, []                                  # da davanti a dietro
        spot = lambda t: Vector((-w / 2 + 8 + (w - 16) * t * (1 - .10 * abs(f)), f * (14 + (d - 46) * math.sin(min(t, .75) / .75 * math.pi / 2)),
                                 15 + (h - 33) * math.sin(math.pi * (.14 + .84 * t)) * (1 - .16 * abs(f))))
        for k in range(last + 1):
            t = k / last
            way = (spot(min(1, t + .04)) - spot(max(0, t - .04))).normalized()
            across = Vector((0, 0, 1)).cross(way).normalized()
            r = (10, 21, 20, 3)[k] if m.lod else (7.5, 14.5, 19.5, 21, 19.5, 13, 6)[k]
            rings.append([tuple(spot(t) + across * (r * math.cos(math.tau * q / seg)) + way.cross(across) * (r * math.sin(math.tau * q / seg))) for q in range(seg)])
        end = [tuple(Vector(q) + (spot(1) - spot(.95)).normalized() * 5) for q in rings[-1]]
        faces += loft(rings, 'skin') + (loft([rings[-1], end], 'tip') + [('tip', end)] if not m.lod else [])
    # Il gambo, tagliato di netto: un moncone tondo da cui partono tutte.
    knob = [[(-w / 2 + x, r * 1.25 * math.cos(math.tau * q / (3 if m.lod else 8)), z + r * math.sin(math.tau * q / (3 if m.lod else 8))) for q in range(3 if m.lod else 8)][::-1] for x, r, z in ((0, 9, 22), (16, 15, 27))]
    soft(m, faces + loft(knob[::-1], 'stem') + ([('stem', knob[0])] if not m.lod else []), 130 if m.lod else 85)
    settle(m, item)


def punnet(m, item):
    """Un cestino di cartone pieno di fragole, una sull'altra."""
    skin(m, skin=('main', .22), leaf='#4c8a34', tray=('#b9c98a', .8), rim=('#dbe6b4', .8), seed='#f6cf6a')
    m.lay = 'layers'
    w, d, h = mm(item)
    a, b, high = w / 2, d / 2, h * .56
    ring = lambda k, z, r=13: [(x, y, z) for sx, sy in ((1, -1), (1, 1), (-1, 1), (-1, -1)) for x, y in ([(sx * (a - k - r), sy * (b - k)), (sx * (a - k), sy * (b - k - r))][::1 if sx * sy < 0 else -1])]
    if m.lod:
        square = lambda k, z: [(-a + k, -b + k, z), (a - k, -b + k, z), (a - k, b - k, z), (-a + k, b - k, z)]
        faces = loft([square(8, 0), square(0, high)], 'tray') + loft([square(0, high), square(9, high - 4)], 'rim') + [('skin', square(9, high - 4))]
        for k, (x, y) in enumerate(((-50, -18), (2, -20), (50, -16), (-50, 20), (-2, 18), (48, 22))):
            foot = [(x + 25 * math.cos(math.tau * q / 5 + k), y + 21 * math.sin(math.tau * q / 5 + k), high - 2) for q in range(5)]
            faces += [('skin', [foot[q], foot[(q + 1) % 5], (x, y, h)]) for q in range(5)]
            faces += [('leaf', [(x - 9, y - 8, h - 1), (x + 10, y - 3, h + 1), (x - 2, y + 9, h + 2)])] if k % 3 else []
        soft(m, faces, 85)
        settle(m, item)
        return
    faces = loft([ring(8, 0), ring(0, high)], 'tray') + loft([ring(0, high), ring(4.5, high + 1.5), ring(7, high - 9)], lambda band, k: ('rim', 'tray')[band]) + [('skin', ring(7, high - 9))]
    dice = random.Random(4)
    spots = [(-56, -20, 0), (0, -24, 1), (56, -20, 0), (-54, 24, 1), (2, 25, 0), (55, 25, 1), (-28, 1, 15), (28, 3, 15)]
    for k, (x, y, up) in enumerate(spots):
        faces += strawberry((x + dice.uniform(-3, 3), y + dice.uniform(-2, 2), high + 1 + up), dice.uniform(-50, 50) + 180 * (k % 2), dice.uniform(58, 92))
    soft(m, faces, 100)
    settle(m, item)


def strawberry(at, spin, lean):
    """Una fragola girata e sdraiata: la punta tonda da una parte, il ciuffo dall'altra e, sopra, qualche semino."""
    turn = Matrix.Rotation(math.radians(spin), 3, 'Z') @ Matrix.Rotation(math.radians(lean), 3, 'Y')
    put = lambda p: tuple(Vector(at) + turn @ Vector(p))
    rings = [[put(p) for p in spun(r, z, 6, 0)] for r, z in ((13, -15), (20, 2), (14.5, 16))]
    star = [put((r * math.cos(math.tau * k / 8), r * math.sin(math.tau * k / 8), z)) for k in range(8) for r, z in (((19, 16.5), (8, 20))[k % 2],)]
    faces = loft(rings, 'skin', (put((0, 0, -29)), None)) + [('skin', rings[-1]), ('leaf', star)]
    spots = []
    for r, z, shift in ((17.4, -4, 0), (19.2, 7, .5), (13, -14, .5)):
        for k in range(7):
            a = math.tau * (k + shift) / 7
            out = turn @ Vector((math.cos(a), math.sin(a), -.35)).normalized()
            spots.append((out.z, r, z, a, out))
    for _, r, z, a, out in sorted(spots, key=lambda q: -q[0])[:3]:          # solo dove si vedono
        mid, side = Vector(put((r * math.cos(a), r * math.sin(a), z))) + out * 1.1, out.cross(turn @ Vector((0, 0, 1))).normalized()
        long = side.cross(out)
        faces.append(('seed', [tuple(mid + side * u * 1.5 + long * v * 2.4) for u, v in ((1, .6), (0, -1), (-1, .6))]))
    return faces


# ---------------------------------------------------------------- verdura
def leafy(m, item):
    """Un cespo di lattuga: tre giri di foglie aperte, con il bordo mosso, sempre più chiare verso il mezzo, e il cuore appena incavato."""
    skin(m, skin=('main', .5), leaf=('#5f9f2f', .5), heart=('#cfe98a', .5), root='#f3efd8')
    m.lay = 'heap'
    w, d, h = mm(item)
    seg, k = 6 if m.lod else 20, w / 2

    def ring(r, z, curl=0, shift=0):
        """Un giro. `curl`: quanto il bordo è mosso. Le onde sono di due misure, così nessuna foglia è uguale all'altra."""
        wave = lambda q, s: curl * (math.cos(math.tau * (4 * q + shift + s) / seg) + .55 * math.cos(math.tau * (7 * q + 3 * shift - s) / seg))
        return [(x, y * d / w, q) for x, y, q in spun(r * k, z * h, seg, 0, lambda q: 1 + .045 * wave(q, 0), lambda q: .045 * h * wave(q, 6))]
    if m.lod:
        rings, names = [ring(.40, 0), ring(.92, .26), ring(1, .62), ring(.74, .64), ring(.56, .92)], ('leaf', 'leaf', 'skin', 'heart')
        soft(m, loft(rings, lambda band, _: names[min(band, 3)], (None, (0, 0, h))) + [('root', rings[0][::-1])], 75)
        settle(m, item)
        return
    plan = [('root', ring(.36, 0)), ('leaf', ring(.86, .18)), ('leaf', ring(1, .56, .8)), ('skin', ring(.80, .48, .4)), ('skin', ring(.82, .82, .9, 5)),
            ('heart', ring(.60, .70, .4)), ('heart', ring(.52, .96, .9, 9)), ('heart', ring(.30, .84, .5, 3))]
    rings = [q for _, q in plan]
    faces = loft(rings, lambda band, _: plan[min(band + 1, len(plan) - 1)][0], (None, (0, 0, .82 * h)))
    soft(m, faces + [('root', rings[0][::-1])], 75)
    settle(m, item)


def potatoes(m, item):
    """Una patata: lunga e storta, opaca, coricata di traverso, con gli occhi scuri nella buccia."""
    skin(m, skin=('main', .9), eye=('#8f6c44', .9))
    m.lay = 'heap'
    w, _, h = mm(item)
    r, long, seg = h / 2, w * 1.12, 6 if m.lod else 14
    lump = lambda a, t: 1 + .07 * math.sin(2 * a + 5 * t) + .05 * math.sin(3 * a - 9 * t + 1)
    spot = lambda a, t, out=1: (r * out * size(t) * lump(a, t) * math.cos(a) + r * .22 * math.sin(3.2 * t), r * out * 1.08 * size(t) * lump(a, t) * math.sin(a), long * (t - .5))
    size = lambda t: (max(0, 1 - abs(2 * t - 1) ** 2.6)) ** .5
    faces = loft([[spot(math.tau * k / seg, t) for k in range(seg)] for t in ((.10, .5, .90) if m.lod else (.035, .13, .30, .50, .70, .87, .965))], 'skin', (spot(0, 0), spot(0, 1)))
    for a, t in ((2.6, .24), (3.5, .40), (2.9, .62), (3.9, .76), (4.3, .55)):
        faces.append(('eye', [spot(a + x * .17, t + y * .032, 1.02) for x, y in ((-1, 0), (0, 1), (1, 0), (0, -.6))][::-1]))
    down = Matrix.Rotation(math.radians(45), 3, 'Z') @ Matrix.Rotation(math.radians(88), 3, 'Y')
    soft(m, moved(faces, lambda p: down @ p))
    settle(m, item)


def onions(m, item):
    """Una cipolla rossa: schiacciata, con le righe chiare dal fondo alla punta e il collo secco color paglia."""
    skin(m, skin=('main', .25), line=('#a578cf', .25), neck=('#dbb46e', .7))
    m.lay = 'heap'
    w, _, h = mm(item)
    k, seg = w / 2, 8 if m.lod else 21
    plan = [(.34, 0), (1, .36), (.34, .76), (.16, 1)] if m.lod else [(.22, .02), (.62, .05), (.93, .20), (1, .38), (.88, .56), (.54, .70), (.25, .79), (.15, .88), (.23, 1)]
    dry = 2 if m.lod else 6
    zone = lambda band, q: 'neck' if band >= dry else 'line' if q % (4 if m.lod else 3) == 0 and band >= 0 else 'skin'
    turn = lambda q: q / seg if m.lod else (q // 3 + (0, .20, .60)[q % 3]) / 7                # le righe chiare sono più strette
    far = lambda i, q: 1.22 if i > dry and q % 3 == 1 else 1 if i <= dry or m.lod else .86
    rings = [[(k * r * far(i, q) * math.cos(math.tau * turn(q)), k * r * far(i, q) * math.sin(math.tau * turn(q)), h * z) for q in range(seg)] for i, (r, z) in enumerate(plan)]
    lean = Matrix.Rotation(math.radians(30), 3, 'X')
    soft(m, moved(loft(rings, zone) + [('skin', rings[0][::-1]), ('neck', rings[-1])], lambda p: lean @ p))
    settle(m, item)


def bell_peppers(m, item):
    """Un peperone in piedi: quattro spicchi gonfi con il solco più scuro in mezzo, più stretto in fondo, lucido, e il picciolo grosso nella conca."""
    skin(m, skin=('main', .14), groove=('#1a6330', .2), stem=('#9cc24e', .5))
    m.lay = 'heap'
    w, _, h = mm(item)
    k, seg, top = w / 2, 8 if m.lod else 20, h * (.84 if m.lod else .76)
    fat = lambda q, deep: 1 - deep * ((1, 0)[q % 2] if m.lod else (1, .30, .02, .02, .30)[q % 5])
    plan = [(.62, 0, .16), (1, .60, .16), (.62, .86, .16)] if m.lod else [(.40, .03, .30), (.68, 0, .24), (.84, .12, .22), (.93, .36, .19), (1, .62, .18), (.92, .80, .22), (.60, .87, .20), (.26, .78, 0)]
    rings = [[(k * r * fat(q, deep) * math.cos(math.tau * q / seg), k * r * fat(q, deep) * math.sin(math.tau * q / seg), h * z) for q in range(seg)] for r, z, deep in plan]
    faces = loft(rings, lambda band, q: 'groove' if band < len(plan) - 2 and (q % 4 in (0, 3) if m.lod else q % 5 in (0, 4) and band > 1) else 'skin') + [('skin', rings[0][::-1]), ('skin', rings[-1])]
    faces += stalk([(0, 0, top), (w * .05, 0, h)], (w * .10, w * .08), 'stem') if m.lod else stalk([(0, 0, top), (0, 0, top + 4), (1, 0, h * .90), (w * .09, 2, h)], (w * .16, w * .12, w * .06, w * .08), 'stem', 6)
    lean = Matrix.Rotation(math.radians(-9), 3, 'X')
    soft(m, moved(faces, lambda p: lean @ p), 75)
    settle(m, item)


def eggplants(m, item):
    """Una melanzana coricata: la pancia dietro, lucida, e davanti il cappuccio verde a punte con il suo gambo."""
    skin(m, skin=('main', .1), deep=('#4d2a78', .1), cap=('#4f8f3a', .6))
    m.lay = 'heap'
    w, d, h = mm(item)
    seg = 7 if m.lod else 16
    ring = lambda r, t: [(r * w / 2 * math.cos(math.tau * (q + .5) / seg), d / 2 - t * d, h / 2 + r * h / 2 * math.sin(math.tau * (q + .5) / seg)) for q in range(seg)]
    plan = [(.60, .05), (1, .32), (.30, .86)] if m.lod else [(.34, .01), (.72, .055), (.95, .17), (1, .32), (.90, .50), (.70, .68), (.56, .82)]
    low = lambda band, q: 'deep' if math.sin(math.tau * (q + 1) / seg) < -.30 else 'skin'
    faces = loft([ring(*p) for p in plan], low, ((0, d / 2, h / 2), None))
    if m.lod:
        cap = [ring(.78, .70), ring(.26, .97)]
        faces += loft(cap, 'cap') + [('cap', cap[1])]
    else:                                                                   # le punte del cappuccio tornano indietro sulla buccia
        edge = [(x * k, y + push, h / 2 + (z - h / 2) * k) for q, (x, y, z) in enumerate(ring(.72, .78)) for k, push in ((1.0, d * .085) if q % 4 == 1 else (.93, d * .02) if q % 2 else (.90, -d * .012),)]
        cap = [edge, ring(.60, .845), ring(.24, .885), ring(.18, .94), ring(.24, 1)]
        faces += loft(cap, 'cap') + [('cap', cap[-1])]
    soft(m, faces)
    settle(m, item)


def blade(root, tip, wide, zone, cup=.16, back=True):
    """Una foglia larga a cucchiaio, dalla base alla punta, piegata sulla costa."""
    root, tip = Vector(root), Vector(tip)
    way = tip - root
    side = way.cross(Vector((0, 0, 1))).normalized() * wide / 2
    up = side.cross(way).normalized() * wide * cup
    low, high = root + way * .40, root + way * .84
    rib = [root, low - up * .6, high - up * .4, tip]
    left, right = [low - side * .95 + up, high - side * .74 + up * .8], [low + side * .95 + up, high + side * .74 + up * .8]
    top = [[rib[0], rib[1], left[0]], [rib[1], rib[2], left[1], left[0]], [rib[2], rib[3], left[1]], [rib[0], right[0], rib[1]], [rib[1], right[0], right[1], rib[2]], [rib[2], right[1], rib[3]]]
    drop = up.normalized() * .9
    return [(zone, [tuple(p) for p in f]) for f in top] + ([(zone, [tuple(p - drop) for p in f[::-1]]) for f in top] if back else [])


def spinach(m, item):
    """Un mazzo di spinaci legato: i gambi chiari raccolti verso chi guarda, e dietro le foglie scure a cucchiaio, aperte a ventaglio."""
    skin(m, skin=('main', .7), leaf=('#3b9150', .7), stem=('#a5cc72', .5), tie=('#d8483e', .6))
    m.lay = 'heap'
    w, d, h = mm(item)
    knot, n = Vector((0, -d * .24, h * .22)), 5 if m.lod else 8
    ring = lambda y, k, z: [(w * k * math.sin(math.tau * q / n), y, z + w * k * .8 * math.cos(math.tau * q / n)) for q in range(n)]
    bunch = [ring(-d * .5, .15, h * .17), ring(-d * .27, .075, h * .20), ring(-d * .20, .075, h * .21), ring(-d * .02, .16, h * .26)]
    faces = loft(bunch[:1] + bunch[-1:] if m.lod else bunch, 'stem' if m.lod else lambda band, q: 'tie' if band == 1 else 'stem') + [('stem', bunch[0][::-1]), ('skin', bunch[-1])]
    fan = [(-64, .05, 1, 0), (64, .05, 1, 1), (-38, .10, 1.06, 1), (38, .12, 1.06, 0), (0, .10, 1.1, 0), (-52, .42, .95, 1), (50, .40, .95, 0), (-22, .50, 1.06, 0), (20, .46, 1.08, 1), (-34, .86, .80, 0), (32, .88, .80, 0), (2, .98, .86, 1)]
    for way, rise, far, light in [fan[k] for k in (0, 1, 7, 8, 11)] if m.lod else fan:
        a = math.radians(way)
        out = Vector((math.sin(a) * w * .58, math.cos(a) * d * .80, rise * h * .80)) * far
        leaf_ = blade(knot + out * .22 + Vector((0, 0, 2)), knot + out, w * .44, 'leaf' if light else 'skin')
        if m.lod:                                                           # da lontano un rombo piegato
            root, tip, side = knot + out * .1, knot + out, Vector((math.cos(a), -math.sin(a), 0)) * w * .22
            mid = knot + out * .62 + Vector((0, 0, h * .10))
            top = [[root, mid + side, tip], [root, tip, mid - side]]
            leaf_ = [('leaf' if light else 'skin', [tuple(p) for p in f]) for f in top] + [('leaf' if light else 'skin', [tuple(p - Vector((0, 0, 2))) for p in f[::-1]]) for f in top]
        faces += leaf_
    soft(m, faces, 60)
    settle(m, item)


def broccoli(m, item):
    """Un broccolo coricato, con il gambo tagliato verso chi guarda: la testa è fatta di cimette, chiare e scure."""
    skin(m, skin=('main', .85), light=('#4f9f4a', .85), stem=('#a9c977', .6), cut=('#dbe7b4', .7))
    m.lay = 'heap'
    r, seg = 60, 5 if m.lod else 9
    plan = [(.36, -62), (.40, -8)] if m.lod else [(.34, -62), (.30, -30), (.46, -8)]
    trunk = [spun(r * k, z, seg, .5) for k, z in plan]
    faces = loft(trunk, 'stem') + [('cut', trunk[0][::-1])]
    if m.lod:                                                               # da lontano la testa è una cupola sola, a spicchi chiari e scuri
        dome = [spun(r * k, z, 8, shift, lambda q: 1 + .10 * (-1) ** q, lambda q: 5 * (-1) ** q) for k, z, shift in ((.55, -14, 0), (1.08, 14, 0), (.66, 48, .5))]
        faces += loft(dome, lambda band, q: 'light' if (q + band) % 3 == 0 else 'skin', (None, (0, 0, 68))) + [('skin', dome[0][::-1])]
    else:
        faces += loft([spun(r * k, z, seg, 0) for k, z in ((.46, -12), (.90, 12), (.60, 48))], 'skin', (None, (0, 0, 60)))
    rows = () if m.lod else ((1, 0, 54, 28, 0), (5, 37, 40, 27, .2), (9, 58, 12, 24, .5))
    for n, far, z, size, shift in rows:
        for q in range(n):
            a = math.tau * (q + shift) / n
            way = Vector((math.cos(a) * far, math.sin(a) * far, z + 6)).normalized() if far else Vector((0, 0, 1))
            x = way.cross(Vector((0, 0, 1)) if far else Vector((0, 1, 0))).normalized()
            y, at = way.cross(x), Vector((math.cos(a) * far, math.sin(a) * far, z))
            around = lambda c, up: [tuple(at + (x * math.cos(math.tau * i / 6 + q) + y * math.sin(math.tau * i / 6 + q)) * size * c + way * size * up) for i in range(6)]
            rims = [around(.92, -.25), around(.84, .42)]
            tint = 'light' if (q + n) % 3 == 0 else 'skin'
            faces += loft(rims, tint, (None, tuple(at + way * size * .92))) + ([(tint, rims[0][::-1])] if far > 41 else [])
    down = Matrix.Rotation(math.radians(-62), 3, 'X')
    soft(m, moved(faces, lambda p: down @ p), 75)
    settle(m, item)


def spindle(m, item, plan, cut, seg=10):
    """Un ortaggio lungo, coricato con il gambo verso chi guarda: la sagoma (raggio, a che punto) dal fondo al gambo, e poi il gambo."""
    m.lay = 'heap'
    w, d, h = mm(item)
    seg = 5 if m.lod else seg
    ring = lambda r, t: [(r * w / 2 * math.cos(math.tau * q / seg), d / 2 - t * d, h / 2 + r * h / 2 * math.sin(math.tau * q / seg)) for q in range(seg)]
    return loft([ring(*p) for p in plan], 'skin', ((0, d / 2, h / 2), None)) + loft([ring(*p) for p in cut], 'stem') + [('stem', ring(*cut[-1]))]


def long_produce(m, item):
    """Una zucchina coricata, con il gambo tagliato, e chi non ha un disegno suo."""
    skin(m, skin=('main', .28), stem='#b9cc78')
    plan, cut = (((.74, .05), (1, .40), (.66, .88)), ((.66, .88), (.56, 1))) if m.lod else (((.52, .012), (.84, .06), (.98, .22), (1, .45), (.84, .72), (.66, .88)), ((.66, .88), (.50, .925), (.60, 1)))
    soft(m, spindle(m, item, plan, cut))
    settle(m, item)


def carrots(m, item):
    """Una carota coricata: la punta dietro, le spalle larghe davanti e un mozzicone di ciuffo verde."""
    skin(m, skin=('main', .4), stem='#5f9a3c')
    plan, cut = (((.30, .05), (.72, .45), (1, .88), (.5, .94)), ((.5, .94), (.30, 1))) if m.lod else (((.14, .015), (.34, .12), (.60, .36), (.82, .62), (.99, .83), (.90, .905), (.50, .935)), ((.50, .935), (.32, .94), (.40, .97), (.34, 1)))
    soft(m, spindle(m, item, plan, cut))
    settle(m, item)


# ---------------------------------------------------------------- pesce
LEAN = .36                                                                  # di quanto un pesce è inclinato verso chi guarda: quanto sale a ogni centimetro più indietro


def slab(plan, sides, lean=LEAN):
    """Un corpo sdraiato da sinistra a destra, con la faccia di sopra inclinata verso chi guarda e sotto posato in piano: così in fila si coprono come
    le tegole. plan: (x, mezza larghezza, spessore, quanto la sezione curva verso destra); sides: i gradi dei punti, dal dorso (0) al ventre (180)."""
    rings = []
    for x, tall, thick, bow in plan:
        ring = []
        for g in sides:
            c, q = math.cos(math.radians(g)), math.sin(math.radians(g))
            y, lift = tall * c, lean * (tall * c + tall)
            ring.append((x + bow * max(0, q), y, lift * (1 if g <= 180 else .12) + thick * (.5 + .5 * q)))
        rings.append(ring)
    return rings


def sheet(points, rise, zone, thick=2.4):
    """Una pinna: un foglio sottile sulla stessa pendenza del pesce. points: (x, y), in senso antiorario da sopra; `rise`: la quota in un punto (x, y)."""
    top, low = ([(x, y, rise(x, y) + side * thick / 2) for x, y in points] for side in (1, -1))
    n = len(points)
    return [(zone, top), (zone, low[::-1])] + [(zone, [low[i], low[(i + 1) % n], top[(i + 1) % n], top[i]]) for i in range(n)]


def eye(at, r, up):
    """L'occhio: un anello chiaro e la pupilla, appena sollevati sulla guancia."""
    up = Vector(up).normalized()
    along = Vector((1, 0, 0)) - up * up.x
    along.normalize()
    disc = lambda k, off: [tuple(Vector(at) + up * off + along * (k * math.cos(math.tau * q / 8)) + up.cross(along) * (k * math.sin(math.tau * q / 8))) for q in range(8)]
    return [('ring', disc(r, .9)), ('eye', disc(r * .62, 1.7))]


def whole(m, item, back, belly, plump, gold=None):
    """Un pesce intero: il dorso scuro, il fianco del colore del prodotto, il ventre chiaro, la testa con l'opercolo e l'occhio."""
    skin(m, skin=('main', .16), back=(back, .2), belly=(belly, .2), gill=(gold or back, .25), fin=(back, .4), ring=('#f4e7b0', .3), eye=('#171d20', .12))
    m.lay = 'tiles'
    w, d, h = mm(item)
    a, b, thick = w / 2, d * .43 * plump, h * .62
    sides = (0, 60, 120, 180, 270) if m.lod else (0, 24, 48, 74, 102, 132, 180, 270)
    zone = lambda g: 'back' if g < 47 or g > 265 else 'belly' if 101 < g <= 180 else 'skin'
    plan = [(-a, .07, .20), (-a * .95, .30, .46), (-a * .82, .60, .74), (-a * .64, .84, .92), (-a * .59, .88, .95), (-a * .30, 1, 1), (0, .97, .97), (a * .32, .73, .76), (a * .60, .40, .46), (a * .80, .20, .24)]
    bow = [0, 0, 0, a * .07, a * .07, 0, 0, 0, 0, 0]
    keep = (0, 3, 4, 6, 9) if m.lod else range(10)
    rings = slab([(plan[k][0], plan[k][1] * b, plan[k][2] * thick, bow[k]) for k in keep], sides)
    faces = loft(rings, lambda band, q: 'gill' if band == (1 if m.lod else 3) and (q < 3 if m.lod else 0 < q < 5) else zone(sides[q])) + [('back', rings[0][::-1])]
    flat = lambda x, y: LEAN * (y + b) + 3
    tail = [(a * .76, -.17 * b), (a * .90, -d * .34), (a, -d * .5), (a * .93, -d * .12), (a * .92, d * .10), (a, d * .5), (a * .89, d * .34), (a * .76, .17 * b)]
    tail = sheet(tail if not m.lod else [tail[k] for k in (0, 2, 4, 5, 7)], flat, 'fin')
    faces += tail[:2] if m.lod else tail
    if not m.lod:
        faces += sheet([(-a * .34, .90 * b), (a * .34, .62 * b), (a * .30, .46 * d), (a * .05, .44 * d), (-a * .18, .5 * d)], lambda x, y: flat(x, y) + thick * .30, 'fin')
        faces += sheet([(a * .10, -.80 * b), (a * .12, -d * .47), (a * .26, -d * .5), (a * .38, -.56 * b)], flat, 'fin')[:-1]
        top = lambda x, y: LEAN * (y + b) + thick * (.5 + .5 * math.sqrt(max(0, 1 - (y / b) ** 2)))
        faces += sheet([(-a * .47, -.02 * b), (-a * .44, -.30 * b), (-a * .16, -.52 * b), (-a * .12, -.30 * b), (-a * .22, -.08 * b)], lambda x, y: top(x, y) + 1.6, 'fin', 1.6)[::2]
        faces += eye((-a * .80, .16 * b, LEAN * 1.16 * b + thick * .74 - .8), .060 * d, (-.20, -LEAN + .08, 1))
    soft(m, faces)
    settle(m, item)


def fish(m, item):
    """Un branzino, e chi non ha un disegno suo: lungo e snello."""
    whole(m, item, '#4a5b66', '#eef3f2', .84)


def sea_bream(m, item):
    """Un'orata: più alta, con la fascia d'oro sulla testa."""
    whole(m, item, '#6c7d87', '#f6f8f5', 1, gold='#e3ab34')


def salmon(m, item):
    """Un filetto di salmone con la sua pelle: la polpa rosa con le venature chiare ad arco, spesso dietro e sottile davanti."""
    skin(m, flesh=('#f4845c', .2), vein=('#fdd2bd', .28), hide=('#8d9aa1', .25))
    m.lay = 'tiles'
    w, d, h = mm(item)
    a, b = w / 2, d / 2
    wide = lambda t: 1 - .50 * max(0, t - .45) ** 1.6 / .55 ** 1.6 - .16 * max(0, .10 - t) ** 2 / .01
    tall = lambda t: 1 - .42 * max(0, t - .40) / .60 - .10 * max(0, .12 - t) / .12
    across = [(-1, 0), (-1, .16), (-.90, .34), (-.45, .62), (.15, .90), (.62, 1), (.90, .88), (1, .55), (1, 0)]     # da davanti a dietro: dove, e quanto è alto
    across = [across[k] for k in (0, 2, 5, 7, 8)] if m.lod else across
    cuts = [0, .28, .36, .64, .72, 1] if m.lod else [0, .05, .17, .195, .33, .355, .49, .515, .65, .675, .81, .835, 1]
    rings = []
    for i, t in enumerate(cuts):
        arch = 0 if i in (0, len(cuts) - 1) else .07 * w
        rings.append([(-a + w * t + arch * (.5 - y * y), y * b * wide(t), z * h * tall(t)) for y, z in across][::-1])
    end, many = len(across) - 2, len(cuts) - 1
    zone = lambda band, k: 'hide' if k == 0 or k == end else 'vein' if band % 2 == m.lod and band not in (0, many - 1) else 'flesh'
    faces = loft(rings, zone, close=False) + [('flesh', rings[0][::-1]), ('flesh', rings[-1])]
    soft(m, faces, 60)
    settle(m, item)


def seafood(m, item):
    """Un mucchietto qualsiasi di mare: quello dei calamari."""
    squid(m, item)


def squid(m, item):
    """Due calamari affiancati, con i tentacoli verso chi guarda: il mantello bianco rosato, le alette in punta, gli occhi."""
    skin(m, skin=('main', .18), blush=('#f0b9b4', .22), fin=('#e39c9c', .3), eye=('#20272a', .15))
    m.lay = 'tiles'
    w, d, h = mm(item)
    for s, turn in ((-1, 5), (1, -4)):
        since, seg, r = len(m.v), 4 if m.lod else 7, w * .17
        ring = lambda t, k, up=0, flat=.86: [(k * r * math.sin(-math.tau * q / seg), d * (.5 - t), up + r * flat * (1 + k * math.cos(math.tau * q / seg))) for q in range(seg)]
        plan = [(.12, .62), (.54, .95)] if m.lod else [(.04, .30), (.14, .66), (.30, .95), (.46, 1), (.60, .84)]
        rings, head = [ring(*p) for p in plan], [ring(*p) for p in ([(.54, .75), (1, .42)] if m.lod else [(.595, .60), (.66, .70), (.74, .50)])]
        faces = loft(rings, 'skin', ((0, d * .5, r * .86), None)) + loft(head, 'blush') + ([('blush', rings[-1])] if not m.lod else []) + [('blush', head[-1])]
        wing = [(0, d * .5), (-r * 1.45, d * .37), (-r * 1.30, d * .29), (0, d * .22), (r * 1.30, d * .29), (r * 1.45, d * .37)]
        rise = lambda x, y: r * (1.46 if y > d * .4 else 1.76) if abs(x) < 1 else r * 1.22
        if m.lod:
            faces += sheet([wing[k] for k in (0, 1, 3, 5)], rise, 'fin', 3)[:2]
        else:                                                               # due metà, piegate sulla schiena del mantello
            faces += sheet(wing[:4], rise, 'fin', 3)[:-1] + sheet(wing[3:] + wing[:1], rise, 'fin', 3)[:-1]
        arms = [] if m.lod else [(-1.15, .40), (-.62, .47), (0, .5), (.62, .46), (1.12, .42)]
        for side, reach in arms:
            path = [(side * r * .30, -d * .20, r * (.86 + .07 * side)), (side * r * .72, -d * (.20 + reach) / 2, r * .50), (side * r, -d * reach, r * .16)]
            arm = [[(x + e * math.cos(math.tau * q / 3 + .5), y, z + e * math.sin(math.tau * q / 3 + .5)) for q in range(3)] for (x, y, z), e in zip(path, (r * .26, r * .20, r * .10))]
            faces += loft(arm, 'blush') + [('blush', arm[-1])]
        if not m.lod:
            for side in (-1, 1):
                faces += eye((side * r * .46, -d * .165, r * 1.26), r * .20, (side * .8, 0, 1))[1:]
        soft(m, faces, 80)
        m.tilt(since, (0, 0, 0), 0, turn)
        m.v[since:] = [(x + s * w * .25 * wrap.MM, y, z) for x, y, z in m.v[since:]]
    settle(m, item)


def mussels(m, item):
    """Una manciata di cozze: gusci a goccia, lucidi e blu scuro, qualcuno aperto con il frutto arancione."""
    skin(m, skin=('#263149', .1), edge=('#55678f', .14), meat=('#f0913a', .28), pearl=('#c6d1e8', .16))
    m.lay = 'tiles'
    w, d, h = mm(item)
    half = [(-.50, 0), (-.34, -.19), (-.08, -.36), (.20, -.43), (.42, -.28), (.50, 0)]                            # mezzo guscio visto da sopra: la punta a sinistra
    drop = half + [(p, -q) for p, q in half[-2:0:-1]]
    long, across = (w * .62, d * .36) if m.lod else (w * .50, d * .22)
    for x, y, up, spin, lean, gape in [MUSSELS[k] for k in (1, 2, 4, 5, 9)] if m.lod else MUSSELS:
        since, which = len(m.v), [drop[k] for k in (0, 3, 5, 7)] if m.lod else drop if spin % 2 == 0 and not gape else [q for k, q in enumerate(drop) if k not in (2, 8)]
        ring = lambda k, z, on=0: [((p * k + on) * long, q * k * across, z * across) for p, q in which]
        if m.lod:
            faces = loft([ring(1, 0), ring(.8, .5)], lambda band, q: 'edge' if q == 3 else 'skin') + [('meat' if gape else 'skin', ring(.8, .5)), ('skin', ring(1, 0)[::-1])]
        elif gape:
            cup = [ring(1, .20), ring(.84, .26)]
            faces = loft(cup, 'pearl') + [('skin', cup[0][::-1]), ('pearl', cup[-1])] + [('meat', f) for _, f in loft([ring(.62, .27, .04)], 'meat', (None, (long * .07, 0, across * .47)))]
        else:                                                               # la punta è più chiara, come consumata
            faces = loft([ring(1, .05), ring(.80, .44)], lambda band, q: 'edge' if q in (0, len(which) - 1) else 'skin', (None, (-long * .05, 0, across * .62)))
            faces.append(('skin', [q for k, q in enumerate(ring(1, .05)) if which[k] in (drop[0], drop[1], drop[3], drop[5], drop[7], drop[9])][::-1]))
        soft(m, faces, 100)
        if gape and not m.lod:                                              # l'altra metà, alzata sul fianco di dietro
            lid = len(m.v)
            soft(m, [('pearl', ring(.97, 0)[::-1])] + loft([ring(.97, 0)], 'skin', (None, (-long * .04, 0, across * .40))), 60)
            lift(m, lid, .40 * across * wrap.MM, .30 * across * wrap.MM, gape)
        m.tilt(since, (0, 0, 0), lean, spin)
        m.v[since:] = [(px + x * (w - long * .9) / 2 * wrap.MM, py + y * (d - across * 1.5) / 2 * wrap.MM, max(0, pz) + up * across * .40 * wrap.MM) for px, py, pz in m.v[since:]]
    settle(m, item)


# Le cozze di una manciata: dove (da -1 a 1), a che strato, di quanto è girata, quanto pende, e di quanto è aperta
MUSSELS = [(-1, -1, 0, 12, 4, 0), (1, -.95, 0, 172, -5, 0), (-1, -.05, 0, 85, -6, 0), (1, .10, 0, 283, 6, 0), (-1, 1, 0, 167, 5, 0), (1, .95, 0, 15, -4, 0),
           (.10, .55, 1, 334, 9, 0), (-.45, -.25, 1, 18, 8, 118), (.55, -.60, 1, 158, 7, 0), (.60, .15, 1, 344, 9, 124)]


def lift(m, since, hinge, high, gape):
    """Alza il mezzo guscio disegnato da `since` in poi: gira di `gape` gradi sul suo fianco di dietro, a `hinge` dal mezzo."""
    c, q = math.cos(math.radians(gape)), math.sin(math.radians(gape))
    spin = lambda y, z: (y * c + z * q, z * c - y * q)
    for i in range(since, len(m.v)):
        x, y, z = m.v[i]
        y, z = spin(y - hinge, z)
        m.v[i], m.n[i] = (x, y + hinge, z + high), (m.n[i][0], *spin(*m.n[i][1:]))


# Chi ha un file suo, e non quello della sua forma: con una forma sola per tutti, mele, arance e pomodori sarebbero palline colorate.
OWN = {'apples': apples, 'bell-peppers': bell_peppers, 'broccoli': broccoli, 'carrots': carrots, 'eggplants': eggplants, 'kiwis': kiwis, 'lemons': lemons, 'melons': melons,
       'mussels': mussels, 'onions': onions, 'oranges': oranges, 'pears': pears, 'potatoes': potatoes, 'salmon': salmon, 'sea-bream': sea_bream, 'spinach': spinach, 'tomatoes': tomatoes}
