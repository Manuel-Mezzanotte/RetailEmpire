# Le partite automatiche

Per chi scrive `npm run play:auto`, e per chi ne legge i risultati. **Nella fase 2 servono a trovare errori e conti che non tornano,** non a misurare quanto si guadagna (sezione 1). **Quali numeri devono uscire** nelle altre fasi lo dice il capitolo 5, «Quanto dura la partita» (SO-78, da SO-71 a SO-84). Qui c'è **come si gioca** per ottenerli: chi sono i quattro giocatori finti, che cosa comprano, in che ordine, e quali altri negozi si mettono a confronto.

✅ vuol dire provato con i modelli del 25 dicembre 2026: programmi che rifanno clienti, conti e magazzino, ma non fanno camminare nessuno. Che cosa semplificano è nella sezione 10. 💡 è una scelta nostra, ❓ è da provare nel gioco vero.

I codici a tre cifre, come 017, sono gli arredi di [arredi.csv](../catalogo/arredi.csv).

---

## 1. Quali partite, in quale fase

| Fase | Partita | Che cosa deve dire |
|---|---|---|
| 1 | I tre giocatori delle prime settimane, per 21 giorni, senza portacestini, frutta, dipendente, tasse e utenze | Con le liste di CL-12 e senza olio il primo frigo arriva il giorno 11, 11 o 17, e gli utili sono quelli della tabella di SO-71 ✅ |
| 2 | Gli stessi, per trenta giorni, nelle tre difficoltà, con utenze, tasse e un prestito | **Nessun guadagno da confrontare** 💡. Ogni mezzanotte i conti tornano: saldo = partenza + soldi di tutti i giorni (SO-34); arrivati = entrati + rinunce fuori; entrati = acquisti + uscite senza acquisti (CL-133). Nessuno resta fermo, nessuna mossa dà errore, e la partita si riapre identica. *Perché:* quanto dura il Negozietto lo giudica Manuel giocando (SO-78) |
| 2 | Le partite pronte della fase ([fase-2.md](../fasi/fase-2.md), 7), per una settimana | Gli stessi conti, con il negozio grande e pieno |
| 3 | I quattro giocatori, fino alla fine del Minimarket | Le prime due righe di SO-74, la seconda colonna di SO-75 |
| 3 | I negozi a confronto, con i prodotti delle fasi 1, 2 e 3 | SO-81, le righe della fase 3 |
| 3 | Il negozio del normale a fine Minimarket, con e senza sicurezza | SO-85, la colonna del Minimarket |
| 4 | I negozi a confronto, con tutti i reparti | SO-81 per intero, SO-84 |
| 5 | I quattro giocatori, dall'inizio alla fine, nelle tre difficoltà | SO-74, SO-83, SO-75, SO-72, SO-73, SV-10 |
| 5 | Le stesse prove dei prezzi e dei ladri, a fine Minimarket, Supermercato e Ipermercato | SO-11 e SO-85 per intero |

Di quanto un numero può essere diverso lo dice SO-78. Nella fase 4 i n. 28 e 48 si saltano: caporeparto e responsabili arrivano nella fase 5. Senza di loro il vario con la terza somma guadagna circa 600 € al giorno in più ✅.

**Quante partite.** 💡 Le prime settimane si giocano 20 volte, ogni volta con un altro seme: vale il giorno in cui ci è arrivata metà delle partite. Dal Minimarket in poi bastano quattro partite e si fa la media. ✅ I modelli ne hanno giocate otto: quelle dello stesso giocatore differiscono al massimo di 2 ore.

**Quanto ci mette.** Una partita intera è di 240-440 giornate, fra tre e quattro su dieci da ipermercato. Con le regole vere una di quelle costerà forse da tre a cinque secondi ([TECNICA.md](../TECNICA.md), 9): una partita, quindi, da 10 a 20 minuti ❓. Perciò 💡 `npm run play:auto` gioca una partita per giocatore, nel Medio, una per processore. Le altre difficoltà, le quattro partite e i negozi a confronto si lanciano a parte, con `-- --full`, prima di toccare i numeri dell'economia.

---

## 2. Regole per tutti

- **Stessi comandi, stesse pagine.** Un giocatore finto manda i comandi di [formati.md](formati.md) e legge le pagine del tablet. Non guarda dentro lo stato: se gli manca un numero, manca anche a chi gioca davvero.
- **Medio, prezzi consigliati, orario proposto** (08:00-20:00, PA-59), tranne nelle partite che servono a cambiarli.
- **Il giorno comincia alle 05:00.** La sera, uscito l'ultimo cliente, il giocatore compra e ordina; poi salta a tre ore prima dell'apertura (PA-78). Una giornata è quindi di 15 minuti veri: 12 a negozio aperto, 3 di preparazione. Il primo giorno apre alle 10:00, perché prima monta cassa e scaffali.
- **Le ore vere** sono i minuti di gioco passati fuori dal salto, diviso 3.600: un minuto di gioco è un secondo vero. Le pause non contano, perché la guida parla di ore «di gioco attivo» (pag. 66). Chi si ferma a costruire con calma ci mette di più.
- **Ogni arredo ha il suo posto fin dall'inizio.** Un programma non sa arredare. 💡 Si prepara il disegno del negozio finito, con il posto di ogni acquisto della sezione 5 e le caselle di edificio che gli servono, e lo si controlla una volta con `src/rules/placement`. Ne servono tre: uno per il normale e il tranquillo, uno a testa per i due migliori. Il primo il secondo piano non lo costruisce. L'esperto apre Moda, Bricolage, Elettronica ed Elettrodomestici prima di averlo: per lui quei reparti stanno al piano terra.
- **I nodi.** Prima di ogni acquisto il giocatore apre i nodi che servono ai suoi prodotti, arredi, strutture e persone ([nodi.csv](../catalogo/nodi.csv)), con quelli che vengono prima (SV-17). Con il n. 18 apre anche «Accesso aggiuntivo», per i due raccordi. I clienti chiedono tutte le famiglie aperte così, anche quelle che il negozio non vende ancora (CL-38).
- **Se gli mancano i punti** chi segue l'elenco aspetta. Gli altri due passano al primo acquisto della loro riga per cui li hanno, e aspettano solo se non ce n'è nessuno. La partita scrive quanti giorni. Se sono troppi si guarda prima quali arredi vogliono un nodo caro, poi le soglie (SV-05). ✅ Nei modelli succede solo ai due migliori, soprattutto per i n. 48, 50 e 53: nel Medio aspettano in tutto 7 e 19 giorni di gioco, nel Facile 19 e 42, nel Difficile mai. Va bene così 💡: chi non spreca niente ha i soldi prima dei punti.

**Che cosa scrive ogni partita:** giorno, ora vera e costo di ogni acquisto; i conti di SO-75 alla fine di ogni tappa; livello e PS; il saldo più basso; quanti giorni passano fra un acquisto e l'altro; quante volte il giocatore ha aspettato i punti, un posto in magazzino o un terreno.

---

## 3. Le prime settimane

Il proprietario è solo, con 1.500 €. Prima di aprire compra la cassa compatta (108), un collo di buste di carta (ME-111), gli scaffali piccoli (001) della tabella, uno per prodotto, e la merce, con le regole qui sotto.

|  | Esperto | Normale | Tranquillo |
|---|---|---|---|
| Scaffali piccoli prima di aprire | 3 | 2 | 2 |
| Scaffali piccoli prima di pensare al frigo | 3 | 3 | 4 |
| Primi prodotti, nell'ordine | riso, spaghetti, penne | spaghetti, riso, penne | spaghetti, penne, riso |
| Secondi fra un incarico e il successivo | 1 | 2 | 4 |
| Ordini durante il giorno | 10:00, 12:00, 14:00, 16:00 | 10:00, 13:00, 16:00 | 13:00 |
| Compra qualcosa | 95 sere su 100 | 80 sere su 100 | 50 sere su 100 |
| Tiene sempre da parte | 40 € e la merce di 0,3 giorni | 60 € e la merce di 0,4 giorni | 100 € e la merce di 1 giorno |
| Lo scaffale di deposito | dopo il frigo | dopo il frigo | prima del frigo |
| Per assumere vuole da parte | 1 paga settimanale | 1 paga settimanale | 1,5 paghe settimanali |

Dopo quei tre prodotti si va nell'ordine di [prodotti.csv](../catalogo/prodotti.csv). L'olio d'oliva entra con «Colazione» (decisione 83).

**Come ordina.** Alle ore della tabella, e la sera dopo gli acquisti.
1. Guarda ogni prodotto che ha un ripiano: pezzi in sala, nel retro e in viaggio.
2. Lo ordina se ne ha per meno di 1,6 giorni, contando la vendita media degli ultimi quattro. Se non ha ancora venduto conta 8 pezzi al giorno; se non ne vende conta 1.
3. Comincia da quello che finisce prima. Di ognuno prende tanti colli quanti ne stanno sul ripiano: almeno uno, al massimo quattro.
4. Toglie i colli che il tablet rifiuta perché non ci stanno (ME-30), e quelli che lo lascerebbero con meno di 20 € (100 € prima di aprire).

**Le buste di carta** le ordina prima di tutto, contandole allo stesso modo: quante ne escono in 1,6 giorni, o 90 al giorno finché non ne è uscita nessuna. Ne prende i colli che servono per arrivarci. *Perché per prime:* un collo costa 5 €, e senza buste si ferma tutto (CL-160).

L'ordine della sera arriva prima dell'apertura, quelli del giorno dopo due ore.

**Che cosa compra la sera.** Al massimo sei cose, in quest'ordine. Tiene da parte ciò che dice la tabella, un decimo dell'utile della settimana per le tasse e la parte di paga già maturata. Ai punti da 1 a 5, se i soldi non bastano, si ferma e aspetta; negli altri passa al punto dopo.
1. Gli scaffali piccoli (001) fino a quelli della tabella, uno per prodotto: 150 € più 35 € per la merce.
2. Uno scaffale di deposito (118), se per lui viene prima del frigo.
3. Il frigo a una porta (016), quando ha 2 PS: 1.000 € più 150 € per la merce. Ci mette i primi cinque prodotti del Banco frigo, nell'ordine di prodotti.csv: uova e mozzarella renderebbero di più, ma vengono dopo. *Perché così:* con quelle due la terza settimana di SO-71 sembrava più ricca. Subito dopo lo scaffale di deposito, se non l'ha già.
4. Dalla fase 2 il portacestini (175), 500 €: uno solo, per sempre (decisione 101). Dalla 3 quando ha il suo nodo.
5. Il primo dipendente, se nell'ultima settimana ha guadagnato in media più di 70 € al giorno. È il part-time che costa meno fra i cinque candidati di quel giorno (SQ-13), da 250 a 325 € a settimana: sta alla cassa dalle 16:00 alle 20:00, da mercoledì a domenica.
6. Un altro scaffale di deposito, uno a sera, se oggi un ordine non ci stava, cioè il tablet ha rifiutato almeno un collo, e quel prodotto finisce in meno di un giorno. I freschi non contano: lì non ci vanno.
7. Le cassette di frutta (034), quando ha 1 PS: 80 € più 30 €, una per prodotto, fino a venti prodotti in sala. Lo stesso punto apre anche la Verdura.
8. Altri scaffali piccoli, uno per prodotto.

I punti 7 e 8 aspettano se negli ultimi due giorni i clienti hanno trovato meno di 75 articoli su 100: prima si riempie ciò che c'è già.

**Che cosa fa durante il giorno.** Se in una cassa restano meno di 50 buste ce le porta subito. Va alla cassa se ci sono due gruppi in fila, se il primo aspetta da 6 minuti o se non c'è niente da rifornire. Altrimenti riempie il ripiano più vuoto, e subito dopo clicca anche il secondo più vuoto: nello stesso viaggio porta un collo per ognuno (ME-58). Anche con le buste porta un altro collo. Dalla fase 3, se non serve né l'una né l'altra cosa, pulisce. Ogni volta che cambia lavoro è il giocatore a dirglielo, e passano i secondi della tabella: anche per tornare alla cassa si preme «Servi» (PA-34). Finché resta lì, invece, serve un cliente dopo l'altro. ✅ Il normale gli dà una quarantina di incarichi al giorno.

**Il Negozietto finisce** la sera in cui ha il frigo, il dipendente e venti prodotti (SO-80). A quel punto ha circa cinque scaffali di deposito. ✅

---

## 4. Dal Minimarket in poi

I quattro giocatori sono quelli di SO-82. Chi gioca senza un acquisto inutile comincia come l'esperto della sezione 3.

**Ogni sera** compra al massimo una cosa.
1. Sceglie il prossimo acquisto, solo fra quelli della tappa in cui è. Chi segue l'elenco prende il primo della sezione 5. Gli altri due prendono il primo della loro riga nella sezione 6.
2. Salta quelli che non si possono ancora fare: mancano il terreno, il piano sotto o il magazzino (sezione 7). Lo stesso vale se dopo non resterebbe spazio per gli acquisti che seguono.
3. Calcola la riserva: la merce venduta in un giorno medio dell'ultima settimana più un quinto, due giornate di paghe, 100 €. La moltiplica per il numero della sua colonna in SO-82.
4. Dal saldo toglie le paghe già maturate, un decimo dell'utile della settimana per le tasse e la rata del lunedì. Se con quello che resta paga l'acquisto e tiene la riserva, conta una sera. Compra quando ne ha contate quante dice la sua colonna. Le sere sono di fila: se una sera non li ha ricomincia da capo.

**Il lunedì, il prestito.** Se non ha i soldi per l'acquisto e la riserva chiede ciò che manca, arrotondato ai 100 € sopra e mai meno di 500 €. Lo chiede solo se sta nella sua parte del massimo di SO-56: tutto per i primi due, metà per il normale. La metà si conta sul terzo di SO-56, poi si tolgono le rate già aperte. Il tranquillo non ne chiede.

**La fine.** Dopo l'ultimo acquisto passano 14 giorni in cui il negozio va avanti da solo: sono le ultime ore della Direzione. I conti di SO-75 invece si leggono a parte: finita una tappa si salva la partita, la si manda avanti quattro settimane senza comprare, e si fa la media delle ultime due. In quelle quattro settimane rifà turni e ordini ogni giorno.

**Sprechi.** Nei modelli l'esperto ottiene il 95% dell'utile, il normale l'88%, il tranquillo l'80%. Nel gioco vero 💡 lo spreco si gioca: il normale rifà i turni e gli ordini una volta a settimana invece che ogni giorno, il tranquillo ogni due settimane. Se così l'utile è diverso di più di 5 punti si cambia ogni quanto lo fanno ❓.

---

## 5. L'elenco degli acquisti

Il costo comprende gli arredi e la merce per riempirli, non l'edificio. Le caselle si pagano a parte quando quelle libere non bastano: 25 € l'una al piano terra, 40 € al secondo piano (CO-38). Si parte da 155 caselle di edificio, di cui 45 ancora libere, quattro posti auto e una cassa. ✅ Ogni esempio, dal catalogo, costa quanto la cifra scritta con uno scarto del 10% al massimo.

| N. | Tappa | Che cosa | Costo | Caselle | Per esempio |
|---|---|---|---|---|---|
| 1 | Minimarket | Secondo frigo, a due porte | 1.425 € | – | 017, merce 175 € |
| 2 | Minimarket | Il resto della frutta | 560 € | 30 | 037, 042, merce 150 € |
| 3 | Minimarket | Verdura | 1.060 € | 30 | tutto il reparto (sezione 6) |
| 4 | Minimarket | Deposito, sala pausa, seconda cassa, carrelli | 3.620 € | – | 118, 130, 138, 4 × 139, 147, 108, 177 |
| 5 | Minimarket | Due scaffali grandi di magazzino | 1.850 € | – | 2 × 120 |
| 6 | Minimarket | Terreno piccolo e 4 posti | 5.770 € | – | terreno 3.000 €, lavori 2.500 € con lampione e attraversamento, 130 |
| 7 | Minimarket | Colazione | 2.100 € | 45 | tutto il reparto (sezione 6) |
| 8 | Minimarket | Bevande | 4.150 € | 60 | tutto il reparto (sezione 6), più 149, 150 |
| 9 | Supermercato | Conserve | 2.000 € | 45 | tutto il reparto (sezione 6) |
| 10 | Supermercato | Scaffalature portapallet | 5.850 € | – | 2 × 122, 130 |
| 11 | Supermercato | Snack | 2.000 € | 45 | tutto il reparto (sezione 6) |
| 12 | Supermercato | Secondo terreno piccolo e 4 posti | 5.520 € | – | terreno 3.000 €, lavori 2.500 € |
| 13 | Supermercato | Celle per freschi e surgelati | 8.200 € | – | 125, 126 |
| 14 | Supermercato | Surgelati | 4.000 € | 60 | tutto il reparto (sezione 6) |
| 15 | Supermercato | Terza cassa, a nastro | 1.800 € | – | 109, 115, 116, 117 |
| 16 | Supermercato | Carne e pesce | 6.200 € | 60 | tutto il reparto (sezione 6) |
| 17 | Supermercato | Luci, piante, insegne | 3.500 € | – | 282, 6 × 199, 201, 2 × 250 |
| 18 | Supermercato | Terreno medio e 16 posti | 22.100 € | – | terreno 10.000 €, 16 posti, raccordi 1.200 €, 130 |
| 19 | Supermercato | Pulizia della casa | 1.700 € | 60 | tutto il reparto (sezione 6) |
| 20 | Supermercato | Cura personale | 1.700 € | 60 | tutto il reparto (sezione 6) |
| 21 | Supermercato | Animali | 2.000 € | 60 | tutto il reparto (sezione 6) |
| 22 | Supermercato | Secondo terreno medio | 10.000 € | – | solo il terreno, per l'edificio |
| 23 | Supermercato | Altri 8 posti | 5.340 € | – | 8 posti |
| 24 | Supermercato | Seconda gondola per le bevande | 1.600 € | 12 | 006, merce 150 € |
| 25 | Supermercato | Carrelli merci e quarta cassa | 4.500 € | – | 3 × 131, 109, 115, 116, 117 |
| 26 | Supermercato | Guardia, varco, telecamere | 5.200 € | – | 163, 2 × 168, 2 × 165, 171, 4 × 170 |
| 27 | Supermercato | Gastronomia | 4.500 € | 60 | tutto il reparto (sezione 6) |
| 28 | Supermercato | Caporeparto | 1.500 € | – | 154, 148, 149, 150 |
| 29 | Ipermercato | Cucina | 3.000 € | 90 | tutto il reparto (sezione 6) |
| 30 | Ipermercato | Cartoleria | 2.700 € | 90 | tutto il reparto (sezione 6) |
| 31 | Ipermercato | Giocattoli | 4.500 € | 110 | tutto il reparto (sezione 6) |
| 32 | Ipermercato | Altro magazzino: portapallet, cella, ingombranti | 13.350 € | – | 122, 125, 3 × 123, 130, 2 × 131 |
| 33 | Ipermercato | Altre 3 casse a nastro | 6.400 € | – | 2 × 109, 110, 3 × 116, 115, 3 × 170 |
| 34 | Ipermercato | Forno | 5.500 € | 90 | tutto il reparto (sezione 6) |
| 35 | Ipermercato | Bagni, panche, decorazioni | 8.400 € | – | 2 × 192, 4 × 187, 188, 193, 8 × 199 |
| 36 | Ipermercato | Terreno grande e 24 posti | 49.470 € | – | terreno 30.000 €, 24 posti, raccordi 1.200 €, 2 × 130, 2 × 131 |
| 37 | Ipermercato | Altri ripiani per ciò che va via prima | 13.800 € | 60 | 3 × 006, 020, 038, 039, 3 × 007, 027, 4 × 046, 050, merce 700 € |
| 38 | Ipermercato | Secondo piano: scale e montacarichi | 40.700 € | – | 135, 129, 2 × 149, 2 × 150, scala fissa da 3.000 € |
| 39 | Ipermercato | Moda | 6.200 € | 170 | tutto il reparto (sezione 6) |
| 40 | Ipermercato | Bricolage | 4.500 € | 140 | tutto il reparto (sezione 6) |
| 41 | Ipermercato | Sport | 6.000 € | 170 | tutto il reparto (sezione 6) |
| 42 | Ipermercato | 32 posti e una rastrelliera | 22.440 € | – | 32 posti, 264, 130, 131 |
| 43 | Ipermercato | Elettronica | 15.200 € | 170 | tutto il reparto (sezione 6) |
| 44 | Ipermercato | Secondo terreno grande e 16 posti | 41.840 € | – | terreno 30.000 €, 16 posti, raccordi 1.200 € |
| 45 | Ipermercato | Altre 4 casse, due automatiche | 17.850 € | – | 2 × 112, 2 × 110, 114, 2 × 115, 2 × 116, 2 × 117, 4 × 170 |
| 46 | Ipermercato | Elettrodomestici | 10.000 € | 200 | tutto il reparto (sezione 6) |
| 47 | Ipermercato | Arredamento | 12.000 € | 280 | tutto il reparto (sezione 6) |
| 48 | Ipermercato | Acquisti, responsabile turni, sicurezza | 7.900 € | – | 153, 155, 164, 4 × 166, 2 × 165, 138, 4 × 139 |
| 49 | Direzione | Scala mobile doppia | 45.000 € | – | scala mobile doppia da 45.000 € |
| 50 | Direzione | Direttore e uffici | 6.900 € | – | 156, 157, 172, 2 × 159, 2 × 140, 143, 142 |
| 51 | Direzione | 40 posti, alcuni riservati | 26.600 € | – | 40 posti |
| 52 | Direzione | Capienza doppia dei reparti pieni | 30.400 € | – | 3 × 110, 3 × 116, 3 × 170, 5 × 006, 020, 031, 023, 4 × 046, 050, 048, merce 900 € |
| 53 | Direzione | Atrio, fontana, servizi | 35.000 € | – | 225, 2 × 203, 2 × 252, 192, 200 caselle di atrio da 20.000 € |

I lavori per i posti auto: quattro posti lungo la strada costano 2.500 € (CO-E8). Gli altri vengono dai progetti da 16 e da 8 posti (CO-E9) e costano 665 € l'uno, corsia compresa; in quello da 8 sarebbero 31 € in più, che i conti trascurano. Quando il terreno è nuovo il giocatore ci aggiunge due raccordi, 1.200 € (CO-90). Comprare un terreno e i suoi posti separati cambia la partita di meno di un'ora ✅.

Dal secondo piano in poi (n. 38) ogni casella nuova si costruisce di sopra. Chi segue l'elenco ci mette Moda, Bricolage, Sport, Elettronica, Elettrodomestici e Arredamento; il magazzino resta al piano terra.

**I pezzi senza i quali il negozio si ferma** sono già dentro gli acquisti: non servono sere in più ✅.
- Cestini e carrelli non finiscono mai (decisione 101): il portacestini (175) si compra una volta, alla fine del Negozietto, la fila di carrelli (177) una volta, con il n. 4. Nelle simulazioni se ne compravano altri a ogni parcheggio: i costi qui sono quelli nuovi, le ore di SO-74 quelle di prima. In tutto si spende l'1% in meno 💡.
- Ogni persona che rifornisce ha il suo carrello (130) e, dal n. 25, il suo transpallet (131). Con un transpallet solo mancano 20 articoli su cento alla fine del Supermercato e 26 alla fine dell'Ipermercato, invece di 8.
- Dal n. 26 ogni cassa ha il suo disattivatore (170).
- Bevande e Forno nascono con più ripiani che prodotti, 20 per 14 e 18 per 10, perché se ne prende il doppio (CL-47).
- I n. 24, 37 e 52 danno più ripiani a chi va via prima. Senza, a quella tappa mancano 10, 16 e 9 articoli su cento invece di 8, 8 e 5. I quattro 046, il 048 e il 050 sono per il Forno: chi non ce l'ha non li compra.

**Gli arredi che si vedono e basta, e i varchi,** sono scelti fra quelli che non chiedono un nodo caro 💡: per questo mancano i manichini, il deposito borse e il varco doppio, che pure costa meno di due singoli. ✅ Chi compra tutto l'elenco ha bisogno di 225 PS.

**Quanto si spende, seguendo l'elenco.**

| Alla fine di | Speso nella tappa | Caselle di edificio | di cui al piano terra | Caselle di terreno | Posti auto | Moduli di magazzino |
|---|---|---|---|---|---|---|
| Minimarket | 23.535 € | 275 | 275 | 648 | 8 | 30 |
| Supermercato | 110.760 € | 737 | 737 | 2.304 | 36 | 96 |
| Ipermercato | 347.950 € | 2.307 | 1.177 | 5.760 | 108 | 144 |
| Direzione | 143.900 € | 2.307 | 1.177 | 5.760 | 148 | 144 |

**Che cosa salta chi gioca senza un acquisto inutile:** i numeri 17, 27, 34, 35, 38, 40, 41, 45, 49, 51, 52, 53.

---

## 6. In che ordine comprano i due migliori

Dentro ogni tappa comprano prima ciò che rende di più per ogni euro. ✅ L'ordine è stato cercato una volta, nel Medio, provando dopo ogni acquisto tutti quelli possibili; è uscito uguale in quattro partite su quattro. Un terreno e uno scaffale di magazzino valgono per ciò che permettono di comprare dopo.

Chi gioca senza un acquisto inutile mira al nome Direzione (SO-82). ✅ Comprare anche uno solo dei dodici acquisti che salta non gli accorcia mai la partita. Di un altro reparto potrebbe ancora fare a meno, e finirebbe al massimo due ore prima: li apre lo stesso, perché la prova misuri un negozio come quello di SO-75.

| Tappa | Senza un acquisto inutile | Esperto |
|---|---|---|
| Minimarket | 2, 3, 1, 4, 6, 5, 8, 7 | 2, 3, 1, 4, 6, 5, 8, 7 |
| Supermercato | 25, 21, 12, 10, 19, 20, 22, 13, 16, 14, 11, 15, 9, 23, 18, 26, 24, 28 | 25, 21, 17, 12, 13, 19, 20, 15, 18, 10, 16, 9, 11, 27, 14, 26, 22, 23, 24, 28 |
| Ipermercato | 29, 33, 39, 43, 30, 44, 32, 31, 46, 42, 36, 47, 37, 48 | 33, 29, 43, 39, 35, 36, 32, 46, 31, 34, 30, 45, 44, 42, 40, 37, 38, 41, 47, 48 |
| Direzione | 50 | 51, 49, 52, 50, 53 |

Nel gioco vero si parte da questi. Se un reparto rende molto più o molto meno di così si cambia la riga, non il giocatore 💡.

**I reparti.** Le caselle comprendono metà delle corsie intorno. Di ogni reparto si espongono tutti i prodotti di base, uno per ripiano; i ripiani che avanzano vanno a chi vende di più.

| Reparto | Prodotti | Arredi | Merce per riempirli | Caselle, corsie comprese | Per esempio |
|---|---|---|---|---|---|
| Verdura | 10 | 900 € | 150 € | 30 | 2 × 038 |
| Colazione | 10 | 1.700 € | 400 € | 45 | 006, 007 |
| Bevande | 14 | 3.250 € | 450 € | 60 | 006, 6 × 007 |
| Conserve e salse | 10 | 1.700 € | 300 € | 45 | 006, 007 |
| Snack e dolci | 10 | 1.700 € | 300 € | 45 | 006, 007 |
| Surgelati | 10 | 3.500 € | 500 € | 60 | 031, 027 |
| Carne e pesce | 10 | 5.500 € | 700 € | 60 | 023, 024 |
| Pulizia della casa | 10 | 1.300 € | 400 € | 60 | 3 × 007, 011, 101 |
| Cura personale | 10 | 1.300 € | 400 € | 60 | 106, 2 × 007, 001 |
| Animali | 10 | 1.500 € | 500 € | 60 | 2 × 105, 007, 2 × 001, 011 |
| Gastronomia | 10 | 3.900 € | 600 € | 60 | 053 |
| Cucina e tavola | 10 | 2.000 € | 1.000 € | 90 | 097, 098, 3 × 007 |
| Cartoleria e libri | 10 | 2.000 € | 700 € | 90 | 2 × 091, 088, 089, 090 |
| Giocattoli | 10 | 2.500 € | 2.000 € | 110 | 092, 4 × 094, 2 × 002 |
| Forno e dolci | 10 | 4.900 € | 600 € | 90 | 4 × 046, 050, 048, 049 |
| Moda | 10 | 3.700 € | 2.500 € | 170 | 3 × 067, 2 × 062, 063, 068, 075, 069, 011 |
| Bricolage e giardino | 10 | 3.000 € | 1.500 € | 140 | 2 × 102, 2 × 103, 101, 014 |
| Sport e tempo libero | 10 | 3.500 € | 2.500 € | 170 | 2 × 100, 2 × 099, 2 × 002 |
| Elettronica | 10 | 6.200 € | 9.000 € | 170 | 078, 076, 081, 082, 085, 086 |
| Elettrodomestici | 10 | 4.000 € | 6.000 € | 200 | 2 × 095, 096, 014, 002 |
| Arredamento | 10 | 5.000 € | 7.000 € | 280 | 3 × 104, 2 × 007 |

Gli arredi d'esempio di Pulizia della casa costano 1.450 €, quelli di Animali 1.700 €. La tabella e i n. 19 e 21 tengono le cifre con cui si sono giocate le partite, più basse di 150 e 200 €. ✅ Rigiocate nel Medio con quelle vere, durano le stesse ore.

All'inizio del Minimarket ci sono già i dieci prodotti di Dispensa (001), i primi cinque del Banco frigo (016) e i primi cinque di Frutta (034).

---

## 7. Il magazzino

**Quando serve.** Un reparto nuovo si apre solo se i moduli bastano: due ogni tre prodotti in sala, contando quelli del reparto, meno venti. Con 74 prodotti ne servono 30, con 144 sono 76, con 244 sono 143. Per Surgelati, Carne e pesce e Gastronomia servono prima le due celle (n. 13).

**Come si ordina.** Ogni due ore, dalle 05:00 alle 19:00, e alle 20:00. Di ogni prodotto si compra ciò che serve fino all'arrivo dell'ordine dopo, più un quarto, più un quarto del ripiano; si toglie ciò che c'è già in sala, in magazzino e in viaggio. Si comincia da chi finisce prima, al massimo otto colli per prodotto. Ciò che il tablet rifiuta si riprova all'ordine dopo. Il giocatore prepara gli ordini a mano; dal n. 48 li prepara l'addetto acquisti, e lui conferma (SV-47).

**Chi non ha un modulo.** I prodotti sono più dei moduli. Nei modelli i moduli sono tutti liberi e servono a turno; nel gioco vero il giocatore ne assegna circa metà, ai prodotti che vende di più (ME-106). Gli altri prodotti si ordinano contando anche i pezzi sui ripiani (ME-105, SV-133).

**Come si rifornisce.** Per primo il ripiano più vuoto, quando scende sotto il 40%. Con il carrello (130) si portano 4 colli per viaggio, con il transpallet (131) 12.

✅ Quanti pezzi cercati non si trovano, su cento, nei negozi del giocatore normale:

| Alla fine di | Moduli | Come nell'elenco | Con il doppio dei moduli | Con cinque ordini al giorno | Con un quarto di lavoro in meno | Con i moduli della tappa prima |
|---|---|---|---|---|---|---|
| Minimarket | 30 | 9% | 8% | 12% | 27% | 28% |
| Supermercato | 96 | 8% | 7% | 11% | 23% | 40% |
| Ipermercato | 144 | 8% | 8% | 10% | 21% | 19% |
| Direzione | 144 | 5% | – | – | – | – |

- Nell'Ipermercato 12 moduli su 144 sono per le cose ingombranti (123): di ognuna c'è un pezzo di riserva.
- I modelli dei clienti suppongono che ne manchino 8 su cento, in ogni tappa: qui vanno da 9 a 5, in media 7. Conta molto: con cinque invece di otto la partita del normale dura sei ore in meno.
- **La cosa che pesa di più è il lavoro.** Chi rifornisce porta 80 pezzi all'ora con il carrello e 105 con il transpallet. Con un quarto di ore in meno i ripiani si svuotano, e altro magazzino non serve a niente.

**Le cose ingombranti.** Un ripiano ne tiene una sola (ME-88): quando un cliente la prende resta vuoto finché chi rifornisce non ne porta un'altra dal retro (ME-96); sul transpallet conta come un collo qualsiasi. ✅ Con i ripiani della sezione 6 chi ne cerca una non la trova da 0 a 12 volte su cento; con un ripiano solo per prodotto si arriva a 20. Con due ripiani per ciò che si vende più di una volta ogni due giorni, e uno per il resto, succede al massimo una volta su dieci. Televisori, lavatrici e biciclette vanno via per primi.

---

## 8. La squadra e gli altri conti

Il giocatore assume finché le ore bastano e compone i turni a mano (SQ-37). Le settimane dopo si ripetono da sole (SQ-42); quando cambia qualcosa copia un giorno sugli altri (SQ-179). Dopo ogni incarico rimanda il proprietario alla cassa con «Servi» (PA-34). Le ore di una giornata si contano così, dal primo giorno del Minimarket, al posto del part-time della sezione 3 ✅:

| Lavoro | Ore |
|---|---|
| Casse | 12 per la prima; per le altre, le ore in cui sono aperte × 1,6, che copre turni interi, pause e assenze |
| Rifornire | Pezzi venduti ÷ 80; ÷ 105 dopo il n. 25. Venti minuti per ogni cosa ingombrante |
| Pulire | Gruppi che entrano × minuti ÷ 60. I minuti sono 0,25 + 0,9 × (caselle ÷ 1.000)^0,7 |
| Sempre, qualunque sia la gente | Guardia 12, caporeparto 11, montacarichi 6, uffici 17, direttore 12 |
| Meno il proprietario | 8, finché non arriva il direttore |

Ognuna di queste persone comincia con il suo acquisto. Il proprietario c'è per 12 ore e ne vale 8 ✅: riceve una quarantina di incarichi al giorno, e fra uno e l'altro passano due secondi veri, cioè più di un'ora in tutto. Il resto se ne va a costruire e ad aspettare. Un'ora costa 21,30 €: è una paga di 800 €, a metà fra due stelle e mezza e tre (SQ-20), per 37,5 ore vere. Le casse aperte in un'ora sono i minuti di cassa di quella stessa ora nell'ultimo giorno simile (feriale o fine settimana), più un quarto, diviso 60, per eccesso: almeno una, al massimo quelle comprate.

**I ladri.** Ne entra uno ogni 40 gruppi (SQ-132). Porta via ciò che prenderebbe chi viene da solo con una lista lunga il doppio, senza guardare i prezzi; ciò che manca lo salta, e non si stanca (SQ-133). Dal n. 26 all'uscita c'è sempre una guardia, con il varco: i ladri sono 45 su cento in meno, e di quelli che entrano gliene sfugge uno su nove. Il proprietario non insegue nessuno, e le due telecamere non si contano.

Le altre spese sono quelle del capitolo 5.

---

## 9. Le altre prove

**Stessi soldi, negozi diversi** (SO-81). Ogni negozio nasce già fatto, spende al massimo la somma della sua colonna e va avanti otto settimane; contano le ultime due. Le somme sono ciò che si spende seguendo l'elenco fino alla fine di quella tappa: 27.300, 140.300 e 496.600 €. Sono di prima della decisione 101: con i prezzi nuovi di cestini e carrelli cambiano al massimo di circa il 5%, e le prove non si rifanno nella fase 2.
- **Una cosa sola:** due casse, sei scaffali grandi (002), merce, dieci moduli, tre fioriere (199). Focaccia e telefoni lì non ci stanno: per la prima tre 050, per i secondi due 080. Il resto in terreni e posti auto. Si provano tutti i prodotti e si tengono i due migliori.
- **Piccolo e normale:** i trenta prodotti di Dispensa, Banco frigo e Frutta nell'edificio di partenza, con gli acquisti n. 1, 2 e 4 e otto fioriere (199). Il resto in posti auto.
- **Senza alimentari, solo alimentari e vario:** reparti interi, in un edificio grande quanto serve, con il magazzino della sezione 7 a 117 € a modulo e le celle se servono. Hanno tutti l'acquisto n. 4. Con i soldi che avanzano comprano nell'ordine: posti auto, ma non più di quelli della sezione 5 alla stessa tappa; casse a nastro, 2.000 € l'una; luci e piante; dalla fase 4 i bagni; il secondo piano, se l'edificio passa le 900 caselle; l'atrio, solo se c'è il secondo piano.
- **Il vario con la terza somma** è il negozio finito della sezione 5: ha tutti i reparti.
- **Le famiglie aperte** sono quelle di partenza e quelle di tutti i nodi che servono ai suoi prodotti e ai suoi arredi, compresi i nodi che vengono prima (SV-17). I clienti le chiedono anche se il negozio non le vende (CL-38). I nodi si danno per comprati, senza contare i punti.
- **Carrelli e cestini** in queste prove costavano 100 € per ogni posto auto comprato. Nel gioco, dalla decisione 101, bastano un portacestini da 500 € e una fila di carrelli da 2.000 €.
- **Carrello di rifornimento e transpallet** (130 e 131) servono con la seconda e la terza somma, uno a testa: tre coppie e sette, una sola per chi vende una cosa sola e per il piccolo.
- **Di ogni tipo si mette in gara il migliore.** ✅ Nei modelli è stato cercato: tutti i modi di scegliere i reparti quando sono pochi, seicento a caso quando sono tanti. Poi, partendo dai cinque migliori, si aggiunge, si toglie o si scambia un reparto alla volta finché il guadagno cresce, e i dodici migliori si rigiocano otto volte. Nel gioco vero basta provare quelli della tabella, e due o tre loro vicini 💡.

✅ I negozi migliori. Con l'olio a 4,90 € (decisione 83) le due righe dell'olio si cercano da capo:

| Con i soldi di | Fase | Negozio | Che cosa vende | Posti auto | Casse | Caselle |
|---|---|---|---|---|---|---|
| Minimarket | 3 | Una cosa sola | Olio d’oliva | 18 | 2 | 155 |
| Minimarket | 4 | Una cosa sola | Focaccia | 14 | 2 | 155 |
| Minimarket | 4 | Una cosa sola | Telefoni | 14 | 2 | 155 |
| Minimarket | 3 | Piccolo e normale | 30 prodotti: Dispensa, Banco frigo, Frutta | 12 | 2 | 155 |
| Minimarket | 3 | Senza alimentari | Pulizia della casa, Cura personale, Animali, Cucina e tavola | 8 | 4 | 290 |
| Minimarket | 4 | Senza alimentari | Pulizia della casa, Cura personale, Moda, Cartoleria e libri | 4 | 2 | 400 |
| Minimarket | 3 | Solo alimentari | Dispensa, Frutta, Verdura, Colazione, Bevande, Snack e dolci | 8 | 2 | 260 |
| Minimarket | 3 | Vario | Dispensa, Pulizia della casa, Cura personale, Animali, Cucina e tavola | 8 | 2 | 320 |
| Minimarket | 4 | Vario | Dispensa, Pulizia della casa, Cura personale, Animali, Giocattoli | 8 | 2 | 340 |
| Supermercato | 3 | Una cosa sola | Olio d’oliva | 108 | 2 | 155 |
| Supermercato | 4 | Una cosa sola | Focaccia | 105 | 2 | 155 |
| Supermercato | 4 | Una cosa sola | Telefoni | 105 | 2 | 155 |
| Supermercato | 3 | Piccolo e normale | 30 prodotti: Dispensa, Banco frigo, Frutta | 102 | 2 | 155 |
| Supermercato | 3 | Senza alimentari | Pulizia della casa, Cura personale, Animali, Cucina e tavola | 36 | 12 | 290 |
| Supermercato | 4 | Senza alimentari | Pulizia della casa, Cura personale, Animali, Moda, Cartoleria e libri, Bricolage e giardino, Cucina e tavola, Giocattoli, Sport e tempo libero, Arredamento, Elettronica | 20 | 2 | 1.420 |
| Supermercato | 3 | Solo alimentari | tutto da mangiare, tranne Forno e dolci | 36 | 12 | 515 |
| Supermercato | 3 | Vario | Dispensa, Banco frigo, Frutta, Verdura, Colazione, Bevande, Conserve e salse, Snack e dolci, Surgelati, Carne e pesce, Pulizia della casa, Cura personale, Animali, Gastronomia, Cucina e tavola | 36 | 8 | 785 |
| Supermercato | 4 | Solo alimentari | tutto da mangiare, tranne Gastronomia | 36 | 12 | 545 |
| Supermercato | 4 | Vario | Dispensa, Banco frigo, Surgelati, Carne e pesce, Pulizia della casa, Cura personale, Animali, Gastronomia, Cucina e tavola, Cartoleria e libri, Giocattoli, Moda, Elettronica | 27 | 2 | 1.070 |
| Ipermercato | 4 | Senza alimentari | Pulizia della casa, Cura personale, Animali, Moda, Cartoleria e libri, Bricolage e giardino, Cucina e tavola, Giocattoli, Sport e tempo libero, Arredamento, Elettronica, Elettrodomestici | 108 | 12 | 1.620 |
| Ipermercato | 4 | Solo alimentari | tutto da mangiare | 108 | 12 | 605 |
| Ipermercato | 4 | Vario | tutti i 24 reparti: il negozio finito della sezione 5 | 108 | 11 | 2.307 |

**Mai solo aspettare** (SO-72). Finché resta un reparto da aprire, ogni sera si guardano tutti gli acquisti che il giocatore non ha ancora fatto, dal meno caro: quanti giorni mancano al primo che è utile, contando il prestito che la banca gli darebbe quella sera. Un terreno conta anche da solo, senza i suoi posti auto. ✅ Nei modelli bastano quattro giorni più di 99 sere su 100; l'attesa più lunga è di 6 giorni.

**Un reparto in più** (SO-84). Si prende la partita del giocatore normale salvata a fine tappa e la si manda avanti cinque settimane due volte: com'è, e con il reparto appena aperto. Contano le ultime tre. Nell'Ipermercato si toglie un reparto alla volta dal negozio finito e poi lo si riapre. Servono dodici partite, perché la differenza è piccola rispetto al caso. Per chi rende poco ne servono di più: si aggiungono partite finché l'errore è metà del guadagno. Con il reparto non arriva nessuna persona fissa: crescono le ore di chi rifornisce, pulisce e sta alla cassa (sezione 8).

**I reparti di tutti i giorni** si provano allo stesso modo, a gruppi, ognuno con quelli che l'albero apre insieme a lui: Verdura; Colazione e Conserve; Bevande e Snack; Surgelati; Carne e pesce; Pulizia, Cura e Animali; Gastronomia; Forno. Si toglie il gruppo dal negozio, con i nodi che servono solo a lui, e si guarda se quando c'è si guadagna di più. Il Forno alla fine del Supermercato non c'è ancora: lì si aggiunge. ✅ Nei modelli, alla fine del Supermercato, ognuno porta almeno 120 € in più al giorno. Nell'Ipermercato finito la Gastronomia ne porta solo 17: nelle liste prende il posto di altri prodotti.

**Tutti i prezzi insieme** (SO-11). Dalle stesse partite salvate, quattro settimane con tutti i prezzi a 0,80, 0,90, 0,95, 1,05, 1,10, 1,20 e 1,30 volte il consigliato. Contano le ultime due. Si guarda l'utile e non il margine: la gente in più va servita, e chi la serve si paga. Il negozietto di questa prova ha sei prodotti di Dispensa, cinque del Banco frigo e uno di Frutta, sempre riforniti, vive da quattro settimane e non ha dipendenti.

**I ladri** (SO-85). Dalle stesse partite salvate si toglie tutta la sicurezza, poi si va avanti sei settimane in cinque modi: senza niente; con una guardia da tre stelle; con una guardia all'uscita a tutte le ore; con quella e i varchi; con tutto, cioè anche telecamere e specchi che vedono ogni arredo e «Sorveglianza». Contano le ultime quattro. Il proprietario non insegue nessuno.

**Una leva alla volta** (SO-76). Si cambia un numero solo e si rigioca la partita del normale, quattro volte.

**Il prestito all'inizio** (SO-55). I tre giocatori della sezione 3 chiedono il massimo il primo giorno in cui possono, e quella sera spendono tutto.

---

## 10. Che cosa i modelli semplificano

Se il gioco vero dà un altro numero, si guarda prima qui.

- **Nessuno cammina davvero.** La strada di un cliente viene da una formula, provata su tre piante; la folla da un'altra, provata su un negozio intero ([TECNICA.md](../TECNICA.md), 15, dice come va con le regole vere).
- **I ripiani hanno merce 92 volte su cento** e il pavimento è pulito a 90. Il magazzino è stato provato a parte (sezione 7).
- **Terreni ed edificio si contano in caselle.** Un posto auto ne prende da 15 a 25 con la sua corsia, e otto caselle su cento restano vuote negli angoli. Nessuno ha ancora disegnato quei negozi ❓.
- **Due cose ci sono, e contano molto.** Chi è in sala alla chiusura smette di cercare e va alla cassa; nell'ora piena la gente si rallenta a vicenda e si stanca prima. Chi le dimentica trova negozi che guadagnano un quinto di più. **La seconda non vale più:** dalla decisione 77 le persone si attraversano. Senza, i negozi grandi guadagnano di più e le tappe arrivano prima ❓: i conti si rifanno con le partite automatiche della fase 3, perché nella 2 non si misura quanto si guadagna ([fase-2.md](../fasi/fase-2.md), 6).
- **I ladri si contano, ma non camminano** (sezione 8). Nelle prime settimane mancano: dal giorno 8 porterebbero via circa 18 € al giorno, e il Negozietto finirebbe al massimo due giorni dopo ✅.
- **Mancano** pioggia, settimane speciali, clienti abituali, varianti, il bagno, gli extra che non ci stanno (CL-69), dimissioni, energia e umore della squadra.
- **L'atrio (n. 53) qui costa 20.000 € e basta.** Nel gioco vero è un'apertura nel secondo piano (CO-108): servono 200 caselle in più di sopra e 153 di sotto, circa 12.000 €, un giorno e mezzo di partita.
- **Con il carrello la scala fissa chiede 12 minuti** (CL-76); i modelli ne contano 6 a tutti. Provato con 12: circa 13 € al giorno in meno su 8.260 ✅.
- **Una differenza che non pesa.** Nel modello anche chi viene in moto tiene il carrello due minuti in più, come chi è in auto (CL-70). Provate senza, sei partite durano le stesse ore ✅.
- **Le prime settimane e il resto sono due modelli diversi.** Il secondo comincia dove finisce il primo: l'esperto il giorno 19 con 350 € in cassa, il normale il 21 con 450 €, il tranquillo il 25 con 700 €.

---

## 11. Se un numero non torna

1. Si guarda che cosa ha scritto la partita. Se il giocatore ha aspettato i punti o un posto in magazzino il difetto è lì, non nei prezzi.
2. Si controlla che il giocatore finto faccia ciò che è scritto qui. La causa più comune sono gli ordini: ripiani vuoti, clienti persi.
3. Se il negozio è giusto e le ore no, si tocca **una leva sola** di SO-76, si rigioca, e si cambia il numero nel capitolo e nel catalogo insieme.
4. Se cambia l'ordine migliore della sezione 6 o un numero di questo documento, lo si riscrive qui nella stessa consegna.
