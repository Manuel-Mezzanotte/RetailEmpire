"""Lo stile dei modelli: solo numeri, in metri (docs/tecnica/modelli.md, 8.1 e 11).

L'ha scelto Manuel il 25 dicembre 2026 (AS-12): arredi ed edificio «Morbida», persone «Giocattolo» (decisioni 61 e 62).
Le due tabelle restano separate, così si ritocca una parte senza spostare l'altra (AS-13). Le misure non cambiano più (AS-14).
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
    card = 0.007        # quanto è spesso il cartone di un collo aperto
    flaps = 0.074       # quanto sporge al massimo una falda aperta: accanto può esserci un muro
    # le forme tonde: (raggio, quota), in parti della mezza larghezza e dell'altezza
    bottle = {'base': [(0.90, 0), (1.0, 0.020)], 'label': (0.10, 0.62), 'neck': [(0.90, 0.71), (0.62, 0.80), (0.42, 0.87)],
              'cap': [(0.49, 0.866), (0.49, 0.980), (0.42, 1.0)]}
    cup = {'foot': 0.66, 'label': ((0.73, 0.12), (0.91, 0.76)), 'lid': [(1.0, 0.845), (1.0, 0.945), (0.93, 1.0)]}
    # l'edificio: quanto è alta ogni striscia, quanto sporge, quanto è tondo lo spigolo
    skirting, band, trim, trim_at = (0.075, 0.014, 0.005), (0.60, 0.008, 0.004), (0.055, 0.012, 0.005), 2.92


class people:
    """Persone alte 1,70 m, con la testa grande un terzo. Prima l'ossatura: x verso sinistra, z da terra; poi le forme."""
    spread = 42                                             # a quanti gradi dal fianco si modellano le braccia
    hips, spine, chest, neck, crown = 0.545, 0.655, 0.795, 1.080, 1.690
    shoulder, upper, fore, hand = (0.148, 0.922), 0.164, 0.152, 0.130
    palm = (0.072, 0.024)                                   # dal polso al centro del palmo: lungo la mano, e verso l'interno
    hip, knee, ankle = (0.090, 0.530), (0.102, 0.300), (0.108, 0.095)
    # la testa: centro e mezze misure di cranio, mandibola e guance
    head_centre, head_blend = (0, 0.005, 1.390), 0.10
    skull, jaw = ((0, 0.014, 1.428), (0.232, 0.226, 0.226)), ((0, -0.020, 1.268), (0.200, 0.188, 0.162))
    cheek = ((0.100, -0.095, 1.280), 0.098)
    face = (0.400, 1.312)                                   # quanto è largo il quadrato dell'espressione, e la quota del suo centro
    nose, ear = (1.268, (0.0290, 0.0290, 0.0240), 0.006), (1.315, 0.018, (0.0220, 0.0430, 0.0560), 0.006)     # quota, misure, quanto sporge
    rings = [30, 54, 72, 86, 99, 112, 125, 140, 160]        # i paralleli della testa, in gradi dal vertice
    throat = ((0.012, 1.010, 0.085), (0.006, 1.150, 0.085))  # il collo: avanti-dietro, quota, raggio
    hand_size = 1.28
    # la maglia: fette del busto (quota, mezza larghezza, mezza profondità, indietro), poi le maniche
    torso = [(0.500, 0.172, 0.148, 0.002), (0.555, 0.180, 0.155, 0.002), (0.612, 0.188, 0.162, 0.000), (0.655, 0.195, 0.180, -0.006), (0.740, 0.187, 0.182, -0.010),
             (0.840, 0.164, 0.156, -0.002), (0.910, 0.138, 0.138, 0.004), (0.975, 0.118, 0.118, 0.010), (1.036, 0.108, 0.104, 0.012), (1.085, 0.095, 0.098, 0.012)]
    torso_square, torso_round, shoulder_blend = 2.25, 1.15, 0.055
    slope = (0.060, 0.995, 0.046)                           # la spalla: da dove parte, vicino al collo, e quanto è grossa lì
    hem = (0.555, 0.612)                                    # il bordo in vita
    # Ciò che pende dai fianchi, gonna e cappotto: di quanto segue la coscia dalla sua parte, a ogni quota, girando dal davanti (0 gradi) al dietro
    # (180). Davanti sale con la coscia quasi del tutto, dietro resta appeso: a chi si accuccia il ginocchio esce dall'orlo, non dalla stoffa (M33).
    hang_turns = (0, 45, 75, 100, 135, 180)
    hang = [(0.340, (0.80, 0.85, 0.85, 0.65, 0.50, 0.30)), (0.475, (0.70, 0.75, 0.75, 0.60, 0.20, 0.10)),
            (0.580, (0.15, 0.15, 0.05, 0, 0, 0)), (0.640, (0, 0, 0, 0, 0, 0))]
    torso_near = [0.555, 0.612, 0.668, 0.742, 'arm', 0.824, 0.888, 0.956, 1.036]
    torso_far = [0.555, 0.612, 0.730, 'arm', 0.832, 0.956, 1.036]
    cut = (0.166, 0.892)                                    # dove la manica si attacca: il piano e il suo centro
    sleeve, cuff = (0.060, 0.062, 0.065), 0.0540
    arm_near = [(0.078, 0.15), (0.102, 0.65), (0.126, 1.0), (0.160, 1.0), (0.195, 1.0), (0.262, 1.0)]
    arm_far = [(0.160, 1.0), (0.262, 1.0)]
    collar = ((1.034, 0.096), (1.068, 0.0960), (1.062, 0.0790))
    hood_line = [(0, -0.150, 0.980), (0.072, -0.130, 1.006), (0.138, -0.058, 1.040), (0.156, 0.040, 1.060), (0.104, 0.142, 1.048), (0, 0.178, 1.020)]   # dal petto alla schiena
    hood_size = [(0.019, 0.024), (0.038, 0.046), (0.052, 0.076)]     # spesso e alto: davanti, di lato, dietro
    pocket = (0.622, 0.748, 0.120, 0.013)
    # i pantaloni
    seat = [(0.470, 0.164, 0.140, 0.004), (0.540, 0.166, 0.138, 0.004), (0.620, 0.158, 0.128, 0.003), (0.720, 0.145, 0.115, 0.002)]
    seat_rows, crotch = [0.640, 0.565, 0.510], 0.472
    leg, turnup = (0.092, 0.084, 0.084), (0.172, 0.112, 0.0940)
    leg_near, leg_far = [0.440, 0.390, 0.345, 0.300, 0.255, 0.215, 0.177], [0.410, 0.300, 0.177]
    # le scarpe: fette dal tallone alla punta (avanti-dietro, mezza larghezza, altezza)
    shoe = [(0.088, 0.032, 0.084), (0.062, 0.054, 0.116), (0.012, 0.062, 0.126), (-0.042, 0.065, 0.118), (-0.098, 0.071, 0.102), (-0.148, 0.072, 0.088), (-0.190, 0.058, 0.070), (-0.214, 0.030, 0.052)]
    sole, toes, sock = 0.040, 0.12, (0.085, 0.150, 0.0600)
    # i capelli: spessore in cima, ai lati, al bordo; dove finiscono, in gradi (quanto si è lontani dal davanti, quanto si scende dal vertice)
    hair, hair_gap = (0.036, 0.026, 0.014), 0.006           # il secondo: quanto restano sopra la pelle anche in mezzo a una faccia
    hairline = [(0, 47), (35, 51), (58, 66), (76, 97), (88, 99), (100, 92), (116, 106), (150, 119), (180, 121)]
    # le ciocche del ciuffo: nascono sulla fronte e vanno indietro, un po' di lato. La strada (lato, discesa, distanza dalla pelle), larghezza e spessore
    locks = [([(-35, 53, 0.006), (-31, 42, 0.044), (-14, 25, 0.060), (24, 12, 0.046), (100, 22, 0.016)], (0.026, 0.050, 0.058, 0.050, 0.014), (0.016, 0.034, 0.040, 0.031, 0.012)),
             ([(-1, 48, 0.008), (3, 38, 0.060), (20, 26, 0.074), (54, 25, 0.056), (98, 42, 0.014)], (0.028, 0.054, 0.062, 0.052, 0.014), (0.016, 0.036, 0.042, 0.033, 0.012)),
             ([(33, 53, 0.006), (37, 43, 0.046), (50, 36, 0.052), (72, 44, 0.034), (94, 66, 0.008)], (0.026, 0.048, 0.056, 0.046, 0.016), (0.016, 0.034, 0.038, 0.031, 0.014))]
    # le ciocche dietro: scendono dal vertice verso la nuca, così da dietro la testa non è un casco
    locks_back = [([(130, 38, 0.012), (143, 54, 0.037), (152, 74, 0.035), (156, 100, 0.012)], (0.020, 0.052, 0.056, 0.018), (0.012, 0.024, 0.024, 0.010)),
                  ([(-170, 32, 0.014), (-176, 52, 0.040), (-179, 78, 0.037), (-176, 110, 0.010)], (0.022, 0.056, 0.060, 0.020), (0.012, 0.026, 0.026, 0.010)),
                  ([(-122, 38, 0.012), (-136, 54, 0.036), (-143, 76, 0.033), (-144, 102, 0.010)], (0.020, 0.050, 0.054, 0.018), (0.012, 0.024, 0.024, 0.010))]
    # la corporatura: di quanto si allarga una persona molto robusta. Il busto a ogni quota, davanti, di lato e dietro; braccia e gambe dall'attacco
    # (0) al polso o alla caviglia (1), quanto più grosse e quanto più in fuori; le guance
    girth = dict(torso=([(0.32, 0.022), (0.50, 0.032), (0.58, 0.050), (0.66, 0.060), (0.76, 0.052), (0.86, 0.030), (0.95, 0.012), (1.06, 0.004)],
                        [(0.32, 0.022), (0.50, 0.036), (0.58, 0.040), (0.66, 0.038), (0.76, 0.032), (0.86, 0.022), (0.95, 0.012), (1.06, 0.004)],
                        [(0.32, 0.022), (0.50, 0.034), (0.58, 0.032), (0.66, 0.024), (0.76, 0.020), (0.86, 0.018), (0.95, 0.010), (1.06, 0.004)]),
                 arm=([(0, 0.014), (0.3, 0.017), (0.5, 0.015), (0.8, 0.008), (1, 0.0)], [(0, 0.010), (0.35, 0.020), (0.7, 0.012), (1, 0.0)]),
                 leg=([(0, 0.030), (0.25, 0.026), (0.5, 0.014), (0.7, 0.006), (1, 0.0)], [(0, 0.008), (0.5, 0.004), (0.7, 0.002), (1, 0.0)]), cheeks=0.012)
    # la busta della spesa: larga, profonda e alta; quanto pende sotto il palmo e quanto sta in fuori; i soffietti; il disco (raggio, quota)
    bag = dict(wide=0.32, deep=0.17, high=0.30, strap=0.10, out=0.070, fold=0.026, disc=(0.095, 0.145))
    # la chiave di chi monta: dal palmo al centro della testa; quanto spunta dietro la mano e fin dove va la gomma; il manico (largo, spesso);
    # la testa (raggio, quanto è larga la bocca, quanto scende sotto il centro). E dov'è il bullone che stringe
    wrench = dict(reach=0.222, behind=0.068, grip=0.085, bar=(0.042, 0.025), head=(0.058, 0.042, 0.010))
    bolt = (-0.030, -0.600, 0.830)
    # i movimenti: dove si tiene un collo (quanto davanti, quanto alto), dove stanno i palmi sotto di lui; la presa
    load, grasp = (-0.390, 0.690), (0.130, 0.020)
    lunge, rest = 0.33, 0.840                               # quanto ci si allunga; quanto in alto aspetta la mano che prende
    wait = (-0.04, -0.37), (0.00, -0.345)                   # e dove, con l'anta a sinistra e a destra: a destra più vicina al corpo, perché l'anta le gira accanto
    pull, tuck = (0.800, 1.075), 0.15                       # a che altezza si prende la maniglia, con l'anta a sinistra e a destra: le due mani e i due gomiti non si toccano
    near, aside, shy = (-0.16, -0.06), (-0.155, 0.450), 8.0   # dove ci si sporge per la maniglia; dove ci si mette mentre l'anta gira, e di quanti gradi si tira indietro la schiena
    tug, off = 0.060, 1.00                                  # per quanto la si tira, in parti del gesto; a che velocità la mano se ne stacca, in metri al secondo
    gait = dict(stance=0.30, lift=0.120, push=20, trail=24, lean=5, yaw=8, swing=32, elbow=24, down=0.030, bounce=0.022)
    sprint = dict(stance=0.22, lift=0.170, push=28, trail=52, lean=10, yaw=10, swing=40, elbow=72, down=0.034, bounce=0.036)   # e di corsa
    # gli oggetti dei profili (gear.py). Lo zaino: le sue fette (quota, larghezza, spessore), quanto si stacca dalla schiena, la tasca (da, a, larga, spessa)
    backpack = dict(rows=[(0.596, 0.216, 0.100), (0.622, 0.270, 0.136), (0.710, 0.288, 0.148), (0.810, 0.284, 0.142), (0.880, 0.262, 0.122), (0.920, 0.218, 0.092), (0.938, 0.130, 0.046)], off=-0.006, pocket=(0.618, 0.752, 0.200, 0.046), strap=0.021)
    # la tracolla: il suo centro sulla schiena, larga alta e spessa, di quanto è storta; la borsetta; la macchina fotografica
    satchel = dict(at=(-0.002, 0.606), size=(0.232, 0.180, 0.080), roll=5, strap=0.019)
    purse = dict(at=(0.028, 0.668), size=(0.168, 0.126, 0.054), strap=0.0135)
    camera = dict(high=0.800, size=(0.150, 0.086, 0.046), lens=(0.036, 0.050), strap=0.0135)
    # il cestino: il bordo e il fondo (largo, lungo), quant'è alto, quanto pende sotto il palmo e quanto sta in fuori, perché la gamba lo scosta; di
    # quanto lo scosta di più quella di una persona molto robusta; il disco
    basket = dict(rim=(0.226, 0.400), base=(0.178, 0.345), high=0.175, strap=0.145, out=0.136, aside=0.034, disc=0.062)
    # il carrello, già davanti a chi lo spinge: il manico (quanto davanti, quanto alto, metà larghezza, raggio); la vasca, dietro e davanti (dove, metà
    # larghezza, quota), sul bordo e sul fondo; le ruote (di lato, dove, raggio, spesse)
    cart = dict(handle=(-0.350, 0.750, 0.235, 0.019), rim=((-0.470, 0.245, 0.715), (-1.130, 0.205, 0.690)), base=((-0.540, 0.200, 0.410), (-1.070, 0.168, 0.440)),
                wheels=((0.222, -0.560), (0.180, -1.060), 0.056, 0.030), disc=0.082)
    hands = 0.150                                           # dove si appoggiano le mani sul manico, dal centro
