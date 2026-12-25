"""I movimenti, calcolati: nessuna posa è fatta a mano (docs/tecnica/modelli.md, 8.5).

Durate, contatti e istanti dell'anta stanno in src/shared/motions.json: qui si leggono, non si riscrivono.
Ogni movimento è una funzione da un numero fra 0 e 1 a una posa. Mani e piedi hanno un posto da raggiungere, quindi
con uno scheletro più alto o più basso il gesto si adatta da solo.
"""
import math

from mathutils import Matrix, Vector

from people.skeleton import REST, SIDES, Pose, turn
from style import people as S

TAU = 2 * math.pi


def smooth(a, b, t):
    k = min(1.0, max(0.0, (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


def stand(pose, spread=0.0, out=8):
    """I due piedi a terra, dove sono quando la persona sta ferma."""
    for s, x in SIDES:
        pose.leg(s, REST[f'foot_{s}'] + Vector((spread * x, 0, 0)), out=out)


def idle(t):
    """Ferma ma viva: respira, sposta il peso da un piede all'altro, si guarda intorno."""
    p, breath, sway = Pose(), math.sin(TAU * t * 2), math.sin(TAU * t)
    look = 16 * (smooth(0.12, 0.24, t) - smooth(0.40, 0.52, t)) - 12 * (smooth(0.60, 0.72, t) - smooth(0.86, 0.98, t))
    p.trunk(down=0.007 - 0.003 * breath, side=0.012 * sway, roll=1.6 * sway, lean=1.0 + 0.9 * breath, nod=-1.0 - 0.6 * breath, look=look, tilt=-1.2 * sway)
    stand(p)
    for s, x in SIDES:
        p.hang(s, forward=1.5 + 1.6 * breath, bend=16, out=9 + 0.8 * breath)
    return p


CLIPS = {'idle': idle}
