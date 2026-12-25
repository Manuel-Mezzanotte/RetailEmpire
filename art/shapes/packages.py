"""Le confezioni (docs/tecnica/modelli.md, 7): una funzione per forma di forme.csv, con il nome della forma.

Tre zone: `body`, `cap` e `label`. `main` e `second` qui sono i due colori del prodotto. L'etichetta la scrive il gioco:
qui si dice solo dove va, e le sue coordinate vanno da 0 a 1 su un'etichetta intera.
"""
import math

from style import fixtures as S

READY = ['shape-long-box', 'shape-bottle', 'shape-cup']         # il campione delle confezioni: le altre dopo la scelta dello stile
WHITE = '#f7f7f2'


def zones(m, body, cap='second', rough=0.5):
    m.define_zone('body', body, rough=rough)
    m.define_zone('cap', cap, rough=0.45)
    m.define_zone('label', 'main', rough=0.5)


def far(m, profile):
    """Da lontano di un profilo restano il primo e l'ultimo punto, con lo stesso ingombro."""
    if not m.lod:
        return profile
    wide = max(r for r, _ in profile)
    return [(wide, profile[0][1])] + ([(wide, profile[-1][1])] if profile[-1][1] > 0.05 and len(profile) > 2 else [])


def long_box(m, item):
    """Una scatola bassa e lunga, con le due testate dell'altro colore. L'etichetta sta davanti e, uguale, sopra."""
    zones(m, 'main')
    w, d, h, end = item.width, item.depth, item.height, 0.026
    m.box((0, 0, h / 2), (w - 2 * end + 0.004, d - 0.003, h - 0.0015), 'body', ch=S.pack, rounds=1, skip=('-x', '+x'))
    for s, inner in ((-1, '+x'), (1, '-x')):
        m.box((s * (w - end) / 2, 0, h / 2), (end, d, h), 'cap', ch=S.pack, rounds=1)
    long, high = w - 2 * end - 0.006, h - 2 * S.pack - 0.002
    m.label_face((0, -d / 2 + 0.0005, h / 2), long, high, 'label')
    m.label_face((0, 0, h), long, high, 'label', '+z')
    m.stacks = True


def bottle(m, item):
    """Una bottiglia di plastica: l'etichetta fa il giro e si legge davanti e dietro."""
    zones(m, WHITE, rough=0.35)
    k, h, seg = item.width / 2, item.height, 12 if m.lod else 10
    low, high = S.bottle['label']
    base, neck, cap = (far(m, [(r * k, z * h) for r, z in S.bottle[part]]) for part in ('base', 'neck', 'cap'))
    m.lathe((0, 0, 0), base + [(k, low * h)], 'body', seg=seg, caps=(True, False), turn=0)
    m.label_band((0, 0, 0), k, low * h, high * h, 'label', seg=seg)
    m.lathe((0, 0, 0), [(k, high * h)] + neck[-1:] if m.lod else [(k, high * h)] + neck, 'body', seg=seg, caps=(False, False), turn=0, smooth=60)
    m.lathe((0, 0, 0), cap, 'cap', seg=seg, caps=(False, True), turn=0, smooth=50)
    long = 1 / math.cos(math.pi / (6 if m.lod else seg))        # nessun vertice cade proprio davanti: senza questo sarebbe profonda 8,6 cm invece di 9
    m.v = [(x, y * long, z) for x, y, z in m.v]


def cup(m, item):
    """Un vasetto che si allarga verso l'alto, con il coperchio dell'altro colore."""
    zones(m, WHITE, rough=0.35)
    k, h = item.width / 2, item.height
    (r0, low), (r1, high) = S.cup['label']
    foot, lid = S.cup['foot'] * k, far(m, [(r * k, z * h) for r, z in S.cup['lid']])
    m.lathe((0, 0, 0), [(foot, 0), (r0 * k, low * h)], 'body', seg=12, caps=(True, False), turn=0)
    m.label_band((0, 0, 0), r0 * k, low * h, high * h, 'label', seg=12, r1=r1 * k)
    if m.lod:
        m.lathe((0, 0, 0), [(r1 * k, high * h), lid[0]], 'body', seg=12, caps=(False, False), turn=0)
    else:
        m.lathe((0, 0, 0), [(r1 * k, high * h), (r1 * k, lid[0][1] + 0.001)], 'body', seg=12, caps=(False, False), turn=0)
        lid = [(r1 * k - 0.001, lid[0][1])] + lid
    m.lathe((0, 0, 0), lid, 'cap', seg=12, caps=(False, True), turn=0, smooth=50)
    m.stacks = True
