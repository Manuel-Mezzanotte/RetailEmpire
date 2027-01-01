# I suoni: quelli che ci sono e quelli che mancano

Manuel lo ha chiesto il 1° gennaio 2027: un documento a parte, così quando la fase 2, o tutto il gioco, è finita si mette con Codex a fare i suoni che mancano, e poi ce li passa (decisione 103).

- **Ci sono 16 suoni,** in 34 file, tutti scelti da lui.
- **Ne mancano 11.** Altri 2 sono in forse: decide lui ascoltandoli.
- **Fino ad allora chi manca resta muto,** e nessuna fase lo aspetta. *Perché:* ogni suono ha qualcosa che si vede (AS-118), quindi senza non si perde niente. E fatti tutti insieme vengono della stessa famiglia.

Le regole dei suoni stanno nel [capitolo 9](progetto/9-aspetto.md), da AS-109 a AS-119. Come sono costruiti è in [TECNICA.md](TECNICA.md), 6. Qui c'è ciò che serve per farne di nuovi. Chi aggiunge una cosa che potrebbe avere un suono la scrive nella sezione 2.

---

## 1. Che cosa c'è già

**Da dove si ascoltano:** `/dev/sounds`, con il gioco acceso. Dalla vetrina su questo Mac è http://localhost:3060/dev/sounds. Ci sono un cursore per la distanza e uno per la gente.

**Dove sono i file:** quelli del gioco in `public/sounds/`, gli originali senza perdita in `art/sounds/`, con gli stessi nomi. Nel gioco sono Ogg Opus, in tutto 1,5 MB. Gli originali sono FLAC a 48.000 Hz e 24 bit; i due brusii a 16 bit.

| Suono | File | Quando si sente | Da dove | Durata | Canali | Forza |
|---|---|---|---|---|---|---|
| Apertura | `shopOpen-1` | Il negozio apre | Ovunque | 1,89 s | stereo | −3 |
| Chiusura | `shopClose-1` | È uscito l'ultimo cliente | Ovunque | 1,58 s | stereo | −8 |
| Porta | `entranceDoor-1…3` | Entra un cliente, al massimo ogni 20 secondi | Vicino | 0,87-0,89 s | mono | −2 |
| Lettore di codici | `scanner-1…3` | A ogni gesto di chi passa la spesa, ogni 1,2 secondi | Vicino | 0,10 s | mono | −14 |
| Incasso | `sale-1…5` | Un cliente ha pagato | Vicino | 0,62-0,65 s | mono | 0 |
| Attenzione | `warning-1` | Arriva quell'avviso | Ovunque | 0,19 s | stereo | −5 |
| Urgente | `urgent-1` | Arriva quell'avviso | Ovunque | 0,32 s | stereo | −2 |
| Livello nuovo | `levelUp-1` | Si sale di livello | Ovunque | 1,70 s | stereo | +2 |
| Camion che arriva | `truckArrive-1` | Arriva allo scarico | Vicino | 9,84 s | mono | +2, nel gioco −7 |
| Camion che riparte | `truckLeave-1` | Chiude le porte e se ne va | Vicino | 7,59 s | mono | +1, nel gioco −8 |
| Posa | `place-1…3` | Un arredo è messo al suo posto | Anche dall'alto, piano | 0,16-0,19 s | mono | −15 |
| Non si può | `denied-1…2` | Clic su una sagoma rossa | Anche dall'alto, piano | 0,36 s | mono | −8 |
| Montaggio | `build-1…6` | Qualcuno monta, un gesto ogni 0,8 secondi | Vicino | 0,41-0,54 s | mono | −10 |
| Pronto | `ready-1…3` | Un arredo è montato | Vicino | 0,47-0,50 s | mono | −8 |
| Brusio, poca gente | `crowdFew` | Da 10 persone vicine | Vicino | 48 s, in giro continuo | stereo | −8 |
| Brusio, tanta gente | `crowdMany` | Prende il posto dell'altro, verso le 40 | Vicino | 48 s, in giro continuo | stereo | −5 |

- **Misurati dagli originali** il 1° gennaio 2027, con `ffmpeg` e `ffprobe`. Nessuno li ha riascoltati per scrivere questa pagina.
- **Forza** è quanto un file è più forte o più piano dell'incasso, in decibel. Sono i file, prima dei volumi delle impostazioni, della distanza e di quanta gente c'è.
- **Come si misura:** mezzo secondo di silenzio davanti, un secondo dopo, e il valore più alto di `M` del filtro `ebur128` di `ffmpeg`. L'incasso dà −21. Un suono cortissimo, misurato così, sembra più debole di com'è all'orecchio: i numeri servono per confrontare suoni di durata simile. Per questo il camion qui è 2 sopra l'incasso e in TECNICA.md, che guarda un altro valore, 4.
- **«Vicino»** vuol dire con la telecamera lì: pieno a 4 metri di altezza, zero da 28, o a 10 metri di lato (AS-111).

---

## 2. Che cosa manca

Vengono dall'elenco di AS-119, riguardato insieme a tutti i capitoli e ai cataloghi. Sono tutti 💡: l'ultima parola è di Manuel, ascoltandoli. La **fase** dice quando arriva la cosa che si vede, non quando si fa il suono.

La **forza** è quella del file, misurata come sopra: incasso 0. Accanto c'è un suono che c'è già, per farsi un'idea.

### Fase 2: 5 suoni

| Suono | Nome | Quando si sente, e dove | Che impressione deve dare | Versioni | Durata | In giro continuo | Forza |
|---|---|---|---|---|---|---|---|
| Auto che arriva | `carArrive` | Un'auto entra in un posto del piazzale; nel punto in cui è | Gomme piano sull'asfalto, un motore quieto, si ferma. Qualcuno è venuto a fare la spesa | 3 | 2-3,5 s | No | −12: meno del camion, che nel gioco è a −7 |
| Portiera | `carDoor` | Il gruppo scende, e quando ha caricato la spesa risale; accanto all'auto | Un tonfo morbido e pieno, lontano da una portiera sbattuta | 4 | 0,2-0,5 s | No | −12: un po' meno del montaggio |
| Auto che parte | `carLeave` | L'auto lascia il posto | La stessa auto, che si allontana | 3 | 2-3,5 s | No | −12 |
| Giorno fuori | `outsideDay` | Di giorno, guardando da vicino un punto fuori dal negozio | Qualche uccellino, una strada lontana, aria aperta | 1 | 48 s | Sì | −16: la metà del brusio, o meno |
| Notte fuori | `outsideNight` | Lo stesso, dopo il tramonto | Quasi silenzio. Si nota solo quando smette | 1 | 48 s | Sì | −22: il più piano di tutti |

- **Le auto sono tante.** A fine gioco, nelle ore piene, ne arriva quasi una al secondo in tutto il piazzale (CL-03, CL-19). Si sentono solo quelle vicine, ma devono essere i suoni meno invadenti di tutti.
- **Le automobili non si fermano per le persone** (decisione 102): quindi niente frenate di colpo e niente clacson.
- **Prima di farle si misura la manovra nel gioco.** Quanti secondi ci mette un'auto a parcheggiare lo sapremo quando ci sarà. Con il camion il suono è stato spostato di circa cinque secondi perché la frenata cadesse giusta.

### Fase 3: 3 suoni

| Suono | Nome | Quando si sente, e dove | Che impressione deve dare | Versioni | Durata | In giro continuo | Forza |
|---|---|---|---|---|---|---|---|
| Lettore della cassa automatica | `selfScanner` | Un cliente passa da solo la spesa; a quella cassa, ogni 1,2 secondi | Il cugino del lettore che c'è: altrettanto rotondo, ma si capisce che è un'altra macchina | 3 | 0,06-0,12 s | No | −16: un po' meno del lettore, perché quattro casse lavorano vicine |
| Serve aiuto | `selfCall` | Un acquisto è fermo e il cliente chiama (un cliente su dieci, CL-87); a quella cassa | Due note gentili: «scusi, può venire?». Mai un errore | 2 | 0,4-0,8 s | No | −8: come «Non si può» |
| Allarme | `alarm` | Un ladro passa da un varco con della merce etichettata (SQ-140); da ovunque | Due toni alternati, chiari, per tre secondi, poi basta. Fa alzare la testa, non spaventa | 1 | 3 s precisi | No: suona una volta sola | −2: come «Urgente» |

- **L'allarme può suonare insieme a «Urgente»,** quando nessuna guardia ha riconosciuto il ladro: i due devono stare bene uno sull'altro.

### Fase 4: 3 suoni

| Suono | Nome | Quando si sente, e dove | Che impressione deve dare | Versioni | Durata | In giro continuo | Forza |
|---|---|---|---|---|---|---|---|
| Pioggia | `rain` | I sei giorni di pioggia dell'anno (PA-55), guardando da vicino un punto fuori; prende il posto di giorno e notte | Fitta e morbida, sull'asfalto e sulle foglie. Viene voglia di stare dentro | 1 | 48 s | Sì | −14: meno del brusio |
| Neve | `snow` | I due giorni di neve, nello stesso modo | Tutto più ovattato: un'aria lieve, e quasi nient'altro | 1 | 48 s | Sì | −20: fra il giorno e la notte |
| Ascensore | `elevator` | La cabina arriva al piano e apre; lì davanti. Vale anche per il montacarichi | Una nota sola, tonda, come un tocco su una ciotola | 2 | 0,5-1 s | No | −10: come il montaggio |

- **L'ascensore fa un viaggio ogni 3 secondi veri** (CL-76). Una nota ogni 3 secondi stanca: 💡 si sente al massimo una volta ogni 10 secondi, come la porta, che ne aspetta 20. Si decide quando c'è.

### Fase 5: nessuno

Arrivano gli uffici e chi decide: lavori silenziosi. Gli avvisi nuovi usano «Urgente» e «Attenzione», che ci sono già.

### In forse: 2 suoni

Non sono in AS-119. Li abbiamo trovati rileggendo i capitoli. Si fanno per ultimi, e ci entrano solo se a Manuel piacciono.

| Suono | Nome | Fase | Quando si sentirebbe, e dove | Che impressione deve dare | Versioni | Durata | In giro continuo | Forza | Il nostro consiglio |
|---|---|---|---|---|---|---|---|---|---|
| Ladro preso | `thiefCaught` | 3 | Il proprietario o la guardia raggiunge il ladro (SQ-183); in quel punto | Una piccola soddisfazione: un tocco fermo e una nota che si chiude. Più sobrio dell'incasso | 2 | 0,4-0,8 s | No | −4: fra «Urgente» e «Attenzione» | **Sì.** Chi gioca ha cliccato «Fermalo» e ha aspettato: merita una risposta |
| Fontana | `fountain` | 4 | Vicino a una fontana (225 e 226), a pochi metri | Acqua piccola e tranquilla, da cortile | 1 | 48 s | Sì | −16: come il giorno fuori | **Da provare.** È la decorazione più bella, ma AS-113 non vuole rumori che non smettono mai |

### Non servono qui

- **La musica** dei diffusori e del menu: sei brani con licenza libera, che Manuel sceglie a parte nella fase 4 (da AS-120 a AS-129).

---

## 3. Che cosa non va fatto

**Bocciati da Manuel,** e non tornano (decisione 92): passi, pulsanti, tablet, ripiani, ante dei frighi, muri, scatole.

**Tolti da noi perché dello stesso tipo:** ruote dei carrelli, cestini e carrelli presi o lasciati, spesa abbandonata, porta automatica, scopa e mocio, carrello di rifornimento e transpallet, nodo aperto nell'albero.

**Guardati nei capitoli, e lasciati muti** 💡:

| Che cosa | Perché |
|---|---|
| Frighi, luci, scale mobili, compattatore, colonnina di ricarica, acquario, televisori e console in mostra | Rumori che non smettono mai (AS-113) |
| Clacson, frenate, cicalino della retromarcia | Danno fastidio, e le auto non si fermano per nessuno (decisione 102) |
| Moto e biciclette | Sono poche, e fra le auto non si notano |
| Voci, saluti, annunci, pianti, risate | Una parola che si riconosce stanca al terzo giro, e andrebbe rifatta in due lingue |
| Tappa nuova, giornata in utile, recensioni, terreno comprato, prestito | Si leggono nel riepilogo o nella loro pagina. Le tappe non sono un premio (SV-124) |
| Macchina del caffè, microonde, timbratrice, bagno, fontanella | Cose piccole che nessuno cerca |
| Feste e stagioni | Cambiano ciò che si vede. Di suoni bastano pioggia e neve |

**Le tre regole che valgono per tutti** (decisioni 92 e 93):

1. **Pochi.** Un suono nuovo deve dire qualcosa. Se c'è un dubbio, resta muto.
2. **Solo da vicino.** Ciò che nasce in un punto si sente solo con la telecamera lì, sempre meno allontanandosi. Fanno eccezione gli avvisi, il livello nuovo, l'apertura, la chiusura e, quando ci sarà, l'allarme.
3. **Il brusio solo con tanta gente:** fino a 9 persone vicine niente, da 10 pianissimo.

---

## 4. Il testo da dare a Codex

**Prima di copiarlo** si controllano tre cose: che l'elenco sia ancora giusto, rileggendo la sezione 2; quanti secondi durano le manovre delle auto nel gioco; che la cartella del progetto sia ancora quella. Chi lavora aggiorna il testo, poi Manuel lo copia tutto, da «Ciao» alla fine.

**Che cosa è servito la prima volta,** a fine dicembre 2026:

- **Cinque giri di ascolto.** Nessuna famiglia di suoni è piaciuta tutta intera: le scelte sono venute da giri e proposte diverse. Quindi si sceglie **suono per suono**.
- **Riprese lunghe, poi tagliate.** Il materiale di partenza veniva spesso da un file di 20-60 secondi con tanti gesti separati dal silenzio. Da lì si prendono i migliori.
- **La pagina per ascoltare** con le proposte una accanto all'altra.
- **Due difetti da non ripetere:** alcuni file cominciavano 40-75 millesimi dopo, e il camion era il più forte di tutti. Abbiamo corretto nel gioco; adesso il testo lo chiede prima.

Il testo della prima volta è in `.bozze/fase-1/compiti/prompt-codex-suoni.md`, e le richieste usate per ogni suono in `.bozze/suoni-codex/suoni/SCELTE.md`. Stanno solo sul Mac di Manuel: il testo qui sotto non ne ha bisogno.

~~~text
Ciao. Mi serve una seconda serie di suoni per Retail Empire, il mio gioco. La prima l'abbiamo fatta insieme a fine dicembre 2026: 16 suoni, che mi piacciono e che restano come sono. Adesso ne mancano 11, più 2 di prova. Devono sembrare fatti lo stesso giorno, dalla stessa mano.

Lavora come un sound designer: prima ascolta e misura i suoni che ci sono, poi fai i nuovi, poi rifiniscili uno per uno. Non consegnarmi la prima versione che esce.

Il progetto è in /Users/manuelmezzanotte/Desktop/MiniPCProgram/RetailEmpire


1. CHE GIOCO È

- Un gestionale 3D di un supermercato, nel browser. Si parte da un negozietto vuoto e si arriva a un ipermercato su più piani, con un parcheggio grande.
- L'aspetto è da giocattolo: morbido, colorato, allegro ma non infantile. Persone con la testa grande, mobili con gli angoli arrotondati.
- Si guarda dall'alto. La telecamera si avvicina e si allontana: da vicino si vede una cassa sola, da lontano tutto il negozio.
- Il ritmo è calmo. Un minuto di gioco dura un secondo vero.
- Si gioca per ore, spesso facendo altro. È la cosa più importante: un suono che si ripete deve piacere anche alla millesima volta.

In tre parole: caldo, leggero, vero.


2. I SUONI CHE CI SONO GIÀ: IL TUO RIFERIMENTO

Sono in art/sounds/, dentro il progetto, in formato FLAC. Aprili prima di cominciare. Non si toccano.

- shopOpen: il negozio apre. Tre note e le ante che scorrono una volta.
- shopClose: il negozio chiude. Le ante rallentano, poi uno scatto solo di serratura.
- entranceDoor: entra un cliente. Il saluto rapido di un minimarket, due note.
- scanner: il lettore della cassa. Un bip rotondo di un decimo di secondo, celesta e vetro.
- sale: un cliente ha pagato. Un tocco di legno e poche note brevi, marimba e sughero. È il suono più bello del gioco.
- warning e urgent: due notifiche discrete. Si distinguono senza insistere.
- levelUp: un premio più ampio e brillante.
- truckArrive e truckLeave: un furgone vero che arriva e riparte.
- place: un mobile che si appoggia, legno leggero.
- denied: non si può. Una discesa breve e bassa.
- build: avvitatore e colpetti sul legno, alternati.
- ready: un incastro netto.
- crowdFew e crowdMany: il brusio della gente, poca e tanta. Nessuna parola che si capisca.

Le note dei suoni nuovi devono stare bene con queste: ricava tu la scala dai file, usa quella e scrivimela.


3. LE REGOLE

- Pochi suoni, corti e morbidi. Niente di acuto, secco, metallico; niente che faccia «tac».
- Il gioco fa da solo distanza, sinistra e destra: dammi il suono da vicino, asciutto, senza riverbero lungo e senza dissolvenze di distanza.
- Ciò che nasce in un punto è mono. Ciò che si sente ovunque, e gli ambienti, sono stereo.
- Le versioni dello stesso suono cambiano nel modo, non solo nell'altezza: come la stessa persona che rifà lo stesso gesto. Il gioco ne prende una a caso e non ripete mai l'ultima.
- Possono suonarne dodici insieme.

Ho già bocciato, e non voglio sentire: passi, pulsanti, tablet, prodotti presi o messi sui ripiani, ante dei frighi, muri, scatole, ruote dei carrelli, porta automatica, scopa. Non fare nemmeno musica, voci, annunci, clacson, ronzii.


4. I SUONI DA FARE

Almeno DUE proposte davvero diverse per ognuno (A e B, e C se ti viene una terza idea), non due ritocchi della stessa. Accanto al nome c'è il codice per i file. La forza è in decibel rispetto a sale, che vale 0: come si misura è al punto 6.

Il parcheggio
- carArrive, auto che arriva. Un'auto entra in un posto: gomme piano sull'asfalto, un motore quieto, si ferma. 3 versioni, 2-3,5 secondi, mono, forza -12.
- carDoor, portiera. Un tonfo morbido e pieno, mai sbattuto. Si sente quando scendono e quando risalgono. 4 versioni, 0,2-0,5 secondi, mono, forza -12.
- carLeave, auto che parte. La stessa auto, che si allontana. 3 versioni, 2-3,5 secondi, mono, forza -12.
  Attenzione: a fine gioco ne arriva quasi una al secondo. Devono essere i suoni meno invadenti di tutti, e più piccoli del furgone. Niente rombo, niente frenate, niente retromarcia che suona.
  Queste tre si scelgono insieme: A con A, B con B.

L'aria aperta (quattro ambienti in giro continuo)
- outsideDay, giorno fuori. Qualche uccellino ogni tanto, una strada lontana. 1 versione, 48 secondi, stereo, forza -16.
- outsideNight, notte fuori. Quasi silenzio: si nota solo quando smette. Niente gufi e niente grilli che spiccano. 1 versione, 48 secondi, stereo, forza -22.
- rain, pioggia. Fitta e morbida, su asfalto e foglie. Niente tuoni, niente gocce che spiccano. Non deve sembrare un fruscio elettrico. 1 versione, 48 secondi, stereo, forza -14.
- snow, neve. Tutto più ovattato: un'aria lieve e quasi nient'altro. Niente vento che fischia. 1 versione, 48 secondi, stereo, forza -20.
  Attenzione: girano anche per dieci minuti di fila. Qualunque cosa si riconosca, al terzo giro stufa.
  Il gioco sfuma da uno all'altro, per esempio al tramonto: devono starci bene.

Le casse automatiche
- selfScanner, il lettore di chi passa la spesa da solo. Il cugino di scanner: altrettanto rotondo, ma si capisce che è un'altra macchina. Uno ogni 1,2 secondi per cassa, e quattro casse stanno vicine. 3 versioni quasi uguali, 0,06-0,12 secondi, mono, forza -16.
- selfCall, serve aiuto. L'acquisto è fermo e il cliente chiama. Due note gentili: «scusi, può venire?». Mai un errore da computer. 2 versioni, 0,4-0,8 secondi, mono, forza -8.

Il ladro
- alarm, l'allarme del varco all'uscita. Due toni alternati, chiari, per tre secondi precisi, poi basta. Fa alzare la testa, non spaventa: niente sirena. Si sente da ovunque, e a volte insieme a urgent: devono stare bene uno sull'altro. 1 versione, 3 secondi, stereo, forza -2.

I piani
- elevator, l'ascensore è arrivato. Una nota sola, tonda, come un tocco su una ciotola. Si sente spesso. 2 versioni, 0,5-1 secondo, mono, forza -10.

Di prova, per ultimi: entrano solo se mi piacciono davvero
- thiefCaught, ladro preso. Una piccola soddisfazione: un tocco fermo e una nota che si chiude. Più sobrio di sale. 2 versioni, 0,4-0,8 secondi, mono, forza -4.
- fountain, una fontana da cortile, piccola e tranquilla. 1 versione, 48 secondi in giro continuo, mono, forza -16.


5. DA DOVE POSSONO VENIRE

Nel gioco entrano solo:
- suoni fatti da te, anche con un modello che genera audio, se le sue condizioni permettono di usarli in un gioco pubblico e in un'app da scaricare. Controllale oggi, e scrivi quale modello è;
- suoni di altri con licenza CC0 o di pubblico dominio. Leggi la licenza sulla pagina di ogni file, non in un elenco.

Niente copiato o imitato da altri giochi, film, app o catene vere: nessuna melodia che ricordi un negozio o una marca che esiste. Niente CC-BY, niente «gratis per uso personale», niente «royalty free» con condizioni.

Non creare account, non pagare, non aggirare accessi, non scaricare da siti che vietano i programmi automatici. Se trovi un file perfetto che non puoi prendere, mandami il link e lo scarico io.

Un consiglio, da quello che è servito la prima volta: genera riprese lunghe, di 20-60 secondi, con tanti gesti separati dal silenzio, e poi taglia i migliori.


6. COME DEVONO ESSERE I FILE

- WAV, 48.000 Hz, 24 bit.
- Il suono comincia subito: al massimo 5 millesimi di silenzio davanti. La prima volta alcuni ne avevano 40-75, e nel gioco sembravano in ritardo.
- La fine arriva a zero da sola, senza tagli e senza clic.
- Picco massimo -6 dBFS. Niente fruscio, niente corrente continua, pochi bassi sotto i 60 Hz, niente punte fra 2.500 e 5.000 Hz.
- I suoni in giro continuo durano 48 secondi esatti, cioè 2.304.000 campioni, e la fine si attacca all'inizio senza stacchi.
- La forza si misura su tutti nello stesso modo. Questo comando dà il valore più alto di M:
  ffmpeg -hide_banner -nostats -i FILE -af "adelay=500:all=1,apad=pad_dur=1,ebur128" -f null - 2>&1 | grep -o 'M: *[-0-9.]*' | awk '{print $2}' | sort -g | tail -1
  I cinque file sale danno circa -21. Un suono con forza -12 deve quindi dare circa -33. Parti da qui, poi correggi a orecchio e dimmi che cosa hai cambiato. Nessun suono nuovo deve essere più forte di sale.

I nomi: codice-proposta-versione.wav. Per esempio carDoor-A-1.wav, carDoor-A-2.wav, rain-B-1.wav.


7. DOVE LI METTI

Crea questa cartella e scrivi SOLO lì dentro:
/Users/manuelmezzanotte/Desktop/MiniPCProgram/RetailEmpire/.bozze/suoni-codex/secondo-giro/

  ascolta.html     la pagina per ascoltare e scegliere
  proposte/        tutti i WAV, con i nomi qui sopra
  scelti/          solo alla fine: quelli che ho scelto, senza la lettera (carDoor-1.wav, carDoor-2.wav, rain-1.wav)
  sorgenti/        programmi e file di partenza
  SCELTE.md        alla fine: che cosa ho scelto e perché, durata, canali, e da dove viene ogni suono (modello e richiesta usata, oppure autore, pagina, licenza e giorno in cui l'hai letta)

Il resto del progetto si legge e non si tocca: niente modifiche al codice, niente comandi git, niente pacchetti installati lì, niente programmi fermati o avviati. Non aprire i file .env. Nel gioco i suoni li mettiamo noi.

ascolta.html si apre con un doppio clic, senza server e senza internet. È in italiano, semplice. Per ogni suono:
- il nome, quando si sente, e le proposte una accanto all'altra;
- «Ascolta», e «Dieci di fila» con il ritmo vero del gioco;
- accanto, un suono che c'è già, per confrontare la forza: per le auto il furgone abbassato di 9 decibel, com'è nel gioco; per selfScanner lo scanner; per l'allarme urgent; per gli ambienti il brusio;
- per i quattro ambienti un pulsante che passa da uno all'altro sfumando;
- «Scelgo questa», «Nessuna, rifalla», e una riga per scrivere che cosa non va.
In fondo, «Copia le mie scelte».

Aggiungi tre prove di un minuto, con i volumi giusti: il parcheggio in un'ora piena, di giorno; quattro casse automatiche che lavorano, con una che chiama e l'allarme che scatta; una sera di pioggia nel parcheggio quasi vuoto.


8. COME LAVORARE

- Per ogni suono almeno tre giri. Ogni volta chiediti: si riconosce subito? È dello stesso mondo degli altri? Lo sopporto per la centesima volta? Posso togliere qualcosa?
- Si sceglie suono per suono, non a famiglie intere. La prima volta ci sono voluti cinque giri di ascolto: è normale.
- Sii sincero. Se non puoi ascoltare davvero e ti basi solo sulle misure, dimmelo. Meglio dieci suoni belli e uno che manca.
- Se qualcosa non è chiaro decidi tu e scrivilo. Fermati solo se dovresti pagare, creare un account o toccare qualcosa fuori dalla tua cartella.

Quando hai finito scrivimi, in italiano e con parole semplici: quali suoni sono pronti, quale proposta consigli per ognuno, di quali sei meno sicuro, se c'è materiale di altri, che cosa non hai potuto controllare.
~~~

---

## 5. Come si aggiunge un suono al gioco

Lo fa un sottoagente, con i file di `scelti/`. Il suono non si ritocca: si comprime e basta (AS-109).

1. **I file:** ogni WAV diventa un FLAC in `art/sounds/`, con lo stesso nome; `sh art/sounds/compress.sh` ne fa la copia in `public/sounds/`. I giri continui si trattano come i due brusii: lì c'è il caso `crowd*` da allargare.
2. **Il nome:** in `SOUNDS`, in `src/shared/sounds.ts`. I giri continui stanno a parte, come `CROWDS`, e si scaricano solo quando servono.
3. **Come si sente:** in `src/audio`, in `WAYS` di `mixer.ts` da dove nasce, quante versioni ha e di quanto si abbassa; in `volumes.ts` quale volume lo regola (AS-110); in `files.ts` da dove si legge, se comincia in ritardo.
4. **Chi lo chiede:** `src/world/noises.ts` per ciò che si vede nel negozio, la pagina per gli avvisi.
5. **Infine:** una riga in `/dev/sounds`, in AS-119 e qui, `npm run verify`, e Manuel lo ascolta nel gioco.

**Da sapere:** `tests/audio/files.test.ts` conta 34 file e ferma tutto sopra i 2 MB. Oggi siamo a 1,5, e ogni giro continuo da 48 secondi ne pesa circa mezzo. Con i quattro ambienti il limite si supera: si comprimono di più o si alza il limite, e lo decide il direttore.
