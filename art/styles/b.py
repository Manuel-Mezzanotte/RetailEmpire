"""Strada B · Giocattolo: da prendere in mano, simpatico e poco serio (AS-12). Come `a.py`: solo numeri, in metri."""


class fixtures:
    bevel = 0.026
    soft = 0.014
    rounds = 2
    corner = 0.090
    post = 0.075
    board = 0.045
    thin = 0.031
    lip = 0.080
    plinth = 0.140
    crown = 0.200
    wall = 0.075
    frame = 0.075
    leaf = 0.050
    grip = 0.021
    pack = 0.008
    carton = 0.026
    tape = 0.075
    bottle = {'base': [(0.80, 0), (1.0, 0.040)], 'label': (0.10, 0.575), 'neck': [(0.96, 0.66), (0.76, 0.755), (0.50, 0.82)],
              'cap': [(0.64, 0.812), (0.66, 0.955), (0.52, 1.0)]}
    cup = {'foot': 0.62, 'label': ((0.76, 0.10), (0.92, 0.77)), 'lid': [(1.0, 0.81), (1.0, 0.93), (0.84, 1.0)]}
    skirting, band, trim, trim_at = (0.11, 0.042, 0.022), (0.60, 0.026, 0.020), (0.10, 0.036, 0.032), 2.90


class colors:
    """Colori vivaci dappertutto: anche gli arredi, i muri e il pavimento."""
    paint = {'structure': 'main', 'shelves': '#fff3d0', 'edges': 'second', 'back': '#ffe3a0', 'foot': '#00594f',
             'panels': 'main', 'frame': '#ffffff', 'bands': 'second', 'handles': 'second'}
    shop = {'main': '#008577', 'second': '#ff9433', 'wall': '#fff0ad', 'outside': '#fff3d0', 'band': 'main', 'trim': 'second',
            'frame': '#fff8e6', 'floor': '#a5d8dd', 'joint': '#88c3ca', 'ground': '#5b6467'}
    goods = {'spaghetti': {'main': '#1f58b5', 'second': '#f5c518'}, 'fresh-milk': {'main': '#1f58b5', 'second': '#bfe3f2'},
             'yogurt': {'main': '#f08bb0', 'second': '#cf2e2b'}}
