"""L'ossatura comune: 17 ossa. Le altezze le dice lo stile (docs/tecnica/modelli.md, 8.1).

I pezzi si costruiscono con le braccia aperte, a `spread` gradi dal fianco: così l'ascella si modella e si piega bene
in tutti i versi. Le braccia lungo i fianchi, i passi e i gesti sono pose, e stanno in clips.py.
Una posa è un dizionario: per ogni osso, la matrice che porta la forma dal modello alla posa.
"""
import math

from mathutils import Matrix, Vector

from style import people as S

SIDES = (('l', 1), ('r', -1))                       # la sinistra della persona è verso +X: guarda verso -Y
SPREAD = math.radians(S.spread)
UP, FRONT = Vector((0, 0, 1)), Vector((0, -1, 0))


def along(x):
    """La direzione del braccio aperto, e il lato di fuori."""
    return Vector((x * math.sin(SPREAD), 0, -math.cos(SPREAD))), Vector((x * math.cos(SPREAD), 0, math.sin(SPREAD)))


def _bones():
    out = {'hips': (None, (0, 0, S.hips), (0, 0, S.spine)), 'spine': ('hips', (0, 0, S.spine), (0, 0, S.chest)),
           'chest': ('spine', (0, 0, S.chest), (0, 0, S.neck)), 'head': ('chest', (0, 0.005, S.neck), (0, 0.005, S.crown))}
    for s, x in SIDES:
        way, _ = along(x)
        shoulder = Vector((x * S.shoulder[0], 0, S.shoulder[1]))
        elbow = shoulder + way * S.upper
        wrist = elbow + way * S.fore
        hip, knee, ankle = (Vector((x * p[0], 0, p[1])) for p in (S.hip, S.knee, S.ankle))
        out |= {f'arm_{s}': ('chest', shoulder, elbow), f'fore_{s}': (f'arm_{s}', elbow, wrist), f'hand_{s}': (f'fore_{s}', wrist, wrist + way * S.hand),
                f'thigh_{s}': ('hips', hip, knee), f'shin_{s}': (f'thigh_{s}', knee, ankle), f'foot_{s}': (f'shin_{s}', ankle, ankle + Vector((0, -0.12, -S.ankle[1] * 0.6)))}
    y, z = S.load
    out['prop'] = (None, (0, y, z), (0, y - 0.10, z))             # il centro della base di ciò che si porta con due mani
    return out


BONES = _bones()
NAMES = list(BONES)
REST = {b: Vector(v[1]) for b, v in BONES.items()}


def palm(x):
    """Il centro del palmo, a braccia aperte, sulla pelle."""
    way, out = along(x)
    return REST['hand_l' if x > 0 else 'hand_r'] + way * S.palm[0] - out * S.palm[1]


# ---------------------------------------------------------------- pose
def turn(axis, degrees):
    return Matrix.Rotation(math.radians(degrees), 3, axis)


def about(parent, joint, rotation):
    j = Vector(joint)
    return parent @ (Matrix.Translation(j) @ rotation.to_4x4() @ Matrix.Translation(-j))


def frame(along_, side):
    """Tre assi: lungo l'osso, il lato (raddrizzato), il terzo."""
    a = along_.normalized()
    b = (side - a * side.dot(a)).normalized()
    return Matrix((a, b, a.cross(b))).transposed()


def swing(p0, p1, q0, q1, side0, side1):
    """Porta un osso da p0-p1 a q0-q1, con il lato side0 che finisce verso side1."""
    r = frame(q1 - q0, side1) @ frame(p1 - p0, side0).inverted()
    return Matrix.Translation(q0) @ r.to_4x4() @ Matrix.Translation(-p0)


def reach(parent, a, b, c, target, bend, rest_bend, up=0.0, long=1.0):
    """Due ossa che arrivano a `target`: il ginocchio o il gomito va verso `bend`. Se è troppo lontano si fermano tese.
    up: di quanto si alza la spalla. long: di quanto si allungano; la manica si tira con loro."""
    A, target = parent @ a + Vector((0, 0, up)), Vector(target)
    la, lb = (b - a).length * long, (c - b).length * long
    way = target - A
    d = min(max(way.length, abs(la - lb) + 1e-4), (la + lb) * 0.9995)
    way = way.normalized()
    k = max(-1.0, min(1.0, (la * la + d * d - lb * lb) / (2 * la * d)))
    side = Vector(bend)
    side = (side - way * side.dot(way)).normalized()
    B, C = A + way * (la * k) + side * (la * math.sqrt(1 - k * k)), A + way * d
    return swing(a, b, A, B, rest_bend, side), swing(b, c, B, C, rest_bend, side), C


class Pose(dict):
    """Una posa, un pezzo alla volta: prima il busto, poi gambe e braccia."""

    def trunk(self, down=0.0, back=0.0, lean=0.0, yaw=0.0, roll=0.0, side=0.0, nod=0.0, look=0.0, tilt=0.0):
        """down e back: di quanto scende e arretra il bacino. lean: quanto ci si china. yaw: quanto girano le spalle, contro il bacino."""
        base = Matrix.Translation((side, back, -down))
        self['hips'] = about(base, REST['hips'], turn('Z', -yaw * 0.45) @ turn('Y', roll) @ turn('X', lean * 0.25))
        self['spine'] = about(self['hips'], REST['spine'], turn('Z', yaw * 0.6) @ turn('Y', -roll * 0.6) @ turn('X', lean * 0.35))
        self['chest'] = about(self['spine'], REST['chest'], turn('Z', yaw * 0.85) @ turn('Y', -roll * 0.6) @ turn('X', lean * 0.40))
        self['head'] = about(self['chest'], REST['head'], turn('Z', look - yaw * 0.9) @ turn('Y', tilt) @ turn('X', nod - lean * 0.6))
        self['prop'] = Matrix.Identity(4)
        return self

    def leg(self, s, foot, pitch=0.0, out=0.0):
        """Mette la caviglia in `foot`; pitch: la punta va giù (positivo) o su."""
        a, b, c = REST[f'thigh_{s}'], REST[f'shin_{s}'], REST[f'foot_{s}']
        x = 1 if s == 'l' else -1
        self[f'thigh_{s}'], self[f'shin_{s}'], at = reach(self['hips'], a, b, c, foot, (0.10 * x, -1, 0.1), Vector((0, -1, 0)))
        self[f'foot_{s}'] = Matrix.Translation(at) @ (turn('Z', out * x) @ turn('X', pitch)).to_4x4() @ Matrix.Translation(-c)
        return at

    def hang(self, s, forward=0.0, bend=10.0, out=6.0, twist=0.0):
        """Il braccio lungo il fianco: quanto va avanti, quanto si piega il gomito, quanto si stacca dal corpo."""
        x = 1 if s == 'l' else -1
        way, side = along(x)
        self[f'arm_{s}'] = about(self['chest'], REST[f'arm_{s}'], turn('X', -forward) @ turn('Y', x * (S.spread - out)) @ Matrix.Rotation(math.radians(twist * x), 3, way))
        self[f'fore_{s}'] = about(self[f'arm_{s}'], REST[f'fore_{s}'], Matrix.Rotation(math.radians(bend), 3, way.cross(FRONT)))
        self[f'hand_{s}'] = about(self[f'fore_{s}'], REST[f'hand_{s}'], Matrix.Rotation(math.radians(bend * 0.12), 3, way.cross(FRONT)))

    def wrist(self, s, target, elbow, fingers=None, face=None, up=0.0, long=1.0):
        """Porta il polso in `target`, con il gomito verso `elbow`. fingers e face: dove guardano le dita e il palmo."""
        x = 1 if s == 'l' else -1
        way, side = along(x)
        self[f'arm_{s}'], self[f'fore_{s}'], at = reach(self['chest'], REST[f'arm_{s}'], REST[f'fore_{s}'], REST[f'hand_{s}'], target, elbow, -FRONT, up, long)
        rotation = self[f'fore_{s}'].to_3x3() if fingers is None else frame(Vector(fingers), Vector(face)) @ frame(way, -side).inverted()
        self[f'hand_{s}'] = Matrix.Translation(at) @ rotation.to_4x4() @ Matrix.Translation(-REST[f'hand_{s}'])
        return at

    def touch(self, s, target, elbow, fingers, face, up=0.0, long=1.0):
        """Come `wrist`, ma in `target` ci va il palmo."""
        f, n = Vector(fingers).normalized(), Vector(face)
        n = (n - f * n.dot(f)).normalized()
        return self.wrist(s, Vector(target) - f * S.palm[0] - n * S.palm[1], elbow, f, n, up, long)

    def palm(self, s):
        return self[f'hand_{s}'] @ palm(1 if s == 'l' else -1)

    def move(self, by):
        """Sposta tutto il corpo, tranne le gambe se si rimettono dopo."""
        t = Matrix.Translation(by)
        for b in self:
            if b != 'prop':
                self[b] = t @ self[b]
