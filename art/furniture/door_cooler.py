"""Frigoriferi e freezer verticali con le ante di vetro (kit-door-cooler): 016-018, 021, 022, 030, 031, 144."""
from furniture.emblem import emblem, snowflake
from kit import board_levels, shelf_cell
from style import fixtures as S

READY = ['016', '017', '018', '021', '022', '030', '031']
FREEZERS = ('030', '031')


def door_cooler(m, item):
    cold, drinks, small = item.code in FREEZERS, item.code == '021', item.height < 1.5      # il freezer, quello delle bibite, e quello basso da cassa
    m.define_zone('panels', 'main' if drinks else None, paint=True, rough=0.45)             # fianchi, tetto, zoccolo
    m.define_zone('frame', '#9cc4d8' if cold else None, paint=True, rough=0.4)               # telaio delle ante
    m.define_zone('handles', paint=True, rough=0.4)
    m.define_zone('bands', 'second' if drinks else None, paint=True, rough=0.5)               # la fascia in cima
    m.define_zone('inner', '#d9eef8' if cold else '#fafcfc', rough=0.6, glow=0.26)     # l'interno, un poco luminoso: la merce si vede bene
    m.define_zone('boards', '#e6ecee', rough=0.4, glow=0.16)
    m.define_zone('rail', '#f7f7f2', rough=0.5)                 # il filo davanti a ogni asse, dove sta il cartellino
    m.define_zone('dark', '#59666b', rough=0.8)                 # guarnizioni, griglie, piedi
    m.define_zone('light', '#ffffff', rough=1.0, glow=1.0)
    m.define_zone('glass', '#cfe6ee', rough=0.1)

    w, h, doors = item.width - 0.03, item.height, item.width    # w: quanto è largo da dentro. Le ante e il gesto di chi le apre dipendono da qui
    outer = item.width - 0.0024                                 # da fuori riempie le sue caselle: fra due frighi vicini non si vede né il muro né il pavimento (AS-148)
    side = S.wall + (outer - w) / 2
    back, front = item.depth / 2, -0.44                         # la scocca. Le ante stanno a filo, fra i due fianchi
    foot, band = 0.115, 0.175                                   # quanto è alta la base, e la fascia
    ceiling = h - band - 0.012
    levels = board_levels(item.clear, S.thin, foot + 0.055, 1.5, ceiling)
    step, rows = levels[0] - levels[1], len(levels)
    y0, y1, door = -item.depth / 2 + 0.19, back - 0.05, front + S.leaf       # y0: il bordo delle assi, dove arriva la mano
    deep, inside, floor = back - front, w - 2 * S.wall, foot + 0.02
    edges = [z for q in levels for z in (q - S.thin - 0.01, q + 0.02)]
    tall = ceiling - floor

    # La scocca: due fianchi, il dietro, il fondo, il cielo. Dentro è un altro guscio, chiaro.
    for s in (-1, 1):
        m.box((s * (outer - side) / 2, (front + back) / 2, (foot + ceiling + 0.01) / 2), (side, deep, ceiling - foot + 0.05), 'panels',      # sotto entra nella base, che è aperta sopra
              cuts=((), (), (0.3, 0.9)), skip=('+z',))
        m.box((s * (inside / 2 + 0.004), (door + y1) / 2, floor + tall / 2), (0.012, y1 - door, tall), 'inner', ch=0,
              cuts=((), (y0, y1 - 0.1), edges), skip=(('+x', '-x')[s < 0], '-y', '+y', '-z', '+z'))
    m.box((0, back - 0.02, (foot + ceiling + 0.02) / 2), (inside, 0.04, ceiling + 0.02 - foot), 'panels', skip=('-x', '+x', '-z', '+z', '-y'), ch=0)
    m.box((0, y1 + 0.006, floor + tall / 2), (inside + 0.01, 0.012, tall), 'inner', ch=0,
          cuts=((-inside / 2 + 0.06, 0.0, inside / 2 - 0.06), (), edges), skip=('-x', '+x', '-z', '+z', '+y'))
    m.box((0, front + 0.063, foot + 0.001), (inside, 0.114, 0.03), 'panels', skip=('-x', '+x', '+y'), ch=S.soft)
    m.box((0, (door + y1) / 2, floor - 0.005), (inside + 0.01, y1 - door, 0.01), 'inner', ch=0, cuts=((), (y0,), ()), skip=('-x', '+x', '-z', '+y', '-y'))
    m.box((0, (door + y1) / 2, ceiling + 0.005), (inside + 0.01, y1 - door, 0.01), 'inner', ch=0, skip=('-x', '+x', '+z', '+y', '-y'))
    m.box((0, 0.0585, (foot + 0.004) / 2), (item.width, deep - 0.063, foot + 0.004), 'dark', skip=('-z', '+z'), ch=S.soft)      # la base, arretrata davanti: si vede che appoggia

    # La guarnizione: un filo scuro tutto intorno alle ante.
    for s in (-1, 1):
        m.box((s * (inside / 2 - 0.012), door + 0.012, floor + tall / 2), (0.028, 0.016, tall), 'dark', ch=0, skip=('+y', '-z', '+z'), detail=True)
        m.box((0, door + 0.012, floor + tall / 2 + s * (tall / 2 - 0.012)), (inside - 0.052, 0.016, 0.028), 'dark', ch=0, skip=('+y', '-x', '+x'), detail=True)

    # In cima: la fascia davanti e, dietro, il tetto con il motore. Dall'alto è la parte che si vede di più.
    roof = ceiling + 0.02
    m.box((0, front + 0.05, h - band / 2), (item.width, 0.13, band), 'bands')
    m.box((0, (front + back) / 2 + 0.048, roof + 0.035), (outer - 0.0024, deep - 0.104, 0.07), 'panels', skip=('-z',), cuts=((-w * 0.33, w * 0.33), (front + 0.2, back - 0.12), ()))
    motor = min(1.0, w * 0.5)
    if cold:                                                    # il freezer scalda di più: sul tetto ha le ventole, una per anta
        fans(m, item, roof + 0.070)
    elif not small:
        m.box((0, 0.10, roof + 0.095), (motor, 0.36, 0.06), 'frame', skip=('-z',), ch=S.bevel)
    for i in range(0 if cold or small else 3):
        m.box((0, 0.10 + (i - 1) * 0.095, roof + 0.126), (motor - 0.14, 0.036, 0.008), 'dark', skip=('-z',), ch=0.002, detail=True)

    if cold or drinks or small:                                 # che cosa c'è dentro, sulla fascia
        for k in range(doors):
            at = (-item.width / 2 + k + 0.5, front - 0.015, h - band / 2)
            snowflake(m, at, 0.135, 'rail') if cold else emblem(m, 'bottle', at, 0.145, 'rail')

    # Il montante di luce fra due ante, e le assi: una colonna di ripiani dietro ogni anta.
    lane = inside / doors
    for i in range(1, doors):
        m.box((-inside / 2 + lane * i, door + 0.03, floor + tall / 2), (0.05, 0.035, tall), 'light', skip=('-z', '+z'), ch=S.soft)
    for k in range(doors):
        cx = -inside / 2 + lane * (k + 0.5)
        for row, q in enumerate(levels):
            low = floor if row == rows - 1 else q - S.thin          # la più bassa posa sul fondo
            m.box((cx, (y0 + y1) / 2 + 0.005, (q + low) / 2), (lane - 0.03, y1 - y0 - 0.01, q - low), 'boards', ch=0.004, cuts=((), (y1 - 0.12,), ()), skip=('+y',))
            m.box((cx, y0 + 0.006, q - 0.015), (lane - 0.03, 0.018, 0.042), 'rail', ch=0.004, detail=True)
            m.hook(f'board_{k * rows + row + 1}_1', (cx, (y0 + y1) / 2, q), size=[round(lane - 0.07, 4), round(y1 - y0 - 0.02, 4), round(step - S.thin - 0.002, 4)])
            m.hook(f'price_{k * rows + row + 1}', (cx, y0 - 0.004, q - 0.015))

    # Le ante: ognuna gira sulla sua cerniera, la prima a sinistra e la seguente a destra. Chiuse, entrano di 5 mm nella scocca e una
    # nell'altra: una fessura di pochi millimetri, con dietro la luce, muovendo la vista diventa una riga di puntini.
    z0, z1, over = foot + 0.012, h - band - 0.004, 0.005
    for k in range(doors):
        left = k % 2 == 0
        x0, x1 = -inside / 2 + lane * k - over, -inside / 2 + lane * (k + 1) + over
        less = 0 if left else 0.0015                            # quella di destra sta un filo più in dentro: due facce mai sullo stesso piano
        cx, cz, dw, dh, y = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0 - 2 * less, front + S.leaf / 2 - 0.003 + less
        m.begin_part(f'pivot_{k + 1}', (x0 + over + 0.016 if left else x1 - over - 0.016, front + S.leaf / 2 - 0.004, 0), amount=-95 if left else 95, boards=range(k * rows + 1, (k + 1) * rows + 1))
        for s in (-1, 1):
            m.box((cx + s * (dw - S.frame) / 2, y, cz), (S.frame, S.leaf, dh), 'frame', ch=S.soft + 0.003)
            m.box((cx, y, cz + s * (dh - S.frame - 0.003) / 2), (dw - 2 * S.frame + (0 if m.lod else 0.012), S.leaf - 0.004, S.frame), 'frame', ch=S.soft, skip=('-x', '+x'))
        m.pane((cx, y, cz), dw - 2 * S.frame + 0.006, dh - 2 * S.frame + 0.006, 'glass')
        gx = x1 - over - 0.004 - S.frame / 2 if left else x0 + over + 0.004 + S.frame / 2         # la maniglia sta dalla parte che si apre
        out, mid, half = -item.depth / 2 + S.grip + 0.002, 0.50 if small else 1.06, 0.20 if small else 0.31          # da 0,75 a 1,37: alle due ante si prende a due altezze (S.pull)
        m.tube([(gx, y, mid - half), (gx, out + 0.022, mid - half), (gx, out, mid - half + 0.026),
                (gx, out, mid + half - 0.026), (gx, out + 0.022, mid + half), (gx, y, mid + half)], S.grip, 'handles', seg=8, caps=False)
        m.end_part()

    for name in ('take', 'staff'):
        for c in range(1, doors + 1):
            m.hook(f'{name}_{c}', (-item.width / 2 + c - 0.5, -item.depth / 2 - 0.5, 0),
                   boards=[n for n in range(1, item.shelves + 1) if c in shelf_cell(n, item.shelves, item.width)])


def fans(m, item, z):
    """Le ventole sul tetto: un anello del colore del telaio, e in mezzo la griglia scura."""
    for k in range(item.width):
        at = (-item.width / 2 + k + 0.5, 0.060, z)
        if m.lod:                                               # da lontano basta un disco scuro
            m.lathe(at, [(0.225, 0), (0.190, 0.040)], 'dark', caps=(False, True))
            continue
        m.lathe(at, [(0.235, 0), (0.220, 0.045), (0.170, 0.045), (0.160, 0.018)], 'frame', seg=20, caps=(False, False))
        m.lathe(at, [(0.170, 0.020), (0.045, 0.020)], 'dark', seg=20, caps=(False, False))
        m.lathe(at, [(0.055, 0.016), (0.048, 0.034)], 'frame', seg=12, caps=(False, True))
        for i in range(4):                      # le quattro razze, che si incrociano sotto il mozzo
            m.box((at[0] + (0.105 if i < 2 else 0) * (-1 if i % 2 else 1), at[1] + (0.105 if i > 1 else 0) * (-1 if i % 2 else 1), z + 0.026), (0.125, 0.020, 0.012) if i < 2 else (0.020, 0.125, 0.012), 'frame', ch=0, skip=('-z',), detail=True)
