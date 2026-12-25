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
    """Quanto è coperto ogni punto di un'immagine, da 0 a 1. I poligoni sono già in punti; vale la regola del verso, come nel canvas."""
    W, H = wide * fine, tall * fine
    edges = np.array([(*a, *b) for q in loops for a, b in zip(q, q[1:] + q[:1]) if a[1] != b[1]], float) * fine
    out = np.zeros((H, W), 'f')
    for j in range(H):
        y = j + 0.5
        hit = edges[(np.minimum(edges[:, 1], edges[:, 3]) <= y) & (np.maximum(edges[:, 1], edges[:, 3]) > y)]
        if not len(hit):
            continue
        x = hit[:, 0] + (y - hit[:, 1]) * (hit[:, 2] - hit[:, 0]) / (hit[:, 3] - hit[:, 1])
        order, turn = np.argsort(x), 0
        for a, b in zip(order, order[1:]):
            turn += 1 if hit[a, 3] > hit[a, 1] else -1
            if turn:
                out[j, max(0, math.ceil(x[a] - 0.5)):max(0, math.ceil(x[b] - 0.5))] = 1
    return out.reshape(tall, fine, wide, fine).mean((1, 3))


def rgb(color):
    return np.array([int(color.lstrip('#')[k:k + 2], 16) / 255 for k in (0, 2, 4)], 'f')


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

    def fill(self, loops, color):
        a = mask(loops, self.wide, self.tall)
        whole = a + self.cover * (1 - a)
        self.color += (rgb(color) - self.color) * np.where(whole > 0, a / np.maximum(whole, 1e-6), 0)[..., None]
        self.cover = whole

    def pixels(self):
        """Per Blender: RGBA, dal basso in alto."""
        return np.concatenate([self.color, self.cover[..., None]], 2)[::-1].astype('f')


def face(layers, hair, size=512):
    """Un'espressione: strati di tracciati; «hair» prende il colore dei capelli."""
    s = Sheet(size, size)
    for layer in layers:
        s.paint(layer['path'], hair if layer['fill'] == 'hair' else layer['fill'])
    return s
