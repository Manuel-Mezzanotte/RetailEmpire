# Salvataggi, account, sicurezza

Per chi scrive `src/save/`, `src/server/` e l'impacchettatura in `src/rules/`. Le regole del gioco sono PA-01…16 e PA-86…126: qui c'è come si ottengono.

✅ provato con il prototipo, dal 23 al 25 dicembre 2026 ([TECNICA.md](../TECNICA.md), 15). 📖 letto in una fonte. ❓ da provare. 💡 scelta nostra.

**Le tre idee**
1. **Il sito non apre mai una partita.** Tiene file chiusi, controlla di chi sono e quale copia sostituiscono.
2. **Ogni copia ha un codice a caso.** Chi salva dice il codice della copia che crede di sostituire. Se nello slot ce n'è un'altra, il sito non scrive niente.
3. **La copia nel browser è un ponte**, mai il posto dove una partita vive. Serve finché il sito non ha confermato.

---

## 1. Che cosa c'è in una partita salvata

Tutto lo stato di [regole.md](regole.md), 3, tranne ciò che si ricava. In più la telecamera (AS-59).

**Che cosa cresce, e per quanto si tiene.** Senza un limite, un salvataggio crescerebbe per sempre. Le righe vecchie si tolgono a mezzanotte.

| Dato | Quanto si tiene | Regola | Peso ✅ |
|---|---|---|---|
| Il ricordo di ogni gruppo già venuto | Sempre, una riga a gruppo, con le voci di CL-132. Gli ultimi 28 giorni sono un sì o no a giorno 💡 | CL-10, 11, 124-128, 132; SV-03 | 434 kB |
| Le visite, una per una, con orari, lista, prezzi pagati, attese e motivo; dalla fase 3 anche chi ha servito, e com'era; dalla fase 4 anche da che piano viene ogni articolo | 7 giorni | CL-132; SO-38, 39, 77; SQ-87 | 598 kB |
| I voti | Gli ultimi 100, ognuno con il gruppo, l'ora e la riga di CL-114 che ha pesato di più; e quanti ne sono arrivati in tutto, per ogni voto. *Perché non bastano le visite:* con 30 gruppi al giorno, in sette giorni i voti sono una trentina | CL-119, 121, 123 | 1 kB |
| Chi è rimasto a casa perché non vendi niente che gli serve | 7 giorni: quanti gruppi, e quanti cercavano ogni prodotto | CL-37, 145 | 4 kB |
| Gli incarichi finiti e, dalla fase 5, le scelte di chi decide | 7 giorni | SV-88, 89 | 167 kB |
| I movimenti del denaro, riga per riga | 7 giorni 💡. Dalla fase 2 gli incassi sono nelle visite; nella fase 1 ogni scontrino è qui, con i suoi pezzi, e con 130 clienti al giorno fanno 17 kB. Poi resta il totale di ogni voce, giorno per giorno | SO-29 | 4 kB |
| Le vendite di ogni prodotto, le buste di carta uscite e, dalla fase 3, il personale di ogni reparto | 56 giorni, uno per uno; poi una riga a settimana. Nella fase 1 solo i pezzi di oggi e quelli di sempre (ME-02, ME-09). Dalla fase 4 anche piano per piano | SO-36…46, 77 | 218 kB i giorni, 215 le settimane |
| Quante volte un prodotto è finito e quanto è sceso il suo ripiano, dalla fase 5 | 7 giorni 💡 | SV-45, 65 | 4 kB |
| Le ore del negozio | 28 giorni: gente, fila e voci del conto; dalla fase 5 anche i clienti previsti | SO-38, 77; SC-142; SV-97, 98 | 15 kB |
| Le ore di un solo piano, reparto o prodotto | 7 giorni. Si ricavano dalle visite: qui si scrive solo il personale di ogni reparto, dalla fase 3 | SO-38, 39, 46, 77 | 7 kB |
| I passaggi, per casella e per reparto | L'ora in corso e quella prima | SV-99 | 48 kB |
| I totali di ogni giorno | Sempre: conto, clienti, cause, e ciò che serve all'attrattiva | CL-28, 29, 132; SO-36 | 48 kB |
| Gli avvisi | 7 giorni; qui ne nascono 60 al giorno | SC-130 | 9 kB |
| I turni, dalla fase 3 | La settimana scorsa, questa e la prossima, con un sì o no per ogni giorno già preparato 💡. *Perché anche la scorsa:* un turno della domenica notte finisce di lunedì | SQ-29, 42, 178 | 7 kB |
| Il lavoro di ogni persona, dalla fase 3 | 7 giorni 💡, ora per ora: lavori finiti, minuti attivi, e com'è passato il resto. Giorno per giorno, che cosa ha mosso il suo umore | SO-47, 48; SQ-84 | 16 kB |
| I ladri usciti, uno per uno, dalla fase 3 | 7 giorni 💡: numero, profilo, lista, che cosa ha preso ognuno e com'è finita; di chi esce a mani vuote la causa con la sua fotografia, come in una visita (CL-99). Poi i totali di ogni giorno: merce rubata, merce ripresa, e quante volte una guardia ha chiamato la polizia | SC-37, 229, 230; SQ-146, 151; SV-58 | 20 kB |
| La merce non battuta, dalla fase 3 | 7 giorni, prodotto per prodotto, con chi era alla cassa 💡. Poi il totale di ogni giorno | SQ-146 | 1 kB |
| I clienti usciti da ogni porta, dalla fase 3 | 7 giorni, un numero al giorno | SQ-144 | quasi niente |
| Lo sporco di ogni casella, dalla fase 3 | Com'è adesso. Di ogni zona, per 7 giorni 💡, quante macchie ci sono state, per quanto tempo, e quante ore erano coperte | SQ-123, 124, 131 | 29 kB |
| Pianta, arredi, ripiani, persone, ciò che è a terra, ordini, squadra | Com'è adesso | PA-94 | 74 kB |

**«7 giorni» vuol dire i sette giorni finiti prima di oggi, più oggi.** Lo stesso vale per 28 e per 56. *Perché:* mercoledì a mezzogiorno si confronta con il mercoledì prima, fino a mezzogiorno (SO-38), e una previsione guarda la stessa ora di quattro settimane fa (SV-97). Una media al giorno usa solo i giorni finiti.

**Le vendite passano da giorni a settimane sette alla volta,** quando anche la domenica ha più di 56 giorni 💡. *Perché:* una settimana non ancora finita si può confrontare con la stessa di un anno fa (SO-38), e di quella servono i giorni, uno per uno.

I pesi sono quelli della partita più grande che riusciamo a immaginare, già compressi, una domenica poco prima di mezzanotte: in tutto 1,92 MB dopo 365 giorni, quanti ne servono per arrivare in fondo (SO-74). Poi ogni 100 giorni ne aggiungono al massimo 85 kB: ai 3 MB che il sito accetta si arriverebbe dopo circa 400 ore di gioco. Un negozietto pesa poche decine di kB.

**Una regola che guarda indietro**, per esempio agli ultimi sette giorni, usa solo ciò che è in questa tabella. Se le serve altro, si aggiunge qui la riga, con quanto si tiene e quanto pesa.

**Come si riapre** (guida 111): pianta, stanze e arredi; poi la merce; poi le persone. Per ultimo si ricava il resto: sveglie, strade, caselle delle file.

---

## 2. Il file

```json
{ "format": 3, "build": "a1b2c3d", "game": "7c9e…", "totals": { "units": 5120, "balance": 3648000, "xp": 1450, "nextId": 48210 },
  "page": { "camera": { "x": 59.5, "z": 76.5, "floor": 0, "distance": 34, "turn": 1 } },
  "names": ["fresh-milk", "yogurt", "…"], "state": { "…": "…" } }
```

È un testo JSON, poi compresso con gzip.

- **Le tabelle lunghe si scrivono per colonne:** `{ "n": 2, "product*": [12, 40], "units": [8, 3] }`, non una riga con i nomi ogni volta. ✅ Così il testo è un terzo e il file compresso pesa 1,92 MB invece di 2,84. Se ne occupa una funzione sola, `columns()`. Non ha un elenco di tabelle: ogni elenco di righe con le stesse chiavi diventa una tabella.
- **I nomi si scrivono una volta, in cima al file,** nell'elenco `names`: prodotti, arredi e ogni altra parola di una tabella. L'asterisco in fondo a una colonna dice che i suoi numeri sono posti in quell'elenco. *Perché un segno, e non un elenco di quali colonne:* chi aggiunge una colonna di nomi non se ne deve ricordare. Per questo nello stato non può esserci una chiave `n`, né una che finisce con `*`: `columns()` si ferma con un errore.
- **`totals` serve a chi riapre:** i pezzi di merce, il saldo, gli XP e il contatore degli id devono tornare (sezione 3).
- **Un numero che il file non sa scrivere ferma il salvataggio.** `NaN`, un infinito o mezzo centesimo tornerebbero `null` o diversi. `pack()` si ferma e dice in quale voce; le regole si fermano con lui ([TECNICA.md](../TECNICA.md), 8), e resta la copia di prima. ✅
- **`page` non è della partita:** le regole lo conservano e basta. Se è `null`, manca o è rovinato la partita si apre lo stesso, e si guarda tutto il negozio.

**Come si fa una copia**

1. Le regole scrivono il testo, **lo riaprono subito** come farebbe chi continua la partita (sezione 3), e lo consegnano come blocco di byte, senza ricopiarlo. Se non si riapre non lo mandano: si fermano, e resta la copia di prima. *Perché:* una partita rovinata non deve mai prendere il posto di una buona. Nella fase 1, con cento scaffali e 400 clienti, scriverlo e riaprirlo le tiene ferme 4 ms. Cresce con la storia che c'è dentro: con 60.000 righe di registro, 1,9 MB di testo, 40 ms a scrivere e 37 a riaprire ✅; con le partite grandi delle fasi dopo si misura di nuovo ❓.
2. Il **processo dei salvataggi** comprime: 113-126 ms, mentre il gioco va avanti. ✅
3. **La riapre**, e confronta il testo con quello di prima, byte per byte. Costa circa 20 ms. *Perché:* un file rovinato non deve prendere il posto di uno buono.
4. La scrive nel browser (1-2 ms ✅), poi la spedisce.

**Quando si riapre** fa tutto lui, al contrario: scarica la copia o la rilegge dal browser, e la apre. Alle regole arriva sempre il testo, in byte: comprimere e aprire è affare suo. I `totals` li controllano loro, che la partita la ricostruiscono (sezione 3).

**Se non è cambiato niente non nasce una copia.** Il processo confronta l'impronta del testo (SHA-256) con quella dell'ultima, senza guardare `page`: chi ha solo girato la vista non ha niente da salvare. Per questo `page` è sempre l'ultima voce del file.

**La busta** che si spedisce è una sola: le quattro lettere `RES1`, la lunghezza della testata (4 byte, il più basso per primo), la testata in JSON, l'immagine, la partita. Nella testata, che pesa al massimo 16 kB, ci sono i codici della sezione 4, il nome della copia, il riassunto dello slot ([formati.md](formati.md), 10) e i due pesi. *Perché una busta e non tre richieste:* riassunto, immagine e partita arrivano insieme o non arrivano.

**L'immagine** (PA-87) è la vista del negozio in quel momento: 640 × 480, WebP o JPEG, al massimo 40 kB. La prepara il Negozio 3D ([negozio-3d.md](negozio-3d.md), 4.6); il sito riconosce il tipo dalle prime lettere e rifiuta gli altri. Se non può, la busta parte senza: un'immagine non ferma mai un salvataggio.

---

## 3. Le versioni

**`format`** è un numero intero che cresce di uno ogni volta che cambia la forma dello stato. Non è la revisione dello slot, che cambia a ogni salvataggio (guida 111).

**Dal 27 dicembre 2026 ogni cambiamento dello stato porta la sua conversione.** 💡 Le partite del formato 1, com'era nella diciottesima unione (`f0c0421`), sono le prime messe da parte da `saves:freeze`: da lì in poi una partita salvata si apre sempre. *Perché già adesso, e non alla fine della fase 1:* Manuel gioca nella vetrina, e le sue partite non si devono perdere. Quelle di prima della sedicesima unione hanno lo stesso numero 1, ma non la fila alle casse: non si aprono, e il gioco lo dice. La conversione non serve per una voce che può anche mancare, se le partite di prima si aprono così come sono: basta la prova che le riapre.

**Un numero per ogni unione.** Se in una unione arrivano due rami che cambiano lo stato, i loro cambiamenti stanno nella stessa conversione. *Perché:* conta ciò che è arrivato nella vetrina, dove qualcuno può aver salvato; ciò che sta solo in un ramo non l'ha salvato nessuno.

| Formato | Che cosa è cambiato | Dove si converte |
|---|---|---|
| 1 | Il primo messo da parte: lo stato della diciottesima unione, `f0c0421` | – |
| 2 | I prezzi scelti dal giocatore, `money.prices` (SO-05). In una partita del formato 1 non ce n'è nessuno, perché non si potevano cambiare | `from-1-to-2-prices.ts` |
| 3 | Di chi esce senza comprare, quanto valeva la lista e la fotografia del momento: `lost` e `moment` in ogni causa di `money.days` (CL-55, CL-99), `moment` in una visita, e `price` nel gesto di chi si accorge di un prezzo. In una partita del formato 2 non si contavano, e sono tutti `null`. *Perché non zero:* un giorno pieno di rinunce sembrerebbe senza perdite. Se un altro esce lo stesso giorno per la stessa causa, `lost` resta `null`: la sua lista da sola sembrerebbe il totale | `from-2-to-3-moments.ts` |
| 4 | Di dove va un cliente resta il ripiano e il prodotto: `aim` non ha più `since` e `place`, perché davanti a un ripiano nessuno prenota un posto (CL-60). Chi in una partita del formato 3 ne aspettava uno libero ci va, alla sveglia che aveva già. Gli incarichi hanno una lista (PA-128): `toFill` può essere `null`, e `carries` dice di quale è la merce in mano. Prima ce n'era uno solo, quello in corso, e la merce era sua, tranne se la stava rimettendo a posto | `from-3-to-4-lists.ts` |
| 5 | A mano si portano due colli (ME-58): un incarico ha `trips`, un viaggio per collo, e non più `trip`. `carries` non c'è più: di chi è la merce in mano lo dicono i viaggi. Chi ha salvato con un collo in mano lo riapre così com'era, e lo porta dove doveva. Un lavoro interrotto nel formato 4 non aveva un viaggio: la merce resta in mano, e la porta quando tocca a lui; se intanto si preme «Rimetti a posto», quel lavoro resta in lista. L'avviso «Il conto di sabato è pronto» dice i soldi del giorno (decisione 95): la voce si chiama `money`, e non più `profit`. Negli avvisi vecchi la cifra si rilegge da `money.days`, che di ogni giorno tiene quanto si è mosso. I giorni non si convertono: le caselle del Conto si ricavano da lì | `from-4-to-5-crates.ts`, `from-4-to-5-money.ts` |
| 6 | Finiscono i passanti e cominciano i gruppi del quartiere (CL-02, CL-12). Una visita ha `party`: in quanti sono, mezzo, budget, come portano la spesa, e gli orari. Ogni articolo dice quanto importa, `matters` (CL-48). Di ogni gruppo già venuto c'è il ricordo, in `groups`, e delle visite finite la storia di sette giorni, in `history.visits` (CL-132). Di una visita si sa anche che cosa ha preso al posto d'altro, `swap` e `swaps` (CL-52), che cosa d'impulso, `impulse` (CL-56), che cosa non ha portato via, `lacked` (CL-54, CL-63), il giro di chi non trova niente, `browse` (CL-147), e che cosa ha pensato, `thoughts` (CL-130). In `history.sales` ci sono le vendite di ogni prodotto, giorno per giorno e poi settimana per settimana (SO-77): i giorni che il registro ha ancora riga per riga si rifanno dagli scontrini, e di quelli prima non si sa più niente. In `history.hours` ci sono le ore degli ultimi 28 giorni finiti (SO-77): gruppi entrati, scontrini, quante persone e quanti gruppi in fila nel momento più pieno, e le voci del conto. Si contano a mezzanotte dalle visite e dal registro, per questo una visita dice anche quando si è messa in fila, `joined`, e quando è uscita dalla sala, `out`. Una partita vecchia comincia da oggi: di chi c'era prima non si sa più quando è entrato. In `limits` ci sono il minimo e il massimo del magazzino, solo dei prodotti in cui il giocatore li ha scelti (ME-68). In `visits` c'è `openDays`, in quanti giorni finiti il negozio ha aperto. **Chi era nel lotto resta chi era:** stesso numero, stesso aspetto, stessa lista, `party` è `null`, ogni articolo è «normale» come valeva per tutti nella fase 1 (SO-07), e quando esce non lascia un ricordo. *Perché non gli si dà un profilo:* il suo numero era quello di un cliente di quel giorno, non di qualcuno che abita lì, e sarebbe inventato. Chi doveva ancora arrivare non arriva più, e `late` e `inside` si svuotano: se il negozio è aperto la sveglia suona subito, e cerca il primo gruppo. I giorni di apertura non si contavano: sono i giorni finiti in cui si sa che qualcuno è venuto, cioè ha pagato, ha rinunciato o è uscito perché si chiudeva. Il registro dei giorni passati non cambia. Chi ha l'olio su un ripiano in sala trova aperta la sua famiglia da quel giorno (SV-21), senza un avviso: nella fase 1 non si ordinava più, e nessuno lo cercherebbe | `from-5-to-6-groups.ts` |
| 7 | L'edificio cresce a porzioni (CO-23): `plan.bought` dice quali caselle si sono comprate e quanto sono costate, perché rimpicciolendo ne torna l'80% (CO-35). Chi giocava prima non ne aveva comprata nessuna: l'elenco è vuoto, e il lotto, le stanze, i muri e le tinte restano identici, casella per casella | `from-6-to-7-building.ts` |

- **Si converte nel browser, quando si apre.** Una conversione per passo, in `src/rules/saves/`: `from-2-to-3.ts`, `from-3-to-4.ts`. Una partita vecchia le attraversa tutte in fila. Al sito arriva convertita con il primo salvataggio.
- **Una conversione è una funzione che non guarda fuori:** riceve il vecchio, restituisce il nuovo. Lavora sullo stato già aperto, con le righe al loro posto, e non sulle tabelle per colonne della sezione 2. Non legge il catalogo di oggi né i numeri di oggi: quelli che le servono li ha scritti dentro. *Perché:* il catalogo cambierà ancora, e fra un anno la stessa conversione darebbe un altro risultato.
- **Dopo la conversione i `totals` devono essere quelli del file.** Se non tornano, o se qualcosa manca, la partita non si apre, lo slot resta com'era e si legge il messaggio di PA-119.
- **Di una partita riaperta si guarda ogni voce.** Deve averle tutte, ognuna del suo tipo, e nessuna in più. I nomi devono esserci nel catalogo, e un arredo deve avere tanti ripiani quanti il suo modello. *Perché:* una partita a cui manca una voce si aprirebbe zitta, andrebbe avanti e si salverebbe sopra quella buona. È così che ci si accorge di una conversione dimenticata. ✅
- **Poi si guarda che possa andare avanti** (`src/rules/possible.ts`). Un file fatto bene può raccontare una partita che non può esistere: due cose con lo stesso id, nessun proprietario, un'ora che non c'è, una sagoma che non aspetta niente, un arredo fuori dalla griglia o che chiude una via, un ripiano con più pezzi di quanti ce ne stanno, un gesto che nessun incarico chiede, un colore che non esiste. Prima di dire sì si costruiscono pianta, sveglie e vista. *Perché:* aprendola il gioco si fermerebbe, subito o dopo ore, e «Riprova» la riaprirebbe all'infinito. Ciò che non ferma niente non basta a rifiutarla: un conto che non torna lo si dice a mezzanotte ([regole.md](regole.md), 12). ✅ Cambiando a caso 44.000 lettere e voci di partite vere, una per volta, o non si aprono o vanno avanti e si salvano.
- **Una tabella si conta prima di costruirla.** Le righe che dice di avere devono essere quante sono le sue colonne: se no un numero sbagliato può chiederne miliardi, e finisce la memoria. ✅
- **Le voci non sono un elenco da ricordare.** La forma di una partita, in `src/rules/saves/state-shape.ts`, è legata al tipo dello stato: se ne manca una il progetto non si compila.
- **Un gioco vecchio non apre un file più nuovo.** Succede in una scheda rimasta aperta durante un aggiornamento: «Questa partita è stata salvata con una versione più nuova. Ricarica la pagina.» 💡

**L'originale si tiene.** Quando nello slot arriva un file con un `format` più alto, il sito mette da parte quello di prima per 30 giorni 💡. *Perché:* una conversione sbagliata può sembrare giusta per giorni. Manuel lo rimette al suo posto con un comando (`rimetti <nome utente> <slot>`): i due si scambiano, e non si perde nessuno. Quella rimessa riceve un codice nuovo: chi intanto sta giocando vede le due copie e sceglie (PA-108).

**Di ogni slot si tiene un originale solo**, l'ultimo, e il sito rifiuta un `format` più alto di quello della versione che sta servendo. *Perché:* senza queste due regole un account solo, inventandosi ogni volta un numero più alto, poteva riempire 21 GB al giorno.

**Tornare alla versione di prima del gioco** si può solo se il formato è lo stesso. Altrimenti non saprebbe aprire le partite salvate nel frattempo, e si corregge andando avanti. Per fermare i salvataggi intanto basta spegnere il sito: le copie aspettano nei browser.

**Anche il catalogo può cambiare il formato.** Prezzi, minuti e attrattiva si cambiano quando si vuole. Misure, lati di accesso, posa, ripiani e spazio di un arredo già uscito no: in qualche partita c'è già, con la merce dentro. **Lo stesso vale per un prodotto:** i pezzi di un collo, l'ingombro, la forma e se vuole il freddo non si cambiano. *Perché:* con il riso a 8 pezzi per collo invece di 10 non si apre più nessuna partita che ne ha un collo allo scarico (ME-43), e con un ingombro più grande nessuna che ha il ripiano pieno (ME-15). Serve una conversione che dica che cosa succede a quei pezzi. E ciò che è già uscito non si toglie dal catalogo. L'esempio della guida (pag. 116): dove c'era scritto «24 bottiglie nel frigo» ora servono i ripiani, 8 + 8 + 8. Una prova confronta il catalogo con quello dell'ultimo formato e si ferma se è cambiata una misura.

**Le prove.** Prima di cambiare il formato, `npm run saves:freeze` scrive in `tests/saves/` tutte le partite pronte com'erano. Da lì in poi ogni prova le riapre, controlla i `totals` e le fa andare avanti di un giorno. Fra queste c'è sempre la «prova decisiva» della guida: un ordine pagato in viaggio e una busta a terra.

---

## 4. Gli indirizzi del sito

| Richiesta | Che cosa fa |
|---|---|
| `POST /api/account` | Registrarsi: chi lo fa è già dentro (PA-01, PA-09) |
| `DELETE /api/account` | «Elimina l'account», con la password riscritta (PA-11, PA-12) |
| `POST /api/session` | Entrare (PA-07) |
| `GET /api/session` | Chi è dentro. La pagina lo chiede quando si apre, e così l'accesso si allunga (PA-09). Lo richiede ogni volta che ci si torna da un'altra scheda: intanto l'accesso può essere finito, o può essere entrato un altro |
| `DELETE /api/session` | «Esci dall'account». Chi è già fuori riceve la stessa risposta |
| `GET /api/saves` | I tre slot: `save`, `base`, nome della copia, riassunto, data del sito |
| `GET /api/saves/2` | La partita compressa, come un file qualsiasi (`application/octet-stream`): la apre il gioco. Il suo codice sta nell'intestazione `X-Save` |
| `GET /api/saves/2/picture?save=…` | L'immagine di quella copia |
| `PUT /api/saves/2` | Salva una busta |
| `POST /api/saves/copy` | Copia uno slot in un altro, tutto sul sito (PA-118) |
| `DELETE /api/saves/2` | Svuota lo slot |
| `POST /api/play` | «Qui si gioca»: il segnale dei 30 secondi (sezione 6) |
| `DELETE /api/play` | «Qui non si gioca più» |

**Ogni richiesta** controlla la sessione, e prende l'account da lì: non esiste un modo per nominare lo slot di un altro. Fanno eccezione le prime due, che si mandano da fuori. Quelle che cambiano qualcosa controllano anche che partano dal nostro indirizzo (`Origin`); se no, `FOREIGN_ORIGIN`. In più la pagina scrive in `X-Player` per quale account è stata aperta. *Perché:* se in un'altra scheda è entrato un altro giocatore, la partita di Marta finirebbe nello slot di Luca.

**Ogni risposta** ha `Cache-Control: private, no-store`: né il browser né Cloudflare se ne tengono una copia.

**Se una risposta si perde** la registrazione può essere già riuscita, e premendo di nuovo si leggerebbe che nome ed email sono già presi. Allora la pagina prova a entrare con quella password, negli stessi dieci secondi: se è lui entra, se no legge i due messaggi di PA-06.

### Salvare

Nella testata della busta:

| Campo | Che cos'è |
|---|---|
| `save` | Il codice di questa copia, creato dal browser. Rimandando la stessa copia resta lo stesso |
| `after` | Il codice della copia di cui questa prende il posto: quella da cui la partita è andata avanti, o quella che il giocatore ha visto e ha accettato di perdere. `null` se lo slot era vuoto |
| `base` | Il codice dell'ultima copia per lo slot 1 fatta o aperta da questa partita. Serve quando si carica uno slot manuale (PA-97) |
| `game` | Il codice della partita, lo stesso per tutte le sue copie: quello scritto nel file (sezione 2) |
| `kept` | Solo per lo slot 1, e solo finché la partita che ci è appena entrata non ha una copia sul sito: il codice della copia in cui è stata conservata quella di prima (PA-118). Altrimenti `null` |
| `window` | Il codice della finestra |

**`after` non è «ciò che il sito ha adesso»**, nemmeno quando il gioco lo sa. Cambia solo quando il sito conferma una copia di questa partita, o l'eliminazione dello slot fatta da questa finestra. *Perché:* altrimenti il sito direbbe sempre di sì, e la copia di un altro computer sparirebbe senza una domanda.

Il sito guarda la testata: se il `format` è più alto del suo risponde `400`. Poi prende il lucchetto dell'account, così una richiesta alla volta, e in una transazione sola:

1. **Conosce già `save`?** Non scrive: risponde che è arrivata, e quale codice c'è adesso nello slot. Ogni slot ricorda gli ultimi cento codici accettati o eliminati.
2. **Il disco è quasi pieno?** `DISK_FULL` (sezione 10). *Perché non prima:* una copia già arrivata non occupa altro spazio. Chi ne ha perso la conferma deve riceverla anche a disco pieno, o leggerebbe «Da sincronizzare» accanto a una partita al sicuro.
3. **Slot 1, e sta giocando un'altra finestra?** `PLAYING_ELSEWHERE`.
4. **Nello slot c'è `after`?** Se no, `NEWER_COPY`, con il codice e il riassunto di ciò che c'è, e con `knew`: vero se lo slot ricorda `after`, **o quella partita**. Ogni slot ricorda le ultime venti partite passate di lì. *Perché anche la partita:* cento codici sono poco più di tre ore di gioco. Riaprendo un portatile rimasto chiuso più a lungo, una partita eliminata altrove tornerebbe da sola. ✅
5. **C'è `kept`?** Se nello slot 1 c'è una partita, e nessuno dei tre slot conosce quel codice, `NEWER_COPY`: si vedono le due copie. *Perché:* il mini PC è tornato alla copia della notte, e la partita conservata non c'è più. L'unica rimasta è quella nello slot 1. ✅
6. Scrive partita, immagine, riassunto, codice e data; la revisione cresce di uno.

**Copiare uno slot** segue gli stessi passi: il browser sceglie il codice della copia nuova e dice quale ha visto in tutti e due gli slot. Se la risposta si perde, richiede con lo stesso codice. Lo fa il database da solo (`INSERT … SELECT`): il file non torna nel browser. Il `base` della copia nuova è il codice di quella copiata.

**Caricare lo slot 2 o 3** (PA-97). Il gioco non chiede niente solo se lo slot 1 è vuoto, o se c'è ancora la copia scritta nel `base` di quella che si carica. Se nel browser ne aspetta una per lo slot 1, conta quella. Mentre si gioca si perde anche ciò che è cambiato dopo l'ultima copia, quindi chiede quasi sempre. *Perché non si guarda la data:* una copia conservata, o arrivata in ritardo, ha la data di oggi anche se dentro è vecchia. ✅ Con la data si perdeva una partita in più di metà delle storie.

**Caricare lo slot 1 mentre si gioca** riapre la sua ultima copia, anche se aspetta ancora nel browser. Prima non se ne fa una nuova, e si chiede: si perde ciò che è venuto dopo (PA-97). Se non è cambiato niente si riapre e basta (SC-152).

**Eliminare uno slot.** La conferma mostra la copia del sito e **tutte** quelle che aspettano in questo browser per quello slot, anche di un'altra scheda aperta (PA-98, SC-215). La richiesta porta:

- **il codice visto sul sito.** Se intanto lì c'è un'altra copia la risposta è `NEWER_COPY`, e la conferma si rifà;
- **i codici delle copie mostrate**, con quelli già mandati senza risposta: finiscono fra quelli che lo slot ricorda, e se arrivano dopo non scrivono niente (guida 113);
- **un codice suo**, scelto dal browser, che lo slot ricorda con gli altri. Se la richiesta si ripete con lo stesso codice il sito risponde «fatto», anche se intanto lì c'è un'altra copia. *Perché:* senza, il gioco rifarebbe una domanda a cui si è già risposto. ✅

Quando il sito dice «fatto» il browser toglie le copie mostrate, e solo quelle.

**Se lo slot 1 lo elimina la stessa finestra che ci sta giocando**, il suo `after` diventa vuoto e il salvataggio dopo lo ricrea senza chiedere (PA-98). *Perché:* chi l'ha appena eliminato lo sa già. In ogni altro caso di slot eliminato si chiede (PA-121).

**Che cosa fa il gioco con la risposta**

| Risposta | Che cosa fa |
|---|---|
| Fatto | «Salvato». La copia non aspetta più. Se intanto ne è nata una più nuova, quella parte subito dopo, con questo codice come `after` |
| Era già arrivata, ma nello slot adesso c'è un'altra copia, o niente | Non aspetta più. Se è lo slot 1 e c'è un'altra copia, un'altra finestra ha continuato da lì: questa si ferma (PA-107) |
| `NEWER_COPY`, e il codice che c'è è **uno dei suoi**, mandato prima e rimasto senza risposta | Quella copia era arrivata, e vale come confermata: questa riparte con quel codice come `after`, e senza `kept`. Nessuno vede niente. *Perché senza `kept`:* nello slot c'è già questa partita. Se il mini PC è tornato alla copia della notte quel codice non lo conosce più nessuno, e la copia ripartirebbe per sempre senza arrivare. ✅ |
| `NEWER_COPY`, slot vuoto, `knew` falso | Nessuno ha eliminato niente: il mini PC è tornato alla copia della notte, e quella partita non l'ha mai vista. La rimanda da sola con `after` vuoto (PA-121) |
| `NEWER_COPY`, slot vuoto, `knew` vero | Lo slot è stato eliminato da un'altra finestra. Mostra la copia e chiede, anche mentre si gioca (PA-121, SC-26). «Rimettila lì» la rimanda con `after` vuoto; «Lasciala perdere» la toglie dal browser e, se è la partita aperta, riporta al menu |
| `NEWER_COPY`, in ogni altro caso | Le due copie, una accanto all'altra (PA-108). Quella del browser resta lì finché non si è scelto; se la si conserva, la copia nuova per lo slot manuale nasce nella stessa scrittura che toglie questa. Poi, se era la partita aperta, si riapre subito quella del sito; prima del menu, invece, si passa alla copia che aspetta dopo (PA-120) |
| `PLAYING_ELSEWHERE` | L'avviso di PA-106 o PA-107. Prima del menu, dove qui non gioca nessuno, `elsewhere` in `SavesState` lo dice lo stesso: la pagina scrive che si sta giocando altrove, e non che il sito non risponde (PA-120) |
| `401`, `ACCOUNT_CHANGED` | Un'ultima copia nel browser, pausa, e di nuovo nome e password (PA-122). Nel secondo caso si legge quale account serve. «Torna all'accesso» chiude la partita in ogni caso, e la copia aspetta nel browser. *Perché:* un account eliminato da un altro computer non rientra più |
| Nessuna risposta in 60 secondi, o errore del sito | «Da sincronizzare». Riprova quando torna la rete, e ogni 30 secondi |
| `503`, `DISK_FULL` | Il disco del mini PC è quasi pieno (sezione 10). «Da sincronizzare», e in più l'avviso di PA-104, che chiede di tenere aperta la pagina. Riprova come qui sotto, e quando torna lo spazio la copia parte da sola (PA-126) |
| `429`, gli altri `503` | Riprova dopo i secondi scritti nella risposta |
| `400`, `413` | È un difetto nostro: non riprova, tiene la copia nel browser, avvisa (PA-104) e lo segnala |

*Perché per uno slot eliminato si chiede:* togliendo la copia da sola spariva una partita che il giocatore non aveva mai visto ([TECNICA.md](../TECNICA.md), 15). ✅

**Una partita eliminata può ricomparire** in due casi rari: il mini PC è tornato alla copia della notte, oppure una sua richiesta vecchia è arrivata minuti dopo l'eliminazione. Non si perde niente, e la si elimina di nuovo.

**La data** serve solo a scegliere che cosa apre «Continua» (PA-15), ed è sempre quella del sito. *Perché:* l'orologio di un computer può essere sbagliato.

### Come sono scritte

Questi tipi stanno in `src/shared/account.ts`, i primi, e in `src/shared/saves.ts`. Li usano la pagina, `src/save`, il sito e quello finto: chi ne cambia uno cambia anche questi blocchi, nello stesso commit.

```ts
/** Chi è collegato. Il suo `id` va in `X-Player`. */
interface Player {
  readonly id: string
  readonly username: string           // com'è stato scritto: le maiuscole si vedono, anche se non contano (PA-02)
  readonly email: string              // la legge solo chi è dentro, in «Account» (PA-10, SC-156)
}
/** POST /api/account. La conferma della password la guarda solo la pagina. */
interface SignUpRequest { readonly email: string; readonly username: string; readonly password: string }
/** POST /api/session */
interface SignInRequest {
  readonly who: string                // il nome utente oppure l'email (PA-07)
  readonly password: string
}
/** DELETE /api/account. Risponde {}, e chi l'ha chiesto è già fuori. */
interface RemoveAccountRequest { readonly password: string }
/** A chi si registra, a chi entra e a GET /api/session. DELETE /api/session risponde {}. */
interface SessionAnswer { readonly player: Player }

/** Che cosa non va in una registrazione, voce per voce (PA-06). Una voce che va bene non c'è. */
interface SignUpProblems {
  readonly email?: 'malformed' | 'taken'
  readonly username?: 'malformed' | 'taken'
  readonly password?: 'length' | 'sameAsName'
}
```

```ts
type Uuid = string                    // un codice a caso fatto dal browser: di una copia, di una partita, di una finestra, di un'eliminazione
type SlotNumber = 1 | 2 | 3

/** La testata della busta. */
interface SaveHeader {
  readonly save: Uuid; readonly after: Uuid | null; readonly base: Uuid | null; readonly kept: Uuid | null
  readonly game: Uuid; readonly window: Uuid
  readonly name: string | null        // il nome scritto dal giocatore (PA-92); null se non l'ha scritto
  readonly summary: SlotSummary       // formati.md, 10
  readonly picture: number            // quanti byte pesa l'immagine, 0 se non c'è
  readonly file: number               // quanti byte pesa la partita compressa
}

/** Una copia come la mostra il sito, senza aprirla. */
interface StoredSave {
  readonly save: Uuid; readonly base: Uuid | null; readonly name: string | null; readonly summary: SlotSummary
  readonly savedAt: string            // la data del sito: «2026-12-25T14:05:00.000Z»
  readonly picture: boolean           // se c'è un'immagine da chiedere
}
/** GET /api/saves: gli slot 1, 2 e 3; null se è vuoto. */
interface SlotsAnswer { readonly slots: readonly [StoredSave | null, StoredSave | null, StoredSave | null] }
/** Salvare, copiare, eliminare: fatto, o era già fatto. Dice che copia c'è adesso nello slot. */
interface SaveAnswer { readonly now: Uuid | null; readonly savedAt: string | null }
/** POST /api/saves/copy */
interface CopyRequest {
  readonly save: Uuid                 // il codice della copia nuova
  readonly from: SlotNumber; readonly to: SlotNumber
  readonly saw: { readonly from: Uuid; readonly to: Uuid | null }     // i codici visti nei due slot
  readonly window: Uuid
}
/** DELETE /api/saves/2 */
interface EraseRequest {
  readonly erase: Uuid                // il codice di questa eliminazione
  readonly saw: Uuid | null           // la copia vista sul sito
  readonly copies: readonly Uuid[]    // quelle viste nel browser, e i codici già mandati senza risposta: al massimo 98
}
/** POST /api/play. DELETE /api/play porta solo `window`, e risponde {}. */
interface PlayRequest { readonly window: Uuid; readonly take?: true }                                  // take: «Continua qui»
interface PlayAnswer { readonly build: string }                       // la versione del gioco che c'è sul sito

/** Un no. La risposta è { "error": { "code": … } }. */
type SiteRefusal =
  | { code: 'NEWER_COPY'; slot: SlotNumber; now: StoredSave | null; knew: boolean }                    // now: null se lo slot è vuoto
  | { code: 'PLAYING_ELSEWHERE'; savedAt: string | null }             // l'ultimo salvataggio nello slot 1 (PA-106)
  | { code: 'SIGN_UP_REFUSED'; problems: SignUpProblems }             // la registrazione, voce per voce
  | { code: PlainRefusal }            // tutti gli altri sono solo il codice
/** Con quale numero risponde. Con 429 e 503 c'è anche `Retry-After`, in secondi. */
const REFUSAL_STATUS = {
  NEWER_COPY: 409, PLAYING_ELSEWHERE: 409, ACCOUNT_CHANGED: 409,
  AUTH_REQUIRED: 401, WRONG_CREDENTIALS: 401, SIGN_UP_REFUSED: 422, FOREIGN_ORIGIN: 403, NOT_FOUND: 404,
  INVALID_INPUT: 400, PAYLOAD_TOO_LARGE: 413, TOO_MANY_REQUESTS: 429, DISK_FULL: 503, BUSY: 503, UNAVAILABLE: 503,
}
```

- **Le regole di email, nome utente e password** (PA-02…04) stanno in una funzione sola, `signUpProblems`. La pagina la usa quando si preme «Registrati», e il sito la rifà da sé. La forma di un'email è quella di better-auth. *Perché:* accettandone un'altra nascerebbe un account in cui con l'email non si entra. Una prova le confronta.
- **`WRONG_CREDENTIALS` non dice che cosa è sbagliato** (PA-08): nemmeno a noi, perché la risposta la può leggere chiunque.
- **La busta si scrive e si legge solo con `packSave` e `readSave`.** `readSave` si ferma se la busta non è intera o ha qualcosa in più. I campi della testata li controlla chi la riceve.
- **Il `format` che il sito confronta** è quello dentro `summary`.
- **`ACCOUNT_CHANGED` non dice quale account serve:** lo sa già la pagina, che è stata aperta per quello.
- **Chi chiede la partita o l'immagine di una copia che lì non c'è più** riceve `NOT_FOUND`. *Perché:* fra l'elenco e il clic un altro computer può averla eliminata o sostituita. **Il gioco allora rilegge i tre slot** e dice «Questa copia non c'è più.» accanto a ciò che c'è adesso; non apre niente al suo posto. *Perché:* chi ha scelto una copia non deve trovarsi in un'altra senza saperlo. Per un'immagine non si dice niente: lo slot resta senza.
- **Senza `X-Player` il sito risponde `INVALID_INPUT`**, tranne che per l'immagine. *Perché:* un `<img>` non può mandare intestazioni. Nelle altre richieste, se manca, è un difetto nostro e si deve vedere subito.
- **Eliminare uno slot che un altro computer ha già svuotato** va bene lo stesso: la risposta è «fatto», e lo slot ricorda i codici mostrati. *Perché:* il giocatore ha già detto di sì, e una copia mostrata che è ancora in viaggio non deve tornare.

---

## 5. La copia nel browser

In IndexedDB, **una riga per copia**: di quale account, slot e finestra è, `after`, `kept`, `base`, nome, riassunto, e i codici già mandati e rimasti senza risposta. La partita compressa e l'immagine stanno in un archivio a parte, scritte insieme alla riga. *Perché a parte:* per sapere che cosa aspetta non si devono leggere tre megabyte a copia. La busta si scrive solo quando la copia parte, perché intanto `after` può cambiare.

*Perché non una riga per slot:* per trenta secondi possono scrivere in due (PA-107), e una non deve coprire la copia dell'altra. ✅ Con una riga per slot si perdeva una copia in quasi nove storie a caso su dieci.

**Oltre a quelle che aspettano, ogni finestra tiene la sua ultima copia**, fatta o aperta, anche dopo che è arrivata: sta in un terzo archivio, una per finestra, e quella di una finestra chiusa si toglie. Serve solo a rifare un errore ([TECNICA.md](../TECNICA.md), 8): non si spedisce e non si mostra mai. *Perché anche quella scaricata dal sito:* finché non se ne fa una nuova, è l'unico punto da cui rifare le mosse.

**Un quarto archivio dice quando ogni account è entrato l'ultima volta** in questo browser: serve solo a togliere le copie dopo 90 giorni (PA-121). È arrivato con la versione 2 dell'archivio; ciò che la versione 1 aveva scritto resta com'era, e di chi ha copie ma nessun accesso segnato i 90 giorni si contano da quando qualcuno entra.

**È un ponte, non un archivio.** Il browser può cancellare ciò che un sito ha scritto quando il disco è pieno, e Safari anche dopo sette giorni in cui non si tocca quel sito. 📖 [WebKit, Tracking Prevention](https://webkit.org/tracking-prevention/). Alla prima copia la pagina chiede di non farlo, con `navigator.storage.persist()`: il browser può dire di no. 📖 [MDN, persist](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)

**Chi prende il posto di chi.** Una copia nuova ne sostituisce una che aspetta solo in due casi: la partita va avanti da lì, oppure il giocatore l'ha appena vista nella conferma e ha detto di sì. Ne eredita `after`, `kept` e i codici già mandati, in una scrittura sola. Le altre copie dello stesso slot restano, e al loro turno fanno la loro domanda. ✅ Senza ereditare `after` se ne perde una in più di una storia su cinque; sostituendo anche quelle mai viste, in una su 22.

**Quando si fa una copia**

| Quando | Slot | Regola |
|---|---|---|
| Appena si entra in una partita nuova | 1 | PA-30 |
| Ogni 2 minuti veri di gioco attivo | 1 | PA-88, PA-89 |
| Appena finito un salto | 1 | PA-83 |
| Con «Esci» | 1 | PA-99. È l'unico salvataggio che aspetta il sito (SC-221), e con lui aspetta anche le copie fatte a mano che non sono ancora arrivate. Appena un invio non riesce, e al massimo dopo 10 secondi, si può uscire lo stesso: la copia resta qui (PA-100). Uscendo lo stesso se ne fa un'ultima, con ciò che si è giocato dopo, e la si aspetta al massimo 3 secondi 💡: se il negozio si è bloccato non nascerebbe mai, e non si uscirebbe più |
| Prima di caricare lo slot 2 o 3, se si sta giocando | 1 | PA-96. Chi vuole conservarla in un altro slot aspetta che arrivi (PA-118) |
| Appena aperta la copia dello slot 2 o 3 | 1 | PA-96. Quella negli slot manuali resta com'è. *Perché subito:* anche chiudendo il browser un attimo dopo, «Continua» riapre la partita da lì (PA-E11) |
| Con «Salva qui» | 1, 2 o 3 | PA-90, PA-91. Non fa aspettare: la copia nasce qui e parte da sola, e intanto si gioca (SC-221) |
| Ogni volta che la pagina si nasconde, se è cambiato qualcosa | 1 | PA-88 |
| Quando si chiude o si ricarica la pagina, se è cambiato qualcosa | 1 | PA-88. La copia finisce mentre il browser chiede se uscire: qui sotto |

- **Prima si scrive nel browser, poi si spedisce**, una copia per volta per ogni slot.
- **Mentre si gioca** si spediscono solo l'ultima copia di questa partita per lo slot 1 e quelle che questa finestra ha fatto a mano. Una copia dello slot 1 rimasta da un'altra partita aspetta il menu.
- **Salvando a mano su uno slot dove una copia aspetta ancora**, la conferma di PA-93 mostra quella: è lei che si perde, non quella del sito.
- **Chiudendo la pagina non si riesce a spedire una partita:** dopo la chiusura il browser lascia partire al massimo 64 kB. 📖 [MDN, RequestInit](https://developer.mozilla.org/en-US/docs/Web/API/RequestInit). La copia resta lì e parte la volta dopo.
- **Se il browser non riesce a scrivere** entro 5 secondi riprova una volta. Se non va, si spedisce lo stesso. Se non arriva nemmeno al sito, compare l'avviso di PA-104. Ciò che non è stato scritto o tolto si rifà con la copia dopo.
- **Dopo un errore delle regole non si salva più**, né qui né sul sito. «Riprova» riapre l'ultima copia che questa partita ha fatto o aperto, non da capo.
- **Durante il salto si aspetta la fine:** una copia chiesta intanto arriva con la partita già all'ora scelta. Chi chiude la pagina invece non aspetta, e salva la partita all'ora a cui è 💡. *Perché:* il browser non dà il tempo di finire, e quella è una partita come le altre.
- **Finché si decide se tornare alla copia dello slot 1** non ne nascono altre da sole, né ogni due minuti né nascondendo la pagina 💡. *Perché:* ne prenderebbero il posto, e non ci sarebbe più niente a cui tornare. Chiudendo la pagina la copia si fa lo stesso: chi chiude non ha ancora scelto.
- **«In primo piano» (PA-89) vuol dire che la pagina si vede**, anche accanto a un'altra finestra: è la stessa domanda della pausa di PA-46. *Perché:* lì il tempo della partita va avanti, e in due minuti si perderebbe di più.
- **L'immagine dello slot non ferma mai una copia.** Se dopo mezzo secondo non è pronta vale quella di prima; se il sito non la prenderebbe, la copia parte senza.
- **Una partita nuova, o la copia dello slot 2 o 3, ha bisogno del sito**, a meno che qui aspetti già una copia per lo slot 1: solo lui sa che cosa c'è lì. Senza risposta non cambia niente (SC-12).

**Chiudere la pagina** (SC-153, PA-101). Se c'è qualcosa che il sito non ha ancora, la pagina lo dice al browser, ed è lui a chiedere se si vuole davvero uscire. 📖 [MDN, beforeunload](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event)

- **La copia non passa dalla pagina.** Il processo delle regole la dà dritta a quello dei salvataggi, su un canale (`saveTo` e `copyFrom`). *Perché:* mentre il browser chiede la pagina è ferma, i due processi no; e appena si conferma muoiono tutti.
- **La pagina si trattiene 0,3 secondi** prima di lasciar chiedere al browser, se c'è qualcosa da salvare. *Perché:* c'è chi conferma in un attimo, e il browser può anche non chiedere niente. Con la partita più grande una copia ci mette circa 0,2 secondi (sezione 2). *Perché non di più:* una pagina che non risponde entro un secondo Chromium la chiude da solo, e senza chiedere. 📖 [Chromium, 1968933002](https://codereview.chromium.org/1968933002)
- **Intanto il tempo della partita è fermo** (PA-46): chi legge la domanda non guarda il negozio. Chi resta riprende da lì.
- **L'immagine è l'ultima che c'era**, al massimo di due minuti prima: per farne una nuova servirebbe la pagina.
- **Se il browser o il computer si fermano di colpo** nessuno può chiedere niente, e resta la copia di prima: si perdono al massimo due minuti (PA-101).

✅ Misurato in Chromium sul gioco costruito: si gioca, si esce, si riapre, e si guarda se manca qualcosa. Ogni caso dodici volte: quattro ricaricando, quattro andando a un altro indirizzo, quattro chiudendo la scheda.

| La partita, non compressa | Chi gioca conferma | Copie perse senza trattenersi | Trattenendosi |
|---|---|---|---|
| appena cominciata | all'istante | 0 | 0 |
| 2 MB | all'istante | 12 | 0 |
| 5 MB, la più grande che riusciamo a immaginare | all'istante | 12 | 0 |
| ognuna delle tre | dopo 0,7 secondi | 0 | 0 |

*Perché non basta chiedere la copia come le altre volte:* passando dalla pagina, che mentre il browser chiede è ferma, se ne perdevano 12 su 12.

**Quando si apre il gioco** (PA-120, 121), dopo l'accesso e prima del menu:

1. Si chiede al sito l'elenco degli slot.
2. Si guarda se nel browser aspettano copie di **quell'account**, dalla più vecchia. Quelle di un altro account non si toccano, e nemmeno quelle di una scheda ancora aperta: ogni finestra tiene un lucchetto del browser con il suo codice (`navigator.locks`), che si libera da solo quando la scheda muore.
3. Si spediscono una alla volta, con le regole della sezione 4.
4. Finché una non è arrivata, è lei che il menu mostra nel suo slot (la più nuova, se sono più d'una), e «Continua» apre quella. Aprendola diventa di questa finestra.
5. Una partita che non è ancora sul sito non si può conservare in un altro slot, perché la copia la fa lui (PA-118): prima deve arrivare.

Le copie di un account che da 90 giorni non rientra in quel browser si tolgono 💡: di solito è un account eliminato da un altro computer. **La pulizia si fa solo dopo un accesso riuscito, e mai per l'account appena entrato.** *Perché:* fatta prima, toglierebbe anche la copia di chi torna dopo cento giorni.

**Le tre parole di PA-103:** «In attesa», la richiesta è partita; «Da sincronizzare», l'ultimo tentativo non è riuscito; «Salvato», il sito ha risposto con il codice della copia più nuova. Mai prima.

---

## 6. Una finestra, due copie

Ogni pagina aperta ha un codice suo, che vive quanto lei.

- **`POST /api/play`** dice «qui si gioca». Il sito risponde sì se non sta giocando nessuno, se è la stessa finestra, o se l'ultimo segnale dell'altra ha più di 2 minuti (PA-105). Altrimenti dice di no, e quando è stato l'ultimo salvataggio. Con `take: true`, cioè «Continua qui», risponde sempre sì.
- Lo stesso messaggio, **ogni 30 secondi**, tiene la partita. La risposta dice anche la versione del gioco che c'è sul sito.
- *Perché 2 minuti:* una scheda nascosta può svegliarsi una volta al minuto. 📖 [Chrome, Timer throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)
- **Chiudendo la pagina** (`pagehide`) parte un `DELETE /api/play` con `keepalive`, piccolo, che di solito arriva: un altro computer può aprire subito. Se il browser riporta indietro la stessa pagina (`pageshow`), la finestra si riprenota.
- **Fra due schede dello stesso browser** la notizia passa subito con un `BroadcastChannel`, senza aspettare i 30 secondi.
- **Se manca la rete** e nel browser c'è una copia, si può giocare lo stesso; la finestra si prenota appena il sito torna. Il posto si aspetta al massimo 4 secondi, poi si apre lo stesso: se era di un'altra lo dice il segnale dopo.
- **Una finestra morta senza riuscire a dirlo** sembra ancora aperta per 2 minuti. Se in questo browser è rimasta una sua copia, chi la riapre prima libera il posto di quella, poi chiede il suo. *Perché:* ricaricando la pagina senza rete si leggerebbe «La partita continua in un'altra finestra», e con «Riprendila qui» si perderebbe proprio ciò che si era giocato senza rete.

**La regola della finestra vale per lo slot 1.** Negli slot 2 e 3 può scrivere anche una finestra fermata: è così che conserva la sua partita (PA-107). Lì basta `after`, che è la copia mostrata nella conferma.

**Una finestra fermata** lo sa dal suo segnale, o prima se il sito le rifiuta una copia. Da lì non manda più segnali né copie dello slot 1, anche se l'altra si chiude: aspetta la scelta. La pagina va in pausa e fa un'ultima copia in questo browser, poi chiede.

**Una finestra fermata toglie dal browser solo l'ultima copia della sua partita** (PA-107), con «Riprendila qui» o con «Conserva questa copia». Le altre che aspettano restano, e al loro turno fanno la loro domanda. Con «Riprendila qui», se sul sito lo slot 1 è vuoto, non toglie niente e torna al menu. ✅

**Che cosa protegge che cosa.** ✅ Su 20.000 storie a caso, senza la regola della finestra non si perde niente: arrivano solo più domande. Senza `after` si perde una copia in 99 storie su 100. La finestra è una comodità, il codice è la protezione.

---

## 7. Account e password

Si parte dal codice di AI Giants (`src/server/auth`, `account`, `http`), già controllato e online. Usa better-auth, con email, nome utente e password. Cambia questo:

| Che cosa | Qui | In AI Giants |
|---|---|---|
| Password | Da 8 a 64 caratteri, diversa da nome ed email (PA-04) | Da 8 a 128 |
| Nome utente | Da 3 a 20, comincia con una lettera (PA-02). Il controllo è nostro: quello della libreria rifiuta il trattino ✅ | Da 3 a 32 |
| Quanto dura l'accesso | 30 giorni dall'ultimo uso (PA-09) | 6 mesi |
| Tentativi | 10 sbagliati di fila sullo stesso nome, o 50 in un'ora dallo stesso indirizzo: 15 minuti di attesa (PA-08) | 5, con un'attesa che cresce |
| Account nuovi | 10 al giorno per indirizzo (PA-114) | 5 all'ora |
| Reimpostare una password | Non esiste (PA-10) | C'è un comando |

**Come si conserva una password.** Non si conserva: si conserva il risultato di `scrypt`, da cui non si torna indietro, con N = 2¹⁵, r = 8, p = 3. Costa 111 ms e 32 MB. ✅ È uno dei gruppi di numeri consigliati da 📖 [OWASP, Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html); quelli di partenza della libreria (N = 2¹⁴, r = 16, p = 1) stanno sotto. Si passano a better-auth con `emailAndPassword.password.hash` e `verify`. Nel testo conservato ci sono anche i numeri, così un giorno si possono alzare. Al massimo quattro calcoli insieme 💡, gli altri aspettano: quaranta accessi nello stesso istante chiederebbero più di 1 GB. Se ne aspettano già duecento, cioè circa sei secondi, la risposta è `BUSY`. *Perché:* la pagina dopo dieci smette di aspettare (SC-12), e il lavoro sarebbe per nessuno.

**Che cosa fa la libreria.** Tiene le sessioni e i loro cookie, e confronta la password. Gli account li crea il nostro codice, e i suoi indirizzi (`/api/auth/…`) dal browser non si raggiungono: così non c'è un modo nascosto per cambiare un'email o una password (PA-10). Un solo file per tutto il sito le parla, `src/server/account/accounts.ts`: le API delle partite ricevono da lì chi sta chiedendo (`withPlayer`).

**I tentativi sbagliati**
- Si contano in memoria, per nome scritto e per indirizzo. L'indirizzo è quello che dà Cloudflare (`CF-Connecting-IP`); per IPv6 si conta tutta la rete /64, perché chi ne ha una ha miliardi di indirizzi.
- Un nome che non esiste si comporta come uno vero: stesso messaggio, stesso conto, stesso tempo. Il calcolo della password si fa comunque.
- Un tentativo conta appena arriva, e si toglie se era giusto o se il sito non ha saputo rispondere. *Perché:* altrimenti cento tentativi mandati insieme passerebbero tutti prima della prima risposta.
- Nel nome, un carattere che il database non sa scrivere diventa «�», come nei salvataggi (10): è un nome sbagliato come gli altri, e conta. *Perché:* altrimenti sembrerebbe un guasto del sito, e quei tentativi non finirebbero mai.
- Il decimo sbagliato riceve ancora «non corretti»; dall'undicesimo si legge quanto manca. Chi prova durante l'attesa non la allunga, e finita quella si riparte da zero. «Di fila» vale per un giorno.
- **Il browser in cui quell'account è già entrato ha un conto suo** (PA-08), con un cookie firmato, come in AI Giants. Vale finché non si sceglie «Esci dall'account». *Perché:* altrimenti chiunque conosca un nome utente può chiudere fuori il suo proprietario, sbagliando apposta ogni quarto d'ora.

**Il cookie** dell'accesso si chiama `__Host-…`, è `HttpOnly`, `Secure`, `SameSite=Lax`. Un account ha al massimo venti accessi aperti: al ventunesimo si chiude quello usato meno di recente. I trenta giorni si riscrivono al massimo una volta all'ora. Ogni richiesta rilegge la sessione dal database: chi esce è fuori subito.

**Eliminare l'account** (PA-11, 12): la password si riscrive, e conta fra i tentativi. In una transazione sola spariscono account, accessi, slot, immagini e copie da parte. Nel browser da cui lo si fa si tolgono anche le copie locali. Nelle copie notturne resta al massimo un mese.

**Chi non riesce più a entrare** scrive all'indirizzo di PA-13. Prima di usare `togli-account` Manuel risponde all'email con cui l'account è registrato, e aspetta la conferma. *Perché:* il mittente di un'email si può falsificare, una risposta ricevuta no.

**Nella fase 5**, prima di aprire a tutti: il limite di PA-114, un campo nascosto che le persone non vedono, e un piccolo calcolo che il browser fa prima di registrarsi, come in AI Giants. Una persona non se ne accorge; mille account costano ore.

### Che cosa può provare qualcuno

| Prova a… | Lo ferma |
|---|---|
| leggere o cambiare lo slot di un altro | L'account viene solo dalla sessione. Una prova chiede ogni indirizzo con l'account sbagliato |
| far partire una richiesta da un altro sito | `Origin`, `SameSite`, `__Host-` |
| scoprire chi ha un account | Risposte e tempi uguali quando si entra. Registrandosi si legge se un'email è già usata (PA-06): non si può evitare senza mandare email, quindi si contano i tentativi |
| riempire il disco | 3 MB a partita, 40 kB a immagine, tre slot, un originale per slot: un account non arriva mai a 20 MB. Al massimo 15 MB al minuto e 1 GB al giorno per account 💡, poi `429`. Un account che non ha mai salvato niente si toglie dopo 30 giorni (PA-13). Un limite allo spazio per le partite, e una rete di sicurezza sul disco (sezione 10) |
| far cadere il sito con richieste enormi | Il corpo si legge a pezzi, e ci si ferma al limite o dopo un minuto. Al massimo due richieste pesanti per account e otto in tutto, poi `BUSY`. Anche una copia fra slot è una richiesta pesante |
| mandare un file cattivo | Il sito non lo apre: guarda solo peso, prime lettere e testata. Lo apre il browser di chi l'ha mandato |
| scrivere un programma nel nome del negozio | React scrive i testi come testi. In più le intestazioni permettono solo i nostri file (CSP) |
| barare | Può farlo, a casa sua: è un gioco per una persona, senza classifiche (guida 110) |

**I limiti al minuto e al giorno contano ciò che il sito scrive**, non ciò che riceve: una copia fra slot pesa quanto il file copiato, e quando cambia il formato conta anche l'originale messo da parte. *Perché:* per copiare uno slot basta una richiesta di pochi byte. ✅ Senza questa regola un account solo, copiando di continuo lo slot 1 nel 2, portava il database da 0,2 a 6 GB in 100 secondi.

---

## 8. Come si può perdere una partita

✅ Le righe con la stella vengono da una prova: due computer, fino a tre finestre, richieste e risposte che si perdono o arrivano minuti dopo, ore senza rete, ore in cui l'accesso è finito o è di un altro account, schede chiuse di colpo, computer che si addormentano, «Esci», «Continua», caricamenti dal menu e mentre si gioca, slot eliminati, il disco pieno per qualche ora, il sito tornato alla notte prima, anche a una notte in cui la partita non era ancora nata. **20.000 storie a caso, più di un milione di invii, nessuna copia persa** senza che il giocatore l'abbia vista e l'abbia scelto. Che cosa succede togliendo una regola per volta è in [TECNICA.md](../TECNICA.md), 15.

La prova del progetto è `tests/save/stories.random.ts`: fa le stesse storie con il motore vero e il sito finto, e gira a ogni unione, in meno di un minuto. Con due browser, il sito vero e la memoria vera del browser le situazioni più pericolose stanno in `tests/ui/game-page/not-losing.game.ts`. **La soglia è zero danni su 20.000 storie, senza eccezioni.** È un danno se:

- una copia sul sito viene sostituita senza che il giocatore l'abbia vista;
- sparisce qualcosa di cui il gioco aveva detto «Salvato»;
- torna una copia con un codice già eliminato;
- sparisce una copia fatta a mano, anche se non è mai arrivata al sito;
- una copia lascia il browser senza essere arrivata, senza che un'altra vada avanti da lì e senza che il giocatore l'abbia vista. *Perché questo:* è il solo che trova una copia buttata in silenzio, come faceva la regola di prima;
- alla fine, con la rete e il sito che funzionano e nessuna domanda aperta, una copia aspetta ancora. *Perché:* il prototipo non lo guardava, e nascondeva un difetto: dopo un ritorno alla notte una copia con `kept` ripartiva per sempre (sezione 4). ✅

Come si conta:

- **Una copia vista in una conferma che poi si è rifatta non vale come accettata.** *Perché:* contandola, la prova non vedeva un difetto vero. ✅
- **Quando il sito torna alla copia della notte**, si perdona solo ciò che quel giorno stava soltanto lì.

| Che cosa succede | Che cosa lo impedisce | Si perde al massimo |
|---|---|---|
| Si chiude la scheda, o si spegne il computer * | Copia ogni 2 minuti e quando la pagina si nasconde | 2 minuti |
| La scheda si chiude a metà di un invio * | Il sito scrive tutto o niente. La copia è ancora nel browser, con lo stesso codice | Niente |
| Il sito ha salvato ma la risposta si perde * | Stesso codice, stessa risposta | Niente |
| Una richiesta vecchia arriva dopo una nuova * | `after` non è più quello | Niente |
| Manca la rete per ore * | La copia nel browser, rifatta ogni 2 minuti | Niente, se non si svuota il browser |
| Due schede o due computer * | La finestra, e `after` | Niente: al massimo una domanda (PA-108) |
| Un portatile si risveglia dopo una settimana * | Il suo segnale è scaduto, `after` è vecchio | Niente |
| Si gioca su un computer mentre l'altro ha una copia mai spedita * | Le due copie una accanto all'altra | Niente |
| Si carica lo slot 2 o 3, e nello slot 1 c'è una partita andata avanti altrove * | `base` non è più quella: il gioco chiede (PA-97) | Niente |
| Nel browser aspettano più copie dello stesso slot * | Una riga per copia. Se ne sostituisce una solo dopo averla vista | Niente |
| Si elimina uno slot mentre un invio è in viaggio * | Lo slot vuoto ricorda i codici eliminati: quella copia non torna | Niente |
| Si elimina uno slot, e la risposta si perde * | L'eliminazione ha un codice suo: la richiesta ripetuta riceve la stessa risposta | Niente |
| Si elimina uno slot, e in un altro computer ne aspetta una copia mai vista * | Il gioco la mostra e chiede se rimetterla lì (PA-121) | Niente |
| L'accesso scade * | Pausa e accesso sopra la partita. La copia aspetta nel browser | Niente |
| Nello stesso browser entra un altro account * | `X-Player` | Niente |
| Lo slot 1 viene sostituito da un'altra partita * | Prima si conserva sul sito, poi si sostituisce (PA-118). La copia fra slot non passa dal browser | Niente |
| Un aggiornamento cambia il formato | Conversione, `totals`, originale intatto nello slot e da parte per 30 giorni | Niente |
| Una conversione è sbagliata e lo si scopre dopo | `rimetti`, entro 30 giorni | Ciò che si è giocato dopo |
| Le regole si rompono | Da quel momento non si salva più: una partita rovinata non copre quella buona | 2 minuti |
| La copia esce rovinata dalla compressione | Si riapre prima di spedirla | Niente |
| La partita diventa troppo grande | I limiti della sezione 1, e una prova che si ferma a 2,5 MB: il sito ne accetta 3 | – |
| Il browser non può scrivere, e manca anche la rete | L'avviso di tenere aperta la pagina | Tutto ciò che non era salvato |
| Il browser cancella la sua memoria | La copia lì è solo un ponte, e si chiede di conservarla (sezione 5) | Ciò che non era ancora partito |
| Si rompe il disco del mini PC, o si torna alla copia della notte * | La copia di ogni notte, sul secondo disco. Ciò che aspetta in un browser riparte da solo, anche se la partita era nata quel giorno (PA-121). Se una partita si era appena conservata in un altro slot, `kept` impedisce di coprirla | Una giornata |
| Finisce lo spazio per le partite | Si fermano solo le registrazioni nuove | Niente |
| Il disco del mini PC è quasi pieno * | Il sito smette di salvare e le copie aspettano nei browser. Un avviso chiede di tenere aperta la pagina (PA-126, sezione 10) | Niente, se non si svuota il browser |

---

## 9. Che cosa non si scrive mai

**Nei registri** del sito: password, email, nomi utente, cookie, codici di sessione, indirizzi di rete, contenuto delle partite, testo degli errori del database (può contenere dati). Si scrivono solo ora, richiesta, tipo di errore, durata e, per i salvataggi, il peso. La funzione che scrive nei registri accetta solo questi campi.

**Nel database** non finisce l'indirizzo di rete: i conti dei tentativi stanno in memoria. Del nome del browser si tengono al massimo 256 caratteri.

**Nelle segnalazioni di errore** che partono dal gioco: codice dell'errore, versione, passo, qualità grafica. Mai la partita, il nome del negozio o l'account.

**Che cosa si sa di chi gioca:** email, nome utente, data di iscrizione e, per ogni accesso aperto, quando è stato usato e il nome del browser. Lo dice l'informativa (PA-13).

---

## 10. Il database

`prisma/schema.prisma`. `User`, `Session`, `Account` e `Verification` sono quelli di better-auth: si copiano da AI Giants, con le stesse cancellazioni a cascata. In più:

```prisma
/// La finestra che sta giocando: al massimo una per account.
model Play {
  userId String   @id
  window String   @db.Uuid
  seenAt DateTime @db.Timestamptz(3)
  user   User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

/// Uno slot. Quando lo si elimina la riga resta, vuota: ricorda i codici che non devono tornare.
model Slot {
  userId   String
  number   Int
  save     String?   @db.Uuid              // il codice della copia; vuoto se lo slot è vuoto
  past     String[]  @default([]) @db.Uuid // gli ultimi cento già accettati o eliminati, eliminazioni comprese
  games    String[]  @default([]) @db.Uuid // le ultime venti partite passate di qui; la prima è quella di adesso
  base     String?   @db.Uuid              // la copia dello slot 1 da cui è andata avanti (PA-97)
  revision Int       @default(0)           // cresce di uno a ogni scrittura
  name     String?                         // il nome della copia (PA-92)
  format   Int?
  summary  Json?
  picture  Bytes?
  file     Bytes?
  savedAt  DateTime? @db.Timestamptz(3)    // l'ora del sito
  user     User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@id([userId, number])
}

/// L'originale messo da parte quando cambia il formato: uno per slot, l'ultimo. Si toglie dopo 30 giorni.
model KeptSave {
  userId  String
  number  Int
  base    String?  @db.Uuid
  name    String?
  format  Int
  summary Json
  file    Bytes
  keptAt  DateTime @db.Timestamptz(3)
  user    User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@id([userId, number])
}
```

Nella migrazione si aggiungono a mano, perché Prisma non sa scriverli:

```sql
ALTER TABLE "Slot" ADD CHECK (number BETWEEN 1 AND 3),
  ADD CHECK (octet_length(file) <= 3145728), ADD CHECK (octet_length(picture) <= 40960),
  ADD CHECK ((save IS NULL) = (file IS NULL)),
  ALTER COLUMN file SET STORAGE EXTERNAL;      -- è già compresso: riprovarci è tempo perso
ALTER TABLE "KeptSave" ADD CHECK (octet_length(file) <= 3145728), ALTER COLUMN file SET STORAGE EXTERNAL;
ALTER TABLE "Slot" SET (toast.autovacuum_vacuum_scale_factor = 0.05);
```

- **Il lucchetto dell'account** è la sua riga in `User`: `SELECT … FOR UPDATE`, all'inizio di ogni scrittura su slot e finestra. Anche eliminare l'account comincia così.
- **L'elenco degli slot non legge mai `file` e `picture`:** si nominano le colonne che servono (`select`). *Perché:* altrimenti per mostrare tre righe il sito caricherebbe 6 MB, a ogni segnale.
- **Ogni salvataggio lascia sul disco la copia di prima**, finché PostgreSQL non passa a pulire. Di suo aspetta che le righe vecchie siano il 20%; l'ultima riga qui sopra lo abbassa al 5%. 📖 [PostgreSQL, Vacuuming](https://www.postgresql.org/docs/18/runtime-config-vacuum.html)
- **Le date** sono `timestamptz`, e Prisma lavora in UTC (`-c TimeZone=UTC`). *Perché:* con un altro fuso Prisma le sposta di una o due ore; è già successo nella dashboard del mini PC.
- **Il riassunto si controlla** con zod, `strictObject`: un campo in più viene rifiutato. Un carattere che il database non sa scrivere (lo zero, o mezzo carattere) diventa «�». *Perché non si rifiuta:* per una lettera strana in un nome quella partita non si salverebbe più.
- **Ogni notte** si tolgono accessi scaduti, copie da parte oltre i 30 giorni e account che in 30 giorni non hanno mai salvato niente. Chi ha avuto una partita e l'ha eliminata non si tocca.
- **Lo spazio per le partite** (PA-123). Un numero massimo di account non c'è: la registrazione è aperta a tutti (decisione 26). C'è un limite di spazio. Lo sceglie Manuel prima di andare online, e lo cambia quando vuole con `sudo retail-empire spazio <GB>`: il valore sta nel file di Docker sul mini PC (`RETAIL_EMPIRE_SAVES_GB`), e il comando riaccende il sito senza ricostruire il gioco, come fa AI Giants con le registrazioni.
  - **Quanto serve.** Un account con tre partite da ipermercato occupa circa 6 MB, il doppio nel mese dopo un cambio di formato: anche allora in 1 GB ne stanno circa ottanta. Sul disco quel giga conta undici volte, perché ci sono anche le dieci copie del database.
  - **All'80%** `/api/health` risponde `"space": "low"`, e la dashboard del mini PC lo mette fra gli avvisi, accanto a «Disco quasi pieno». È una riga da aggiungere lì nella fase 5, con il suo ok: è un altro progetto.
  - **Alla fine** si fermano solo le registrazioni nuove (PA-06). Chi ha già un account continua a salvare.
  - **Il conto** è la somma dei pesi di partite, immagini e originali: `octet_length` non legge i file. Si fa una volta all'ora, e a ogni registrazione se l'ultimo ha più di un minuto.

**Il caso peggiore**, qualcuno che riempie il disco apposta:

| | Nel database | Sul disco, con le dieci copie |
|---|---|---|
| Un account: tre slot e tre originali da 3 MB, tre immagini | 18 MB | 200 MB |
| Gli account nuovi di un giorno, dallo stesso indirizzo (PA-114) | 180 MB | 2 GB |
| Chi ha centinaia di indirizzi | Il limite di spazio non basta: gli account già nati possono crescere anche a registrazioni ferme | – |

**La rete di sicurezza**, per l'ultima riga (PA-126). Se sul disco del mini PC restano meno di 20 GB si fermano tre cose: i salvataggi, le copie fra slot e le registrazioni. Il sito risponde `503` con `DISK_FULL`, e le copie aspettano nei browser. **Tutto il resto continua:** entrare, leggere, giocare, eliminare. Lo guarda ogni minuto, con `statfs` ❓. Nemmeno la copia della notte parte, se dopo ne resterebbero meno di 20, e `stato` lo dice. *Perché:* sullo stesso disco ci sono gli altri siti di Manuel, che valgono più di un gioco. È l'unico caso in cui chi ha già un account per un po' non salva.

**Come se ne esce.** Con i comandi di [TECNICA.md](../TECNICA.md), 14, che lancia Manuel. La dashboard lo avvisa molto prima, con «Disco quasi pieno».

1. **`stato`** dice dove sta lo spazio: partite, buchi nelle tabelle, copie del database.
2. **`togli-account`**, se qualcuno ha riempito il disco apposta: `ultimi-account` mostra i più recenti, con il peso delle loro partite. Di solito prima fa una copia del database. Sotto i 20 GB no: lo dice, e chiede una conferma in più, perché poi non si torna indietro.
3. **`libera-spazio`** dice che cosa sta per fare e quanto spazio dovrebbe tornare, e aspetta un sì. Poi:
   - riscrive le due tabelle senza i buchi, con `VACUUM FULL "Slot", "KeptSave"`. Intanto chi apre una partita aspetta qualche secondo. Le tabelle nuove si scrivono prima di togliere le vecchie 📖 [PostgreSQL, VACUUM](https://www.postgresql.org/docs/18/sql-vacuum.html), quindi prima controlla che ci stiano;
   - fa una copia nuova del database e la controlla. È l'unico comando che può farla anche sotto i 20 GB 💡. Se non ci sta, lo dice e propone di togliere prima la più vecchia;
   - mostra le copie vecchie e il database messo da parte da un `ripristina`, con data e peso, e toglie ciò che Manuel conferma. Mai l'ultima copia buona.

*Perché un comando apposta:* tolti gli account, i file del database restano lunghi finché nessuno salva. E le copie del database, che sono quasi tutto lo spazio, di solito si tolgono solo dopo averne fatta una nuova. ✅ In una prova, tolti sessanta account pieni, le tabelle occupavano ancora 1,33 GB per 0,17 di partite vive; dopo la riscrittura 0,17, in 3 secondi.
