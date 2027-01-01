"""L'insegna (AS-42…49): il pannello, il tondo, la targhetta «Aperto», le lettere e i dodici simboli, tutti solidi.

Ognuno è un pezzo a sé: il gioco allarga il pannello con il nome e mette in fila le lettere (docs/tecnica/negozio-3d.md, 4.3).
Le lettere sono alte 1, come una maiuscola; i simboli stanno in un quadrato di lato 1. Il loro dietro, aperto, sta a y = 0.
Una lettera con l'accento non ha una forma sua: dice di quale lettera e di quale accento è fatta.
"""
import json
import math
import os
import unicodedata

import kit
from style import fixtures as S

LETTERS = ('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ'
           "àáâãäåæçèéêëìíîïñòóôõöøùúûüýÿß0123456789 '&.-")         # gli stessi di PA-19; allo spazio basta sapere quanto è largo
DOTLESS = {'i': 'ı'}                                                # sotto un accento la «i» perde il puntino
MOST = 700                                                          # triangoli di una lettera o di un simbolo (3.3)
FINE = (0.0015, 0.002, 0.003, 0.004, 0.005, 0.006, 0.0075, 0.010)   # quanto può sbagliare una curva: la prima con cui si sta nel limite


def symbols():
    with open(os.path.join(kit.ROOT, 'src/shared/symbols/shop.json'), encoding='utf-8') as f:
        return json.load(f)


def zones(m):
    m.define_zone('panel', '#f7f7f2', rough=0.5)
    m.define_zone('strip', 'second', rough=0.5)
    m.define_zone('disc', 'main', rough=0.5)
    m.define_zone('symbol', '#f7f7f2', rough=0.45)
    m.define_zone('letters', '#103536', rough=0.45)
    m.define_zone('badge', '#103536', rough=0.5)
    m.define_zone('state', '#fff1cf', rough=0.6, glow=1.0)
    return m


def panel(m):
    """Il pannello dell'insegna di partenza, largo 1 m: fra i due capi non c'è nessun vertice, così allargarlo vuol dire spostarli."""
    wide, high, thick, strip, up = 1.0, 0.80, 0.10, 0.06, 0.05
    at = lambda pts, z: [(x, z + y) for x, y in pts]
    m.prism(at(kit.rounded(wide, high, 0.11, 6), high / 2), 'y', -thick / 2, thick / 2, 'panel', ch=S.bevel)
    m.prism(at(kit.rounded(wide - 0.12, strip, 0.024, 4), up + strip / 2), 'y', -thick / 2 - 0.02, -thick / 2, 'strip', ch=S.soft, skip=('hi',))
    m.bake_shade(floor=False)
    m.shade = [1.0 if n[1] < -0.99 else q for n, q in zip(m.n, m.shade)]    # il davanti è tutto uguale: con i vertici solo ai capi l'ombra farebbe una diagonale


def disc(m):
    """Il tondo dietro al simbolo, largo mezzo metro."""
    r = 0.25
    m.lathe((0, 0, 0), [(r - 0.010, -0.030), (r - 0.003, -0.027), (r, -0.020), (r, 0)], 'disc', seg=64, axis='y', caps=(True, False))


def badge(m):
    """La targhetta luminosa sotto l'insegna (AS-49): una cornice scura e, un po' in dentro, il fondo su cui il gioco scrive."""
    wide, high, thick, edge, deep = 1.0, 0.22, 0.06, 0.028, 0.010
    m.prism(kit.rounded(wide, high, 0.055, 5), 'y', -thick / 2, thick / 2, 'badge', ch=S.soft, holes=[kit.rounded(wide - 2 * edge, high - 2 * edge, 0.030, 4)])
    m.prism(kit.rounded(wide - 2 * edge + 0.006, high - 2 * edge + 0.006, 0.033, 4), 'y', -thick / 2 + deep, thick / 2 - deep, 'state', ch=0)
    m.hook('text_1', (0, -thick / 2 + deep - 0.001, 0), size=[wide - 2 * edge - 0.06, high - 2 * edge - 0.03], show='state')


def solid(m, outlines, zone, deep, soft, finest):
    """Una figura in rilievo. L'ombra va dal pannello, dove è più scura, fino al davanti."""
    m.grid = 2048
    for tol in filter(lambda tol: tol >= finest, FINE):
        loops = outlines(tol)
        for loop, holes in kit.figures(loops):
            m.prism(loop, 'y', -deep, 0, zone, ch=soft, skip=('hi',), holes=holes, smooth=30)
        if m.triangles() <= MOST:
            break
        m.empty()
    m.shade = [1.0 if y < -deep + soft * 1.5 else 0.72 for _, y, _ in m.v]
    # anche i versi dei fianchi si scrivono corti, ogni 3 gradi: con i posti a duemillesimi di lettera il file pesa un quarto di meno
    m.n = [n if abs(n[1]) > 0.5 else (math.cos(a), 0.0, math.sin(a)) for n in m.n for a in [math.radians(3 * round(math.degrees(math.atan2(n[2], n[0])) / 3))]]


# ---------------------------------------------------------------- lettere e accenti
def shifted(a, b):
    """Di quanto è spostato il contorno `b` rispetto ad `a`; `None` se non è lo stesso."""
    if len(a) != len(b):
        return None
    dx, dy = b[0][0] - a[0][0], b[0][1] - a[0][1]
    return (dx, dy) if all(abs(q[0] - p[0] - dx) < 2e-4 and abs(q[1] - p[1] - dy) < 2e-4 for p, q in zip(a, b)) else None


def accent(whole, plain):
    """Ciò che resta di una lettera accentata tolta la lettera; `None` se le due sono un contorno solo, come nella «Ç»."""
    rest = list(whole)
    for loop in plain:
        same = next((q for q in rest if shifted(loop, q) and max(map(abs, shifted(loop, q))) < 2e-4), None)
        if same is None:
            return None
        rest.remove(same)
    return rest


def alphabet(font):
    """Che cosa disegnare e come mettere insieme il resto: le forme con i loro contorni, e per ogni carattere ciò che il gioco deve sapere."""
    code = lambda letter: f'char_{ord(letter):04x}'
    shapes, notes, accents = {}, {}, []
    draw = lambda letter: (lambda tol: kit.letter_outlines(font, letter, tol))
    for letter in LETTERS:
        notes[code(letter)] = {'wide': round(kit.letter_width(font, letter), 4)}
        plain, *signs = unicodedata.normalize('NFD', letter)
        plain = DOTLESS.get(plain, plain) if signs else plain
        rest = accent(draw(letter)(0.006), draw(plain)(0.006)) if signs else None
        if letter == ' ' or not rest:
            shapes |= {} if letter == ' ' else {code(letter): draw(letter)}
            continue
        shapes.setdefault(code(plain), draw(plain))
        name, at = next(((name, shifted(first[0], rest[0])) for name, first in accents if len(first) == len(rest) and all(map(shifted, first, rest))), (None, (0.0, 0.0)))
        if name is None:                                            # un accento nuovo: sta dov'era sulla prima lettera che lo porta
            name = f'accent_{ord(signs[0]):04x}' + ('_high' if letter.isupper() else '')
            accents.append((name, rest))
            shapes[name] = lambda tol, letter=letter, plain=plain: accent(draw(letter)(tol), draw(plain)(tol))
        notes[code(letter)] |= {'base': code(plain), 'accent': name, 'at': [round(q, 4) for q in at]}
    return shapes, notes


def sign():
    """Tutti i pezzi, e ciò che ognuno sa oltre alla sua forma: `wide`, quanto è largo con il suo spazio."""
    made = []

    def piece(name, fill):
        m = zones(kit.Model(name))
        fill(m)
        made.append(m)
        return m

    piece('panel_small', panel)
    piece('disc', disc).bake_shade(floor=False, back=0.0)
    piece('badge', badge).bake_shade(floor=False)
    for name, path in symbols().items():
        piece(f'symbol_{name}', lambda m: solid(m, lambda tol: kit.symbol_outlines(path, tol), 'symbol', 0.095, 0.020, 0.0015))
    shapes, notes = alphabet(kit.load_font())
    for name, outlines in shapes.items():
        piece(name, lambda m: solid(m, outlines, 'letters', 0.130, 0.022, 0.005))
    return made, notes | {'panel_small': {'wide': 1.0}}
