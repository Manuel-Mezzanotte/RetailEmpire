# Fase 2: chi costruisce che cosa

Il foglio di lavoro di «I clienti». Il direttore lo usa per scrivere i compiti; chi comincia ci trova già le risposte a ciò che avrebbe chiesto. Viene dalle due prove a vuoto del 1° gennaio 2027.

Qui c'è solo ciò che non è scritto altrove. Che cosa si costruisce in ogni giro è in [PIANO.md](../PIANO.md); i rami e le prove sono in [COME-SI-LAVORA.md](../COME-SI-LAVORA.md); le finestre hanno il loro disegno, che è il modello esatto ([STILE-E.md](../finestre/STILE-E.md), decisione 104). Se questo foglio e un capitolo dicono cose diverse, vince il capitolo.

---

## 1. Di chi è ogni regola

Le 245 regole `fase 2` sono in [fase-2-regole.csv](fase-2-regole.csv), una per riga, con le stesse colonne della fase 1 ([fase-1.md](fase-1.md), 1). Le legge `npm run rules:missing -- --phase 2`.

- **Chi risponde di una regola è uno solo.** Le cinque che avevano due padroni: CO-16 e CO-81 al Negozio 3D, CO-126 e CA-17 alle Regole, CO-92 a Sito e tablet. *Perché:* chi la costruisce per intero scrive la prova; l'altro sta in `anche`.
- **Quattro non danno lavoro,** e portano `nessuno`. SO-11, SO-78 e SO-80 parlano di quanto si guadagna, e in questa fase non si misura. CL-19 dice quanti gruppi arrivano, ma i suoi numeri vengono da un programma fatto prima del gioco: danno un’idea della grandezza, e nessuna prova li controlla ([4-clienti.md](../progetto/4-clienti.md), in fondo).
- **Se una regola parla di una cosa che arriva in un giro dopo, quella parte segue l'altra.** CL-114 finisce nel giro 2, ma la riga sul parcheggio si prova nel 3, quando ci sono le auto. CA-17 parla di tre arredi: il 117 arriva con le casse nel giro 2, il 271 con il piazzale nel 3, e lì la regola finisce; il 135 è della fase 4. Di CA-23 la parte di questa fase, contare a pezzi, è fatta nel giro 1; «ingombrante» arriva con CL-71, nella fase 4.

Fra due codici uniti da «…» ci sono tutte le regole `fase 2` che stanno in mezzo.

| Giro | Chi | Quante | Regole |
|---|---|---|---|
| 1 | Regole | 51 | PA-25; ME-67…71, 105, 106; CL-01…09, 18, 21, 41…70, 79, 129, 132, 145…147; SO-09, 10, 32, 33, 77; SV-03; CA-23 |
| 1 | Modelli | 1 | AS-84 |
| 1 | Negozio 3D | 2 | AS-82, 86 |
| 1 | Sito e tablet | 4 | PA-24; SC-33, 65, 224 |
| 2 | Regole | 43 | PA-72; CO-14, 15, 17…79, 86, 87, 126; CL-77, 84…96, 101…104, 114, 115, 130, 131, 141, 142, 154, 162; SO-40, 41, 44; CA-09 |
| 2 | Modelli | 2 | AS-36, 146 |
| 2 | Negozio 3D | 3 | CO-16; AS-98, 104 |
| 2 | Sito e tablet | 10 | SC-46, 47, 49, 63, 66, 163, 195, 209, 216; CA-19 |
| 3 | Regole | 55 | CO-82…85, 88, 129; CL-10, 11, 20, 22…37, 83, 100, 105…113, 116…119, 121…128, 133…137; SV-04…126; CA-17, 18 |
| 3 | Modelli | 1 | AS-69 |
| 3 | Negozio 3D | 7 | CO-81; AS-61…66 |
| 3 | Sito e tablet | 13 | CL-120; SC-94…142, 205, 210…214 |
| 4 | Regole | 38 | CO-89…91, 93; ME-97…100; SO-18…31, 35…39, 42, 43, 49…68 |
| 4 | Negozio 3D | 1 | AS-141 |
| 4 | Sito e tablet | 10 | CO-92; SC-48, 85…92, 199, 208 |

### Quelle che cominciano prima

| Comincia | Chi | Regola | Che cosa si fa intanto | Finisce |
|---|---|---|---|---|
| Sosta | Modelli | AS-36, AS-69, AS-84, AS-86, AS-146 | Un esempio di ognuna, da far vedere a Manuel (sezione 8) | 1, 2, 3 |
| Basi | Regole | SO-77 | Le visite si tengono sette giorni già nel primo formato nuovo | 1 |
| 1 | Regole, Sito e tablet | CL-130 | I pensieri di chi trova, non trova o ha le mani piene; quelli della fila arrivano con la fila | 2 |
| 1 | Negozio 3D, Modelli | AS-98 | Il gesto di chi guarda l'ora | 2 |
| 2 | Modelli, Negozio 3D | AS-69 | Due automobili, una corsia e il camion: la prova piccola del piazzale | 3 |
| 2 | Regole | CO-82…85 | `yardOf`, quanto basta a quella prova | 3 |
| 2 | Negozio 3D | AS-62 | Si misura quanto costa spostare il sole a passi | 3 |

### Quando un'officina è in due

Il giro 3 è il più pieno, e le finestre nuove sono quasi tutte nel 3 e nel 4. 💡

| Giro | Officina | Una mano | L'altra mano |
|---|---|---|---|
| 3 | Regole | **Quartiere:** tutte le CL e le SV, CA-18. Scrive in `customers/`, `growth/` e in file nuovi di `pages/` | **Piazzale:** le CO. Scrive in `plan/`, `placement/` e in una cartella nuova per le auto |
| 3 | Sito e tablet | **Clienti:** CL-120, SC-94…99, SC-210 | **Sera e piazzale:** SC-140…142, 205, 213, 214 |
| 4 | Sito e tablet | **Finanze:** SC-85…92, SC-208 | **Progetti e insegna:** CO-92, SC-48, SC-199 |

*Chi fa le auto e chi fa il quartiere si incontrano in un punto solo:* il gruppo arriva con il suo mezzo, e chi fa il piazzale dice se e quando trova posto. Quel punto lo scrive l'apertura.

---

## 2. Le basi

**In questa fase le basi sono anche l'apertura del giro 1.** 💡 *Perché:* il progetto, i comandi e le prove ci sono già; manca solo ciò che due officine usano insieme. Le fanno **tre sottoagenti insieme**, e un quarto le prova prima che le officine partano.

### Che cosa nasce in `src/shared`, e in che ordine

| | File | Che cosa si aggiunge | Chi lo aspetta | Chi lo scrive |
|---|---|---|---|---|
| 1 | `visitors.ts`, nuovo | I nomi che usano tutti: gli otto profili (CL-04), il mezzo con cui si arriva (CL-105), a mano, cestino o carrello (CL-65), le cause (CL-98), i pensieri (CL-130) | Tutti | Formati |
| 2 | `frame.ts`, `snapshot.ts` | In `PersonLook` il profilo con i nomi veri e il mezzo; in fondo ad `ACTION` il gesto nuovo, `talk` (CL-87), mentre chi guarda l'ora lo dice già `mood`; il cambiamento di una spesa a terra, e il suo elenco in `Snapshot`; tipo e colore dell'auto in `enter` ([formati.md](../tecnica/formati.md), 4, 5 e 12) | Regole, Negozio 3D | Formati |
| 3 | `world.ts` | In `Held` porzione di edificio, scarico, sostituzione, progetto, «Demolisci»; in `Thing` spesa a terra, auto, stanza, terreno; in `Preview` stanze, terreni e insegna. Un terreno non si tiene in mano: si sceglie e si compra dalla barra ([formati.md](../tecnica/formati.md), 11) | Negozio 3D, Sito e tablet | Formati |
| 4 | `commands.ts`, `reasons.ts`, `notices.ts` | Solo ciò che serve al giro 1: minimo e massimo di un prodotto (ME-68), «5 clienti non hanno trovato niente» (CL-145) | Regole, Sito e tablet | Formati |
| 5 | `pages/` | `customer` allargata: profilo, con chi, mezzo, lista con ciò che manca, budget. `stockroom` e `product` con minimo, massimo e «Da riordinare»; `order` con quanti ne servono (ME-71) e chi non ha un modulo (SC-224); il numero sul pulsante (SC-33) | Regole, Sito e tablet | Formati |
| 6 | `dress.ts`, `wardrobe.json`, `motions.json` | I vestiti tirati a sorte per gruppo, edizione 2 (AS-82); bambini e anziani (AS-86); il posto dell'oggetto del profilo (AS-84); i gesti della riga 2 | Regole, Modelli, Negozio 3D | Scena |

- **I primi tre si scrivono per tutta la fase, gli altri giro per giro.** *Perché:* un tratto, una sagoma e una cosa su cui si clicca li leggono regole, vista e tablet insieme, e cambiarli a ogni giro fermerebbe tutti. Una pagina o un comando li usano in due, e si scrivono meglio quando si costruiscono.
- **Chi aggiunge una voce a un elenco fa compilare chi la legge** con una risposta vuota, «non ancora». *Perché:* TypeScript ferma ogni elenco a cui manca un caso, e così nessuna officina trova il progetto rotto. Quella riga la scrive anche nelle cartelle degli altri due, e solo nella consegna delle righe 1, 2 e 3: per un cambiamento nuovo, per esempio, in `src/world/shop-copy.ts` e in `scripts/rules/play/tell.ts`.
- **Cestini e carrelli non hanno niente in `FurnitureLook`:** non si contano (decisione 101).
- **Un nome nuovo che serve a due** dopo le basi lo chiede l'officina al direttore, e lo scrive chi fa l'apertura.

### Chi fa che cosa, senza toccare gli stessi file

| | **Formati** | **Cuore** | **Scena** |
|---|---|---|---|
| Che cosa | Le righe da 1 a 5 qui sopra; le frasi che ci vanno, nelle due lingue; le regole finte che sanno farle vedere | I numeri di profili, zone, liste e budget (CL-03…08, 41…49, 146) in `numbers/`; nello stato i gruppi e la visita larga; **la conversione del salvataggio, dal formato 5 al 6**; l'attrattiva provvisoria, 52; le prime due partite pronte (sezione 7) | La riga 6; **una scatola sola come ombra delle confezioni** e i limiti nuovi ([negozio-3d.md](../tecnica/negozio-3d.md), 9); le miniature chieste solo per ciò che si vede (4.6); i modelli su misura di un prodotto, che il gioco non legge ancora ([formati.md](../tecnica/formati.md), 10) |
| Dove scrive | `src/shared`, tranne i tre file della riga 6; `src/text`; `src/stand-in/rules` e la mappa piatta, `src/stand-in/world/flat-map.ts`; `tests/shared`, tranne `dress.test.ts`; `tests/text` | `src/catalog/numbers`, `src/rules`, `src/ready`, `scripts/rules/play`; `FORMAT` in `src/server/saves/shapes.ts`, che una prova confronta con quello delle regole; `tests/rules`, `tests/saves` | `src/world`, `scripts/world`, il resto di `src/stand-in/world`; in `src/shared` i tre file della riga 6, con `tests/shared/dress.test.ts`; `tests/world` |
| Che cosa aspetta | Niente | Le righe 1 e 2. Intanto scrive i numeri | La riga 2 per i gesti. Intanto fa ombra, limiti e miniature |
| *Fatto quando* | Sulla mappa piatta si vedono una famiglia con il carrello, uno studente con il cestino e un anziano a mano; `customer` ha un esempio per chi compra, chi è in fila e chi è uscito | Un gruppo nasce con profilo, zona, compagni, mezzo e lista, sempre gli stessi con lo stesso seme; tutte le partite di `tests/saves/`, e una copia di quelle di Manuel, si aprono, vanno avanti un giorno e si riaprono uguali | Un gruppo riaperto ha gli stessi vestiti; `full-plan` fa meno chiamate di prima (erano 124 su 130), e una forma di confezione in più ne costa una sola |

**Formati consegna per prime le righe 1, 2 e 3**, appena compilano: chi unisce le porta subito agli altri due («Mezzo giro», [COME-SI-LAVORA.md](../COME-SI-LAVORA.md)).

**L'edizione 2 del guardaroba va dentro prima del primo salvataggio della fase.** *Perché:* un gruppo nato prima cambierebbe vestiti.

**Le basi non vanno in vetrina; il formato 6 si mette da parte alla fine del giro 1, prima di aggiornarla.** *Perché:* il giro 1 allarga ancora quel formato. Finché Manuel non ci salva una partita si può fare senza un formato 7, e le partite di formato 6 si aggiungono a `tests/saves/` una volta sola, quando non cambia più.

---

## 3. Che cosa scrive ogni apertura

| Giro | Pagine del tablet | Che cosa imparano le regole finte | Che cos'altro serve a due officine |
|---|---|---|---|
| **1** | Nelle basi (sezione 2) | Gruppi, cestini, carrelli, liste | Nelle basi |
| **2** | Terreni, porzioni, stanze e demolizioni; l'arredo che ne sostituisce un altro; la visita finita; la spesa a terra; le vendite di un prodotto (SO-40, 41) | Un cliente si stufa e lascia la spesa; il proprietario la recupera; l'edificio cresce; una stanza cambia uso | In `rules/placement` il controllo di porzioni, terreni, stanze e muri interni, che colora anche la sagoma; `ground`; la fila con i carrelli (CL-91); **la prova piccola del piazzale**: due auto, una corsia, il camion |
| **3** | Recensioni, Attrattiva, Rinunce, Ritorni; il riepilogo; le stelle in `bar` | Le auto arrivano, aspettano, rinunciano; una recensione al giorno; una sera con il suo riepilogo | `yardOf(plan)` e i tratti delle auto; la luce di ogni ora, perché cambia l'aspetto di tutto il resto |
| **4** | Il Conto con il periodo, Scadenze, Vendite, Prestito, gli arredi da rivendere; i soldi impegnati in `bar`; i progetti | Una settimana con utenze, tasse e una rata; un saldo sotto zero | L'insegna in tre grandezze: il comando e il cambiamento; un progetto in mano, con tutti i suoi pezzi |

*Fatto quando:* ogni pagina nuova ha un esempio pieno e uno vuoto, le cose nuove si vedono sulla mappa piatta, e `npm run verify` passa.

---

## 4. Chi comincia prima

Non aspettano né le basi né un'apertura: si possono dare a chi è libero.

| Chi | Che cosa | Serve nel giro |
|---|---|---|
| Modelli | Le 59 etichette e i 35 pittogrammi nuovi | 1 e 2 |
| Modelli | Le quattro automobili, moto e bicicletta, tutte in `vehicles.glb` (110 kB al massimo) | 2 e 3 |
| Sito e tablet | I quattro mattoni che mancano in [MATTONI.md](../finestre/MATTONI.md): la tabella, le colonne di un grafico, le stelle, la barra di una voce. Il disegno è nelle tavole `f2-*` | 3 e 4, la barra già nel 2 |
| Sito e tablet | Le frasi di SC-222 per gli 89 arredi, e le voci del manuale, nelle due lingue | A ogni giro le sue |
| Regole | Le partite pronte (sezione 7) | 1, 3 e 4 |

---

## 5. Le regole della fase 1 che cambiano

Hanno già la loro prova, quindi `rules:missing` non le nomina. **Chi le cambia rifà anche la prova.** *Perché l'elenco:* senza, nessuno se ne accorgerebbe.

| Giro | Chi | Regola | Che cosa cambia |
|---|---|---|---|
| 1 | Regole | CL-12, CL-40 | I 130 passanti della fase 1 finiscono: da qui vengono i gruppi di CL-19. Le liste dei primi giorni restano, solo per i primi sette |
| 1 | Regole | CL-61 | I tempi di chi prende un cestino o un carrello, e lo riporta |
| 1 | Regole | SV-21 | L'olio si compra, e la sua famiglia è già aperta per chi ne ha un ripiano |
| 1 | Sito e tablet | PA-18, SC-22, SC-189 | La difficoltà in «Nuova partita», e che poi non si cambia |
| 1 | Sito e tablet | SC-09, SC-61, SC-70, SC-73, SC-74, SC-75, SC-77 | Costruisci con dieci categorie e la ricerca; «Che cosa ci metti?» diviso per reparto; la pagina di un arredo con i suoi punti di «Ambiente» (gli scontrini per ripagarlo e i giorni che mancano arrivano nel giro 4, con SO-67 e SO-68); Ordina con dieci reparti |
| 1 | Sito e tablet, Regole | SC-80 | Il magazzino con minimo, massimo e «Da riordinare» |
| 1 | Sito e tablet, Regole | SC-82 | Solo i prodotti sbloccati (decisione 96). Lo fa già: si controlla |
| 1 | Negozio 3D, Modelli | AS-81, AS-89, AS-90, AS-96 | Persone fatte a pezzi; la spesa si vede dentro cestini e carrelli, a tre altezze; chi spinge, chi guarda l'ora, i bambini che corrono. «Parlare e indicare» nel giro 2 |
| 1 | Modelli | AS-32, AS-37 | Le confezioni nuove passano dalla sosta; sul cartellino anche il nome |
| 1 | Regole | SO-71 | `tests/rules/first-weeks.random.ts` non confronta più i giorni degli acquisti e gli utili: con i gruppi cambiano, e in questa fase non si misurano. Resta che tre settimane passano senza errori e con i conti che tornano |
| 1 | Regole | CA-16 | Il portacestini costa 500 €, la fila di carrelli 2.000 € |
| 2 | Regole, Negozio 3D | CO-20, CO-22, CO-33, CO-38, CO-127 | I pezzi interni, le porzioni e le stanze si comprano e si spostano |
| 2 | Regole | CO-51 | Andata e ritorno si guardano tutti e due; la via del camion svolta una volta sola. Il fronte delle file di carrelli si tiene libero già nel giro 1, quando si comprano |
| 2 | Regole | CL-97, CL-98, CL-99 | Le cause nuove, con la loro fotografia; «Prezzo troppo alto» è una sola per tutto il negozio |
| 2 | Regole, Sito e tablet | SC-84 | «Venduti» e «Non trovati» nella pagina di un prodotto |
| 2 | Sito e tablet, Regole | PA-31, SC-43, SC-54, SC-59, SC-60, SC-231 | «Recupera prodotti», con il segno del cestino; «Sostituisci»; le schede delle cose nuove; lo scarico si sposta |
| 2 | Negozio 3D | AS-101, AS-103 | La spesa a terra con il suo contorno; il numero sopra una cassa con quattro in fila |
| 2 | Negozio 3D | AS-68 | Un terreno comprato perde gli alberi, con la loro ombra |
| 3 | Regole, Negozio 3D | CL-78 | Le auto passano attraverso chi cammina |
| 3 | Negozio 3D | AS-60 | Non è più sempre giorno |
| 3 | Sito e tablet | SC-28, SC-29, SC-32, SC-71, SC-194 | Le stelle nella barra in alto, da cui escono i punti sviluppo fino alla fase 3: li dice la finestrella del livello; «Clienti» in quella in basso |
| 2, 3, 4 | Regole, Sito e tablet | SC-124, SC-131 | A ogni giro i suoi avvisi: fila lunga; parcheggio pieno; saldo sotto zero. Nella finestrella si può scegliere un reparto |
| 4 | Regole | SO-16, SO-17, SO-34 | Utenze, tasse, rate e merce liquidata nei conti |
| 4 | Sito e tablet | SC-40, SC-86 | Quanto costerà ogni giorno, nella barra della posa; il Conto come in `f2-soldi` |
| 4 | Negozio 3D, Modelli | AS-42, AS-44 | L'insegna più grande sale oltre il muro, e con la pensilina sta sul suo bordo |
| Ogni giro | Sito e tablet | SC-16, SC-159, SC-175 | Le pagine nuove, e le voci del manuale di ciò che si è costruito |

AS-110 e AS-119 non danno lavoro: i suoni nuovi si fanno tutti insieme alla fine ([SUONI.md](../SUONI.md), decisione 103). Chi manca resta muto.

---

## 6. Le risposte a chi comincia

### Tutti

- **Niente misure dei guadagni.** Una prova non si ferma perché si guadagna poco o molto. *Perché:* quei numeri li ritocca Manuel giocando.
- **Una partita salvata da Manuel si apre sempre.** Chi cambia lo stato scrive la conversione nello stesso commit. **Una conversione sola per giro** 💡: chi è il secondo a cambiare il formato nello stesso giro allarga quella. Prima dell'unione si provano tutte sulla copia delle sue partite.
- **Una partita cominciata nella fase 1 cambia di colpo:** da circa 102 persone al giorno, sempre le stesse, a 68-93 gruppi con liste vere, e dal giro 4 con utenze e tasse. Non è un errore. Dei primi sette giorni di apertura (CL-40, CL-146) le restano quelli che non ha ancora giocato: si contano i giorni finiti in cui qualcuno è venuto. I quattordici del prestito (SO-55) per lei sono già passati. Il direttore glielo dice quando la riapre.
- **Ciò che nella fase 2 non può succedere giocando** si costruisce lo stesso, e si prova con una partita pronta: due casse servite insieme (CL-84, 88), un Supermercato (SV-125), un articolo che non si può raggiungere (CL-141). *Perché:* nella fase 3 arrivano i cassieri, e deve già funzionare.

### Regole

- **Giri 1 e 2: l'attrattiva è una costante, 52, e vengono tutti a piedi.** È quella del Negozietto di SO-75. Ha un nome in `numbers/`, e il giro 3 la toglie. *Perché:* CL-18 la vuole subito, ma si calcola solo con recensioni e parcheggio.
- **Giro 1, la sorte di un gruppo** parte dal suo numero e dal giorno, come quella di un passante della fase 1 (CL-14). Profilo, zona, aspetto e carattere (CL-09) non cambiano mai; lista, budget e quante persone sono si tirano a ogni visita (CL-05).
- **Giro 1, a mano quattro pezzi:** è scritto in un posto solo, CL-65. Il resto della lista non si cerca, non manca e non scontenta (CL-68).
- **Giro 2, chi prende due pezzi dei tre che voleva** ha trovato l'articolo. Il pezzo che manca si conta solo nel valore delle vendite perse (CL-63).
- **Giro 2, l'avviso della fila** dice «Servi tu.» o, se servi già, «Con una cassa a nastro fai prima.» (SC-131). *Perché:* da soli si serve a una cassa alla volta.
- **Giro 2, CO-51 prima di CO-83.** Il controllo delle vie chiuse oggi fa una ricerca sola: con le corsie a senso unico il ritorno è un'altra via.
- **Giro 3, la prima attrattiva di una partita vecchia** si calcola appena si apre. I giorni di prima, senza dati, non entrano nelle medie (CL-28).
- **Giro 3, le auto si aspettano fra loro, mai le persone** (decisione 102): chi cammina non cambia strada né passo.
- **Giro 4, le tasse di un giorno** nel Conto sono solo un'indicazione: si paga quella della settimana (SO-24, SO-35).

### Modelli

- **Si lavora per famiglie:** approvato il primo nella sosta, gli altri ne riusano i pezzi. *Perché:* 89 arredi e 84 prodotti in tre giri sono quattro volte la fase 1, e la qualità non deve calare.
- **`people.glb`**, compresso, può arrivare a 800 kB; oggi è a 367. Il limite di `vehicles` in `scripts/models/check.ts` passa da 24 a 110.
- **Le cuffie no:** gli appassionati di tecnologia non vengono prima della fase 4 (CL-21).
- **175, 176 e 182, e 177, 178 e 179, cambiano solo l'aspetto:** danno tutti lo stesso servizio. Quelli per bambini, 178, sono una decorazione (CL-70).

### Negozio 3D

- **Le misure si fanno a ogni unione,** non nel giro 4. *Perché:* il tempo c'è, 4,8 ms su 9 con 200 persone; le chiamate no, e nel giro 3 auto, sera e notte arrivano insieme.
- **Giro 2, la via del camion** la dice `truckPath`, e non è più sempre la stessa. Oggi i suoi pezzi di strada sono scritti in `TRUCK_WAY`.
- **Giro 2, chi aspetta fuori dalla fila** sta nella casella che dicono le regole: la vista non li sparge più da sola.
- **Giro 3, l'ora del giorno per prima,** e poi tutto il resto sopra.
- **Con la qualità Bassa** l'ombra di arredi e persone resta un'impronta: non gira con il sole.

### Sito e tablet

- **La tavola vince** sul testo di una regola (decisione 104). Ciò che in una tavola è provvisorio è scritto in [STILE-E.md](../finestre/STILE-E.md).
- **Sul prezzo di un prodotto non si mostra mai quanti lo accettano** (decisione 100), nemmeno da due numeri che messi insieme lo direbbero. Chi prova lo cerca apposta.
- **I dati della finestra li dà la pagina.** Se una tavola chiede un numero che non c'è, lo si dice al direttore.
- **Giro 4, «Personalizza»** e i dieci disegni salvati (CO-92, CO-93) si fanno per ultimi. *Perché:* non servono a nessun altro.

### Chi unisce e chi prova

**`test:game` lo allarga chi unisce**, a ogni giro:

| Giro | Che cosa fa in più |
|---|---|
| 1 | Una famiglia prende un carrello, un cliente un cestino; dalla scheda si legge la lista con ciò che manca |
| 2 | La visita di Elena (guida 37 e 105): con il latte paga 13 €, senza latte esce, e dalla sua scheda si arriva al frigo vuoto. Una spesa lasciata a terra si recupera |
| 3 | Un'auto parcheggia e riparte; la sera il riepilogo torna con ciò che si è visto |
| 4 | Una settimana intera: utenze e tasse escono, il Conto torna al centesimo; si chiede un prestito |

**I tre rischi più grandi,** che chi prova guarda per primi: le partite vecchie, il piazzale, che non l'ha mai provato nessuno, e le chiamate di disegno.

---

## 7. Le partite pronte da preparare

Sono elenchi di mosse in `src/ready/` ([TECNICA.md](../TECNICA.md), 12). *Perché:* da soli, con una cassa, a questi momenti non ci si arriva giocando.

| Nome | Che cosa c'è | Giro | Serve a |
|---|---|---|---|
| `neighbourhood` | Un negozietto al giorno 10, con cestini e carrelli, e un gruppo di ogni profilo in sala | Basi | CL-04…09, CL-65, AS-82, AS-84 |
| `everything` | Ogni prodotto che si vende su un suo ripiano, giorno 9, con cestini e carrelli | 1, e si allunga a ogni reparto | CL-64…66, SV-21 |
| `two-checkouts` | Due casse servite insieme, con le file piene e dei carrelli | Basi, le file nel 2 | CL-84, 85, 88, 91 |
| `saturday` | Un supermercato nel sabato pieno: recensioni, rinunce di ogni tipo, spese a terra | 3 | CL-133, CL-137, PIANO, «Si chiude quando» |
| `full-car-park` | Il parcheggio pieno, tre auto che aspettano, una in ingresso | 3 | CL-106…110 |
| `in-the-red` | Il saldo sotto zero, con una rata e le tasse che scadono | 4 | SO-49…62, SC-88 |
| `two-hundred` | Un negozio grande con 200 clienti insieme, le auto e la sera | 3 | I 60 fotogrammi, in Helium |

- **Le casse servite insieme** le mette una mossa di sviluppo, in `src/rules/commands/dev.ts`, come il resto che il giocatore non può fare. 💡
- **Prima di cambiare il formato** `npm run saves:freeze` le mette da parte tutte.

---

## 8. La sosta con Manuel

Una sola, all'inizio del giro 1 💡: guarda un esempio di ogni famiglia prima che se ne facciano tanti (decisione 33, AS-32).

- Otto clienti, uno per profilo, con un anziano e una famiglia con un bambino (AS-86). Al posto dell'appassionato di tecnologia, che arriva nella fase 4, una seconda famiglia o un abituale.
- Cestino e carrello vuoti, a metà e pieni, in mano a qualcuno.
- Quattordici confezioni, anche di bevande; i freschi sfusi; i banchi di frutta e verdura, del pesce e della carne.
- Un'automobile, in tre colori.

**Li ha approvati tutti** (decisioni 105 e 106 👤). Per i bambini ha scelto la testa a 1,2; le automobili hanno colori vivi. Gli altri si fanno nello stesso stile. Sera e notte le vede nel giro 3, quando ci sono davvero. 💡

---

## 9. Come si ricontrolla l'elenco

`npm run rules:missing -- --phase 2` si ferma da solo se il CSV e i capitoli non hanno le stesse regole.
