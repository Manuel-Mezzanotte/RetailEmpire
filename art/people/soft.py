"""Una pelle morbida: solidi semplici fusi insieme, che dicono dove passa la superficie di un corpo o di un vestito.

Le maglie le facciamo noi, con i vertici dove servono alle giunture; qui si trova solo il posto giusto di ognuno.
Così spalle, collo e cavallo sono raccordati, e una misura diversa dello stile sposta tutto insieme.
"""
import numpy as np


def ease(a, b, x):
    """Da 0 a 1 fra a e b, con partenza e arrivo morbidi."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Soft:
    """Negativa dentro, positiva fuori. `blend` è quanto è larga la fusione fra un solido e quelli prima, in metri."""

    def __init__(self, blend=0.03):
        self.blend, self.parts = blend, []

    def _add(self, f, blend):
        self.parts.append((f, self.blend if blend is None else blend))
        return self

    def ball(self, at, size, blend=None):
        """Un uovo: centro e mezze misure sui tre assi."""
        c, r = np.array(at, float), np.array(size, float) * np.ones(3)

        def f(p):
            q = (p - c) / r
            k0 = np.linalg.norm(q, axis=1)
            k1 = np.linalg.norm(q / r, axis=1)
            return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
        return self._add(f, blend)

    def cone(self, a, b, ra, rb, flat=1.0, blend=None):
        """Da un punto a un altro, con due raggi. `flat` è quanto è profondo rispetto a quanto è largo."""
        s = np.array([1, 1 / flat, 1.0])
        a, b = np.array(a, float) * s, np.array(b, float) * s
        ab = b - a

        def f(p):
            q = p * s - a
            t = np.clip(q @ ab / (ab @ ab), 0, 1)
            return (np.linalg.norm(q - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)) * min(1.0, flat)
        return self._add(f, blend)

    def stack(self, rows, square=2.0, blend=None):
        """Fette una sopra l'altra: (quota, mezza larghezza, mezza profondità, quanto sta indietro). In cima e in fondo è tagliato."""
        rows = np.array(sorted(rows), float)

        def f(p):
            w, d, y = (curve(rows[:, 0], rows[:, k], p[:, 2]) for k in (1, 2, 3))
            q = (np.abs(p[:, 0] / w) ** square + np.abs((p[:, 1] - y) / d) ** square) ** (1 / square)
            side, end = (q - 1) * np.minimum(w, d), np.maximum(rows[0, 0] - p[:, 2], p[:, 2] - rows[-1, 0])
            return np.hypot(np.maximum(side, 0), np.maximum(end, 0)) + np.minimum(np.maximum(side, end), 0)
        return self._add(f, blend)

    def __call__(self, p):
        p = np.atleast_2d(np.asarray(p, float))
        out = None
        for f, k in self.parts:
            d = f(p)
            if out is None:
                out = d
            else:
                h = np.clip(0.5 + 0.5 * (out - d) / k, 0, 1)
                out = out + (d - out) * h - k * h * (1 - h)
        return out

    def exit(self, o, d, far=0.6, steps=240):
        """Da un punto dentro, lungo una direzione, fino alla pelle: il primo posto da cui si esce."""
        o, d = np.atleast_2d(np.asarray(o, float)), np.atleast_2d(np.asarray(d, float))
        o, d = np.broadcast_arrays(o, d)
        d = d / np.linalg.norm(d, axis=1)[:, None]
        t = np.linspace(0, far, steps + 1)
        v = self((o[:, None] + d[:, None] * t[None, :, None]).reshape(-1, 3)).reshape(len(o), -1)
        if (v[:, 0] > 0).any():
            raise ValueError(f'Un raggio parte da fuori: {o[v[:, 0] > 0][0].round(3).tolist()}')
        out = (v[:, :-1] <= 0) & (v[:, 1:] > 0)
        if not out.any(1).all():
            raise ValueError(f'Un raggio non esce: {o[~out.any(1)][0].round(3).tolist()}')
        k = out.argmax(1)
        lo, hi = t[k], t[k + 1]
        for _ in range(24):
            mid = (lo + hi) / 2
            inside = self(o + d * mid[:, None]) <= 0
            lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
        return o + d * hi[:, None]

    def slope(self, p, h=1e-4):
        """La direzione che esce dalla pelle, in ogni punto."""
        p = np.atleast_2d(np.asarray(p, float))
        g = np.stack([self(p + h * e) - self(p - h * e) for e in np.eye(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]

    def snap(self, p, turns=5):
        """Porta ogni punto sulla pelle, per la strada più corta."""
        p = np.array(np.atleast_2d(p), float)
        for _ in range(turns):
            p -= self.slope(p) * np.clip(self(p), -0.03, 0.03)[:, None]
        return p


def curve(x, y, at):
    """Una curva morbida per i punti (x, y), senza gobbe fra l'uno e l'altro (Fritsch-Carlson); fuori resta ferma."""
    x, y, at = np.asarray(x, float), np.asarray(y, float), np.asarray(at, float)
    if len(x) == 1:
        return np.full_like(at, y[0])
    h, s = np.diff(x), np.diff(y) / np.diff(x)
    m = np.concatenate([[s[0]], np.where(s[:-1] * s[1:] > 0, 2 * s[:-1] * s[1:] / np.where(s[:-1] + s[1:] == 0, 1, s[:-1] + s[1:]), 0), [s[-1]]])
    at = np.clip(at, x[0], x[-1])
    i = np.clip(np.searchsorted(x, at, side='right') - 1, 0, len(h) - 1)
    t = (at - x[i]) / h[i]
    return ((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i]
            + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])


def relax(p, faces, skin, free, turns=6, pull=0.5):
    """Allarga i vertici in modo uguale, senza lasciare la pelle: niente quadri stirati. `free` dice chi si può muovere."""
    p = np.array(p, float)
    near = [set() for _ in p]
    for f in faces:
        for i, v in enumerate(f):
            near[v] |= {f[i - 1], f[(i + 1) % len(f)]}
    move = np.array(sorted(free))
    for _ in range(turns):
        mean = np.array([p[sorted(near[i])].mean(0) for i in move])
        n, step = skin.slope(p[move]), mean - p[move]
        p[move] += pull * (step - n * (step * n).sum(1)[:, None])
        p[move] = skin.snap(p[move], 2)
    return p
