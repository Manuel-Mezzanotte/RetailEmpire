"""Strada A · Morbida: un modellino curato, allegro ma non infantile (AS-12).

Solo numeri, in metri. Le tabelle stanno separate, così si possono prendere le persone di una strada e gli arredi di
un'altra (AS-13).
"""


class fixtures:
    """Arredi, confezioni, edificio."""
    bevel = 0.011       # smusso dei pezzi grandi: scocca, assi, zoccoli
    soft = 0.006        # smusso dei pezzi piccoli: telai, bordi, maniglie
    rounds = 1          # in quanti pezzi si divide lo smusso
    corner = 0.030      # raggio degli angoli di una scocca, vista dall'alto
    post = 0.045        # montanti e profili
    board = 0.030       # spessore di un'asse
    thin = 0.022        # spessore di un'asse dentro un frigo
    lip = 0.055         # altezza del bordo davanti a un'asse
    plinth = 0.120      # altezza dello zoccolo
    crown = 0.150       # altezza della fascia in cima a uno scaffale
    wall = 0.050        # fianchi di un frigo
    frame = 0.052       # telaio di un'anta
    leaf = 0.040        # spessore di un'anta
    grip = 0.014        # raggio di una maniglia
    pack = 0.004        # smusso di una confezione piatta
    carton = 0.010      # smusso di un collo di cartone
    tape = 0.050        # quanto è largo il nastro di un collo
    # le forme tonde: (raggio, quota), in parti della mezza larghezza e dell'altezza
    bottle = {'base': [(0.90, 0), (1.0, 0.020)], 'label': (0.10, 0.62), 'neck': [(0.90, 0.71), (0.62, 0.80), (0.42, 0.87)],
              'cap': [(0.49, 0.866), (0.49, 0.980), (0.42, 1.0)]}
    cup = {'foot': 0.66, 'label': ((0.73, 0.12), (0.91, 0.76)), 'lid': [(1.0, 0.845), (1.0, 0.945), (0.93, 1.0)]}


class colors:
    """Colori di partenza diversi da quelli comuni di AS-18. Vuoto: valgono quelli."""
    paint = {}
