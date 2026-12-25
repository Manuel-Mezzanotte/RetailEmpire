"""L'insegna: pannelli, lettere e simboli solidi. Per ora solo la targa che prova la strada dal carattere al solido (TECNICA.md, 13, punto 11)."""
import json
import os

import kit
from style import fixtures as S


def symbol(name):
    with open(os.path.join(kit.ROOT, 'src/shared/symbols/shop.json'), encoding='utf-8') as f:
        return json.load(f)[name]


def write(m, text, at, tall, zone):
    """Una parola di lettere solide, che comincia in `at`, con lo spazio del carattere. Ridà dove finisce."""
    font, x = kit.load_font(), at[0]
    for letter in text:
        me, wide = kit.solid_letter(font, letter, bevel=0 if m.lod else 0.014, tol=0.03 if m.lod else 0.006)
        m.add_mesh(me, zone, move=lambda p, x=x: (x + p.x * tall, at[1] + p.y * tall, at[2] + p.z * tall))
        x += wide * tall
    return x


def plate(m):
    """Una targa di prova: pannello bianco, simbolo in un tondo, cinque lettere, striscia sotto. Non va in git."""
    m.define_zone('panel', '#f7f7f2', rough=0.5)
    m.define_zone('disc', 'main', rough=0.5)
    m.define_zone('symbol', '#f7f7f2', rough=0.45)
    m.define_zone('letters', '#103536', rough=0.45)
    m.define_zone('strip', 'second', rough=0.5)
    w, h, front = 1.42, 0.42, -0.05
    middle = (-w / 2 + 0.22, front, h / 2 + 0.025)
    m.box((0, front / 2, h / 2), (w, -front, h), 'panel', ch=S.bevel)
    m.box((0, front - 0.006, 0.045), (w - 0.06, 0.02, 0.035), 'strip', ch=S.soft)
    m.lathe(middle, [(0.148, -0.025), (0.155, -0.018), (0.155, 0.002)], 'disc', seg=32, axis='y', caps=(True, False))
    m.add_mesh(kit.solid_symbol(symbol('basket'), bevel=0 if m.lod else 0.014, tol=0.03 if m.lod else 0.008), 'symbol',
               move=lambda p: (middle[0] + p.x * 0.25, front - 0.024 + p.y * 0.12, middle[2] + p.z * 0.25))
    write(m, 'SPESA', (-w / 2 + 0.42, front, h / 2 - 0.075), 0.2, 'letters')
