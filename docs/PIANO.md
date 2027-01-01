# Retail Empire: il piano

Cinque fasi grandi. Alla fine di ognuna c'è un gioco che si può provare, più completo del precedente. Il metodo (chi fa cosa, i rami, le prove) è in `COME-SI-LAVORA.md`. Che cosa costruire è nei capitoli di `PROGETTO.md`: ogni regola porta scritta la sua fase, quindi qui non si ripete.

## Le fasi in breve

| Fase | Titolo | Ramo | Alla fine si può… | Stato |
|---|---|---|---|---|
| 1 | Il primo negozio | `first-store` | Creare un account, costruire un negozietto, ordinare, esporre, vendere da soli e riprendere la partita da un altro computer | **chiusa** il 1° gennaio 2027 ([resoconto](RESOCONTO.md)) |
| 2 | I clienti | `customers` | Servire un quartiere vero: clienti diversi, file, parcheggio, recensioni, gli alimentari tranne forno e gastronomia, e i conti | **in corso** dal 1° gennaio 2027 ([foglio della fase](fasi/fase-2.md)) |
| 3 | La squadra | `staff` | Assumere, fare i turni, spendere i punti nell'albero e lasciare un reparto ai dipendenti | da iniziare |
| 4 | L'ipermercato | `hypermarket` | Costruire su più piani con tutti gli arredi e i prodotti, attraverso le stagioni | da iniziare |
| 5 | L'autonomia | `autonomy` | Lasciare che il negozio vada avanti da solo, e giocare online | da iniziare |

Una fase comincia solo quando Manuel dice «inizia la fase N».

## Le quattro officine

In ogni fase lavorano quattro sottoagenti insieme, sempre sulle stesse quattro parti. Ogni officina ha le sue cartelle, così due sottoagenti non scrivono mai negli stessi file.

| Officina | Nome nei rami | Fa |
|---|---|---|
| **Regole** | `rules` | Tutto ciò che decide: orologio, merce, clienti, soldi, turni. Non ha grafica, quindi si prova da sola: gioca mille giornate di un negozietto in pochi secondi, e una partita intera, fino all'ipermercato, in 10-20 minuti. |
| **Modelli** | `models` | Arredi, prodotti, persone e movimenti, fatti in Blender con programmi scritti, ed esportati per il gioco. |
| **Negozio 3D** | `world` | Telecamera, luci, posa degli arredi, folla, effetti, suoni. Mostra ciò che le regole decidono e non decide niente. |
| **Sito e tablet** | `app` | Account, salvataggi, barre, tablet, tutte le schermate, italiano e inglese. |

## Il giro di una fase

1. **Via di Manuel**, con le risposte alle domande di «Prima di iniziare».
2. **Prova a vuoto.** Un sottoagente che non conosce il progetto fa finta di costruire la fase con in mano solo i documenti, e segna dove si fermerebbe. Ne nasce il foglio della fase, in `docs/fasi/`: chi costruisce quale regola, in quale giro, e le risposte a chi comincia. Per le fasi 1 e 2 è già fatta ([fase-1.md](fasi/fase-1.md), [fase-2.md](fasi/fase-2.md)). *Perché:* quella volta ha trovato 45 punti da chiarire, e scoprirli costruendo sarebbe costato giorni.
3. **Basi.** Più sottoagenti insieme preparano ciò che le quattro officine hanno in comune: i formati con cui si parlano e dei dati finti, così ognuna può lavorare senza aspettare le altre. Un altro sottoagente controlla ogni punto e cerca di farlo fallire; poi il direttore dà il via alle officine.
4. **Quattro giri**, tre nella fase 5. In ogni giro le officine costruiscono insieme un pezzo che alla fine funziona tutto intero. Ogni giro comincia con un'**apertura**: un sottoagente scrive ciò che in quel giro serve a due officine, così nessuna aspetta l'altra. Anche l'apertura la prova un altro, prima che le officine partano. E il giro finisce così: altri sottoagenti provano i pezzi, gli autori correggono, un sottoagente unisce i quattro rami e rifà tutte le prove. Il giro dopo riparte dal risultato unito.
5. **Prova della fase.** Un sottoagente che non ha scritto niente gioca nel browser e misura. Un altro confronta le regole scritte con il gioco vero.
6. **Chiusura.** Manuel guarda e dice cosa sistemare. Con il suo ok il ramo va su `main`.

Il **manuale dentro il gioco** cresce con il gioco: ogni fase scrive le pagine delle cose che aggiunge, in italiano e in inglese. Così nessuno deve ricordarsi alla fine come funzionava la prima fase.

Unire a ogni giro, e non solo alla fine, tiene piccoli i conflitti e fa scoprire subito i pezzi che non combaciano.

Il contenuto dei giri scritto qui sotto si ricontrolla all'inizio di ogni fase, con ciò che si è imparato in quella prima.

---

## Fase 1: Il primo negozio

Un negozietto a un piano, diciannove prodotti, nessun dipendente. Il proprietario fa tutto.

**Prima di iniziare: le risposte di Manuel** (25 dicembre 2026)
- Il nome resta Retail Empire (decisione 21). Il logo si fa durante la fase: scelto il 30 dicembre (decisione 91).
- Il carattere **Archivo**, gratuito e con licenza libera, si può scaricare. I file ci sono già, con la licenza, in `.bozze/carattere/`. Serve al gioco, alle etichette e all'insegna.
- **Niente Firefox.** Il gioco si prova in Helium. Gli altri browser li prova lui alla fine, prima di andare online (decisione 60).

**Le basi e la sosta sullo stile**

Le basi comprendono il progetto vuoto ma funzionante, i controlli automatici, il database di sviluppo e la strada da Blender al gioco. Due cose entrano dal primo giorno perché aggiungerle dopo costerebbe molto: **ogni posizione ha anche il piano**, e **ogni cosa del catalogo ha il nodo che la apre**, anche se piani e albero arrivano più avanti.

Poi due sottoagenti, uno di Modelli e uno di Negozio 3D, preparano la **sosta sullo stile**: una persona che cammina e prende il latte da un frigo, uno scaffale con la pasta, una parete, in **tre stili** affiancati, con la telecamera e la luce del gioco. Manuel ha scelto il 25 dicembre: persone «Giocattolo», arredi e colori «Morbida» (decisioni 61 e 62). I modelli della fase cominciano da lì. Non è lavoro da buttare: è l'inizio vero del negozio 3D.

Intanto Regole e Sito e tablet cominciano il primo giro, perché lo stile dei modelli non cambia il loro lavoro.

| Giro | Regole | Modelli | Negozio 3D | Sito e tablet |
|---|---|---|---|---|
| **1. Il negozio vuoto** | Orologio, pausa, calendario; lotto, edificio e griglia; posa, acquisto, consegna | I dodici simboli dell'insegna, per primi; i pezzi della struttura e l'insegna; i dieci arredi della fase, da cinque kit, e la scatola del pacco; prato, strada, alberi e case intorno | Telecamera, edificio aperto dall'alto, luce del giorno, sagoma verde e rossa, selezione; l'insegna, anche in «Nuova partita»; ciò che sta intorno al lotto | Registrazione, accesso, menu, nuova partita, barre, tablet «Costruisci» |
| **2. La merce** | Il proprietario cammina, monta gli arredi e porta la merce; ordini, trasporto, scarico, magazzino, ripiani; le buste di carta delle casse; spostare e vendere; gli avvisi; la partita salvata si riapre identica, da qui a ogni giro | Venti prodotti con le etichette, la pila delle buste, il collo, il camion, i due avatar con i loro movimenti e la chiave per montare | Il proprietario si muove con il clic destro; merce sui ripiani, in mano e allo scarico; la pila delle buste sulla cassa; il camion che arriva; un arredo che si sposta; le prime icone sopra gli arredi | Tablet «Prodotti», scheda del ripiano, primi avvisi; tre slot; «Salva qui», «Carica» ed «Esci» nelle impostazioni; salvataggio automatico, con la copia nel browser |
| **3. Il primo scontrino** | Clienti con liste brevi, quanto accettano di pagare, fila, cassa, buste che finiscono, scontrino, esperienza; apertura, chiusura, salto alla prossima apertura; registro dei movimenti | Cinque clienti riconoscibili, e altri quindici con gli stessi pezzi (AS-81); i gesti alla cassa, la busta; il logo | Clienti che camminano, fanno la fila e prendono i prodotti; le miniature del catalogo; la targhetta «Aperto»; i suoni dei gesti, della merce e della cassa | Apri e chiudi, orari, prezzi, conto del giorno, il livello; le copie che il sito non ha ancora, quando manca la rete |
| **4. Si riprende e si abbellisce** | Prime partite automatiche; cambiare un pezzo di muro; «Dipingi»; i due colori dall'insegna | Muro con finestra, finestra grande e vetrata; ciò che la scena di carico chiede di alleggerire | La scena di carico con 400 persone e migliaia di prodotti, nelle tre qualità; poi il pezzo di muro in mano, con la facciata che torna alta; la luce dalle finestre, le 24 tinte e la vista da fuori; gli altri suoni; l'immagine ferma del menu | Conflitti fra due computer, accesso scaduto, gioco aggiornato; le altre impostazioni e le cancellazioni; «Strutture» nel tablet, la scheda di un muro e dell'insegna; «Dipingi» per pareti e pavimenti; le prime pagine del manuale, con «Primi passi» |

Quale regola finisce in quale giro, e chi la costruisce, è in [fasi/fase-1.md](fasi/fase-1.md).

**Nei primi due giri Sito e tablet lavorano in due:** uno fa account, server e salvataggi, l'altro barre e tablet. **Nel secondo sono in due anche le Regole:** uno fa il lavoro delle persone, l'altro la merce che arriva e gli avvisi. *Perché:* sono i giri con più regole, e le loro cartelle si dividono bene.

I simboli vengono per primi perché senza non si può creare una partita. Gli avatar arrivano nel secondo giro e le miniature del catalogo nel terzo: fino ad allora al loro posto c'è un riquadro colorato. Se il primo giro dei Modelli è troppo pieno, i due scaffali del retro e la cassa passano al secondo: prima non li usa nessuno.

I salvataggi cominciano nel secondo giro e non nell'ultimo: sono la cosa più pericolosa del gioco, e così si provano per tre giri.

Nel quarto giro la scena di carico viene per prima: vetri e colori si fanno solo quando ha retto.

**Si chiude quando**
- Con un account nuovo si arriva al primo incasso usando solo il gioco e le prime pagine del suo manuale.
- Riesce la prova del latte (guida 100 e 112): 24 bottiglie esposte, un cliente ne compra una; restano 23 bottiglie, 1,60 € in più e un solo scontrino. È ancora così dopo aver riaperto la partita in un altro browser.
- Con il frigo vuoto il cliente rinuncia e si capisce perché.
- Senza buste di carta il negozio non apre, e il gioco dice che cosa fare. Se finiscono a negozio aperto la cassa si ferma, si capisce perché, e riparte appena le rimetti (decisione 66).
- Un frigo pieno si sposta con la sua merce. Una posizione che chiude la porta viene rifiutata, con il motivo.
- Un clic mette una vetrata al posto di un muro, e una parete cambia colore (decisione 47).
- Si salva nello slot 2, si sbaglia qualcosa, si ricarica e si è tornati a prima dello sbaglio (decisione 57).
- Lo stesso inizio e le stesse mosse danno sempre la stessa partita.
- La scena di carico è stata misurata in Helium, il browser di Manuel, sul suo Mac, nelle tre qualità. Se non regge, si sistema prima della fase 2: è il rischio più grande del progetto.
- Manuel ha approvato l'aspetto. Il logo, i suoni e i disegni di tutte le finestre li ha già scelti (decisioni 90-92).

---

## Fase 2: I clienti

Il quartiere. Arrivano persone diverse, in auto e a piedi, con una lista vera. Tutti gli alimentari tranne forno e gastronomia.

**Prima di iniziare: le risposte di Manuel** (1° gennaio 2027), nelle decisioni da 98 a 104
- L'utile si legge in una riga sotto il Conto (98). Le corsie strette non contano (99). Di un prodotto si leggono «Venduti» e «Non trovati», e sul prezzo nessun numero (100).
- Cestini e carrelli si comprano una volta e non finiscono mai; senza, si portano quattro pezzi a mano (101). Le auto passano attraverso le persone (102).
- I suoni nuovi si fanno tutti insieme alla fine: l'elenco è in [SUONI.md](SUONI.md), e fino ad allora restano muti (103).
- **I disegni di tutte le finestre della fase sono già approvati** (104): otto tavole, che sono il modello esatto.

| Giro | Regole | Modelli | Negozio 3D | Sito e tablet |
|---|---|---|---|---|
| **1. Chi entra** | Gruppi, profili, liste, budget, alternative; prezzi che ognuno accetta, e la difficoltà; a mano, con il cestino o con il carrello; che cosa si ricorda di ogni gruppo; minimo e massimo del magazzino | Persone fatte a pezzi, con bambini e anziani; cestini e carrelli; scaffalature; conserve, colazione, snack, bevande | Folla composta a pezzi, gruppi che camminano insieme, carrelli che si riempiono | Scheda del cliente; magazzino con minimo e massimo; Costruisci con dieci categorie e la ricerca; la difficoltà in «Nuova partita»; in «Prezzi» solo i prodotti sbloccati, più la merce rimasta (decisione 96, SC-82) |
| **2. La corsia e la fila** | Scelta della cassa, pazienza, soddisfazione, spesa abbandonata e recupero; la sala curata (CL-162); terreni ed edificio che si ingrandiscono, con il piazzale; la via del camion; dentro, muri, vetri e porte per fare le sezioni (decisione 80); 💡 ciò che sta sopra un altro arredo si sposta con lui (CO-69) | Muretto, parete di vetro, divisorio con finestra, ingresso interno a due ante; ortofrutta, frigoriferi e freezer, celle, casse, piante da banco; frutta, verdura, surgelati, carne e pesce | File, soste, buste e spese a terra; l'edificio che cresce; il camion con una via che cambia; una prova piccola del piazzale | La visita finita; gli avvisi della fila; le vendite di ogni prodotto; terreni, porzioni, stanze, «Sostituisci» |
| **3. Il quartiere** | Affluenza, attrattiva, recensioni, stelle, ritorni; auto e parcheggio; i conti della giornata; esperienza e tappe | Automobili, moto e biciclette; gli arredi del piazzale, piante, luci | Il giorno che gira, sera e notte; poi il traffico nel piazzale; 200 clienti insieme | Stelle, recensioni, attrattiva, rinunce e ritorni; parcheggi; riepilogo della sera |
| **4. I conti** | Spese, tasse, utile e saldo, rosso, prestiti, liquidazione; i progetti di parcheggio; partite automatiche di trenta giorni, che cercano errori e conti che non tornano | Porta automatica, insegna media e grande; ritocchi | L'insegna che cresce; le misure finali in Helium | Finanze e statistiche; i progetti di parcheggio, anche da personalizzare e salvare |

Quale regola finisce in quale giro, chi la costruisce, che cosa si prepara prima e quali regole della fase 1 cambiano è in [fasi/fase-2.md](fasi/fase-2.md). Nel terzo giro sono in due le Regole, uno per il quartiere e uno per il piazzale; nel terzo e nel quarto sono in due Sito e tablet. *Perché:* il terzo è il più pieno, e quasi tutte le finestre nuove stanno negli ultimi due.

All'inizio del primo giro c'è una **sosta**: Manuel guarda un esempio di ogni famiglia di persone, confezioni, banchi e auto, prima che se ne facciano tanti.

Edificio e terreni crescono nel secondo giro perché nei primi due arrivano 84 prodotti, i carrelli e le file: nella sala di partenza, 120 caselle, non ci starebbero.

**Si chiude quando**
- La visita di Elena funziona (guida 37 e 105): con il latte paga 13 €, senza latte esce, e dalla sua scheda si arriva al frigo vuoto.
- In un sabato pieno i conti tornano (guida 49): arrivati = entrati + rinunce fuori; entrati = acquisti + uscite senza acquisti.
- Gli esempi della guida sul prestito e su chi riparte dopo aver finito i soldi danno gli stessi numeri (SO-E13, SO-E14).
- Dopo un sabato pieno il negozio si svuota da solo: nessuno resta fermo davanti a uno scaffale o a una cassa.
- Le partite automatiche giocano trenta giorni, nelle tre difficoltà, senza un errore e con i conti che tornano ogni sera. **Quanto si guadagna non si misura** 💡: quanto dura il negozietto lo giudica Manuel giocando.
- Le partite cominciate nella fase 1 si aprono tutte, e vanno avanti.
- Con 200 clienti, le auto e la sera, in una partita pronta, il gioco resta a 60 fotogrammi al secondo o più nel browser di Manuel, e nessun fotogramma dura più di 50 millesimi (`tecnica/negozio-3d.md`, 10).

---

## Fase 3: La squadra

Le persone, i turni e l'albero. Si delega **il lavoro**: i primi gradini della decisione 10.

Ruoli di questa fase: cassiere, scaffalista, magazziniere, addetto alle pulizie, guardia, assistente alle casse automatiche.

| Giro | Regole | Modelli | Negozio 3D | Sito e tablet |
|---|---|---|---|---|
| **1. Si assume** | Candidati, contratti, preferenze, ruoli, postazioni, paghe; il cassiere al lavoro | Arredi del personale; le divise | Dipendenti con la divisa, alla cassa | Personale, candidati, assunzione con la conferma, divise |
| **2. I turni** | Ore per giorno e per settimana, pause, energia, umore, dimissioni | Sala pausa; magazzino | Pause, sedersi, dare il cambio | Il calendario con i turni da trascinare |
| **3. Chi fa cosa** | Incarichi e loro ordine, rifornimento, scarico, casse automatiche; punti e nodi dell'albero, con le prime automazioni: soglia di scorta, rifornimento, avvisi di coda, seconda cassa | Casse automatiche; gastronomia, casa, cura personale, animali, cucina | Portare, rifornire | L'albero di sviluppo; la sezione «Regole» con le prime deleghe e i primi automatismi; la scheda che dice chi sta facendo cosa |
| **4. Quando i conti non tornano** | Pulizia, furti, sicurezza; «Fermalo», per chi esce senza pagare | Sicurezza, luci, insegne | Macchie, ladri, allarmi, scopa e mocio | Protezioni dai furti; merce che manca nel riepilogo; produttività |

**Si chiude quando**
- Un reparto lavora un turno intero senza che il giocatore intervenga (guida 90).
- Tutti gli esempi di turni della guida (pag. 72) danno l'esito giusto, e valgono anche i limiti di 40 e 20 ore.
- Una cassa resta aperta 24 ore con le pause coperte.
- Una paga non saldata porta alle dimissioni dopo sette giorni (guida 69).
- L'esempio di utile e saldo della guida (pag. 62) dà gli stessi numeri. È qui e non nella fase 2 perché comprende stipendi e merce rubata.
- Chi lavora sempre contro le sue preferenze perde umore, e la scheda dice perché.
- In dieci scene viste dalla distanza normale Manuel trova chi sta uscendo senza pagare almeno nove volte, e con un clic il proprietario lo prende.
- Le partite automatiche dicono quanto dura il minimarket, a confronto con le ore di SO-74: 15 per il giocatore esperto, 20 per il normale, 27 per il tranquillo. E dicono che, con gli stessi soldi, un negozio che vende un po' di tutto guadagna più di uno che vende una cosa sola (SO-81, decisione 44).

---

## Fase 4: L'ipermercato

Più piani, tutti i reparti, le stagioni. È la fase con più contenuto.

Nessun ruolo nuovo: il lavoro cresce, le mansioni sono quelle della fase 3.

| Giro | Regole | Modelli | Negozio 3D | Sito e tablet |
|---|---|---|---|---|
| **1. Si sale di un piano** | Piani, scale, scale mobili, ascensori, montacarichi; percorsi fra i piani | Strutture fra i piani; abbigliamento e moda | Vista per piano, persone che salgono e scendono | Scelta del piano, costruire in altezza |
| **2. I reparti grandi** | Ingombranti, servizi ai clienti | Elettronica, elettrodomestici, arredamento, sport, bricolage | Mobili ed elettrodomestici in sala, carrelli con sopra una lavatrice | Schede dei reparti nuovi e dei servizi |
| **3. Le stagioni** | Calendario delle feste, domanda per stagione | Panetteria e dolci; cartoleria, giocattoli; addobbi | Neve, foglie, fiori, vetrine di stagione | Calendario |
| **4. Bello da vedere** | Effetto di ambiente e servizi sull'attrattiva | Decorazioni, atrio, fontane | Colori e finiture, luci di notte, musica dei diffusori, prestazioni con 400 clienti | «Dipingi» anche sugli arredi, combinazioni salvate, mappa dei percorsi |

**Si chiude quando**
- I 244 prodotti di base sono tutti nel gioco, e 258 arredi su 266: mancano solo gli otto degli uffici, che arrivano nella fase 5 con chi decide. Un controllo automatico verifica per ognuno modello, nome in due lingue, ingombro, prezzo, nodo e compatibilità, e che il gioco riesca a disegnarne la miniatura.
- Un sabato con 400 clienti su tre piani resta a 60 fotogrammi al secondo o più nel browser di Manuel, sul suo Mac. Per averne così tanti insieme servono circa 16 casse e più di un ingresso: il negozio di prova li deve avere.
- Una lavatrice presa al secondo piano scende in ascensore sul carrello, si paga alla cassa e finisce nell'auto.
- Un anno intero di 56 giorni passa senza errori, con le feste e le stagioni.
- Con tutti i reparti il negozio vario vince ancora (SO-81), e ogni reparto nuovo si ripaga (SO-84).

---

## Fase 5: L'autonomia

Si delega **la decisione**: gli ultimi gradini. Poi si tara tutto e si va online. Cinque nodi di Automazione ci sono già dalla fase 3: «Casse automatiche» con i due che richiede (guida 88), e due che aiutano chi rifornisce gli scaffali.

Ruoli di questa fase: caporeparto, addetto acquisti, responsabile del personale, responsabile della sicurezza, direttore.

| Giro | Regole | Modelli | Negozio 3D | Sito e tablet |
|---|---|---|---|---|
| **1. Chi decide** | Caporeparto, acquisti, turni, assunzioni, direttore; riserva di cassa, che chi compra non può toccare | Gli otto arredi degli uffici; le 45 varianti | Uffici e capi al lavoro | In «Regole»: limiti, proposte da approvare, chi decide che cosa |
| **2. Le regole automatiche** | Previsioni della domanda, proposta d'ordine e ordini automatici, gestione delle code, priorità, registro degli incarichi | Varianti; ritocchi; l'ipermercato del menu | Segnali di chi si muove e perché | Previsioni; in «Regole»: priorità e registro |
| **3. Il ritmo giusto e online** | Taratura con le partite automatiche, le tre difficoltà | Peso dei file | Menu animato, suoni e musica finali | Manuale e inglese riletti per intero; pubblicazione, copie, informativa sulla privacy |

**Prima di andare online, domande per Manuel**
- Approvare l'informativa sulla privacy: si raccolgono le email. Serve anche un indirizzo a cui scrivere per far cancellare i propri dati.
- Quanto spazio del mini PC dare alle partite. All'80% arriva un avviso a lui; alla fine si fermano solo le registrazioni nuove, e chi gioca già continua a salvare. Solo se su tutto il disco restano meno di 20 GB le partite aspettano nei browser, perché lì ci sono anche gli altri suoi siti (PA-126).
- Gli **account abbandonati** che hanno delle partite: toglierli dopo due anni senza accessi, dicendolo alla registrazione e nell'informativa (consigliata), dopo un anno, oppure mai? Quelli che in 30 giorni non hanno mai salvato niente si tolgono già da soli (PA-13).
- L'avviso sullo spazio si legge nella dashboard del mini PC, che è un altro progetto: va bene aggiungerle una riga?
- Creare con lui `retailempire.mezzalab.eu` in Cloudflare e preparare il mini PC. I comandi sul mini PC li lancia lui.

**Si chiude quando**
- Il negozio va avanti da solo per una settimana di gioco. Se qualcosa si ferma, il registro dice perché.
- Le partite automatiche arrivano all'ipermercato autonomo in 60-100 ore (guida 66). Le prime simulazioni dicono 75, 92 e 111 ore, secondo quanto si gioca svelti, e 61 senza un acquisto inutile (SO-74): le 40 di chi gioca al meglio non si raggiungono, e va bene così se le altre tornano. Le pause non sono contate: chi costruisce con calma ci mette di più.
- Manuel ha provato il gioco anche con Firefox, Safari e un PC Windows senza scheda grafica potente (decisione 60): chi si registra può avere qualunque browser.
- Il gioco è online, la registrazione funziona e una copia del database è stata ripristinata davvero.

---

## Quanto c'è da costruire

I numeri vengono dal catalogo, dove ogni voce ha la sua fase. Le **forme** sono i modelli delle confezioni: la stessa serve a più prodotti, cambiando ciò che c'è stampato. I **kit** sono gruppi di pezzi con cui si montano più arredi. Sono la misura vera del lavoro di modellazione: 170 cose da disegnare, non 556.

| Fase | Arredi | Prodotti | Ruoli | Nodi | Forme nuove | Kit nuovi |
|---|---|---|---|---|---|---|
| 1 | 10 | 20: dispensa, banco frigo. In più le buste di carta, che non si vendono | – | – | 19 | 5 |
| 2 | 89 | 84: conserve, colazione, snack, bevande con quattro alcolici, frutta, verdura, surgelati, carne e pesce | – | – | 22 | 24 |
| 3 | 75 | 50: gastronomia, pulizia della casa, cura personale, animali, cucina e tavola | 6 | 90 | 13 | 26 |
| 4 | 84 | 90: forno, cartoleria, giocattoli, moda, elettronica, elettrodomestici, arredamento, sport, bricolage | – | 50 | 38 | 23 |
| 5 | 8 | 45 varianti | 5 | 12 | – | – |
| **Totale** | **266** | **244 + 45**, e le buste | **11** | **152** | **92** | **78** |

In più ci sono i 36 pezzi dell'edificio, dal muro alla scala mobile, con insegne e terreni: 10 nella fase 1, 11 nella 2 e 15 nella 4 (`docs/catalogo/struttura.csv`).

## Che cosa tocca a Manuel

| Quando | Cosa |
|---|---|
| Prima di ogni fase | Dire «inizia la fase N» e rispondere alle domande della fase |
| All'inizio della fase 1 | Scegliere lo stile fra tre |
| Ultimo giro della fase 1 | Lasciare Helium in vista per due minuti, mentre l'assistente ci misura la scena di carico |
| Fase 1, il 30 dicembre 2026 | Scegliere il logo e i suoni: **fatto**, l'insegna con la busta-corona (decisione 91) e i 16 suoni rifatti con Codex (decisione 92) |
| Fase 2, il 1° gennaio 2027 | Approvare i disegni delle finestre: **fatto**, otto tavole (decisione 104) |
| Fase 2, all'inizio del primo giro | Guardare la sosta, **tutta approvata** (decisioni 105 e 106): otto clienti, un bambino, cestini e carrelli; le prime confezioni, i banchi di frutta, pesce e carne, un'auto |
| Dopo la fase 2, o a gioco finito | Preparare con Codex i suoni che mancano, da [SUONI.md](SUONI.md) (decisione 103) |
| Alla fine di ogni fase | Giocare, dire cosa sistemare, dare l'ok per `main` |
| Fase 4 | Ascoltare e scegliere i brani dei diffusori |
| Fase 5 | Approvare l'informativa; Cloudflare; i comandi sul mini PC; giocare una partita vera; provare il gioco in Firefox, in Safari e su un PC Windows |

## Che cosa può andare storto

| Rischio | Quando lo si scopre | Che cosa si fa |
|---|---|---|
| 400 persone e migliaia di prodotti sono troppi per il browser | Una prima prova, fatta il 23 dicembre 2026, è andata bene: 400 persone e 20.000 confezioni in meno di 7 millesimi di secondo a fotogramma. Si rimisura alla fine della fase 1 con il gioco vero | Si corregge il modo di disegnare prima di riempire il catalogo |
| Lo stile dei modelli non piace | Inizio della fase 1 | Si cambia dopo tre modelli, non dopo trecento |
| Una fase produce troppi modelli e la qualità cala | A ogni giro, guardandoli affiancati nel gioco | Si lavora per famiglie: approvato il primo, gli altri ne riusano i pezzi |
| I pezzi delle quattro officine non combaciano | A ogni giro, quando si uniscono | Formati comuni scritti prima; cambiarli passa dal direttore |
| L'economia è noiosa o impossibile | Giocando, a ogni fase; dalla 3 anche con le partite automatiche | Nella fase 2 i numeri li ritocca Manuel; poi le partite automatiche dicono dove ci si annoia o ci si blocca |
| Il gioco pesa troppo da scaricare | A ogni unione | Un controllo automatico ferma chi supera il limite |
| Il lavoro si interrompe a metà per i limiti d'uso | In qualunque momento | Commit piccoli e frequenti, mandati sul ramo: si riprende dall'ultimo |

## Dopo la fase 5

Le idee della guida per il futuro (pag. 118-122) e la conferma dell'email. Si decidono solo a gioco finito.

**L'app per Mac e Windows** (decisione 89). Il gioco web si chiude in un'app che si scarica: il codice resta uno solo, e non si rifà in Godot, Unity o Unreal.
Per non far comparire «sviluppatore sconosciuto» servono la firma di Apple e un certificato per Windows, oppure un negozio come Steam o il Microsoft Store: i prezzi sono nella decisione, da ricontrollare allora.
Non si comincia senza il via di Manuel.
