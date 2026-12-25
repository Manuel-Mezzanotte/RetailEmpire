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
    pack = 0.011
    carton = 0.026
    tape = 0.075
    bottle = {'base': [(0.80, 0), (1.0, 0.040)], 'label': (0.10, 0.575), 'neck': [(0.96, 0.66), (0.76, 0.755), (0.50, 0.82)],
              'cap': [(0.64, 0.812), (0.66, 0.955), (0.52, 1.0)]}
    cup = {'foot': 0.62, 'label': ((0.80, 0.15), (0.93, 0.73)), 'lid': [(1.0, 0.79), (1.0, 0.92), (0.84, 1.0)]}


class colors:
    paint = {}
