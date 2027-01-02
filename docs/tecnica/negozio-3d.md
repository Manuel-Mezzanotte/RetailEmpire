# Il negozio in 3D: come il gioco lo disegna

Per l'officina **Negozio 3D**. Dice come si disegnano negozio, merce e folla, come le decisioni delle regole diventano movimento, quali limiti non si superano e come si misurano. Come nascono i modelli è in [modelli.md](modelli.md). Le regole del gioco stanno nei capitoli di `docs/progetto/` e qui si citano con il loro codice.

- ✅ provato su questo Mac (Apple M4 Pro, 24 GB) fra il 23 e il 25 dicembre 2026;
- 📖 letto in una fonte, scritta accanto;
- ❓ da provare nella fase 1, o nella fase indicata;
- 💡 scelta nostra, dove la guida tace.

| Parola | Vuol dire |
|---|---|
| Fotogramma | Una singola immagine. A 60 al secondo c'è tempo per 16,7 millesimi di secondo (ms) ciascuna. |
| Triangolo | Il mattone di ogni forma 3D. |
| Chiamata di disegno | Un ordine alla scheda grafica: «disegna questo gruppo». Costa anche se il gruppo è piccolo. |
| Serie | La stessa forma disegnata tante volte con una chiamata sola. Ogni copia ha posto e colori suoi (`instancing`). |
| Texture | Un'immagine, o una tabella di numeri, che sta sulla scheda grafica. |
| Shader | Un piccolo programma che gira sulla scheda grafica. |
| Worker | Un secondo programma nella stessa pagina: ci girano le regole, senza fermare il disegno. |
| Quadro | Un pezzo di pavimento, di 8 × 8 o di 24 × 24 metri. |
| Vista | La parte del gioco che disegna. |

---

## 1. Il risultato

Scena di prova: 400 persone animate, 300 arredi di 284 tipi diversi (più di quanti ne ha il catalogo), 20.000 confezioni in 40 forme con 285 etichette, 61 pezzi di vestiario, sole e ombre. Tempo per fare un fotogramma intero, in ms, aspettando la scheda grafica: ✅

| Qualità | Punti disegnati | Vicino (13 m) | Normale (28 m) | Tutto il negozio (92 m) |
|---|---|---|---|---|
| Alta | 3840 × 2160 | 5,4 | 6,7 | 5,3 |
| Media | 2880 × 1620 | 3,5 | 3,0 | 3,4 |
| Bassa | 1920 × 1080 | 1,9 | 1,7 | 2,0 |

Le scene più pesanti, nel loro punto peggiore: ✅

| Scena | Alta | Media | Bassa |
|---|---|---|---|
| 600 persone, 300 arredi strapieni: 47.773 confezioni in 64 forme | 9,4 | 5,1 | 3,0 |
| L'isolato intero, 120 × 84 metri: 1.435 arredi, 60.000 confezioni, 400 persone | 8,1 | 5,7 | 3,5 |
| Lo stesso, con ogni ripiano pieno: 227.662 confezioni | 13,4 | 9,4 | 5,9 |

- **C'è margine.** A 60 fotogrammi al secondo il limite è 16,7 ms. Il processore lavora meno di mezzo ms.
- **Al ritmo vero**, con regole finte in un Worker e persone che camminano al passo del gioco, 30 secondi in Alta danno 1.801 fotogrammi. Nessuno supera i 20 ms. ✅
- **Motori provati:** quello di Chrome (tabelle) e quello di Safari, un po' più veloce: nella prima scena arriva a 5,9, 3,0 e 1,9 ms. ✅
- **Manuel gioca in Helium**, che ha il motore di Chrome: le tabelle valgono già per il suo browser. Dentro Helium, in una finestra vera, si misura nella fase 1 (sezione 10). Firefox, Safari e un computer Windows modesto li prova Manuel prima di andare online ([PIANO.md](../PIANO.md), fase 5; decisione 60). ❓

---

## 2. WebGL, non WebGPU

Si usa **WebGL 2**, con il `WebGLRenderer` di three.js **0.187.0**, versione esatta. WebGPU è il sistema più nuovo; three.js li offre tutti e due. Stessa scena, 4K: ✅

| | WebGL | WebGPU |
|---|---|---|
| Lavoro del processore | 0,1 ms | 0,35 ms |
| Fotogramma | 3,2-4,0 ms | 3,8-5,0 ms |
| Libreria da scaricare | 136 kB | 229 kB |

- **Non ci guadagniamo niente.** La nostra scena ha poche chiamate, e WebGPU serve soprattutto quando sono tante.
- **In Firefox WebGPU non c'è ovunque:** su Windows dalla versione 141, sui Mac con Apple Silicon dalla 145-147; sui Mac Intel e su Linux non ancora. 📖 [gpuweb, stato](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status). WebGL 2 funziona sul 97% dei Firefox. 📖 [web3dsurvey](https://web3dsurvey.com/webgl2)
- **Dove manca, three.js ripiega su WebGL ma più piano:** da 5,1 a 5,8 ms. ✅ Avremmo due strade da provare invece di una.
- **Sui Mac Firefox disegna WebGL attraverso Metal**, il sistema grafico di Apple, dalla versione 160. 📖 bugzilla 2079810 e 2072535.

**Una cosa da non usare mai: `BatchedMesh`** di three.js. Ha bisogno di `WEBGL_multi_draw`, che Firefox ha deciso di non avere. 📖 bugzilla 1536673. Senza, fa una chiamata per ogni oggetto. ✅ letto nel codice di three.js 0.187.0.

Se il browser non ha WebGL 2, il gioco non parte e spiega perché.

---

## 3. L'idea che regge tutto

**Ciò che sta fermo si fonde, ciò che si muove si ripete in serie.** Tutto il resto viene da qui.

| Che cosa | Come si disegna | Chiamate |
|---|---|---|
| Arredi | Fusi insieme, un blocco per quadro | 1 o 2 per quadro in vista |
| Merce | Una serie per ogni forma | 1 per forma presente |
| Persone | Una serie per ogni pezzo di vestiario | 1 per pezzo presente |
| Cartellini, segnali, macchie d'ombra | Una serie per tipo | 1 ciascuno |
| Ombre vere | Solo forme semplificate | 4 in tutto |
| Muri, porte, finestre | Fusi insieme, un piano alla volta | 2: opaco e vetro |
| Pavimento, terreno, strada, cielo | Una lastra per cosa | circa 8 |

*Perché non una serie per ogni tipo di arredo.* È la prima idea che viene, e con 13 tipi funziona. Con i 284 della scena di prova servono 790 chiamate e 12,3 ms a fotogramma. Fusi per quadri bastano 133 chiamate e 6,7 ms. ✅ L'immagine è identica, punto per punto. ✅

### Le cartelle

Chi può usare che cosa è in [TECNICA.md](../TECNICA.md), 3. Dentro la nostra cartella: 💡

```
src/world/                  ci scrive solo l'officina Negozio 3D
  index.ts                  la porta: `createWorld` e `createStudio`
  stage.ts                  ciò che fa la porta: fotogrammi, mouse, mano, avvisi; uguale per la mappa piatta
  playback, clock, shop-copy, motion       dai messaggi delle regole a ciò che si vede adesso
  camera, mouse, grid, hand, placing, things       la vista, le caselle, che cosa c'è in mano e se il posto va bene
  picking, pointing         dove uno sguardo incontra scatole, muri e modelli; che cosa c'è sotto il puntatore, e dove si manda il proprietario
  outline                   il contorno di ciò che si indica e di ciò che è scelto
  drawing.ts                il negozio in 3D: mette insieme i pezzi che seguono
  renderer, quality, light, materials, palette, series, merge, layers      gli attrezzi del disegno
  models, model, fetching, shaper, plain       i .glb, anche a partita aperta, e le scatole al posto di ciò che manca
  network.ts                quanto si aspetta la rete quando tace
  frame-rate.ts             se il computer ce la fa: quanti fotogrammi si fanno davvero
  ground, building, walls, roof      pavimento e terreno, muri tagliati, dove sta ogni muro, il tetto visto da fuori
  window-light                       la striscia di luce davanti ai vetri, vista dall'alto
  gardens, surroundings              che cosa c'è intorno all'isolato, e dove; alberi e case che si nascondono, e la loro ombra
  furniture, fitting, doors          arredi fusi, come si stringono contro un muro, ante
  goods, shelving, stock             merce e colli, posti sui ripiani, quanti pezzi si vedono
  shade                              l'ombra di tutta la merce, in una chiamata sola
  landing                            i colli che scendono dal camion, uno dopo l'altro
  truck, driving                     il camion delle consegne; come si muove lungo la sua via
  cargo                              i colli ancora a bordo: quale sta dove nel cassone, e quali scendono
  prints, pack-sheet, labels, product-colors     che cosa è stampato su confezioni e colli
  people, clothes, bag               pezzi, colori e pose delle persone; la busta
  cart                               il carrello di chi compra: davanti, dietro o lasciato lì
  cast, acting, carried, feet        chi fa che cosa: gesti, pezzi presi, piedi a terra
  in-hand, ghosts           le sagome: quella in mano, e come si disegnano tutte
  parcels                   dall'ordine all'arredo pronto: sagoma, scatole, arredo che cresce
  marks, signs              i segni a terra; le scritte sopra gli arredi
  room                      le caselle da lasciare libere davanti a ciò che si ha in mano
  painting                  che cosa colora un colpo di pennello, e di che tinta è una parte; lo usa anche il comando
  brushwork, contour        l'edificio con le tinte che si provano; la riga intorno a ciò che cambierà
  icons, icon-cards, above, takings       le icone sopra gli arredi e come sono disegnate; come ci si scosta da teste e scritte; l'incasso accanto alla cassa
  passing, gates            chi si scosta da chi, e verso chi si gira; quando si aprono le porte dell'edificio
  tags, digits              che cosa c'è scritto sugli arredi, per ora il numero delle casse; come si disegnano le cifre
  studio, miniatures        le miniature: come si fotografano; i loro indirizzi e chi aspetta
  entrance, pedestal        che cosa si fotografa: la facciata di «Nuova partita»; un arredo da solo
  shop-sign, state-plate    l'insegna del negozio; la targhetta «Aperto»
  shop-front                dove stanno sulla facciata, con i muri alti e con i muri bassi
  gauge                     il contatore della scena di carico: fa andare il negozio senza aspettare lo schermo (10)
  report.ts                 dove va a finire un errore
  da fare: le auto, le stagioni
src/app/dev/                nostre sono tre pagine: `load-test/`, `style/` e `style/pictures/`
src/stand-in/world/         la mappa piatta, il negozio finto che va da solo, le partite pronte con le regole vere
scripts/world/              `limits`, il comando `world:limits`; `judge`, che cosa supera un limite
tests/world/                prove senza browser; `running.ts` fa andare il negozio finto con persone, merce e gesti veri. I file `*.game.ts` guardano
                            `/dev/style` in un browser, con le fotografie di `pictures.ts`
```

**I calcoli stanno separati dal disegno.** Posti sui ripiani, movimento, selezione e divisione in quadri sono funzioni che non conoscono né three.js né il browser. Così si provano in Node in un attimo, come in AI Giants.

**Il mondo 3D sta fuori da React, e ha una porta sola:** `src/shared/world.ts` ([formati.md](formati.md), 11). La pagina lo crea, gli manda comandi e riceve avvisi; non gli passa mai niente a ogni fotogramma. Il mondo non parla con il Worker delle regole né con i suoni: avvisa, e chi collega le parti è la pagina. Delle regole usa solo le funzioni della posa, che non cambiano niente (6.3). Per chi lo costruisce vuol dire: 💡

- **Fa da sé** i fotogrammi, il mouse sul negozio e la grandezza della finestra. I tasti no: li ascolta la pagina, che gli dice di girare la sagoma (`turn`) o di quanto spostare la vista (`steer`).
- **Legge i tratti dentro `frame` e restituisce subito il blocco**, con l'avviso `spare`. *Perché:* le regole lo riempiono di nuovo, e il browser non deve crearne e buttarne dieci al secondo.
- **`open` finisce quando si può giocare:** modelli scaricati, negozio pronto e ogni materiale già disegnato una volta (sezione 11). Intanto `loading` fa avanzare la barra (SC-25). Fra «Preparo il negozio» e la preparazione passano due fotogrammi. *Perché:* la preparazione tiene ferma la pagina, e resterebbe scritto «Scarico i modelli» fino alla fine. ✅
- **Non svuota mai la mano da solo**, e dopo un clic che compra aspetta `answer` (6.3).
- **`close` libera tutto:** forme, texture, ascolti e la scheda grafica, che altrimenti resta occupata finché il browser non fa pulizia. Aprendo dieci partite di fila la memoria torna ogni volta libera. ✅

### La pagina `/dev/style`

La sosta sullo stile (AS-11) è finita il 25 dicembre: Manuel ha scelto le persone B e i mobili A. La pagina è rimasta ed è il modo più svelto di guardare il negozio: tutto è vero, solo le regole sono quelle finte. ✅

- **Cinque clienti, il proprietario, lo scarico e il camion** vanno da soli. La barra spaziatrice ferma il tempo, L cambia lingua, il clic destro manda il proprietario in una casella.
- **Nell'indirizzo si sceglie che cosa guardare:** `quality`, `language`, `walls=high`, `grid`, da quanti secondi il negozio è aperto (`from`) e la vista (`x`, `z`, `distance`, `turn`). Lo stesso indirizzo fa vedere sempre la stessa scena. Con `hold` si ha in mano un arredo o un pezzo di muro, scritto con il suo nome nel catalogo; con `late` i modelli che servono dopo l'apertura arrivano solo quando si preme M.
- **Con `people` ci si mettono le persone che si vuole,** ferme o in cammino, al posto di quelle della partita: un elenco in JSON con profilo, numero, posto, verso e ciò che portano. Accanto a `game` si sceglie il negozio: `first-day` è vuoto, `full-plan` è pieno. Serve a guardare i modelli nuovi. ✅
- **`/dev/style/pictures` mostra le miniature** (4.6): l'insegna cambia mentre si scrive il nome, e accanto c'è quanto ci ha messo.

---

## 4. Le cose nel negozio

### 4.1 Arredi

- **Quadri di due misure.** Le forme da vicino sono fuse in quadri di 8 × 8 metri, quelle da lontano in quadri di 24 × 24. *Perché:* da vicino si vedono pochi quadri, che devono essere veloci da rifare; da lontano si vedono tutti, e devono essere pochi. Con 8 metri dappertutto l'isolato intero chiede 287 chiamate, così 135. ✅
- Un arredo sta nel quadro dove cade il suo centro. Le regole mandano una casella d'angolo: come si passa dall'una all'altro è in [modelli.md](modelli.md), 3.1. Per ogni quadro il gioco copia tutti i suoi arredi in una forma opaca e in una di vetro, già spostati e girati. three.js salta da solo i quadri fuori vista.
- **Contro un muro, lo tocca e non ci entra** (decisione 65). ✅ Contro un muro esterno non serve niente: l'arredo riempie le sue caselle, e la faccia del muro sta sulla linea (5.1). Un muro fra due stanze entra di 4 cm: lì l'arredo si stringe di quei centimetri, con le assi, la merce, le ante e i posti. Se fra il fianco e il muro resta una fessura, fino a 3 cm, si allarga fino a toccarlo. Il davanti delle assi non si muove mai, e la mano trova il pezzo dov'era. Se nasce o sparisce un muro, si rimettono solo gli arredi che ci stanno accanto.
- **La tabella degli arredi** è una piccola texture con una riga per arredo. Dice per ogni anta dove sta il perno e di quanto è aperta, e se l'arredo è nascosto. Ogni vertice, 24 byte in tutto, sa di quale arredo è e a quale anta appartiene. Aprire un'anta vuol dire scrivere un numero: non si rifà niente. ✅ 54 ante insieme, metà girevoli e metà scorrevoli.
- **Quando si posa, si sposta o si vende** si rifanno solo i quadri toccati: di solito circa 1 ms in tutto, 3 nel caso peggiore. ✅ La forma vecchia va liberata con `dispose()`.
- **Fuori dai quadri** si disegnano soltanto la sagoma in posa, ciò che non è ancora pronto (6.4), il contorno e le miniature. Un arredo che si sta spostando resta nel suo quadro finché il giocatore non conferma, perché il negozio continua a usarlo (CO-67).
- **Gli attrezzi con le ruote** (130, 131 e 132) stanno nei quadri quando sono fermi. Quando qualcuno li usa si nascondono lì e si disegnano davanti a lui, con i colli sopra. 💡
- **I quadri di tutti i piani restano in memoria.** Cambiare piano li accende e li spegne. Il massimo è 1.500 arredi in tutto (CO-109): 81 MB. ✅
- **Se manca un modello**, cioè il sito risponde che non ce l'ha (404), compare una scatola grigia grande quanto l'ingombro, con il codice scritto sopra. Il gioco non si ferma. A ogni consegna `npm run models:check` elenca i modelli che mancano, e basta; a fine fase, con `-- --phase 1 --all`, si ferma se ne manca uno ([modelli.md](modelli.md), 2).
- **Se manca la rete, o il sito risponde con un errore,** si prova tre volte, poi dipende da quando. All'apertura ci si ferma e si propone «Riprova» (SC-25; [TECNICA](../TECNICA.md), 7). *Perché:* mancherebbero tutti insieme, e si aprirebbe un negozio di sole scatole, senza muri e senza persone. Succede davvero: mentre il sito si aggiorna, per qualche secondo risponde 502 o 503. ✅ A partita aperta si continua (PA-102): l'arredo appena comprato è una scatola grigia, ogni 20 secondi si riprova, e il modello ne prende il posto appena arriva, anche in pausa. ✅
- **Se la rete non cade ma tace,** dopo dieci secondi in cui non arriva niente si smette di aspettare, come in SC-12 (`network.ts`). Si contano i pezzi di file e non i file interi: con una rete lentissima si aspetta quanto serve. Le domande rimaste aperte si chiudono davvero, altrimenti il browser non lascerebbe il posto a quelle di chi riprova. ✅

**I colori** stanno in una texture: una riga per arredo e una per prodotto, una colonna per zona. Una seconda texture, uguale, dice quanto ogni zona è opaca, metallica o luminosa. Tutte e due si riempiono con ciò che il modello dichiara in `zones` ([modelli.md](modelli.md), 3.2); dove c'è scritto `main` o `second` va il colore aziendale. «Dipingi» riscrive la riga di quell'arredo (`addUpdateRange`) e non rifà nient'altro. L'anteprima fa la stessa cosa e non disturba le regole: a loro arriva un comando solo, con «Applica» (SC-51). «Annulla» rimette i numeri di prima. Se cambiano i colori aziendali si riscrivono solo le parti che li usano ancora (AS-23). 1.500 arredi e 289 prodotti stanno nelle 2.048 righe che WebGL 2 garantisce. Ciò che è piatto per terra, come i posti auto, non conta fra i 1.500 (CO-109): ogni modello usa una riga sola, e un pezzo ne prende una sua soltanto se lo si dipinge. 💡 Non si crea mai un materiale nuovo per un colore. 💡

**Le cose appese** (CO-44):

- **Al muro.** Se il muro si abbassa (5.1), spariscono con lui.
- **Al soffitto.** Cartelli, piante, telecamere e lampadari si vedono sempre. Le lampade piatte (245-250 e 255) no: si vede la luce che fanno a terra. Compaiono mentre si posano, si dipingono o si selezionano. 💡 *Perché:* venti lampade in una sala piccola coprivano persone e scaffali; mezze trasparenti sporcavano tutta l'immagine. ✅
- **Sopra un altro arredo.** Si spostano con lui (CO-69).

### 4.2 Merce

Le regole dicono solo «ripiano 3: 23 bottiglie su 24». Dove sta ogni bottiglia lo decide la vista, sempre nello stesso modo: 💡

1. **Grandezza.** Le misure vere di ogni prodotto stanno nel catalogo; la forma si adatta in larghezza, profondità e altezza; ventidue prodotti hanno un file su misura ([modelli.md](modelli.md), 7). Poi si ingrandisce tutto della stessa quantità, fra 1 e 2 volte: fra le grandezze con cui i pezzi da disegnare (punto 3) stanno tutti sulle assi si prende quella che copre di più il davanti. In altezza comanda la `luce` del catalogo. *Perché non la più grande:* raddoppiati, gli spaghetti dello scaffale 001 stavano in una colonna sola con un buco per lato, e un ripiano pieno sembrava mezzo vuoto; a 1,65 volte stanno davanti tutti e trenta. ✅ Fra un pezzo e l'altro restano 2 cm.
2. **Prima il davanti.** I pezzi si mettono tutti sul bordo delle assi, uno accanto all'altro; poi, se la forma lo permette, uno sopra l'altro fino a 60 cm; solo dopo in una seconda fila più in fondo. *Perché:* è così che fanno i supermercati veri, e da davanti il ripiano sembra pieno. La prova fa già così. ✅ Se i pezzi sono pochi, le colonne si allargano su tutta l'asse.
3. **Quanti se ne disegnano.** Fino a 40 per ripiano, uno per uno. Se la capienza è più alta, o se a grandezza vera non ci stanno tutti, quelli disegnati rappresentano anche gli altri, arrotondando per eccesso. Un ripiano sembra vuoto solo se è vuoto davvero.
4. **In che ordine spariscono.** Prima le file di dietro; in ogni fila prima la cima delle pile, poi le assi più scomode, poi le colonne lontane dalla mano. L'ultimo pezzo rimasto è proprio dove arriva la mano, sull'asse più vicina a un metro da terra. ✅
5. **Un po' di disordine.** Ogni pezzo è girato di qualche grado, sempre lo stesso.
6. **I freschi stanno come su un banco vero** (AS-146), se la forma ha `lay`: lo fa `heapUp`. 💡 Quanti pezzi si vedono lo dice sempre il punto 3; cambia come stanno. La grandezza va da 1 a 1,6 volte. I modi sono tre:
   - **a mucchio** (`heap`): frutta e verdura sfuse, lattuga, banane. I pezzi si toccano, ogni fila sta nei vuoti di quella davanti, e sopra ce n'è un secondo strato, a volte un terzo, posato nei vuoti di quello sotto. Sotto ne stanno al massimo sette su dieci;
   - **a tegole** (`tiles`): il pesce. Ogni fila copre quella dietro di poco meno di metà. Se non bastano le file, ne comincia una seconda sopra. Così il banco resta basso, sotto i venti centimetri, e di ogni pesce si vede una parte;
   - **a strati** (`layers`): i cestini di fragole e le vaschette di carne. Prima si copre tutto il fondo, poi si comincia un altro strato, da dietro. Fra pezzi più grandi e uno strato in meno vince lo strato in meno.

   Il mucchio cala sempre dall'alto, poi dalle file di dietro. ✅ Chi resta non si sposta mai, e nessun pezzo perde quello che lo regge. I posti sono nello stesso formato degli altri: nessuna chiamata di disegno in più.

Con il tetto di 40, un negozio con 300 arredi pieni mostra circa 26.500 confezioni. ✅ calcolato dal catalogo. Decidere i posti di un ripiano costa al massimo due centesimi di millesimo di secondo. ✅

- L'elenco da disegnare contiene solo i quadri in vista. Si rifà al massimo una volta per fotogramma, quando cambiano la vista o le quantità: 0,04 ms per 20.000 pezzi. ✅ Si rimanda alla scheda solo la parte cambiata.
- **Merce e cartellino possono essere di due prodotti diversi:** succede quando si cambia prodotto a un ripiano pieno (ME-50). Il messaggio li porta tutti e due, `product` e `label`.
- **Un ripiano vuoto resta del suo prodotto** (ME-49). Accanto al prezzo compare il pittogramma, sul colore del prodotto: così si vede che cosa manca. 💡 Compare quando la mano prende l'ultimo pezzo, non quando le regole lo contano.
- **Le buste di una cassa** (AS-149) sono il suo ripiano 1, ma non seguono i punti da 1 a 5: sono una pila sola, in mezzo alla loro asse, grande quanto ci sta e al massimo due volte il vero. La forma è già un mazzetto: se ne disegnano dieci quando il ripiano è pieno, poi `drawn(units, 500, 10)`, e la pila cala dall'alto. Non hanno cartellino. ✅ Sulla cassa compatta sono a grandezza vera: dieci riempiono il posto. Il disco sul mazzetto ha il colore principale dell'azienda, come quello della busta di chi ha comprato. ✅
- **In magazzino e allo scarico si vedono colli, non pezzi:** una scatola per ogni collo o parte di collo, la stessa che si porta in mano. Nei moduli i posti li decide `shelveCrates`, come vuole [modelli.md](modelli.md), 7: mai ingranditi, tutti insieme più piccoli se serve, prima il piano più alto dal davanti. L'ultimo messo è il primo che si prende, quindi un modulo si svuota dal basso. ✅ Un modulo dello scaffale refrigerato con pochi colli grandi, come il latte, tiene così il piano basso libero. Allo scarico i posti sono sei (ME-43), e dove stanno lo dice la struttura (`dockCells`): un collo per posto, a terra in mezzo alla casella e un po' girato. La scatola di un ingombrante sta sdraiata (ME-19) e, dove il posto è piccolo, si rimpicciolisce. 💡
- **In mano:** la posizione del palmo si calcola in JavaScript dalla stessa tabella dei movimenti, 0,02 ms per 100 persone. ✅ Il pezzo è una copia in più della sua serie e resta diritto. Chi rifornisce a mani nude porta uno o due colli, uno sopra l'altro: sopra quello che poserà per primo (AS-89). ✅ Quanto è alto quello sotto lo dice il suo modello. Carrello di rifornimento, transpallet e carrello per ingombranti mostrano i colli che hanno sopra: al massimo 4, 12 e 2 (ME-58, SV-102, ME-96). Il mucchio non supera mai un metro e mezzo: ciò che non ci sta non si disegna. 💡
- **Ciò che un cliente compra non resta in mano** (AS-89, decisione 64). Al contatto il pezzo lascia il ripiano e in 0,18 secondi raggiunge la mano; la segue per 0,22 e in altri 0,20 si rimpicciolisce e sparisce. Se il gesto finisce prima fa tutto più in fretta: chi si gira e riparte ha già la mano vuota. Chi prende più pezzi uguali ne toglie uno ogni quarto di secondo. ✅ Da lì sono nel suo inventario, che si legge cliccandolo: `holds` con `units` arriva, ma non si disegna. *Perché:* da lontano un pezzo in mano è di pochi punti, da vicino sembra sbagliato.
- **Se il gesto si interrompe**, il pezzo torna subito sul ripiano e quello che seguiva la mano non si vede più: non se ne vedono mai due. ✅
- **In quell'attimo il pezzo ha una grandezza sola**, da qualunque ripiano venga: 1,4 volte il vero, ma con il lato più lungo di 30 cm al massimo. Chi è più lungo già dal vero resta com'è. 💡 *Perché:* un ripiano può raddoppiare i suoi pezzi, e una confezione di spaghetti in mano sarebbe lunga 56 cm.
- **Nei cestini e nei carrelli dei clienti** (fase 2) si vede un mucchio in tre altezze, `fill`, non i pezzi veri. Dopo la cassa, nel carrello, al posto del mucchio ci sono le buste: una, due o tre, secondo `fill`. ✅ Sono la stessa busta che si porta in mano, posata nella vasca: le fa `bag.ts` quando arriva il file, così non pesano niente in più. A 28 metri si vedono da ogni lato, tranne da dietro chi spinge.
- **Alla cassa**, quando tocca a lui, i pezzi escono dall'inventario del cliente, o dal cestino, e compaiono sul piano o sul nastro: uno ogni quarto di secondo, nell'ordine di `products`. Se ne vedono al massimo 12, e spariscono al ritmo delle regole (CL-86). 💡 Chi ha pagato tiene la busta (AS-90) nella sinistra; con più di dieci pezzi ne ha un'altra nella destra (CL-159) ✅. Dalla fase 4, se fra i `products` c'è una baguette, spunta dalla busta ([modelli.md](modelli.md), 8.2). Chi ha un carrello ce le ha dentro; quando lo riporta alla fila più vicina (CL-70) le prende in mano, al massimo due. 💡
- **Un ingombrante sul ripiano si vede com'è**, uno solo e a grandezza vera (ME-88). Non si ingrandisce come il resto della merce: un armadio passerebbe i tre metri. ✅ I 18 del catalogo ci stanno tutti: letti e biciclette girati di un quarto, e sulla pedana 104 ognuno ha il suo quarto.
- **Appena qualcuno lo prende diventa una scatola** (AS-147; [modelli.md](modelli.md), 7). Il cliente lo solleva con `lift_…`: al contatto il ripiano si svuota, e in un quarto di secondo la scatola è sul suo carrello, sopra la spesa. Ci resta fino alla cassa, dove riceve il nastro, e poi fino all'auto. Chi rifornisce fa il contrario: porta la scatola in mano, o con il carrello per ingombranti (132), e al contatto sul ripiano compare il prodotto. Sul 132 due scatole stanno affiancate, se ci stanno, altrimenti una sull'altra. 💡 ✅ da ferma, ❓ in movimento, fase 4.

### 4.3 Etichette, cartellini, scritte

**Le etichette le scrive il gioco**, nella lingua del giocatore, quando parte e quando si cambia lingua. Un canvas disegna un'etichetta alla volta e la copia nel suo strato di una texture comune: uno strato per prodotto, così i colori vicini non si mescolano.

**Sulla confezione va il suo foglio**, con la marca e il disegno di quel prodotto: come è fatto, e quanto pesa, è in [modelli.md](modelli.md), 7. I fogli arrivano insieme ai modelli e contano nella stessa barra. ✅ **Sul collo va un'etichetta semplice:** il colore del prodotto, un pittogramma, il nome e una fascia del secondo colore. La porta anche la confezione che non ha ancora un foglio. Il secondo colore, di tappi, coperchi e fasce, è quello del foglio.

| Prova con 285 prodotti ✅ | 128 punti | 256 punti |
|---|---|---|
| Tempo per disegnarle tutte | 34 ms | 102 ms |
| Memoria sulla scheda | 24 MB | 95 MB |
| Da scaricare | solo i fogli | solo i fogli |
| Le stesse come immagini, in due lingue | 1,5 MB | 2,7 MB |

- **Le etichette sono due, in due texture.** 💡 Quella della confezione ce l'hanno 178 prodotti: gli altri sono freschi e oggetti. Quella del collo ce l'hanno tutti e 289, e le buste di carta delle casse. *Perché non la stessa:* la prima ha le proporzioni della confezione, e su una scatola verrebbe stirata. Per i righelli è sei volte più alta che larga, per gli spaghetti sei volte più larga che alta. ✅ calcolato
- **Quanto pesano.** Le confezioni hanno 256 punti in Alta e 128 nelle altre qualità, i colli sempre 128: in tutto 83 MB in Alta, 39 in Media e Bassa. ✅ calcolato, dentro i limiti della sezione 9.
- **Quanti strati servono.** WebGL 2 ne garantisce 256. I colli sono 245 fino alla fase 4 e 290 nella 5: dove gli strati sono solo 256, si dividono in due texture. 💡 Tutti i Firefox osservati ne hanno almeno 512. 📖 [web3dsurvey](https://web3dsurvey.com/webgl2/parameters/MAX_ARRAY_TEXTURE_LAYERS)
- **Da vicino si leggono.** I 356 nomi delle confezioni e i 580 dei colli, in italiano e in inglese, ci stanno tutti. In Full HD un vasetto si legge fino a circa 5 metri, una bottiglia fino a 7, una scatola grande fino a 20; su uno schermo Retina il doppio. ✅
- **Da lontano restano pulite.** Alla distanza normale il nome non si legge, ma forma, colore e pittogramma bastano a distinguere. Le copie rimpicciolite (`mipmap`) riducono lo sfarfallio di 2-3 volte. ✅
- L'etichetta semplice si disegna con le proporzioni vere di dove va, la confezione o il collo, altrimenti la scritta si stira. Se è più di due volte e mezzo più alta che larga, come su un righello, il nome va in verticale. 💡
- Prima di disegnare si aspetta che il carattere del gioco sia caricato, altrimenti il browser ne usa un altro.
- Il canvas non si rilegge mai (`getImageData`): è lento, e i browser attenti alla privacy possono alterare ciò che si rilegge. ❓

**Parole, importi e durate li scrive `src/text`** (SC-186), come nel tablet: «13,00 €» o «€13.00», «2 ore» o «2 hours», «Aperto» o «Open». La vista non traduce, non compone frasi e non mette mai insieme cifre e segno. 💡

**I cartellini del prezzo** sono una serie sola: 2.500 costano una chiamata, e un tempo troppo piccolo per misurarlo. ✅ Ogni copia porta il testo già scritto, al massimo 12 caratteri. Sono cifre, `,` `.` `€` `+` `−` e lo spazio: bastano 5 bit l'uno, quindi due numeri interi a cartellino. Lo shader li prende da una texture che ha uno strato per segno. *Perché il testo e non il prezzo:* l'inglese mette il segno davanti e scambia virgola e punto, e così lo shader non deve sapere in che lingua si gioca. ✅ Il prezzo più lungo possibile, 10.990,00 € (SO-04), ne ha 11.

- **Cambiare un prezzo** vuol dire scrivere due numeri. Cambiare lingua li riscrive tutti in meno di 1 ms. ✅ Un pezzo in più o in meno non riscrive niente, finché il cartellino dice la stessa cosa.
- **Si leggono** a 5 metri, appena a 13; più in là resta un cartellino bianco. ✅
- **Come è fatto:** largo 17 cm e alto 7,5, con gli angoli tondi e in basso una riga di 1,3 cm. ✅ La riga ha il colore del prodotto; se è quasi bianco, come per il sale, ha il suo secondo colore. *Perché:* sulla carta bianca non si vedrebbe. 💡
- **Con il ripiano vuoto** si allarga di 7,5 cm a sinistra: lì c'è il disco con il pittogramma, preso dall'etichetta del collo. Il prezzo resta dov'era, grande uguale. ✅
- **Dove sta:** appeso al bordo del ripiano, mezzo centimetro più avanti, girato in su di 20 gradi. In alto spunta 1 cm sopra il piano della merce. *Perché così in alto:* più in basso coprirebbe i tappi del ripiano di sotto. La merce del suo non la copre mai, perché la telecamera guarda sempre dall'alto. ✅ provato su ogni arredo della fase, a 4 e a 28 metri
- **Il ripiano più basso di un frigo** ha davanti la soglia: lì il cartellino è quasi sdraiato, quanto basta per non entrarci. Di quanto, lo trova il gioco dalla forma del modello. ✅
- **Nei moduli del magazzino** non si vende niente: al posto del cartellino c'è l'etichetta del collo in piccolo, alta 9 cm, senza prezzo. Un modulo libero non ha niente, anche se ci sono dei colli (ME-39). 💡
- **La riga del colore del prodotto porta anche il nome** (AS-36, AS-37), dalla fase 2. Viene dall'etichetta del collo: nessuna texture in più. È alta 3,4 cm, su un cartellino largo 17. 💡 *Perché:* su una mela o su un divano il nome non c'è scritto. ✅ In Full HD i nomi corti si leggono a 6 metri, i più lunghi a 4 o 5; su uno schermo Retina a 8. ❓ con Archivo, fase 2
- **Con lo stesso sistema** si fanno i numeri di casse e corsie, nella stessa chiamata, e gli incassi. 💡 **Quello di una cassa** (CO-123) c'è già: sta nei quattro riquadri `text_…` del suo cartello ([modelli.md](modelli.md), 3.2), grande quanto ci sta. È bianco o scuro secondo la faccia che ha dietro, anche se è dipinta (AS-21). ✅
- **Un filo grigio accanto alle cifre** ha due cause, viste nella prova: il segno vicino nella stessa immagine, e per questo ognuno ha il suo strato; la misura della sfumatura (`dFdx`) calcolata dentro un `if`, e va fuori. ✅

**Le altre scritte** (cartelli di reparto, targa) sono rettangoli appoggiati sui punti `text_…` del modello, anche loro in una serie. Il gioco le scrive in una texture di 1024 × 1024 e la rifà quando cambia un testo. 💡 ❓ Bianca o scura, una scritta è sempre quella che si legge meglio sul suo fondo (AS-21).

**L'insegna è in rilievo** (AS-43): pannello, simbolo e lettere sono solidi, presi da `sign.glb`. Il gioco mette in fila le lettere del nome e le fonde in una forma sola, in un terzo di ms. ✅ «Mercato di Sant'Anna», 20 caratteri, sta in 6 metri con le maiuscole alte 39 cm, e fa 4.700 triangoli. ✅ La stessa forma serve per ogni ingresso (AS-44), in una chiamata sola, e per «Nuova partita». Di notte fa luce da sola (AS-64). Le grandezze sono tre (CA-39), la media e la grande dalla fase 2: cambiano il pannello, che sale oltre il muro (AS-141), e quanto si ingrandiscono le lettere, non il modo di disegnarla. Sopra un ingresso con la pensilina (278) sta sul suo bordo davanti (AS-44). Quale c'è lo dice lo stato completo (`shop.sign`). Quando se ne sceglie un'altra nella scheda, la facciata la mostra subito, prima di pagare (SC-199). 💡

- **Le misure:** pannello alto 80 cm e spesso 10, tondo largo 50, maiuscole di 42 cm, striscia di 6 a 5 dal bordo. ✅ Il pannello si allarga allontanando i suoi due capi, così gli angoli restano tondi ([modelli.md](modelli.md), 3.2).
- **Quanto si avvicinano due lettere**, come «AV», nel modello non è scritto: il gioco lo chiede al browser, che ha lo stesso carattere. ✅
- **Un nome troppo lungo si rimpicciolisce metà in altezza e metà stringendosi**, mai sotto i 30 cm (AS-45); poi si stringe e basta. Un nome vero di 24 caratteri ha maiuscole fra 34 e 37 cm. ✅ Ventiquattro «Æ», il peggio che si possa scrivere, restano larghe metà. Accenti e code restano sul pannello; solo con una «Å» il nome è un po' più basso, 39 cm. ✅
- **La targhetta «Aperto»** (AS-49) è fatta allo stesso modo: la cornice `badge` con le lettere solide dell'insegna, fuse in una forma. Si rifà solo quando cambia lo stato del negozio o la lingua. È grande 1,6 volte il modello, cioè 1,60 m per 35 cm, con le maiuscole di 18 cm: a 28 metri si legge ancora. ✅ Aperto è `#8fe3b5` e in chiusura `#ffc24d`, che fanno luce da soli per metà; chiuso è `#466569` e non ne fa. 💡 Costa una chiamata, e non fa ombra. *Perché non in una texture:* da lontano le lettere solide restano nitide come il nome, e non serve niente di nuovo.
- **Se `sign.glb` non arriva**, la facciata resta senza insegna e il gioco va avanti. Una lettera che manca, invece, non può capitare: lo controlla `npm run models:check` (M28).

### 4.4 Persone

- Ogni pezzo di vestiario è una serie. Ogni copia sa soltanto il numero della persona; il resto lo legge in piccole tabelle con una riga a persona: posto, movimento, colori, faccia, altezza, corporatura.
- **I movimenti sono già calcolati**, 30 pose al secondo, in una texture: 23 movimenti fanno 0,8 MB. ✅ In tutto possono durare 68 secondi, perché una texture ha di sicuro solo 2.048 righe. L'elenco completo di `modelli.md` ne usa 55. Se non bastassero serve una seconda colonna: è semplice, perché la texture è larga solo 51 punti. 💡
- A ogni fotogramma si aggiornano 80 byte a persona: posto, movimento, di quanto spostare i piedi (7.3), se ha il cappello, di quanto girare petto e testa (7.7), quanto è grande la testa. Le ossa le muove la scheda grafica, non il processore.
- Che cosa indossa una persona lo dice `dress` ([modelli.md](modelli.md), 8.3), una volta sola, quando entra. L'elenco «quale pezzo per quali persone» si rifà solo quando qualcuno entra, esce, si cambia o cambia piano.
- **I colori sono 31 a persona** ✅: la pelle; tre per ognuna di otto parti, cioè capelli, maglia, pantaloni, scarpe, ciò che ha in mano, cappello, occhiali e l'oggetto del suo profilo; sei per la spesa nel cestino o nel carrello.
- **La corporatura è la voce `build`** ✅: `slim` −0,3, `medium` 0, `sturdy` 0,5, `heavy` 1. Chi non ce l'ha è medio.
- **Sotto un cappello i capelli si stringono** del 20% verso il centro della testa, che è a 1,39 m da terra; quanto, punto per punto, lo dice il loro quarto numero. ✅ calcolato: la cima di un ciuffo scende da 1,73 a 1,66 m, un centimetro sopra la testa. Un cappello deve starle sopra.
- Le 15 espressioni sono disegni in una texture sola, sul davanti della testa. Quale mostrare dipende dall'umore che mandano le regole (AS-87). Le sopracciglia stanno in uno strato a parte, e la scheda grafica le colora come i capelli. ✅ *Perché:* disegnate insieme al resto, ci vorrebbe uno strato per ogni colore di capelli: 66 per i 22 vestiti della fase 1, invece di sei per viso.
- **I bambini** (AS-86, fase 2) sono le stesse persone, più piccole e con la testa ingrandita: due numeri, 0,67 e 1,2 (decisione 105). ✅ **Gli anziani** (AS-84) hanno la testa 4 cm più avanti. Nella tabella è un numero solo: sopra lo zero dice quanto la testa è più grande, sotto di quanti metri sta più avanti. *Perché uno solo:* la riga di una persona era piena, e nessuno ha bisogno di tutti e due.
- **I compagni di un gruppo** ✅ (`party.ts`). Le regole muovono solo chi guida la spesa (CL-78); quanti sono con lui lo dice `PersonLook`. Ognuno ha la sua riga, i suoi vestiti, la sua altezza e la sua macchia a terra, e compare e sparisce con chi guida.
  - *In cammino* ripercorrono la sua strada mezzo secondo dopo, 23 cm di lato, uno da una parte e uno dall'altra. Se in linea retta c'è un arredo o un muro vanno verso l'ultimo punto della sua strada a cui si arriva dritti: così non li attraversano mai.
  - *Quando lui sta per fermarsi* ognuno si sceglie un posto a un metro da lui: libero, vicino, e fuori dagli arredi, dai carrelli e dalle altre persone. Davanti a un ripiano si sta dietro di lui, per non coprirlo; in fila e alla cassa di fianco, perché dietro c'è il carrello o chi viene dopo.
  - *Se riparte verso di loro* gli lasciano la strada, spostandosi di mezzo metro.
  - *I bambini* corrono (`run`) sopra 1,3 metri al secondo e camminano sotto 0,9: con un numero solo cambierebbero di continuo. Gli altri camminano. Nessuno di loro prende niente, né porta la spesa.
  - Un clic su uno qualsiasi apre la scheda del gruppo, e il contorno (6.3) li prende tutti.
  - Chi si scosta (7.7) non tiene conto di loro: fra persone ci si attraversa.
  - ✅ **Il carrello della loro famiglia non lo attraversano**, come invece fanno gli altri clienti (decisione 77): chi deve andare di là ne gira gli angoli, e chi ce l'ha addosso si toglie di lato, non in avanti. Mentre il carrello gira intorno a chi lo porta, chi sta per prenderlo fa un passo in fuori, e lui per un terzo di secondo rallenta e lo aspetta. Se non c'è posto da nessuna parte, dopo otto decimi passano lo stesso: nessuno resta bloccato.
- **La macchia d'ombra sotto i piedi segue il bacino**, non il punto della persona: nei gesti il corpo si sposta fino a 34 cm. ✅
- **Ciò che pende da una mano resta dritto** ✅, come la busta (AS-90). Lo scheletro che riceve la scheda grafica ha due ossa in più, una per mano: vanno dove va il palmo e non girano. Quando si legge il file ci si attaccano i vertici che seguono `hand_l` o `hand_r` e hanno il quarto numero di `_DATA` a 1. Il pezzo si modella appeso, dritto, sotto il palmo della forma di partenza. *Perché:* attaccata alla mano come un guanto, la busta si inclinava di 50 gradi a ogni passo. Vale anche per il cestino e la sua spesa ✅, e varrà per il secchio.
- **Il simbolo del negozio su busta, cestino e carrello** (AS-48) è uno strato in più dopo quelli dei visi, e lo stesso shader lo stende sul disco: nessuna chiamata in più. Bianco sul colore principale, come sull'insegna; sul cestino, che è già di quel colore, il disco è del secondo. ✅
- **Il quarto numero, nelle persone, vuol dire due cose** ✅, e a distinguerle è l'osso. In ciò che segue una mano: pende. Nei capelli: quanto si schiacciano sotto un cappello ([modelli.md](modelli.md), 3.4). *Perché scriverlo:* letto come «pende» anche nei capelli, la loro cima restava ferma mentre la testa si girava, e la pelle spuntava.

- **Il cestino e il carrello (AS-89)** ✅ arrivano con `Holding` ([formati.md](formati.md), 4): che cosa ha, e quanto è pieno, da 0 a 3. Sono pezzi delle stesse serie, con i colori della persona, ma hanno una riga loro nella tabella dei posti: non seguono le ossa, e dove stanno lo dice chi muove la scena (7.5). Così non costano nemmeno una chiamata in più. ✅ Chi ha le mani sul manico cammina con `push` e sta fermo con `push_idle`; anche mentre se lo gira intorno, e quando lo tira fuori dalla fila o ce lo rimette (7.5). Chi se lo tira dietro in una corsia stretta, o l'ha lasciato accanto, cammina e sta fermo come gli altri. ❓ Un gesto per tirarselo dietro non c'è ancora.

### 4.5 Camion, automobili, segnali, ciò che resta a terra

- **Il camion (fase 1)** entra dalla strada, si ferma accanto allo scarico e riparte. La consegna è puntuale al minuto (ME-34), quindi le regole mandano i suoi tratti in anticipo: 13 secondi per arrivare, 10 fermo, 19 per uscire. *Perché così tanti:* per arrivare frena, svolta, si ferma e apre le porte; per uscire le chiude, va in retromarcia, si ferma e riparte. Con 8 e 9 secondi correva quasi al doppio del naturale. ✅ Da fermo, i colli compaiono uno dopo l'altro (AS-101). Se una parte della merce resta a bordo (ME-35) il camion aspetta lì. I colli nel cassone li dice `cargo` ([formati.md](formati.md), 4). È sempre uno solo: se la prossima consegna è entro 32 secondi, cioè prima che possa uscire e tornare, l'aspetta allo scarico. 💡
  - **I colli compaiono** crescendo da terra in 0,3 secondi, uno ogni 0,15. Se sono tanti partono più fitti: in un secondo e mezzo ci sono tutti. ✅ Succede anche nei moduli del magazzino, e prima lì. *Perché:* se c'è posto la merce ci va da sola (ME-36), e allo scarico non si vedrebbe comparire niente. 💡 Vale per tutto ciò che arriva senza `by`, cioè senza che qualcuno lo porti; ciò che una persona posa è già intero nella sua mano. Con «riduci movimento» ci sono tutti subito (AS-107). Le ombre si rifanno quando un collo ha finito di crescere, non a ogni fotogramma.
  - **I colli ancora a bordo si vedono nel cassone,** quando le porte sono aperte: uno per uno, ognuno con la sua scatola e la sua etichetta (`cargo.ts`). ✅ Stanno tre di fianco, in un mucchio vicino alle porte: basso se sono pochi, fino a quattro strati se sono tanti. *Perché vicino alle porte:* dalla distanza normale lo sguardo entra nel cassone solo per un metro e mezzo. Scendono allo stesso passo con cui compaiono a terra, dal più alto verso le porte: così nessuno resta sospeso, e un camion che aspetta mostra che cosa gli è rimasto (ME-35). Se fra quelli che restano uno stava più su, prende il posto di uno che scende; gli altri non si muovono. 💡 Sono nella serie delle scatole ferme (4.2): di solito nessuna chiamata in più.
  - **La via è fatta di pezzi dritti,** ognuno con i suoi secondi, e sta nel catalogo (`TRUCK_WAY`). Viene da est sulla strada e svolta nel suo passaggio; esce in retromarcia e prosegue verso ovest. *Perché ogni pezzo ha i suoi:* sulla strada va a 50 all'ora, nel piazzale a 15. I pezzi di un viaggio arrivano tutti nello stesso messaggio. *Perché:* se il secondo arrivasse dopo, alla svolta il camion si fermerebbe un momento.
  - **Nella vista la svolta è una curva.** ✅ Sulla via sta l'asse di dietro, e il davanti gli va dietro sterzando, come in un camion vero: nessuna ruota striscia di lato. La curva comincia 8 metri prima dell'incrocio e finisce 8 metri dopo, e lo sterzo gira un po' alla volta. *Perché non un arco di cerchio:* il muso scatterebbe. *Perché non più larga:* passerebbe sul prato all'angolo. Uscendo rifà la stessa curva all'indietro, con la coda verso est; si ferma mezzo secondo e va a ovest.
  - **Le regole dicono quando comincia e quando finisce un viaggio; come cambia la velocità in mezzo lo sceglie la vista.** ✅ Sulla strada va a 50 all'ora, in curva a 14, all'indietro a 11; frena in 36 metri, e si ferma negli ultimi 5 e mezzo. A questa andatura ci mette 12,5 secondi ad arrivare e 19,3 ad andarsene: se i secondi del catalogo sono altri, il viaggio si stringe o si allunga tutto nella stessa proporzione.
  - **Le porte si aprono nell'ultimo secondo,** prima del minuto della consegna: quando i colli scendono sono già aperte, girate fino ai fianchi. Si richiudono prima di ripartire. ✅
  - **Ogni istante dice da solo dove sta** (`driving.ts`), senza ricordare il fotogramma prima: chi apre il gioco a metà viaggio lo trova al punto giusto. ✅ Quale viaggio è, la vista lo riconosce dal pezzo che riceve; una via che non è nel catalogo la segue com'è, dritta.
  - **È un pezzo solo** ([modelli.md](modelli.md), 3.2), in una chiamata più una per la sua ombra: ruote, sterzo e porte li muove lo shader. Sotto ha sempre un'ombra morbida. *Perché:* a qualità Bassa, dove le ombre vere non ci sono, sembrerebbe sospeso. A Media le ombre si rifanno finché si muove, ma solo quando è a meno di 25 metri dal terreno: più in là la sua cade dove le ombre non si disegnano. ✅
  - **Curvando esce di 44 centimetri dal suo passaggio,** con l'angolo davanti a sinistra: tocca la colonna 68, fra le righe 80 e 84. Nella fase 1 lì c'è solo asfalto. Nella fase 2 ci si potrà posare un posto auto: per questo nella svolta resta libera una fila di caselle in più, e lo dice `truckPath` (CO-86).
- **Automobili, moto e biciclette (fase 2):** una serie per modello. Il colore è uno di otto, vivi (AS-69): si dà alla zona `paint`, che è solo la carrozzeria. Si muovono con gli stessi tratti delle persone; le ruote girano secondo la strada fatta. Passano attraverso le persone senza fermarsi (decisione 102): la vista non le scosta. ❓
- **Icone e scritte sopra gli arredi**, come il tempo che manca a una consegna o alla fine di un montaggio (AS-101): una serie sola di cartoncini girati verso la telecamera, con i disegni in una texture. `src/text` dà la frase già intera, «Arriva tra 1 ora e 30 minuti» (SC-186): è una scritta (4.3), e quando passa un minuto si ridisegna solo il suo rettangolo. Chi dice la stessa frase usa la stessa scritta: dieci scaffali comprati insieme ne chiedono una. Restano grandi uguali a ogni distanza. Se due si coprono si legge quella di ciò che si sta montando, poi quella di chi arriva prima. ✅ Un arredo ha una sola icona, e quale vince lo dice AS-103. Dalla fase 2, oltre i 28 metri, quelle vicine si raccolgono in una con il numero (AS-104); il conto si rifà quando la telecamera si ferma. 💡
- **Sopra le teste non compare mai niente** (CL-129). Quando il mouse indica qualcosa, compare **un solo** riquadro HTML: lo scrive la pagina, nel punto che le dice l'avviso `over`. 💡
- **Segni a terra** (AS-88, AS-101): l'anello azzurro del proprietario, la linea tratteggiata fino alla sua meta, il cerchio che si stringe dove si è cliccato, la freccia del fronte. Sono lastre sottili appoggiate al pavimento: non fanno ombra e non ne ricevono. 💡
- **Le caselle che vede una telecamera, o uno specchio** (AS-101, fase 3), sono appena più chiare a terra, mentre la si posa e mentre è scelta. Quali sono lo dice `seenFrom` ([regole.md](regole.md), 7), sulla copia della pianta (6.3). Quanto lontano vede, `reach`, glielo dà la pagina con `hold` o con `select`, perché dipende dai nodi aperti. Il conto si rifà quando la sagoma cambia casella o verso, e quando cambia la pianta; dice anche quanti arredi con merce si vedrebbero, e il mondo lo manda con `held` (SC-40). Si disegnano come la mappa dei percorsi (5.2): una texture con un punto per casella. Su un pavimento già chiaro la luce in più non si vede (5.3), quindi si scurisce appena il resto del piano. 💡 ❓ fase 3
- **Un varco in allarme** (fase 3) ha una luce mattone che pulsa piano (AS-101), al massimo una volta al secondo (AS-108). È accesa finché il suo `FurnitureLook` ha `alarm` ([formati.md](formati.md), 12), cioè finché il ladro non è preso o sparito. È la zona di luce del modello: per farla pulsare cambia un numero solo, nella tabella dei colori (4.1). Con «riduci movimento» resta accesa e ferma (AS-107). Il suono parte con la luce, una volta sola (AS-119). **L'icona** invece può non esserci: compare sopra il varco solo insieme all'avviso, cioè quando nessuna guardia ha riconosciuto il ladro, e insieme spariscono (AS-103, SC-132). 💡
- **Le icone** (AS-103) sono un disegno pieno in un riquadro di 36 punti con la punta in giù (`icons.ts` dice quali e dove, `icon-cards.ts` le disegna, in una chiamata sola). Giallo ciò che manca, azzurro ciò che è da montare: gli stessi colori dei segni «!» e «i» degli avvisi (SC-131). La punta sta sulla cima dell'arredo, di una cassa sul suo schermo, di un pacco sulle sue scatole. Di due icone una sull'altra sta davanti quella più vicina a chi guarda. Una scritta che ne coprirebbe una le sta sopra. Mentre qualcuno monta un pacco c'è solo il tempo che manca (AS-101), senza la chiave. ✅
- **Icone e incassi non stanno mai sopra una testa** (AS-83, `above.ts`). Se dietro l'arredo c'è qualcuno fermo il cartoncino scivola di lato, il meno possibile, e la punta dell'icona si piega verso il suo arredo; dove di lato non c'è posto, per esempio fra chi serve e chi paga visti da lontano, si sale. Chi passa non lo muove, e quando lo spazio è libero aspetta otto decimi prima di tornare: così non balla. I due posti di una cassa contano sempre, anche vuoti. ✅ *Perché di lato:* appena sopra una testa un cartoncino sembra di quella persona.
- **L'incasso**, «+13,00 €», è un cartoncino come le scritte qui sopra (`takings.ts`): compare accanto allo schermo della cassa, senza coprirlo, sale piano di 20 punti e in un secondo e mezzo svanisce. Oltre i 28 metri non si disegna (AS-102). ✅ Una cassa ne mostra uno solo, quello dell'ultimo scontrino. Con «riduci movimento» compare e basta (AS-107). *Perché non le cifre dei cartellini:* quelle sono grandi quanto l'arredo, e dalla distanza normale non si leggerebbero.
- **Macchie sul pavimento** (fase 3), in tre livelli (SQ-122): una serie. Mentre si pulisce, la macchia si restringe (AS-105).
- **Una spesa lasciata a terra** (CL-101, fase 2) è una busta senza simbolo, se il cliente non aveva né cestino né carrello; altrimenti è quello che aveva, con il suo mucchio e, dalla fase 4, con la scatola di un ingombrante. A terra ci arriva in un quarto di secondo, mentre il cliente se ne va. Finché è lì ha il contorno sottile (AS-101): è in serie, quindi sono due chiamate in più per tipo. 💡
- **Ci si passa accanto**, anche in una corsia larga una casella (CL-102). Per questo la vista la mette sul bordo della sua casella, contro l'arredo o il muro più vicino, e il carrello per il verso della corsia. Chi passa si scosta come in 7.7, lei no. ✅ calcolato: accanto a un carrello, largo 58 cm, una persona di profilo passa a filo; un altro carrello lo tocca per qualche centimetro. ❓ fase 2
- **Quando qualcuno la raccoglie** (CL-103, CL-104) sparisce a gesto finito, e nello stesso istante i pezzi ricompaiono tutti insieme sui ripiani; cestino o carrello spariscono con lei, perché non si contano (CL-70). Ciò che non trova posto resta lì, in una busta. Lo stesso vale per la merce ripresa a un ladro quando è tutto pieno: aspetta in una busta accanto all'ingresso (SQ-183). 💡

### 4.6 Miniature per il tablet

**Le disegna il gioco**, con gli stessi modelli e la stessa luce. Hanno una porta loro, `createStudio`, perché servono anche senza una partita aperta: in «Nuova partita» c'è l'insegna con l'avatar accanto (SC-22). Preparate da Blender costano da 0,06 a 2,9 secondi e da 5 a 30 kB l'una, per ogni finitura; dal gioco una quindicina di millesimi di secondo, senza scaricare niente e già nei colori scelti: gli otto arredi della fase 1 sono pronti in 150 ms, i venti prodotti con le buste in altri 400, e intanto la pagina resta fluida. ✅

- **Tre misure:** 512 punti per lato nei riquadri, 768 nella pagina di un arredo, 1.536 × 1.024 per l'insegna. *Perché:* un riquadro arriva a 209 punti dello schermo, la pagina di un arredo a 384, l'insegna a un migliaio, e uno schermo Retina ne vuole il doppio.
- **Tutta la famiglia si vede dalla stessa distanza** (AS-41), un po' di lato e dall'alto: quella che basta al più grande del kit fra gli arredi che nel gioco ci sono già. Il fondo è trasparente, con un'ombra morbida dove l'arredo tocca terra. ✅ *Perché solo quelli che ci sono già:* i più grandi delle fasi dopo rimpicciolirebbero quelli di adesso, e nessuno capirebbe perché.
- **Una confezione invece riempie il suo riquadro**, grande o piccola che sia: di lei conta riconoscere quale è. ✅ È quella che sta sui ripiani, con le misure vere, il suo foglio (4.3) stampato quattro volte più fitto e il nome nella lingua di chi gioca; le buste delle casse hanno il disco del colore del negozio (AS-149). Si guarda un po' più da davanti degli arredi. *Perché:* su una bottiglia o un vasetto il nome gira intorno, e di lato se ne perdeva un pezzo. L'ombra è solo quella di ciò che tocca terra: un vasetto è largo sopra e stretto sotto.
- **Il collo chiuso riempie il suo riquadro come una confezione**, e si guarda di tre quarti come un arredo. È la scatola dello scarico, con la stessa etichetta stampata più fitta. *Perché di lato:* il nome sta su una faccia piana e si legge lo stesso, e si capisce subito che è una scatola.
- **I pezzi di muro si guardano dalla sala**, con le tinte di partenza, la fascia e il filo nei colori del negozio e le ante chiuse. Tutti dalla stessa distanza: quelli da due caselle si vedono larghi il doppio. ✅ Si riconoscono anche a 56 punti, nella barra in basso. ✅ *Perché da dentro:* da fuori un muro è bianco, e su un fondo chiaro non si staccherebbe.
- **Una persona si vede dalla vita in su** (`src/world/sitting.ts`): la stessa che cammina nel negozio, con i vestiti di `dress`, il viso contento e le braccia giù, girata un po' di lato, su fondo trasparente. È larga 384 punti. Sono tutte alte uguali e prese dalla stessa distanza: l'altezza vera gliela dà la pagina (`src/ui/cards/shopper.tsx`), così in un gruppo un bambino arriva alla spalla. Ogni immagine è di una persona sola, e il gruppo lo compone la pagina. *Perché:* la stessa immagine serve nella sua scheda e nella fila di una cassa. Due persone vestite uguali hanno la stessa immagine; se ne tengono sessanta, e poi si libera la più vecchia. *Perché:* di clienti ne passano migliaia. Un ritratto è pronto in una dozzina di millesimi di secondo e pesa una decina di kB; il primo ne vuole 85, più il tempo di leggere il modello. ✅
- **Si fanno solo quelle chieste, due alla volta**, e poi restano in memoria finché non cambiano. Se mentre una si disegna la stessa cosa viene richiesta con un altro nome o un altro colore, le domande di mezzo si saltano: si disegna solo l'ultima. ✅
- **Appena entrati si preparano prima che servano** (`src/ui/game/drawn-ahead.ts`): i prodotti e gli arredi che si possono avere adesso, poi i pezzi di muro e i colli; con un livello nuovo, quelli che ha aperto. Una alla volta, quando il browser non ha altro da fare, con 60 millesimi di respiro: sono pronte tutte e 53 in 6 secondi. *Perché:* aperto «Ordina» per la prima volta, i riquadri restavano vuoti fino a due secondi. Se si apre una finestra prima che siano pronte, dopo 0,15 secondi si vede un'icona: un pacco, una busta, un arredo, un muro.
- **La pagina chiede solo le miniature che stanno per vedersi** (`src/ui/game/miniature.tsx`). ✅ Prima quelle sullo schermo, poi quelle poco sotto, che passano dopo (`ahead`); chi esce dalla vista prima che la sua sia cominciata la ritira (`signal`). Su un elenco di 555 riquadri all'apertura le domande sono 44-48. Scorrendo a 2.300 punti al secondo non si vede mai un riquadro vuoto; a 6.000-8.000 si vede l'icona, e l'immagine arriva entro 0,6 secondi. Si prova con `/dev/style/pictures?list`. *Perché:* chiesti tutti insieme, 266 arredi sono 3 secondi di lavoro e 3,3 MB; chi clicca «Casse» aspetterebbe gli altri, e il browser può tenere occupati fino a 380 MB per averli pronti. ✅
- **Una nuova insegna è pronta in 55 ms**, quasi tutti per scriverla in WebP; pesa 35 kB. ✅ Scrivendo anche 16 lettere al secondo si vede a ogni lettera. *Perché non in JPEG:* si scrive in 15 ms, ma il browser lo fa quando ha tempo, e dopo l'ultima lettera a volte aspettava mezzo secondo. ✅ Safari non sa scrivere WebP e dà un PNG: qui va bene, perché resta nella memoria del computer.
- **L'indirizzo si dà a immagine già letta** (`decode`). Così la nuova prende il posto della vecchia senza lampi. ✅
- **Gli indirizzi delle immagini sono dello studio** ([formati.md](formati.md), 11): la pagina li mostra e basta. La stessa domanda dà lo stesso indirizzo. Di ogni cosa lo studio tiene una sola immagine: quando cambia l'insegna, un colore o la lingua, appena è pronta la nuova libera la vecchia (`URL.revokeObjectURL`). `close` le libera tutte. *Perché:* altrimenti resterebbero in memoria, una per ogni lettera scritta in «Nuova partita».
- **La pagina non tiene da parte un indirizzo:** lo richiede ogni volta che mostra il riquadro. ✅ Un'immagine già a schermo non sparisce quando la si libera; un indirizzo liberato e rimesso più tardi, invece, dà un'immagine rotta.
- Serve un secondo piccolo `WebGLRenderer`: disegnando in una texture del primo si perderebbe la correzione dei colori. ✅ Lo stesso mostra la persona che prova una divisa (SQ-115).

**Quando arrivano** (fase 1, [PIANO.md](../PIANO.md)). `createStudio` c'è dal giro 1, perché «Nuova partita» la usa già: dà l'insegna con il simbolo scelto, fatta come quella della facciata. Gli arredi, i prodotti e i pezzi di muro ci sono; se manca il modello c'è la scatola grigia con il suo codice, o la confezione più semplice con il suo nome. L'avatar accanto non lo disegna lui: la pagina ci mette davanti la sua fotografia (`public/photos/standing-0.webp` e `-1`), così cambiarlo non ridisegna niente. Di ciò che ancora non ha un'immagine, come un terreno, c'è un riquadro del colore del negozio, e lo dà sempre lo studio: così, quando arriva quella vera, la pagina non cambia. ✅

**L'immagine di uno slot** (PA-87) è la vista com'è in quel momento, ritagliata al centro. Misure e peso massimo sono in [salvataggi.md](salvataggi.md), 4. La fa `slot-picture.ts`; la si guarda in `/dev/load-test`, con P.

- Si copia subito dopo aver disegnato un fotogramma. Il gioco si ferma meno di 9 ms, e in una ventina è pronta. ✅
- **Si rimpicciolisce a metà alla volta.** *Perché:* tutto insieme il browser salta dei punti: la merce diventa un puntinato, e l'immagine pesa un quinto in più. ✅
- **Se pesa troppo si riprova con una qualità più bassa.** Con il negozio pieno pesa da 11 a 27 kB, quindi di solito basta la prima. ✅ misurato su 44 viste, anche da vicino
- **Safari non sa scrivere WebP e non lo dice:** restituisce un PNG quattro volte più pesante. ✅ Si guarda il tipo del risultato e, se non è WebP, si chiede un JPEG.
- Se qualcosa va storto si salva senza immagine.

**L'immagine ferma del menu** (SC-21) la fa questa officina nel giro 4 della fase 1: è la partita pronta `full-plan` vista da fuori (AS-56), di giorno. È grande 2.000 × 1.750 punti, quanto la parte destra del menu su uno schermo Retina, in WebP, al massimo 200 kB, e sta in `public/menu/shop.webp`. ✅ Una facciata di prova ne pesa 147. La targhetta «Aperto» non si deve leggere: l'immagine è la stessa nelle due lingue. Dalla fase 5 al suo posto c'è l'ipermercato (PA-17). 💡

### 4.7 Il piazzale (dalla fase 2)

Posti auto, corsie, curve, raccordi e attraversamenti sono strisce bianche stese sull'asfalto, che c'è già (CO-126). Stanno nei quadri come gli arredi e non fanno ombra. Quando cambia qualcosa si rifà il quadro toccato, circa 1 ms (4.1). 💡 Nella fase 1 ci sono solo i quattro posti auto e il passaggio del camion con cui si comincia.

- **Un posto senza strada ha le strisce tratteggiate** (AS-101, CO-129): mezzo metro dipinto, mezzo no. Quando le auto ci arrivano entra nel quadro anche la parte che riempie i vuoti, e le strisce diventano intere. 💡 ❓
- **La freccia dice da che parte vanno le auto** (AS-101, CO-83). Ce n'è una sulla corsia a senso unico, sulla curva e sul raccordo; due, una per metà, su quella a doppio senso. Fa parte del modello: si vede già nella sagoma e gira con R. 💡 Se in una corsia lunga sembrano troppe, se ne mette una ogni tre pezzi. ❓
- **Le strisce ai lati di una corsia le mette il gioco**, un metro alla volta, solo dove di là non si passa. Fra due corsie unite, o dove si apre un posto auto, non ci sono. 💡
- **Il tratto che si disegna da solo** è fatto delle stesse strisce, sulla casella o sulle due caselle rimaste libere fra due pezzi. Unisce una corsia a un raccordo o al passaggio del camion (CO-84), e un posto auto alla corsia, al passaggio del camion o alla strada (CO-85). Non è un arredo: non si compra, non si clicca, e sparisce se si toglie uno dei due pezzi che unisce. Con il pezzo ancora in mano si vede già, insieme alla sagoma. 💡
- **Se un posto è collegato, e quali caselle si uniscono da sole, lo dice una funzione delle regole**, `yardOf` ([regole.md](regole.md), 8), che il mondo chiama sulla sua copia della pianta (6.3). Dove passa il camion lo dice la struttura (`truckPath`). La vista disegna e basta.

---

## 5. Edificio, luce, stagioni

### 5.1 L'edificio aperto dall'alto

- **Il tetto è nascosto** mentre si gioca. Si vede quando il giocatore sceglie «Fuori» (AS-56). ✅ `roof.ts` lo fa dalla pianta, senza modelli: una lastra sopra ogni stanza, una cornice del primo colore del negozio lungo ogni bordo (sporge un filo meno dell'insegna, per non coprirla), e una macchina dell'aria ogni 90 caselle. Se il negozio cresce, il tetto lo segue.
  - **Chiudere e aprire** dura mezzo secondo: salgono prima i muri e poi compare il tetto; per aprire, il contrario. Così fra i due non si vede mai un vuoto. Con «riduci movimento» succede in un fotogramma. ✅
  - **L'interno si disegna ancora**, perché si vede dai vetri. Il tetto si disegna per primo, e la scheda salta ciò che copre; oltre i 14 metri la merce è quella semplice. Con `full-plan` a 30 metri i triangoli in Alta scendono da 294.000 a 156.000; in Media e Bassa sono 2.000 in più, quelli del tetto. ✅
  - **Ciò che è sotto il tetto non si clicca:** un clic lì vale come sul negozio vuoto, e con il destro non ci si va. ✅
  - Il tetto non fa ombra: quella dell'edificio la fanno già i muri interi. 💡
- **Niente copre la sala** (AS-55). Alberi, case e siepi fra la telecamera e un terreno comprato non si disegnano; la loro ombra resta. A ogni fotogramma si fa un conto solo per cosa, come se l'occhio fosse una luce: la sua ombra tocca un terreno comprato? Si nasconde anche ciò che copre il punto guardato, e ciò che si guarderebbe da dentro. ✅
  - Sparisce e torna in un quarto di secondo, a puntini, e torna solo quando è fuori di un metro: sul confine non va e viene. 💡
  - Lampioni e pensiline, dalla fase 2, seguiranno lo stesso conto. ❓
- **I muri stanno sulla linea fra due caselle** (CO-05). Quali pezzi esistono, e da che altezza comincia il vetro, è in CO-127; spessore, altezza e angoli sono in [modelli.md](modelli.md), 2 e 3.1. Quelli esterni il gioco li mette 8 cm più in fuori: la faccia interna sta sulla linea, e dentro non tolgono spazio a nessuno. ✅
- **I pilastrini** chiudono solo gli angoli che sporgono, uno per angolo, alto come il più alto dei suoi due lati. ✅ *Perché uno:* con uno per lato, il taglio di quello basso spuntava dal muro alto come un graffio. In un angolo che rientra due muri esterni si incrociano da soli. Dove un divisorio finisce contro un muro esterno che prosegue dritto, un pilastrino sottile gli copre la testa, con il colore della stanza in cui sporge: senza, si vedeva un filo del colore della stanza accanto. ✅
- **Sono fusi come gli arredi**, un piano alla volta: una forma opaca e una di vetro. Ogni vertice sa da che parte dell'edificio sta (nord, est, sud, ovest o dentro) e che tinta ha. Cambiando un pezzo si rifà tutto il piano: 0,7 ms con mille pezzi. ✅ La tinta è del bordo, non del pezzo: una vetrata messa al posto di un muro la tiene (CO-128).
- **I muri esterni dalla parte della telecamera si abbassano** a 0,9 m, gli altri restano interi (AS-54). ✅ Se la telecamera gira, salgono e scendono in un quarto di secondo. 💡 Ogni lato dell'edificio ha un numero solo, l'altezza del taglio: lo shader schiaccia lì ciò che sta sopra. L'ombra resta sempre quella del muro intero. ✅
- **Il bordo del taglio dice che cosa c'è sotto.** Di solito è scuro, e fa capire dov'è il muro. Dove c'è un vetro è azzurro chiaro. Non prende né luce né ombra. ✅ *Perché:* il vetro di una finestra comincia più in alto del taglio. Senza quel segno, sulla facciata, cioè dove si guarda sempre, le finestre non si vedrebbero mai.
  - **Al taglio tutto finisce sullo stesso piano**, e due colori lì sfarfallano. ✅ Perciò il taglio scuro conta come più vicino all'occhio di 4 mm, quello azzurro di 2, e il resto di niente. Cambia solo chi sta davanti a chi: i punti sullo schermo non si spostano, e non si apre nessuna fessura. Ciò che sta sopra una porta o una finestra compare quando il taglio ci arriva ([modelli.md](modelli.md), 3.4).
  - **Le teste dei pezzi non fanno ombra**, e colore, ombra e direzione di una faccia si leggono sempre dentro la faccia (`centroid`). ✅ *Perché:* senza, a ogni giuntura fra due pezzi e sulle cornici delle finestre uscivano file di puntini.
- **I muri interni sono bassi**, a 0,9 m.
- **Tutti i muri tornano alti, facciata compresa**, in due casi: 💡
  - mentre si ha in mano un pezzo di muro, o si dipingono le pareti. Si riabbassano con Esc;
  - con il pulsante «Muri» (SC-34), finché non lo si preme di nuovo. Così si può giocare guardando attraverso le vetrate.
- **La facciata alta costa quasi niente.** ✅ Misurata con 400 persone, 300 arredi e i vetri davanti alle corsie: 0,2 ms in più in Alta; in Media e Bassa la differenza è troppo piccola per misurarla. Se si alzano anche dei muri interni di vetro, un altro decimo. Il vero prezzo è ciò che non si vede: alla distanza normale un muro pieno nasconde quasi tre caselle dietro di sé.
- Porte e vetrate si abbassano con il muro in cui stanno.
- **Le porte si aprono da sole**, un'anta alla volta: solo quella davanti a cui qualcuno passa davvero. ✅ Non è una regola del gioco: la vista guarda la strada di chi cammina, che conosce per due caselle, e comincia ad aprire quando gli manca un metro e mezzo. Si aprono in mezzo secondo e si richiudono in otto decimi.
  - **Dal lato opposto a chi arriva**, così l'anta non gli viene addosso. Se di là c'è qualcuno fermo si apre verso chi arriva, un po' prima. 💡
  - **Resta aperta finché qualcuno sta nel posto in cui gira**, e se la strada di chi è entrato passa proprio lì va avanti fino a toccare il muro. ✅ *Perché:* chi svolta subito dopo la porta passava attraverso l'anta.
  - Ne basta un numero per anta, e le ante restano fuse nell'edificio: nessuna chiamata in più. L'ombra gira con loro. ✅
  - Misurato con il negozio pieno, in 15 minuti di gioco e 86 passaggi: un corpo tocca un'anta cinque volte, di spalla e per pochi centimetri. ✅
- **L'insegna scende con il suo muro e intanto scivola di lato**, finché la porta è libera (AS-44). Con il muro basso gli sta davanti, tutta sotto il taglio, e si legge da lontano come prima. ✅ *Perché lì:* ferma sopra la porta, la gente le passerebbe attraverso. Appoggiata in cima al muro basso, come si pensava prima, copriva una fila di caselle della sala (AS-55): provate tutte e due.
  - Va nel primo tratto di muro senza porte, dalla parte dove resta più grande; se è uguale, dalla più vicina. Da una porta si tiene a 25 cm. Se nemmeno rimpicciolita a un terzo ci sta, con i muri bassi non si vede. 💡
  - La targhetta (AS-49) va con lei e si rimpicciolisce con lei: sta dalla parte della porta, a 15 cm dal pannello. Con il muro alto invece pende dall'insegna, in mezzo alla porta, sempre intera; il suo davanti è a filo di quello del pannello, che altrimenti dall'alto le coprirebbe il bordo. Sotto si passa: restano più di due metri. ✅
  - Dalla fase 2 fuori si può mettere una panchina o una tettoia contro il muro: per l'insegna abbassata quel tratto conterà come una porta. ❓
- **Il pavimento** è una lastra sola per piano. Una piccola texture, un punto per casella, dice quale piastrella e quale tinta usare. ❓
- **Il terreno dell'isolato** si disegna allo stesso modo: è prato finché un lotto non è comprato, poi diventa asfalto tutto in una volta, già unito al resto (CO-126). 💡
- **Intorno all'isolato** (AS-68) ci sono, sempre uguali, un marciapiede come il nostro oltre la strada, con i suoi alberi, sette case con il giardino e un praticello di fronte al passaggio del camion; sugli altri tre lati un bosco rado. Il posto di ogni cosa è scritto a mano in `gardens.ts`; solo il bosco e gli alberi sui terreni da comprare sono sparsi da un conto, sempre uguale. Quando si compra un terreno i suoi alberi si nascondono come quelli che coprono il negozio, e il disegno delle ombre si rifà. 💡 Sono fusi in quadri di 48 metri, senza ombre vere. ✅ Misurato: da 3 a 6 chiamate in più, al massimo 66.000 triangoli.
  - **La loro ombra è un disegno solo**, fatto all'apertura: le forme da lontano schiacciate a terra lungo il sole. Lo stende il terreno, che lì spegne la luce del sole: stesso tono delle ombre vere, e nessuna chiamata in più. *Perché:* le ombre vere arrivano solo intorno al lotto (5.3), e devono restare anche quando l'albero sparisce. ✅ C'è anche nella qualità Bassa: senza, gli alberi sembrano sospesi.
  - **L'erba** ha due toni a chiazze larghe. Ciuffi e fiori si vedono solo da vicino: dalla distanza normale sembrerebbero granelli. 💡
  - **Se `outdoor.glb` non c'è**, intorno resta solo il prato e si gioca lo stesso.
- **La strada e il suo marciapiede** (CO-10) corrono lungo tutto il lato sud dell'isolato, e si disegnano ancora per 20 metri oltre i due capi. Il marciapiede è largo due metri, righe 85 e 86. La strada comincia dalla riga 87, e lì si posano gli attraversamenti (CO-88). 💡 *Perché due metri:* dalla fase 3 un ladro se ne va di lì, e chi lo insegue deve potergli arrivare accanto (SQ-141). Il capo più lontano è sempre ad almeno 60 metri dalla porta.
- **Il marciapiede di chi gioca è lo stesso pavimento** di quello pubblico: anche lui è a raso, e lo disegna il terreno, non un arredo ([modelli.md](modelli.md), 3.1). Il cordolo c'è solo dove il marciapiede finisce: verso l'asfalto, il prato e la strada. *Perché:* due lastre una sull'altra sfarfallano, e fra le due si vedeva la riga. ✅ Ce n'è uno più sottile, 12 cm, anche dove l'asfalto del piazzale tocca il prato. 💡
- **Quando arriva una struttura nuova** ([formati.md](formati.md), 4) la vista la confronta con quella di prima e rifà solo ciò che è cambiato: muri, tinte, strisce di luce o terreno. 💡

### 5.2 Più piani

- **Si disegna solo il piano scelto.** Quelli sopra sono nascosti (CO-19). Di quelli sotto si vede solo ciò che appare dai buchi di scale e atri, con le forme da lontano. ❓ fase 4
- Ogni posizione porta il numero del piano. Chi è sulle scale si vede da tutti e due i piani.
- Tre piani con 400 clienti costano quindi meno di un piano solo con 400.
- **Il montacarichi** sta nello stesso posto su due piani (SV-104). La piattaforma con il bancale sparisce nel soffitto e, di sopra, spunta dal pavimento: di ogni piano si vede solo la sua parte. 💡 fase 4
- **La mappa dei percorsi** (SV-99, SV-100) è una texture con un punto per casella, stesa sul pavimento. Dove non passa nessuno è trasparente.

### 5.3 Luce e ombre

I valori delle immagini di prova, da cui partire: ✅

| | |
|---|---|
| Sole | `#fff3df`, forza 2,0, dalla direzione (−18, 42, 24) |
| Cielo e terra | `#ffffff` e `#cfc6b8`, forza 1,15 in Alta e 2,1 in Media e Bassa |
| Riflessi d'ambiente | `RoomEnvironment`, forza 0,30, solo in Alta |
| Colori finali | `NeutralToneMapping` |
| Vetro | opacità 0,22, un solo passaggio (`forceSinglePass`) |
| Ombre | `PCFShadowMap`, `radius` 2, `bias` 5 mm, `normalBias` 0,02 |

La luce del cielo è più forte dove mancano i riflessi, altrimenti Media e Bassa vengono più scure di Alta. ✅

**Nella fase 1 è sempre giorno** e il sole sta fermo (AS-60). Dalla fase 2 gira piano (AS-62) e non scende mai sotto i 34 gradi: così un'ombra è lunga al massimo una volta e mezza l'oggetto.

**La mappa delle ombre contiene solo forme semplificate**, in quattro chiamate: gli arredi nella forma da lontano, la merce come scatole, una sagoma unica per tutte le persone, i carrelli. ✅ Nessuno nota la differenza, e il costo delle persone è 0,4 ms. ✅ **Costruito finora:** la merce in una chiamata sola (`shade.ts`), e delle persone un'ombra per pezzo, tranne occhiali e la spesa nel cestino o nel carrello: la loro sta già dentro quella di testa, cestino e carrello. ✅ Le scarpe la tengono: senza, chi prende da un ripiano sembra sollevato da terra. La sagoma unica resta da fare se le chiamate si avvicinano di nuovo al limite (9).

**Il `bias` si dice in metri**, e il gioco lo divide per la profondità della mappa. ✅ *Perché:* tre.js lo vuole come parte della profondità, e la nostra cresce con i terreni comprati. Con −0,0005 fisso erano da 3 a 6 cm: ai piedi di ogni cosa restava una riga di luce, e sembrava sollevata da terra.

**Copre tutto il lotto.** Con l'isolato intero sono 132 × 112 metri: in Alta un punto d'ombra è 3 cm, e i bordi restano morbidi e puliti. ✅ Se in Media sembrano grossi, la mappa si stringe su ciò che si vede e si sposta di un punto intero alla volta, così non trema: in AI Giants funziona già (`shadow-fit.ts`). Chi va via lungo il marciapiede ne esce: gli resta la macchia sotto i piedi. 💡

**La luce dalle finestre** (CO-127). Davanti a ogni vetro di un muro esterno c'è una striscia chiara: di giorno dentro, sul pavimento (fase 1); di notte la stessa striscia fuori, sul terreno (fase 2). Quanto è lunga lo dice CO-127. È un disegno, non una luce vera: ✅

- **Una texture vista dall'alto**, 10 punti per metro, con un numero solo: sopra la metà la striscia è dentro, sotto è fuori. Pavimento, terreno, arredi e persone la leggono secondo il posto in cui si trovano. Salendo si spegne: a un metro e mezzo da terra non c'è più. Per ora la legge solo il pavimento. 💡
- **Va dritta, e si ferma al primo muro.** Sfuma in 40 cm di lato e in fondo, dove intorno è buio; contro il vetro, contro un muro e fra due vetrate accanto no. Si ridisegna solo quando cambia un pezzo di muro. 💡
- **Di giorno si tinge il pavimento, non si aggiunge luce.** Il suo colore va a metà strada verso un giallo caldo, `#ffebad`. *Perché:* le piastrelle chiare sono già quasi bianche, e la luce aggiunta non si vedeva. Così si vede bene su piastrelle, legno e pavimento grigio. ✅
- **I vetri fanno ombra come il muro.** Se lasciano passare il sole si vedono due disegni di luce uno sull'altro, uno dritto e uno storto. ✅
- **La striscia schiarisce l'ombra del muro** in cui cade, dell'80%. ✅ *Perché:* il sole viene da sud, e davanti alla facciata la striscia sta per metà nell'ombra: lì, tinta e basta, sembrava una macchia sul pavimento. Approvato dal direttore il 27/12.

### 5.4 La notte (dalla fase 2)

**Niente lampade vere:** ogni luce in più rallenterebbe ogni punto dello schermo. Tutte le lampade sono disegnate in una texture vista dall'alto, 6 punti per metro. Ogni materiale la legge secondo il posto in cui si trova. 192 lampade costano 0,07 ms. ✅ Si ridisegna quando una lampada si accende, si spegne o si sposta. La luce delle lampade interne si ferma ai muri. Fuori, davanti a porte, finestre e vetrate, ci sono le strisce della sezione 5.3 (AS-64). ✅

- Quanto è larga la luce di ogni lampada lo dice il catalogo (`raggio`).
- L'edificio ha già una luce di base (CO-09): la texture parte da lì, così la sala non è mai buia. Le lampade la rendono più viva. 💡
- **Chiuso e senza nessuno al lavoro** (AS-64): penombra. La texture si ridisegna con una lampada ogni quattro e un quarto della luce di base; i frighi restano accesi, l'insegna no. 💡
- **Mentre si costruisce** la luce della sala torna piena, a qualunque ora (AS-65).

**Il sole si sposta a passi,** uno ogni mezz'ora di gioco (AS-62): l'ombra di alberi e case, che è un disegno solo, si rifà e sfuma da quella di prima. Prima si misura quanto costa. ❓

Verso sera, alle ore di AS-61, si passa piano dai valori del giorno a questi: sole × 0,14 e azzurro, cielo × 0,28, riflessi × 0,15, lampade da 0 a 1,35. I globi delle lampade si illuminano da soli.

**Lucernari e tetti di vetro** (CO-107, fase 4) usano la stessa texture: sotto di loro c'è una macchia chiara, piena a mezzogiorno e spenta di notte. 💡

### 5.5 Stagioni, pioggia e neve

Quando cambiano lo dice il calendario (PA-51, PA-55), e come va l'anno giorno per giorno è in AS-71. Fino alla fase 4 fuori resta primavera (AS-70). Per la vista ogni effetto è un numero da 0 a 1 che sale e scende piano. Non si carica niente.

| | Che cosa cambia | Come |
|---|---|---|
| Primavera | Erba chiara, fiori | Colore; fiori in serie, che crescono |
| Estate | Erba e chiome più scure | Colore |
| Autunno | Chiome gialle e rosse, foglie che cadono e restano a terra | Colore; una nuvola di foglie; foglie posate in serie, sempre di più |
| Inverno | Erba spenta, rami spogli | Colore; la chioma si restringe fino a sparire |
| Giorno di pioggia | Gocce, terreno più scuro e lucido, sole debole | 5.000 gocce in una chiamata ✅ |
| Giorno di neve | Fiocchi; prato, tetti e siepi diventano bianchi e lo restano fino a primavera 💡 | 5.000 fiocchi in una chiamata ✅; le superfici rivolte in alto si coprono ✅ |

- **Gocce e fiocchi non si disegnano davanti all'interno aperto**, altrimenti sembra che piova in negozio. Per ognuno lo shader guarda quale punto del pavimento copre: se è dentro l'edificio lo salta. ✅
- **Strada, marciapiedi, posti auto e scarico restano puliti** (AS-73): neve e foglie saltano quelle zone di colore. 💡
- Il costo di pioggia e neve non si riesce a misurare: meno di 0,1 ms. ✅
- La neve posata ha bisogno di un bordo irregolare e morbido, preso da una texture; con un bordo netto sembra plastica. ✅

---

## 6. Telecamera, mouse, posa

### 6.1 Telecamera

- Prospettiva stretta, 30 gradi: il negozio sembra un modellino e i muri restano dritti. ✅ Si guarda solo dall'alto (decisione 48): una vista ad altezza d'occhi non c'è.
- Si avvicina fino a 4 metri, 7 con l'edificio chiuso (più in basso entrerebbe nel tetto), e si allontana finché si vede tutto il lotto: con l'isolato intero, circa 170 metri. ✅ Più è lontana, più guarda dall'alto: 48 gradi dalla verticale a 13 metri, 42 a 28, 36 a 92. 💡
- Non esce dal lotto di più di 10 metri (AS-53). Dalla fase 3, lungo la strada, arriva fin dove si può ancora prendere un ladro (SQ-141).
- **La telecamera è un file nostro, `camera.ts`**, un calcolo puro con i numeri di AI Giants: smorzamento 0,12 e zoom verso il puntatore. ✅ *Perché non `MapControls` di three.js:* i voli, la parte coperta dalla scheda e la mappa piatta chiedevano di riscriverne metà. Così si prova tutto senza browser, e a 60 o a 120 fotogrammi la vista si muove uguale.
- **Clic destro e trascinamento destro sono cose diverse:** il primo manda il proprietario in un punto, il secondo gira la vista. È un clic se il mouse si muove meno di 4 punti e il tasto resta giù meno di 0,3 secondi. 💡 L'elenco dei comandi è nel capitolo 8.
- **Il volo** verso un avviso (AS-58) dura 0,8 secondi, con partenza e arrivo morbidi; se serve cambia piano a metà strada. Qualunque comando del giocatore lo ferma (AS-59). Con «riduci movimento» diventa un salto (AS-107). 💡
- **Dopo «Fermalo» la vista segue il ladro** (SC-230, AS-59, fase 3). La pagina chiama `follow` ([formati.md](formati.md), 11) appena le regole dicono sì. La vista vola da lui come verso un avviso, poi gli sta dietro tenendolo nella parte libera dello schermo. Non gira, e la distanza sta fra 13 e 28 metri. *Perché:* più da vicino non si vede arrivare chi lo insegue, più da lontano non si vede che cosa ha in mano. Segue il punto già ammorbidito (7.3), quindi non trema. 💡 ❓ fase 3
- **Un comando della vista la libera subito.** Da sola smette quando lui è preso, cioè ha le mani vuote, o quando sparisce: resta dov'è. Con «riduci movimento» non scorre: salta, e solo quando lui sta per uscire dalla parte libera. 💡
- **Aprire o chiudere una scheda non sposta la vista** (AS-59). ✅ Il punto guardato sta sempre in mezzo alla finestra, anche quando la scheda ne copre un pezzo. *Perché:* se stesse in mezzo alla parte libera, a ogni clic tutto il negozio salterebbe di 170 punti.
- **Se la scheda coprirebbe la cosa appena scelta, la vista scivola di lato** finché fra le due restano 16 punti; in su e in giù non si muove. Conta quanto è grande davvero: dello scarico tutti i riquadri, del camion com'è girato in quel momento. Una cosa più larga dello spazio che resta finisce in mezzo. ✅ Se poi chi gioca la riporta sotto la scheda, ci resta.
- **La cosa a cui si vola finisce in mezzo alla parte libera dello schermo**, e così ciò che si inquadra con «Tutto il negozio»: a destra la scheda ne copre una striscia (SC-170). È anche il punto intorno a cui si gira e ci si avvicina con i tasti. Se la scheda si apre a volo già partito, il volo cambia arrivo senza scatti. Quanto è coperto lo dice la pagina, con `covered`, ogni volta che cambia. ✅
- **La vista si salva con la partita** (AS-59): punto guardato, distanza, angolo e piano. Il mondo li manda ogni volta che la vista si ferma, e li riceve da `open`.
- La telecamera si muove anche in pausa. A gioco fermo si ridisegna solo quando cambia qualcosa: vista, puntatore, una decisione del giocatore. 💡 Così il Mac non scalda per niente.

### 6.2 Selezione

Uno sguardo parte dall'occhio, passa dal puntatore e arriva al pavimento: si prende la prima cosa che incontra, fra persone, ripiani, arredi, muri, l'insegna, colli e il camion. Se non ne incontra, ciò che sta per terra. È un calcolo puro. ✅ Non si usa il `Raycaster` di three.js: non conosce né gli arredi fusi né le persone animate.

- Risponde con ciò che serve al gioco: «arredo 12, ripiano 3», «persona 45, piano 1». Alla pagina manda gli id, non i posti dei messaggi, che si riusano.
- **Si prende, e si accende, solo ciò che cliccato apre qualcosa** (SC-35). Marciapiedi, corsie e posti auto avranno una scheda dalla fase 2 (SC-59): fino ad allora sono pavimento. ✅ *Perché:* passando il mouse davanti al negozio sarebbe un lampeggiare continuo di nomi inutili.
- Le icone sopra gli arredi si provano prima di tutto il resto: stanno davanti, e un clic porta alla cosa da sistemare (AS-103). Anche il clic destro: ci si va davanti. ✅
- **Con un pezzo di muro in mano** il raggio prende il primo muro che incontra, alto com'è in quel momento e con il suo spessore vero; se non ne incontra, il bordo più vicino sul pavimento. ✅ *Perché lo spessore:* un muro esterno sporge tutto verso fuori, e vicino a un incrocio si prenderebbe il pezzo accanto. Un pezzo largo più di un bordo si centra lì.
- **Di un arredo conta la forma vera,** faccia per faccia: prima si guarda la scatola delle sue caselle, che costa poco e ferma quasi tutti. *Perché non basta la scatola:* un clic in cima alla gondola davanti apriva la scheda di quella dietro. ✅
- **Un ripiano è il suo spazio intero,** dall'asse a quella sopra: si prende anche se è vuoto o dietro il vetro di un frigo, e il bordo con il cartellino è suo. Un fianco, la cima o lo schienale sono l'arredo, senza un ripiano. Di un arredo che non è ancora montato si prendono le scatole, o la sagoma, e mai un ripiano. ✅
- **Il camion si prende con la sua forma vera, dov'è in quel momento,** anche mentre curva o guardando dentro il cassone aperto: apre la sua scheda (SC-59). Con il clic destro si va nella casella accanto a lui più vicina a dove si è cliccato, di fianco o dietro. *Perché mai sotto o davanti:* sotto il proprietario sparirebbe, davanti c'è il muro. ✅
- **L'insegna si prende per tutto il suo pannello,** alta sopra la porta o abbassata accanto (SC-64). Con più ingressi le insegne sono la stessa cosa: hanno il contorno tutte insieme. Con `flyTo` si va davanti all'ingresso più a sud. La targhetta con lo stato non è l'insegna: lì sotto c'è il muro. Con il clic destro si va davanti al suo muro. ✅
- **Con il clic destro** si cerca la casella in cui andare (SC-38): quella dell'arredo più vicina al punto cliccato, o quella davanti a un muro alto. Le persone non contano, e un muro tagliato lascia passare: chi clicca il muretto davanti intende dentro, non il marciapiede. Se la casella è occupata il cerchio si sposta in quella in cui le regole lo fanno arrivare. ✅
- Ciò che è nascosto non ferma il raggio: la parte di un muro sopra il taglio, i piani di sopra, le lampade piatte. La parte bassa di un muro invece si può cliccare: apre la sua scheda (SC-45). Finché quella scheda non c'è (giro 4), un muro non si accende.
- Una persona è una scatola larga 64 cm, più del corpo: così si clicca facilmente. Una spesa a terra (CL-103, fase 2) ne ha una di almeno mezzo metro per lato, anche se è solo una busta. Una macchia (SQ-125, fase 3) si clicca su tutta la sua casella. 💡
- Si calcola al massimo una volta per fotogramma.

### 6.3 Posa e contorno

- **La sagoma è il modello vero**, disegnato due volte: prima solo la profondità, poi il colore. Così non si vedono le parti interne. ✅ Verde `#2fb463` o rosso `#f0453a`, mescolati al 72% con i colori veri, opacità 0,62.
- **La parte nascosta da altro si vede lo stesso**, tutta di quel colore e al 30%. ✅ *Perché:* una sagoma rossa può finire intera dentro ciò che c'è già, e non si capirebbe dove sta.
- Sotto ci sono il rettangolo dell'ingombro, la griglia da un metro e una freccia: indica il fronte o, in una corsia, da che parte vanno le auto (AS-101). Il colore non è mai l'unico segnale: ci sono anche la spunta o il motivo, scritto (CO-41).
- **Le caselle da lasciare libere** (CO-47, SC-41) sono quadrati di 90 cm con gli angoli tondi, uno per casella: verde chiarissimo se va bene, rosso `#f0453a` se no. Quali sono lo dice `spaceFor` ([regole.md](regole.md), 7), una volta per ogni giudizio del posto e non a ogni fotogramma. Una casella di là da un muro si dipinge anche lei, rossa: dice che da quella parte c'è il muro. ✅
  - **Una rossa si vede anche attraverso ciò che la copre.** *Perché:* di solito a coprirla è proprio l'arredo che la occupa, e a terra ne spuntava solo un filo. Sono gli stessi segni a terra disegnati una seconda volta, solo dove c'è qualcosa davanti: una chiamata in più, e solo mentre ce n'è una rossa. ✅
  - **Se il posto non va per colpa di un altro arredo**, è rossa anche la casella che gli si toglierebbe, solo quella e solo per quel motivo (`place.noFront`). Lo stesso per due casse che avrebbero davanti la stessa casella (`place.linesMeet`, CL-91): è rossa quella contesa. *Perché:* con due casse vicine il nome nella frase non basta. Se la casella persa sta tutta sotto la sagoma, però, si vede soltanto un rosso più pieno. ✅
- **Se il posto è valido lo decidono le regole**, con le stesse funzioni che usa il Worker: `checkPlacement` per gli arredi e `checkWall` per i pezzi di muro ([regole.md](regole.md), 7). Il mondo le chiama quando il puntatore cambia casella, quando la cosa gira e quando cambiano la pianta o il saldo. Il primo motivo che riceve (CO-54, CO-80) lo manda alla pagina, con il punto dello schermo in cui scriverlo (SC-41). 💡
- **Si compra sempre e solo dove si vede verde** (CO-40). La sagoma resta sotto il puntatore anche a mouse fermo, quando a muoversi è la vista: con i tasti, durante un volo, se cambia la finestra. Ogni casella nuova si giudica subito. *Perché:* il clic guarda sotto il puntatore, e la sagoma rimasta indietro mostrava un altro posto. ✅
- **Chi punta un muro lo vuole lì davanti** (CO-40, `placing.ts`): vale la casella accanto a quel muro, dalla parte da cui si guarda, e chi ha le spalle gliele dà da solo, coi muri alti e bassi. Se da quella parte non può stare mai, perché è fuori o in un'altra stanza, va dall'altra: di un muro abbassato si vede proprio la faccia di fuori. In un angolo un arredo largo si sposta quanto basta per starci. Con R lo si gira lo stesso, e resta così finché il muro guarda da quella parte. Una gondola o una cassa, a cui ci si affaccia da due parti, tiene il suo verso. ✅ *Perché:* il punto del pavimento dietro il muro è fuori, e la sagoma era sempre rossa.
- **E solo dopo averlo visto** (CO-42): per i primi 10 punti, o per mezzo secondo vero, un clic non posa ciò che si è appena preso. Si conta da dov'era il puntatore in quel momento, anche se stava sul tablet: per questo il mondo lo segue in tutta la pagina. Vale quando si preme, non quando si lascia. ✅
- **La copia della pianta sta nel mondo:** nasce dallo stato completo (`planFrom`) e segue i messaggi (`applyToPlan`). Alle funzioni si passano anche il saldo, altrimenti la sagoma sarebbe verde senza i soldi, e ciò che si sta spostando, che non deve intralciare sé stesso (CO-65).
- **Un clic, un pezzo** (CO-22, SC-42). Dopo il clic un arredo lascia la mano vuota, a meno di tenere premuto Maiusc (CO-42). Restano in mano da soli, girati allo stesso modo e fino a Esc, i pezzi di muro, le porzioni di edificio, i rivestimenti e tutto ciò che sta piatto sul piazzale. Niente si costruisce trascinando: si trascina solo il pennello delle tinte (CO-115).
- **Dipingere si vede subito** (CO-115, CO-119). Il mondo rifà pavimenti e muri con le tinte che la pagina sta provando (`preview`), con la stessa funzione del comando, `paintWith`: così ciò che si vede è ciò che verrà. Dopo «Applica» le tinte provate restano finché non arriva l'edificio vero, al massimo tre secondi. ✅
  - **Una riga chiara, con un filo scuro ai lati, gira intorno a tutta la zona** e non a ogni pezzo: è larga 12 cm, e almeno 5 punti dello schermo. Un'altra sta intorno a ciò che è sotto il pennello, che finché non è dipinto è anche un po' più chiaro. Una chiamata sola, e solo mentre si dipinge. ✅
  - **La riga sta 3 cm davanti al muro e si ferma un dito sotto la cima.** *Perché:* così passa dentro l'insegna e gli scaffali a parete, e loro la coprono. Con la spinta verso chi guarda che si usa per i segni a terra, da lontano usciva dal pannello dell'insegna. ✅
- **Le corsie sono arredi come gli altri** (CO-83, fase 2). I cinque pezzi, da 266 a 270, hanno ognuno la sua sagoma, con la freccia, e R li gira: quale mettere e dove lo sceglie il giocatore. Se il pezzo in mano si unirebbe a un altro, si vede già il tratto fra i due (4.7). Che cosa manca a un posto auto lo dicono le regole (CO-129). 💡
- **Con «Sostituisci»** (SC-49, fase 2) la sagoma dell'arredo nuovo non segue il mouse: sta ferma al posto del vecchio. Il vecchio intanto esce dal suo quadro, con la merce che ha sopra; con Esc ci torna. 💡
- **I muri sono fusi**, quindi un pezzo solo non si può colorare da sé. Quando si cambia (CO-128) o si demolisce (SC-45), quel pezzo si toglie dalla forma del piano. Al suo posto si disegna la sagoma: verde o rossa quella del pezzo nuovo, rossa quella del pezzo da demolire. Se il pezzo che c'era è più largo sparisce tutto, e torna quando la sagoma va altrove. ✅
- **Alla conferma le regole ricontrollano**, perché un attimo dopo possono essere cambiati i soldi o un altro arredo. Finché non arriva la risposta un altro clic non conta: così un doppio clic compra una volta sola. Se è un no, la sagoma diventa rossa con il motivo e resta in mano. Se è un sì, resta disegnata finché non arriva la cosa vera, circa un decimo di secondo dopo: altrimenti sparirebbe e ricomparirebbe. 💡 Le persone non bloccano mai una posa: si spostano loro (CO-50), come dice la sezione 7.6.
- **Il contorno** è chiaro, con fuori un filo scuro di un punto: è spesso 1,5 punti su ciò che il mouse indica e 3 su ciò che è scelto, a qualunque distanza e in ogni qualità (AS-101). Una chiamata segna dove sta l'oggetto (`stencil`); una seconda ne disegna 16 o 24 copie, spostate di poco sullo schermo in otto direzioni, e ne tiene solo ciò che esce dal segno. ✅ *Perché non un oggetto gonfiato:* agli spigoli vivi di uno scaffale la riga resta aperta; un guscio rovesciato, poi, lascia righe anche dentro. Se gli arredi sono tanti, come un reparto da dipingere (guida 26), prima si fondono in un blocco solo. 💡
- **La riga sta un filo più avanti dell'oggetto**, tre volte il suo spessore: alla base la coprirebbe il pavimento. Chi passa davvero davanti la copre lo stesso. ✅
- **La merce fa parte del suo arredo:** la riga gira intorno anche ai pacchi che sporgono in cima, e li segue quando calano. Dietro un vetro non serve. Di un pacco si contornano le scatole, di un posto auto il rettangolo, dello scarico tutte le caselle. ✅
- **Con la scheda aperta le righe possono essere due:** quella spessa resta su ciò che è scelto, quella sottile segue il mouse. Ognuna segna in un `bit` suo, così non si cancellano. Se il mouse torna su ciò che è scelto, resta solo la spessa. ✅
- **Il camion resta contornato anche mentre se ne va:** la forma è sempre quella e la riga si sposta con lui; ruote e porte le muove lo stesso shader che lo disegna. ✅
- **Sulle persone funziona allo stesso modo:** i pezzi di quella persona si fondono in una forma sola, che si muove da sola con lei: due chiamate anche qui. ✅ Un ladro ha il contorno di chiunque altro: niente lo segnala (AS-95).

### 6.4 Dall'ordine all'arredo pronto

| Stato (CO-55) | Che cosa si vede |
|---|---|
| Ordinato | La sagoma, grigio azzurra come il disegno di un progetto, ferma, con «Arriva tra 2 ore» (4.5). Il rettangolo e la freccia non ci sono: servono solo a chi sta scegliendo il posto. Le persone ci passano attraverso (CO-49). ✅ |
| Consegnato | Una scatola di cartone per ogni casella dell'arredo, sempre la stessa ([modelli.md](modelli.md), 7): così si vede quanto è grande. Ognuna è un po' storta, mai come la vicina; accanto a un muro si scosta, e se non ci sta si stringe. Un arredo appeso, o sopra un altro, resta una sagoma, senza più il tempo. ✅ Sopra c'è la chiave (AS-103). 💡 |
| In montaggio | Le scatole si chiudono, l'arredo cresce dal basso, e sopra restano la sagoma e i minuti che mancano. Quanto è cresciuto lo ricava la vista: parte da `built` e arriva a intero alla fine del tratto `build` di chi monta, e da lì viene anche il tempo. Se chi monta smette, il nuovo `built` arriva un attimo dopo: fino ad allora l'arredo resta com'è. ✅ |
| Pronto | L'arredo entra nel suo quadro ✅ |

Sagome e pacchi si possono spostare (CO-60, CO-64). Muri, pavimenti e colori valgono subito e saltano questi passaggi.

**Come si disegna.** Le sagome sono fuse insieme, e così gli arredi montati in parte; le scatole sono una serie. In tutto al massimo 7 chiamate, quanti che siano i pacchi. ✅

- **Crescere costa un numero.** Fin dove è montato un arredo sta nella sua riga della tabella (4.1). Lo shader butta via ciò che sta sopra, la sagoma ciò che sta sotto, e nell'ombra la parte che manca si schiaccia sul taglio. Nessuna forma si rifà mentre cresce. ✅
- **Dove è tagliato si vede dentro.** Le facce interne si disegnano anche loro, appena più scure: senza, un pannello sembra un foglio di carta. ✅
- **Le scatole compaiono e si chiudono in 0,3 secondi**, e la sagoma sfuma insieme a loro. Con «riduci movimento» cambiano di colpo (AS-107). Aprendo una partita ciò che è a metà è già a metà: non cresce da terra. ✅
- **Le ombre delle qualità che le rifanno solo ogni tanto** aspettano che l'arredo sia cresciuto di 5 centimetri (4.4). ✅

---

## 7. Dalle regole al movimento

Le regole girano in un Worker, a passi fissi. **Decidono tutto: dove va una persona, quando prende, quando il pezzo passa di mano.** La vista mostra, e non decide mai.

### 7.1 Che cosa mandano

Dieci volte al secondo mandano solo le novità. Com'è fatto un messaggio, byte per byte, è in [formati.md](formati.md), 4; lo stato completo è alla 5. Qui c'è perché sono fatti così.

- **Tratti, non posizioni.** «La persona 12 va da A a B fra questi due istanti», oppure «fa questo gesto fra questi due istanti». A 60 o a 120 fotogrammi il movimento è fluido lo stesso, e il messaggio resta piccolo: con 400 persone che fanno la spesa sono di solito 50 tratti ogni decimo di secondo, al massimo 77, cioè 2,5 kB. ✅
- **In testa c'è il ritmo:** di solito 1, meno di 1 se il computer è lento e il negozio rallenta (PA-41).
- **Le regole dicono l'azione, la vista sceglie il movimento:** in basso o in alto, davanti a un'anta o a un ripiano aperto. Così un movimento si può rifare senza toccare le regole.
- **I tempi sono relativi al messaggio.** Un numero da 32 bit che contasse dall'inizio della partita, dopo 18 ore distinguerebbe solo gli 8 ms, dopo 73 ore i 31: le persone tremerebbero. ✅ calcolato
- **Le altre novità**, cioè merce, prezzi, arredi, chi entra e chi esce, portano il loro istante e aspettano il loro turno come i tratti.
- **Lo stato completo è uguale per tutti.** Il gioco, lo sfondo del menu (PA-17) e la scena di carico usano lo stesso formato: per la vista sono la stessa cosa.

### 7.2 L'orologio della vista

La vista sta **0,2 secondi indietro** rispetto alle regole. Così il tratto seguente è sempre già arrivato, anche se un messaggio tarda.

```ts
// rules: ora dell'ultimo messaggio; pace: il suo ritmo; t: l'ora che si sta mostrando
tick(dt: number) {                              // dt: secondi dall'ultimo fotogramma, al massimo 0,1
  const lag = rules - t
  if (lag > 1.5) { t = rules - 0.2; return }    // il browser si era bloccato: salta al punto giusto
  if (!paused && waiting) {                     // alla partenza e alla ripresa mette da parte 0,2 secondi
    if (lag < 0.2) return
    waiting = false
  }
  const rate = pace * Math.min(1.25, 1 + (lag - 0.2) * 0.5)
  t = Math.min(rules, t + dt * (paused ? Math.max(1, rate) : rate))    // in pausa raggiunge le regole e si ferma
}                                               // quando il gioco riparte, waiting torna vero
```

La pagina legge quest'ora con `World.time()`: la usa il camion di «Ordini inviati» (SC-79), che così scorre a ogni fotogramma e in pausa sta fermo.

| Prova ✅ | Risultato |
|---|---|
| 30 secondi al ritmo vero, 400 persone | Ritardo fra 0,11 e 0,24 secondi; la vista non resta mai senza tratti |
| 25 pause e riprese | Una decisione presa in pausa si vede entro 0,27 secondi. Alla ripresa nessuno scatto; senza l'attesa di 0,2 secondi, 17 |
| Regole al 60% della velocità per 20 secondi | Con il ritmo nel messaggio tutto rallenta in modo uniforme. Senza, la folla si ferma e riparte 119 volte |

### 7.3 Camminare

1. **I tratti aspettano in fila**, quattro per persona. Uno nuovo non cancella mai quello in corso. ✅ Cancellandolo, le persone saltavano di 30-40 cm.
2. La posizione è quella del tratto, ammorbidita: ogni fotogramma recupera `1 - exp(-dt / 0.10)` della distanza. Si cammina solo in quattro direzioni (PA-115): gli angoli retti diventano curve. La persona resta in media 11 cm indietro lungo la strada, e non si nota; di lato si scosta di 1 mm, al massimo di 9 cm nelle curve. Quando la mano tocca il ripiano l'errore è mezzo millimetro. ✅
3. Il corpo si gira verso dove va, al massimo di 9,5 radianti al secondo (un giro in due terzi di secondo). Chi arriva per fare un gesto si gira già durante l'ultimo passo. *Perché:* girandosi dopo, le mani toccavano la merce mentre il corpo ruotava ancora, e andavano a oltre 6 metri al secondo. ✅
4. Il passo avanza con la **strada fatta**, non con il tempo, e chi è più basso fa passi più corti. Sul dritto i piedi non scivolano, a nessuna velocità. Proprietario e dipendenti fanno 2,5 metri al secondo (PA-37), i clienti da 1,75 a 3 secondo il profilo (CL-05). Solo chi insegue un ladro corre, a 5: il proprietario (SQ-141), o la guardia se è lontana dalla sua uscita (SQ-144). La vista usa `walk` fino a 3,5 e `run` oltre. ✅
5. **Anche nelle curve il piede a terra resta dove si è posato** (AS-100). Da solo non lo farebbe: il corpo gira e se lo porta dietro, in media di 5 cm su un percorso a zig zag, anche di 20. La vista ricorda il punto in cui il piede si è posato e sposta la gamba di ciò che manca: niente all'anca, tutto alla suola, al massimo 16 cm. Quando il piede si alza, torna al suo posto. Lo scarto medio scende a 2 mm e la gamba resta naturale. ✅ Costa 0,01 ms ogni 100 persone e serve solo per chi si vede da vicino. Resta fuori il dietrofront, dove il piede gira con il corpo.
6. **Chi si ferma finisce il passo.** Il movimento del cammino continua finché il corpo va a più di 0,6 metri al secondo. Poi il piede che è per aria si posa al suo posto, e l'altro lo raggiunge con un passetto di 0,2 secondi, alto 5 cm. Ognuno va dove il corpo **si fermerà**, non dove sta passando: così basta un passetto a testa. ✅ Se fermandosi il corpo si gira, il piede rimasto indietro non aspetta che l'altro abbia finito di posarsi, e mentre torna la gamba non si allunga più di 16 cm. *Perché:* aspettando, restava tesa di traverso anche di mezzo metro, per un quarto di secondo. ✅ Prima, fermandosi, un piede scivolava anche di 23 cm; ora di uno.
7. **Chi si gira da fermo fa dei passetti**, un piede alla volta, quando un piede è fuori posto di più di 4 cm. Con un passetto si gira al massimo di un quarto di giro. *Perché:* di più, i due piedi finirebbero uno sull'altro. ✅ Prima un mezzo giro li trascinava di 34 cm, ora di niente. Tutto questo è in `feet.ts`.

### 7.4 Cambiare movimento

Ogni persona ha **due posti** per i movimenti. Quando cambia, nel primo resta fermo quello che esce, nel secondo parte quello che entra, e in 0,16 secondi il peso passa dall'uno all'altro. Se le mani hanno tanta strada ci mette di più, al massimo 0,32: nel passaggio non vanno mai più svelte di 2,2 metri al secondo. ✅ Finito il passaggio, il posto libero serve a mescolare le due altezze della presa; la seconda entra piano, in un altro passaggio.

**La posa non salta mai**, ✅ nemmeno in questi due casi:

- **Si cambia a metà**, di un passaggio o di una presa fra due altezze. Le pose sono già due, e per una terza non c'è posto: prima si torna alla più vicina delle due, in meno di un decimo di secondo, e poi si passa. *Perché:* buttandone via una la mano faceva fino a 25 cm in un fotogramma.
- **Lo stesso gesto ricomincia da capo**, per esempio in cassa con un altro cliente: è un passaggio come gli altri.

✅ Senza questa cura ogni persona faceva 13 scatti al minuto. Con i due posti, nessuno. Costo: 0,02 ms per 400 persone.

### 7.5 I gesti

**Quanto dura lo decidono le regole, la vista si adatta.** Ogni movimento dichiara la sua durata naturale, quante volte si può fare e dove può fermarsi. La tabella con tutte le durate delle regole è in [modelli.md](modelli.md), 8.6.

- **Quanti gesti.** Quanti ce ne stanno a passo naturale, e mai più dei pezzi. All'ultimo può mancare la coda, come qui sotto: così i 2,5 secondi di dieci pacchi sono due prese e non una lenta, e un ripiano in 5,5 secondi ne vuole quattro da 1,4. Chi ha aperto un'anta la richiude sempre. **Mai sopra 1,15 volte** (AS-96): se il tempo non basta per un gesto in più ne fa uno in meno, e aspetta. 💡
- **Se il tempo è poco si taglia la coda.** Capita solo ai dipendenti più svelti (SQ-24), che fanno in un secondo un gesto da 1,5. Finisce a 0,80 e il resto si perde nel primo passo: così va a 1,1 volte la sua velocità, non a 1,4.
- **Pagare si fa una volta sola.** Se il cassiere è lento, il cliente aspetta fermo e paga alla fine, con un gesto solo.
- **Dietro un'anta che gira, un lavoro lungo ripete solo la parte centrale**, quella che il gesto dichiara in `repeat`: da 0,36 a 0,722. L'anta si apre una volta, resta aperta e si chiude alla fine. ✅ In quei due istanti la posa è la stessa. Vale anche per più ripiani di fila dietro la stessa anta. 💡
- **Dietro un'anta che gira servono tre secondi:** in uno e mezzo la mano arrivava a 7,7 metri al secondo, e sembrava uno scatto. ✅ Per questo le regole danno un minuto e mezzo in più, sia al cliente (CL-61) sia a chi rifornisce (ME-63).
- **I movimenti che vanno di continuo** (alla cassa, spazzare, montare) seguono il loro passo per tutto il tempo. Quanti pezzi passano lo dicono le regole.

**Quando il pezzo passa di mano:**

- **Le regole lo contano** a gesto finito (ME-04), e il cambio di quantità dice chi l'ha fatto.
- **La vista lo anticipa** al contatto, nell'istante `touch` che ogni gesto dichiara ([modelli.md](modelli.md), 8.5). Il cliente toglie il suo pezzo, e gli altri uguali uno ogni quarto di secondo; chi rifornisce fa comparire una parte dei pezzi a ogni presa. Sul ripiano si vede il numero delle regole, più o meno questi anticipi. 💡 *Perché:* altrimenti la mano tornerebbe indietro vuota, e il pezzo sparirebbe mezzo secondo dopo.
- **A ogni presa di chi rifornisce si vede passare un pezzo** ✅, per tutti quelli di quella presa. Esce dal collo a terra, piccolo la metà, e in un quarto di secondo è nella mano; davanti a un'anta in 0,4, perché il collo sta più in là. Poi segue la mano, e nell'ultimo decimo e mezzo va al suo posto: ci arriva quando la mano tocca, insieme agli altri. Chi riporta in magazzino fa il contrario: dal ripiano alla mano, e da lì nel collo. *Perché:* sul ripiano i pacchi comparivano dal niente, con la mano vuota.
- **Fra la mano e il collo il pezzo fa un arco, e gira intorno a chi lavora.** Conta dove si vede il corpo, non la casella: davanti a un'anta fa mezzo metro di lato, e il pezzo gli passava in mezzo. ✅ Una prova lo segue in ogni fotogramma, su cinque arredi e con le regole vere.
- **La scheda segue gli stessi pezzi**, ma li conta con il tempo trascorso e non con le prese: fra i due numeri può esserci una presa di differenza, per un attimo ([formati.md](formati.md), 6). 💡
- **Quando arriva il numero nuovo**, o il gesto si interrompe, gli anticipi di quella persona si cancellano. Così un pezzo non si conta mai due volte.

**Un collo passa di mano allo stesso modo** ✅, allo scarico e nei moduli del magazzino:

- **Quando le mani lo toccano, sparisce da lì e lo ha chi lo prende.** Va fra le sue braccia in un ottavo di secondo, salendo un po' ad arco, e in 0,4 si raddrizza. Una scatola è uguale davanti e dietro: se è girata dall'altra parte la si tiene così, senza farle fare mezzo giro.
- **Chi lo posa lo lascia un attimo prima**, così al contatto è già al suo posto. Se le regole dicono che gli resta della merce, riprende quel collo da lì.
- **Il corpo va dove servono le mani.** Allo scarico si sta a un metro dal collo e le mani arrivano a 70 cm: gli altri 30 li fa il corpo, con un passo avanti prima del contatto e uno indietro dopo. Di più no: il resto lo fa il collo. Verso uno scaffale il passo è al massimo di 6 cm, perché testa e petto arrivano già al bordo delle assi.
- **Il settimo posto** (ME-113) si vede solo finché `dock` è lungo sette: il collo di buste, il suo quadrato bianco per terra, e il clic. ✅ Quale casella è lo dice `ShopCopy.dockCells`: chi disegna legge da lì, mai da `structure`.
- **Il tratto dice quale posto** ([formati.md](formati.md), 4), e chi prende si gira verso quello. Ci si ferma sempre nella casella accanto a quel posto (ME-104), quindi il collo è sempre a un metro.
- **Così ogni collo si vede una volta sola**, e non sparisce né salta: una prova li segue in ogni fotogramma di ogni lavoro, con le regole vere.
- **Con due colli, quello che non serve va a terra** accanto a lui: chi alza il secondo appoggia il primo, poi se lo mette sopra; chi posa il primo appoggia l'altro. 💡 *Perché:* le mani arrivano proprio dove sta il collo da prendere o da posare, e quello che tengono ci finirebbe dentro.
- **Quale dei due posa** lo dice il ripiano, se ha già un prodotto; se no è il primo. Mentre le mani muovono un collo le notizie su ciò che ha in mano non contano: si vede già com'è dopo.

**Il corpo e la mano:**

- **Ombra, anello, inizio della strada azzurra e clic seguono il corpo**, non la casella ✅: stanno a metà fra i piedi e il bacino, anche durante il passo avanti che è dentro il movimento. *Perché:* chi prende da uno scaffale va avanti di mezzo metro, e con l'ombra rimasta indietro sembrava staccato da terra.
- Il palmo arriva all'altezza del pezzo, e si ferma sul filo dell'asse: davanti c'è sempre la prima fila, anche quando si toglie un pezzo da quella dietro. In orizzontale il corpo si sposta di ciò che manca, al massimo 13 cm: prima di tutto indietro, se le assi sono più vicine del solito (11 cm davanti a una gondola), poi di lato, verso il pezzo. ✅ Misurato con le regole vere su scaffali, gondola e frighi: la mano non entra mai nella merce. Davanti a un ripiano più stretto di una casella ([modelli.md](modelli.md), 3.2) può mancare di più, fino a 42 cm ✅ calcolato: allora ci si ferma già un po' di lato, sempre dentro la propria casella. 💡 ❓ fase 2
- **Ci si ferma davanti alla colonna giusta e dal lato giusto** (PA-124): il braccio non raggiunge la seconda anta del 017 né l'altro lato di una gondola.
- **Se un arredo si usa da tutti i lati** (CO-47) il ripiano può stare dalla parte opposta. La mano va verso di lui fin dove arriva, e il pezzo la raggiunge in un decimo di secondo. 💡 ❓ fase 2
- La mano prende il pezzo fra 5 e 12 cm dalla base. Dopo il contatto il pezzo la segue per un attimo, poi sparisce nell'inventario del cliente (4.2, AS-89); con cestino o carrello (fase 2) sparisce a fine gesto, e il mucchio cresce. Un ingombrante va subito sul carrello, nella sua scatola (4.2). 💡
- **Chi ha il cestino lo posa a terra accanto a sé mentre prende** (fase 2), e lo riprende a gesto finito. *Perché:* la mano che non prende va indietro, e il cestino entrerebbe nelle gambe ([modelli.md](modelli.md), 8.2). 💡 Da costruire.
- **Un ladro prende come gli altri clienti** (AS-95, fase 3): stessi gesti, stesso passo. Ciò che ha preso non si vede, a meno che stia nel cestino o nel carrello, ed esce senza busta; cammina anche quando lo si insegue (SQ-182). Quando lo si prende (SQ-183) sta fermo, con `idle`: al contatto di `stop` la merce sparisce da lui; a gesto finito ricompare sui ripiani, o a terra se non c'è posto (4.5), e cestino o carrello spariscono: non si contano (CL-70). 💡
- Chi rifornisce a mani nude appoggia il collo a terra accanto a sé, dove si incontrano quattro caselle: alla sua destra e un po' indietro, o a sinistra se lì c'è un muro o un arredo. *Perché lì:* chi cammina passa nel mezzo delle caselle, e non lo tocca mai. ✅ Davanti a un'anta che gira lo mette dalla parte della cerniera, dietro la punta dell'anta aperta: dall'altra parte fa il passo indietro. Se il posto manca ce ne sono altri quattro in fila, fino a proprio dietro di lui. ✅ Una prova guarda con i vertici veri che non lo tocchino né le gambe né l'anta. Dalle braccia a terra ci passa in almeno 0,35 secondi, girando intorno a chi lo porta; al contrario in almeno 0,45, perché intanto lui si gira e riparte. Se il giro intorno a lui è lungo dura di più, così non va mai più svelto di 5 metri al secondo. Finché lui si gira il collo segue le mani, e se lo si ferma a metà gesto ci torna piano: non salta mai. *I numeri:* in un fotogramma si sposta al massimo di 12,5 cm, quando le mani da sole ne fanno 9,8; prima erano 33,5, e 83 fermandolo a metà gesto (adesso 11,5). ✅ **Se i colli sono due** stanno tutti e due a terra, ognuno nel suo posto: il migliore è di quello che serve, l'altro prende il primo libero che non lo tocca, e resta chiuso. In una nicchia dove ne entra uno solo vanno uno sopra l'altro. 💡 Quando è vuoto si rimpicciolisce e sparisce. Chi riporta in magazzino la merce di un ripiano (ME-51) apre un collo nello stesso posto, ci mette i pezzi e poi lo prende. ✅ Con un carrello il collo resta sul carrello. La scatola di un ingombrante non tocca mai terra: va dritta sul ripiano. 💡
- **A terra il collo è aperto,** con le falde alzate, e dentro si vedono i pezzi. Si apre quando tocca terra e si richiude quando le mani lo riprendono. *Perché:* si capisce da dove esce il pezzo che ha in mano. ✅ Di quanti pezzi restano le regole non dicono niente: si vedono quelli di quel ripiano, che calano a ogni presa; chi riporta in magazzino lo vede riempirsi. Sta alzato di 12 mm, se no l'anello del proprietario si vedrebbe sul fondo.
- **Dietro un'anta il collo sta più in là,** 48 cm di lato e 63 indietro: le falde non toccano né la punta dell'anta né le gambe di chi lavora. Chi passa nella corsia accanto può sfiorarlo di 4 cm. ✅
- Con un collo in mano, chi fa un altro lavoro lo appoggia a terra accanto a sé e lo riprende alla fine. Mentre corre dietro a un ladro il collo non si vede. 💡
- **Chi prende con un cestino lo posa a terra**, e lo riprende quando ha finito (AS-89). ✅ Sta alla sua sinistra, dalla parte della mano che lo tiene, e un po' indietro; se lì c'è un muro, un arredo o un altro che prende, in uno dei posti di riserva dei colli. Davanti a un'anta va dietro la cerniera. *Perché:* mentre una mano prende, l'altra va indietro, e il cestino finirebbe nelle gambe. Se prende subito qualcos'altro dallo stesso ripiano non lo rialza. Chi prende un cestino o un carrello entrando fa il gesto su un arredo senza ripiano, con 0 pezzi: a terra non posa niente. I pezzi presi volano nel cestino, o nella vasca del carrello.
- **Cestino e carrello si prendono da dove stanno** (CL-65, CL-70). ✅ Il portacestini e la fila dicono dove sono (`lend_1`, [modelli.md](modelli.md), 3.2): si guarda il più vicino a chi allunga la mano. Al contatto il cestino parte da lì e passa nella sinistra. Per il carrello le regole fermano il cliente davanti alla fila, ma **lo si vede dietro il manico**, girato come il carrello (AS-100): ci arriva negli ultimi passi, lo prende con tutte e due le mani e fa un passo indietro di 45 centimetri per tirarlo fuori; poi se lo gira intorno, sempre con le mani sopra. Chi lo riporta fa lo stesso al contrario: lo spinge nella fila, lo lascia e prende in mano le sue buste. Chi è con lui lo aspetta accanto alla fila, dove il carrello non passa. Se dietro il manico c'è un arredo, un muro o un altro, resta nella sua casella e il carrello gli va davanti. *Perché non si allunga una mano:* il carrello usciva da solo, e poi lo si spingeva dalla parte della vasca. La pila e la fila restano com'erano: non si contano. Le regole dicono che cosa ha solo alla fine del gesto: se si interrompe, torna come prima.
- **Il carrello non gira con chi lo spinge.** ✅ Quando il cliente si volta verso lo scaffale il carrello resta dov'era, altrimenti attraverserebbe la merce. Ha un posto e un verso suoi (`cart.ts`). Se sta davanti o dietro lo decidono le regole ([regole.md](regole.md), 9), e lo dice ogni tratto; la vista decide come ci arriva:
  - **davanti** va verso il punto della strada 85 centimetri più avanti, così la curva la comincia lui; se la sua punta finirebbe in un arredo o in un muro si volta dalla parte libera più vicina, e chi arriva davanti a uno scaffale lo lascia di lato;
  - **dove la strada finisce contro qualcosa e poi volta**, come appena fuori dalla porta, le regole per un passo lo dicono dietro: da che parte si va lo si sa solo dopo. Chi lo spinge non se lo gira intorno: lo spinge fin lì, voltandolo dalla parte da cui si esce. *Perché:* faceva tre quarti di giro dalla parte sbagliata. La vasca può passare sopra un posto auto, che è solo una striscia per terra. ✅
  - **si gira sempre dalla parte corta**, anche se così sfiora un arredo per un attimo; ✅
  - **chi torna indietro** lo gira intorno a sé, se c'è posto; in una corsia stretta si volta e se lo tira dietro dal manico, come un rimorchio, finché non c'è posto per riportarlo davanti;
  - **in fila e alla cassa sta sempre dietro**, qualunque cosa dica il tratto: davanti c'è la persona che aspetta, o la cassa (CL-91);
  - **da fermo** si sposta solo se tocca un arredo, o se chi lo ha o un altro che prende lì accanto ci finirebbe dentro. Se intorno è tutto pieno tocca una persona, mai il mobile. ✅

  ✅ Provato con quattro partite in cui ogni cliente ne ha uno: nessuno scatto. Le strade di quelle partite sono di chi è a mani vuote, e agli spigoli il carrello tocca un arredo in meno di 2 fotogrammi su cento di chi cammina, quasi sempre per pochi centimetri.
- **L'anta segue il gesto**, con gli istanti scritti in [modelli.md](modelli.md), 8.5. Se due persone usano la stessa anta vale l'apertura più grande, così nessuno la chiude in faccia all'altro.
- **L'altezza della persona conta:** chi è alto il 92% ha il braccio più corto. La vista calcola la presa con la sua altezza, e il corpo va avanti di ciò che manca, al massimo 6 cm. ✅

**I suoni partono da qui:** a ogni contatto la vista manda un avviso (7.8).

### 7.6 I casi scomodi

| Succede | Che cosa fa la vista |
|---|---|
| Pausa | Si ferma tutto, anche respiro, neve e ante. Resta tutto fermo anche se il negozio si ridisegna, per esempio passando sopra un arredo: vanno avanti solo la vista, i muri che scendono e il cerchio di SC-38. ✅ Le decisioni prese in pausa si vedono subito (PA-44). |
| In pausa si posa un arredo addosso a qualcuno | Chi viene spostato (CO-124) si disegna già nella casella nuova, in piedi. *Perché:* il suo passo dura un terzo di secondo, che in pausa non passa: resterebbe dentro l'arredo. Quando il gioco riparte non torna indietro. ✅ |
| Pagina nascosta | Regole e vista si fermano (PA-46). Al ritorno ripartono da lì, senza recuperare. |
| Il browser si blocca per un attimo | Fino a 1,5 secondi accelera del 25%; oltre, salta al punto giusto. |
| Il salto alla prossima apertura (PA-76) | Il mondo resta fermo sotto il tablet. Alla fine arriva lo stato completo e le persone compaiono al loro posto. |
| Un gesto viene interrotto | Il tratto nuovo porta il segno «subito»: ciò che aspettava in fila si butta. Ciò che si vede è due decimi di secondo indietro rispetto alle regole, quindi fino a quell'istante si continua ciò che si faceva, e poi si passa al nuovo. *Perché:* partendo prima, chi camminava recuperava mezzo metro di colpo, a 7 metri al secondo. ✅ L'anticipo si cancella, l'anta si chiude da sola, e ciò che ha preso è fra le sue braccia o di nuovo al suo posto. In pausa invece il tratto nuovo vale subito. |
| Un dipendente finisce il turno a metà di un lavoro | Niente di speciale: le regole gli fanno finire il lavoro in corso (SQ-52). |
| Si vende, si sposta o si chiude una strada | Le regole mandano a tutti i tratti nuovi (CO-53). La vista non controlla. |
| Qualcuno arriva o se ne va a piedi | Per le regole compare e sparisce sull'ultima riga del lotto ([regole.md](regole.md), 9). Il passo fra il marciapiede e quella casella lo aggiunge la vista. Chi arriva parte un metro prima, ancora fuori dal lotto, e quel ritardo, al massimo sei decimi di secondo, lo recupera nei primi dieci metri camminando il 10% più svelto. ✅ calcolato: in fila non aspettano mai più di tre tratti. Chi se ne va fa un passo in più, di un metro e mezzo. Tutti e due compaiono e spariscono sul marciapiede, crescendo o rimpicciolendosi in un quarto di secondo. ✅ Chi viene in auto (fase 2) compare e sparisce accanto alla sua, e lì il passo non serve. 💡 ❓ |
| Un ladro se ne va (fase 3) | Sull'ultima riga del lotto non sparisce: prosegue sul marciapiede pubblico, con dietro chi lo insegue. Finita la strada di SQ-141, si rimpicciolisce in un quarto di secondo con ciò che porta. 💡 |
| Una posa sposta qualcuno (CO-50, CO-124) | Se la casella nuova è accanto e in mezzo non c'è niente, la persona fa un passo svelto di lato. Altrimenti si rimpicciolisce e ricompare là, in un terzo di secondo: così non attraversa mai un arredo. 💡 ❓ |
| Qualcuno va in bagno (CL-158, fase 4) | Cestino e carrello restano fuori, il primo a terra accanto alla porta, il secondo dov'è. Non hanno il contorno, perché non sono abbandonati. La porta, che è un'anta come le altre (4.1), si apre; lui entra al suo passo fino a `stand_1` e la porta si chiude. Finché è dentro non si disegna, non si clicca e nessuno si scosta per lui: un clic lì sceglie il bagno. Uscendo fa il contrario, sempre dentro il tempo della regola. 💡 ❓ |
| Si carica una partita salvata a metà di un gesto | Le regole mandano il tratto in corso con i suoi tempi. Il gesto riprende dal punto giusto, ma il gioco parte in pausa (PA-48). |
| Si cambia qualità | Si rifanno etichette, ombre e materiali. La partita non se ne accorge. |
| La scheda grafica si ferma e riparte | Il mondo avvisa (`lost`, poi `back`) e la pagina mette in pausa. three.js ricarica da solo modelli e tabelle; etichette, scritte, riflessi e ombre li rifacciamo noi, altrimenti le etichette restano nere. ✅ Rifatti, l'immagine è identica, anche se il gioco è in pausa. Nel registro restano scritti il nome della scheda e quante volte è successo. ✅ |

### 7.7 Incrociarsi senza attraversarsi

Per le regole le persone si attraversano, sempre (CL-78, decisione 77). Sullo schermo, però, due corpi uno dentro l'altro sembrano un errore.

**La vista fa quello che si fa in una corsia stretta: ci si scosta, ci si mette di profilo e si passa** (AS-145). Strada, tempi e caselle restano quelli delle regole. 💡

1. **Quando.** Fra due persone a meno di 1,15 m, se una si muove rispetto all'altra. Lo spostamento comincia piano ed è pieno a 45 cm. Due che si vengono incontro cominciano 0,6 secondi prima, fino a 2,3 m, e tornano in mezzo solo quando si sono passati davvero. ✅
2. **Quanto.** Ciò che serve a lasciare 6 cm d'aria fra le teste, metà per uno: al massimo 35 cm a testa, 20 verso un arredo o un muro. ✅ Solo chi se ne trova già uno addosso, perché la strada ha girato all'improvviso, arriva a mezzo metro. **In tre uno di fianco all'altro** 35 cm non bastano: chi ha la casella accanto libera va più in là, fino a 85 cm; da chi è in fila lì accanto resta comunque a 38. ✅
3. **Da che parte.** Ognuno dalla parte in cui **già lo si vede**, che non è sempre quella della sua strada. Se vengono proprio di fronte, dove c'è più posto; se ce n'è uguale, ognuno tiene la sua destra. La parte si sceglie una volta e non cambia finché non si sono passati; chi viene incontro a due in compagnia li passa tutti e due dalla stessa parte; e chi aspetta in mezzo alla strada si aggira dal lato in cui ci si deve già scostare per un altro. ✅ *Perché:* cambiare parte all'ultimo momento voleva dire passare uno attraverso l'altro.
4. **Come.** Il petto gira fino a 40 gradi verso l'altro, così le spalle occupano meno posto. La testa accompagna appena; chi è fermo invece guarda chi passa.
5. **Chi prende, chi paga e chi è in fila non si spostano mai:** fa tutto l'altro. Chi è in fila guarda chi passa, e basta (decisione 77).
6. **Con il carrello** si è lunghi un metro e mezzo. Chi lo spinge si scosta, ma non gira il petto: le mani lascerebbero il manico. Un carrello lasciato fermo conta come uno che sta fermo: chi passa gli gira intorno. ✅
7. **Chi fa la stessa strada nello stesso momento** per le regole è nello stesso punto, e ci resta: due clienti entrati insieme, o partiti insieme da un ripiano. Qui si affiancano, metà per uno, a 56 cm. Uno sta almeno mezzo passo indietro, così non marciano in riga. Se di lato non c'è posto, perché la corsia è stretta o arriva gente, fa tutto il passo indietro: fino a mezzo metro. Chi sta a destra si decide una volta sola, e non cambia finché vanno insieme.
8. **Chi va svelto sorpassa chi va piano** sulla stessa strada (CL-05: un lavoratore al 120%, un anziano al 70%). Si affiancano come i due del punto 7, senza il passo indietro. Chi sorpassa passa dove c'è più posto, e comincia un terzo di secondo prima. In mezzo a due in compagnia ci passa: loro si aprono. ✅

**Costruiti i punti da 1 a 8**, in `passing.ts`. Conta la testa, che è larga 54 cm, più delle spalle di profilo: l'aria si misura fra le due teste, e verso un arredo o un muro ci si scosta di 20 cm, anche quando a passare sono in due. *Perché si guarda anche dove si sarà fra 0,3 secondi:* chi si scosta poco prima di uno spigolo ci finirebbe contro. *Perché la strada si legge 0,15 secondi avanti:* dietro uno spigolo può esserci uno in fila, e scostarsi dopo averlo girato è tardi. *Perché lo scarto gira in tondo:* chi è di lato e volta l'angolo resta di lato; tagliando dritto passerebbe dentro chi sta sullo spigolo. Nel negozio vero, misurato dalla testa dell'uno a quella dell'altro ✅:

- **due che camminano**, anche a passi diversi, non si avvicinano a meno di 49 cm: provato da tre momenti diversi del primo negozio. Nel negozio pieno, dove intorno a un ripiano ci sono anche sei persone, capita per pochi fotogrammi di scendere a 40;
- **chi passa attraverso la fila** arriva a 35 cm da chi aspetta: è il massimo che ci si scosta, e chi aspetta non si muove. Le teste si sfiorano per un attimo.

- **chi spinge un carrello non fa scatti**: di lato va al massimo a 2,5 metri al secondo, anche quando la punta tocca uno stipite. Prima lo stipite spingeva il carrello, il carrello la persona e lo stipite di nuovo la persona: 9 centimetri in un fotogramma;
- **nessuno finisce in un arredo, in un muro o in uno spigolo**, nemmeno chi si scosta di mezzo metro: la testa ci arriva a filo e ci scivola accanto. Fra toccare una persona e toccare un mobile, meglio la persona. Provato in quattro partite, e con un carrello davanti a uno spigolo;
- **due nella stessa direzione** non restano mai sotto i 35 cm fra i centri per più di mezzo secondo. È provato con sei coppie di clienti entrati nello stesso istante, con le regole vere, e con i 400 della scena di carico. Prima, nella scena, in un quarto di minuto c'erano 152 coppie fuse, fino a 11 secondi;
- **chi riparte da un ripiano** mentre un altro gli passa accanto può stargli a 32 cm per un terzo di secondo: era fermo, e non si sposta.

Il carrello c'è dalla fase 2 (7.5). ✅

**Il petto e la testa girano nello shader**, intorno alla verticale del corpo: sono due numeri in più a persona. Ogni vertice sa quanto segue il petto (le braccia del tutto, la vita a metà, le gambe niente) o se è della testa. *Perché:* le pose restano quelle del file, e la busta o la chiave seguono la mano da sole. ✅ La testa accompagna di 12 gradi; chi è fermo guarda fino a 60 gradi di lato, e chi gli passa dietro le spalle non lo fa voltare. Chi ha un collo in braccio tiene dritto il petto. 💡

| Aria fra i due busti, nel momento peggiore ✅ | Prima | Con questa regola |
|---|---|---|
| Due che si incrociano | −27 cm | 15 cm |
| Lo stesso, molto robusti | −29 | 20 |
| Uno passa fra due che aspettano | −30 | 15 |
| Uno passa dietro a chi sta prendendo | −9 | 20 |
| Due si scambiano di posto | −27 | 19 |
| Un carrello passa accanto a chi è fermo | −44 | 13 |

Con il meno, i due corpi sono uno dentro l'altro. Con 400 persone che non si evitano affatto, il tempo passato dentro qualcun altro scende dall'8,8% all'1,4%. ✅

È un calcolo puro: 0,05 ms a fotogramma con 60 clienti, 1 ms con i 400 della scena di carico. ✅ Ombra, macchia sotto i piedi, contorno, clic e merce in mano usano il posto spostato, altrimenti restano indietro.

**Chi è fermo dove c'è già un altro si disegna un po' sparso** (AS-145), in `passing.ts`. 💡 Per le regole sono tutti in mezzo alla stessa casella (CL-60), e dieci persone sembrerebbero una. Vale davanti a un ripiano, per chi si accorge che manca un prodotto senza ripiano, e per il proprietario che aspetta o monta. ✅

- **È solo disegno:** tempi, caselle e stato salvato non cambiano, e nel messaggio non si aggiunge niente.
- **Chi è solo sta in mezzo.** Gli altri gli stanno intorno, girati verso l'arredo e mai dentro un arredo o un muro: due di lato, uno dietro, due di lato ancora più indietro. Fra due teste ci sono almeno 50 cm; dal settimo in poi ci si tocca, ma due non stanno mai nello stesso punto. ✅
- **Ognuno va dalla parte da cui arriva,** e ci va già durante l'ultimo passo: così non attraversa chi sta prendendo.
- **Chi arriva non fa saltare chi c'è già:** ognuno tiene il suo punto finché non riparte.
- **Chi è in fila resta nella sua casella.** Si sparge solo se la fila è più lunga delle sue caselle, e in una aspettano in due o più. ✅ Prima restavano nello stesso punto fino al loro turno.

### 7.8 Che cosa si potrebbe sentire

La vista avvisa a ogni bip, colpo e scontrino (`sound`), e dice in che punto del negozio nasce. Cinque volte al secondo dice anche da dove si guarda e quanti clienti ci sono entro 10 metri da lì (`ears`), pure in pausa. Se si sente, e quanto forte, lo decide chi li riproduce ([TECNICA.md](../TECNICA.md), 6). Costruito in `noises.ts`. ✅

| Suono (AS-119) | La vista lo manda |
|---|---|
| `scanner` | A ogni tocco della mano sul lettore, ogni 1,2 secondi, quanti che siano i pezzi (CL-86) |
| `build` | A ogni gesto di chi monta: a 0,23 e 0,73 del movimento, cioè ogni 0,8 secondi |
| `sale`, `ready` | Quando compare «+13,00 €»; quando il pacco diventa un arredo |
| `entranceDoor` | Quando un cliente mette piede dentro, non più di una volta ogni venti secondi veri 💡, e mai nei tre secondi dopo l'apertura, che ha già la sua porta. Se si guarda da lontano non conta: avvicinandosi suona al primo che entra |
| `truckArrive` | Circa cinque secondi dopo che il viaggio è cominciato: così la frenata cade quando si ferma |
| `truckLeave` | Mentre si chiudono le porte, 0,8 secondi dopo che il viaggio è cominciato: così il motore si spegne (a 7,5 secondi) proprio quando ha finito la retromarcia e se ne va (a 8,3) |
| `place`, `denied` | Quando le regole accettano un arredo; con un clic su una sagoma rossa, o quando le regole rispondono di no. Un pezzo di muro messo resta muto |
| `shopOpen`, `shopClose` | Quando il negozio apre, e quando è uscito l'ultimo cliente: non nascono in nessun punto |

- **`warning`, `urgent` e `levelUp` li manda la pagina**, che è l'unica a conoscerli.
- **Ciò che non si sentirebbe non parte nemmeno:** se è su un altro piano, a più di 10 metri dal punto che si guarda, o se si guarda dalla distanza normale in su (AS-111). Partono sempre solo `place`, `denied` e il camion, che dura dieci secondi: intanto la telecamera può arrivare lì.
- **Il suono del camion segue il suo viaggio** (`journeyOf` in `driving.ts`). Dopo una pausa, o aprendo la partita a metà strada, comincia dal secondo a cui è arrivato lui: lo dice `from`.
- **In pausa nessuno fa rumore**, perché nessuno si muove. Dopo un salto del browser, o quando arriva uno stato completo, ciò che è successo intanto non si sente: vale solo ciò che ha meno di un secondo.

---

## 8. Le tre qualità

| | Alta | Media | Bassa |
|---|---|---|---|
| Punti per lato, rispetto alla finestra | fino a 2 | fino a 1,5 | 1 |
| Punti in tutto, al massimo 💡 | 8,3 milioni (4K) | 4,7 milioni | 2,1 milioni (Full HD) |
| Ombre del sole | 4096 punti, a ogni fotogramma | 2048 punti, solo quando serve | nessuna: impronta sfumata sotto gli arredi |
| Ombra delle persone | sagoma vera e macchia | macchia | macchia |
| Luce delle finestre sul pavimento | sì | sì, da misurare con 400 persone ❓ | sì |
| Materiali | con riflessi | senza riflessi | semplici (`MeshLambertMaterial`) |
| Etichette | 256 punti | 128 | 128 |
| Modelli da vicino fino a | 34 m | 24 m | 14 m |
| Fra una posa e l'altra | mescola | mescola | no: 30 pose al secondo |
| Gocce, fiocchi e foglie nell'aria 💡 | 5.000 | 2.500 | 1.000 |

- **Le informazioni sono le stesse in tutte e tre:** stesse persone, stessa merce, stesse icone, stessi cartellini. Cambiano ombre, distanza e dettagli (guida 97).
- «Solo quando serve»: è cambiato qualcosa, oppure il sole è girato di 0,0028 radianti, come in AI Giants.
- Da vicino a lontano cambiano tutti i modelli insieme, secondo la distanza della telecamera. Si torna indietro solo dopo il 10% in meno, così non oscillano. 💡
- **Al primo avvio** si parte da Media. Il gioco non cambia mai qualità da solo: se per 30 secondi tre misure su quattro stanno sotto i 25 fotogrammi al secondo, il mondo avvisa (`slow`) e la pagina propone di scendere (SC-154). 💡 È la regola di AI Giants (`fps.ts`). Le misure sono una al secondo, sui fotogrammi veri (`frame-rate.ts`). ✅
  - **Una volta sola per partita aperta,** e mai in Bassa: più in giù non si va.
  - **Si ricomincia a contare** quando la pagina sparisce o torna davanti, quando il computer si risveglia e quando si cambia qualità. *Perché:* a pagina nascosta il browser non disegna, e il computer non c'entra.
  - **L'avviso se ne va appena chi gioca sceglie un'altra qualità,** e non torna: ha già deciso.

---

## 9. I limiti

Cinque scene, sempre uguali, con numeri che crescono come nella partita:

| Scena | Clienti | Arredi | di tipi diversi | Confezioni | Forme | Pezzi di vestiario |
|---|---|---|---|---|---|---|
| 50 | 50 | 40 | 12 | 2.000 | 8 | 21 |
| 100 | 100 | 100 | 40 | 6.000 | 16 | 21 |
| 200 | 200 | 200 | 100 | 13.000 | 24 | 41 |
| 400 | 400 | 300 | tutti | 20.000 | 40 | 61 |
| Isolato | 400 | 1.435 | tutti | 60.000 | 40 | 61 |

Limite, e fra parentesi la misura di oggi nel punto peggiore ✅:

| Scena | ms, Alta | ms, Media | ms, Bassa | Chiamate | Triangoli, Alta | Triangoli, altre |
|---|---|---|---|---|---|---|
| 50 | 6 (3,0) | 4 (1,6) | 3 (0,9) | 130 (47) | 0,8 M (0,3) | 0,5 M (0,1) |
| 100 | 7 (3,3) | 4,5 (1,9) | 3 (1,2) | 130 (57) | 1,5 M (0,7) | 0,8 M (0,3) |
| 200 | 9 (4,8) | 6 (2,6) | 4 (1,6) | 180 (92) | 3 M (1,7) | 1,6 M (0,7) |
| 400 | 12 (6,7) | 8 (3,5) | 5 (2,0) | 260 (133) | 6 M (3,0) | 3,5 M (1,6) |
| Isolato | 14 (8,1) | 9 (5,7) | 6 (3,5) | 280 (135) | 7 M (3,7) | 4 M (2,3) |

**Nel gioco vero**, il 28 dicembre 2026, con il gioco costruito e il Mac carico di altri lavori. Il punto peggiore di ogni qualità: ✅

| Scena | ms: Alta, Media, Bassa | Chiamate: Alta, Media, Bassa | Triangoli: Alta, Media, Bassa | Memoria della scheda |
|---|---|---|---|---|
| `full-plan`, 56 clienti con le regole vere | 4,9 · 3,0 · 1,0 | 124 · 93 · 64 | 0,5 · 0,4 · 0,1 M | 160 · 59 · 25 MB |
| 400, clienti finti | 6,8 · 4,1 · 3,6 | 238 · 172 · 122 | 3,7 · 2,6 · 0,7 M | 170 · 66 · 29 MB |

- **Con 400 persone** si sta a 60 fotogrammi al secondo in tutte e tre le qualità, e il più lungo dura 33 ms. Il browser delle prove non va oltre 60. La luce delle finestre era accesa anche in Media: ci resta.
- **In Helium, il 31 dicembre 2026** (gioco costruito 73988e7d, MacBook M4 Pro, finestra da 1465 × 910, schermo a 120 al secondo, Mac scarico, scheda in primo piano; clienti finti che camminano): ✅

  | Scena | Al secondo, da vicino · normale · da lontano | Il fotogramma più lungo |
  |---|---|---|
  | 400, Alta | 119 · 120 · 120 | 25 ms |
  | 400, Media | 110 · 116 · 118 | 167 ms, da vicino |
  | 400, Bassa | 120 · 105 · 120 | 159 ms, dalla distanza normale |
  | Peggiore (600), Alta | 102 · 99 · 91 | 117 ms, il più lungo delle tre qualità |
  | Peggiore (600), Media | 86 · 104 · 101 | |
  | Peggiore (600), Bassa | 91 · 79 · 71 | |

  - Con 400 persone le chiamate al massimo sono 235 · 171 · 121 (Alta, Media, Bassa), i triangoli 3,7 · 2,6 · 0,7 milioni, la scheda 170 · 66 · 29 MB, JavaScript 193 MB. Con 600: 240 · 177 · 126, 4,6 · 3,0 · 0,9 milioni, JavaScript 296 MB.
  - **Il ritmo c'è, i fotogrammi lunghi no:** si sta sempre sopra i 60, ma in Media e in Bassa qualcuno passa i 50 ms della sezione 10. Sopra i 20 ms sono 1, 6 e 5 (Alta, Media, Bassa). In Alta, guardata a parte per otto secondi senza toccare niente, il più lungo dura 18 ms. 
  - **Seconda misura,** una qualità per volta, con due agenti al lavoro sullo stesso Mac (vicino e normale). Alta 117 e 120, il più lungo 58 e 16 ms; Media 119 e 117, 33 e 191 ms (uno solo); Bassa 111 e 109, 74 e 50 ms. ✅
  - **Terza misura, Mac scarico.** Alta da vicino 117, il più lungo 67 ms, uno solo sopra i 50 in 12 secondi; Media normale 120, 17 ms; Bassa normale 119 e 118 in due riprese da 25 secondi, 34 e 209 ms, due sopra i 50. La memoria di JavaScript sale a circa 200 MB e torna a 100: il fotogramma lungo cade quando si libera. ✅
  - **Il gioco vero** (`full-plan` con le regole vere), 56 secondi a negozio chiuso e 56 aperto con nove clienti in fila: 120 al secondo, il più lungo 9,5 ms, nessuno sopra i 20, JavaScript 41-50 MB. ✅ Gli scatti sarebbero quindi dei clienti finti, calcolati nella pagina. ❓ Con 400 clienti veri si rimisura quando un negozio può averli (fase 4).
  - **JavaScript, con i clienti finti, passa i 150 MB della tabella qui sotto.** Il browser conta anche ciò che non ha ancora buttato via: con gli stessi 600 clienti il browser delle prove ne dice 131.
  - **Con 600 persone in Bassa va più piano che in Alta,** e il perché non si sa ancora. ❓ Non è il calcolo delle persone: nel browser delle prove un fotogramma intero costa 2,5 ms in Bassa e da 5,4 a 7 in Alta, anche misurando Bassa per prima e per ultima. Quindi ogni fotogramma sta largo nel suo tempo; resta da guardare come Helium e il Mac si danno il ritmo quando la scheda ha poco da fare.
  - L'isolato con 1.500 arredi (CO-109) lì non è ancora misurato: la pagina non ha quella scena.
- **Il 2 gennaio 2027,** con l'ombra unica della merce, i vestiti tirati a sorte e `people.glb` di `1cd09876` (Mac con altri lavori in corso): ✅

  | Scena | ms: Alta, Media, Bassa | Chiamate: Alta, Media, Bassa | Triangoli: Alta, Media, Bassa | Memoria della scheda |
  |---|---|---|---|---|
  | `full-plan`, 54 clienti con le regole vere | 3,5 · 1,7 · 0,6 | 110 · 75 · 70 | 0,48 · 0,30 · 0,10 M | 161 · 59 · 25 MB |
  | 50, clienti finti | 3,7 · 2,1 · 1,6 | 115 · 85 · 74 | 0,75 · 0,60 · 0,23 M | 162 · 60 · 26 MB |
  | 400, clienti finti | 6,9 · 3,5 · 2,9 | 185 · 143 · 136 | 3,3 · 2,2 · 0,7 M | 171 · 67 · 29 MB |

  - Le due scene finte in Alta hanno circa 3 chiamate in più di così: le ho misurate mentre le scarpe non facevano ombra.
  - La scena «50» in Media, da vicino, passa il limite dei triangoli: 0,60 M su 0,5. ❓ Non si sa se lo passava già prima: non la misura nessuna unione.
- **Il limite delle chiamate di `full-plan` vale per tutta la fase 2:** 180 in Alta, 130 in Media e Bassa. 💡 Si arriva lì così, se tutto si vede insieme:

  | | Alta | Media |
  |---|---|---|
  | Oggi, con 32 pezzi di persona e 19 forme di merce | 110 | 75 |
  | Gli 11 pezzi che oggi mancano: busta, cestino, carrello, spesa, gilet, chiave | +16 | +11 |
  | Le altre 29 forme di merce della fase 2 | +29 | +29 |
  | Una dozzina di arredi di tipo nuovo (stima) | +24 | +12 |
  | Totale | 179 | 127 |

  *Perché non resta 130 anche in Alta:* fermerebbe le unioni nel giro 1, quando il tempo sta ancora a metà del suo limite. Chi gioca sente i millesimi, e quelli restano 6, 4 e 3. Le scene finte tengono i limiti della tabella sopra.
- **Le chiamate erano 110,** poi 130: nella fase 1 ogni forma di merce ne costava una per sé e una per la sua ombra.
- **Di riserva,** se il tempo stringe: una sagoma sola come ombra delle persone (5.3). In `full-plan` toglierebbe circa 25 chiamate in Alta.

I ms valgono su questo Mac, con i punti della sezione 1. Il margine serve a ciò che nella prova non c'era: automobili, alberi, segnali, edificio vero, e tutte le 114 forme della merce insieme (92 del catalogo, 22 su misura).

La guida (pag. 117) mette i 200 clienti su due piani. Qui stanno tutti su un piano solo: è il caso più pesante, perché si disegna solo il piano scelto.

**I 1.500 arredi di CO-109 reggono** nel motore di Chrome: è la scena «Isolato». ✅ Prima di confermarli per sempre si rimisura in Helium.

| Altri limiti | A 400 clienti | Isolato |
|---|---|---|
| JavaScript del disegno, per fotogramma | 2 ms (0,2) | 2 ms (0,5) |
| Memoria della scheda, senza lo schermo: Alta, Media, Bassa | 250, 100, 70 MB (188, 65, 44) | 330, 190, 140 MB (271, 148, 109) |
| Memoria di JavaScript | 150 MB (54) | 250 MB (167) |
| Memoria dopo mezz'ora di gioco | non più di 10 MB sopra quella dopo un minuto | – |
| Dal download al primo fotogramma | 1 secondo (0,4) | 1,5 secondi (0,5) |

Da scaricare: tutti i modelli a fine fase 5, 6 MB (circa 4,6 stimati, con edificio, automobili e alberi); quelli per cominciare una partita, 2 MB.

### Come si controllano a ogni unione

1. **Conti che non dipendono dal computer.** `npm run world:limits` apre le cinque scene in un Chromium senza finestra e legge chiamate, triangoli e memoria. Se un numero supera il limite, l'unione si ferma. ✅ È come ho misurato io. **A ogni unione la scena è una sola:** `full-plan` con le regole vere, portato avanti finché dentro ci sono 50 clienti, con i limiti della riga «50» ([fase-1.md](../fasi/fase-1.md), 3). Le altre si chiedono per nome, per esempio `npm run world:limits -- --scene 400`: ci mettono di più, e non entrano nelle misure tenute.
2. **Tempi del disegno.** Lo stesso comando li misura, ma solo sul Mac: in Docker non c'è la scheda grafica. Ferma l'unione se superano il limite. Se peggiorano di oltre il 20% rispetto all'ultima unione, chi unisce cerca il motivo. Le misure dell'ultima unione stanno in `scripts/world/last-limits.json`: le scrive chi unisce, con `npm run world:limits -- --keep`.
3. **Tempi dei calcoli puri** (movimento, farsi spazio, posti sui ripiani, selezione, quadri): `npm run test:limits`, in Node. Come in AI Giants: il migliore di tre giri, limite a cinque volte il tempo di questo Mac, uno alla volta. Si misura con `lasts`, di `tests/rules/timing.ts`, che conta il tempo di processore e non l'orologio.
4. **Peso dei file:** `npm run models:check`.
5. **A fine fase**, la scena di carico in Helium.

---

## 10. La scena di carico

È una pagina di sviluppo, `/dev/load-test`, con lo stesso codice e gli stessi modelli del gioco. La scrive questa officina, in `src/app/dev/load-test/`. Come le altre pagine `/dev/…`, online non esiste ([TECNICA.md](../TECNICA.md), 12).

**Nel quarto giro della fase 1 viene per prima.** Finestre e tinte si fanno solo quando ha retto ([PIANO.md](../PIANO.md), decisione 47). La luce sul pavimento invece è già entrata. *Perché:* si spegne per qualità con un numero solo (`windowLight`, in `quality.ts`): se con quattrocento persone in Media pesa, lì si toglie e resta in Alta. Poi si rimisura con la facciata alta e una vetrata davanti alle corsie: nella prova il costo è quello della sezione 5.1.

**Che cosa contiene.** Le cinque scene della sezione 9, più «Peggiore»: 600 persone e tutti i ripiani pieni. Finché mancano le regole per 400 clienti, nella fase 1 le persone seguono percorsi finti, preparati in un Worker e mandati nello stesso formato della sezione 7. Se mancano modelli, gli stessi si ripetono con altri nomi: per il disegno contano come tipi diversi. ✅ È il trucco della prova. Dalla fase 2 si aggiunge una partita salvata all'ora di punta, con le regole vere.

**Com'è oggi.** Le scene si scelgono con `?scene=`: `50`, `100`, `200`, `400` e `worst`; senza, `full-plan` con le regole vere. Le persone finte le fa `Crowd`, in `src/stand-in/world/crowd.ts`: camminano, prendono, fanno la fila, pagano, e i ripiani si riforniscono. Costa così poco (870 tratti al secondo) che non ha un Worker suo. Gli arredi sono quelli che esistono nella fase 1; alle forme di merce che mancano ne presta una un altro prodotto, perciò molte confezioni sembrano burro. Mancano ancora «Isolato», il tablet aperto e il ritardo della vista.

**Che cosa misura**, per ogni qualità e per le telecamere vicina, normale e lontana:

1. Il ritmo dello schermo. Quello del Mac arriva a 120 immagini al secondo, il monitor esterno a 100: lì un fotogramma ha 8-10 ms, non 16,7. ✅
2. Tre blocchi da 100 fotogrammi uno dietro l'altro, aspettando ogni volta la scheda grafica. Vale il blocco di mezzo. *Perché a blocchi:* Firefox arrotonda l'orologio a 1 ms. 📖 [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API/High_precision_timing)
3. Quattro secondi al ritmo vero: quanti fotogrammi, il più lungo, quanti oltre i 20 ms, quanto ritardo ha la vista.
4. Chiamate, triangoli, memoria, nome della scheda grafica, browser, dimensione della finestra.
5. Gli stessi quattro secondi con il tablet aperto, e quanto passa fra un clic e la risposta. ❓
6. Dalla fase 2, quanto dura un passo delle regole nel Worker, percorsi compresi (guida 117).

**Come si fa in Helium.** Lo fa il direttore, con l'estensione di Claude che c'è già (decisione 60). A Manuel chiede solo di lasciare Helium in vista per due minuti, senza toccarlo:

1. Si avvia la versione costruita, non quella di sviluppo, che è più lenta: `DEV_PAGES=1 npm run build`, poi `DEV_PAGES=1 npm start` ([TECNICA.md](../TECNICA.md), 12). Senza `DEV_PAGES=1` la pagina non c'è.
2. Mac collegato alla corrente, finestra a tutto schermo, zoom al 100%, niente altro di pesante aperto, e nessun sottoagente al lavoro.
3. Si apre `/dev/load-test`, si preme «Misura tutto» e non si tocca niente finché non compare la tabella. La scheda resta davanti: se è nascosta il gioco va in pausa (PA-46) e i numeri non valgono.
4. Si legge la tabella dalla pagina e la si copia intera nel rapporto. Il pulsante «Copia» serve a chi la misura da solo.
5. Firefox, Safari e un computer Windows modesto li prova Manuel prima di andare online, con la finestra da 1280 × 720 e da 1920 × 1080 (guida 117).

**È superata** se, con 400 persone e in tutte e tre le qualità, si sta a 60 fotogrammi al secondo o più nelle tre telecamere, nessun fotogramma dura più di 50 ms dopo i primi due secondi e la vista non resta mai senza tratti. L'Isolato deve stare a 60 almeno in Media. 💡

**Se non regge**, si taglia in quest'ordine e si rimisura ogni volta:

1. Alta da 2 a 1,5 punti per lato. Passare da 4K a Full HD fa risparmiare 2,7 ms. ✅
2. Persone senza ombra vera, solo la macchia: 0,4 ms. ✅
3. Ombre del sole rifatte un fotogramma sì e uno no.
4. Modelli da vicino fino a 24 m anche in Alta: i triangoli a distanza normale scendono da 3,0 a 0,7 milioni. ✅
5. Se è lento il processore e non la scheda: meno chiamate, unendo in una serie sola le forme con pochi pezzi.

---

## 11. Errori facili

| Errore | Che cosa succede | La cosa giusta |
|---|---|---|
| Una serie per ogni tipo di arredo | 790 chiamate, tempo doppio ✅ | Quadri fusi |
| Quadri di 8 metri anche per le forme da lontano | 287 chiamate con l'isolato intero ✅ | 24 metri da lontano |
| Un oggetto three.js per persona o per prodotto | Migliaia di chiamate | Serie |
| `BatchedMesh` | In Firefox una chiamata per oggetto 📖 | Serie o quadri |
| Una luce vera per lampada | Ogni punto dello schermo le calcola tutte | La mappa delle lampade |
| Creare oggetti a ogni fotogramma (`new Vector3`, `map`, `{}`) | Il browser si ferma a fare pulizia: scatti | Spazi creati una volta e riusati |
| Stato di React a ogni fotogramma | La pagina si ricalcola di continuo | Il mondo sta fuori da React |
| Un elemento HTML per arredo o per persona | Idem | Cartoncini in serie |
| Rimandare alla scheda tutto l'elenco per un pezzo venduto | Lavoro inutile | `addUpdateRange` |
| Lasciare `frustumCulled` acceso sulle serie | La serie intera sparisce ai bordi dello schermo | Spento, con il nostro elenco dei quadri |
| Mettere nella mappa delle ombre i modelli da vicino | Triangoli in più, e ombre che cambiano con lo zoom | Solo forme semplificate |
| Cambiare uno shader e non il suo gemello per le ombre (`customDepthMaterial`) | Ombre ferme al centro del mondo, ante chiuse solo nell'ombra | La stessa modifica in tutti e due |
| Aspettare per sempre un modello che non si scarica | L'arredo comprato non compare più | Intanto una scatola semplice con il suo numero, e ogni 20 secondi si riprova (`fetching.ts`) ✅ |
| Primo uso di un materiale durante il gioco | Uno scatto, fino a mezzo secondo ✅ | Durante il caricamento si disegna una volta tutto: sagoma, contorno, notte, pioggia, neve |
| Rifare un quadro senza `dispose()` | La memoria cresce per ore | Liberare la forma vecchia |
| Etichette prima del carattere | Lettere sbagliate fino al riavvio | `await document.fonts.load(…)` |
| Creare la texture a strati vuota senza `source.dataReady = false` | Avviso di WebGL e strati non pronti ✅ | Scriverlo prima di `initTexture` |
| Colori scritti `hsl(20 50% 40%)` | three.js non li capisce: confezioni bianche ✅ | Con le virgole |
| Tempi della partita in numeri da 32 bit | Dopo ore, persone che tremano | Tempi relativi al messaggio |
| Fermare l'orologio della vista appena si mette in pausa | L'arredo comprato in pausa non compare ✅ | L'orologio della sezione 7.2 |
| `lookAt` di three.js per l'occhio, con le matrici scritte a mano | Guarda dal posto del fotogramma prima: l'immagine slitta mentre la vista si muove, e il clic cade su un'altra casella ✅ | La matrice si scrive da posto e punto guardato, senza ricordare niente |
| Dare subito a un altro la riga di chi è uscito | Chi se ne va sparisce prima di arrivare al marciapiede | Resta in una riga a parte finché non è sparito: il suo posto può già essere di un altro |
| Scrivere cifre e segno nello shader | In inglese il prezzo esce sbagliato | Il testo già pronto (4.3) |
| Mostrare un pezzo tolto al contatto e poi di nuovo quando arrivano le regole | Ne spariscono due per volta | Gli anticipi della sezione 7.5 |
| Cambiare movimento di colpo | 13 scatti al minuto per persona ✅ | I due posti della sezione 7.4 |
| Girare il corpo senza pensare al piede a terra | Nelle curve scivola anche di 20 cm ✅ | Il piede fermo della sezione 7.3 |
| Scritte solide con `TTFLoader` di three.js | In questa versione scarica una libreria da un sito esterno ✅ letto nel codice | Le lettere già pronte di `sign.glb` |
| Gocce o fiocchi davanti all'interno aperto | Sembra che piova in negozio ✅ | La regola della sezione 5.5 |
| Lampade al soffitto sempre visibili | Coprono persone e scaffali ✅ | Solo la loro luce |
| Luce di una finestra sommata a un pavimento chiaro | Non si vede ✅ | Tingere il pavimento (5.3) |
| Due facce di colore diverso sullo stesso piano | Righe e macchie che tremano: le ha viste Manuel ✅ | Una delle due rientra di 2 mm. Le cercano `npm run models:check` dentro ogni modello (M22) e `tests/world/flicker.test.ts` fra un pezzo e l'altro |
| Dare luce e ombra al taglio dei muri | L'ombra è quella del muro intero, e sul taglio disegna dei gradini ✅ | Un colore solo (5.1) |
| Taglio del muro scuro anche dove c'è un vetro | Sulla facciata le finestre spariscono ✅ | Bordo chiaro (5.1) |
| Disegnare le persone esattamente dove dicono le regole | Chi si incrocia si attraversa ✅ | Farsi spazio (7.7) |
| Chiedere un WebP a Safari senza guardare che cosa torna | Un PNG quattro volte più pesante ✅ | Guardare il tipo del risultato (4.6) |
| Misurare con `gl.finish()` | Non aspetta la scheda: tempi troppo belli ✅ | Leggere un punto con `readPixels` |
| Misurare con la pagina nascosta | Un fotogramma al secondo ✅ | Pagina in vista, o blocchi |

---

## 12. Che cosa chiede alle altre officine

Alle Regole, alla pagina e al Sito più niente: ciò che serviva è in [formati.md](formati.md), 4, 5 e 11, in [regole.md](regole.md), 7 e 8, in [salvataggi.md](salvataggi.md), 2, e in [TECNICA.md](../TECNICA.md), 12.

**Ai Modelli** i file e i nomi di [modelli.md](modelli.md), 2 e 3. In più, per ogni forma se si può mettere in pila (`stacks`), e in ogni pezzo di muro dove c'è un vetro (3.4).

---

## 13. Che cosa resta da provare

| | Quando |
|---|---|
| Tutte le misure in Helium, in una finestra vera | fase 1, giro 4 |
| Pavimento a caselle, alberi che si nascondono, presa di persone alte e basse | fase 1 |
| Finestre, strisce di luce e tinte su un negozio vero | fase 1, giro 4 |
| Farsi spazio con le strade vere, vicino agli arredi e ai muri; chi viene spostato da una posa; il passo sul marciapiede di chi arriva e di chi se ne va | fase 1 |
| Cifre e parole con il carattere vero, Archivo stretto, a 5 metri | fase 1, sosta sullo stile |
| Il passo di 2,5 metri al secondo: da vicino è svelto, 3,3 passi al secondo. Manuel lo guarda alla sosta sullo stile. | fase 1 |
| Prodotti con proporzioni diverse dalla loro forma: la luce sui lati deve restare giusta | fase 1 |
| Passare in mezzo a una fila, carrello davanti e dietro; passare accanto a una spesa lasciata a terra in una corsia da una casella | fase 2 |
| Automobili, sole che gira | fase 2 |
| Strisce tratteggiate e frecce del piazzale, viste da 28 e da 90 metri | fase 2 |
| Fermarsi un po' di lato davanti ai ripiani stretti, prendere da un arredo che si usa da tutti i lati, il nome sul cartellino | fase 2 |
| Dipendenti molto veloci, corsa di chi insegue un ladro, tablet aperto sopra la folla | fase 3 |
| Riconoscere un ladro che esce, a 28 metri e in movimento (AS-E15); la vista che lo segue; la strada oltre il lotto; le caselle viste da una telecamera, su pavimenti chiari e scuri | fase 3 |
| Tre piani con i buchi delle scale, montacarichi, lucernari, stagioni complete; abiti tenuti in mano; un ingombrante dal ripiano al carrello e all'auto (AS-E16); chi entra ed esce dal bagno | fase 4 |
| Firefox, Safari e un computer Windows con la scheda grafica integrata: può essere molte volte più lento di questo Mac. Li prova Manuel | prima di andare online, fase 5 |

---

## 14. Le pagine della guida

| Pagina | Dove sta qui |
|---|---|
| 4 | Insegna: 4.3 |
| 5, 7 | Anello e strada del proprietario, icone, volo verso un avviso: 4.5 e 6.1 |
| 9, 16 | Posa, griglia, tetto nascosto, muri e finestre: 5.1, 5.3 e 6.3 |
| 15 | Stagioni: 5.5. La velocità del tempo è una sola (decisione 2). |
| 17 | Piani e mappa dei percorsi: 5.2 |
| 18 | Dall'ordine al montaggio: 6.4 |
| 24, 102 | Frigo 017: 4.1, 4.2, 7.5 |
| 25-28 | Finiture, «Dipingi», divise: 4.1, 4.6 e `modelli.md`, 4 e 8.4 |
| 32, 46 | Bagno: 7.6 |
| 40 | Ingombranti: 4.2 |
| 41 | Spesa lasciata a terra: 4.5 |
| 42 | Incrociarsi in corsia: 7.7 |
| 44 | Sopra le teste non compare niente: 4.5 |
| 45 | Pioggia: 5.5 |
| 54 | Camion e scarico: 4.5 e 4.2 |
| 60 | Piazzale: 4.7 e 6.3 |
| 79 | Ladro e inseguimento: 5.1, 6.1, 7.3, 7.5 e 7.6. Varchi, telecamere e specchi: 4.5 |
| 101 | Sezioni nascoste quando si guarda dentro: 5.1 |
| 103 | Etichette e miniature: 4.3 e 4.6 |
| 104, 105 | Persone e gesti: 4.4 e 7 |
| 117 | Prove di carico: 9 e 10 |
