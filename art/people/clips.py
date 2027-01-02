"""I movimenti, calcolati: nessuna posa è fatta a mano (docs/tecnica/modelli.md, 8.5).

Durate, contatti e istanti dell'anta stanno in src/shared/motions.json: qui si leggono, non si riscrivono.
Ogni movimento è una funzione da un numero fra 0 e 1 a una posa. Mani e piedi hanno un posto da raggiungere, quindi
con uno scheletro più alto o più basso il gesto si adatta da solo.
"""
import json
import math
import os

from mathutils import Matrix, Vector

from kit import ROOT
from people.skeleton import REST, SIDES, Pose, along
from style import people as S

TAU = 2 * math.pi
with open(os.path.join(ROOT, 'src/shared/motions.json'), encoding='utf-8') as f:
    MOTIONS = json.load(f)


def smooth(a, b, t):
    k = min(1.0, max(0.0, (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


def path(t, *keys):
    """Un punto che passa per (istante, valore), fermandosi un attimo in ognuno."""
    keys = [(a, Vector(v)) for a, v in keys]
    if t <= keys[0][0]:
        return keys[0][1].copy()
    for (a, u), (b, v) in zip(keys, keys[1:]):
        if t <= b:
            return u.lerp(v, smooth(a, b, t))
    return keys[-1][1].copy()


def drop(at, feet):
    """Di quanto deve scendere il bacino perché le due gambe arrivino ai piedi. Sotto zero: può anche salire di tanto."""
    low = -1.0
    for s, (foot, *_) in feet.items():
        hip, knee, ankle = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
        long = 0.992 * ((hip - knee).length + (knee - ankle).length)
        aside = math.hypot(foot.x - hip.x - at.x, foot.y - hip.y - at.y)
        low = max(low, hip.z - foot.z - math.sqrt(max(long * long - aside * aside, 0.0)))
    return low


# Quanto sporge la suola dalla caviglia, davanti e dietro (wardrobe.py, `sneakers`), con la punta un po' in fuori.
_SOLE = [y * math.cos(S.toes) + k * (w + 0.006) * math.sin(S.toes) for y, w, _ in S.shoe for k in (-1, 1)]
TOE, HEEL = min(_SOLE) - 0.006, max(_SOLE) + 0.006


def rolled(pitch):
    """Una scarpa posata che si inclina gira sulla punta o sul tallone, e quel bordo resta fermo dov'è.
    Di quanto va in avanti e di quanto sale la caviglia: così la scarpa non entra mai nel pavimento e non scivola."""
    a, edge, high = math.radians(pitch), TOE if pitch > 0 else HEEL, S.ankle[1]
    return Vector((0, edge * (1 - math.cos(a)) - high * math.sin(a), high * (math.cos(a) - 1) - edge * math.sin(a)))


def stand(at=Vector(), feet=None, down=0.004, out=8, air='', **trunk):
    """Il busto in un punto, i piedi dove devono stare. feet: per ognuno (posto della caviglia, quanto va giù la punta). air: chi è alzato."""
    feet = feet or {s: (REST[f'foot_{s}'], 0.0) for s, _ in SIDES}
    p = Pose().trunk(down=max(down, drop(at, {s: f for s, f in feet.items() if s not in air})), back=at.y, side=at.x, **trunk)
    for s, (foot, pitch) in feet.items():
        p.leg(s, foot, pitch, out=out)
    return p


# ---------------------------------------------------------------- fermi
def breathing(t):
    """Respira, sposta il peso da un piede all'altro, si guarda intorno."""
    breath, sway = math.sin(TAU * t * 2), math.sin(TAU * t)
    look = 16 * (smooth(0.12, 0.24, t) - smooth(0.40, 0.52, t)) - 12 * (smooth(0.60, 0.72, t) - smooth(0.86, 0.98, t))
    return breath, stand(Vector((0.012 * sway, 0, 0)), down=0.007 - 0.003 * breath, roll=1.6 * sway, lean=1.0 + 0.9 * breath,
                         nod=-1.0 - 0.6 * breath, look=look, tilt=-1.2 * sway)


def idle(t):
    breath, p = breathing(t)
    for s, _ in SIDES:
        p.hang(s, forward=1.5 + 1.6 * breath, bend=16, out=9 + 0.8 * breath)
    return p


def hold(p, by=Vector()):
    """Le due mani sotto un collo, con i palmi in su: così va bene per tutte e tre le larghezze."""
    base = REST['prop'] + by
    p['prop'] = Matrix.Translation(by)
    for s, x in SIDES:
        p.touch(s, base + Vector((x * S.grasp[0], S.grasp[1], 0)), (0.75 * x, 0.55, -0.6), (-0.10 * x, -1, 0.10), (0, 0, 1))


def carry_idle(t):
    breath, p = breathing(t)
    hold(p, Vector((0.012 * math.sin(TAU * t), 0, 0.003 * breath - 0.004)))
    return p


# ---------------------------------------------------------------- camminare
def step(t, half, g):
    """La caviglia, dall'istante in cui il piede tocca terra: quanto è spostata da quando si sta fermi, e quanto va giù la punta.
    A terra la suola va indietro a velocità costante: se il corpo avanza, non scivola. In aria non scende mai sotto il pavimento."""
    stance = g['stance']
    if t < stance:
        k = t / stance
        pitch = smooth(0.55, 1.0, k) * g['push'] - (1 - smooth(0, 0.18, k)) * 16
        return Vector((0, -half + 2 * half * k, 0)) + rolled(pitch), pitch
    k = (t - stance) / (1 - stance)
    pitch = g['push'] * (1 - smooth(0, 0.55, k)) + g['trail'] * math.sin(math.pi * min(1, k / 0.5)) - 16 * smooth(0.5, 1, k)
    start, end = rolled(g['push']), rolled(-16)
    y = half - 2 * half * smooth(0, 1, k) + start.y * (1 - smooth(0, 0.4, k)) + end.y * smooth(0.6, 1, k)
    up = g['lift'] * math.sin(math.pi * k) + start.z * (1 - smooth(0, 0.5, k)) + end.z * smooth(0.6, 1, k)
    return Vector((0, y, max(up, rolled(pitch).z + 0.05 * math.sin(math.pi * k)))), pitch


def stride(t, lean, yaw, name='walk', g=S.gait):
    """Due passi: il sinistro tocca terra a 0, il destro a metà. Sotto mezzo ciclo di appoggio c'è un attimo in cui sono alzati tutti e due."""
    stance, half = g['stance'], MOTIONS[name]['stride'] * g['stance'] / 2
    feet = {}
    for s, late in (('l', 0.0), ('r', 0.5)):
        at, pitch = step((t + late) % 1.0, half, g)
        feet[s] = REST[f'foot_{s}'] + Vector((-0.012 if s == 'l' else 0.012, 0, 0)) + at, pitch
    beat = math.cos(2 * TAU * (t - stance / 2))                      # 1 a metà di ogni appoggio
    down = g['down'] - g['bounce'] * beat * (1 if stance > 0.5 else -1)
    at = Vector((0.010 * math.sin(TAU * (t + 0.02)), 0, 0))          # il peso va sul piede a terra
    return beat, stand(at, feet, down=down, out=4, lean=lean, yaw=yaw * math.cos(TAU * t), roll=2.0 * math.sin(TAU * t), nod=-1.5 - 1.0 * beat)


def walk(t, name='walk', g=S.gait):
    _, p = stride(t, g['lean'], g['yaw'], name, g)
    for s, x in SIDES:
        w = -x * math.cos(TAU * (t - 0.02))                          # il braccio va con la gamba opposta
        p.hang(s, forward=g['swing'] * w + 2, bend=g['elbow'] + 12 * max(0.0, w), out=11 - 3 * abs(w))
    return p


def run(t):
    """Come camminare, con passi lunghi: poco a terra, le ginocchia alte e i gomiti piegati."""
    return walk(t, 'run', S.sprint)


def carry(t):
    beat, p = stride(t, -2, 3)
    hold(p, Vector((0, 0, -S.gait['down'] * 0.55 + 0.007 * math.cos(2 * TAU * (t - S.gait['stance'] / 2 - 0.05)))))
    return p


def steer(p):
    """Le due mani appoggiate sul manico del carrello, da sopra: le dita scendono davanti, il pollice resta dalla parte di dentro. Il carrello sta
    fermo davanti alla persona, quindi le mani non seguono il passo."""
    y, z, _, r = S.cart['handle']
    for s, x in SIDES:
        p.touch(s, (x * S.hands, y - 0.004, z + r + 0.003), (0.80 * x, 0.55, -0.45), (0.06 * x, -1, -0.34), (0, -0.34, -1), long=1.15)


def push(t):
    _, p = stride(t, 7, 2)
    steer(p)
    return p


def push_idle(t):
    _, p = breathing(t)
    steer(p)
    return p


# ---------------------------------------------------------------- prendere
AHEAD = 0.70                                                         # quanto è lontano ciò che si prende, dal posto della persona
# L'anta sinistra del frigo 017, vista da chi le sta davanti: il perno, e dove sta la maniglia rispetto a lui. La destra è allo specchio.
HINGE, HANDLE, SWING = Vector((0.419, -0.576, 0)), Vector((-0.875, 0.056, 0)), 95
O = Vector()


def glide(a, b, t, soft=0.24):
    """Da 0 a 1 partendo e arrivando piano, e in mezzo sempre alla stessa velocità: la punta è più bassa che con `smooth`."""
    k = min(1.0, max(0.0, (t - a) / (b - a)))
    if k > 0.5:
        return 1 - glide(0, 1, 1 - k, soft)
    return (k * k / (2 * soft) if k < soft else k - soft / 2) / (1 - soft)


def go(t, *legs):
    """Un punto che si sposta e poi sta fermo. legs: (da quando, a quando, dove); si parte da zero."""
    at = O
    for a, b, to in legs:
        at = at.lerp(to, glide(a, b, t))
    return at


def throw(t, a, b, start, speed, to):
    """Da un punto in cui si passa a una certa velocità fino a uno in cui ci si ferma, senza strappi."""
    k, long = min(1.0, max(0.0, (t - a) / (b - a))), b - a
    return start * (1 + 2 * k) * (1 - k) ** 2 + speed * (long * k * (1 - k) ** 2) + to * (k * k * (3 - 2 * k))


def heel(s, foot, at, down):
    """Di quanto si inclina un piede a terra perché la gamba ci arrivi, in gradi: si alza il tallone, o la punta se il corpo va indietro.
    Il meno possibile; se non basta, quanto aiuta di più, e il resto lo fa il bacino che scende."""
    hip, knee, ankle = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
    long, hip = 0.990 * ((hip - knee).length + (knee - ankle).length), hip + Vector((at.x, at.y, -down))
    short = lambda pitch: (hip - foot - rolled(pitch)).length - long
    if short(0) <= 0:
        return 0.0
    found = []
    for most in (42.0, -24.0):
        best = min((most * k / 24 for k in range(25)), key=short)
        low, high = 0.0, best
        if short(best) < 0:
            for _ in range(12):
                mid = (low + high) / 2
                low, high = (mid, high) if short(mid) > 0 else (low, mid)
        found.append((max(0.0, short(high)), abs(high), high))
    return min(found)[2]


def walk_on(t, body, steps, down, **trunk):
    """Il busto segue `body(t)`; ogni piede sta fermo a terra, tranne quando fa un passo. steps: per ogni piede (da quando, a quando, dove)."""
    at, feet, up = body(t), {}, ''
    for s, _ in SIDES:
        foot, air = REST[f'foot_{s}'], None
        for a, b, to in steps[s]:
            to = REST[f'foot_{s}'] + to
            if a < t < b:
                k, first, last = (t - a) / (b - a), heel(s, foot, body(a), down(a)), heel(s, to, body(b), down(b))
                pitch = first * (1 - smooth(0, 0.7, k)) + last * smooth(0.6, 1, k) - 8 * math.sin(math.pi * k) * (1 if to.y < foot.y else -1) * smooth(0.4, 0.8, k)
                way = (foot + rolled(first)).lerp(to + rolled(last), smooth(0, 1, k))
                way.z = max(foot.z + rolled(pitch).z + 0.05 * math.sin(math.pi * k), way.z)
                air, up = (way, pitch), up + s
                break
            if t >= b:
                foot = to
        pitch = 0.0 if air else heel(s, foot, at, down(t))
        feet[s] = air or (foot + rolled(pitch), pitch)
    return stand(at, feet, down=down(t), out=6, air=up, **trunk)


# Come si arriva al ripiano, alle tre altezze. ahead: quanto si va avanti; lean, yaw, nod: quanto ci si china, si gira la spalla e si guarda in
# basso; down: quanto si scende sulle ginocchia (sotto zero: in punta di piedi); front, rear: dove si posano i due piedi, dal centro del corpo;
# up, long: di quanto si alza la spalla e si allunga il braccio; rest: a che altezza la mano aspetta. In basso ci si accuccia invece di chinarsi:
# la testa è grande, ed entrerebbe fra le assi. I piedi vanno tutti e due avanti: con uno indietro la gamba si piega dove non può. In alto, con i piedi a terra, si arriverebbe solo a 1,23.
REACH = {'low': dict(ahead=0.28, lean=14, down=0.310, yaw=28, nod=-12, front=-0.09, rear=-0.05, up=0.0, long=1.0, rest=0.74),
         'mid': dict(ahead=S.lunge, lean=9, down=0.012, yaw=15, nod=3, front=-0.07, rear=0.20, up=0.0, long=1.0, rest=S.rest),
         'high': dict(ahead=0.38, lean=0, down=-0.105, yaw=28, nod=-13, front=0.03, rear=0.06, up=0.060, long=1.25, rest=1.06)}


def tall(k, how, still):
    """Di quanto è sceso il bacino. In punta di piedi ci si va per ultimo e si torna giù per primi, quando i piedi sono sotto il corpo."""
    return still + (how['down'] - still) * (k if how['down'] > 0 else smooth(0.40, 1.0, k))


def lead(p, s, to, u, fingers, face, elbow, up=0.0, long=1.0):
    """Porta il palmo in `to`. Il braccio deve già pendere dal fianco: con u a zero resta com'è, con u a uno dita, palmo e gomito guardano
    dove si dice. Così il gesto parte e finisce nella posa di chi sta fermo, e la mano segue solo la sua strada."""
    way, out = along(1 if s == 'l' else -1)
    far = (Vector(to) - p[f'arm_{s}'] @ REST[f'arm_{s}'] - Vector((0, 0, up))).length - S.palm[0]
    long = min(long, max(1.0, far / (0.94 * (S.upper + S.fore))))          # il braccio si allunga solo quanto serve
    hand, (a, b, c) = p[f'hand_{s}'].to_3x3(), (p[f'{q}_{s}'] @ REST[f'{q}_{s}'] for q in ('arm', 'fore', 'hand'))
    p.touch(s, to, (b - (a + c) / 2).normalized().lerp(Vector(elbow).normalized(), u), (hand @ way).lerp(Vector(fingers).normalized(), u),
            (hand @ -out).lerp(Vector(face).normalized(), u), up=up, long=long)


def onto(p, k, to, how, u, elbow=(-0.55, 0.55, -0.7)):
    """La mano destra, che prende. k: quanto si è vicini al ripiano, da 0 a 1; u: quanto si è lontani dal fianco."""
    lead(p, 'r', to, u, Vector((0.30, -1, 0.15)).lerp(Vector((0.08, -1, 0.05)), k), Vector((0.9, 0.2, 0.3)).lerp(Vector((1, 0, 0.1)), k), elbow,
         up=how['up'] * smooth(0.4, 1.0, k), long=how['long'])


def back_arm(p, s, k):
    """La mano che non prende va indietro, come quando ci si allunga davvero: così non tocca né il ripiano né l'anta."""
    p.hang(s, forward=1.5 - 30 * k, bend=16 + 10 * k, out=9 + 3 * k)


def take(t, level):
    """Prende o posa su un ripiano aperto: un passo avanti con il piede destro, la mano sul pezzo, e indietro."""
    how, touch, still = REACH[level], MOTIONS[f'take_{level}']['touch'], 0.055
    there, back = (0.02, touch - 0.01), (touch + still, 0.93)
    F = Vector((0, -how['ahead'], 0))
    near = lambda t: glide(*there, t) - glide(*back, t)
    body = lambda t: go(t, (*there, F), (*back, O))
    steps = {'r': ((0.05, 0.33, F + Vector((0.01, how['front'], 0))), (0.60, 0.88, O)), 'l': ()}
    if level != 'mid':                                                # per accucciarsi e per alzarsi in punta di piedi servono tutti e due
        steps = {'r': ((0.05, 0.26, F + Vector((0.01, how['front'], 0))), (0.70, 0.93, O)), 'l': ((0.20, 0.40, F + Vector((-0.01, how['rear'], 0))), (0.55, 0.76, O))}
    k = near(t)
    p = walk_on(t, body, steps, lambda t: tall(near(t), how, 0.006), lean=1 + how['lean'] * k, yaw=how['yaw'] * k, look=-0.4 * how['yaw'] * k, nod=-1 + how['nod'] * k)
    p.hang('r', forward=1.5, bend=16, out=9)
    side, shelf = p.palm('r'), Vector((-0.10, -AHEAD, MOTIONS[f'take_{level}']['height']))
    # la mano parte dal fianco, passa davanti al corpo e va sul pezzo; torna per la stessa strada
    reach = glide(0.0, touch, t, 0.17) - glide(touch + still, 1.0, t, 0.17)
    bow = 0.08 * math.sin(math.pi * reach) if level == 'low' else 0   # in basso la mano arriva da sopra
    onto(p, reach, side.lerp(shelf, reach) + Vector((0, 0, bow)), how, smooth(0.0, 0.8, reach))
    back_arm(p, 'l', smooth(0.05, 0.40, t) * (1 - smooth(0.62, 0.97, t)))
    return p


def handle(t, door, hinge=1):
    """Dov'è la maniglia mentre l'anta si apre, e a che velocità va: segue i primi due istanti di `door`, partendo piano."""
    def at(t):
        q = HINGE + Matrix.Rotation(-math.radians(SWING * smooth(door[0], door[1], t)), 3, 'Z') @ HANDLE
        return Vector((hinge * q.x, q.y, S.pull[hinge < 0]))
    return at(t), (at(t + 0.001) - at(t - 0.001)) / 0.002


def away(speed, grip, hinge):
    """A che velocità la mano lascia la maniglia: rallenta, e intanto si scosta in fuori, perché l'anta le passi davanti senza toccarla."""
    out = Vector((grip.x - hinge * HINGE.x, grip.y - HINGE.y, 0)).normalized()
    return speed + out * S.off * MOTIONS['door_left_mid']['seconds']


def behind_door(t, level, hinge=1):
    """Prende un pezzo dietro un'anta. hinge: 1 se la cerniera è alla sinistra di chi prende, -1 se è a destra.

    Allunga la mano dalla parte della maniglia, dà uno strappo e intanto si scansa all'indietro: l'anta gli passa davanti. Poi va avanti, prende
    con la destra, torna indietro e lascia che l'anta si chiuda da sola."""
    m = MOTIONS[f"door_{'left' if hinge > 0 else 'right'}_{level}"]
    how, door, touch, (ready, done), still = REACH[level], m['door'], m['touch'], m['repeat'], 0.020
    N, B, F = (Vector((hinge * x, y, 0)) for x, y in (S.near, S.aside, (0, -how['ahead'])))
    let_go, clear, leaves, home = door[0] + S.tug, door[0] + 0.14, touch + still, (0.828, 0.996)     # lascia la maniglia; è già di lato; lascia il ripiano; torna al suo posto
    body = lambda t: go(t, (0.0, door[0] - 0.012, N), (door[0] - 0.012, clear, B), (ready, touch + (0.008 if level == 'low' else -0.022), F), (leaves, done, B), (*home, O))
    near = lambda t: glide(ready, touch, t) - glide(leaves, done, t)
    pull = smooth(0.0, door[0], t) * (1 - smooth(door[0], clear, t))
    dodge = glide(door[0] - 0.012, clear, t) - glide(ready, touch, t) + glide(leaves, done, t) - glide(*home, t)      # quanto ci si scansa: anche con la schiena
    # i passi: davanti sta sempre il piede di fuori, che è il primo a tornare indietro
    out, inner = ('r', 'l') if hinge > 0 else ('l', 'r')
    front, rear = F + Vector((0.01 * hinge, how['front'], 0)), F + Vector((-0.01 * hinge, how['rear'], 0))
    steps = {out: ((0.030, 0.125, N + Vector((-0.03 * hinge, 0.07, 0))), (door[0] + 0.050, clear - 0.002, B), (ready + 0.055, touch - 0.015, front), (leaves, leaves + 0.110, B), (0.885, 0.985, O)),
             inner: ((door[0] + 0.004, door[0] + 0.090, B), (ready + 0.005, touch - (0.045 if level == 'high' else 0.067), rear), (leaves + (0.025 if level == 'high' else 0.055), done - 0.010, B), (0.838, 0.930, O))}
    k = near(t)
    p = walk_on(t, body, steps, lambda t: tall(near(t), how, 0.010), lean=1 + 13 * pull - S.shy * dodge + how['lean'] * k, yaw=hinge * 24 * pull + how['yaw'] * k,
                look=-hinge * 14 * pull - 0.4 * how['yaw'] * k, nod=-1 + 0.6 * S.shy * dodge + how['nod'] * k)

    # la destra: aspetta davanti al petto, va sul ripiano, torna
    p.hang('r', forward=1.5, bend=16, out=9)
    side, wait = p.palm('r'), B + Vector((*S.wait[hinge < 0], how['rest'])) + (Vector((-0.03, -0.025, 0)) if level == 'low' else O)
    shelf = Vector((-0.10, -AHEAD, m['height']))
    lower = glide(done + 0.004, 0.975 if hinge > 0 else 0.84, t)                             # il pezzo è preso: la mano scende al fianco, come per metterlo via
    if hinge > 0:                                                     # apre con la destra
        grip, speed = handle(min(t, let_go), door)
        if t < let_go:
            reach = glide(0.0, door[0], t)
            to = side.lerp(grip, reach)
        else:
            reach, to = 1.0, throw(t, let_go, ready, grip, away(speed, grip, 1), wait)
        far = smooth(0.0, 1.0, reach)
    else:
        rise, forth = glide(0.225, ready, t), glide(0.275, ready, t)      # prima sale vicino al corpo, poi va in avanti: intanto l'anta le è passata accanto
        to, far = Vector((*side.lerp(wait, forth).xy, side.lerp(wait, rise).z)), smooth(0.0, 1.0, rise)
    if t > ready:
        to, far = wait.lerp(shelf, k), 1.0
    if t > done:
        to, far = wait.lerp(side, lower), 1 - smooth(0.0, 1.0, lower)
    tight = 1 - smooth(let_go, ready, t) if hinge > 0 else 0          # chi tira tiene il gomito basso e vicino: di là c'è l'altra anta, e forse qualcuno che la apre
    onto(p, k, to, how, far, Vector((-0.55, 0.55, -0.7)).lerp(Vector((S.tuck, 0.5, -0.85)), tight))

    if hinge > 0:
        back_arm(p, 'l', smooth(0.05, 0.25, t) * (1 - smooth(0.86, 0.99, t)))
        return p
    # apre con la sinistra, che poi va indietro
    p.hang('l', forward=1.5, bend=16, out=9)
    rest = p.palm('l')
    grip, speed = handle(min(t, let_go), door, -1)
    if t < let_go:
        reach = glide(0.0, door[0], t, 0.21)
        lead(p, 'l', rest.lerp(grip, reach), smooth(0.0, 1.0, reach), (-0.30, -1, 0.15), (-1, 0.25, 0), (-S.tuck, 0.5, -0.85))
    elif t < ready:
        lead(p, 'l', throw(t, let_go, ready, grip, away(speed, grip, -1), rest), 1 - smooth(let_go, ready, t), (-0.30, -1, 0.15), (-1, 0.25, 0), (0.55, 0.55, -0.7))
    else:
        back_arm(p, 'l', k)
    return p


# ---------------------------------------------------------------- un collo, con due mani
# Come in REACH. Davanti a uno scaffale del magazzino c'è meno posto: le assi arrivano a 52 cm da chi ci sta davanti. Quindi si va avanti di 20 cm
# e non di 33, e le braccia fanno il resto. rear: dove va il secondo piede, se si muove; hand: dove guardano le dita quando toccano la scatola.
LIFT = {'low': dict(ahead=0.200, lean=15, down=0.315, nod=-7, front=-0.05, rear=0.0, up=0.0, long=1.22, hand=(0, -0.75, -0.65)),
        'mid': dict(ahead=0.200, lean=4, down=0.012, nod=7, front=-0.06, rear=None, up=0.0, long=1.22, hand=(0, -1, -0.25)),
        'high': dict(ahead=0.190, lean=-1, down=-0.060, nod=-12, front=-0.02, rear=0.04, up=0.045, long=1.22, hand=(0, -1, 0.30))}
# Il centro della scatola quando tocca il ripiano; e, ai suoi fianchi, i palmi: metà larghezza, quanto più vicini del centro, quanto sopra la base.
SPOT, SIDE = 0.70, Vector((0.225, 0.10, 0.12))


def lift(t, level):
    """Prende o posa un collo. Comincia e finisce come chi ce l'ha fra le braccia: così vale in tutti e due i versi."""
    m = MOTIONS[f'lift_{level}']
    how, touch, still = LIFT[level], m['touch'], 0.040
    there, back = (0.02, touch - 0.01), (touch + still, 0.93)
    F, r = Vector((0, -how['ahead'], 0)), glide(0.0, touch, t, 0.30) - glide(touch + still, 1.0, t, 0.30)
    near = lambda t: glide(*there, t) - glide(*back, t)
    body = lambda t: go(t, (*there, F), (*back, O))
    first = F + Vector((-0.01, how['front'], 0))
    steps = {'r': ((0.05, 0.36, first), (0.60, 0.91, O)), 'l': ()}
    if how['rear'] is not None:                                       # per accucciarsi servono tutti e due
        steps = {'r': ((0.03, 0.24, first), (0.72, 0.93, O)), 'l': ((0.20, 0.41, F + Vector((0.01, how['rear'], 0))), (0.54, 0.75, O))}
    k = near(t)
    p = walk_on(t, body, steps, lambda t: tall(near(t), how, 0.006), lean=1 + how['lean'] * k, nod=-1 + how['nod'] * k)
    # le mani partono da sotto la scatola e arrivano ai suoi fianchi. Vanno prima avanti e poi su o giù: così lei non passa dentro il viso né le ginocchia
    turned, forth = math.radians(90) * smooth(0.15, 0.95, r), 1 - (1 - r) ** 1.4
    start, end = HELD, Vector((SIDE.x, SIDE.y - SPOT, m['height']))
    at = Vector((start.x + (end.x - start.x) * smooth(0, 1, r), start.y + (end.y - start.y) * forth, start.z + (end.z - start.z) * r))
    for s, x in SIDES:
        p.touch(s, (x * at.x, at.y, at.z), Vector((0.75 * x, 0.55, -0.6)).lerp(Vector((1.1 * x, 0.35, -0.45)), r), Vector((-0.10 * x, -1, 0.10)).lerp(Vector(how['hand']), r),
                (-x * math.sin(turned), 0, math.cos(turned)), up=how['up'] * r, long=1 + (how['long'] - 1) * smooth(0, 0.6, r))
    under = HELD - REST['prop'] - LOW
    p['prop'] = Matrix.Translation(Vector((0, at.y, at.z)) - Vector((0, *under.lerp(SIDE, r)[1:])) - REST['prop'])
    return p


# Chi porta un collo tiene le braccia tese e non arriva proprio sotto il suo centro: qui dove sta davvero il palmo sinistro, quando il gesto comincia.
LOW = Vector((0, 0, -0.004))
HELD = stand(down=0.006, lean=1, nod=-1)
hold(HELD, LOW)
HELD = HELD.palm('l')


# ---------------------------------------------------------------- montare, passare la spesa, pagare, scuotere la testa
def turning(p, s, at, thumb, elbow):
    """Una mano chiusa su un manico: il palmo in `at`, il pollice verso `thumb`, le dita in avanti."""
    way, thumb = Vector((0, -1, 0)), Vector(thumb)
    p.touch(s, at, elbow, way, thumb.cross(way) * (1 if s == 'r' else -1), long=1.15)


def build(t):
    """Stringe un bullone con la chiave: due colpi in giù per ogni ciclo, e l'altra mano tiene fermo il pezzo."""
    u = (t * 2) % 1.0
    push = smooth(0.06, 0.46, u) - smooth(0.58, 0.98, u)               # 0 con la chiave in alto, 1 in basso
    sway = math.sin(TAU * t)
    feet = {'r': (REST['foot_r'] + Vector((-0.01, -0.24, 0)), 0.0), 'l': (REST['foot_l'] + Vector((0.02, -0.04, 0)), 0.0)}
    p = stand(Vector((-0.02 + 0.008 * sway, -0.17 - 0.012 * push, 0)), feet, down=0.030 + 0.026 * push, lean=8 + 6 * push, yaw=9 - 10 * push, roll=-2.5 * push, nod=9 + 2 * push, look=-3)
    angle = math.radians(-40 + 74 * push)                              # il manico sta a destra del bullone, e scende
    thumb = Vector((math.cos(angle), 0, math.sin(angle)))
    turning(p, 'r', Vector(S.bolt) - thumb * S.wrench['reach'], thumb, (-0.9, 0.35, -0.5))
    p.touch('l', (0.185, S.bolt[1] + 0.03, S.bolt[2] + 0.115 - 0.010 * push), (0.8, 0.4, -0.6), (-0.15, -0.35, 1), (0, -1, -0.2), long=1.15)
    return p


def scan(t):
    """Fa passare un prodotto sul lettore dei codici: la destra lo prende dalla parte del cliente e lo porta sul vetro, la sinistra lo mette via."""
    glass = smooth(0.06, MOTIONS['scan']['touch'], t) - smooth(0.56, 0.98, t)       # 0 dov'è la spesa, 1 sul vetro
    helps = smooth(0.40, 0.62, t) - smooth(0.66, 0.98, t)
    feet = {'r': (REST['foot_r'] + Vector((-0.01, -0.25, 0)), 0.0), 'l': (REST['foot_l'] + Vector((0.01, -0.10, 0)), 0.0)}
    p = stand(Vector((-0.030 + 0.045 * glass, -0.215 + 0.015 * glass, 0)), feet, down=0.012, lean=11 - 3 * glass, yaw=20 - 22 * glass, roll=-1.5 + 3 * glass, nod=10, look=-20 + 22 * glass)
    over = 0.05 * math.sin(math.pi * smooth(0.56, 0.98, t))            # torna indietro passando un po' più in alto
    right = Vector((-0.250, -0.700, 0.860)).lerp(Vector((0.030, -0.690, 0.835)), glass) + Vector((0, 0, over))
    left = Vector((0.235, -0.545, 0.850)).lerp(Vector((0.120, -0.640, 0.860)), helps)
    p.touch('r', right, (-0.9, 0.4, -0.4), (0.15 + 0.2 * glass, -1, -0.20), (0.75, 0, -0.65), long=1.2)
    p.touch('l', left, (0.9, 0.4, -0.4), (-0.35, -1, -0.15), (-0.75, 0, -0.65), long=1.2)
    return p


def pay(t):
    """Appoggia la carta sul lettore, arrivandoci da sopra, e la mano torna al fianco."""
    m = MOTIONS['pay']
    touch, still = m['touch'], 0.070
    k = glide(0.0, touch, t, 0.22) - glide(touch + still, 1.0, t, 0.22)
    feet = {'r': (REST['foot_r'], 0.0), 'l': (REST['foot_l'], 0.0)}
    p = stand(Vector((-0.010 * k, -0.095 * k, 0)), feet, down=0.006 + 0.004 * k, lean=1 + 11 * k, yaw=18 * k, nod=-1 + 8 * k, look=-14 * k)
    p.hang('r', forward=1.5, bend=16, out=9)
    side, reader = p.palm('r'), Vector((-0.12, -0.56, m['height']))
    lead(p, 'r', side.lerp(reader, k) + Vector((0, 0, 0.060 * math.sin(math.pi * k))), smooth(0.0, 0.8, k), (0.05, -1, -0.45), (0, 0.35, -1), (-0.7, 0.5, -0.5))
    p.hang('l', forward=1.5 - 5 * k, bend=16, out=9)
    return p


def shake(t):
    """Guarda, e scuote la testa: allarga un po' le mani, perché si capisca anche dall'alto."""
    k = smooth(0.0, 0.28, t) - smooth(0.72, 1.0, t)
    turn = 27 * math.sin(TAU * 2.0 * (t - 0.14) / 0.72) if 0.14 < t < 0.86 else 0.0
    p = stand(down=0.006 + 0.004 * k, lean=1 - 2 * k, nod=-1 + 7 * k, look=turn * k, yaw=-0.10 * turn * k, tilt=0.05 * turn * k)
    for s, _ in SIDES:
        p.hang(s, forward=1.5 + 10 * k, bend=16 + 34 * k, out=9 + 17 * k, twist=-35 * k)
    return p


CLIPS = {'idle': idle, 'walk': walk, 'carry': carry, 'carry_idle': carry_idle, 'build': build, 'scan': scan, 'pay': pay, 'shake': shake, 'push': push,
         'push_idle': push_idle, 'run': run}
for level in REACH:
    CLIPS[f'take_{level}'] = lambda t, level=level: take(t, level)
    CLIPS[f'lift_{level}'] = lambda t, level=level: lift(t, level)
    for way, hinge in (('left', 1), ('right', -1)):
        CLIPS[f'door_{way}_{level}'] = lambda t, level=level, hinge=hinge: behind_door(t, level, hinge)
