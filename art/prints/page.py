"""Il foglio di una confezione: ciò che il gioco ci disegna sopra, passo per passo, in millimetri (docs/tecnica/modelli.md, 7).

I passi, come stanno in public/models/packs.json:
- ["fill", colore, tracciato]
- ["line", colore, spessore, tracciato]: con le punte e gli angoli tondi
- ["dots", colore, raggio, [x, y, x, y, …]]: tanti tondini uguali
- ["clip", tracciato, passi]: i passi si vedono solo lì dentro
- ["tile", passo in x, passo in y, volte in x, volte in y, passi]: un motivo che si ripete
- ["use", pezzo, x, y, grandezza, gradi, colori]: un disegno di `parts`, con i suoi colori scritti qui
- ["name", colore, x, y, larghezza, altezza, dove, carattere]: il nome corto del prodotto, nella lingua di chi gioca
- ["full", come "name"]: il nome intero in maiuscolo, per chi sul cartellino ha un'abbreviazione; va su due righe, se così viene più grande
- ["text", scritta, colore, x, y, larghezza, altezza, dove, carattere]: una scritta uguale in tutte le lingue («1 kg»)
Un colore è esadecimale, «main» o «second» (i due del prodotto), oppure un nome che `use` traduce.
«dove»: left, center o right. «carattere»: normal o narrow. Una scritta riempie il suo riquadro e non ne esce: `altezza` è quella delle maiuscole.
"""
import json
import math
import re

from . import pen, pictures

GAP = 0.35                                         # fra due righe di una scritta, rispetto a una maiuscola: come in src/world/pack-sheet.ts


class Page:
    def __init__(self, wide, tall, second, paper='main', k=1):
        """Largo e alto come lo vuole la forma. `k`: quante volte la forma è più grande del prodotto; con `k` si disegna nelle misure vere del prodotto."""
        self.wide, self.tall, self.second, self.steps, self.at, self.k = wide, tall, second, [], (0, 0), k
        self.fill(paper, [pen.rect(-1, -1, wide / k + 2, tall / k + 2)])

    def origin(self, x, y):
        """Da qui in poi le misure si contano da questo punto: il fianco, il sopra."""
        self.at = (x, y)

    def _path(self, loops, close=True):
        return pen.write(pen.move(loops, self._spot((0, 0)), self.k), close)

    def _spot(self, at):
        return tuple((a + b) * self.k for a, b in zip(at, self.at))

    def fill(self, color, loops):
        self.steps.append(['fill', color, self._path(loops)])

    def line(self, color, wide, loops, close=False):
        self.steps.append(['line', color, round(wide * self.k, 2), self._path(loops, close)])

    def dots(self, color, spots, r):
        self.steps += steps([pictures.dots(color, spots, r)], self._spot((0, 0)), self.k)

    def inside(self, loops):
        """with p.inside(forma): ciò che si disegna dentro resta dentro."""
        return Inside(self, ['clip', self._path(loops)])

    def tiles(self, dx, dy, nx, ny):
        """with p.tiles(…): ciò che si disegna dentro si ripete."""
        return Inside(self, ['tile', *(short(v * self.k, 3) for v in (dx, dy)), nx, ny])

    def use(self, part, at=(0, 0), k=1.0, turn=0.0, **colors):
        self.steps.append(['use', part, *(round(v, 1) for v in self._spot(at)), round(k * self.k, 3), round(turn, 1), colors])

    def put(self, picture, at=(0, 0), k=1.0, turn=0.0, flip=False):
        """Un disegno che serve una volta sola: resta scritto per intero nel foglio."""
        for step in steps(picture, self._spot(at), k * self.k, turn, flip):
            self.steps.append(step)

    def name(self, color, x, y, wide, tall, where='center', face='normal'):
        self.steps.append(['name', color, *self._box(x, y, wide, tall), where, face])

    def _box(self, x, y, wide, tall):
        return (round(v, 1) for v in (*self._spot((x, y)), wide * self.k, tall * self.k))

    def full(self, *args):
        """Il nome intero, per i prodotti che nel catalogo hanno un nome corto con un'abbreviazione. Si chiama come `name`."""
        self.name(*args)
        self.steps[-1][0] = 'full'

    def text(self, text, color, x, y, wide, tall, where='center', face='normal'):
        self.steps.append(['text', text, color, *self._box(x, y, wide, tall), where, face])

    def data(self):
        return {'size': [round(self.wide, 1), round(self.tall, 1)], 'second': self.second, 'steps': self.steps}


class Inside:
    def __init__(self, page, step):
        self.page, self.step = page, step

    def __enter__(self):
        self.outer, self.page.steps = self.page.steps, []

    def __exit__(self, *_):
        inner, self.page.steps = self.page.steps, self.outer
        self.page.steps.append([*self.step, inner])


def steps(picture, at=(0, 0), k=1.0, turn=0.0, flip=False, digits=1):
    """Un disegno, cioè gli strati di pictures.py, come passi."""
    out = []
    for layer in picture:
        loops = pen.move(layer[1], at, k, turn, flip)
        if len(layer) == 2:
            out.append(['fill', layer[0], pen.write(loops, True, digits)])
        elif layer[-1] == 'tondini':
            out.append(['dots', layer[0], round(layer[2] * k, 2), [short(v, digits) for spot in loops for v in spot[0]]])
        else:
            out.append(['line', layer[0], round(layer[2] * k, 2), pen.write(loops, len(layer) > 3, digits)])
    return out


def short(value, digits=1):
    """Un numero senza decimali inutili: 12, non 12.0."""
    value = round(value, digits)
    return int(value) if value == int(value) else value


# ---------------------------------------------------------------- lo stesso disegno fatto qui, per le anteprime
def stroke(points, wide, closed):
    """Una riga grossa, con punte e angoli tondi, come tanti pezzi con lo stesso verso: si sovrappongono e restano una forma sola."""
    out, h = [], wide / 2
    for a, b in zip(points, points[1:] + points[:1] if closed else points[1:]):
        d = math.atan2(b[1] - a[1], b[0] - a[0])
        out.append([(q[0] + h * math.cos(d + s + math.pi / 2 * (1 + i / 3)), q[1] + h * math.sin(d + s + math.pi / 2 * (1 + i / 3)))
                    for q, s in ((a, 0), (b, math.pi)) for i in range(7)])
    return out


def paint(sheet, data, colors, names, write, parts):
    """Il foglio su un'immagine, come lo dipinge il gioco. `write(testo, carattere)`: i contorni alti 1 come una maiuscola, con la riga di
    base a 0 e la y verso il basso, e quanto è larga la scritta. `names`: il nome corto e quello intero."""
    from drawing import outlines
    kx, ky = sheet.wide / data['size'][0], sheet.tall / data['size'][1]

    def draw(todo, place, tint, within):
        """place: (x, y, grandezza, gradi)."""
        x0, y0, size, turn = place
        c, s = math.cos(math.radians(turn)) * size, math.sin(math.radians(turn)) * size
        here = lambda loops: [[((x * c - y * s + x0) * kx, (x * s + y * c + y0) * ky) for x, y in q] for q in loops]
        look = lambda color: tint.get(color, color)
        for step in todo:
            kind = step[0]
            if kind == 'fill':
                sheet.fill(here(outlines(step[2])), look(step[1]), within)
            elif kind == 'line':
                pieces = re.findall('M[^M]*', step[3])
                loops = [q for piece in pieces for q in stroke(outlines(piece)[0], step[2], piece.endswith('Z'))]
                sheet.fill(here(loops), look(step[1]), within)
            elif kind == 'dots':
                spots = list(zip(step[3][::2], step[3][1::2]))
                sheet.fill(here([[(x + step[2] * math.cos(math.tau * i / 14), y + step[2] * math.sin(math.tau * i / 14)) for i in range(14)] for x, y in spots]), look(step[1]), within)
            elif kind == 'clip':
                cut = sheet.cut(here(outlines(step[1])))
                draw(step[2], place, tint, cut if within is None else cut * within)
            elif kind == 'tile':
                _, dx, dy, nx, ny, inner = step
                for i in range(nx):
                    for j in range(ny):
                        draw(inner, (x0 + i * dx * c - j * dy * s, y0 + i * dx * s + j * dy * c, size, turn), tint, within)
            elif kind == 'use':
                _, part, x, y, k, more, own = step
                draw(parts[part], (x0 + x * c - y * s, y0 + x * s + y * c, size * k, turn + more), tint | {key: look(v) for key, v in own.items()}, within)
            else:
                words = {'name': names[0], 'full': names[1].upper()}.get(kind) or step[1]
                color, x, y, wide, tall, where, face = step[2:] if kind == 'text' else step[1:]
                cuts, high = words.split(' ') if kind == 'full' else [words], lambda lines: len(lines) + GAP * (len(lines) - 1)
                fit = lambda lines: min(tall / high(lines), wide / max(write(line, face)[1] for line in lines))
                lines = max(([' '.join(part) for part in (cuts[:i], cuts[i:]) if part] for i in range(len(cuts))), key=fit)
                k = fit(lines)
                for i, line in enumerate(lines):
                    loops, long = write(line, face)
                    start, base = x + {'left': 0, 'center': (wide - long * k) / 2, 'right': wide - long * k}[where], y + (tall - high(lines) * k) / 2 + k * (1 + i * (1 + GAP))
                    sheet.fill(here([[(start + a * k, base + b * k) for a, b in q] for q in loops]), look(color), within)
    draw(data['steps'], (0, 0, 1, 0), dict(colors), None)
    return sheet


def save(path, parts, pages):
    """Il file che legge il gioco: un pezzo o una confezione per riga, in ordine, così due esecuzioni danno lo stesso file."""
    line = lambda key, value: f'    {json.dumps(key)}: ' + json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    body = lambda rows: '{\n' + ',\n'.join(line(k, v) for k, v in sorted(rows.items())) + '\n  }'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'{{\n  "parts": {body(parts)},\n  "packs": {body({k: p.data() for k, p in pages.items()})}\n}}\n')
