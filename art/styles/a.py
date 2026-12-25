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


class people:
    """Persone alte 1,70 m. Prima l'ossatura: x verso sinistra, z da terra; poi le forme."""
    spread = 40                                             # a quanti gradi dal fianco si modellano le braccia
    hips, spine, chest, neck, crown = 0.800, 0.920, 1.060, 1.250, 1.690
    shoulder, upper, fore, hand = (0.150, 1.182), 0.225, 0.205, 0.115
    palm = (0.062, 0.018)                                   # dal polso al centro del palmo: lungo la mano, e verso l'interno
    hip, knee, ankle = (0.078, 0.790), (0.088, 0.430), (0.094, 0.085)
    # la testa: centro e mezze misure di cranio, mandibola e guance
    head_centre, head_blend = (0, 0.004, 1.470), 0.07
    skull, jaw = ((0, 0.012, 1.512), (0.153, 0.156, 0.160)), ((0, -0.020, 1.385), (0.122, 0.120, 0.106))
    cheek = ((0.060, -0.070, 1.405), 0.062)
    face = (0.270, 1.425)                                   # quanto è largo il quadrato dell'espressione, e la quota del suo centro
    nose, ear = (1.396, (0.0200, 0.0210, 0.0175), 0.004), (1.420, 0.012, (0.0150, 0.0300, 0.0430), 0.004)     # quota, misure, quanto sporge
    throat = ((0.012, 1.190, 0.057), (0.006, 1.320, 0.056))  # il collo: avanti-dietro, quota, raggio
    hand_size = 1.0
    # la maglia: fette del busto (quota, mezza larghezza, mezza profondità, indietro), poi le maniche
    torso = [(0.740, 0.152, 0.116, 0.002), (0.800, 0.158, 0.120, 0.002), (0.848, 0.163, 0.124, 0.000), (0.880, 0.174, 0.134, -0.002), (0.960, 0.169, 0.130, -0.004),
             (1.060, 0.160, 0.120, 0.000), (1.130, 0.152, 0.112, 0.006), (1.185, 0.118, 0.094, 0.010), (1.225, 0.080, 0.078, 0.012), (1.262, 0.066, 0.070, 0.012)]
    torso_square, torso_round, shoulder_blend = 2.35, 1.25, 0.05
    hem = (0.800, 0.848)                                    # il bordo in vita
    torso_near = [0.800, 0.848, 0.900, 0.980, 'arm', 1.072, 1.130, 1.185, 1.228]
    torso_far = [0.800, 0.848, 0.960, 'arm', 1.080, 1.185, 1.228]
    cut = (0.172, 1.142)                                    # dove la manica si attacca: il piano e il suo centro
    sleeve, cuff = (0.060, 0.049, 0.047), 0.0375
    arm_near = [(0.064, 0.22), (0.122, 0.8), (0.183, 1.0), (0.225, 1.0), (0.267, 1.0), (0.385, 1.0)]
    arm_far = [(0.110, 0.6), (0.225, 1.0), (0.385, 1.0)]
    collar = ((1.215, 0.074), (1.247, 0.0690), (1.243, 0.0550))
    hood_line = [(0, -0.108, 1.176), (0.050, -0.092, 1.196), (0.096, -0.040, 1.222), (0.108, 0.030, 1.238), (0.072, 0.100, 1.228), (0, 0.128, 1.206)]   # dal petto alla schiena
    hood_size = [(0.013, 0.017), (0.026, 0.032), (0.038, 0.058)]     # spesso e alto: davanti, di lato, dietro
    pocket = (0.858, 0.968, 0.098, 0.009)
    # i pantaloni
    seat = [(0.755, 0.144, 0.110, 0.004), (0.800, 0.145, 0.106, 0.004), (0.860, 0.139, 0.100, 0.003), (0.960, 0.130, 0.090, 0.002)]
    seat_rows, crotch = [0.880, 0.815, 0.775], 0.752
    leg, turnup = (0.074, 0.056, 0.053), (0.150, 0.100, 0.0600)
    leg_near, leg_far = [0.715, 0.600, 0.480, 0.430, 0.380, 0.260, 0.155], [0.660, 0.430, 0.155]
    # le scarpe: fette dal tallone alla punta (avanti-dietro, mezza larghezza, altezza)
    shoe = [(0.070, 0.022, 0.066), (0.052, 0.038, 0.092), (0.012, 0.043, 0.102), (-0.034, 0.045, 0.094), (-0.080, 0.049, 0.076), (-0.122, 0.050, 0.064), (-0.156, 0.041, 0.053), (-0.176, 0.021, 0.040)]
    sole, toes, sock = 0.030, 0.10, (0.075, 0.135, 0.0370)
    # i capelli: spessore in cima, ai lati, al bordo; dove finiscono, in gradi (quanto si è lontani dal davanti, quanto si scende dal vertice)
    hair = (0.026, 0.017, 0.010)
    hairline = [(0, 47), (35, 51), (58, 66), (76, 98), (88, 100), (100, 92), (116, 106), (150, 119), (180, 121)]
    # le ciocche del ciuffo: nascono sulla fronte e vanno indietro, un po' di lato. La strada (lato, discesa, distanza dalla pelle), larghezza e spessore
    locks = [([(-40, 53, 0.004), (-36, 42, 0.030), (-24, 26, 0.040), (10, 12, 0.032), (100, 20, 0.012)], (0.016, 0.030, 0.034, 0.030, 0.010), (0.010, 0.020, 0.022, 0.018, 0.008)),
             ([(-16, 49, 0.006), (-12, 39, 0.040), (2, 25, 0.050), (40, 18, 0.040), (100, 32, 0.012)], (0.018, 0.032, 0.036, 0.032, 0.010), (0.010, 0.022, 0.025, 0.020, 0.008)),
             ([(10, 49, 0.006), (14, 39, 0.042), (28, 28, 0.050), (58, 28, 0.038), (96, 46, 0.010)], (0.018, 0.032, 0.036, 0.030, 0.010), (0.010, 0.022, 0.025, 0.020, 0.008)),
             ([(33, 53, 0.004), (37, 43, 0.030), (50, 36, 0.034), (72, 44, 0.022), (94, 66, 0.006)], (0.016, 0.031, 0.038, 0.032, 0.012), (0.010, 0.021, 0.025, 0.021, 0.010))]
    # i movimenti: dove si tiene un collo (quanto davanti, quanto alto), dove stanno i palmi sotto di lui; la presa
    load, grasp = (-0.335, 0.865), (0.125, 0.010)
    lunge, reach, rest, pull = 0.28, 0.27, 0.960, 1.060     # quanto ci si allunga, quanto davanti e quanto in alto si aspetta, dove si prende la maniglia
    aside = (-0.20, 0.34)                                   # dove ci si mette mentre l'anta gira: la testa non la deve toccare
    gait = dict(stance=0.46, lift=0.110, toe=46, heel=0.085, lean=6, yaw=9, swing=30, elbow=24, down=0.044, bounce=0.016)


class colors:
    """Colori di partenza diversi da quelli comuni di AS-18. Vuoto: valgono quelli."""
    paint = {}
