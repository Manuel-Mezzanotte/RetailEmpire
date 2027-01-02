"""Piante (kit-plant). Adesso le due da banco: 195 e 204. Le altre, 196-203 e 281, vengono dopo."""
import math

READY = ['195', '204']


def plant(m, item):
    m.define_zone('pot', paint=True, rough=0.6)
    m.define_zone('soil', '#5a4334', rough=0.95)
    m.define_zone('leaf', '#4f9a47', rough=0.6)
    m.define_zone('young', '#7cbb55', rough=0.6)
    (flowers if item.code == '204' else succulent)(m, item.height)


def leaf(m, at, turn, lean, long, wide, zone, droop=0.35):
    """Una foglia soda, a punta: due metà piegate sulla nervatura, con un po' di spessore sotto. turn: verso dove guarda; lean: quanto sale, in gradi."""
    c, s = math.cos(turn), math.sin(turn)
    up, out = math.sin(math.radians(lean)), math.cos(math.radians(lean))
    def put(a, b, over):                                        # a: lungo la foglia, b: di traverso, over: sopra il suo piano
        bow = -droop * long * a * a
        x, z = a * long * out - over * up, a * long * up + over * out + bow
        return (at[0] + x * c - b * s, at[1] + x * s + b * c, at[2] + z)
    points = [put(0, 0, 0), put(0.45, -wide / 2, 0.012), put(0.45, 0, -0.004), put(0.45, wide / 2, 0.012), put(1, 0, 0), put(0.45, 0, -0.020)]
    faces = [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3), (0, 5, 1), (0, 3, 5), (1, 5, 4), (5, 3, 4)]
    for f in faces:
        a, b, d = (points[i] for i in f)
        u, v = [b[i] - a[i] for i in range(3)], [d[i] - a[i] for i in range(3)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        m.add([a, b, d], [n] * 3, [(0, 1, 2)], zone)


def succulent(m, h):
    """La pianta da banco: un vaso basso e foglie larghe che si aprono a ventaglio."""
    seg = 16
    m.lathe((0, 0, 0), [(0.068, 0), (0.092, 0.130)], 'pot', seg=seg, caps=(True, False))
    m.lathe((0, 0, 0), [(0.092, 0.124), (0.104, 0.126), (0.104, 0.152), (0.090, 0.156), (0.088, 0.140)], 'pot', seg=seg, caps=(False, False))
    m.lathe((0, 0, 0), [(0.094, 0.134), (0.040, 0.146)], 'soil', seg=seg, caps=(False, True))
    for ring, (many, lean, long, wide, zone) in enumerate(((6, 38, 0.200, 0.080, 'leaf'), (6, 62, 0.230, 0.074, 'leaf'), (4, 80, 0.262, 0.060, 'young'))):
        for k in range(many if not m.lod else many - 1):
            turn = math.tau * (k + 0.5 * (ring % 2)) / (many if not m.lod else many - 1) + ring * 0.3
            leaf(m, (0.016 * math.cos(turn), 0.016 * math.sin(turn), 0.138), turn, lean, long, wide, zone, droop=(0.30, 0.16, 0.05)[ring])


def flowers(m, h):
    """La composizione: un vaso tondo e un mazzo di margherite grandi, di tre colori."""
    m.define_zone('pink', '#f08aa6', rough=0.6)
    m.define_zone('white', '#fdfaf2', rough=0.6)
    m.define_zone('yellow', '#f6c445', rough=0.6)
    m.lathe((0, 0, 0), [(0.052, 0), (0.088, 0.050), (0.092, 0.095), (0.066, 0.155), (0.072, 0.180)], 'pot', seg=12 if m.lod else 18, caps=(True, False))
    m.lathe((0, 0, 0), [(0.072, 0.180), (0.060, 0.172)], 'pot', seg=12 if m.lod else 18, caps=(False, False))
    m.lathe((0, 0, 0), [(0.064, 0.170), (0.020, 0.174)], 'soil', seg=12 if m.lod else 18, caps=(False, True))
    for k in range(5 if m.lod else 7):
        turn = math.tau * k / (5 if m.lod else 7) + 0.2
        leaf(m, (0.030 * math.cos(turn), 0.030 * math.sin(turn), 0.165), turn, 34, 0.165, 0.062, 'leaf', droop=0.25)
    places = [(0, 0, 0.455, 0), (0.100, 0.2, 0.405, 30), (0.100, 0.2 + math.tau / 5, 0.385, 32), (0.100, 0.2 + 2 * math.tau / 5, 0.410, 30), (0.100, 0.2 + 3 * math.tau / 5, 0.390, 32), (0.100, 0.2 + 4 * math.tau / 5, 0.400, 30)]
    for k, (far, turn, z, lean) in enumerate(places):
        x, y = far * math.cos(turn), far * math.sin(turn)
        m.tube([(x * 0.25, y * 0.25, 0.165), (x, y, z - 0.004)], 0.006, 'leaf', seg=5, caps=False, detail=True)
        daisy(m, (x, y, z), turn, lean, ('pink', 'white', 'yellow')[k % 3], 'white' if k % 3 == 2 else 'yellow')


def daisy(m, at, turn, lean, petals, heart):
    """Un fiore grande: una corolla bassa a otto punte tonde e il cuore. Guarda in fuori quanto dice `lean`."""
    since, r, many = len(m.v), 0.062, 6 if m.lod else 8
    rim = []
    for k in range(many):
        a = math.tau * k / many
        rim += [(r * math.cos(a), r * math.sin(a))] if m.lod else [(r * math.cos(a - 0.20), r * math.sin(a - 0.20)), (r * math.cos(a + 0.20), r * math.sin(a + 0.20)), (r * 0.66 * math.cos(a + math.pi / many), r * 0.66 * math.sin(a + math.pi / many))]
    n = len(rim)
    x, y, z = at
    top = [(x + a, y + b, z + 0.016) for a, b in rim]
    for i in range(n):
        j = (i + 1) % n
        m.add([(x, y, z + 0.006), top[i], top[j]], [(0, 0, 1)] * 3, [(0, 1, 2)], petals)
        m.add([(x, y, z - 0.014), top[j], top[i]], [(0, 0, -1)] * 3, [(0, 1, 2)], petals)
    m.lathe((x, y, z), [(0.024, 0.006), (0.016, 0.026)] if m.lod else [(0.024, 0.002), (0.021, 0.022), (0.010, 0.028)], heart, seg=10, caps=(False, True))
    m.tilt(since, at, lean=lean, spin=math.degrees(turn) + 90)
