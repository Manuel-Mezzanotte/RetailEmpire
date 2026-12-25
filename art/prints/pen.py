"""La penna dei disegni sulle confezioni: righe e curve in millimetri, con la y verso il basso come su un foglio.

Un anello è [inizio, pezzo, pezzo…]; un pezzo è (punto,) se è una riga, (maniglia, maniglia, punto) se è una curva.
Una forma è un elenco di anelli: si riempie con la regola del verso, come nel canvas, quindi un anello girato al contrario è un buco.
"""
import math
import re

K = 0.5522847498                                    # le maniglie di un quarto di cerchio


# ---------------------------------------------------------------- forme semplici
def poly(points, r=0.0):
    """Un poligono con gli angoli tondi: `r` uno per tutti, o uno per angolo."""
    n = len(points)
    rs, corners = r if isinstance(r, (list, tuple)) else [r] * n, []
    for i, p in enumerate(points):
        a, b, q = points[i - 1], points[(i + 1) % n], rs[i]
        u, v = (a[0] - p[0], a[1] - p[1]), (b[0] - p[0], b[1] - p[1])
        lu, lv = math.hypot(*u), math.hypot(*v)
        u, v = (u[0] / lu, u[1] / lu), (v[0] / lv, v[1] / lv)
        angle = math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1])))
        if q <= 0 or angle > math.pi - 1e-3:
            corners.append((p, None, None, p))
            continue
        t = min(q / math.tan(angle / 2), lu * 0.499, lv * 0.499)
        h = 4 / 3 * math.tan((math.pi - angle) / 4) * t * math.tan(angle / 2)
        s, e = (p[0] + u[0] * t, p[1] + u[1] * t), (p[0] + v[0] * t, p[1] + v[1] * t)
        corners.append((s, (s[0] - u[0] * h, s[1] - u[1] * h), (e[0] - v[0] * h, e[1] - v[1] * h), e))
    loop = [corners[0][3]]
    for s, c1, c2, e in corners[1:] + corners[:1]:
        loop.append((s,))
        if c1:
            loop.append((c1, c2, e))
    return loop


def rect(x, y, w, h, r=0.0):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], r)


def circle(x, y, r, ry=None):
    ry = r if ry is None else ry
    return [(x, y - ry), ((x + r * K, y - ry), (x + r, y - ry * K), (x + r, y)), ((x + r, y + ry * K), (x + r * K, y + ry), (x, y + ry)),
            ((x - r * K, y + ry), (x - r, y + ry * K), (x - r, y)), ((x - r, y - ry * K), (x - r * K, y - ry), (x, y - ry))]


def arc(x, y, rx, ry, a, b):
    """Un arco aperto: gradi in senso orario, 0 a destra."""
    n = max(1, math.ceil(abs(b - a) / 90 - 1e-6))
    step = math.radians((b - a) / n)
    h = 4 / 3 * math.tan(step / 4)
    at = lambda t: (x + rx * math.cos(t), y + ry * math.sin(t))
    way = lambda t: (-rx * math.sin(t), ry * math.cos(t))
    t = math.radians(a)
    loop = [at(t)]
    for _ in range(n):
        p, d, q, e = at(t), way(t), at(t + step), way(t + step)
        loop.append(((p[0] + d[0] * h, p[1] + d[1] * h), (q[0] - e[0] * h, q[1] - e[1] * h), q))
        t += step
    return loop


def free(text):
    """Un anello scritto a mano: M, L, H, V, C, Q, maiuscole."""
    words, i, do, loop, now = re.findall(r'[A-Za-z]|-?\d*\.?\d+', text), 0, None, [], None
    number = lambda n: [float(w) for w in words[i:i + n]]
    while i < len(words):
        if words[i].isalpha():
            do = words[i]
            i += 1
        if do == 'Z':
            break
        n = number({'M': 2, 'L': 2, 'H': 1, 'V': 1, 'C': 6, 'Q': 4}[do])
        i += len(n)
        if do == 'M':
            loop, do = [tuple(n)], 'L'
        elif do in 'LHV':
            loop.append(((n[0], now[1]) if do == 'H' else (now[0], n[0]) if do == 'V' else tuple(n),))
        elif do == 'C':
            loop.append((tuple(n[:2]), tuple(n[2:4]), tuple(n[4:])))
        else:
            c, e = tuple(n[:2]), tuple(n[2:])
            loop.append((tuple((a + 2 * b) / 3 for a, b in zip(now, c)), tuple((a + 2 * b) / 3 for a, b in zip(e, c)), e))
        now = loop[-1][-1] if len(loop) > 1 else loop[0]
    return loop


# ---------------------------------------------------------------- spostare, girare, contare
def back(loop):
    """Lo stesso anello al contrario: dentro un altro è un buco."""
    points, pieces = [loop[0]] + [s[-1] for s in loop[1:]], loop[1:]
    out = [points[-1]]
    for i in range(len(pieces) - 1, -1, -1):
        s = pieces[i]
        out.append((points[i],) if len(s) == 1 else (s[1], s[0], points[i]))
    return out


def bend(loops, to):
    """Ogni punto passa da `to`: una funzione da (x, y) a (x, y)."""
    return [[to(q[0])] + [tuple(to(p) for p in s) for s in q[1:]] for q in loops]


def move(loops, at=(0, 0), k=1.0, turn=0.0, flip=False):
    c, s = math.cos(math.radians(turn)) * k, math.sin(math.radians(turn)) * k

    def to(p):
        x, y = -p[0] if flip else p[0], p[1]
        return x * c - y * s + at[0], x * s + y * c + at[1]
    out = bend(loops, to)
    return [back(q) for q in out] if flip else out


def flat(loop, n=10):
    """Le curve diventano spezzate."""
    points, now = [loop[0]], loop[0]
    for s in loop[1:]:
        if len(s) == 1:
            points.append(s[0])
        else:
            for k in range(1, n + 1):
                t = k / n
                points.append(tuple(now[a] * (1 - t) ** 3 + 3 * s[0][a] * t * (1 - t) ** 2 + 3 * s[1][a] * t * t * (1 - t) + s[2][a] * t ** 3 for a in (0, 1)))
        now = s[-1]
    return points


def bounds(loops):
    p = [q for loop in loops for q in flat(loop)]
    return min(x for x, _ in p), min(y for _, y in p), max(x for x, _ in p), max(y for _, y in p)


def write(loops, close=True, digits=1):
    """Il tracciato come lo legge Path2D, con i numeri più corti che si può."""
    def number(v):
        text = f'{v:.{digits}f}'.rstrip('0').rstrip('.') if digits else f'{v:.0f}'
        return {'-0': '0', '': '0'}.get(text, text.replace('0.', '.', 1) if text.startswith(('0.', '-0.')) else text)

    def numbers(values):
        out = ''
        for v in values:
            text = number(v)
            out += text if not out or text[0] == '-' else ' ' + text
        return out
    parts = []
    for q in loops:
        parts.append('M' + numbers(q[0]))
        do = 'M'
        for s in q[1:]:
            now = 'L' if len(s) == 1 else 'C'
            text = numbers([v for p in s for v in p])
            parts.append(now + text if now != do else text if text[0] == '-' else ' ' + text)
            do = now
        if close:
            parts.append('Z')
    return ''.join(parts)


# ---------------------------------------------------------------- il pennello
def brush(line, thick, thin=None, tilt=0.0, ends='round'):
    """Il contorno di una pennellata lungo una linea aperta. Con `thin` la penna è piatta: grossa dove scende, sottile dove va di lato.

    `ends`: «round», «flat», oppure due valori, uno per estremità. Un numero è la quota a cui il tratto è tagliato di netto."""
    thin, tilt = thick if thin is None else thin, math.radians(tilt)
    ends = ends if isinstance(ends, (tuple, list)) else (ends, ends)
    spots, now = [], line[0]                        # punto, verso, e se il tratto prima era una curva

    def add(p, d, curved):
        long = math.hypot(*d) or 1
        spots.append((p, (d[0] / long, d[1] / long), curved))
    for s in line[1:]:
        if len(s) == 1:
            d = (s[0][0] - now[0], s[0][1] - now[1])
            add(now, d, False)
            add(s[0], d, False)
        else:
            c = [now, *s]
            for k in range(0, 4):
                t, u = k / 3, 1 - k / 3
                p = tuple(c[0][a] * u ** 3 + 3 * c[1][a] * u * u * t + 3 * c[2][a] * u * t * t + c[3][a] * t ** 3 for a in (0, 1))
                d = tuple(3 * u * u * (c[1][a] - c[0][a]) + 6 * u * t * (c[2][a] - c[1][a]) + 3 * t * t * (c[3][a] - c[2][a]) for a in (0, 1))
                add(p, d, k > 0)
        now = s[-1]
    half = lambda d: math.hypot(thick * math.sin(math.atan2(d[1], d[0]) - tilt), thin * math.cos(math.atan2(d[1], d[0]) - tilt)) / 2
    borders = {s: [(p[0] + s * d[1] * half(d), p[1] - s * d[0] * half(d)) for p, d, _ in spots] for s in (1, -1)}
    for i, cut in ((0, ends[0]), (len(spots) - 1, ends[1])):
        if not isinstance(cut, str):
            d = spots[i][1]
            for q in borders.values():
                q[i] = (q[i][0] + (cut - q[i][1]) * d[0] / d[1], cut)
    side = lambda i, s: borders[s][i]

    def run(order, s, way):
        out = []
        for i, j in zip(order, order[1:]):
            p, q = side(i, s), side(j, s)
            curved = spots[max(i, j)][2]
            if math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9:
                continue
            if curved:
                long = math.hypot(q[0] - p[0], q[1] - p[1]) / 3
                out.append(((p[0] + way * spots[i][1][0] * long, p[1] + way * spots[i][1][1] * long), (q[0] - way * spots[j][1][0] * long, q[1] - way * spots[j][1][1] * long), q))
            else:
                out.append((q,))
        return out

    def cap(i, s, way, kind):
        """Da un lato all'altro di un'estremità."""
        p, q, (x, y), h = side(i, s), side(i, -s), spots[i][1], half(spots[i][1])
        if kind != 'round':
            return [(q,)]
        x, y = x * way * h, y * way * h
        tip = (spots[i][0][0] + x, spots[i][0][1] + y)
        a, b = (p[0] - spots[i][0][0], p[1] - spots[i][0][1]), (q[0] - spots[i][0][0], q[1] - spots[i][0][1])
        return [((p[0] + x * K, p[1] + y * K), (tip[0] + a[0] * K, tip[1] + a[1] * K), tip), ((tip[0] + b[0] * K, tip[1] + b[1] * K), (q[0] + x * K, q[1] + y * K), q)]
    there, here = list(range(len(spots))), list(range(len(spots) - 1, -1, -1))
    return [side(0, 1)] + run(there, 1, 1) + cap(len(spots) - 1, 1, 1, ends[1]) + run(here, -1, -1) + cap(0, -1, -1, ends[0])
