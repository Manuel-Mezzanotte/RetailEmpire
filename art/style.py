"""Lo stile dei modelli: solo numeri. PROVVISORIO: strada A «Morbida» (docs/tecnica/modelli.md, 11), finché Manuel non sceglie.

Le tabelle stanno separate, così si possono prendere le persone di una strada e gli arredi di un'altra (AS-13).
Misure in metri.
"""


class fixtures:
    """Arredi, confezioni, edificio."""
    bevel = 0.011       # smusso dei pezzi grandi: scocca, assi, zoccoli
    soft = 0.006        # smusso dei pezzi piccoli: telai, bordi, maniglie
    rounds = 1          # in quanti pezzi si divide lo smusso
    corner = 0.030      # raggio degli angoli di una scocca, vista dall'alto
    post = 0.045        # montanti e profili
    board = 0.030       # spessore di un'asse
    lip = 0.055         # altezza del bordo davanti a un'asse
    plinth = 0.120      # altezza dello zoccolo


class colors:
    """Colori di partenza diversi da quelli di AS-18. Vuoto: valgono quelli."""
    paint = {}
