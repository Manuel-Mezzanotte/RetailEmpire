# Catalogo

Tutto ciò che si compra, si vende, si assume e si sblocca, voce per voce: 266 arredi, 244 prodotti e 45 varianti, un materiale, 11 ruoli, 152 nodi dell'albero. Le voci stanno in otto file, nella cartella `catalogo/`. Questa pagina spiega come si leggono, come sono stati risolti i buchi della guida e quanto c'è da costruire in ogni fase.

Un prezzo o una misura si cambia nel suo file, mai qui, e con un editor di testo: un foglio di calcolo, quando salva, lo riscrive a modo suo e il controllo si ferma. Le tabelle di questa pagina si ricavano dai file, e un controllo verifica che siano uguali.

---

## Gli otto file

| File | Righe | Che cosa contiene |
|---|---|---|
| `arredi.csv` | 266 | Arredi: misure, lati di accesso, ripiani, prezzo, montaggio, famiglia di modelli |
| `prodotti.csv` | 289 | I 244 prodotti e le 45 varianti: etichetta, forma, colore, ingombro, collo, costo e prezzo |
| `materiali.csv` | 1 | Ciò che il negozio usa e non vende: le buste di carta |
| `reparti.csv` | 24 | I gruppi di prodotti, con la tappa e gli arredi consigliati |
| `forme.csv` | 92 | Le forme 3D di prodotti e materiali, con le misure in centimetri e gli arredi adatti |
| `ruoli.csv` | 11 | I mestieri: postazione, mansioni, divisa di partenza |
| `nodi.csv` | 152 | L'albero di sviluppo: costi, requisiti e che cosa dà ogni anello |
| `struttura.csv` | 36 | Muri, finestre, porte, piani, scale, tetti, insegne e terreni: misura, prezzo e nodo |

**CA-01 · Una voce, una riga.** La prima riga ha i nomi delle colonne. Le colonne sono separate da un punto e virgola, i decimali hanno il punto. Un elenco usa la virgola, senza spazi; un intervallo di codici il trattino: `108-111,129`. Una cella è vuota solo se lì non c'è niente da dire: una pianta non ha ripiani. `fase 1 · piano`

**CA-02 · Un nome che non cambia mai.** Ogni voce ha un `id` in inglese: è quello che si scrive nelle partite salvate. Non si cambia e non si riusa, nemmeno se sullo schermo la voce cambia nome. Gli arredi hanno anche il codice della guida, da 001 a 284. Diciotto di quei numeri sono vuoti e restano vuoti: da 055 a 060, 073, 074, 083, 084, 087, 160, 161, 181 e da 183 a 186. `fase 1 · guida 22, 29-34, 101, 103 · dec. 35, 52, 55, 56, 59`

| Che cosa | L'`id` comincia con | Esempi |
|---|---|---|
| Arredi, prodotti e materiali | senza prefisso | `fridge-double-door`, `fresh-milk`, `paper-bags` |
| Reparti | `dept-` | `dept-chilled` |
| Forme dei prodotti | `shape-` | `shape-bottle` |
| Famiglie di modelli | `kit-` | `kit-shelf` |
| Ruoli | `role-` | `role-cashier` |
| Nodi | `node-` | `node-dairy` |
| Struttura e insegne | `structure-` | `structure-wall` |
| Terreni | `lot-` | `lot-small` |

**CA-03 · 💡 Due nomi.** `nome_it` è quello della guida, tranne nei pochi casi spiegati in «Dove la guida non basta». `nome_en` è in inglese americano. Dentro lo stesso file nessun nome si ripete. `fase 1 · guida 101`

**CA-04 · 💡 Da dove vengono i numeri.** La colonna `fonte` dice `guida`, `proposta` (scelti da noi), `misto` o `manuel` (chiesti da lui dopo la guida: la nota dice quando). Si correggono tutti provando il gioco, come dice la guida stessa. Quelli della guida per ultimi, perché ci si appoggiano i suoi esempi. `fase 1 · guida 59 · dec. 45`

**CA-05 · 💡 La fase di ogni voce.** La colonna `fase` dice in quale fase di lavoro la voce si costruisce. Prima di allora nel gioco non c'è. Ciò che sta già nel lotto di partenza (CO-08, CO-09) è della fase 1, anche quando si compra solo più avanti, come divisori, porte interne, posti auto e marciapiede. `fase 1 · piano`

Tutte le colonne. Dove c'è il codice di una regola, la spiegazione intera è lì.

| Colonna | Che cosa dice |
|---|---|
| **Tutti i file** |  |
| `id` | Il nome che non cambia mai (CA-02) |
| `nome_it`, `nome_en` | I due nomi (CA-03) |
| `fase`, `fonte` | Quando si costruisce (CA-05), da dove viene (CA-04) |
| `note` | Testo per chi costruisce, dove serve: nel gioco non si legge |
| **arredi.csv** |  |
| `codice` | Il numero della guida, con gli zeri davanti |
| `categoria` | Una delle 15 della guida |
| `largo`, `profondo`, `alto` | CA-07 |
| `posa` | CA-08 |
| `accesso_clienti`, `accesso_addetti` | `fronte`, `retro`, `due-lati`, `tutti` o `nessuno` (CA-10) |
| `ambiente` | La temperatura della merce: `normale`, `freddo` o `gelo`. Vuota se non ne tiene |
| `ripiani`, `spazio` | CA-11 |
| `attrattiva` | CA-18 |
| `prezzo`, `montaggio_minuti` | In euro interi (CA-16). In minuti di gioco (CA-14) |
| `nodo` | Il nodo che lo apre, oppure `partenza` (CA-33) |
| `postazione_di`, `serve_addetto` | CA-15 |
| `parti_colorabili`, `kit` | CA-20, CA-41 |
| `dati` | CA-06 |
| **prodotti.csv** |  |
| `reparto` | L'`id` del suo reparto |
| `etichetta_it`, `etichetta_en` | La scritta sulla confezione (CA-25) |
| `forma`, `colore` | CA-26 |
| `ambiente` | La temperatura che gli serve: `normale`, `freddo` o `gelo` |
| `ingombro` | Lo spazio che occupa un pezzo (ME-15) |
| `pezzi_collo` | Quanti pezzi arrivano in un collo (CA-22) |
| `costo`, `prezzo` | Di un pezzo, in euro: quanto si paga al fornitore, e il prezzo consigliato (CA-24) |
| `richiesta` | `alta`, `media` o `bassa` (CA-28) |
| `trasporto` | CA-23 |
| `nodo`, `anello` | Che cosa lo apre: il nodo, o `partenza`, e quale anello |
| `variante` | `sì` per i prodotti nuovi del secondo e del terzo anello (CA-30) |
| `tappa` | La tappa del suo reparto |
| `dati` | CA-06 |
| **materiali.csv** |  |
| `etichetta_it`, `etichetta_en`, `forma`, `colore`, `ambiente`, `ingombro`, `pezzi_collo`, `costo`, `nodo`, `anello` | Come in `prodotti.csv`. L'etichetta è quella del collo (CA-42) |
| **reparti.csv** |  |
| `tappa` | A che punto della crescita lo mette la guida, da 1 a 5 |
| `ambiente` | La temperatura dei suoi prodotti |
| `arredo_consigliato` | Gli arredi che propone la guida (CA-29) |
| `nodi` | I nodi che aprono i suoi prodotti |
| `prodotti`, `varianti` | Quanti ne ha in tutto, e quanti di questi sono varianti |
| **forme.csv** |  |
| `larga_cm`, `profonda_cm`, `alta_cm` | CA-27 |
| `gruppo` | `confezione`, `fresco` o `oggetto` |
| `prodotti`, `varianti` | Quanti prodotti la usano in tutto, e quanti di questi sono varianti. Un materiale non conta |
| `arredi_adatti` | Gli arredi di sala dove è ammessa (CA-12); per un materiale, le casse (CA-42) |
| **ruoli.csv** |  |
| `tipo` | `lavora` o `decide` |
| `postazione` | Gli arredi da cui lavora |
| `mansioni` | Che cosa fa, in breve |
| `nodo` | Il nodo che lo apre |
| `divisa` | Com'è vestito all'inizio (CA-40) |
| **nodi.csv** |  |
| `ramo`, `riga`, `posto`, `costi`, `richiede`, `apre_1`, `dati_1`, `testo_1` | CA-31 |
| **struttura.csv** |  |
| `misura`, `largo`, `profondo` | Come si paga e quanto è grande un pezzo (CA-39) |
| `prezzo` | In euro interi: di una casella, o di un pezzo intero |
| `nodo`, `anello` | Che cosa lo apre: il nodo, o `partenza`, e quale anello |
| `dati` | CA-06 |

**CA-06 · 💡 La colonna dei dati in più.** Ciò che riguarda solo qualche voce non ha una colonna sua: sta in `dati`, scritto `parola=valore`, con uno spazio fra una coppia e l'altra: il frigo per bevande (021) ha `anello=2 luce=30 ante-girevoli=1-5`. Elenchi e intervalli si scrivono come nelle altre colonne: `su=108-111,129`. Nei nodi ogni anello ha i suoi dati, da `dati_1` a `dati_5`. Il gioco legge tutto, tranne `note` e i testi degli anelli, da `testo_1` a `testo_5`: quelli sono per chi costruisce. `fase 1 · piano`

| Parola | Esempio | In quante voci | Che cosa vuol dire |
|---|---|---|---|
| **arredi.csv** |  |  |  |
| `anello` | `2` | 24 | Quale anello del nodo lo apre, se non è il primo |
| `su` | `108-111,129` | 11 | Gli arredi, o la struttura, che possono reggerlo (CA-09) |
| `tocca` | `108-111` | 1 | Funziona solo se tocca uno di questi (CA-17) |
| `luce` | `33` | 68 | I centimetri liberi in altezza per la merce. Dove manca, sopra non c'è niente e l'altezza non conta (ME-103) |
| `ante-girevoli` | `1-2,6-7` | 8 | I ripiani dietro un'anta che gira, con il loro numero (CA-11): lì chi rifornisce (ME-63) e chi compra (CL-61) impiegano di più |
| `posti` | `2` | 4 | Quante persone ci stanno insieme: sedute in pausa, o in bagno |
| `terminali` | `4` | 2 | Quante casse automatiche contiene |
| `colli` | `12` | 7 | 130, 131, 135: colli per viaggio. 132: ingombranti per viaggio. 134, 136, 137: posti in più per i colli in arrivo |
| `prezzo-piano` | `10000` | 1 | Euro per ogni piano oltre i primi due |
| `offre` | `cestino` | 5 | Che cosa dà a chiunque ne voglia uno: `cestino` o `carrello`. Non finiscono mai (CL-70) |
| `raggio` | `4` | 15 | A quante caselle arriva la luce di una lampada |
| `stagione` | `inverno` | 10 | Per quale stagione è pensato. `tutte` per feste e compleanni. Si può esporre tutto l'anno |
| `auto`, `moto`, `bici` | `6` | 3, 1, 1 | Quanti mezzi ci stanno |
| `scena` | `sì` | 14 | È un arredo di scena (CA-19) |
| **prodotti.csv** |  |  |  |
| `simili` | `spaghetti` | 179 | Il gruppo di prodotti che si possono sostituire a vicenda (CA-28) |
| `impulso` | `sì` | 26 | Si compra anche senza averlo in lista (CA-28) |
| `misure` | `36x36x6` | 126 | Larghezza, profondità e altezza vere, in centimetri (CA-27) |
| **nodi.csv**, per anello |  |  |  |
| `fase` | `5` | 14 | Solo se l'anello si può comprare in una fase successiva a quella del nodo (CA-34) |
| `serve` | `node-dairy/node-drinks` | 50 | I nodi che mancano ancora, oltre a quelli in `richiede`, per usare tutto ciò che l'anello apre (SV-15). Con la virgola servono tutti; con la barra ne basta uno, e il primo costa meno punti. `node-upper-floors:2` vuol dire fino al secondo anello |
| **struttura.csv** |  |  |  |
| `prezzo-piano` | `20000` | 1 | Come per il montacarichi (135): euro per ogni piano oltre i primi due |

`serve` conta anche le persone, ma solo se il lavoro è uno preciso: «Seconda cassa» vuole «Cassiere», «Proposta turni» non vuole nessuno in particolare. Non c'è ciò che può fare da solo il proprietario (SQ-05).

---

## Gli arredi

**CA-07 · Misure.** `largo` e `profondo` sono in caselle, guardando il fronte (CO-02). `alto` è in metri ed è l'altezza dell'oggetto, non la distanza da terra: per un cartello appeso dice quanto è alto il cartello. `fase 1 · guida 8, 23`

**CA-08 · 💡 Come sta.** La colonna `posa` dice se un arredo sta in piedi, appeso, appoggiato o piatto per terra. Che cosa comporta è in CO-44; in quale stanza può andare è in CO-45. `fase 1 · guida 9, 29-34`

| `posa` | Quanti | Esempi |
|---|---|---|
| pavimento | 176 | scaffale a parete piccolo (001), frigorifero a due porte (017), cassa compatta (108) |
| parete | 27 | specchio convesso (167), logo da parete (206), orologio da parete (218) |
| soffitto | 17 | telecamera fissa (165), cartello sospeso di reparto (207), plafoniera quadrata (245) |
| sopra | 7 | forno a microonde (145), pianta da banco (195), lampada da ufficio (257) |
| a-terra | 3 | freccia a pavimento (209), tappeto d'ingresso (230), tappeto da reparto (231) |
| passaggio | 5 | varco antitaccheggio singolo (168), varco antitaccheggio doppio (169), arco di benvenuto (228) |
| esterno | 18 | lampione da parcheggio (259), rastrelliera per carrelli (276), insegna stradale (282) |
| piazzale | 13 | posto auto standard (260), corsia a senso unico (266), marciapiede (272) |

**CA-09 · 💡 Sopra che cosa.** Gli arredi con la parola `su` vanno solo sopra una delle voci elencate: il forno a microonde su un tavolo, la striscia da vetrina su una vetrata. Altrove la sagoma è rossa (CO-54). `fase 2 · guida 29-34`

**CA-10 · Da che lato si usa.** `accesso_clienti` e `accesso_addetti` dicono da dove ci arrivano i clienti e la squadra (CO-46). Chi espone merce ha un lato per i clienti e uno per la squadra, che può essere lo stesso, e così ogni cassa. Chi sta in deposito ha solo quello per la squadra. `fase 1 · guida 20, 25, 102`

**CA-11 · Ripiani e spazio.** `ripiani` dice quanti prodotti diversi può tenere un arredo, `spazio` quanto è grande ognuno; quelli di una cassa sono delle sue buste (CA-42). I pezzi che ci stanno si calcolano con ME-15; in sala di un ingombrante ce ne sta al massimo uno (ME-88). I ripiani si contano dall'alto in basso, poi la colonna accanto verso destra, guardando il fronte ([tecnica/modelli.md](tecnica/modelli.md), 3.2). Se stanno su due lati la prima metà è sul fronte; l'altra è dietro, e si conta allo stesso modo guardando quel lato (PA-124). `fase 1 · guida 20, 23, 24`

**CA-12 · 💡 Dove si può esporre.** Un prodotto sta in un arredo di sala se valgono quattro cose: lì la sua forma è ammessa (`arredi_adatti` in `forme.csv`), la temperatura va bene (ME-17, ME-18), non è più alto della `luce` (ME-103) e su un ripiano ci sta almeno un pezzo. Dove `luce` non è scritta, l'altezza non conta. Gli arredi adatti a ogni prodotto quindi non sono scritti: si ricavano dai file. `fase 1 · guida 20, 35, 36, 101`

**CA-13 · 💡 Dove si può conservare.** In ogni arredo da deposito con la temperatura giusta e lo spazio per un pezzo, qualunque sia la sua forma (ME-19). `fase 1 · guida 54, 55`

Gli arredi da deposito, per temperatura. Normale: 118–123, 127, 128. Freddo: 124, 125. Gelo: 126.

**CA-14 · Montaggio.** `montaggio_minuti` sono minuti di gioco, cioè secondi veri, per chi lavora al ritmo del 100%. 79 arredi hanno 0 minuti: sono pronti appena pagati (CO-20). Gli altri ne chiedono da 5 a 240. `fase 1 · guida 18`

**CA-15 · Chi ci lavora.** `postazione_di` dice di quale ruolo è la postazione. Se `serve_addetto` è `sì`, i clienti hanno bisogno anche di una persona: succede solo alle casse. Può essere un dipendente o il proprietario (SQ-05). Ne hanno bisogno 108–111, 114. `fase 1 · guida 21, 74`

**CA-16 · I prezzi.** Quelli scritti nella guida valgono così come sono. Gli altri stanno nelle sue fasce (SO-64) e, nella stessa serie, crescono con la capienza. Portacestini e file di carrelli invece costano uguale, grandi e piccoli: 500 € e 2.000 € (decisione 101). *Perché: si paga il posto, non il numero, e chi ne sceglie uno più grande perché gli piace non deve pagarlo per niente.* Nessun arredo perde su tutto contro uno che si apre con lui o prima, nemmeno contro più pezzi di quello, affiancati. Vale fra chi espone o conserva merce, e fra gli altri nella stessa famiglia di modelli: una decorazione si sceglie anche perché piace, e così chi dà cestini o carrelli. La scaffalatura portapallet (122) conta fra le attrezzature industriali, le vetrine per salumi e formaggi (052–054) fra i frigoriferi. `fase 1 · guida 8, 23, 59, 60`

**CA-17 · 💡 Voci con una regola in più.** Sono tre. `fase 2 · guida 31, 34, 60`

| Arredo | La sua regola |
|---|---|
| Ripiano per imbustare (117) | Vale per la cassa con cassiere che tocca (108–111) |
| Montacarichi per merci (135) | Il prezzo comprende due piani. Ogni altro piano costa 10.000 € |
| Attraversamento pedonale (271) | Su una corsia a doppio senso si allunga da solo, allo stesso prezzo |

**CA-18 · 💡 Attrattiva.** La colonna `attrattiva` dice i punti che un arredo dà alla voce «Ambiente e servizi» (CL-34). Li ha ciò che il cliente vede e che gli piace o gli fa comodo; quello che sta dietro le quinte vale 0. Si va da 0 a 60: lo scaffale piccolo (001) vale 1, quello grande (002) 3, la fontana circolare (225) 60. `fase 2 · guida 23, 46`

**CA-19 · 💡 Arredi di scena.** Si comprano e si vedono, ma non cambiano i conti. La scheda lo dice al giocatore: «Di scena: rende vero il negozio, non cambia i conti». *Perché: dare un effetto a ogni arredo avrebbe riempito il gioco di regole inutili.* `fase 2 · guida 21, 22, 31-34 · dec. 37`

Sono quattordici: compattatore per imballaggi (133), timbratrice (148), secchio con mocio e scopa (151), tavolo per le riunioni (157), bacheca dei turni (158), archivio per documenti (159), cassaforte per incassi (172), armadio portachiavi (173), barriera di accesso al retro (174), freccia a pavimento (209), lampada da ufficio (257), rampa pedonale (273), dissuasore (275) e cestino da esterno (280). La decisione 37 ne nomina quattro come esempio (133, 148, 158, 172). Per gli altri vale lo stesso criterio: nessuna regola li usa.

**CA-20 · 💡 Le parti che si colorano.** `parti_colorabili` è uguale per tutti gli arredi della stessa famiglia di modelli. Ogni parte si dipinge da sola (CO-113). Di che colore arriva è in AS-18. Il resto del modello non cambia mai colore (CO-114). `fase 4 · guida 26, 102`

In tutto i nomi sono 41: ante, base, bordi, carta, cartello numerato, cassette, cestelli, colore, copertura, cornice, corpo, disegno, fasce, fascia, fondo, frontale, maniglie, nastro, palline, palo, pannelli, pannello, paralume, pareti, pedana, piano, porta, portone, ripiani, ripiano, rivestimento, scocca, scritta, secchio, seduta, struttura, tela, telaio, vasca, vaso, volumi.

**CA-21 · Le finiture non sono voci in più.** Legno chiaro, acciaio e blu, verde e crema cambiano solo l'aspetto (CO-110). `fase 4 · guida 22, 25`

---

## I prodotti

**CA-22 · 💡 Il pezzo e il collo.** Un pezzo è ciò che si compra tutto insieme: per frutta e verdura un sacchetto, un casco o un frutto grande intero; per salumi, formaggi, piatti e posate una confezione. Di un sacchetto sul ripiano si vede un frutto solo, ingrandito, e la scheda del prodotto dice «al sacchetto». Un collo occupa al massimo 30 di spazio, quanto il ripiano dello scaffale più piccolo (001); gli ingombranti viaggiano uno per collo. *Perché: così nessun collo è troppo grande per un negozietto.* `fase 1 · guida 10, 54`

**CA-23 · 💡 Quanto è grande un pezzo.** `trasporto` dice con che cosa se ne porta via uno solo, e dipende dal suo ingombro. **Il gioco ne usa una parola sola, `ingombrante`:** chi ne compra uno ha bisogno di un carrello, e ce lo mette sopra senza togliere posto al resto della spesa (CL-71). Le altre tre sono l'idea della guida e non cambiano niente: mani, cestini e carrelli si contano a pezzi (CL-65). `fase 2 · guida 40 · dec. 52, 101`

| `trasporto` | Ingombro di un pezzo | Prodotti | Esempi |
|---|---|---|---|
| mano | fino a 3,5 | 231 | latte fresco, telefoni |
| cestino | più di 3,5, fino a 8 | 27 | meloni, console, pentole |
| carrello | più di 8, meno di 20 | 13 | angurie, sgabelli, tiragraffi |
| ingombrante | da 20 in su | 18 | televisori, lavatrici |

**CA-24 · 💡 Prezzi e margini.** Del prezzo consigliato, pagata la merce, resta fra il 30% e il 60%: di più sulle cose piccole, di meno su quelle costose. Fanno eccezione, perché la guida scrive sia il costo sia il prezzo, spaghetti (28,6%), latte fresco (62,5%) e pomodori (78,3%). Quanto deve lasciare in media ogni reparto è in SO-12. `fase 1 · guida 10, 57 · dec. 38`

**CA-25 · Che cosa c'è scritto.** Sulla confezione ci sono una marca inventata da noi (AS-32) e il nome del prodotto, in maiuscolo, al massimo 14 caratteri, nella lingua del gioco. 178 voci su 289 hanno la scritta sulla confezione. Le altre 111, freschi e oggetti, non ne hanno: il nome si legge sul cartellino del ripiano. `fase 1 · guida 103 · dec. 63`

**CA-26 · Forma e colore.** 92 forme bastano per 290 voci: 40 confezioni, 16 freschi, 36 oggetti. Nello stesso reparto due prodotti non hanno mai la stessa forma e lo stesso colore. Lo stesso vale fra due reparti che si aprono con lo stesso nodo o che hanno un arredo consigliato in comune. `colore` è uno dei venti nomi di AS-24. *Perché: dalla corsia si riconosce la forma, da vicino il colore e il nome.* `fase 1 · guida 101, 103`

**CA-27 · 💡 Le misure vere.** `forme.csv` dà le misure di ogni forma. Un prodotto più grande o più piccolo ha le sue nella parola `misure`: il tablet è la lastra del telefono, più grande. Le hanno 126 prodotti su 289. In 38 di questi cambiano anche le proporzioni, non solo la grandezza: per esempio tablet, comodini, poltrone e tappeti. `fase 1 · guida 103`

**CA-28 · 💡 Richiesta, simili, impulso.** La colonna `richiesta` dice quanto spesso un prodotto finisce in lista (CL-45). Le parole `simili` e `impulso` dicono che cosa si prende al suo posto (CL-52) e che cosa si compra senza averci pensato (CL-56). Due prodotti con lo stesso valore di `simili` si sostituiscono a vicenda; il valore è l'`id` di uno di loro. `fase 1 · guida 37, 39, 51`

73 prodotti hanno richiesta alta, 121 media, 95 bassa. 179 hanno almeno un simile, in 62 gruppi. 26 si comprano d'impulso.

**CA-29 · I 24 reparti.** Dieci prodotti ciascuno, con i nomi e la tappa della guida. «Bevande» ne ha quattro in più: birra, vino rosso, vino bianco e spumante, chiesti da Manuel. Gli arredi consigliati vengono dalla guida; per la «Gastronomia» sono le vetrine per salumi e formaggi. Ogni prodotto può stare anche in altri (CA-12). `fase 1 · guida 20, 35, 36 · dec. 35, 45`

Prezzi e margine medio sono dei prodotti di base. Il margine è la media semplice; il controllo di SO-12 pesa con la richiesta.

| Reparto | Tappa | Fase | Lo apre | Arredi consigliati | Prezzi in euro | Margine medio |
|---|---|---|---|---|---|---|
| Dispensa | 1 | 1 | dalla partenza, «Colazione» | 001–003 | da 0,90 a 4,90 | 48% |
| Conserve e salse | 1 | 2 | «Colazione» | 005–007 | da 1,10 a 3,60 | 51% |
| Colazione | 1 | 2 | «Colazione» | 001–003 | da 2,30 a 6,90 | 49% |
| Snack e dolci | 1 | 2 | «Bevande» | 005–007, 010 | da 1,00 a 3,10 | 53% |
| Bevande | 1 | 2 | «Bevande» | 001–003, 021 | da 0,60 a 3,50 | 52% |
| Frutta | 2 | 2 | «Ortofrutta» | 034, 036–038 | da 1,10 a 5,90 | 50% |
| Verdura | 2 | 2 | «Ortofrutta» | 035, 041 | da 1,40 a 2,90 | 53% |
| Banco frigo | 2 | 1 | «Latticini» | 016–018 | da 1,10 a 3,90 | 49% |
| Surgelati | 2 | 2 | «Surgelati», «Gelati» | 027–031 | da 2,20 a 8,90 | 47% |
| Forno e dolci | 3 | 4 | «Panetteria», «Pasticceria» | 046–050 | da 0,60 a 7,90 | 58% |
| Gastronomia | 3 | 3 | «Salumeria», «Gastronomia» | 052–054 | da 3,20 a 7,50 | 41% |
| Carne e pesce | 3 | 2 | «Carne», «Pesce» | 023, 024 | da 4,70 a 12,90 | 42% |
| Pulizia della casa | 2 | 3 | «Pulizia casa» | 005–007, 011, 101 | da 1,90 a 9,90 | 53% |
| Cura personale | 2 | 3 | «Cura personale» | 001–003, 106 | da 1,50 a 5,50 | 52% |
| Animali | 2 | 3 | «Animali» | 005–007, 105 | da 1,10 a 16,90 | 48% |
| Cartoleria e libri | 3 | 4 | «Cartoleria», «Libri» | 011, 088–091 | da 1,00 a 34,00 | 57% |
| Giocattoli | 3 | 4 | «Giocattoli» | 001–003, 092–094 | da 5,90 a 55,00 | 50% |
| Moda | 3 | 4 | nove nodi di «Abbigliamento» | 011, 061–068 | da 5,50 a 56,00 | 58% |
| Cucina e tavola | 3 | 3 | «Cucina», «Pentole» | 005–007, 097, 098 | da 4,50 a 32,90 | 57% |
| Elettronica | 4 | 4 | dieci nodi di «Tecnologia» | 076–082, 085, 086 | da 16,90 a 749,00 | 42% |
| Elettrodomestici | 4 | 4 | «Piccoli apparecchi», «Grandi apparecchi» | 095, 096 | da 29,90 a 749,00 | 42% |
| Arredamento | 4 | 4 | «Arredamento» | 104 | da 19,90 a 629,00 | 48% |
| Sport e tempo libero | 4 | 4 | «Sport» | 099, 100 | da 16,90 a 319,00 | 48% |
| Bricolage e giardino | 4 | 4 | «Bricolage», «Giardino» | 014, 101–103 | da 3,20 a 75,00 | 53% |

**CA-30 · 💡 Le 45 varianti.** Sono prodotti in più, oltre a quelli di base. Usano tutte una forma già costruita: servono solo un'etichetta o un colore nuovi. `fase 5 · guida 83 · dec. 13`

| Nodo | Secondo anello | Terzo anello |
|---|---|---|
| Ortofrutta | pesche, ciliegie, basilico, funghi | mango, mirtilli, asparagi, avocado |
| Latticini | mascarpone, kefir, yogurt greco, formaggio spalmabile | burrata, formaggio stagionato, mozzarella di bufala |
| Cartoleria | evidenziatori, colla, astucci | penne stilografiche, album da disegno, calcolatrici |
| Giocattoli | carte da gioco, plastilina, modellini | case delle bambole, robot giocattolo, kit scientifici |
| Jeans | jeans neri, jeans stretti, pantaloncini di jeans | giubbotti di jeans, salopette di jeans, jeans d'autore |
| Telefoni | telefoni semplici, custodie per telefono, caricatori | telefoni pieghevoli, telefoni professionali, orologi smart |
| Arredamento | sgabelli, tavolini, librerie | divani letto, letti a castello, poltrone relax |

---

## L'albero

**CA-31 · Come si legge un nodo.** `ramo`, `riga` e `posto` dicono dove sta. `costi` sono i punti di ogni anello, separati da un più: `1+2+3` vuol dire 1 per il primo, 2 per il secondo, 3 per il terzo. `richiede` sono i nodi che servono prima: di quelli basta il primo anello (SV-17, SV-18). Per ogni anello `apre_1` elenca i codici e gli `id` di ciò che si apre (vuota, se porta solo una regola nuova), `dati_1` ha le parole di CA-06, `testo_1` racconta che cosa dà. I testi che legge il giocatore stanno con gli altri testi del gioco, in italiano e in inglese: quelli di `nodi.csv` sono la traccia da cui si scrivono. `fase 3 · guida 82, 83`

**CA-32 · Ogni cosa si apre una volta sola.** Ogni arredo, prodotto, ruolo, struttura e terreno ha un solo anello che lo apre, oppure c'è dalla partenza. `fase 3 · guida 84-88`

**CA-33 · 💡 Che cosa c'è dalla partenza.** Senza spendere punti si possono comprare gli arredi scaffale a parete piccolo (001), cassa compatta (108), armadietto personale (147), secchio con mocio e scopa (151), plafoniera quadrata (245), plafoniera rettangolare (246), barra luminosa corta (247) e barra luminosa lunga (248); i nove prodotti della Dispensa; dei materiali buste di carta; della struttura muro, muro con finestra, muro con finestra grande, vetrata nel muro esterno, ingresso o portone, pavimento, tetto piano, insegna, insegna media e insegna grande. *Perché: la guida nomina cassa compatta, scaffale piccolo, pareti e dispensa. Finestre e vetrate le vuole Manuel dalla prima ora; le insegne cambiano solo l'aspetto. Il resto sono cose di base che nessun nodo della guida nomina. Portacestini (175) e fila di carrelli (177), che servono a tutti, li aprono invece due nodi da un punto, «Cassa a nastro» e «Nastro lungo»: si devono prima sbloccare, come vuole Manuel, ma si possono sbloccare presto (decisione 101). L'olio d'oliva, che è della Dispensa, lo apre «Colazione»: dalla partenza rendeva troppo (decisione 83).* `fase 3 · guida 84, 89 · dec. 47, 66, 101`

**CA-34 · 💡 In quale fase si compra un nodo.** Dalla 3, quando arriva l'albero. Più tardi, se il primo anello apre qualcosa che non è ancora costruito o se manca un nodo che serve prima: fino ad allora si legge «In arrivo» (SV-23). Vale anche per ogni singolo anello, con la parola `fase`: quelli delle varianti aspettano la 5. `fase 3 · guida 82`

**CA-35 · 💡 Quattro aiuti già nella fase 3.** «Soglia di scorta», «Rifornimento», «Avvisi di coda» e «Seconda cassa» arrivano nella fase 3, insieme a «Casse automatiche». Gli altri sette nodi di «Automazione» aspettano la 5. *Perché: «Casse automatiche» ha il suo assistente nella fase 3, e chiede prima «Avvisi di coda» e «Seconda cassa». Gli altri due servono agli scaffalisti, che arrivano nella stessa fase.* `fase 3 · guida 88`

**CA-36 · 💡 La merce arriva con i suoi arredi.** Chi apre un prodotto ha già un arredo per esporlo: lo apre lo stesso nodo, uno di quelli che servono prima, o c'è dalla partenza. Fanno eccezione «Latticini» e «Surgelati»: il loro arredo si apre con un altro nodo da 1 punto, «Frigo singolo» o «Banco aperto» per i primi, «Freezer piccolo» per i secondi. L'albero non lo pretende, ma la parola `serve` lo dice e la scheda lo ricorda prima di spendere (SV-15). *Perché: un punto speso non deve portare merce che non si sa dove mettere.* `fase 3 · guida 83, 85, 89`

**CA-37 · 💡 Nessun anello vuoto.** Ognuno dà almeno un prodotto, un ruolo, una struttura, una regola nuova o un arredo che serve a qualcosa. Un arredo di scena non basta. `fase 3 · guida 82, 83`

**CA-38 · I tredici rami.** Dodici nodi ciascuno, in tre righe da quattro. «Abbigliamento», «Logistica», «Personale» e «Sicurezza» ne hanno undici: una delle loro righe ne ha tre. `fase 3 · guida 82, 84-88 · dec. 52, 55, 56`

| Ramo | In inglese | Punti | Nodi in fase 3 | In fase 4 | In fase 5 |
|---|---|---|---|---|---|
| Costruzione | Construction | 34 | 4 | 8 | – |
| Arredi commerciali | Store fixtures | 30 | 12 | – | – |
| Refrigerazione | Refrigeration | 25 | 12 | – | – |
| Alimentari | Groceries | 31 | 10 | 2 | – |
| Abbigliamento | Clothing | 25 | – | 11 | – |
| Tecnologia | Technology | 26 | – | 12 | – |
| Casa e tempo libero | Home and leisure | 33 | 5 | 7 | – |
| Logistica | Logistics | 26 | 7 | 4 | – |
| Personale | Staff | 40 | 7 | – | 4 |
| Infrastrutture | Infrastructure | 26 | 12 | – | – |
| Sicurezza | Security | 44 | 9 | 1 | 1 |
| Attrattiva | Appeal | 30 | 7 | 5 | – |
| Automazione | Automation | 49 | 5 | – | 7 |
| **Totale** |  | **419** | **90** | **50** | **12** |

---

## Struttura, terreni e ruoli

**CA-39 · La struttura ha un file suo.** Muri, porte, scale, tetti, insegne e terreni non sono arredi: stanno in `struttura.csv`. `misura` dice come si pagano: `casella`, una per una; `bordo`, un pezzo di muro lungo `largo` bordi; `pezzo`, tutto intero, grande `largo` × `profondo` caselle. Gli stessi prezzi si leggono in CO-38 e in CO-14: un controllo verifica che siano uguali. Le tre insegne cambiano solo l'aspetto, e quanto sono larghe dipende dal nome (AS-45). *Perché: sono una spesa piccola che si vede da lontano.* `fase 1 · guida 16, 17, 22, 59, 60 · dec. 40, 47, 79, 80`

| Id | Nome | In inglese | Misura | Prezzo | Lo apre | Fase |
|---|---|---|---|---|---|---|
| `structure-wall` | Muro | Wall | 1 bordo | 0 € | dalla partenza | 1 |
| `structure-wall-with-window` | Muro con finestra | Wall with window | 1 bordo | 80 € | dalla partenza | 1 |
| `structure-wall-with-large-window` | Muro con finestra grande | Wall with large window | 2 bordi | 200 € | dalla partenza | 1 |
| `structure-window` | Vetrata nel muro esterno | Storefront window | 1 bordo | 150 € | dalla partenza | 1 |
| `structure-door` | Ingresso o portone | Entrance or loading door | 2 bordi | 400 € | dalla partenza | 1 |
| `structure-automatic-door` | Porta automatica | Automatic door | 3 bordi | 1.200 € | «Porte automatiche» | 2 |
| `structure-partition` | Divisorio a tutta altezza | Full-height partition | 1 bordo | 60 € | «Divisori», anello 1 | 1 |
| `structure-low-wall` | Muretto | Low wall | 1 bordo | 40 € | «Divisori», anello 2 | 2 |
| `structure-glass-partition` | Parete di vetro interna | Interior glass wall | 1 bordo | 120 € | «Divisori», anello 3 | 2 |
| `structure-partition-with-window` | Divisorio con finestra | Partition with window | 1 bordo | 80 € | «Divisori», anello 3 | 2 |
| `structure-interior-door` | Porta interna | Interior door | 1 bordo | 140 € | «Porte interne» | 1 |
| `structure-interior-double-door` | Ingresso interno a due ante | Interior double door | 2 bordi | 300 € | «Porte interne» | 2 |
| `structure-floor` | Pavimento | Floor | 1 casella | 25 € | dalla partenza | 1 |
| `structure-second-floor` | Secondo livello | Second level | 1 casella | 40 € | «Secondo piano» | 4 |
| `structure-third-floor` | Terzo livello | Third level | 1 casella | 40 € | «Piani superiori», anello 1 | 4 |
| `structure-fourth-floor` | Quarto livello | Fourth level | 1 casella | 40 € | «Piani superiori», anello 2 | 4 |
| `structure-fifth-floor` | Quinto livello | Fifth level | 1 casella | 40 € | «Piani superiori», anello 3 | 4 |
| `structure-atrium` | Atrio centrale | Central atrium | 1 casella | 100 € | «Atrio centrale» | 4 |
| `structure-column` | Colonna | Column | 1 × 1 | 100 € | «Colonne» | 4 |
| `structure-stairs` | Scala fissa | Fixed stairs | 2 × 6 | 3.000 € | «Scale» | 4 |
| `structure-escalator` | Scala mobile semplice | Escalator | 2 × 8 | 25.000 € | «Secondo piano» | 4 |
| `structure-double-escalator` | Scala mobile doppia | Double escalator | 4 × 8 | 45.000 € | «Secondo piano» | 4 |
| `structure-elevator` | Ascensore | Elevator | 2 × 2 | 40.000 €, più 20.000 € per ogni piano oltre i primi due | «Secondo piano» | 4 |
| `structure-flat-roof` | Tetto piano | Flat roof | 1 casella | 0 € | dalla partenza | 1 |
| `structure-pitched-roof` | Tetto a falde | Pitched roof | 1 casella | 10 € | «Tetti», anello 1 | 4 |
| `structure-skylight-roof` | Tetto con lucernari | Skylight roof | 1 casella | 20 € | «Tetti», anello 2 | 4 |
| `structure-glass-roof` | Tetto di vetro | Glass roof | 1 casella | 40 € | «Tetti», anello 3 | 4 |
| `structure-finishes` | Rivestimenti | Wall and floor finishes | 1 casella o 1 bordo | 5 € | «Rivestimenti» | 4 |
| `structure-facade` | Pannelli di facciata | Facade panels | 1 bordo | 30 € | «Facciate» | 4 |
| `structure-store-sign` | Insegna | Store sign | – | 0 € | dalla partenza | 1 |
| `structure-store-sign-medium` | Insegna media | Medium store sign | – | 250 € | dalla partenza | 2 |
| `structure-store-sign-large` | Insegna grande | Large store sign | – | 900 € | dalla partenza | 2 |
| `lot-small` | Terreno piccolo | Small lot | 12 × 18 | 3.000 € | «Lotto piccolo» | 2 |
| `lot-medium` | Terreno medio | Medium lot | 24 × 30 | 10.000 € | «Lotto medio» | 2 |
| `lot-large` | Terreno grande | Large lot | 36 × 48 | 30.000 € | «Lotto grande» | 2 |
| `lot-extra-large` | Terreno extra grande | Extra-large lot | 120 × 36 | 80.000 € | «Lotto extra grande» | 2 |

**CA-40 · 💡 Gli undici ruoli.** Sei lavorano e arrivano nella fase 3, cinque decidono e arrivano nella 5. Quattro divise sono quelle della guida (SQ-119). Le altre le abbiamo scelte noi, ognuna con almeno un capo diverso e non solo un altro colore. Verde petrolio e arancio stanno per i due colori del negozio (AS-91). *Perché: dall'alto due polo dello stesso taglio si confondono.* `fase 3 · guida 27, 74 · dec. 52`

| Ruolo | Tipo | Postazione | Lo apre | Fase | Divisa di partenza |
|---|---|---|---|---|---|
| Cassiere | Lavora | 108–111 | «Cassiere» | 3 | polo verde petrolio, colletto arancio, targhetta |
| Scaffalista | Lavora | 130 | «Scaffalista» | 3 | polo arancio, grembiule |
| Magazziniere | Lavora | 129 | «Magazziniere» | 3 | gilet ad alta visibilità, cappellino coordinato |
| Addetto alle pulizie | Lavora | 149 | «Pulizie» | 3 | polo azzurra sotto una salopette, tasca a contrasto |
| Guardia | Lavora | 163 | «Guardia» | 3 | giacca blu, distintivo dorato, berretto con visiera |
| Assistente alle casse automatiche | Lavora | 114 | «Casse automatiche» | 3 | gilet verde chiaro, targhetta blu |
| Caporeparto | Decide | 154 | «Caporeparto» | 5 | camicia verde scuro, cravatta |
| Addetto acquisti | Decide | 153 | «Addetto acquisti» | 5 | gilet beige, camicia bianca |
| Responsabile del personale | Decide | 155 | «Responsabile turni» | 5 | cardigan bordeaux, camicia bianca |
| Responsabile della sicurezza | Decide | 164 | «Capo sicurezza» | 5 | giacca nera, fascia chiara al braccio |
| Direttore | Decide | 156 | «Direttore» | 5 | completo scuro, cravatta rossa |

---

## Dove la guida non basta

Che cosa nella guida manca, non torna o è diverso da una decisione, e come è risolto. Nei file è già tutto così.

**Cose che nessun nodo apriva**

| Pagine | Che cosa | Si apre con | Perché lì |
|---|---|---|---|
| 74, 88 | Assistente alle casse automatiche | «Casse automatiche» | Arriva con la sua postazione |
| 17, 84 | Scale mobili e ascensori | «Secondo piano» | Servono da quando c'è un piano da raggiungere |
| 35, 85 | «Conserve e salse» | «Colazione» | La guida ha due nodi per quattro reparti della tappa 1: due per nodo. Qui la dispensa secca |
| 35, 85 | «Snack e dolci» | «Bevande» | Come sopra. Qui ciò che si compra d'impulso |
| 22, 29-34 | Quasi tutti gli arredi | Il nodo della merce o del lavoro a cui servono | La guida ne nomina solo una parte |

**Nomi doppi, o che non tornano**

| Pagine | Il problema | Come è risolto |
|---|---|---|
| 29, 84 | «Scaffale medio» e «Gondola media» non esistono nel catalogo | «Scaffale medio» apre lo scaffale basso a vista (004), «Gondola media» la gondola doppia bassa (007) e il pannello a ganci (011) |
| 21, 29, 84 | «Testata di corsia», «Parete frigo», «Isola multipla», «Banco aperto», «Vetrina fredda» e «Vetrina doppia» sono nodi, ma non nomi del catalogo | Ognuno apre l'arredo che gli somiglia di più: testata di gondola (010), frigo aperto grande (020), freezer combinato (033), frigo aperto piccolo (019), banco frigo ad angolo (026), isola refrigerata (025) |
| 84, 86 | «Scaffale medio» e «Scaffale alto» compaiono due volte nell'albero | In «Logistica» si chiamano «Scaffale medio da deposito» e «Scaffale alto da deposito» |
| 84 | «Vetrate» è un nodo, ma finestre e vetrate si comprano dalla partenza (decisione 47) | Il nodo si chiama «Vetrine» e abbellisce le vetrate: apre la cornice per vetrina (223) e la striscia luminosa da vetrina (254) |
| 31 | La 124 è una «Scaffalatura refrigerata», ma si legge «serve uno scaffale refrigerato» (ME-102), e chi la cerca nel tablet scrive quello | Si chiama «Scaffale refrigerato» |
| 4, 88 | «Insegne» è un nodo, ma l'insegna sulla facciata c'è dal primo minuto | Quella della facciata è struttura e non chiede nodi, in nessuna delle tre grandezze (CA-39). Il nodo apre le lettere per dentro (205), il logo da parete (206), la targa (221) e l'insegna stradale (282) |
| 85, 86 | «Camerino» e «Ritiro ingombranti» sono nodi, ma nel gioco non ci sono né camerini né ritiri | Il primo si chiama «Manichini»: apre i manichini (070, 071) e lo specchio a figura intera (191). Il secondo si chiama «Carrello per ingombranti» (132) |
| 88 | «Area di attesa» è un nodo, ma nel gioco nessun cliente si siede ad aspettare | Si chiama «Angolo clienti»: apre il deposito borse (190) e la stazione di imballaggio regali (194), che rendono il negozio più accogliente. Per lo stesso motivo la 187, «Panca per l'area di attesa», si chiama «Panca da interno» |
| 74, 86, 87 | «Responsabile turni» e «Capo sicurezza» non sono fra i ruoli di pag. 74 | I nodi tengono il loro nome. Aprono il responsabile del personale e il responsabile della sicurezza |
| 35, 83 | La ricotta è sia un prodotto di base sia una variante | Resta di base. Fra le varianti entra il formaggio spalmabile |
| 8, 19 | Un frigo costa 1.250 € in una pagina e 1.000 € in un'altra | Sono due: a due porte (017) e a una porta (016) |
| 8, 29, 33 | «Freezer a isola» a 1.000 € e «Pianta in vaso» non sono nomi del catalogo | Sono il freezer a pozzetto piccolo (027) e il ficus in vaso (196) |
| 10, 35 | «Latte intero» e «Mele rosse» non sono fra i prodotti | Sono il latte fresco e le mele |
| 10, 23, 39 | La «pasta» degli esempi non è fra i prodotti, e le penne costano la metà | La pasta sono gli spaghetti, in confezione da un chilo. Le penne sono da mezzo chilo |
| 32, 40 | La voce 177 è «piccola o media»: due misure con un codice solo | I carrelli non finiscono mai (decisione 101), quindi due misure non servono: si chiama «Fila di carrelli» |
| 35, 36 | «Crudo» e «sacchi» da soli non si capiscono | «Prosciutto crudo» e «Sacchi per rifiuti» |
| 74 | Tre ruoli hanno nomi abbreviati | «Assistente alle casse automatiche» (senza, sembra un aiuto del cassiere), «Responsabile della sicurezza», «Addetto acquisti» come il suo nodo di pag. 86 |
| 35, 85 | «Colazione» è della tappa 1, ma nell'albero viene dopo «Ortofrutta», della tappa 2 | Vale l'albero: prima si apre l'ortofrutta |
| 86 | «Scaffalista» dà la persona, ma la sua postazione, il carrello di rifornimento (130), è di «Carrello merci» | La scheda del nodo dice sempre che cosa serve ancora (SV-15). Con il carrello può lavorare anche il proprietario |

**Cose nominate che non ci sono, o che sembrano altro**

| Pagine | Che cosa | Che cosa si fa |
|---|---|---|
| 8, 20, 21, 30, 35, 59, 90 | Banchi serviti: salumi e formaggi al taglio, con un addetto dietro | Tutto arriva già pronto e il cliente si serve da solo (decisione 35). 052, 053 e 054 sono vetrine per salumi e formaggi confezionati, con un nome nostro. Ci stanno anche le vaschette di «Latticini» |
| 21, 30, 35, 53 | Laboratorio: forno, impastatrice, tavolo di preparazione, affettatrice, bilancia da banco e carrello portateglie (055–060) | Pane e dolci si comprano già pronti (decisione 35). I sei codici sono vuoti |
| 32 | Eliminacode e schermo dei numeri (185, 186) | Nessuno aspetta il suo turno a un banco (decisione 35). I due codici sono vuoti |
| 21, 30, 32 | Punto assistenza elettronica (087) e banco informazioni (181) | Nessuno sta fermo in un punto ad aiutare i clienti (decisione 52). I due codici sono vuoti |
| 17, 21, 31, 32, 36, 40 | Gli ingombranti: il cliente sceglie un campione e ritira il collo a un punto apposta (183, 184) | L'espositore tiene il pezzo che si vende: il cliente lo mette sul carrello e lo paga alla cassa (decisione 52). 183 e 184 sono vuoti; 132 si chiama «Carrello per ingombranti» e serve a chi rifornisce |
| 17, 21, 30 | Camerini (073, 074) | Vestiti e scarpe si comprano come il resto (decisione 55). I due codici sono vuoti |
| 21, 25, 30, 79 | Vetrina blindata e vetrina illuminata (083, 084), che un addetto apre al cliente | Nessuno deve aprire qualcosa a un cliente (decisione 56). I due codici sono vuoti: telefoni e tablet stanno sui loro espositori |
| 21, 32, 79, 93 | Inventario, con il terminale (160) e la base dei palmari (161) | Se manca della merce, il riepilogo della sera dice perché (decisione 59). I due codici sono vuoti |
| 67, 74 | Panettiere, addetto al banco, consulente di elettronica, addetto alle informazioni, addetto al ritiro ingombranti | Non ci sono (decisioni 35 e 52): i ruoli sono undici (CA-40) |
| 85-87 | I nodi «Camerini multipli», «Area ritiri», «Addetto ingombranti» e «Vetrina protetta» | Non ci sono (decisioni 52, 55 e 56): chi veniva dopo prende il loro posto. I loro 11 punti vanno uno a testa a undici nodi dello stesso ramo: «Giacche», «Borse», «Manichini», «Deposito avanzato», «Addetto acquisti», «Sorveglianza», «Capo sicurezza», «Telecamera fissa», «Etichette», «Varco semplice» e «Varco doppio». Così ogni ramo costa quanto nella guida, e i punti restano 419 |
| 21, 93 | Etichette elettroniche dei prezzi | Non hanno un arredo nella guida: fuori dalla prima versione. Un prezzo cambia già subito in tutto il negozio (SO-05) |
| 21 | Punto di raccolta degli imballaggi | Nell'elenco della guida non c'è. C'è il compattatore (133), di scena |
| 35 | Alcolici: nella guida non ci sono | Manuel li ha chiesti il 23 dicembre 2026 (decisione 45): birra, vino rosso, vino bianco e spumante, in «Bevande» |
| 39 | Pile vicino alla cassa | Non sono fra i prodotti delle pag. 35 e 36: al loro posto ci sono gli altri prodotti d'impulso |
| 29 | Vassoio per erbe aromatiche (045), ma nessuna erba in vendita | Entra il basilico, fra le varianti di «Ortofrutta». Fino ad allora il vassoio tiene lattuga, spinaci, broccoli e fragole |
| 29 | Banco per prodotti biologici (043), ma nessun prodotto biologico | È un espositore come gli altri, più bello da vedere |
| 33 | Teca dei trofei (233) e vetrina per il rientro a scuola (243) | Sono decorazioni: non tengono merce, e non ci sono traguardi da vincere |
| 31 | Armadio per prodotti di valore (128) | Sta nel retro, dove nessuno ruba: serve a tenere otto prodotti piccoli e cari in una casella sola |
| 103 | Marchi originali sulle confezioni | Superati dalla decisione 18: c'è solo il nome del prodotto |

---

## Quanto c'è da costruire

Le quantità esatte per fase. Forme e famiglie di modelli sono quelle nuove: le altre si riprendono dalle fasi prima.

| Fase | Arredi | Prodotti | Varianti | Materiali | Ruoli | Nodi | Struttura, insegne e terreni | Forme nuove | Famiglie di modelli nuove (`kit`) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 10 | 20 | – | 1 | – | – | 10 | 19 | 5 |
| 2 | 89 | 84 | – | – | – | – | 11 | 22 | 24 |
| 3 | 75 | 50 | – | – | 6 | 90 | – | 13 | 26 |
| 4 | 84 | 90 | – | – | – | 50 | 15 | 38 | 23 |
| 5 | 8 | – | 45 | – | 5 | 12 | – | – | – |
| **Totale** | **266** | **244** | **45** | **1** | **11** | **152** | **36** | **92** | **78** |

Gli ultimi 8 arredi sono gli uffici di chi decide: arrivano nella fase 5 con i loro ruoli, perché prima non servirebbero a nessuno. Alla fine della fase 4 nel gioco ci sono quindi 258 arredi su 266.

| Categoria | In inglese | Fase 1 | Fase 2 | Fase 3 | Fase 4 | Fase 5 | Totale |
|---|---|---|---|---|---|---|---|
| Scaffalature | Shelving | 3 | 12 | – | – | – | 15 |
| Refrigerazione e congelamento | Refrigeration and freezing | 2 | 16 | – | – | – | 18 |
| Ortofrutta | Produce displays | – | 12 | – | – | – | 12 |
| Panetteria e gastronomia | Bakery and deli | – | – | 3 | 6 | – | 9 |
| Abbigliamento | Clothing displays | – | – | – | 13 | – | 13 |
| Elettronica | Electronics displays | – | – | – | 9 | – | 9 |
| Espositori specializzati | Specialty displays | – | – | 6 | 14 | – | 20 |
| Casse e pagamenti | Checkouts and payments | 1 | 6 | 3 | – | – | 10 |
| Magazzino e logistica | Storage and logistics | 2 | 2 | 9 | 7 | – | 20 |
| Arredi e attrezzature del personale | Staff furniture and equipment | – | – | 17 | – | 6 | 23 |
| Sicurezza | Security equipment | – | – | 11 | – | 1 | 12 |
| Servizi per i clienti | Customer services | – | 9 | – | 6 | – | 15 |
| Decorazioni | Decorations | – | 9 | 14 | 27 | – | 50 |
| Illuminazione | Lighting | – | 2 | 10 | 2 | 1 | 15 |
| Esterni e parcheggi | Outdoor and parking | 2 | 21 | 2 | – | – | 25 |
| **Totale** |  | **10** | **89** | **75** | **84** | **8** | **266** |

| Fase | Arredi |
|---|---|
| 1 | 001, 002, 005, 016, 017, 108, 118, 124, 260, 272 |
| 2 | 003, 004, 006–015, 018–045, 109–111, 115–117, 125, 126, 175–180, 182, 187, 189, 195–202, 204, 245, 259, 261–271, 273–281, 283 |
| 3 | 052–054, 097, 098, 101, 105–107, 112–114, 119–122, 127, 129–131, 134, 138–152, 158, 162, 163, 165–174, 205–212, 214, 218, 221, 223, 230, 232, 246–251, 253–256, 282, 284 |
| 4 | 046–051, 061–072, 075–082, 085, 086, 088–096, 099, 100, 102–104, 123, 128, 132, 133, 135–137, 188, 190–194, 203, 213, 215–217, 219, 220, 222, 224–229, 231, 233–244, 252, 258 |
| 5 | 153–157, 159, 164, 257 |

---

## Famiglie di modelli e forme

**CA-41 · Una famiglia, un lavoro solo.** La colonna `kit` mette insieme gli arredi che si costruiscono con gli stessi pezzi: fatto lo scaffale piccolo, gli altri si ottengono cambiando misure e ripiani. La colonna `forma` fa lo stesso per prodotti e materiali. *Perché: il lavoro vero non sono 266 arredi e 290 fra prodotti e materiali, ma 78 famiglie e 92 forme.* `fase 1 · guida 101, 103`

| Fase | Confezioni nuove | Freschi nuovi | Oggetti nuovi | Famiglie di modelli già fatte che si riprendono |
|---|---|---|---|---|
| 1 | 18 | – | 1 | – |
| 2 | 13 | 9 | – | 4 |
| 3 | 7 | – | 6 | 14 |
| 4 | 2 | 7 | 29 | 16 |
| 5 | – | – | – | 4 |
| **Totale** | **40** | **16** | **36** |  |

78 famiglie per 266 arredi: 45 ne contengono più di uno, 33 sono pezzi unici.

| Famiglia di modelli | `kit` | Arredi | Quanti | Dalla fase | Parti che si colorano |
|---|---|---|---|---|---|
| Scaffale | `kit-shelf` | 001–010, 013–015, 105 | 14 | 1 | struttura, ripiani, bordi |
| Pannello con ganci | `kit-hook-panel` | 011, 075, 081, 085, 091, 097, 100, 102 | 8 | 2 | struttura, pannello, bordi |
| Cesto | `kit-basket` | 012, 042, 046, 092, 107 | 5 | 2 | struttura, cestelli |
| Frigo con le porte | `kit-door-cooler` | 016–018, 021, 022, 030, 031, 144 | 8 | 1 | telaio, maniglie, pannelli, fasce |
| Frigo aperto | `kit-open-cooler` | 019, 020, 041 | 3 | 2 | telaio, ripiani, pannelli, fasce |
| Vasca fredda | `kit-chest-freezer` | 025, 027–029, 032, 033 | 6 | 2 | telaio, maniglie, pannelli, fasce |
| Banco con il vetro | `kit-glass-counter` | 023, 024, 026, 050–054 | 8 | 2 | struttura, frontale, ripiani, bordi, base |
| Cassette | `kit-produce-crate` | 034–040, 043, 045 | 9 | 2 | struttura, cassette, bordi |
| Teca | `kit-glass-case` | 048, 049, 072, 093, 098, 233 | 6 | 3 | struttura, ripiani, bordi |
| Stender | `kit-clothes-rail` | 061–066 | 6 | 4 | struttura |
| Tavolo | `kit-table` | 067, 076–079, 082, 086, 094, 103, 117, 136–138, 157 | 14 | 2 | struttura, piano |
| Mobile a ripiani fitti | `kit-bookcase` | 047, 068, 088, 089 | 4 | 4 | struttura, ripiani, bordi |
| Espositore a colonna | `kit-spinner` | 044, 069, 080, 090, 106 | 5 | 2 | struttura, ripiani |
| Pedana | `kit-platform` | 095, 096, 104 | 3 | 4 | pedana, bordi |
| Manichino | `kit-mannequin` | 070, 071 | 2 | 4 | base |
| Rastrelliera | `kit-rack` | 099, 264, 276 | 3 | 2 | struttura |
| Cassa | `kit-checkout` | 108–111 | 4 | 1 | frontale, cartello numerato |
| Cassa automatica | `kit-self-checkout` | 112, 113 | 2 | 3 | frontale, cartello numerato |
| Transenna | `kit-gate` | 115, 174 | 2 | 2 | struttura, fascia |
| Varco | `kit-antitheft-gate` | 168, 169 | 2 | 3 | pannelli |
| Scaffale da deposito | `kit-warehouse-rack` | 118–124 | 7 | 1 | struttura, ripiani |
| Cella | `kit-cold-room` | 125, 126 | 2 | 2 | pareti, porta |
| Carrello di servizio | `kit-trolley` | 130, 132, 150 | 3 | 3 | telaio, maniglie |
| Postazione | `kit-desk` | 114, 129, 153–156, 164, 194 | 8 | 3 | frontale, piano |
| Armadio | `kit-locker` | 128, 147, 149, 152, 159, 163, 172, 173, 190 | 9 | 3 | corpo, ante |
| Seduta | `kit-seat` | 139–141, 187, 279 | 5 | 2 | struttura, seduta |
| Attrezzo per etichette | `kit-tag-tool` | 170, 171 | 2 | 3 | scocca |
| Telecamera | `kit-camera` | 165, 166 | 2 | 3 | scocca |
| Specchio | `kit-mirror` | 167, 191 | 2 | 3 | cornice |
| Schermo | `kit-screen` | 146, 283 | 2 | 2 | cornice |
| Cartello | `kit-sign` | 116, 158, 207, 208, 210–212, 214, 221 | 9 | 2 | fondo, scritta, cornice |
| Cestini e carrelli | `kit-basket-cart` | 175–179, 182 | 6 | 2 | struttura, maniglie |
| Pianta | `kit-plant` | 195–204, 281 | 11 | 2 | vaso |
| Superficie decorata | `kit-flat-panel` | 209, 215–217, 219, 222, 224, 230, 231 | 9 | 3 | disegno |
| Insegna | `kit-letters` | 205, 206, 282 | 3 | 3 | scritta, fondo |
| Fontana | `kit-fountain` | 225, 226 | 2 | 4 | vasca |
| Luce a soffitto | `kit-ceiling-light` | 245–248 | 4 | 2 | scocca |
| Faretto | `kit-spotlight` | 249, 250, 258 | 3 | 3 | scocca |
| Lampada | `kit-lamp` | 251, 252, 256, 257 | 4 | 3 | paralume, struttura |
| Striscia luminosa | `kit-light-strip` | 253–255 | 3 | 3 | scocca |
| Piazzale | `kit-road` | 260–263, 266–274, 284 | 14 | 1 | – |
| Pensilina | `kit-canopy` | 277, 278 | 2 | 2 | struttura, copertura |
| Distributore | `kit-vending` | 142, 143 | 2 | 3 | frontale |
| Festone | `kit-garland` | 236, 237, 240 | 3 | 4 | colore |
| Arco | `kit-arch` | 228, 241 | 2 | 4 | struttura |

Altri 33 arredi sono pezzi unici, uno per famiglia: rastrelliera per attrezzi (101), piazzola per bancali (127), transpallet (131), compattatore per imballaggi (133), baia di scarico (134), montacarichi per merci (135), forno a microonde (145), timbratrice (148), secchio con mocio e scopa (151), lavello per la sala pausa (162), bilancia per prodotti sfusi (180), fontanella per bere (188), distributore di sacchetti (189), modulo bagno clienti (192), fasciatoio (193), diffusore musicale a parete (213), orologio da parete (218), mensola per oggetti decorativi (220), cornice per vetrina (223), scultura geometrica (227), colonna decorativa (229), separatore traforato (232), acquario ornamentale (234), albero di Natale (235), uovo pasquale gigante (238), zucche decorative (239), vela estiva (242), vetrina per il rientro a scuola (243), pacchi regalo decorativi (244), lampione da parcheggio (259), colonnina di ricarica (265), dissuasore (275), cestino da esterno (280).

Le forme di prodotti e materiali, nella fase in cui servono per la prima volta.

| Fase | Forme nuove |
|---|---|
| 1 | scatolina, cartone per bevande, bottiglia di vetro, vasetto di plastica, portauova, pacco di carta, sacchetto con soffietto, mattoncino sottovuoto, sacchetto con cartoncino, pacco lungo di pellicola, busta che sta in piedi, bottiglia quadrata, bottiglia del latte, panetto incartato, coppetta trasparente, busta di pellicola, vaschetta tonda, vaschetta in piedi, mazzetto di buste |
| 2 | scatola, scatola piatta, scatola lunga, pacco, busta gonfia, bottiglia di plastica, flacone, barattolo di latta, scatoletta, lattina alta, vasetto di vetro, vaschetta con coperchio, vassoio con pellicola, frutto tondo, frutto grande, ortaggio lungo, cespo, casco di banane, grappolo, cestino di frutta, pesce intero, mucchio sul ghiaccio |
| 3 | flacone spray, tanica con manico, cartoncino appeso, sacco, confezione di rotoli, vaschetta sigillata, spicchio confezionato, scopa, piatto o ciotola, cuccia, tiragraffi, tazza o bicchiere, pentola o padella |
| 4 | scatola grande, libro, pagnotta, filone, trancio, cornetto, ciambella, dolcetto nel pirottino, torta, zaino, peluche, capo piegato, capo appeso, cappello, paio di scarpe, borsa, lastra con schermo, portatile aperto, schermo, cuffie, elettrodomestico a cubo, frigorifero di casa, sedia, tavolo, poltrona o divano, letto, mobile con ante, lampada, rotolo, palla, racchetta, manubrio, bicicletta, monopattino, casco, latta con manico, vaso da fiori, annaffiatoio |

---

## I materiali del negozio

**CA-42 · 💡 I materiali hanno un file loro.** In `materiali.csv` sta ciò che il negozio compra per usarlo e non per venderlo: le buste di carta (ME-111). Le colonne sono quelle dei prodotti, meno ciò che serve a vendere: reparto, prezzo, richiesta, trasporto, variante, tappa e `dati`. In sala un materiale sta solo nelle casse, sui ripiani che hanno per lui (ME-112); nel retro come ogni altra merce (CA-13). *Perché un file a parte: chi scorre i prodotti, per una lista della spesa o per i prezzi, non deve ricordarsi di saltarlo.* `fase 1 · dec. 66`

---

## Che cosa si modella oltre agli arredi

Struttura, persone, automobili e oggetti in mano non sono nel conteggio (guida 22, 101, 104), ma vanno fatti lo stesso. Che aspetto hanno è nel cap. 9.

| Fase | Edificio e dintorni | Persone e ciò che portano | Segni nel negozio |
|---|---|---|---|
| 1 | Muri e angoli, muri con finestra piccola e grande, vetrate, ingressi e portoni, divisori, porte interne, pavimento, tetto piano; terreno, prato, alberi, qualche casa, strada, cielo; camion delle consegne; insegna della facciata con i dodici simboli, targhetta «Aperto» | I due avatar, cinque clienti riconoscibili; il collo in tre misure, la busta della spesa, la chiave per montare | La scatola del pacco da montare. Sagoma verde e rossa, segnali di errore, avanzamento del montaggio e cartellini dei prezzi li disegna il gioco, senza un modello |
| 2 | Muretti, pareti di vetro, divisori con finestra, ingressi interni a due ante, porte automatiche; insegna media e grande; automobili in quattro forme, moto, biciclette | Il guardaroba dei clienti, bambini compresi; zaini, borse e gli altri oggetti che distinguono i profili; cestino e carrello con dentro la spesa | Busta, cestino e carrello abbandonati |
| 3 | – | Le divise dei primi sei ruoli; scopa, secchio con mocio. I ladri sembrano clienti: niente modelli in più | Macchie in tre livelli, allarme |
| 4 | Colonne, scale, scale mobili, ascensori, ringhiera dell'atrio, tetti a falde, con lucernari e di vetro, pannelli di facciata, rivestimenti; fiori, foglie, neve; i segni delle feste lungo la strada | Gli ingombranti sul carrello, nella loro scatola (AS-147); giacche d'inverno; cappelli e altri segni delle feste | – |
| 5 | L'ipermercato che si vede dietro il menu | Le divise degli ultimi cinque ruoli, con la tavoletta | – |

Il guardaroba dei clienti è quello di pag. 104: 4 corporature, 40 acconciature, 15 espressioni, 50 maglie e felpe, 30 pantaloni, 20 scarpe, 20 cappelli, 15 occhiali. Quante forme bastano per farlo è in [tecnica/modelli.md](tecnica/modelli.md), alla voce 8.2. Vanno disegnati anche i pittogrammi delle etichette, uno per tipo di prodotto. Miniature, suoni e musica sono nel cap. 9.

---

## Esempi che devono tornare

**CA-E1 · Due piccoli o uno grande (guida 23).** Uno scaffale piccolo (001) tiene 30 pacchi di spaghetti, uno grande (002) 80. Due piccoli costano 300 €, uno grande 380 €: 80 € in più. Con un margine di 0,40 € a pacco li ripagano 200 vendite.

**CA-E2 · Un modulo da deposito (guida 55).** Lo spazio di un modulo è 100.

| Prodotto | Ingombro | Pezzi in un modulo |
|---|---|---|
| Pomodori | 0,5 | 200 |
| Latte fresco | 1,25 | 80 |
| Spaghetti | 1 | 100 |
| Peluche | 3,3 | 30 |
| Telefoni | 2,5 | 40 |
| Televisori | 20 | 5 |
| Lavatrici | 50 | 2 |

**CA-E3 · Il latte nel frigo (guida 24).** Il frigo 017 ha 10 ripiani e ogni ripiano tiene 8 bottiglie di latte. Con 3 ripiani assegnati al latte ce ne stanno 24, un collo intero, e ne restano 7 per gli altri prodotti.

**CA-E4 · Dieci colli nel retro (guida 54).** Uno scaffale industriale piccolo (118) ha 2 moduli da 100. Con gli spaghetti è pieno a 200 pacchi, cioè 10 colli da 20.

**CA-E5 · A mano o sul carrello (guida 40).** Un pezzo solo: latte fresco → mano, telefoni → mano, televisori → ingombrante, lavatrici → ingombrante.

**CA-E6 · Le spese di Elena e di Marco (guida 37, 39).** Elena: latte 1,60, caffè 5,90, biscotti 2,50 e cereali 3,00 fanno 13,00 €. Marco: due bottiglie di latte, tre pacchi di pasta da 1,40, pomodori 2,30, biscotti e cioccolato 1,80 fanno 14,00 €.

**CA-E7 · Un posto con ricarica (guida 60).** Un posto auto standard (260) costa 500 €. Con la colonnina (265, 2.000 €) diventa il «posto con ricarica» da 2.500 €.

**CA-E8 · L'albero intero (guida 81, 89).** I 152 nodi con tutti gli anelli costano 419 punti, quanti ne danno 300 livelli. Ognuna delle tre strategie di pag. 89 ne costa 4.

**CA-E9 · Il negozio di prova (guida 100).** Cassa 108, due scaffali 001, frigo 017 e i suoi dieci prodotti: si costruisce tutto nella fase 1.

**CA-E10 · Le buste di una cassa (decisione 66).** Una cassa compatta (108) ha un ripiano da 50, e una busta di carta ne occupa 0,1: ce ne stanno 500, cioè 5 colli da 100. Un collo costa 5,00 €, una busta 0,05 €.

---

## I controlli

`npm run catalog` legge gli otto file e questa pagina, e si ferma se qualcosa non torna. Sono 61 controlli. Le tabelle e le frasi che vengono dai file le riscrive `npm run catalog -- --page`.

**Formato**

- Gli otto file hanno le colonne previste e nessuna riga rotta. Niente punto e virgola, virgolette, parentesi quadre o spazi doppi nelle celle.
- Le celle vuote ci sono solo dove non c'è niente da dire.
- Gli id sono in inglese, in kebab-case, con il prefisso del loro tipo, e nessuno compare due volte in tutto il catalogo.
- Nessun nome ripetuto, né in italiano né in inglese, dentro lo stesso file. Nessuna etichetta ripetuta.
- I numeri sono numeri: misure, ripiani, spazio, attrattiva, prezzi e minuti interi per gli arredi e la struttura; due decimali per i prodotti e i materiali; fase da 1 a 5. La fonte è guida, proposta, misto o manuel, e chi ha chiesto Manuel dice quando.
- Un elenco usa sempre la virgola, senza spazi prima o dopo, e non ripete niente. Un intervallo di codici usa il trattino.
- Nella colonna dei dati in più ci sono solo parole conosciute, una volta per voce, ognuna con un valore del suo tipo.

**Arredi**

- I 266 arredi hanno i codici della guida, da 001 a 284. Diciotto restano vuoti e nessuna voce li nomina. Nomi e 15 categorie coincidono con la guida (22, 29-34), tranne i sette nomi scelti da noi.
- Tutto ciò che si vende è già pronto e il cliente lo prende da solo: in nessun file c'è qualcuno, o qualcosa, che produce, taglia, consiglia, consegna o apre una vetrina chiusa. Non ci sono camerini, nessuno conta i pezzi e le telecamere non registrano.
- Prezzi e misure scritti nella guida sono rispettati (8, 19, 23, 60).
- I progetti di parcheggio e gli esempi con le corsie del cap. 2 costano quanto i loro pezzi (60). Una curva costa quanto una corsia a senso unico.
- Gli altri prezzi stanno nelle fasce della guida (59), divise come nel cap. 5. La scaffalatura portapallet conta fra le attrezzature industriali.
- Nella stessa serie, più capienza vuol dire prezzo più alto. Il varco doppio costa più di uno singolo e meno di due.
- Nessun arredo perde su tutto contro uno che si apre con lui o prima, nemmeno contro più pezzi di quello, affiancati: prezzo, posto, attrattiva e capienza prodotto per prodotto. Vale fra chi espone o conserva merce, e fra gli altri nella stessa famiglia di modelli, tranne chi dà cestini o carrelli: quelli si scelgono per l'aspetto.
- Ogni arredo ha uno degli otto modi di stare. Chi sta appeso a un muro ha profondità 0, e solo lui. Chi va appoggiato o appeso sopra qualcosa dice sopra che cosa, e quella cosa c'è già nella stessa fase.
- Chi espone merce ha un lato per i clienti e uno per gli addetti, e così ogni cassa. I depositi ne hanno solo uno per gli addetti.
- Ogni arredo che espone merce dice quanti centimetri ha liberi in altezza, tranne quelli aperti sopra. Le ante che girano sono quelle dei frigoriferi e dei freezer a porte e della parte alta del 033, e i loro numeri stanno fra i ripiani dell'arredo.
- Un arredo o serve a qualcosa o è di scena. Se il suo effetto non si vede dalle colonne, la nota cita la regola o il capitolo che glielo dà. Gli arredi di scena non hanno nessun effetto, e la nota lo dice al giocatore.
- Nessun arredo si compra prima di servire: tiene merce, dà attrattiva (dalla fase 2), oppure la regola che lo usa è della sua fase o di una prima. Fanno eccezione il posto auto e il marciapiede: nella fase 1 sono già nel piazzale e non si comprano.
- I posti a sedere per la pausa sono quelli del cap. 6: uno per sedia e poltrona, due per il divano. Fuori dalla sala pausa c'è solo quello del bagno: nessun cliente si siede ad aspettare.
- Ogni arredo appartiene a una sola famiglia di modelli, e tutti quelli della stessa famiglia hanno le stesse parti da colorare.

**Capienze**

- Capienza = parte intera di spazio ÷ ingombro. Tornano gli esempi della guida: 30 e 80 pacchi di pasta (23), il modulo da deposito (55), 10 colli in uno scaffale del retro (54), le 24 bottiglie nel frigo (24).
- Su ogni arredo di sala i pezzi promessi ci stanno a grandezza vera, sotto l'altezza libera scritta nel catalogo, per ogni prodotto che può andarci. Dove sono troppo alti l'altezza li tiene fuori, e lo si vede da entrambe le parti.

**Prodotti**

- 24 reparti con dieci prodotti ciascuno, con i nomi e la tappa della guida (35, 36). «Bevande» ne ha quattro in più, i soli chiesti da Manuel.
- 45 varianti: da tre a quattro per ogni secondo e terzo anello delle sette famiglie, tutte della fase 5. Nessuna chiede una forma nuova.
- Etichette in maiuscolo, al massimo 14 caratteri, anche quelle dei materiali.
- Due prodotti con la stessa forma e lo stesso colore non stanno mai vicini: né nello stesso reparto, né in due reparti che si aprono con lo stesso nodo o che hanno un arredo consigliato in comune.
- Il colore di ogni prodotto e di ogni materiale è uno dei venti nomi del cap. 9.
- Chi non è grande come la sua forma dice le sue misure in centimetri: tre numeri, da un quarto a 2,7 volte quelli della forma.
- Ogni prodotto dice quanto è richiesto: alta, media o bassa, e ogni reparto ne ha almeno uno ad alta. Un gruppo di prodotti simili ne ha almeno due e porta l'id di uno di loro.
- Costi e prezzi scritti nella guida sono rispettati (10, 23, 37, 39, 56, 57, 65).
- Ogni prodotto si vende con un margine fra il 30% e il 60%. Le tre eccezioni sono obbligate dalla guida: spaghetti, pomodori, latte fresco.
- Margine e prezzo medio di ogni reparto, pesati con la richiesta, sono quelli voluti dal cap. 5: al massimo 5 punti e il 20% di scarto.
- Il mezzo di trasporto segue l'ingombro, e tornano gli esempi della guida (40). Un collo non supera 30 di spazio, salvo gli ingombranti, che viaggiano uno per collo. Gli ingombranti sono 18: televisori, grandi elettrodomestici, mobili e biciclette.
- Ogni prodotto ha, nella sua fase o prima, almeno un arredo che lo espone e uno che lo conserva: forma ammessa, temperatura giusta, abbastanza altezza, almeno un pezzo per ripiano.
- Chi apre un prodotto apre anche dove metterlo: almeno un arredo adatto arriva dallo stesso nodo, da uno che gli sta prima o dalla partenza, nella fase del prodotto o prima. Fanno eccezione «Latticini» e «Surgelati», e i loro anelli dicono quale nodo manca.
- Ogni prodotto si può esporre in uno degli arredi consigliati per il suo reparto.
- Ogni forma ha almeno un prodotto o un materiale, e quanti prodotti e quale prima fase coincidono. Quella di un materiale sta solo nelle casse, le altre mai. Ogni arredo che espone merce ha almeno un prodotto adatto nella sua fase o prima.

**Materiali**

- Ogni cassa, con il cassiere o automatica, ha un ripiano che tiene 500 buste di carta, cinque colli; l'isola da quattro ne ha uno per cassa. Nessun altro arredo delle casse tiene qualcosa.
- Ogni materiale si può conservare in un arredo da deposito della sua fase o di una prima, e un suo collo occupa al massimo 30 di spazio.

**Ruoli**

- 11 ruoli: 6 lavorano e arrivano nella fase 3, 5 decidono e arrivano nella 5. Ruolo e postazione si indicano a vicenda, la postazione c'è già nella fase del ruolo e la divisa è diversa per ognuno.

**Struttura**

- Nomi, prezzi e misure sono quelli delle tre tabelle del cap. 2: quanto costa la struttura, i terreni intorno, quanto spazio prendono i collegamenti fra i piani.
- I prezzi dei terreni sono quelli della guida (60). Scale mobili e ascensore stanno nelle loro fasce (59), anche con tutti i piani.
- Muri, finestre, vetrate, ingressi, pavimento, tetto piano e insegne si comprano dalla partenza, senza punti: tutto il resto lo apre un nodo. Finestre, vetrate e ciò che sta già nell'edificio di partenza sono della fase 1. Le tre insegne costano 0, 250 e 900 €.

**Albero**

- 13 rami da tre righe di quattro nodi: 152 nodi con nomi, ordine e costi della guida (84-88). Quattro righe ne hanno tre, una a testa in «Abbigliamento», «Logistica», «Personale» e «Sicurezza». Sei nodi hanno un nome nostro e undici costano un punto in più, così ogni ramo costa quanto nella guida.
- I costi di tutti gli anelli sommano 419 punti, quanti ne danno i premi dei 300 livelli (81).
- Ogni nodo chiede quello alla sua sinistra, e fra righe diverse solo i cinque casi della guida (85-88).
- Nessun requisito gira in tondo: partendo da niente si possono comprare tutti i 152 nodi.
- Ogni nodo descrive tanti anelli quanti sono i suoi costi. Ogni arredo, prodotto, materiale, ruolo, struttura e terreno è aperto da un anello solo oppure c'è dalla partenza, e i file si indicano a vicenda.
- Nessun anello è vuoto: ognuno dà almeno un prodotto, un ruolo, una struttura, una regola nuova o un arredo che serve a qualcosa. Chi dà solo una regola la racconta, e dice dove è scritta.
- La frase di ogni anello nomina proprio gli arredi, i ruoli, i prodotti, la struttura e i terreni che apre: né uno di più, né uno di meno. Se cita un altro nodo o un reparto, quel nome esiste.
- Un anello che da solo non basta dice quali altri nodi mancano, e chi non lo dice basta davvero. I nodi indicati bastano sempre, qualunque sia la scelta fra le alternative; nessuno è di troppo; nessuna alternativa è dimenticata; la prima è quella che costa meno punti.
- Le tre strategie da quattro punti della guida (89) costano quattro punti.
- I gradini della delega sono quelli delle due tabelle del cap. 7, con gli stessi nodi e gli stessi punti.

**Fasi**

- Un nodo non arriva prima di quelli che chiede né prima della fase 3. Un anello non fa aspettare niente di ciò che apre: si può comprare dalla fase in cui la cosa è costruita, o dalla 3. I nodi che mancano per usarlo ci sono già in quella fase.
- Prodotti e ruoli di ogni fase sono quelli del piano, più i quattro alcolici nella 2. Le fasi 2, 3 e 4 hanno un numero simile di arredi: nessuna si allontana dalla media più del 15%.
- Il negozio di prova della guida (100) si costruisce tutto nella fase 1: cassa 108, scaffale 001, frigo 017 e i suoi dieci prodotti, cinque da scaffale e cinque da frigo.

**Documento**

- Ogni regola citata nei file e in CATALOGO.md esiste davvero nel suo capitolo.
- Le tabelle di CATALOGO.md sono uguali a quelle che si ricavano dai file.
- CATALOGO.md non ha buchi nella numerazione, rimandi a regole che non esistono o collegamenti rotti. Spiega ogni colonna degli otto file e ogni parola dei dati in più, e dice dove è finita ogni pagina della guida.
- Le pagine della guida scritte accanto a ogni regola e la tabella «Da dove viene» dicono la stessa cosa.

---

## Da dove viene

| Pagina | Regole | Che cosa resta fuori, e perché |
|---|---|---|
| 20 | CA-10, CA-11, CA-12, CA-29 | Il banco con l'addetto: decisione 35 |
| 21 | CA-15, CA-19 | Etichette elettroniche e raccolta degli imballaggi: «Dove la guida non basta». Laboratorio: decisione 35. Punto informazioni e ritiro: decisione 52. Camerini, vetrina chiusa e terminali per l'inventario: decisioni 55, 56 e 59 |
| 22 | CA-02, CA-19, CA-21, CA-39 | I tre esempi di gioco: cap. 4, 5 e 7 |
| 23 | CA-07, CA-11, CA-16, CA-18, CA-E1 | – |
| 24 | CA-11, CA-E3 | Assegnare, ridistribuire e automatizzare: cap. 3 e 7 |
| 25 | CA-10, CA-21 | Cambiare un arredo con un altro: cap. 2. La teca blindata: decisione 56 |
| 26 | CA-20 | Come si dipinge: cap. 2 |
| 27, 28 | CA-40 | Come si cambia una divisa: cap. 6 |
| 29-34 | CA-02, CA-08, CA-09, CA-17, CA-19; le 266 righe di `arredi.csv` | I diciotto codici vuoti: decisioni 35, 52, 55, 56 e 59 |
| 35, 36 | CA-12, CA-29; le righe di `prodotti.csv` | – |
| 40 | CA-23, CA-E5 | Quanti cestini e carrelli tiene ogni arredo: decisione 101. Che cosa fa il cliente: cap. 4. Campione, prenotazione e punto di ritiro: decisione 52 |
| 55 | CA-13, CA-E2 | Minimi e massimi: cap. 3 |
| 59 | CA-04, CA-16, CA-39 | Il preventivo: cap. 5 |
| 60 | CA-16, CA-17, CA-39, CA-E7 | I progetti pronti: cap. 2 |
| 74 | CA-15, CA-40 | I turni e le postazioni occupate: cap. 6. Cinque ruoli: decisioni 35 e 52 |
| 80, 81 | CA-E8 | Esperienza e livelli: cap. 7 |
| 82, 83 | CA-30, CA-31, CA-34, CA-36, CA-37, CA-38 | Come si spendono i punti: cap. 7 |
| 84-88 | CA-32, CA-33, CA-35, CA-36, CA-38; le 152 righe di `nodi.csv` | Quattro nodi di pag. 85-87: decisioni 52, 55 e 56 |
| 100 | CA-E9 | La prova di vendita: fase 1 di [PIANO.md](PIANO.md). Il dipendente arriva nella fase 3 |
| 101 | CA-02, CA-03, CA-12, CA-26, CA-41, «Che cosa si modella oltre agli arredi» | Schermate, movimenti, suoni: cap. 8 e 9 |
| 102 | CA-10, CA-20 | Come si costruisce il frigo: `tecnica/modelli.md`. Godot non si usa |
| 103 | CA-02, CA-25, CA-26, CA-27, CA-41 | I marchi veri: decisione 63. Come si fanno le etichette: `tecnica/modelli.md` |
| 104 | «Che cosa si modella oltre agli arredi» | Scheletro e abbinamenti vietati: `tecnica/modelli.md`. La stessa persona a ogni visita: cap. 9 |

Altre pagine: 8, 10, 19, 37, 39, 54 e 57 per prezzi, colli ed esempi; 9 per i modi di stare; 16 e 17 per la struttura; 18 per il montaggio; 46 per l'attrattiva; 51 per la richiesta; 89 per le strategie da 4 punti.

Da una decisione, senza una pagina: CA-42, CA-E10.
