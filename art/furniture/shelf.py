"""Scaffali e gondole (kit-shelf): 001-010, 013-015, 105."""
import math

from kit import board_levels, rounded, shelf_cell, split_shelves
from style import fixtures as S

READY = ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010', '013', '014', '015']
BACK = 0.26                                     # quanto è spesso il dietro di uno scaffale a parete: riempie lo spazio fra le assi e il muro
EDGE = 0.19                                     # quanto sta in dentro il bordo delle assi: la merce comincia 1 cm dopo, dove arriva il palmo
NEARER = 0.075                                  # nelle gondole di meno: ci stanno i prodotti profondi 36 cm, e chi prende sta 11 cm più indietro
NORMAL = 2.0                                    # quanto sono alti gli scaffali a parete normali, 001 e 002
EDGING = 0.022                                  # quanto è spesso il bordo davanti a un'asse
UNDER = S.plinth + 0.01 + S.board - S.lip          # lo zoccolo dove il bordo gira anche di lato: arriva fin sotto il bordo, non di più
WITHIN = 0.0024                                 # montanti: 1 mm per lato più stretti di fascia, bordi, assi e zoccolo. Due facce mai sullo stesso piano


def shelf(m, item):
    m.define_zone('structure', '#8f9b9f' if item.code == '014' else None, paint=True, rough=0.5)      # quello per i carichi pesanti è di ferro
    m.define_zone('shelves', paint=True, rough=0.55)
    m.define_zone('edges', paint=True, rough=0.5)
    m.define_zone('back', '#d5dbdb', rough=0.75)
    m.define_zone('foot', '#4d585c' if item.code == '014' else '#7d8a8e', rough=0.8)
    {'008': inner_corner, '009': outer_corner, '010': end_cap, '013': slanted, '014': heavy, '015': single_tiers}.get(item.code, gondola if item.customers == 'due-lati' else against_wall)(m, item)
    for name in ('take', 'staff'):
        for c in range(1, item.width + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0), boards=in_reach(c, item))
        if item.customers == 'due-lati':        # dietro si conta allo stesso modo, guardando quel lato
            for c in range(1, item.width + 1):
                m.hook(f'{name}_{item.width + c}', (item.width / 2 - c + 0.5, item.depth / 2 + 0.5, 0), boards=[item.shelves // 2 + k for k in in_reach(c, item)])


def in_reach(cell, item):
    """I ripiani che si usano da una casella, su un lato (PA-124)."""
    own = item.shelves // (2 if item.customers == 'due-lati' else 1)
    return [k for k in range(1, own + 1) if cell in shelf_cell(k, own, item.width)]


def joints_of(item):
    """Un montante anche in mezzo, a ogni metro."""
    return [c - item.width / 2 for c in range(1, item.width)]


def against_wall(m, item):
    """Quello alto (003) ha le assi alla stessa quota degli altri, così accanto fanno una riga sola, e sopra una pensilina. Quello basso (004) finisce
    con una mensola sottile."""
    w, h = item.width, item.height                    # tutta la casella: due scaffali vicini si toccano, e in mezzo non si vede niente (AS-148)
    front, rear = -item.depth / 2 + EDGE, item.depth / 2 - BACK         # dove comincia il fondo: il dietro sta sulla linea, e tocca il muro
    tall, low = h > 2.1, h < 1.3
    crown = h - NORMAL + S.crown if tall else 0.060 if low else S.crown                 # la fascia in alto, dove la mano non arriva
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, NORMAL - S.crown if tall else h if low else h - crown)

    skeleton(m, w, h - crown, levels, front, rear)
    bay(m, item, levels, front, rear, 0.006)
    if tall:                                                            # scende fin dove finisce la merce: uno schienale vuoto sembrerebbe un'asse che manca
        m.box((0, rear + BACK / 2 - 0.0425, NORMAL - S.crown / 2), (w, BACK + 0.085, S.crown), 'edges')
        m.prism([(0.497, NORMAL - 0.02), (0.185, NORMAL - 0.02), (0.185, h - 0.20), (0.215, h - 0.095), (0.285, h - 0.02), (0.497, h - 0.02)], 'x', -w / 2 + 0.0012, w / 2 - 0.0012, 'structure', ch=S.bevel)
        m.prism([(0.5, h - 0.075), (0.212, h - 0.120), (0.190, h - 0.110), (0.186, h - 0.085), (0.262, h - 0.008), (0.285, h), (0.5, h)], 'x', -w / 2, w / 2, 'edges', ch=S.soft)
    else:
        over = 0.085 if crown > 0.1 else 0.012
        m.box((0, rear + (BACK - over) / 2, h - crown / 2), (w, BACK + over, crown), 'edges')      # chiude il dietro anche da sopra


def skeleton(m, w, top, levels, front, rear, out=0.03, high=S.plinth + 0.01, wide=None):
    """Ciò che regge le assi e tocca il muro: montanti, fondo e zoccolo, fin sotto la fascia in cima."""
    posts, step, joints = w - WITHIN, levels[0] - levels[1], [c - w / 2 for c in range(1, w)]
    # Montanti e fondo. Il fondo ha un taglio appena sopra e appena sotto ogni asse: l'ombra resta nell'angolo.
    for x in [s * (posts - S.post) / 2 for s in (-1, 1)] + joints:
        m.box((x, rear + BACK / 2 - 0.0015, (top + 0.02) / 2), (S.post, BACK - 0.003, top + 0.02), 'structure', skip=('-z', '+z'), cuts=((), (), levels))
    z0, z1 = min(S.plinth * 0.5, high - 0.01), top + 0.03
    m.box((0, rear + BACK / 2, (z0 + z1) / 2), (w - 2 * S.post + 0.01, BACK - 0.02, z1 - z0), 'back', ch=0,
          cuts=(panel_cuts(w, joints), (), near(levels, step)), skip=('-x', '+x', '+z'))      # sotto è chiuso: non arriva a terra, e ci passerebbe il sole (M32)
    # Lo zoccolo sta un po' indietro: si vede che lo scaffale appoggia. Di lato no: fra due scaffali si vedrebbe il pavimento.
    if wide != 0:
        plinth(m, wide or w, (front + rear) / 2 + out, rear - front + 0.02 - 2 * out, high, S.soft if wide is None else 0.003)


def tray(m, w, q, front, rear, stop, low, sides, zone):
    """Un ripiano a vassoio: l'asse, la sponda davanti e le due sui fianchi. stop e low: di quanto la sponda davanti sale sopra l'asse e scende sotto
    il suo piano. sides, zone: quanto salgono quelle sui fianchi, e il loro colore. Restituisce la larghezza che resta alla merce."""
    thick = 0.026
    m.box((0, (front + 0.020 + rear + 0.006) / 2, q - S.board / 2), (w - 0.012, rear - 0.014 - front, S.board), 'shelves', ch=S.soft,
          cuts=((-w * 0.38, w * 0.38), (rear - 0.10, (front + rear) / 2), ()), skip=('+y', '-y') if m.lod else ('+y',))
    m.box((0, front + 0.011, q + (stop - low) / 2), (w - 2 * thick + 0.006, 0.022, stop + low), 'edges', ch=S.soft, skip=('-x', '+x'))
    for x in (-1, 1):
        m.box((x * (w - thick) / 2, (front - 0.002 + rear) / 2, q + (sides - low - 0.002) / 2), (thick, rear - front + 0.002, sides + low + 0.002), zone, ch=S.soft, skip=('+y',))
    return w - 2 * thick - 0.026


def single_tiers(m, item):
    """Cinque ripiani uno sopra l'altro, ognuno per un prodotto solo: vassoi con le loro sponde, che a salire si tirano indietro come gradini. Così da
    sopra si vede la merce di tutti e cinque. Il bordo non scende sotto l'asse: la merce del ripiano di sotto ci passa appena."""
    w, h, rear, low = item.width, item.height, 0.5 - BACK, 0.07         # lo zoccolo è basso: cinque assi fra 10 cm e 1,50 ci stanno giuste
    levels = board_levels(item.clear, S.board, low + S.board, 1.5, h - S.crown)
    fronts = [-0.312 - 0.033 * i for i in range(len(levels))]
    skeleton(m, w, h - S.crown, levels, fronts[-1], rear, high=low, wide=w - 0.005)
    for k, (q, front) in enumerate(zip(levels, fronts), 1):
        wide = tray(m, w, q, front, rear, 0.026, S.board - 0.004, 0.060, 'structure')
        m.hook(f'board_{k}_1', (0, (front + 0.030 + rear - 0.010) / 2, q), size=[round(wide, 4), round(rear - front - 0.040, 4), round(levels[0] - levels[1] - S.board, 4)])
        m.hook(f'price_{k}', (0, front - 0.002, q - 0.002))
    m.box((0, rear + BACK / 2 - 0.0425, h - S.crown / 2), (w, BACK + 0.085, S.crown), 'edges')


def slanted(m, item):
    """I ripiani pendono verso chi compra, e la sponda davanti ferma la merce. Gira anche sui fianchi: da lontano si vede che il ripiano pende. Anche
    lo schienale è inclinato, come un leggio."""
    w, h, lean, deep, stop = item.width, item.height, 20, 0.54, 0.055
    a, top, joints = math.radians(lean), h - S.crown, joints_of(item)
    middles = [1.25, 0.7475, 0.245]                                     # la quota di ogni asse nel suo mezzo
    wall = lambda z: 0.060 + (z - 0.2) * 0.125                          # dov'è lo schienale, a ogni quota

    # I montanti riempiono lo spazio fra lo schienale e il muro; fra uno e l'altro, il fondo, più scuro accanto a loro e sotto le assi.
    for x in [s * (w - WITHIN - S.post) / 2 for s in (-1, 1)] + joints:
        m.prism([(wall(0) - 0.010, 0.002), (0.497, 0.002), (0.497, top + 0.02), (wall(top + 0.02) - 0.010, top + 0.02)], 'x', x - S.post / 2, x + S.post / 2, 'structure', ch=0.004)
    z0, z1, half = S.plinth * 0.5, top + 0.03, deep / 2 * math.sin(a)
    rows = [] if m.lod else sorted(q + half + t for q in middles for t in (-0.07, 0.012, 0.24))[::-1]
    face = [(0.488, z0), (0.488, z1), (wall(z1), z1)] + [(wall(z), z) for z in rows] + [(wall(z0), z0)]
    posts = [-w / 2] + joints + [w / 2]
    for x0, x1 in zip(posts, posts[1:]):
        x0, x1 = x0 + S.post * (1 if x0 == posts[0] else 0.5) - 0.005, x1 - S.post * (1 if x1 == posts[-1] else 0.5) + 0.005
        at = [x0, x1] if m.lod else [x0, x0 + 0.09, x1 - 0.09, x1]
        for lo, hi in zip(at, at[1:]):
            m.prism(face, 'x', lo, hi, 'back', ch=0, skip=('lo', 'hi'))

    places = [(wall(q + half) - 0.010 - deep / 2 * math.cos(a), q) for q in middles]
    y, q = places[-1]                                                   # lo zoccolo sale con l'asse più bassa
    under = lambda p: q - S.board * 0.6 + (p - y) * math.tan(a)
    m.prism([(y - 0.20, 0), (wall(0) + 0.02, 0), (wall(0) + 0.02, under(wall(0) + 0.02)), (y - 0.20, under(y - 0.20))], 'x', 0.0025 - w / 2, w / 2 - 0.0025, 'foot', ch=0.003)
    free = (middles[0] - middles[1]) * math.cos(a) - S.lip
    for k, (y, q) in enumerate(places, 1):
        since = len(m.v)
        wide = tray(m, w, q, y - deep / 2, y + deep / 2, stop, S.lip, stop + 0.002, 'edges')
        m.tilt(since, (0, y, q), lean=lean)
        on = lambda along, up: (0, y + along * math.cos(a) - up * math.sin(a), q + along * math.sin(a) + up * math.cos(a))
        m.hook(f'board_{k}_1', on(0.010, 0), size=[round(wide, 4), round(deep - 0.040, 4), round(free, 4)], lean=lean)
        m.hook(f'price_{k}', on(-deep / 2 - 0.004, (stop - S.lip) / 2))
    m.box((0, 0.5 - BACK / 2 - 0.0425, h - S.crown / 2), (w, BACK + 0.085, S.crown), 'edges')


def heavy(m, item):
    """Per sacchi, taniche e scatole grandi: gambe di ferro anche davanti, due piani spessi con una trave alta, e in cima solo un filo di colore."""
    w, h, leg, board, beam, back = item.width, item.height, 0.075, 0.050, 0.100, 0.14
    front, rear, cap, behind = -0.5 + 0.110, 0.5 - back, 0.07, 0.072      # behind: dove finiscono le gambe davanti, e comincia la merce
    levels = board_levels(item.clear, board, 0.17, 1.5, h)
    edges = [(w - leg) * (c / item.width - 0.5) for c in range(item.width + 1)]
    for x in edges:
        m.box((x * (1 - WITHIN / (w - leg)), rear + back / 2 - 0.0015, (h - cap + 0.02) / 2), (leg, back - 0.003, h - cap + 0.02), 'structure', skip=('-z', '+z'), cuts=((), (), levels))
        m.box((x, front + behind / 2 - 0.004, (levels[0] + 0.030) / 2), (leg, behind + 0.008, levels[0] + 0.030), 'structure', skip=('-z',), cuts=((), (), levels))
    z0, z1, joints = 0.05, h - cap + 0.03, joints_of(item)
    m.box((0, rear + back / 2, (z0 + z1) / 2), (w - 2 * leg + 0.01, back - 0.02, z1 - z0), 'back', ch=0, cuts=(panel_cuts(w, joints), (), near(levels, levels[0] - levels[1])), skip=('-x', '+x', '+z'))
    legs = front + (behind if m.lod else behind - 0.012)                # lo zoccolo comincia dove finiscono: gli smussi si incastrano, e a terra non resta un'intaccatura
    plinth(m, w, (legs + rear + 0.030) / 2, rear + 0.030 - legs, levels[-1] - board)
    for q in levels:
        m.box((0, (front + behind + rear + 0.006) / 2, q - board / 2), (w, rear + 0.006 - front - behind, board), 'shelves', ch=S.soft, cuts=((-w * 0.38, -0.05, 0.05, w * 0.38), (rear - 0.10, 0), ()), skip=('+y', '-y'))
        for x0, x1 in zip(edges, edges[1:]):                            # fra una gamba e l'altra il piano arriva alla trave
            x, wide = (x0 + x1) / 2, x1 - x0 - leg + 0.008
            nose = 0.027 if m.lod else 0.0165                           # comincia sotto lo smusso della trave
            m.box((x, front + (nose + behind) / 2, q - board / 2), (wide, behind - nose, board), 'shelves', ch=0, skip=('-x', '+x', '-y', '+y'))
            m.box((x, front + 0.012, q - beam / 2), (wide, 0.030, beam), 'edges', skip=('-x', '+x'))
    m.box((0, rear + back / 2 - 0.010, h - cap / 2), (w, back + 0.020, cap), 'edges')
    free = levels[0] - levels[1] - beam
    for k in range(1, item.shelves + 1):
        x = (edges[k - 1] + edges[k]) / 2
        for b, q in enumerate(levels, 1):
            m.hook(f'board_{k}_{b}', (x, (front + behind + 0.010 + rear - 0.01) / 2, q), size=[round(edges[1] - edges[0] - leg - 0.02, 4), round(rear - front - behind - 0.020, 4), round(free, 4)])
        m.hook(f'price_{k}', (x, front - 0.005, levels[0] - beam / 2))


# ---------------------------------------------------------------- i due angoli e la testata di una gondola
# Stanno in fila con una gondola da 1,80 (006): le assi alla stessa quota, e il bordo sullo stesso filo.
def round_front(front, rear, r, by=0.0, seg=4):
    """Il giro di un'asse vista da sopra, con i due angoli davanti tondi: da dietro a sinistra a dietro a destra, in senso antiorario. by: più in dentro di quanto."""
    corners = rounded(1 - 2 * by, 2, (r - by, r - by, 0, 0), seg)[:2 * seg + 2]
    return [(by - 0.5, rear)] + [(x, y + 1 + front + by) for x, y in corners] + [(0.5 - by, rear)]


def wrapped(m, q, front, rear, r, seg=4):
    """Un'asse che si guarda anche di lato: il bordo la gira da una parte all'altra."""
    out, inside = round_front(front, rear, r, seg=seg), round_front(front, rear, r, EDGING, seg)
    bent(m, q, out, inside)


def bent(m, q, out, inside):
    """Un'asse con il davanti curvo. Da lontano è una lastra del colore del bordo, con il piano un po' più su."""
    if m.lod:
        m.prism(out, 'z', q - S.lip, q - 0.008, 'edges')
        m.add([(x, y, q) for x, y in inside], [(0, 0, 1)] * len(inside), [tuple(range(len(inside)))], 'shelves')
        return
    m.prism(inside, 'z', q - S.board, q, 'shelves', ch=S.soft)
    m.prism([*out[1:-1], *inside[-2:0:-1]] if out[0][0] == inside[0][0] else out + inside[::-1], 'z', q - S.lip, q, 'edges', ch=S.soft)


def reach_of(front, r, half):
    """Dove comincia la merce su un'asse con gli angoli tondi, se è larga due volte `half`: nemmeno gli spigoli escono sul bordo."""
    inner, x = r - EDGING - 0.006, half - (0.5 - r)
    return front + r - (math.sqrt(inner * inner - x * x) if x > 0 else inner)


def outer_corner(m, item):
    """L'angolo esterno: la pancia tonda. I due fianchi sono aperti, e la merce si vede da tutt'e due le corsie."""
    h, front, rear, r = item.height, NEARER - 0.5, 0.5 - BACK, 0.25
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, h)
    skeleton(m, 1, h - S.crown, levels, front, rear, out=0.125, high=UNDER)     # lo zoccolo finisce dove le assi cominciano a stringersi
    for q in levels:
        wrapped(m, q, front, rear + 0.006, r, 2 if m.lod else 5)
    m.box((0, rear + BACK / 2 - 0.005, h - S.crown / 2), (1, BACK + 0.01, S.crown), 'edges')
    rows(m, levels, 0.41, [reach_of(front, r, 0.41)] * len(levels), rear, levels[0] - levels[1] - S.board, front)


def rows(m, levels, half, fronts, rear, free, lip):
    """Un ripiano solo, con tutte le assi: dove comincia la merce su ognuna, e il cartellino in mezzo al bordo di quella più alta."""
    for b, (q, front) in enumerate(zip(levels, fronts), 1):
        m.hook(f'board_1_{b}', (0, (front + rear - 0.01) / 2, q), size=[round(2 * half, 4), round(rear - 0.01 - front, 4), round(free, 4)])
    m.hook('price_1', (0, lip - 0.002, levels[0] - S.lip / 2))


def end_cap(m, item):
    """La testata: il primo piano viene avanti come un tavolo, gli altri stanno più indietro, e in cima c'è un'insegna con le spalle tonde."""
    h, rear, sign, r = item.height, 0.5 - BACK, 0.20, 0.10
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, h - sign)
    fronts = [-0.325] * (len(levels) - 1) + [-0.44]
    skeleton(m, 1, h - sign, levels, fronts[-1], rear, out=0.06, high=UNDER)
    for q, front in zip(levels, fronts):
        wrapped(m, q, front, rear + 0.006, r, 1 if m.lod else 3)
    m.prism([(x, z + h - sign / 2) for x, z in rounded(1, sign, (0, 0, 0.11, 0.11), 2 if m.lod else 5)], 'y', rear - 0.085, 0.5, 'edges', ch=S.bevel)
    rows(m, levels, 0.44, [reach_of(front, r, 0.44) for front in fronts], rear, levels[0] - levels[1] - S.board, fronts[0])


def inner_corner(m, item):
    """L'angolo interno: una nicchia. Due fianchi pieni scendono verso il davanti e chiudono i lati, e i bordi delle assi rientrano in mezzo."""
    h, front, rear, arm = item.height, NEARER - 0.5, 0.5 - BACK, 0.040
    levels, deep = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, h), 0.105
    skeleton(m, 1, h - S.crown, levels, front, rear, wide=0)
    side = [(rear + 0.014, 0), (front - 0.012, 0), (front - 0.012, 1.14), (front + 0.006, 1.32), (front + 0.075, 1.48), (front + 0.20, 1.61), (front + 0.37, 1.70), (rear - 0.010, 1.745), (rear - 0.010, h - S.crown), (rear + 0.014, h - S.crown)]
    for x in (-0.5, 0.5 - arm):
        m.prism(side, 'x', x, x + arm, 'structure', ch=S.bevel)
    n, half = 4 if m.lod else 10, 0.5 - arm + 0.002
    bite = lambda by: [(-half, rear + 0.006)] + [(x, front + by + deep * (1 - (x / half) ** 2)) for x in (half * (2 * k / n - 1) for k in range(n + 1))] + [(half, rear + 0.006)]
    for q in levels:
        bent(m, q, bite(0), bite(EDGING))
    foot = bite(0.030)[1:-1]                                            # lo zoccolo rientra insieme al bordo, e si vede solo davanti
    m.add([(x, y, z) for z in (0, UNDER) for x, y in foot], [(0, -1, 0)] * 2 * len(foot), [(i, i + 1, len(foot) + i + 1, len(foot) + i) for i in range(len(foot) - 1)], 'foot')
    m.box((0, rear + BACK / 2 - 0.005, h - S.crown / 2), (1, BACK + 0.01, S.crown), 'edges')
    rows(m, levels, 0.445, [front + deep + EDGING + 0.006] * len(levels), rear, levels[0] - levels[1] - S.board, front + deep)


# ---------------------------------------------------------------- le gondole
def gondola(m, item):
    """Due lati uguali, schiena contro schiena. In cima resta solo una fascia stretta: la merce più in alto si vede anche da sopra."""
    w, h = item.width, item.height
    posts, spine, cap = w - WITHIN, 0.050, 0.074      # montanti, quanto è spesso il fondo che divide i due lati, la fascia sopra
    front, rear = -item.depth / 2 + NEARER, -cap / 2 - 0.004
    levels = board_levels(item.clear, S.board, S.plinth + S.board + 0.01, 1.5, h)
    step = levels[0] - levels[1]

    joints = joints_of(item)
    for x in [s * (posts - S.post) / 2 for s in (-1, 1)] + joints:
        m.box((x, 0, (h - S.crown + 0.02) / 2), (S.post, spine, h - S.crown + 0.02), 'structure', skip=('-z', '+z'), cuts=((), (), levels))
    z0, z1 = S.plinth * 0.5, h - S.crown + 0.03
    m.box((0, 0, (z0 + z1) / 2), (w - 2 * S.post + 0.01, spine - 0.02, z1 - z0), 'back', ch=0, cuts=(panel_cuts(w, joints), (), near(levels, step)), skip=('-x', '+x', '-z', '+z'))
    plinth(m, w, 0, -2 * front - 0.10)
    for side in (0, 1):
        bay(m, item, levels, front, rear, -rear, side)
    m.box((0, 0, h - S.crown / 2), (w, cap, S.crown), 'edges')


def plinth(m, w, middle, deep, high=S.plinth + 0.01, ch=S.soft):
    """Largo quanto l'asse più bassa, e alto fino a lei: in mezzo si vedrebbe il pavimento."""
    m.box((0, middle, high / 2), (w, deep, high), 'foot', ch=ch, skip=('-z', '+z'))


def panel_cuts(w, joints):
    return (-w / 2 + S.post + 0.09, *[x + t for x in joints for t in (-S.post / 2 - 0.09, S.post / 2 + 0.09)], w / 2 - S.post - 0.09)


def near(levels, step):
    return [z for q in levels for z in (q - S.board - 0.03, q + 0.012, q + step * 0.5)]


def bay(m, item, levels, front, rear, into, side=0):
    """Le assi di un lato, con il bordo davanti e le mensole che le reggono, i loro punti e i cartellini.

    front e rear: da dove a dove sta la merce. into: di quanto le assi entrano nel dietro. side: 0 il fronte, 1 il lato opposto."""
    w, since, turn = item.width, len(m.v), -1 if side else 1
    depth, middle = rear - front, (front + rear) / 2
    free = levels[0] - levels[1] - S.board
    for i, q in enumerate(levels):
        # davanti l'asse è chiusa, anche se la copre il bordo: fra i due smussi si vedrebbe attraverso
        m.box((0, middle + 0.010 + into / 2, q - S.board / 2), (w, depth - 0.020 + into, S.board), 'shelves', ch=S.soft,
              cuts=((-w * 0.38, w * 0.38), (rear - 0.10, middle), ()), skip=('+y', '-y') if m.lod else ('+y',))
        m.box((0, front + 0.009, q - S.lip / 2), (w, 0.022, S.lip), 'edges', ch=S.soft)
        if i < len(levels) - 1:
            for s in (-1, 1):                                               # in mezzo no: toglierebbero posto alla merce, e dall'alto non si vedono
                x, lo = s * (w / 2 - 0.02), q - S.board
                m.prism([(front + 0.10, lo + 0.005), (front + 0.10, lo - 0.018), (rear + 0.01, lo - 0.075), (rear + 0.01, lo + 0.005)],
                        'x', x - 0.0125, x + 0.0125, 'structure', ch=0.003, detail=True)
    if side:
        m.tilt(since, (0, 0, 0), spin=180)

    own = item.shelves // (2 if item.customers == 'due-lati' else 1)
    columns, shelves = split_shelves(own, item.width, len(levels))
    each, more = (w - 0.032) / columns, {'back': True} if side else {}
    for k, (col, rows) in enumerate(shelves, 1 + side * own):
        x = -w / 2 + 0.016 + each * (col + 0.5)
        for b, row in enumerate(rows, 1):
            m.hook(f'board_{k}_{b}', (turn * x, turn * middle, levels[row]), size=[round(each - 0.02, 4), round(depth - 0.02, 4), round(free, 4)], **more)
        m.hook(f'price_{k}', (turn * x, turn * (front - 0.002), levels[rows[0]] - S.lip / 2))
