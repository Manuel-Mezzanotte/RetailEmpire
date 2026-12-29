# Fase 1: chi costruisce che cosa

Il foglio di lavoro di «Il primo negozio». Il direttore lo usa per scrivere i compiti; chi comincia ci trova già le risposte a ciò che avrebbe chiesto. Viene dalla prova a vuoto del 24 dicembre 2026.

Qui c'è solo ciò che non è scritto altrove. Che cosa si costruisce in ogni giro è in [PIANO.md](../PIANO.md); le basi, la sosta sullo stile e il primo giro sono in [TECNICA.md](../TECNICA.md), 13; chi fa che cosa, i rami e le prove in [COME-SI-LAVORA.md](../COME-SI-LAVORA.md). Se questo foglio e un capitolo dicono cose diverse, vince il capitolo.

---

## 1. Di chi è ogni regola

Le regole `fase 1` sono tutte in [fase-1-regole.csv](fase-1-regole.csv), una per riga. Lo legge anche `npm run rules:missing` ([TECNICA.md](../TECNICA.md), 9).

| Colonna | Che cosa dice |
|---|---|
| `codice` | Quale regola. Il titolo sta solo nel capitolo: scritto in due posti, prima o poi sarebbe diverso |
| `giro` | Quando dev'essere **finita**: `basi`, `sosta`, `1`, `2`, `3` o `4` |
| `officina` | Chi ne risponde: la costruisce e scrive la sua prova. `Basi` è chi fa le basi; nei giri 1 e 2 `Account e server` e `Barre e tablet` sono i due di Sito e tablet. Nel 2 sono in due anche le Regole: chi fa quale lo dice il compito |
| `anche` | Chi altro ne fa un pezzo; se sono più d'uno, separati da una virgola |

- **Finita** vuol dire che fa tutto ciò che c'è scritto, e che ha la sua prova o sta in `by-eye.json`.
- **Nel compito di un'officina vanno le regole di tutte e due le colonne.** Quelle del Negozio 3D nel giro 2, per esempio, si leggono con `grep '^[^;]*;2;.*Negozio 3D' docs/fasi/fase-1-regole.csv`.
- **Se una regola ne nomina un'altra, o parla di una cosa che arriva in un giro dopo, quella parte segue l'altra**, e la prova che c'è già si allarga. SC-24 finisce nel giro 2, ma il suo pulsante «Elimina» arriva con SC-215, nel 4. CO-55 finisce nel giro 1, ma il pacco si monta nel 2, con CO-61. *Perché:* altrimenti quasi tutto finirebbe nell'ultimo giro.
- **Un pulsante compare nel giro in cui arriva ciò che apre** (SC-15). Nel giro 1, nella barra in alto si preme solo la pausa: livello, saldo, ora e stato si leggono e basta. In quella in basso c'è solo «Costruisci». Nel 2 arrivano la campana, l'ingranaggio e «Prodotti»; nel 3 «Finanze», e si cliccano anche livello, saldo e stato; nel 4 il «?». *Perché:* così ogni giro si prova per intero, senza pulsanti che non fanno niente.
- **Quattro regole non danno lavoro:** PA-111, PA-112, PA-113 e AS-67 dicono solo che cosa il gioco non ha. Nel CSV portano `nessuno`, e `rules:missing` non ne cerca la prova.

La stessa divisione, un giro alla volta. Fra due codici uniti da «…» ci sono tutte le regole `fase 1` che stanno in mezzo.

| Giro | Chi | Quante | Regole |
|---|---|---|---|
| Basi | Chi fa le basi | 39 | PA-37, 42…44, 46, 115…117; CO-07…12; SO-01, 12, 64; SV-21; AS-39; CA-01…24, 28…39 |
| Sosta sullo stile | Modelli | 15 | AS-01…15 |
| 1 | Regole | 42 | PA-27, 28, 40, 41, 47…52; CO-01…06, 13, 20, 26, 29, 36, 44…56, 58, 59, 123…125; SO-13…15 |
| 1 | Modelli | 5 | AS-43, 46, 47, 148; CA-41 |
| 1 | Negozio 3D | 29 | PA-22; CO-19, 40…43, 57; SC-35, 36, 164; AS-16…22, 42, 44, 45, 50…55, 60, 68, 70 |
| 1 | Account e server | 27 | PA-01…10, 18…21, 23, 26; SC-12, 17, 18, 20, 22, 25, 168, 184, 189, 190, 211 |
| 1 | Barre e tablet | 53 | PA-45; SO-65; SC-01…03, 08…10, 14, 15, 28…30, 32, 39…42, 54…56, 70…75, 165…167, 169…173, 180…183, 185…187, 193, 194, 207, 222; AS-27…30, 48, 138, 139 |
| 2 | Regole | 88 | PA-31, 32, 36, 38, 94, 95, 124; CO-60…75; ME-01…04, 06…63, 65…104, 111, 112; SQ-156 |
| 2 | Modelli | 7 | AS-24, 34, 35, 38; CA-25…27 |
| 2 | Negozio 3D | 10 | SC-38; AS-32, 33, 37, 58, 59, 88, 99, 100, 149 |
| 2 | Account e server | 29 | PA-15, 16, 29, 30, 86…93, 96, 97, 99…101, 103, 104, 109, 118, 119; SC-23, 24, 151…153, 191, 221 |
| 2 | Barre e tablet | 28 | SC-04…07, 11, 13, 37, 43, 57, 58, 60…62, 77…81, 124…127, 129, 130, 161, 162, 198, 201 |
| 3 | Regole | 92 | PA-33…35, 57…85, 127…129; CO-76; ME-05, 64, 109, 113; CL-12…161; SO-02…08, 16…34; SV-01…08 |
| 3 | Modelli | 7 | AS-79…81, 130…133 |
| 3 | Negozio 3D | 12 | AS-41, 49, 83, 87, 89…97, 101…103, 145 |
| 3 | Sito e tablet | 20 | PA-102, 120, 121; SC-19, 31, 82…89, 131…137, 160, 188, 231; AS-106 |
| 4 | Regole | 13 | CO-30…35, 38, 80…113, 127, 128; SO-71, 79 |
| 4 | Negozio 3D | 27 | CO-21, 22, 114…120; AS-23, 26, 56, 107…119, 135…137, 142 |
| 4 | Sito e tablet | 35 | PA-11, 12, 14, 98, 105…108, 110, 122, 125; SC-16, 21, 26, 27, 34, 44…52, 59, 64, 128, 150, 154…159, 175, 179, 192, 215; AS-134 |

### Quelle che cominciano prima

Una regola sta nel compito del giro in cui finisce. Queste vanno anche in quello di un giro precedente:

| Comincia | Chi | Regola | Che cosa si fa intanto | Finisce |
|---|---|---|---|---|
| Basi | Basi | PA-31 | Il clic destro, sulla mappa piatta | 2 |
| Basi | Basi | CA-25…27 | I controlli sui CSV | 2 |
| Basi | Basi | SO-17, SO-29 | `pay`, che muove il saldo e scrive la riga del registro | 3 |
| Apertura del giro 1 | Chi apre | CO-80 | Il controllo dei pezzi di muro, `checkWall` | 4 |
| 1 | Account e server | SC-26 | Gli avvisi del telefono, del browser senza 3D e della finestra piccola | 4 |
| 1 | Account e server | PA-14, SC-21, AS-134 | Il menu, con le voci che aprono già qualcosa, il nome del gioco scritto e uno sfondo semplice | 4 |
| 1 | Barre e tablet | SC-27 | Con la finestra piccola, la partita ferma dietro l'avviso | 4 |
| 1 | Barre e tablet | SC-34 | «Muri», «Tu», «Tutto il negozio» | 4 |
| 1 | Barre e tablet | SC-59 | Le schede di sagoma, pacco e arredo pronto. Poi ogni giro aggiunge le sue | 4 |
| 1 | Modelli | AS-49 | La targhetta sulla porta, insieme all'insegna | 3 |
| 1 | Negozio 3D | AS-101 | Il contorno, la sagoma, l'arredo in viaggio | 3 |
| 1 | Negozio 3D | AS-107, 108, 135 | Le tre qualità, «meno movimento» e niente lampi valgono dal primo effetto | 4 |
| 2 | Barre e tablet | SC-84 | La scheda di un prodotto e quella delle buste, senza il prezzo | 3 |
| 2 | Barre e tablet, Regole | SC-131, SC-132 | Gli avvisi della merce, dei pacchi e, senza «Urgente», delle buste | 3 |
| 2 | Negozio 3D, Regole | AS-103 | Le icone «scatola vuota», anche su una cassa senza buste, e «chiave» | 3 |
| 2 | Modelli, Negozio 3D | AS-89, AS-96 | I gesti del proprietario, con il collo o la chiave in mano | 3 |
| 2 | Account e server | SC-150 | La pagina «Partita» delle impostazioni | 4 |
| 3 | Negozio 3D | AS-109…119 | I suoni dei gesti, della merce e della cassa, con i loro limiti | 4 |
| 3 | Sito e tablet | AS-115…119 | La pagina passa i suoni dal negozio a `src/audio`, e dice quando tacere | 4 |

### I due di Sito e tablet

Chi dei due scrive dove è in [TECNICA.md](../TECNICA.md), 13. **Nessuno dei due aspetta l'altro:** ciò che serve a tutti e due lo scrive l'apertura (sezione 2). Si incontrano in un punto solo per giro:

- **Nel giro 1 è «Crea partita»**, che apre la schermata del negozio. Fino all'unione chi fa gli account la trova vuota, e chi fa le barre ci arriva da `/dev/ready/first-day`. In quel giro una partita non si salva ancora: comincia sempre da capo (PA-30 è del giro 2).
- **Nel giro 2 è l'ingranaggio.** Lo mette nella barra chi fa le barre, e apre la pagina «Partita», che è dell'altro.

---

## 2. Che cosa scrive ogni apertura

**Quella del giro 1** è in [TECNICA.md](../TECNICA.md), 13. Qui c'è solo ciò che lì manca:

- **Le regole che finisce già**, con la posa. Nel CSV sono dell'officina Regole: CO-01…06, 13, 26, 29, 36, 44…49, 51, 52, 54 e 125. All'officina resta il resto del suo giro.
- **Per i due di Sito e tablet, altre due cose piccole** in `src/ui/`: `language.ts`, la lingua scelta, che cambia senza ricaricare (SC-184, SC-185); `window-size.ts`, che misura la finestra e dice quando è troppo piccola (SC-169, SC-173). *Perché:* servono già a chi si registra, e poi a chi gioca.
- **La schermata vuota del negozio ha già la sua porta.** Riceve la partita da aprire, con i campi di `open` ([formati.md](../tecnica/formati.md), 9): da «Nuova partita» arriva `start`, dalle pagine di sviluppo `ready`, dal giro 2 anche `saved`. E dice a che punto è il caricamento, per la barra di SC-25. *Perché:* è l'unico punto in cui i due si incontrano.

**Quelle dei giri 2, 3 e 4** scrivono i tipi delle pagine nuove, insegnano alle regole finte a riempirle e a fare le cose nuove, e preparano ciò che serve a due officine:

| Giro | Pagine del tablet ([formati.md](../tecnica/formati.md), 6) | Che cosa imparano le regole finte | Che cos'altro serve a due officine |
|---|---|---|---|
| **2** | `order`, `cart`, `orders`, `stockroom`, `product`, `assign`, `sale`, `notices`; le schede `dock`, `truck`, `owner`; in `bar`, gli avvisi | Il proprietario va dove si clicca, monta, porta un collo, sistema un ripiano; un arredo si sposta e si vende; una cassa finisce le buste | `dress` e `tall`, in `src/shared/dress.ts` ([modelli.md](../tecnica/modelli.md), 8.3) |
| **3** | `opening`, con ciò che succede saltando a ognuna delle quattro ore (PA-82); `skipped`, `prices`, `account`, `ledger`, `level`; le schede `checkout` e `customer`, con l'inventario del cliente (SC-65) | Il negozio apre e chiude; un cliente prende, fa la fila, paga pezzo per pezzo, o esce senza niente; senza buste una cassa si ferma | `margin`, in `src/shared/money.ts` ([TECNICA.md](../TECNICA.md), 6); la porta dei suoni, che per ora non fa niente ([formati.md](../tecnica/formati.md), 11) |
| **4** | `wall`, `sign`; in `build`, «Strutture» | Un pezzo di muro cambia; pareti e pavimenti si dipingono; cambiano i due colori | – |

*Fatto quando:* ogni pagina nuova ha un esempio pieno e uno vuoto, le cose nuove si vedono sulla mappa piatta, e `npm run verify` passa.

---

## 3. Le risposte a chi comincia

### Il direttore

- **Avvisa Manuel quando partono le basi**, e gli chiede quando può guardare i tre stili. Intanto i Modelli fanno i dodici simboli, che non dipendono dallo stile. *Perché:* il giro 1 di Modelli e Negozio 3D comincia solo dopo la sua scelta.
- **Nel compito scrive il percorso intero** di `CLAUDE.md` e di `.bozze/`, quelli della cartella principale. *Perché:* sono fuori da git, quindi nelle copie di `.worktrees/` non ci sono.
- **Nel giro 4 misura la scena di carico in Helium appena è pronta**, non a fine giro. Un sottoagente costruisce il gioco e lo accende; il direttore apre la pagina con l'estensione, preme «Misura tutto» e legge il risultato ([negozio-3d.md](../tecnica/negozio-3d.md), 10). A Manuel chiede solo di lasciare Helium in vista per due minuti. *Perché subito:* vetri e colori aspettano quel numero.

### Chi fa le basi

- **Punto 1: senza `.env` la porta è 3010.** La sceglie `scripts/app/serve.ts`. *Perché:* il `.env` nasce al punto 3, ma `npm run dev` deve già aprire una pagina.
- **Punto 1: Prisma aspetta il punto 3**, anche in `npm run check` e nell'installazione. *Perché:* in AI Giants parte subito, ma qui fino ad allora non c'è uno schema da controllare.
- **Punto 5: i nomi dei 20 suoni**, in `src/shared/sounds.ts`, nell'ordine di AS-119: `button`, `tablet`, `place`, `denied`, `truck`, `crate`, `build`, `ready`, `construction`, `shelf`, `coolerDoor`, `entranceDoor`, `steps`, `scanner`, `sale`, `shopOpen`, `shopClose`, `warning`, `urgent`, `levelUp`. *Perché adesso:* li usano due officine, e devono scriverli uguali.
- **Punto 7: le funzioni di `src/runtime/client.ts`** le sceglie chi fa le basi. *Perché:* i formati dicono quali messaggi passano, non come li chiede la pagina.
- **Punto 9: la mappa piatta può avere l'aspetto che si vuole**, purché nomi e numeri si leggano. *Perché:* è uno strumento, e l'aspetto non si giudica.
- **Punto 10: lo scaffale 001 ha gli smussi della strada A** ([modelli.md](../tecnica/modelli.md), 11), scritti in `art/style.py` come provvisori. Per gli arredi Manuel ha scelto proprio la A, quindi restano (AS-12).
- **Punto 12: le prove girano con `node --test` e `tsx`**, come in AI Giants. *Perché:* nessun pacchetto in più.

### Regole

- **L'id di un cliente viene dal contatore della partita**, come per ogni altra cosa, e va in `PersonLook.id`. *Perché:* il numero del giorno ([regole.md](../tecnica/regole.md), 10) ricomincia da 0, e serve solo a tirare a sorte.
- **La prova di CL-12 usa riso, penne e spaghetti**, cioè la prima spesa di SO-E7 con un terzo scaffale, e fa la media di molti semi. *Perché:* in un giorno solo la sorte pesa troppo. ✅ In media ne arrivano 96. Con altri tre prodotti cambia molto: con aceto, polenta e couscous 51.

### Negozio 3D

- **Nei primi tre giri `world:limits` misura `full-plan`**, nelle tre qualità, con i limiti della scena «50» ([negozio-3d.md](../tecnica/negozio-3d.md), 9). *Perché:* le scene di carico arrivano nel giro 4, e un rallentamento va scoperto nel giro in cui nasce.

### Sito e tablet

- **Giro 1, gli account con cui si prova** li crea la prova stessa: un nome che comincia per `prova-` e una password a caso, che non si stampa mai. *Perché:* le password vere le scrive solo Manuel.
- **Giro 2, le funzioni di `src/save/client.ts`** le sceglie chi fa account e server. *Perché:* quella porta la usa solo lui.
- **Giro 2, una partita scaricata dal sito si scrive subito nel browser**, come già arrivata, e le mosse si contano da lì ([salvataggi.md](../tecnica/salvataggi.md), 5). *Perché:* se le regole si rompono nei primi due minuti, il caso da rifare deve già avere la sua copia di partenza.
- **Giro 3, un livello nuovo** (AS-106): la pagina confronta il livello in `bar` con quello di prima. Il primo che riceve non conta. *Perché:* nessun messaggio lo annuncia, e una partita riaperta al livello 12 non l'ha appena raggiunto.
- **Giro 4, i colori dall'insegna** (SC-64): ogni scelta manda `shop.colors`; «Annulla» rimanda i due di quando la scheda si è aperta. *Perché:* l'edificio li deve mostrare subito, e un comando già dato non si può togliere.
- **Giro 4, le immagini del manuale** (SC-158) sono due o tre, solo dove servono, e si fanno per ultime. *Perché:* prima il gioco cambia ancora aspetto.
- **Giro 4, la prova del manuale** si ferma se a una riga manca «Portami lì» ([TECNICA.md](../TECNICA.md), 6). *Perché:* solo «Primi passi» non ce l'ha (SC-175), quindi altrove è una dimenticanza.

### Chi unisce e chi prova

- **In `by-eye.json` una regola la propone l'autore**, con il perché, e la conferma chi prova. Una regola con un numero dentro non ci va mai. *Perché:* altrimenti ci finisce tutto ciò che è scomodo da provare, e l'elenco non lo guarda più nessuno.
- **`test:game` lo allarga chi unisce**, a ogni giro. *Perché:* il percorso attraversa tutte le officine, e solo lui le ha insieme.

| Giro | Che cosa fa in più |
|---|---|
| 1 | Crea un account e una partita, compra uno scaffale |
| 2 | Ordina un collo e lo porta sul ripiano; esce e riapre la partita. Poi salva nello slot 2, vende lo scaffale, ricarica e lo ritrova con la sua merce (decisione 57) |
| 3 | La prova del latte di [PIANO.md](../PIANO.md) |
| 4 | La stessa, e poi riapre la partita in un altro browser |

### Già scritte altrove

| Domanda | Dov'è la risposta |
|---|---|
| Quali sono i trenta colori, e la scritta che si legge su ognuno | [formati.md](../tecnica/formati.md), 1 |
| Che cosa slitta, se il giro 1 dei Modelli è troppo pieno | [PIANO.md](../PIANO.md), sotto i giri della fase 1 |
| Dove si vede il logo | AS-134 |
| Quando si decidono i clienti del primo giorno | [regole.md](../tecnica/regole.md), 2 |
| Che cosa dice «Un arredo è pronto» se non c'è un prodotto da scegliere | SC-131 |
| Le funzioni di `src/audio` | [formati.md](../tecnica/formati.md), 11 |
| Com'è fatta una voce del manuale | [TECNICA.md](../TECNICA.md), 6; «Primi passi» è l'unica diversa, SC-175 |

---

## 4. Come si ricontrolla l'elenco

`rules:missing` si ferma da solo se il CSV e i capitoli non hanno le stesse regole. Finché non c'è, dalla cartella principale:

```bash
diff <(grep -hoE '^\*\*[A-Z]{2}-[0-9]+ · .*`fase 1[ ·`]' docs/progetto/*.md docs/CATALOGO.md | grep -oE '^\*\*[A-Z]{2}-[0-9]+' | tr -d '*' | sort) <(tail -n +2 docs/fasi/fase-1-regole.csv | cut -d';' -f1 | sort)
```

Se non stampa niente, ogni regola `fase 1` c'è, e una volta sola.

---

## 5. Le finestre da rifare

Il lavoro della prossima ripresa (decisioni 85, 86 e 87). Il modello è [finestre/STILE-E.md](../finestre/STILE-E.md): **prima di scrivere una riga si legge quella pagina e si apre la tavola della propria finestra.** Chi stava già costruendo finestre si ferma, rilegge e riparte da lì.

**Prima il pezzo 1, da solo; poi 2, 3 e 4 insieme.** *Perché:* tessera, pulsanti e vassoio servono a tutti, e fatti tre volte verrebbero diversi. Nessun file sta in due pezzi.

| Pezzo | Che cosa si rifà | I suoi file | Tavole |
|---|---|---|---|
| **1. I mattoni** | Colori, spessori, vassoio, tenda, tessera, tasti, «−, numero, +», barra di riempimento, griglia che scorre, segno degli avvisi. Poi barra in alto, barra in basso, comandi della vista, lista dei lavori, livello nuovo | `src/ui/theme.css`, `src/ui/parts/`, `src/ui/tablet/grid.tsx`, `src/ui/game/` tranne i file del pezzo 2 | Tutte |
| **2. Le schede nel negozio** | Scaffale, frigorifero, scaffale industriale, scarico, «Che cosa ci metti?», conferma di vendita, ingresso, insegna con il nome, Dipingi; senza tavola: cassa, camion, tu, cliente | `src/ui/cards/`; in `src/ui/game/`: `paint-panel.tsx`, `walls-bar.tsx`, `placing-bar.tsx`, `add-rack.tsx` | `e-conto`, `e-negozio`, `e-costruisci` |
| **3. Il tablet** | Costruisci, Ordina, carrello, ordini inviati, Magazzino, scheda del prodotto, Prezzi, Conto, Registro | `src/ui/tablet/` tranne `grid.tsx`, `src/ui/finance/` | `e-costruisci`, `e-prodotti`, `e-tanti`, `e-conto`, `e-altro` |
| **4. Le finestrelle e le pagine** | Avvisi, orari e salto, manuale, Impostazioni con i volumi; senza tavola: menu, accesso, nuova partita | `src/ui/notices/`, `src/ui/opening/`, `src/ui/manual/`, `src/ui/game-page/`, `src/ui/entry/` | `e-altro`, `e-orari` |

Le parole stanno in `src/text`: ognuno cambia solo le frasi delle sue finestre, e chi unisce guarda se due pezzi hanno toccato la stessa.

### Che cosa manca nelle regole

- **Un comando nuovo per il nome** (PA-26, SC-64), per esempio `shop.name`, accanto a `shop.colors`. Lo fanno le Regole, prima del pezzo 2: controlla il nome con `shopNameProblem` di `src/shared/shop-name.ts` e avverte la scena, che oggi riscrive l'insegna solo per i colori. Va aggiunto anche in [formati.md](../tecnica/formati.md), dove la pagina `sign` dice ancora che il nome si legge e basta.
- **Il formato dei salvataggi non cambia:** il nome è già nello stato, in `shop.name`.
- **I volumi e lo spegnimento di uno solo** (SC-155) aspettano il ramo `first-store-sounds`.

### Che cosa di oggi si riusa

- **Tutto ciò che sta sotto le finestre:** regole, comandi, pagine (`src/shared/pages/`), salvataggi, scena 3D. Una tavola che chiede un dato che la pagina non dà si segnala al direttore.
- **I conti delle finestre:** `use-cart.ts`, `warnings.ts`, `groups.ts`, `search.ts`, `pricing.tsx`, `slots.ts`, `find.ts`, `where.ts`, `chosen-name.ts`, `controls.ts`.
- **Il comportamento:** una finestra alla volta, la conferma che prende il posto, Esc, il fuoco della tastiera, «‹» che torna indietro, il testo in due lingue.
- **Le miniature** di arredi e prodotti (`miniature.tsx`): sono già i modelli 3D veri.
- **Si butta** `pager.tsx`, con le frecce; `table.tsx` resta per le fasi dopo.

### Le prove del browser che cadranno

Trovate cercando nelle prove le parole e le misure che cambiano: è un elenco da controllare, non l'esito di una prova. **Chi rifà una finestra non corregge le sue prove:** le segnala, e le riscrive chi prova.

| Pezzo | Prove, in `tests/ui/` | Perché |
|---|---|---|
| 1 | `sizes`, `parts`, `look` | Larghezze 340, 1165 e 1106; colori e scritte di prima |
| 2 | `cards`, `cards-goods`, `cards-checkout`, `cards-wall`, `racks`, `painting`, `three-clicks` | «Assegna prodotto», «Tutto a posto», «Cambia pezzo», «Tutta la stanza», «nessun pezzo in sala» |
| 3 | `build`, `order`, `product`, `stockroom`, `shop`, `finance/account`, `finance/ledger`, `finance/prices` | «+1 collo», «Refrigerazione», «finora», le tabelle che diventano tessere, gli scontrini uniti |
| 4 | `notices`, `opening` | «Mostra: da sistemare», le tabelle degli avvisi e degli orari |
| Tutti | `tests/journey.game.ts`, `states.ts`, `cards-tools.ts` | Il percorso intero e i suoi attrezzi usano «+1 collo» e «Assegna prodotto» |

Cadono anche due prove senza browser, `cards-wall.test.tsx` e `cards-work.test.tsx`, e gli esempi di `tests/text/examples/cards.ts`.

### Quando un pezzo è finito

Si fotografa la finestra a 1440 × 900 e a 1152 × 620 e la si mette accanto alla sua tavola. Se si vede una differenza che non viene dai dati, si corregge la finestra, non la tavola.
