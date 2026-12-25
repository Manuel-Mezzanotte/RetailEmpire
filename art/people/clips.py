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
from people.skeleton import REST, SIDES, Pose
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
    """Di quanto deve scendere il bacino perché le due gambe arrivino ai piedi."""
    low = 0.0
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


def stand(at=Vector(), feet=None, down=0.004, out=8, **trunk):
    """Il busto in un punto, i piedi dove devono stare. feet: per ognuno (posto della caviglia, quanto va giù la punta)."""
    feet = feet or {s: (REST[f'foot_{s}'], 0.0) for s, _ in SIDES}
    p = Pose().trunk(down=max(down, drop(at, feet)), back=at.y, side=at.x, **trunk)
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
def step(t, half, stance):
    """La caviglia, dall'istante in cui il piede tocca terra: quanto è spostata da quando si sta fermi, e quanto va giù la punta.
    A terra la suola va indietro a velocità costante: se il corpo avanza, non scivola. In aria non scende mai sotto il pavimento."""
    g = S.gait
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


def stride(t, lean, yaw):
    """Due passi: il sinistro tocca terra a 0, il destro a metà. Sotto mezzo ciclo di appoggio c'è un attimo in cui sono alzati tutti e due."""
    g = S.gait
    stance, half = g['stance'], MOTIONS['walk']['stride'] * g['stance'] / 2
    feet = {}
    for s, late in (('l', 0.0), ('r', 0.5)):
        at, pitch = step((t + late) % 1.0, half, stance)
        feet[s] = REST[f'foot_{s}'] + Vector((-0.012 if s == 'l' else 0.012, 0, 0)) + at, pitch
    beat = math.cos(2 * TAU * (t - stance / 2))                      # 1 a metà di ogni appoggio
    down = g['down'] - g['bounce'] * beat * (1 if stance > 0.5 else -1)
    at = Vector((0.010 * math.sin(TAU * (t + 0.02)), 0, 0))          # il peso va sul piede a terra
    return beat, stand(at, feet, down=down, out=4, lean=lean, yaw=yaw * math.cos(TAU * t), roll=2.0 * math.sin(TAU * t), nod=-1.5 - 1.0 * beat)


def walk(t):
    g, (_, p) = S.gait, stride(t, S.gait['lean'], S.gait['yaw'])
    for s, x in SIDES:
        w = -x * math.cos(TAU * (t - 0.02))                          # il braccio va con la gamba opposta
        p.hang(s, forward=g['swing'] * w + 2, bend=g['elbow'] + 12 * max(0.0, w), out=11 - 3 * abs(w))
    return p


def carry(t):
    beat, p = stride(t, -2, 3)
    hold(p, Vector((0, 0, -S.gait['down'] * 0.55 + 0.007 * math.cos(2 * TAU * (t - S.gait['stance'] / 2 - 0.05)))))
    return p


# ---------------------------------------------------------------- prendere
AHEAD = 0.70                                                         # quanto è lontano ciò che si prende, dal posto della persona
# L'anta sinistra del frigo 017, vista da chi le sta davanti: il perno, e dove sta la maniglia rispetto a lui.
HINGE, HANDLE, SWING = Vector((0.419, -0.576, 0)), Vector((-0.889, 0.056, 0)), 95


def hop(t, *spans):
    """Il piede si alza mentre si sposta."""
    return sum(0.045 * math.sin(math.pi * (t - a) / (b - a)) for a, b in spans if a < t < b)


def handle(t, door, height):
    """Dov'è la maniglia mentre l'anta si apre: segue i primi due istanti di `door`, partendo e arrivando piano."""
    a = -math.radians(SWING * smooth(door[0], door[1], t))
    return HINGE + Matrix.Rotation(a, 3, 'Z') @ HANDLE + Vector((0, 0, height))


def behind_door(t, height, hinge=1):
    """Prende un pezzo dietro un'anta. hinge: 1 se la cerniera è alla sinistra di chi prende.

    Tende la mano alla maniglia, tira e intanto fa un passo indietro e uno di lato: l'anta gli passa davanti. Poi si
    allunga dentro, torna indietro con il pezzo e lascia che l'anta si chiuda da sola."""
    door = MOTIONS['door_left_mid']['door']
    O, B, F = Vector(), Vector((*S.aside, 0)), Vector((0, -S.lunge, 0))
    leave = door[0] + 0.02                                            # tira, e quando l'anta si muove comincia a scansarsi
    at = path(t, (0.0, O), (door[0], Vector((*S.near, 0))), (leave, Vector((*S.near, 0))), (S.away, B), (0.24, B), (0.43, F), (0.54, F), (0.74, B), (0.90, B), (1.0, O))
    right = path(t, (0.045, O), (0.125, B), (0.25, B), (0.37, F + Vector((0, -0.08, 0))), (0.60, F + Vector((0, -0.08, 0))), (0.74, B), (0.93, B), (1.0, O))
    left = path(t, (0.12, O), (0.195, B), (0.30, B), (0.43, Vector((0, -0.02, 0))), (0.54, Vector((0, -0.02, 0))), (0.67, B), (0.89, B), (0.97, O))
    tip = 22 * smooth(0.36, 0.43, t) * (1 - smooth(0.52, 0.57, t))    # allungandosi, il tallone dietro si alza
    lifts = {'r': hop(t, (0.045, 0.125), (0.25, 0.37), (0.60, 0.74), (0.93, 1.0)), 'l': hop(t, (0.12, 0.195), (0.30, 0.43), (0.54, 0.67), (0.89, 0.97))}
    feet = {'r': (REST['foot_r'] + right + Vector((0, 0, lifts['r'])), 0.0), 'l': (REST['foot_l'] + left + Vector((0, 0, lifts['l'])) + rolled(tip), tip)}
    pull, grab = smooth(0.0, 0.075, t) * (1 - smooth(0.10, 0.20, t)), smooth(0.24, 0.43, t) * (1 - smooth(0.54, 0.74, t))
    p = stand(at, feet, out=6, lean=1 + 12 * pull + 8 * grab, yaw=28 * pull + 15 * grab, look=-16 * pull - 6 * grab, nod=3 * grab)

    p.hang('r', forward=1.5, bend=16, out=9)                          # la mano: dal fianco alla maniglia, davanti al petto, sul ripiano
    side, wait = p.palm('r'), at + Vector((-0.13, -S.reach, S.rest))
    shelf = Vector((-0.10, -AHEAD, height))
    if t < 0.24:
        grip = handle(t, door, S.pull)
        to = side.lerp(grip, smooth(0.0, door[0], t)) if t < door[0] else grip.lerp(wait, smooth(door[0] + 0.045, 0.235, t))
        fingers, face = Vector((0.30, -1, 0.15)), Vector((1, 0.25, 0)).lerp(Vector((0.9, 0.2, 0.3)), smooth(door[0] + 0.045, 0.235, t))
    else:
        to = path(t, (0.24, wait), (0.43, shelf), (0.50, shelf), (0.76, wait), (0.80, wait), (1.0, side))
        fingers, face = Vector((0.30, -1, 0.15)).lerp(Vector((0.08, -1, 0.05)), grab), Vector((0.9, 0.2, 0.3)).lerp(Vector((1, 0, 0.1)), grab)
    p.touch('r', to, (-0.55, 0.55, -0.7), fingers, face)
    if t > 0.80 or t < 0.085:                                         # vicino al fianco la mano torna com'è da ferma
        k = smooth(0.80, 1.0, t) if t > 0.80 else 1 - smooth(0.0, 0.07, t)
        q = Pose(p)
        q.hang('r', forward=1.5, bend=16, out=9)
        for b in ('arm_r', 'fore_r', 'hand_r'):
            p[b] = mix(p, q, b, k)
    back = smooth(0.03, 0.17, t) * (1 - smooth(0.84, 0.98, t))        # l'altra va indietro: l'anta le passa accanto
    p.hang('l', forward=1.5 - 30 * back, bend=16 + 10 * back, out=9 + 3 * back)
    return p


def mix(p, q, bone, k):
    """Fra due pose dello stesso osso: si mescola la rotazione, e il posto resta attaccato all'osso di prima."""
    a, b, joint = p[bone], q[bone], REST[bone]
    turn = a.to_quaternion().slerp(b.to_quaternion(), k).to_matrix()
    return Matrix.Translation((a @ joint).lerp(b @ joint, k)) @ turn.to_4x4() @ Matrix.Translation(-joint)


CLIPS = {'idle': idle, 'walk': walk, 'carry': carry, 'carry_idle': carry_idle, 'door_left_mid': lambda t: behind_door(t, 0.95)}
