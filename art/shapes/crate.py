"""Il collo: una scatola di cartone in tre misure, con l'etichetta del prodotto davanti e dietro (AS-38, modelli.md, 7)."""
from kit import rounded
from style import fixtures as S

SIZES = {'crate-small': (0.38, 0.28, 0.24), 'crate-medium': (0.44, 0.33, 0.30), 'crate-large': (0.52, 0.38, 0.38)}      # larga, profonda, alta


def crate(m, w, d, h):
    m.define_zone('body', '#cf9f65', rough=0.8)
    m.define_zone('cap', 'second', rough=0.4)               # il nastro: ha il secondo colore del prodotto, come i tappi
    m.define_zone('hole', '#7d5730', rough=0.9)
    m.define_zone('label', 'main', rough=0.5)
    m.box((0, 0, h / 2), (w, d, h), 'body', ch=S.carton)
    tape, drop = S.tape, h * 0.24                           # il nastro chiude sopra e scende un poco sui due fianchi
    m.box((0, 0, h - 0.001), (w - 2 * S.carton, tape, 0.006), 'cap', ch=0.002, rounds=1, skip=('-z',))
    for s in (-1, 1):
        m.box((s * (w / 2 - 0.0005), 0, h - S.carton - drop / 2), (0.006, tape, drop), 'cap', ch=0.002, rounds=1, skip=(('+x', '-x')[s > 0],))
        c = S.carton
        flat = [(w / 2 - c, h + 0.002), (w / 2 + 0.0025, h - c)]                # il tratto sullo spigolo smussato
        (x0, z0), (x1, z1) = flat
        n = (s * (z0 - z1), 0, x1 - x0)
        q = [(s * x0, -tape / 2, z0), (s * x1, -tape / 2, z1), (s * x1, tape / 2, z1), (s * x0, tape / 2, z0)]
        m.add(q, [n] * 4, [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], 'cap')
        if not m.lod:                                       # il buco per le dita: una faccia scura sola, su cento scatole fa la differenza
            slot = [(s * (w / 2 + 0.0015), y, z + h * 0.52) for y, z in rounded(0.088, 0.030, 0.014, 2)]
            m.add(slot, [(s, 0, 0)] * len(slot), [list(range(len(slot)))[::s]], 'hole')
    for side, y in (('-y', -d / 2 - 0.0015), ('+y', d / 2 + 0.0015)):
        m.label_face((0, y, h * 0.5), w * 0.70, h * 0.66, 'label', side)
    m.stacks = True
