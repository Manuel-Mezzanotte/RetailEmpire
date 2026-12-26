"""Riempie i tracciati di src/shared/symbols e li mette in un'immagine. Serve solo alle anteprime: nel gioco lo fa il canvas."""
import json
import math
import os
import re

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEET = 24                                          # i tracciati stanno in un foglio di 24 × 24, con la y verso il basso


def symbols(name):
    with open(os.path.join(ROOT, 'src/shared/symbols', name + '.json'), encoding='utf-8') as f:
        return json.load(f)


def outlines(path):
    """Un tracciato come elenco di poligoni. Conosce M, L, H, V, C, Q e Z, maiuscole."""
    loops, now, words = [], (0.0, 0.0), re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?', path)
    i, do = 0, None
    number = lambda n: [float(w) for w in words[i:i + n]]
    while i < len(words):
        if words[i].isalpha():
            do = words[i]
            i += 1
            if do == 'Z':
                now = loops[-1][0]
                continue
        if do == 'M':
            now = tuple(number(2))
            loops.append([now])
            i, do = i + 2, 'L'
        elif do in 'LHV':
            n = number(1 if do in 'HV' else 2)
            i += len(n)
            now = (n[0], now[1]) if do == 'H' else (now[0], n[0]) if do == 'V' else tuple(n)
            loops[-1].append(now)
        elif do in 'CQ':
            n = number(6 if do == 'C' else 4)
            i += len(n)
            p = [now] + list(zip(n[::2], n[1::2]))
            if do == 'Q':
                p = [p[0], tuple((a + 2 * b) / 3 for a, b in zip(p[0], p[1])), tuple((c + 2 * b) / 3 for c, b in zip(p[2], p[1])), p[2]]
            for k in range(1, 13):
                t = k / 12
                loops[-1].append(tuple(p[0][a] * (1 - t) ** 3 + 3 * p[1][a] * t * (1 - t) ** 2 + 3 * p[2][a] * t * t * (1 - t) + p[3][a] * t ** 3 for a in (0, 1)))
            now = p[3]
        else:
            raise ValueError(f'comando «{do}» non previsto in un tracciato')
    return loops


def mask(loops, wide, tall, fine=4):
    """Quanto è coperto ogni punto di un'immagine, da 0 a 1, e dove: (da x, da y, copertura), solo il riquadro toccato.

    I poligoni sono già in punti; vale la regola del verso, come nel canvas."""
    edges = np.array([(*a, *b) for q in loops for a, b in zip(q, q[1:] + q[:1]) if a[1] != b[1]], float).reshape(-1, 4)
    if not len(edges):
        return 0, 0, np.zeros((0, 0), 'f')
    x0, x1 = (int(np.clip(f(v), 0, wide)) for f, v in ((math.floor, edges[:, [0, 2]].min()), (math.ceil, edges[:, [0, 2]].max())))
    y0, y1 = (int(np.clip(f(v), 0, tall)) for f, v in ((math.floor, edges[:, [1, 3]].min()), (math.ceil, edges[:, [1, 3]].max())))
    if x1 <= x0 or y1 <= y0:
        return 0, 0, np.zeros((0, 0), 'f')
    edges = (edges - [x0, y0, x0, y0]) * fine
    W, H = (x1 - x0) * fine, (y1 - y0) * fine
    # a ogni riga, dove un lato la attraversa il verso cambia di uno: sommando da sinistra si sa se si è dentro
    low, high = np.minimum(edges[:, 1], edges[:, 3]), np.maximum(edges[:, 1], edges[:, 3])
    slope, way = (edges[:, 2] - edges[:, 0]) / (edges[:, 3] - edges[:, 1]), np.where(edges[:, 3] > edges[:, 1], 1, -1)
    turns = np.zeros((H, W + 1), 'i4')
    first, last = np.clip(np.ceil(low - 0.5), 0, H).astype(int), np.clip(np.ceil(high - 0.5), 0, H).astype(int)
    rows = np.concatenate([np.arange(a, b) for a, b in zip(first, last)]) if len(first) else np.zeros(0, int)
    of = np.repeat(np.arange(len(edges)), last - first)
    x = edges[of, 0] + (rows + 0.5 - edges[of, 1]) * slope[of]
    np.add.at(turns, (rows, np.clip(np.ceil(x - 0.5), 0, W).astype(int)), way[of])
    inside = (np.cumsum(turns, 1)[:, :W] != 0).astype('f')
    return x0, y0, inside.reshape(y1 - y0, fine, x1 - x0, fine).mean((1, 3))


def rgb(color):
    return np.array([int(color.lstrip('#')[k:k + 2], 16) / 255 for k in (0, 2, 4)], 'f')


def solid(color):
    """Quanto copre un colore: con otto cifre le ultime due dicono quanto lascia vedere sotto, come nel canvas."""
    return int(color[7:9], 16) / 255 if len(color) == 9 else 1.0


class Sheet:
    """Un'immagine su cui si dipinge un tracciato alla volta. Righe dall'alto in basso, colori come si vedono."""

    def __init__(self, wide, tall, color=None):
        self.wide, self.tall = wide, tall
        self.color, self.cover = np.zeros((tall, wide, 3), 'f'), np.zeros((tall, wide), 'f')
        if color:
            self.color[:], self.cover[:] = rgb(color), 1

    def paint(self, path, color, box=None):
        """box: dove va il foglio di 24 × 24, in punti (x, y, larghezza, altezza); senza, tutta l'immagine."""
        x, y, w, h = box or (0, 0, self.wide, self.tall)
        self.fill([[(x + a * w / SHEET, y + b * h / SHEET) for a, b in q] for q in outlines(path)], color)

    def fill(self, loops, color, within=None):
        """`within`: la copertura di un altro tracciato, grande come l'immagine, fuori dalla quale non si dipinge."""
        x, y, a = mask(loops, self.wide, self.tall)
        spot = (slice(y, y + a.shape[0]), slice(x, x + a.shape[1]))
        a = a * solid(color) if within is None else a * solid(color) * within[spot]
        whole = a + self.cover[spot] * (1 - a)
        self.color[spot] += (rgb(color) - self.color[spot]) * np.where(whole > 0, a / np.maximum(whole, 1e-6), 0)[..., None]
        self.cover[spot] = whole

    def cut(self, loops):
        """La copertura di un tracciato, grande come l'immagine: serve come ritaglio."""
        x, y, a = mask(loops, self.wide, self.tall)
        out = np.zeros((self.tall, self.wide), 'f')
        out[y:y + a.shape[0], x:x + a.shape[1]] = a
        return out

    def pixels(self):
        """Per Blender: RGBA, dal basso in alto."""
        return np.concatenate([self.color, self.cover[..., None]], 2)[::-1].astype('f')


def face(layers, hair, size=512):
    """Un'espressione: strati di tracciati; «hair» prende il colore dei capelli."""
    s = Sheet(size, size)
    for layer in layers:
        s.paint(layer['path'], hair if layer['fill'] == 'hair' else layer['fill'])
    return s
