# I modelli: da Blender al gioco

Per l'officina **Modelli**. Dice come nasce un modello, quali regole rispetta, come si aggiunge un arredo, una confezione, un capo o un movimento, e come si capisce se è venuto bene. Come il gioco li disegna è in [negozio-3d.md](negozio-3d.md); lì c'è anche un piccolo dizionario delle parole tecniche.

Ogni affermazione importante porta un segno:

- ✅ provata su questo Mac (Apple M4 Pro, 24 GB) fra il 23 e il 25 dicembre 2026;
- 📖 letta in una fonte, scritta accanto;
- ❓ da provare nella fase 1;
- 💡 scelta nostra, dove la guida tace.

Misure degli arredi, forme delle confezioni e colori dei prodotti stanno in `docs/catalogo/` e si leggono da lì. Qui non si ripetono.

---

## 1. La strada

1. Un **programma Python** descrive il modello: forme semplici, colori, parti che si muovono, posti della merce e delle persone.
2. **Blender**, senza aprire finestre, esegue il programma e scrive un file `.glb`.
3. Un **controllo automatico** legge il file e ferma chi non rispetta le regole della sezione 3.
4. Il `.glb` entra in git. Il gioco lo carica così com'è.

*Perché programmi e non disegni a mano:* lo stesso programma dà sempre lo stesso file, un altro sottoagente può riprenderlo, e una correzione passa a tutta la famiglia in pochi secondi. La guida (pag. 102) chiede di conservare il file `.blend`: da noi l'originale modificabile è il programma.

| Prova ✅ | Risultato |
|---|---|
| Frigo 017 con ante, dieci ripiani, vetro e nove zone di colore | 2.826 triangoli da vicino, 360 da lontano; 18,6 kB da scaricare |
| Rifare tutto | 13 arredi e 8 confezioni in 4,5 secondi; 21 pezzi di persona e 23 movimenti in 1,9 |
| Rifare due volte | 42 file su 42 identici, byte per byte |
| Persona composta a pezzi | 17 ossa, 21 pezzi scambiabili, 23 movimenti; 261 kB da scaricare in tutto. Con i campioni della fase 2 i pezzi sono 43 e fanno 458 kB |
| Prendere una bottiglia da ognuno dei dieci ripiani del frigo | La mano arriva sul pezzo; l'anta non attraversa mai la persona |
| Far stare ogni gesto nella durata che gli danno le regole | Ci stanno tutti (sezione 8.6) |
| L'insegna solida | 124 caratteri, dodici simboli, pannello, tondo e targhetta in un file: 80 kB da scaricare |

---

## 2. File e comandi

```
art/                      ci scrive solo l'officina Modelli
  kit.py                  i mattoni comuni: scatola smussata (sotto no), solido tornito, vetro, etichetta, perni, punti, ombre
  style.py                lo stile scelto da Manuel: smussi, spessori, proporzioni
  furniture/              un file per ogni kit del catalogo: door_cooler.py, shelf.py, checkout.py…
  shapes/                 packages.py, produce.py, objects.py e crate.py (i colli, la scatola degli ingombranti, il pacco)
  prints/                 che cosa è stampato sulle confezioni: packs.py i fogli della fase 1, poi un file per reparto (meals.py,
                          canned.py, breakfast.py, snacks.py, drinks.py, frozen.py); marks.py le marche, pictures.py, foods.py, treats.py
                          e cold.py i disegni, page.py e pen.py gli attrezzi, letters.py le scritte dei marchi
  people/                 skeleton.py, body.py, clips.py, wardrobe.py (l'elenco dei capi), uniforms.py, props.py. I capi stanno in tops.py,
                          bottoms.py, shoes.py, hair.py ed extras.py (cappelli e occhiali), i visi in faces.py. Sotto ci sono soft.py,
                          le forme morbide, piece.py, un pezzo con le sue ossa, girth.py, la corporatura, e assemble.py, che mette
                          insieme people.glb
  building.py             i pezzi dell'edificio, da `struttura.csv`: muri, finestre, vetrate, porte, colonne, scale, tetti
  store_sign.py           l'insegna: tre pannelli, targhetta, lettere e dodici simboli, tutti solidi
  outdoor.py              alberi, siepi, fiori, qualche casa semplice, segni delle feste; terreno e strada li disegna il gioco
  vehicles.py             il camion (fase 1) e la prima automobile; altre tre, moto e biciclette (fase 2)
  logo.py                 il logo del gioco (da AS-130 a AS-134): l'insegna, la busta-corona e la coroncina da 16 punti
  logo_files.py           dalle fotografie di logo.py ai file del gioco e alle icone
  logo/                   letters.json, i contorni delle lettere; sign.png e bag.png, grandi: il gioco non li usa, servono fuori
  build.py                legge il catalogo, chiama la famiglia giusta, esporta
  preview.py  drawing.py  stock.py    le immagini di prova: mettono in scena i .glb, con merce, visi ed etichette, come fa il gioco
src/shared/               di questi elenchi scriviamo le voci; i campi si cambiano solo con il direttore
  symbols/                tracciati SVG di simboli, pittogrammi, visi e macchie; pack-sheets.ts, com'è fatto il foglio di una confezione
  motions.json            i movimenti (8.6)
  wardrobe.json           i vestiti e le coppie vietate (8.3)
  paint-names.json        le parti che si dipingono: nome nel codice e colore di partenza (sezione 4); lo scrivono le basi
  finishes.json           le tre finiture di scaffali e gondole (fase 4): un colore per ogni nome di zona
public/models/            i file pronti
  furniture/017.glb   shapes/shape-bottle.glb
  people.glb   building.glb   sign.glb   outdoor.glb   vehicles.glb
  packs.json              i fogli stampati sulle confezioni (sezione 7)
  index.json              versione di Blender e, per ogni file, impronta, peso, triangoli, zone, punti
public/logo/              sign.webp, l'insegna delle pagine d'ingresso; bag.webp, la busta nell'angolo del tablet
src/app/                  favicon.ico, con dentro 16, 32 e 48 punti, e apple-icon.png, per il telefono
tests/models/             il controllo, in Node: non gli serve Blender
```

**Il logo** non si rifà con `npm run models`: cambia quasi mai, e ci mette mezzo minuto. Il comando è in testa a `art/logo.py`: Blender fotografa i modelli, poi `logo_files.py` scrive i file. L'icona da 16 punti è un modello suo, la coroncina: la busta, così piccola, non si leggerebbe.

**Lo sfondo delle pagine d'ingresso** è una fotografia del gioco, non un modello: la rifà `npm run entry:photo` (`scripts/app/entry-photo.ts`; il negozio lo prepara `scripts/rules/entry-shop.ts`), nelle due versioni di `public/entry/`, nitida e sfocata. Si rilancia quando cambia molto l'aspetto del negozio.

**Quanto lavoro c'è.** 170 modelli da disegnare: 78 kit, da cui escono 266 arredi, e 92 forme, da cui escono 289 prodotti e le buste di carta. In più i pezzi dell'edificio e 178 fogli, uno per ogni confezione (sezione 7). Nella fase 1 bastano dieci arredi, che escono da cinque kit, diciannove forme con venti fogli, e la prima riga della tabella qui sotto. Quanti ne servono dopo, e che cosa si modella oltre agli arredi, è in [CATALOGO.md](../CATALOGO.md), da «Quanto c'è da costruire» in poi.

**I pezzi dell'edificio** (`struttura.csv`):

| Fase | Da modellare | Senza modello |
|---|---|---|
| 1 | Muro, muro con finestra, muro con finestra grande, vetrata, ingresso (che su un retro è il portone), divisorio, porta interna; l'insegna | Pavimento e tetto piano: due lastre che disegna il gioco |
| 2 | Porta automatica, muretto, parete di vetro interna, divisorio con finestra, ingresso interno a due ante; insegna media e insegna grande | I quattro terreni |
| 4 | Colonna, scala fissa, scala mobile semplice e doppia, ascensore, ringhiera dell'atrio, tetto a falde, con lucernari e di vetro, pannelli di facciata | I piani, che sono altre lastre; i rivestimenti, che sono disegni ripetuti sulla superficie |

**Com'è fatto un pezzo di muro.** 💡 Verso fuori è spesso 16 cm, fra due stanze 8. Arriva fino al soffitto (3.1) ed è largo quanto dice `largo`. Le altezze del vetro sono in CO-127. Il davanti è la faccia che dà fuori. I pezzi si giudicano in fila, uno accanto all'altro, mai da soli.

- **Una linea sola.** Ingresso e finestre finiscono in alto a 2,40 m, e lì le vetrate hanno una traversa. Dentro tutto finisce a 2,10: la porta interna, l'ingresso a due ante, il divisorio con finestra e la traversa della parete di vetro. 💡 Il muretto è alto 86 cm: sta sotto il taglio dei muri (0,9 m), così si vede sempre intero. Fra le aperture e il soffitto c'è il posto dell'insegna.
- **I telai** sono bianchi, larghi 6 cm, e sporgono dal muro di 2 cm da tutte e due le parti.
- **Due vetrate vicine devono sembrarne una lunga:** ognuna ha mezzo montante per lato, 4 cm, e l'altra metà sta in quella accanto.
- **Sul vetro che scende sotto i 60 cm** passa un filo del colore della fascia, alla quota del suo bordo. *Perché:* la fascia non si interrompe, e da lontano si capisce che lì c'è un vetro.
- **L'ombra cotta delle pareti è uguale in tutti i pezzi**, alla stessa quota: altrimenti fra uno e l'altro si vede la giuntura. ✅

**Le ante sono pezzi a parte.** 💡 `door` e `interior-door` sono solo il telaio, con il muro sopra: l'apertura è libera, e da lì si passa sempre. Le ante sono `door-leaf`, di vetro con il maniglione nel secondo colore, e `interior-door-leaf`, bianca con l'oblò e la lamiera in basso. Per l'ingresso interno c'è `interior-double-door-leaf`, la stessa larga come quella dell'ingresso. Sono uguali davanti e dietro, quindi la stessa fa da sinistra e da destra. Il gioco le mette sui cardini scritti nella porta (3.2) e le gira.

**Il muro abbassato si disegna apposta**, perché è così che si guarda quasi sempre (AS-54). Il gioco taglia a 0,9 m, e il quarto numero di ogni vertice (3.4) dice che cosa farne. Dentro i pezzi pieni ci sono facce nascoste, che si vedono solo al taglio: scure sul muro e sui montanti, azzurre dove c'è un vetro. ✅ Sopra 0,9 m niente spigoli tondi: solo facce verticali, o smussi piani a 45 gradi. ✅

**Un arredo contro un muro lo tocca, e non ci entra mai** (decisione 65). 💡 Tre cose insieme:

- **I muri esterni crescono verso fuori.** Il gioco li mette 8 cm più in là: la faccia interna sta sulla linea fra le caselle, e dentro il negozio non tolgono niente.
- **Ogni arredo che si mette in fila riempie la larghezza delle sue caselle, anche a terra**, e se si usa solo da davanti ha il dietro sulla linea (M23). Contro un muro esterno lo tocca da solo, di schiena e di fianco. Due arredi schiena contro schiena si toccano allo stesso modo. Uno zoccolo rientra solo davanti.
- **Un muro di dentro entra di 4 cm** nelle caselle ai suoi due lati. Lì il gioco stringe l'arredo di 4 cm dalla parte del muro, ripiani e merce compresi. Il davanti non si muove, quindi la mano arriva dove arrivava.

*Perché:* prima un muro esterno prendeva 8 cm alla casella accanto. In un angolo tagliava lo scaffale e i prodotti, e dietro si vedeva il pavimento. ✅ L'ha visto Manuel.

**Gli angoli li chiude il gioco.** Un pezzo di muro finisce sulla linea fra le caselle: dove due muri si incontrano ad angolo resta una tacca. ✅ La chiude un pilastrino, che sta nello stesso file e non si compra: `wall-corner` fra due muri esterni, `partition-corner` fra due di dentro. Ogni sua faccia prende la tinta del muro che prosegue: le zone `out_…` stanno sulle due facce davanti e dietro, le `in_…` sui due fianchi. 💡 Va messo solo negli angoli. Dove un divisorio tocca a metà un altro muro non serve, e contro una vetrata si vedrebbe attraverso il vetro. ✅

**Ciò che è dipinto a terra non ha spessore.** 💡 Posti auto e corsie sono solo strisce: l'asfalto sotto è del terreno. Ogni posto auto ha la sua striscia intera, aperta davanti, da dove entra l'auto; fra due vicini ce ne sono quindi due, e chi parcheggia sta nel mezzo. Il **marciapiede** è a raso: con un gradino di 10 cm chi esce con il carrello salirebbe per uscire dal negozio. Il suo file serve quando lo si ha in mano e nell'immagine del catalogo. A terra lo disegna il gioco insieme a quello pubblico, con la stessa lastra e lo stesso cordolo. *Perché:* devono sembrare un pavimento solo, e due facce una sull'altra sfarfallano. ✅

**Un kit, un file.** Il catalogo dà a ogni arredo un `kit`. Gli arredi con lo stesso kit escono dalla stessa funzione, con misure diverse. ✅ I frigoriferi a una, due e tre porte sono usciti da una funzione sola. Il file si chiama come il kit, senza `kit-` e con il trattino basso: `kit-door-cooler` diventa `door_cooler.py`.

**Le misure si leggono dal catalogo.** Larghezza, profondità, altezza, ripiani, lati di accesso e parti colorabili non si riscrivono nel programma. Un arredo si chiama come il suo `codice` (`017`), una forma come il suo `id` (`shape-bottle`). Le strisce pedonali (271) sono un file solo, che il gioco ripete sulle corsie a doppio senso (CA-17).

**L'insegna ha tre grandezze** (CA-39): la prima è della fase 1, media e grande della 2. Cambia solo l'aspetto. Lettere e simboli sono gli stessi, ingranditi dal gioco; ogni grandezza ha il suo pannello: alto 0,80 m la prima, circa 1,15 la media, circa 1,70 la grande. Gli ultimi due salgono oltre il muro, e a muri bassi si rimpiccioliscono fino a starci (AS-141). 💡

**Simboli e pittogrammi si disegnano una volta sola**, come tracciati SVG, in `src/shared/symbols/`. *Perché lì e non in `art/`:* li leggono in tre, cioè Blender per l'insegna, il Negozio 3D per etichette e cartellini, il tablet per «Nuova partita» e per le liste. Sono file JSON, come la tabella dei movimenti: `shop.json` i dodici simboli di AS-46, `labels.json` i pittogrammi (sezione 7), `faces.json` i visi (8.2), `floor.json` le macchie sul pavimento (fase 3). Ogni voce è un tracciato in un quadrato di 24 × 24. 💡 Il browser lo disegna con `Path2D`. Per l'insegna `kit.py` lo scrive in un `.svg` di passaggio, Blender ne legge i contorni anche senza finestra, e da lì si tira fuori il solido con i bordi smussati, come per ogni altro pezzo. ✅

**I dodici simboli sono la prima consegna del giro 1** ([PIANO.md](../PIANO.md), fase 1): le basi fanno solo il cestino. *Perché:* servono a «Nuova partita», dove se ne sceglie uno (PA-20). Lì bastano i tracciati; i solidi escono dagli stessi, insieme all'insegna. 💡

**Nel resto del giro 1** vengono i pezzi dell'edificio e l'insegna, i dieci arredi della fase, la scatola del pacco (sezione 7) e ciò che sta intorno al lotto. Se è troppo, i due scaffali del retro (118 e 124) e la cassa (108) passano al giro 2: prima non li usa nessuno. Sagoma, segnali di errore, avanzamento del montaggio e cartellini li disegna il gioco, senza un modello.

**Il carattere** è Archivo (AS-39) e sta in `public/fonts/`: gli stessi file per la pagina, le etichette e l'insegna. ✅ Blender 5.3.1 legge anche i `.woff2`. Di un carattere variabile, però, prende solo il peso normale ✅: servono i file separati, uno per ogni peso e larghezza.

| Comando | Fa |
|---|---|
| `npm run models` | Rifà tutto. Per il catalogo intero serve circa un minuto e mezzo. |
| `npm run models -- door_cooler` | Rifà una famiglia. Al suo posto si può scrivere una cartella intera, come `furniture`. |
| `npm run models -- packs` | Rifà solo `packs.json`, ciò che è stampato sulle confezioni: serve a chi ritocca un disegno. Si rifà anche con le forme. |
| `npm run models -- faces` | Rifà solo `faces.json`, i visi. Si rifà anche con le persone. |
| `npm run models -- door_cooler 017` | Rifà un modello solo. Con `--blend` salva anche un `.blend` da aprire e guardare, che non va in git. |
| `npm run models:check` | Controlla i `.glb`, e che nel catalogo non ci siano codici doppi. Dei modelli che mancano stampa l'elenco e basta. Non usa Blender, quindi gira ovunque, anche in Docker. ✅ 21 modelli in meno di un secondo. |
| `npm run models:check -- --phase 1` | Dice quali modelli mancano ancora in quella fase, senza fermarsi. Con `--all` in fondo si ferma se ne manca uno: è il controllo di fine fase, dentro `verify:image`. Una fase scritta male, o una parola che non conosce, lo ferma: «a posto» lo dice solo se ha capito la domanda. |
| `npm run models:show -- door_cooler 017` | Fa tre immagini di un modello, senza aprire una finestra, e dice dove sono: in una cartella nuova ogni volta, fuori dal progetto (sezione 9). Dell'edificio si chiede un pezzo, `building door`. `people` è il proprietario, `people hair_quiff` il proprietario con quel pezzo. |

*Perché due controlli:* durante la fase i modelli arrivano un po' alla volta, e intanto le altre officine devono poter consegnare.

Sotto, il comando è questo:

```
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python art/build.py -- door_cooler 017
```

**Blender 5.3.1, sempre quello.** `build.py` controlla la versione e si ferma se è diversa. *Perché:* un'altra versione può scrivere gli stessi triangoli in un ordine diverso, e git vedrebbe cambiati tutti i file. `--factory-startup` ignora le preferenze personali di chi lancia il comando.

**Che cosa tiene identico il file:** niente date, niente numeri a caso senza un seme, niente elenchi presi da un `set` di Python (il loro ordine cambia a ogni avvio), raggi delle ombre sempre nelle stesse direzioni.

### Che cosa va in git

Vanno in git i programmi, i `.glb`, `packs.json` e `index.json`. I `.glb` servono lì perché Docker costruisce il gioco senza Blender. Non ci vanno `.blend`, copie automatiche e immagini di prova.

| Peso medio di un arredo ✅ | |
|---|---|
| Sul disco | 75 kB |
| Nella storia di git, a ogni versione | 19 kB |
| Da scaricare, preparato con brotli | 12 kB |
| Da scaricare, compresso al volo con gzip | 20 kB |

Con 266 arredi vuol dire circa 20 MB sul disco e **5 MB di storia ogni volta che si rifanno tutti**. Da qui due regole:

- `kit.py` e `style.py` si congelano dopo la scelta dello stile. Poi si toccano al massimo **una volta per giro**, tramite il direttore, perché ogni modifica riscrive tutti i file. Venti rifacimenti completi fanno circa 100 MB: accettabile. 💡
- Programma, `.glb`, `packs.json` e `index.json` stanno nello stesso commit (guida 106).

### Come arriva al giocatore

- Un file per voce. Il gioco scarica solo ciò che serve alla partita aperta; il resto arriva quando si apre una categoria del tablet. ✅ Quasi trecento file piccoli si caricano in un decimo di secondo, in locale.
- L'indirizzo contiene l'impronta del file, quindi il browser lo tiene per sempre e lo riscarica solo se cambia.
- La versione brotli si prepara durante la costruzione del gioco. *Perché:* Cloudflare non comprime i `.glb` da solo, ma lascia passare quelli già compressi. 📖 [Cloudflare, Content compression](https://developers.cloudflare.com/speed/optimization/content/compression/). Next li comprime al volo, ma il 70% più pesanti. ✅
- **I numeri del file sono corti**: le posizioni al quarto di millimetro, le normali e le ombre a un duecentesimo circa. ✅ L'occhio non se ne accorge, e in tutto si scarica il 12% in meno; un arredo anche un quarto. Lo fa `build.py`, dopo Blender. Chi disegna un dettaglio più piccolo di mezzo millimetro lo perde.
- Niente altri formati di compressione dei modelli: `meshopt` toglierebbe solo un altro 22%, in cambio di un pezzo di programma in più. ✅

### L'elenco dei modelli

`index.json` lo scrive `build.py`. Lo leggono il gioco, per sapere a che indirizzo chiedere un modello, o i fogli delle confezioni (`packs`); il sito, che manda solo i nomi scritti lì; i controlli. Il suo tipo è `src/shared/models.ts` ([formati.md](formati.md), 10). Ecco il frigo di prova, con i suoi numeri veri: 💡

```json
{ "blender": "5.3.1",
  "files": {
    "furniture/017": {
      "hash": "6c1fca3b", "bytes": 117028, "triangles": [2826, 360],
      "zones": ["panels", "frame", "handles", "bands", "inner", "boards", "rubber", "light", "glass"],
      "points": ["board_1_1", "price_1", "take_1", "staff_1", "pivot_1"] } },
  "products": { "nightstands": "shapes/shape-cabinet--nightstands" } }
```

- `hash` è l'impronta, `bytes` il peso sul disco, `triangles` sono da vicino e da lontano. In `points` vanno tutti i nomi di 3.2: qui c'è solo il primo di ogni tipo.
- `products` elenca soltanto i ventidue prodotti con un file su misura (sezione 7). Gli altri usano quello della loro forma.
- Le forme che si possono mettere una sopra l'altra hanno in più `stacks`: una scatola o un barattolo sì, una bottiglia o una busta no. Lo dichiara la funzione che le costruisce. 💡
- I freschi e la vaschetta della carne hanno invece `lay`, che dice come stanno sul ripiano: `heap` a mucchio, `tiles` a tegole, `layers` a strati ([negozio-3d.md](negozio-3d.md), 4.2). Una forma non ha mai sia `stacks` sia `lay`. 💡

---

## 3. Le regole che ogni modello rispetta

Il controllo stampa il codice della regola quando ferma un file.

| | Regola | Che cosa guarda il controllo |
|---|---|---|
| M1 | Un'unità è un metro. Dal punto più basso al più alto il modello misura quanto dice il catalogo, con 5 cm di tolleranza. Vale anche per ciò che è appeso: `alto` è l'altezza dell'oggetto, non la quota a cui sta (CA-07). | Altezza del modello contro `alto` |
| M2 | L'origine sta nel punto della tabella 3.1. Il modello tocca il suo piano, con 3 mm di tolleranza. Ciò che è dipinto sull'asfalto, alto zero nel catalogo, sta fra 2 e 8 mm sopra: più in basso sfarfalla con il terreno, più in alto copre i segni del gioco, che stanno a 12. 💡 | Quota più bassa; la più alta per il soffitto, il dietro per la parete |
| M3 | Il fronte guarda verso −Y in Blender. Nel gioco diventa +Z. | I posti dei clienti stanno da quella parte |
| M4 | Ad ante chiuse tutto sta dentro le sue caselle, con 1 mm di tolleranza. Ciò che è appeso al muro sporge al massimo 25 cm. 💡 | Misure esterne contro `largo` × `profondo` |
| M5 | Una sola radice, con il nome del codice. Dentro solo i nomi della tabella 3.2, senza punti, due punti, barre o parentesi quadre. | Elenco dei nomi |
| M6 | Due soli materiali: `opaque` e `glass`. Niente immagini, luci o telecamere. I movimenti stanno solo in `people.glb`. | Contenuto del file |
| M7 | Al massimo 16 zone di colore, tutte usate, uguali da vicino e da lontano. Il colore di partenza è `main`, `second` o uno fisso; nei muri è un nome (sezione 4). | Zona di ogni vertice |
| M8 | Le zone verniciabili sono esattamente le `parti_colorabili` del catalogo. | Nomi, tramite `paint-names.json` |
| M9 | Il metallo di una zona non supera 0,35. | Dati della zona |
| M10 | Le ombre cotte ci sono. Una zona di colore chiaro ha un'ombra media di almeno 0,30 (1 = in piena luce). | Media dei vertici, pesata con l'area |
| M11 | Al massimo quattro parti mobili. Girano su un perno verticale oppure scorrono in orizzontale. Solo la piattaforma del montacarichi (135) sale e scende. | Parte di ogni vertice contro i perni |
| M12 | Tanti ripiani quanti ne dice il catalogo. Ogni asse sta dentro l'ingombro e sopra ha libera la `luce` del catalogo, o almeno 12 cm dove il catalogo non la dice. Quelle da cui prendono i clienti stanno fra 10 cm e 1,50 m da terra, con il bordo davanti fra 5 e 22 cm dentro il filo dell'ingombro. Alle casse ci sta la pila intera delle buste, senza cartellino (3.2). Negli scaffali del magazzino, su ogni piano sta in piedi il collo più alto, 38 cm, e per largo ne stanno due medi. Un'asse con `lean` pende da 8 a 30 gradi, la si misura di traverso alla sua faccia, e davanti ha una sponda entro 6 cm dalla merce. Una fila di ganci, con `hang`, sta fra 40 cm e 1,70 m: le aste ci sono davvero, una ogni 12 cm al massimo, e sotto è libero. Solo la più alta di un ripiano deve avere tutta la `luce`. | Punti `board_…` |
| M13 | Ogni prodotto che il catalogo ammette sta in piedi fra due assi a grandezza vera. Se i suoi pezzi non ci stanno tutti, se ne vedono meno (sezione 7). | Conto su tutte le coppie ammesse da `fits` ([formati.md](formati.md), 8) |
| M14 | I posti delle persone sono al centro delle caselle libere davanti ai lati di accesso, uno per ogni casella di larghezza. Ognuno dice quali ripiani si usano da lì; alle casse, da quelli dei clienti, nessuno. | Punti `take_…` e `staff_…` contro `accesso_clienti` e `accesso_addetti`; i loro `boards` contro PA-124 |
| M15 | Triangoli e peso stanno sotto i limiti della tabella 3.3. Una persona vestita a sorte sta nel suo limite in media; una sola può superarlo del 6%. *Perché:* conta quanto pesa la folla, non il singolo, e vietare delle coppie toglierebbe varietà. | Conto |
| M16 | Da vicino e da lontano la sagoma è la stessa, con 5 cm di tolleranza. | Misure esterne |
| M17 | Numeri validi, normali lunghe 1, nessun triangolo piatto, al massimo 65.535 vertici per parte. Ogni punto di una persona sa di quanto si sposta in una molto robusta: al massimo 10 cm. | Lettura dei dati |
| M18 | L'etichetta è dritta e mai a specchio, nemmeno dietro. | Coordinate dell'etichetta, per chi guarda ogni faccia da davanti a lei. Su una faccia che guarda in alto, chi guarda sta dalla parte del fronte. Una scheggia più piccola dell'1% dell'etichetta non conta |
| M19 | La presa funziona da ogni ripiano: la mano arriva a meno di 1 cm dal pezzo davanti, e il corpo non entra mai per più di 1 cm nell'anta o nelle assi. Due persone alle due ante dello stesso frigo non si toccano mai. Alla cassa arriva a meno di 5 cm dal lettore delle carte. | Il gesto intero, con una persona media e una molto robusta; per le due ante, ogni coppia di istanti |
| M20 | Rifatto, il file è identico. | Chi unisce rifà tutto a fine giro: git non deve vedere differenze |
| M21 | Il modello è chiuso da ogni parte, dietro compreso. Sotto può restare aperto solo dove poggia a terra (M32). Il bagno (192) ha anche il soffitto. | Raggi da otto direzioni della telecamera, sulla forma da lontano: meno di uno su dieci arriva sul rovescio di una faccia. Nel bagno, a porta chiusa, nessuno arriva su chi è dentro. Una persona si guarda vestita; una lettera o un simbolo dell'insegna solo da davanti, perché dietro ha il pannello |
| M22 | Due facce che guardano dalla stessa parte non stanno mai una sull'altra sullo stesso piano, nemmeno in parte. Un pezzo più interno di un altro lo è di almeno 1,5 mm. | Ogni coppia di facce, da vicino e da lontano: entro 1 mm nel punto in cui si coprono, per più di 0,2 cm² e più di mezzo millimetro di larghezza |
| M23 | Un arredo da pavimento che si usa solo da davanti ha il dietro sul filo delle sue caselle. Lui e le gondole, che si usano da due lati, ci hanno anche i fianchi, tutti interi e a terra. Tolleranza: 3 mm. | Misure esterne; per ciò che tocca terra, il taglio a 1 cm dal pavimento, a fette di 1 cm dal davanti al dietro |
| M24 | La testa sta sotto i capelli che ha addosso, per ogni taglio, da vicino e da lontano. Fin sotto il mento i capelli seguono solo l'osso della testa; quelli lunghi, più in basso, anche il petto. | Dal centro della testa, raggi verso ogni vertice, metà lato e centro di faccia: la pelle resta almeno 2 mm più in dentro. Si salta solo il bordo, dove i capelli finiscono sulla pelle |
| M25 | Alla sua durata naturale nessun gesto muove la mano a più di 2,5 metri al secondo, e un'anta impiega almeno 0,65 secondi ad aprirsi e altrettanti a chiudersi. Al contatto il palmo è all'altezza scritta in `motions.json`, con 2 cm di tolleranza. Per un collo lo sono tutti e due, il collo è fra loro, e il gesto comincia e finisce come `carry_idle`. Fanno eccezione `walk` e `run`: lì le braccia vanno con il passo. | Trenta pose al secondo, come nel gioco. Anche: la parte che si ripete comincia e finisce uguale, entro 1 cm; un piede a terra non scivola per più di 2 cm; nessuna scarpa scende sotto il pavimento per più di 1 cm |
| M26 | Una tinta forte che si vede da vicino resta anche da lontano: `main`, `second`, i colori dei muri e ogni colore vivo. | Ciò che la telecamera vede da otto direzioni: una zona che da vicino copre almeno l'1% da lontano ne tiene almeno tre decimi |
| M27 | Il foglio stampato su una confezione (sezione 7) è di un prodotto del catalogo, si può disegnare, ha il colore e il nome del prodotto, e nessuna scritta ne esce. Sulla sua forma non si stira più di una volta e mezza da un lato solo. | `packs.json`: colori, tracciati, disegni richiamati e riquadri delle scritte. Per lo stiramento, le coordinate dell'etichetta, da vicino e da lontano |
| M28 | Con `sign.glb` si può scrivere ogni nome che il gioco accetta (PA-19) e mostrare ognuno dei dodici simboli. Ogni pezzo è dove il gioco lo cerca (3.2). | I caratteri ammessi da `shop-name.ts` e i simboli di `shop.json`, uno per uno; misure e note dei pezzi |
| M29 | Una cassa dice dove compare la spesa, dove si paga e dove va il suo numero, che si legge da davanti e da dietro. Ogni scritta è appoggiata a una faccia che la contiene tutta. | `goods_…` è posato su un piano, è almeno 30 × 25 cm e ha 30 cm liberi sopra; `pay_…` è a meno di 5 cm da dove arriva la mano di chi paga; davanti a ogni `text_…` non c'è niente, e dietro, entro 5 mm, c'è la sua faccia |
| M30 | Fra due pezzi di un arredo, o fra due arredi uguali vicini, non resta mai una fessura più stretta di un centimetro con in fondo un altro colore. O i pezzi si sovrappongono, o la fuga è larga almeno un centimetro. Meno di 4 mm in profondità è un gradino, e va bene: un'anta sporge dalla scocca di 3 mm. | Due copie vicine, sul pavimento e contro il muro, disegnate da sei parti a 2 mm per punto: `tests/models/slits.limits.ts` |
| M31 | Un veicolo poggia sulle sue ruote, e ognuna gira intorno al suo asse. Il camion con le porte aperte sta in 2,6 × 7 m. Aprendosi, le porte non entrano mai nel cassone. Da dietro si vede ciò che ha a bordo. | Il raggio di ogni ruota intorno al suo perno; le porte a un decimo, a un quarto, a metà, a tre quarti e in fondo; ciò che passa nel volume di `truck_load_1`, o fra lui e chi guarda da dietro |
| M32 | Il sole non passa attraverso niente: persone, arredi, confezioni, colli, edificio, insegna e camion sono chiusi anche dove guardano in basso. Può essere aperto solo ciò che poggia: il fondo a terra, il dietro di una lettera sul suo pannello. | Si gira la forma sotto il sole del gioco e si guarda la sua ombra a un centimetro per punto. Per le persone i punti chiari in mezzo sono meno di 2 su mille da vicino, di 10 da lontano; nelle prove, anche ogni vestito del guardaroba mentre cammina e si china. Per il resto si conta la luce che si vede da una delle otto viste: meno di 4 cm². Il vetro lascia passare il sole negli arredi, non nell'edificio. Alberi e case no: la loro ombra è un disegno |
| M33 | A chi si accuccia, cammina o porta qualcosa la gamba esce dall'orlo di una gonna o di un cappotto, mai dalla stoffa. | Ogni capo che pende, da vicino e da lontano, con tutte le gambe che può avere sotto, su tre corporature e in 24 istanti di ogni movimento che piega una coscia di oltre 40 gradi. Si va dall'osso alla pelle: se l'ultima stoffa che si incontra è già passata e oltre non ce n'è altra, lì la gamba è fuori. Al massimo 3,5 cm, 4,5 da lontano, 5 per i pantaloncini: il ginocchio che preme sull'orlo. |

✅ Il controllo applica già quasi tutte le regole. M13 si appoggia al catalogo del gioco, quindi è una prova: `tests/models/room.test.ts`. Resta da scrivere la parte di M21 sul bagno. M19 è provata sul frigo 017 e alla cassa 108. M30 sta fra i conti lunghi (`npm run test:limits`), perché ci mette un secondo per arredo: dopo aver toccato un arredo si lancia da sola. Nei primi 21 modelli ha trovato 36 difetti veri; corretti quelli, ne trova zero.

**Un file rovinato non ferma gli altri.** Se un `.glb` è vuoto, tagliato o di un altro tipo, il controllo dice quale e perché, guarda tutti gli altri e alla fine esce con un errore. ✅

*Perché M11:* i coperchi che si alzano sono difficili da vedere dall'alto e coprono la merce. I freezer hanno quindi coperchi scorrevoli. 💡 Ante che girano e ante che scorrono sono provate tutte e due. ✅

*Perché M12:* è lo spazio che la mano raggiunge. Il palmo arriva da 0,36 a 1,45 m di altezza e a circa 70 cm davanti alla persona; più su, il pezzo fa da solo gli ultimi centimetri (8.5). Se un arredo è più alto, sopra 1,50 m ci sono insegna o struttura, non merce. Fanno eccezione gli scaffali del magazzino: sopra 1,11 m il collo fa da solo l'ultimo tratto. 💡

*Perché M13:* la `luce` del catalogo decide quali prodotti entrano in un arredo, e il modello deve mantenerla. Il primo conto di prova partiva sempre da «almeno un pezzo» e nascondeva 22 prodotti più alti dello spazio fra due assi. Ora il catalogo li tiene fuori. ✅

*Perché M14:* sono gli stessi posti che usano le regole per mandare i clienti davanti a un arredo. Se il modello ne avesse altri, la mano finirebbe nel vuoto.

*Perché M21:* contro una vetrata, o contro la facciata abbassata, di un arredo si vede il dietro (CO-127). Ai frigoriferi di prova mancava la schiena, e da fuori si guardava dentro. ✅ Il controllo li trova da solo, e due triangoli bastano a chiuderli. ✅

*Perché M22:* a una certa distanza la scheda grafica non sa quale delle due facce mettere davanti, e si vedono righe sottili che tremano. ✅ Le ha viste Manuel sul fianco dello scaffale, dove i montanti toccavano la fascia. Il controllo ne ha trovate anche nel frigo, nei muri e in una confezione.

*Perché M24:* una faccia è piatta e la testa è tonda. Con le facce grandi della forma da lontano la pelle usciva di 8 mm, e si vedeva una macchia dietro la testa. ✅ Il programma alza da solo i capelli finché ogni faccia sta sopra la pelle: vale anche per i tagli che verranno. ✅

*Perché M25:* Manuel ha trovato troppo svelti i primi gesti. Davanti al frigo la mano andava a 7 metri al secondo; quella di una persona vera va a 2 o 3. ✅ misurato Il limite vale per una mano che va a prendere qualcosa, non per le braccia che oscillano. In `walk` la mano arriva a 3,06 metri al secondo e resta così: quel passo Manuel l'ha guardato e approvato (sezione 11).

*Perché M26:* il gioco cambia forma fra 14 e 34 metri, secondo la qualità, e di solito si guarda da 28. L'anta dell'ingresso da lontano perdeva la maniglia arancione e la riga verde, e il cambio si notava. ✅ Il controllo l'ha confermato da solo, e non ha trovato altri pezzi con lo stesso difetto.

*Perché M27:* nel gioco un foglio sbagliato non dà un errore: manca una scritta, o un disegno è nero, e se ne accorge chi gioca. ✅ Il controllo ha già trovato un foglio senza il colore del suo prodotto. Il limite di una volta e mezza c'è perché un sacchetto si stringe in cima: la mozzarella arriva da sola a 1,41.

*Perché M28:* se una lettera manca, sull'insegna c'è un buco e non un errore; e un carattere può entrare fra quelli ammessi senza che nessuno lo disegni.

*Perché M29:* alla cassa si incontrano due persone, la spesa, le buste e tre scritte. Se un punto manca il gioco non dà un errore: la spesa resta in aria, o la mano paga nel vuoto.

*Perché M23:* la faccia di un muro esterno sta su quel filo (sezione 2). Così l'arredo lo tocca da solo, senza che il gioco sposti niente e senza pavimento in mezzo. Vale anche di fianco (AS-148): fra due frighi vicini restava una fessura di 2,6 cm, e si vedeva il muro. ✅ Le misure di tutto l'arredo non bastano: chiusa quella, in basso restavano 11 cm di pavimento, perché lo zoccolo era più stretto del resto. ✅ L'ha visto il direttore in una foto del gioco.

*Perché M30:* da 28 metri un centimetro è meno di un punto dello schermo. Una fessura di 4 mm fra l'anta e la scocca, con dietro la luce del frigo, diventava una riga di puntini chiari e scuri, che cambiavano posto muovendo la vista. ✅ Il controllo ne ha trovate altre 40, quasi tutte che nessuno aveva visto: sotto il bordo delle assi, fra due montanti del magazzino, sotto i fianchi dei frighi. ✅

*Perché M31:* se il perno di una ruota è fuori posto, la ruota gira storta, e da ferma non si vede. Il passaggio è largo 4 caselle e lo scarico comincia al suo bordo (CO-87): una porta spalancata di lato finirebbe sui colli. Un bordo in fondo al pianale nasconderebbe proprio ciò che è rimasto a bordo (ME-35).

*Perché M32:* nell'ombra il gioco disegna solo le facce girate dall'altra parte rispetto al sole, così una faccia non fa ombra su sé stessa. Se un orlo è aperto in basso, la luce entra da davanti, esce da lì e a terra resta un punto chiaro. ✅ Nell'ombra delle gambe del proprietario era una striscia di puntini; sotto le gonne mancavano 5 punti su 100. Il controllo ha trovato anche una visiera e il fondo della busta, che erano girati al contrario. ✅ Allargata a tutto il resto ne ha trovati altri cinque: la cassa, aperta sotto il grembiule, i fianchi e il cubo del numero, che a terra faceva una freccia vuota; i due scaffali a parete, dietro; il camion, sotto il telaio e dietro le ruote, da vicino e da lontano. ✅

*Perché M33:* la stoffa seguiva la coscia per meno di metà, e a chi si accucciava davanti a un ripiano basso la coscia usciva dal cappotto fino a 9,7 cm, con i pantaloni lunghi, e dalla gonna fino a 7,6, con un bottone rimasto per aria. ✅ La stoffa che gira con la coscia non si buca mai; quella che resta col bacino sì. Quindi davanti e di fianco la segue quasi del tutto, dietro resta appesa, e l'orlo sale in diagonale come quello di una gonna vera. In piedi non cambia niente, perché cambia solo che cosa segue ogni punto.

*Difetti noti, lasciati così:* M33 guarda la gamba, non la scarpa né la pancia. Misurati sulle scarpe basse, 60 istanti per gesto.

- **Il tallone buca l'orlo dietro**, in chi si accuccia, mentre il piede ci passa sotto: lo si vede solo da dietro. Al frigo basso esce fino a 13 cm dalla gonna e 11,5 dal cappotto, per circa 3 decimi di secondo, come prima di M33. Prendendo dal ripiano basso, 8 cm dalla gonna e 5,5 dal cappotto, per 4 decimi e per poco più di uno; sollevando un collo, 6,5 e 4, per mezzo secondo. In questi due gesti è da mezzo centimetro a 2 cm più di prima, perché la stoffa dietro segue un po' di più la coscia. Camminando, 2 cm dalla gonna. ✅
- **La coscia entra nella pancia di una persona molto robusta col cappotto**, appena sopra la cintura: fino a 4 cm al frigo basso e 2 al ripiano basso, per un quarto di secondo al massimo. Prima erano 8,4 e 4,1. In chi è di corporatura media è mezzo centimetro. ✅

*Perché una persona si guarda vestita:* da soli, i pantaloni sono aperti in vita e le scarpe alla caviglia, dove li copre un altro capo. Chiuderli vorrebbe dire disegnare facce che non si vedono mai. Ogni capo si controlla addosso a una figura intera: meno di un raggio su cento arriva sul rovescio. ✅

**Il bagno (192, fase 4) è l'unico arredo in cui si entra** (CL-158), e il negozio si guarda dall'alto. Per questo ha un soffitto suo e una porta che si chiude: chi è dentro non si vede (AS-101). 💡

- **Il soffitto** è la parte che si vede di più. È una zona fissa, chiara, con le due figure del bagno in rilievo, grandi e scure. Sulla porta ci sono le stesse, più piccole, su una targhetta chiara. Restano anche nella forma da lontano: così si capisce che cos'è senza leggere.
- **La porta** è in mezzo al fronte, perché ci si arriva da tutte e due le caselle davanti (PA-117). È un'anta sola, `pivot_1`, e gira verso l'interno: fuori restano cestino e carrello, e qualcuno può aspettare.
- **Dentro** ci sono solo pavimento, pareti, un gabinetto e un lavandino: si intravedono quando la porta è aperta. Chi entra si ferma su `stand_1`, dove l'anta non arriva.

### 3.1 Dove sta l'origine

| `posa` nel catalogo | Origine |
|---|---|
| pavimento, esterno, piazzale, passaggio, a-terra | Al centro delle caselle occupate, a terra |
| parete | Sul filo del muro, al centro della larghezza, a terra. L'altezza a cui è appeso fa parte del modello. 💡 |
| soffitto | Al centro delle caselle, all'altezza del soffitto. Il modello scende. 💡 |
| sopra | Al centro della base, sul piano su cui si appoggia. 💡 |

L'arredo ruota di 90 gradi alla volta attorno all'origine.

**Dal posto al centro.** Per le regole il posto di un arredo è la sua casella più a nord e più a ovest, anche da girato ([formati.md](formati.md), 1). Il centro lo calcola il gioco:

- larghezza e profondità si scambiano quando il fronte guarda a est o a ovest;
- x = colonna − 1 + metà della larghezza; z = riga − 1 + metà della profondità;
- l'arredo gira di (2 − fronte) × 90 gradi, con i numeri del fronte di `formati.md`.

| Frigo 017 nella casella (60, 77) | Caselle occupate | Centro |
|---|---|---|
| Fronte a sud | (60, 77) e (61, 77) | x 60, z 76,5 |
| Fronte a est | (60, 77) e (60, 78) | x 59,5, z 77 |

Ciò che è a parete nel catalogo ha profondità zero: si conta come se fosse uno, poi si va indietro di mezzo metro, sul muro alle sue spalle.

**Un piano è alto 3,2 m fino al soffitto e 3,5 m fino al pavimento di sopra.** 💡 Ci sta l'arredo più alto, che è 3 m, e sotto ciò che è appeso restano almeno 2,1 m: ci passa anche la persona più alta, con il cappello. L'albero e il lampadario da atrio (203 e 252) possono essere più grandi, perché stanno nel vuoto fra due piani (CO-108).

### 3.2 I nomi dentro il file

| Nome | Che cos'è | Dati in più |
|---|---|---|
| `near`, `far` | La forma da vicino e quella da lontano | – |
| `board_3_1` | La prima asse del ripiano 3. In un collo aperto, `board_1_1` è il suo fondo 💡 | `size` (larghezza, profondità, altezza libera), `back` se guarda il lato opposto, `lean` se pende, `hang` se è una fila di ganci 💡 |
| `price_3` | Il cartellino del ripiano 3 | – |
| `take_1` | Il posto di un cliente. Alle casse si paga sempre da questo, il primo da sinistra guardando il fronte (3.2) | `boards`: i ripiani che raggiunge |
| `staff_1` | Il posto di chi rifornisce. Quelli dietro si contano da dietro: chi serve a una cassa larga sta all'ultimo, di fronte a `take_1` | `boards` |
| `stand_1`, `seat_1` | Una postazione di lavoro, o il punto in cui si ferma chi entra in bagno; un posto a sedere | Verso in cui si guarda |
| `pay_1` | Il lettore delle carte di una cassa. Sta dove arriva la mano di `pay`: a 0,88 m da terra, 56 cm davanti al posto del cliente, 12 cm alla sua destra 💡 | – |
| `pivot_1` | Il perno della prima parte mobile | `kind` (`turn`, `slide`, `rise`; `roll` per una ruota), `amount` (gradi o metri), `boards` che chiude. Una ruota al posto di `amount` ha `radius`, in metri: gira di quanta strada fa il veicolo diviso il raggio 💡 |
| `top_1` | Un piano su cui si può appoggiare un arredo con posa «sopra» | `size` |
| `lamp_1` | Il punto da cui parte la luce | – |
| `goods_1` | Dove compare la spesa di chi paga: il tappetino di una cassa, o il suo nastro 💡 | `size` (larghezza, profondità) |
| `lend_1` | Da dove chi entra prende un cestino, o un carrello, e dove rimette il carrello: il mezzo della sua base. Ce n'è uno per pila di cestini, per quello in cima, e uno per ogni carrello di una fila. *Perché:* quello che il cliente ha in mano parte proprio da lì, e non compare dal niente ✅ | `turn`, di quanti gradi è girato rispetto al fronte |
| `text_1` | Un rettangolo su cui il gioco scrive: insegna, reparto, numero di cassa o di corsia, targa. Sta da 1 a 5 mm davanti alla sua faccia | `size`; `show`, che cosa ci va (`number` il numero, `state` aperto o chiuso); `turn`, di quanti gradi è girato rispetto al fronte: 90 guarda alla destra di chi sta davanti, 180 dietro 💡 |
| `mark_gaps`, `mark_arrow`, `mark_side` | Segni del piazzale che il gioco mette o toglie: ciò che rende intere le strisce di un posto auto; la freccia di una corsia; un metro della striscia ai suoi lati ([negozio-3d.md](negozio-3d.md), 4.7). 💡 | – |

Sulla radice ci sono il codice, le caselle occupate e, in `zones`, le zone di colore, nell'ordine dei loro numeri (3.4). Di ognuna ci sono nome, colore di partenza, se si dipinge, quanto è opaca, metallica e luminosa: il tipo è `Zone`, in [formati.md](formati.md), 10. ✅ Blender scrive l'elenco nel file così com'è. Nei file con tanti pezzi ce n'è uno solo per tutti.

`people.glb`, `building.glb`, `sign.glb` e `vehicles.glb` contengono tanti pezzi insieme, quindi hanno nomi loro: `top_tee_near` per un capo, `wall-with-window_near` per un pezzo di muro (il suo `id` senza `structure-`), `char_0041` per la lettera A (il suo numero Unicode), `symbol_apple` per un simbolo, `panel_medium` per il pannello dell'insegna media, `truck_near` per il camion. I punti e i perni di un pezzo cominciano con il suo nome: `truck_pivot_1`. 💡

**L'insegna si monta con i suoi pezzi.** 💡 Il gioco sceglie larghezza e posti ([negozio-3d.md](negozio-3d.md), 4.3); qui c'è come sono fatti:

- **`panel_small`**, il pannello con la striscia, è largo 1 m, lo dice `wide`. L'origine è in basso, a metà dello spessore. In mezzo non ha nessun vertice: per allargarlo si spostano verso destra quelli con x positiva e verso sinistra gli altri. *Perché non ingrandirlo:* gli angoli tondi e la punta della striscia si stirerebbero. ✅
- **`disc`, `symbol_…`, `char_…`** hanno il dietro aperto a z = 0, e lì toccano ciò che li tiene: il pannello, o il tondo per il simbolo. Il tondo ha già la grandezza vera. Il simbolo sta in un quadrato di lato 1, al centro. Una lettera è alta 1 come una maiuscola: x comincia dove comincia il suo spazio, y dalla riga. Così basta ingrandirli.
- **`wide`** dice quanto è larga una lettera con il suo spazio. Ce l'ha anche lo spazio vuoto, `char_0020`, che è un punto. Non conta la crenatura, cioè le coppie come «AV» che si avvicinano: il browser la sa, e il gioco può chiedergli i posti.
- **Una lettera con l'accento non ha una forma sua:** è un punto che dice `base` (la lettera), `accent` (il pezzo dell'accento) e `at`, di quanto spostarlo. ✅ In Archivo gli accenti sono sempre gli stessi, e il file pesa 88 kB invece di 101. Fanno eccezione Ç, Æ, Ø, ß e le loro minuscole.
- **`badge`** è la targhetta di AS-49, larga 1 m e alta 22 cm: una cornice scura e il fondo, `state`, che fa luce. `text_1` è il riquadro in cui il gioco mette «Aperto», «In chiusura» o «Chiuso», con le stesse lettere solide dell'insegna, e accende o spegne `state`.

**Il camion** (`truck_near`, `truck_far`) è un pezzo solo, con quattro parti mobili come un arredo. 💡 È lungo 6,3 m, largo 2,1 (2,35 con gli specchi) e alto 2,8.

- **`truck_pivot_1` e `_2`** sono i due assi, davanti e dietro, ognuno con le sue due ruote: `kind` è `roll`. In retromarcia girano al contrario. Le ruote davanti sterzano: lo fa il gioco (`driving.ts`), senza altre parti mobili.
- **`truck_pivot_3` e `_4`** sono le porte dietro, a sinistra e a destra per chi le guarda. Si aprono di 265 gradi, fino a toccare quasi i fianchi. *Perché così tanto:* aperte a 90 gradi il camion sarebbe lungo un metro di più, e spalancate di lato coprirebbero i colli.
- **`truck_load_1`** è il pianale: il punto sta in mezzo, e `size` e `back` si leggono come quelli di un'asse. Così i colli rimasti a bordo li dispone lo stesso conto dei ripiani. Il cassone è vuoto, chiaro dentro e senza bordo in fondo.
- **La sua tinta è un azzurro polvere, `#6f9cb8`.** *Perché:* non è uno dei sei colori aziendali (AS-17), quindi si capisce che è di un fornitore. Ne ho provati tre: il giallo senape e il terracotta attiravano l'occhio più della merce (AS-07). La scatola disegnata sui fianchi e sul tetto dice che cosa porta anche da 28 metri, senza una marca. 💡

**Una porta dice dove vanno le sue ante.** 💡 Sulle sue due forme, oltre al nome, ci sono `leaf`, il pezzo dell'anta, e `hinges`, un elenco: `x` è la distanza del cardine dal centro, `closed` di quanti gradi è girata l'anta da chiusa, `open` quanti ne gira per aprirsi verso l'interno. L'anta ha l'origine sul cardine e da ferma va verso +X. La porta interna si apre dalle due parti: verso l'altra basta cambiare il segno di `open`.

**Ripiano e asse non sono la stessa cosa.** Un ripiano è il posto di un prodotto, come nel catalogo. Può essere fatto di più assi: lo scaffale 001 ha un solo ripiano e, nella prova, tre assi.

**Un'asse può pendere, o essere una fila di ganci.** ✅ Sono due dati del punto `board_…`. Chi non li ha è un'asse dritta, come sempre.

- **`lean`**, in gradi: di quanto l'asse pende verso chi compra, cioè con il davanti più in basso. Il punto è in mezzo alla sua faccia di sopra. `size` si misura lungo l'asse: larghezza, profondità lungo la pendenza, spazio libero di traverso alla faccia. **Che cosa fa il gioco:** calcola i posti come su un'asse dritta, poi gira tutto insieme, posti e pezzi, di `lean` gradi attorno alla riga orizzontale che passa per il punto e corre lungo la larghezza. Negli assi del gioco è una rotazione di +`lean` attorno a X, che porta la faccia di sopra verso +Z. Per un pezzo, dal primo all'ultimo: il suo giro attorno alla verticale, `lean`, poi il mezzo giro di `back`. Un posto a `z` davanti al centro e `y` sopra l'asse finisce a `z·cos + y·sin` in avanti e `y·cos − z·sin` in alto. Così un pezzo appoggia tutto sull'asse, e la sponda davanti lo ferma. Ce l'ha lo scaffale 013: 20 gradi.
- **`hang`**, vero o assente: il punto sta sotto le aste, in mezzo alla fila, e la merce ci pende. `size` è larghezza, profondità lungo le aste, spazio libero sotto. **Che cosa fa il gioco:** mette la cima di ogni pezzo alla quota del punto, quindi la base sta a `y − altezza del pezzo ingrandito`; non ne mette mai uno sopra l'altro, nemmeno se la forma si impila; per il resto riempie come sempre, prima tutto il davanti. Anche il riquadro che si tocca con il mouse va da `y − libero` a `y`. Ce l'ha il pannello 011. Ogni suo ripiano ha due file: la più alta ha i 70 cm del catalogo, quella sotto 32, per la merce piccola; un pezzo più alto di 32 cm si appende solo a quella di sopra, e passa davanti all'altra. Le punte stanno 5 cm davanti alla merce, quindi si vedono anche quando è pieno.

È così nelle anteprime (`art/stock.py`, funzioni `on` e `shelve`) e nel gioco (`src/world/shelving.ts`, `onBoard` e `offBoard`). ✅ Nel gioco pendono anche il riquadro che si tocca, il contorno e l'ombra. Un pezzo preso da lì si raddrizza mentre va verso la mano, e uno che ci si posa si inclina arrivando.

**L'ordine dei ripiani** è quello della guida (pag. 24): dall'alto in basso, poi la colonna accanto verso destra, guardando il fronte. Nel frigo 017 i ripiani 1-5 stanno dietro l'anta sinistra, 6-10 dietro la destra. Se stanno su due lati, come in una gondola, la prima metà è sul fronte; l'altra è dietro, e si conta allo stesso modo guardando quel lato (CA-11, PA-124). Si contano da 1 dappertutto, anche nei messaggi ([formati.md](formati.md), 2).

**Come si dividono i ripiani.** 💡 Prima si conta quante assi ci stanno una sopra l'altra, con la `luce` del catalogo e nello spazio di M12. Poi, lato per lato, vale la prima di queste strade che ci sta:

1. **Una colonna per casella**, se i ripiani si dividono in parti uguali fra le caselle di larghezza. Così è il frigo 017. Il 016, a una porta, è la sua metà sinistra: stessi ripiani, stessa cerniera e stessa anta, quindi il gesto è lo stesso `door_left_…`. ✅
2. **Uno sopra l'altro**, ognuno largo quanto l'arredo. Così è lo scaffale 015.
3. **Uno accanto all'altro**, larghi uguali e su meno livelli. Così sono i pannelli a ganci e gli stender.

Se ci stanno più assi che ripiani, ogni ripiano ne ha più di una, tutte uguali. ✅ Contati i 61 arredi che hanno più ripiani e una `luce`: 33 seguono la prima strada, 7 la seconda, 13 la terza. Gli altri 8 sono le vetrine dei freschi, che hanno un piano solo (sezione 7).

Negli scaffali del magazzino la `luce` la dà il collo più alto. Negli altri arredi, dove non c'è, valgono le prime due strade. Tavoli e cassette hanno un piano solo, o a gradoni: lì «sopra» vuol dire più in fondo. Sulla pedana 104 ogni ripiano è un quarto del piano.

**Il ripiano di una cassa è delle sue buste** (ME-112). 💡 È un'asse sola, `board_1_1`, dalla parte degli addetti: larga almeno 32 cm e profonda 20, con 30 cm liberi sopra, quanto la pila intera di AS-149. L'isola (113) ne ha quattro, una per cassa. Valgono M12 e M14, con due differenze: non c'è il cartellino, e nei posti dei clienti `boards` è vuoto, perché da lì non si prende niente.

**Una cassa si riconosce da sopra.** 💡 Il cliente posa la spesa davanti a sinistra, su `goods_1`, e ha il lettore delle carte alla sua destra. Chi serve ha il lettore dei codici in mezzo, le buste da una parte e lo schermo dall'altra. Il numero va sui quattro lati di un cubo in cima a un palo, da `text_1` a `text_4`. *Perché un cubo:* la telecamera gira intorno al negozio, e un cartello con due facce di fianco non si legge. Le buste stanno in un vassoio dal fondo scuro: quando finiscono si vede che manca qualcosa.

**Alla cassa si paga sempre alla prima casella da sinistra, guardando il fronte.** ✅ Comunque sia girata e larga. È `take_1`, e lì davanti c'è `pay_1`. Chi serve sta di fronte: i suoi posti si contano da dietro, quindi il suo è l'ultimo, `staff_2` nella 109 e `staff_4` nella 110. Gli altri posti ci sono, perché M14 ne vuole uno per casella, ma a una cassa non si usano. Il nastro va verso destra, `goods_1` è lungo quanto lui, e la fila gli corre lungo: da quel lato niente esce dal filo. *Perché:* in una cassa larga, scegliendo la casella più vicina, chi compra pagherebbe a tre metri dal lettore.

**Ogni cassa ha un angolo libero, `top_1`,** di 22 cm per lato: lì si posa una pianta da banco (195, 204). 💡

**Da quale casella si usa ogni ripiano** lo dice PA-124: sempre una davanti a cui il ripiano sta davvero. ✅ calcolato: così la mano ci arriva sempre. Dove un ripiano è più stretto di una casella la persona si ferma un po' di lato, al massimo di 42 cm ([negozio-3d.md](negozio-3d.md), 7.5).

### 3.3 Triangoli e peso

| Tipo | Da vicino | Da lontano | Da scaricare |
|---|---|---|---|
| Arredo fino a 1 casella | 2.400 | 300 | 28 kB |
| Arredo da 2 caselle | 3.000 | 400 | 28 kB |
| Arredo da 3 caselle in su | 4.500 | 600 | 28 kB |
| Arredo piatto: tappeti, quadri, corsie del piazzale 💡 | 300 | 60 | 6 kB |
| Confezione | 180 | 60 | 4 kB |
| Fresco 💡 | 400 | 60 | 6 kB |
| Oggetto piccolo: tazza, palla, borsa; la scatola del pacco 💡 | 400 | 80 | 6 kB |
| Oggetto grande: lavatrice, divano, bicicletta 💡 | 1.500 | 200 | 12 kB |
| Un pezzo di persona | 650 | 220 | – |
| Il cappotto 💡 | 800 | 240 | – |
| Oggetto che si porta: carrello, cestino, scopa | 600 | 300 | – |
| La spesa nel cestino o nel carrello 💡 | 1.350 | 430 | – |
| Persona vestita, senza cappello, occhiali, oggetto del profilo e ciò che porta | 2.600 | 900 | – |
| Oggetto del profilo, in più: zaino, borsa, macchina fotografica 💡 | 500 | 180 | – |
| Cappello, o occhiali, in più 💡 | 350 | 140 | – |
| `people.glb` intero | – | – | 800 kB |
| Una lettera o un simbolo dell'insegna | 700 | – | – |
| Pannello, tondo o targhetta dell'insegna 💡 | 500 | – | – |
| `sign.glb` intero | – | – | 110 kB |
| Albero 💡 | 900 | 350 | – |
| Casa attorno al lotto 💡 | 800 | 180 | – |
| Cespuglio; due metri di siepe 💡 | 200 | 90 | – |
| `outdoor.glb` intero 💡 | – | – | 60 kB |
| Automobile 💡 | 3.000 | 400 | 16 kB |
| Camion ✅ | 3.500 | 500 | – |
| `vehicles.glb`, il file intero: camion, quattro automobili, moto, bicicletta (fase 2) 💡 | – | – | 110 kB |
| Bicicletta, moto 💡 | 800 | 150 | 8 kB |
| Un metro di muro, finestre comprese; una casella di tetto 💡 | 200 | 60 | – |
| Una porta intera: il telaio 200 e 60, ogni anta 200 e 30 💡 | 600 | 120 | – |
| Scala fissa 💡 | 1.500 | 200 | – |
| Scala mobile, ascensore 💡 | 4.500 | 600 | – |
| `building.glb` intero 💡 | – | – | 200 kB |
| `packs.json`, i fogli di tutte le confezioni ✅ | – | – | 450 kB |

I limiti senza 💡 vengono dai modelli di prova, con un po' di margine: il frigo a tre porte ha 3.896 triangoli e pesa 24,5 kB, lo scaffale da una casella 1.018 e 7 kB, la bottiglia 162 e 3,1 kB, il carrello 556, la lettera più complicata 651. Il camion ne ha 3.338 e pesa 20,9 kB: all'inizio il limite era di 20, ma ha anche l'interno, le quattro ruote e le due porte. ✅

*Perché i freschi ne hanno più di una confezione:* una scatola è a spigoli anche dal vero, una fragola no. Con 240 triangoli lattuga, banane, fragole e pesci mostravano le facce piatte. ✅ Oggi il più pesante è il cestino di fragole, con 398 triangoli; le cozze pesano 5,7 kB. Su un ripiano se ne disegnano quaranta al massimo, e da lontano restano 60.

*Perché l'automobile ne ha 3.000:* ha la carrozzeria curva da tutte le parti, le ruote tonde, i vetri con il riflesso e la targa. ✅ Oggi ne ha 2.952, e tutto `vehicles.glb` pesa 37 kB.

*Perché alberi e case hanno tanti triangoli da lontano:* dalla distanza normale, con la qualità Media, si vedono quasi solo le forme da lontano. Con 150 triangoli una chioma sembrava un sasso. Sono fusi a pezzi grandi, e quelli in vista pesano poco: 40.000 triangoli al massimo ([negozio-3d.md](negozio-3d.md), 5.1). ✅

### 3.4 Che cosa porta ogni vertice

Il `.glb` è un file normale: si apre con qualunque programma. Oltre a posto e normale, ogni vertice ha quattro numeri nell'attributo `_DATA`:

1. la **zona di colore** (0-15);
2. la **parte mobile** a cui appartiene (0 = ferma, 1-4 = il suo perno);
3. l'**ombra cotta** (0 = chiuso, 1 = aperto);
4. uno **di riserva**, che cambia significato secondo il pezzo. Dove non serve è 0. Chi lo legge guarda prima che pezzo è:
   - **nei capelli** dice quanto si schiacciano sotto un cappello: 0 niente, 1 del tutto;
   - **in ciò che segue una mano** (l'osso è `hand_l` o `hand_r`) 1 vuol dire «pende»: il gioco lo sposta con il palmo e non lo gira, così la busta resta dritta ([negozio-3d.md](negozio-3d.md), 4.4);
   - **in un pezzo di muro** dice che cosa succede quando il muro si abbassa, qui sotto;
   - **sul tetto di una casa** dice quanto si è scesi dal colmo: i metri di falda più 0,4, divisi per 8. 0 vuol dire che lì non ci sono tegole. Le file di tegole le disegna il gioco: così sono nitide a ogni distanza e non costano triangoli.

   *Perché scriverlo:* il gioco aveva preso per «pende» anche i capelli. Quando la testa si girava, la loro cima restava ferma e spuntava la pelle. ✅

In un pezzo di muro, il quarto numero ([negozio-3d.md](negozio-3d.md), 5.1):

- **0**: si schiaccia alla quota del taglio, e se guarda in su diventa scuro;
- **1**: lo stesso, ma azzurro, perché lì c'è un vetro;
- **0,4**: è ciò che sta sopra un'apertura. Compare solo quando il muro, salendo, arriva a dove comincia: a 2,4 m una porta, a 2,1 una porta interna. Schiacciato più in basso, sarebbe una sbarra a mezz'aria in mezzo alla porta. ✅ La quota la ricava il gioco dalla forma (`risingWithWall`, in `fitting.ts`): nel file basta il segno.

Le coordinate per l'etichetta ci sono solo dove c'è un'etichetta.

---

## 4. I colori

Il modello non contiene colori definitivi, ma **zone** con un nome. Ogni zona ha un colore di partenza, quanto è opaca o lucida, quanto è metallica, quanta luce fa da sola. Il colore vero lo mette il gioco: «Dipingi» cambia una riga di una tabella, non il modello.

- **Zone verniciabili:** quelle in `parti_colorabili`. Come si chiama ognuna nel codice lo dice `src/shared/paint-names.json`: struttura `structure`, ripiani `shelves`, bordi `edges`, telaio `frame`, maniglie `handles`, pannelli `panels`, frontale `front`, piano `top`, e così via. Lo scrivono le basi, con tutti i 41 nomi che ci sono nei CSV (CA-20). *Perché lì e non in `art/`:* serve a preparare il catalogo, che si fa prima che questa officina cominci e si rifà dentro Docker, dove `art/` non entra; e i colori servono mentre si gioca. Se nel catalogo compare un nome nuovo, `npm run catalog` si ferma finché non aggiungiamo la voce.
- **Zone fisse:** vetro, interno del frigo, ghiaccio, guarnizioni, luci, griglie, ruote. Il giocatore non le cambia (guida 26: i vetri restano trasparenti). La luce dei varchi (168 e 169, fase 3) parte spenta: la accende il gioco, quando suona l'allarme (AS-101).
- **I colori di partenza** li decide il cap. 9 (AS-18) e stanno nello stesso file, uno per nome. `main` e `second` sono i due colori aziendali: il gioco ci mette quelli del momento (AS-22). In una confezione e in un collo sono invece i due colori del prodotto (sezione 7). Ogni altra parte ha un colore fisso. Un modello può partire da un altro colore, scritto nel suo programma: gli arredi di magazzino e scarico sono grigi e antracite (AS-19). Nel gioco vale quello che c'è nel modello.
- **Una riga bianca** separa i due colori aziendali dove si toccano (AS-20). Nel modello è una zona fissa, larga almeno 2,5 cm. 💡
- **Pochi colori:** un arredo ne ha al massimo tre, più un neutro (AS-06).
- **Le tre finiture** (fase 4) sono solo per scaffali e gondole (CO-110): legno chiaro, acciaio e blu, verde e crema. I colori sono in AS-25 e stanno in `src/shared/finishes.json`, uno per ogni nome di zona. Gli altri arredi si colorano parte per parte.
- **Muri:** interno, esterno, fascia in basso, filo in alto, battiscopa e cornice sono zone separate, una serie per ogni faccia (guida 26): `out_…` quella davanti, `in_…` quella dietro. Il loro colore di partenza è un nome, non un valore, perché la tinta dipende dalla stanza e la sa solo il gioco: `outside` e `wall` la parete fuori e dentro, `band` la fascia, `trim` il filo, `frame` cornici e battiscopa. Nella fase 1 si dipingono pareti e pavimenti (decisione 47); fasce, cornici e arredi dalla 4.

---

## 5. Le ombre cotte

Le ombre morbide negli angoli danno profondità anche nella qualità Bassa, dove non ci sono ombre vere. Le calcola `kit.py` e le scrive nei vertici.

- Da ogni vertice partono **48 raggi** lunghi 55 cm, sempre nelle stesse direzioni. Più raggi trovano qualcosa vicino, più il vertice è scuro. Il pavimento conta, la merce no.
- **Il raggio non parte dal vertice esatto**, ma da un punto un po' dentro ogni faccia vicina: un quinto della strada verso il centro, al massimo 12 cm. ✅ Partendo dal vertice, gli schienali grigio chiaro degli scaffali venivano quasi neri, perché i loro angoli sono infilati nei montanti.
- **Le facce grandi hanno tagli in più** dove l'ombra cambia: subito sopra e sotto ogni ripiano, vicino ai montanti. L'ombra sta solo nei vertici; senza tagli si spalma su tutta la faccia.

---

## 6. Le tre qualità

Nel file non cambia niente. Ogni modello contiene già due forme, `near` e `far`, e la qualità decide a che distanza si passa dall'una all'altra (tabella in [negozio-3d.md](negozio-3d.md), sezione 8).

La forma da lontano si ottiene dallo stesso programma: spariscono i pezzi segnati `detail`, gli smussi e i tagli, e i solidi tondi hanno metà dei lati. Restano uguali zone, punti e sagoma.

**Va guardata anche lei.** In Media e Bassa è quella che si vede quasi sempre, ed è l'unica che fa ombra.

---

## 7. La merce

Il catalogo ha 92 forme: 40 confezioni, 16 freschi, 36 oggetti. Una è delle buste di carta, le altre 91 bastano a 289 prodotti. Una forma serve a più prodotti: la bottiglia del latte è la stessa per il latte senza lattosio.

**Le confezioni** (178 prodotti) sembrano quelle vere (AS-32, decisione 63). Ognuna è fatta di due cose:

- **la forma**, un `.glb` con le sue zone: il corpo, il tappo o il coperchio se c'è, e `label`, la parte stampata. *Perché tante forme:* la farina è un sacco di carta con la cima ripiegata, il riso un mattoncino sottovuoto, le penne un sacchetto con i soffietti. Con una scatola uguale per tutti si riconosceva solo la scritta;
- **il foglio**, cioè ciò che è stampato: i colori, la marca, un disegno, il nome. Ce n'è uno per prodotto.

**Il foglio è un disegno, non un'immagine.** 💡 È un elenco di passi in `public/models/packs.json`, con le misure in millimetri: riempi questo tracciato, traccia questa linea, metti qui il nome. Il gioco lo disegna con un canvas (`src/world/pack-sheet.ts`), Blender con la stessa lista per le immagini di prova. *Perché:* il nome cambia con la lingua, e il colore principale viene dal catalogo; e tutti e venti insieme pesano 37 kB. I passi sono spiegati uno per uno accanto al tipo `Step`, in `pack-sheets.ts`.

- **Come gira intorno.** Il foglio di un pacco è il davanti e, accanto, il fianco. Facendo il giro si ripete due volte: il dietro è uguale al davanti, e non è mai a specchio (guida 103). Se si vede anche il sopra, sta in cima al foglio. Su una forma tonda il nome non supera il 60% di ciò che si vede di fronte: così si legge senza girarci intorno. ✅ Oggi il più largo, quello dell'aceto, ne prende il 56%.
- **Una cosa tonda ha tanti lati da vicino**: 16 le bottiglie, da 20 a 36 vasetti e coppette, dentro i 180 triangoli. ✅ *Perché:* in «Ordina» la confezione riempie il suo riquadro, e con 12 lati il bordo si vedeva a spigoli. Il posto si trova togliendo il fondo, che non si vede mai, e lo smusso dei coperchi: al suo posto le normali del bordo guardano un po' in su, e la luce ci gira sopra allo stesso modo.
- **Quanto è grande lo dice la forma**, in `art/shapes/packages.py`. Il gioco lo disegna in un quadrato, e sulla confezione torna delle sue proporzioni. Un prodotto più piccolo della sua forma si può disegnare nelle sue misure vere: `Page(…, k=…)` le porta a quelle della forma.
- **I disegni comuni** stanno una volta sola, in `parts`: le marche, il codice a barre, la tabella dei valori. Chi li usa decide i colori.
- **Il nome** è quello corto del catalogo (`etichetta_it`, `etichetta_en`). Riempie il suo riquadro senza uscirne: con un nome lungo le lettere si rimpiccioliscono. ✅ Provato in due lingue con tutti, anche con il più lungo.
- **Niente abbreviazioni sulla confezione.** Dove il nome corto è tagliato per stare sul cartellino («FETTE BISCOTT.», «ACQUA FRIZZ.», «LATTE SL») il foglio scrive il nome intero del catalogo, in maiuscolo: è il passo `full`, che va su due righe se così le lettere vengono più grandi. Cartellini e colli tengono il corto. Una prova ferma chi se ne dimentica. *Perché:* su una scatola vera le abbreviazioni non ci sono. 💡
- **Dove il nome non sta:** mai su una piega, su un bordo o su una saldatura.

**Le marche sono nostre, una per più prodotti.** 💡 Nella fase 1 sono nove; con il giro 1 della fase 2 diventano ventinove, e con il giro 2 trenta:

| Marca | Prodotti |
|---|---|
| Allegrano | Spaghetti, penne |
| Molino Ventoro | Farina, riso, couscous, polenta |
| Dolcemare | Zucchero, sale |
| Collefronda | Olio, aceto, pesto |
| Malgabella | Latte, latte senza lattosio, panna, burro |
| Nuvolì | Yogurt, budino |
| Biancaperla | Mozzarella, ricotta |
| Sfoglianna | Pasta fresca |
| Piumetta | Uova |
| Solcampo | Pelati, passata, ceci, fagioli, piselli, mais, minestrone, patatine da forno |
| Tuffella | Ketchup, maionese |
| Capolampo | Tonno, bastoncini di pesce, merluzzo, gamberi |
| Arabruna | Caffè |
| Altafoglia | Tè, tè freddo |
| Fondenera | Cacao, crema di nocciole, cioccolato |
| Bontalba | Cereali, muesli, barrette |
| Buonamadia | Biscotti, fette biscottate, cracker, grissini, taralli |
| Ronzalba | Miele |
| Moranda | Confettura |
| Crocandella | Patatine, popcorn, arachidi |
| Birillina | Caramelle, chewing gum |
| Bracevera | Pizza surgelata, lasagne |
| Brinaluna | Coni gelato, ghiaccioli, sorbetto |
| Pratofranco | Carne in vaschetta |
| Fontelieve | Acqua naturale e frizzante |
| Spumarola | Cola, aranciata, limonata, gassosa |
| Pomalba | Succo di mela, succo di pera |
| Voltanera | Bevanda energetica |
| Orsalta | Birra |
| Tenuta Serravento | Vino rosso, vino bianco, spumante |

- Somigliano a quelle vere nello stile e nei colori di genere; nome e disegno no. Non si cambia una lettera a una marca vera e non se ne ricalca il logo. *Perché:* il gioco andrà online.
- **Si guarda l'insieme, non solo il nome:** colore, forma e segno, messi insieme, possono ricordare una marca vera anche se il nome è nostro. Se succede, si cambia un pezzo. ✅ È servito sei volte: la cola aveva un'onda bianca sul rosso e ora ha le bollicine; la crema di nocciole aveva coperchio e carta bianchi con la fascia rossa e ora è color cioccolato e crema; le patatine avevano il nastro rosso sul giallo e ora è verde; la bevanda energetica aveva fasce blu in diagonale e ora una scossa; il latte senza lattosio era viola con le cime bianche e ora è verde chiaro; l'aranciata aveva l'etichetta blu sull'arancione e ora è crema, con la foglia verde.
- Prima di scegliere un nome si cerca se c'è già un alimentare che si chiama così. ✅ Per tutte queste una ricerca sul web non ha trovato niente. Non è un controllo sul registro dei marchi. ❓
- Prima di disegnare una confezione se ne guardano alcune vere, e si annota che cosa si è preso: la forma, dove sta la marca, che disegno ha.

**Un prodotto senza foglio** si vende lo stesso: porta l'etichetta semplice del collo, con il pittogramma e il nome. `npm run models:check -- --phase 2` dice quali mancano.

**Quanto costano i fogli.** ✅ Misurato nel gioco, su questo Mac, con i venti della fase 1; le altre due colonne sono moltiplicate. Dei 244 prodotti del catalogo senza le varianti hanno una confezione 156; con le 45 varianti della fase 5 diventano 178.

| | I 20 di oggi | I 156 dei 244 prodotti | Tutti e 178 |
|---|---|---|---|
| Disegnarli in Alta, quando si apre il negozio o si cambia lingua | 22 ms | 0,17 s | 0,20 s |
| Lo stesso in Media e in Bassa | 17 ms | 0,13 s | 0,15 s |
| Memoria della scheda in Alta, a 256 punti | 7 MB | 52 MB | 59 MB |
| Memoria in Media e in Bassa, a 128 punti | 1,7 MB | 13 MB | 15 MB |
| Da scaricare, una volta sola | 37 kB | circa 290 kB | circa 335 kB |

- **Non sono troppi.** La memoria è la stessa delle etichette semplici: uno strato per prodotto c'era già, ed era già contato in [negozio-3d.md](negozio-3d.md), 4.3. Su questo Mac il negozio si apre in 0,3-0,8 secondi: di questi, i venti fogli ne prendono 0,02.
- **Ciò che cresce è il file da scaricare**: 0,9 kB per ogni foglio semplice, più i disegni comuni. ✅ Con 79 fogli il file è di 139 kB: i 46 del giro 1 della fase 2 pesano in media 1,7 kB l'uno, perché frutti, biscotti e marche sono pezzi comuni; i 13 di surgelati e carne 2, perché quasi ogni piatto è un disegno suo. Andando avanti così, a 156 fogli sarebbero circa 290 kB e a 178 circa 335. 💡 Il limite è 450 kB: se li passa, si semplificano i disegni più grandi. Lo guardano `models:check` (M15) e, sul sito costruito, una prova di `test:limits`.
- **Viaggia come un modello, non come programma.** ✅ Sta accanto ai `.glb`, e si chiede insieme a loro con la sua impronta nell'indirizzo: cambia un disegno, cambia l'indirizzo, e nessuno resta con le etichette vecchie. Arriva compresso. Il negozio non si mostra finché non c'è; se la rete cade si propone «Riprova», e se il sito non ce l'ha più le confezioni portano l'etichetta semplice. Il gioco lo legge come un dato e controlla ogni passo prima di disegnarlo: 2 ms in tutto. *Perché:* prima era un pezzo del programma, e con 66 fogli la prima volta si scaricavano 921 kB contro un limite di 900; ora sono 774.
- **Se un giorno pesasse**, si disegnano solo i prodotti che il negozio vende, e gli altri quando servono. Oggi non serve. 💡

**I freschi e gli oggetti** (111 prodotti) non hanno etichetta: su una mela o su un divano non c'è scritto niente. Hanno zone di colore, come gli arredi. Il nome si legge sul cartellino, sul collo e nella scheda. 💡

**Il mazzetto di buste** (AS-149) è una pila di buste stese, con una fascetta bianca. 💡 Carta, manici e disco sono quelli della busta che il cliente porta via (AS-90): così, anche da lontano, si capisce che cosa manca a una cassa. Il disco è la zona `disc`, e parte dal secondo colore del prodotto: il gioco gli dà il colore principale dell'azienda, come fa con la busta. La forma riempie 32 × 20 × 3 cm, quindi dieci mazzetti stanno uno sull'altro senza buchi.

**I pittogrammi** (AS-34) sono di un solo colore e si riconoscono anche a 16 pixel. Li disegna questa officina, in `labels.json` (sezione 2). Il gioco li mette su etichette, cartellini e cartelli, il tablet nelle liste.

- **Un disegno nuovo si guarda in fila con gli altri, piccolo.** Una prova misura quanto due pittogrammi sono diversi a 16 pixel, e ferma quelli che si somigliano. ✅ La saliera in piedi, per esempio, sembrava la bottiglia del latte: adesso si rovescia, con i granelli che cadono.
- **Si disegna la cosa, non il suo pacco:** una spiga per la farina, le zollette per lo zucchero, l'ampolla per l'aceto. I pacchi, a 16 pixel, sono tutti rettangoli. 💡
- **Se due si somigliano si cambia il disegno, non la misura della prova.** ✅ Riso, cereali e pesto erano tre ciotole: ora una è colma, una ha una riga e gli anelli, una è un mortaio con il bordo. Il pomodoro di passata e pelati è tagliato a metà, così quello intero resta agli ortaggi.

**Quale va su quale prodotto lo dice il nome**, e lo cerca `pictogramOf` in `src/shared/symbols/pictograms.ts`, uguale per gioco e tablet: si prende quello con l'`id` del prodotto; se non c'è, quello del suo gruppo di simili (`simili` nel catalogo); se manca anche quello, quello del reparto. 💡 Così spaghetti, penne e pasta fresca ne hanno uno solo, e ogni vino ha il suo. Le buste di carta non hanno un reparto, quindi ne hanno uno loro. Per la fase 1 ne bastano 14; con conserve, colazione, snack e bevande sono 33, per 65 prodotti. Per tutto il catalogo ne servono circa 176, più i 24 dei reparti. ✅ contati

**Due colori.** Il principale lo dice il catalogo; il secondo, per tappo e coperchio, lo decide il foglio (`second`). Dove un foglio non c'è lo calcola il gioco dal codice del prodotto, sempre uguale. La riga colorata del cartellino resta il principale; se è quasi bianco, è il secondo (AS-37). ✅ Nel catalogo di oggi non ci sono due prodotti dello stesso reparto con la stessa forma e lo stesso colore.

**Le misure.** Ogni prodotto ha la sua grandezza vera, scritta nel catalogo: quella della forma, oppure una sua (la parola `misure` nella colonna `dati`, CA-27). Il gioco adatta la forma in larghezza, profondità e altezza, poi ingrandisce tutto da 1 a 2 volte (guida 20): di quanto, lo decide in base ai pezzi che devono stare sul ripiano. Così la melanzana è la stessa forma di altri ortaggi lunghi, più grossa.

**Quando una forma si deforma troppo si rifà su misura.** Rimpicciolire o ingrandire non fa danni; allungare un lato solo sì, perché schiaccia gli smussi. Il limite è questo: nessun lato si allunga più del doppio di un altro. 💡 Oggi lo superano 13 prodotti su 289 ✅: righelli, matite, padelle, astucci, tastiere, olive, poltrone relax, letti a castello, comodini, insalata di riso, penne stilografiche, tablet, poltrone. A questi si aggiungono gli sgabelli, che usano la forma della sedia ma non hanno lo schienale. 💡 Per tutti e quattordici `build.py` chiama la stessa funzione con le misure vere del prodotto e scrive un file in più, come `shape-cabinet--nightstands.glb`. La funzione può così cambiare anche i pezzi: un'anta per il comodino e due per l'armadio, un cuscino per la poltrona e due per il divano. `index.json` dice al gioco quali prodotti hanno un file loro. Le forme del catalogo restano le stesse.

**Anche chi non somiglia alla sua forma ha un file suo.** 💡 Sono ventuno: vino rosso, vino bianco, spumante e passata (`shape-glass-bottle`, che è una bottiglia d'olio), mele, pere, limoni, kiwi, arance, pomodori, patate, cipolle e peperoni (`shape-round-produce`), meloni (`shape-large-produce`, che è un'anguria), carote e melanzane (`shape-long-produce`, che è una zucchina), spinaci e broccoli (`shape-leafy`, che è un cespo di lattuga), salmone e orata (`shape-fish`), cozze (`shape-seafood`). *Perché:* un filetto di salmone non è un pesce intero, e una mela rossa con un altro colore non diventa un'arancia. Il kiwi ha la cima tagliata, perché intero da 12 metri sembra una patata; nel mucchio ognuno guarda da una parte, quindi se ne vedono di interi e di tagliati. ✅ L'elenco è in `scripts/models/catalog.ts`.

**Come stanno i pezzi sulle assi (M12, M13).** Il catalogo dice quanti pezzi tiene un ripiano e quanta aria c'è sopra ogni asse, la `luce`. Il modello mette tutte le assi che ci stanno nello spazio di M12 (3.2). Il gioco poi riempie prima tutto il davanti, un pezzo accanto all'altro, e solo dopo va in profondità; e ingrandisce i pezzi finché può ([negozio-3d.md](negozio-3d.md), 4.2). ✅ Ho rifatto il conto sul catalogo del 24 dicembre, con la stessa funzione che li dispone e senza minimi di comodo: 2.329 coppie ammesse fra scaffali, frigoriferi, vetrine dei freschi e prodotti; altre 63 sono escluse perché il prodotto è più alto della `luce`. Le confezioni erano ancora le 27 di prima della decisione 63: le nuove hanno ingombri vicini, e i pezzi per ripiano non sono cambiati.

| Quanto si ingrandiscono i pezzi | Coppie |
|---|---|
| Il doppio, cioè il massimo | 24% |
| Da 1,6 a 2 volte | 19% |
| Da 1,3 a 1,6 | 27% |
| Da 1,1 a 1,3 | 19% |
| Meno di 1,1: quasi la grandezza vera | 11% |

- **Quando non si arriva al doppio**, due volte su tre è per l'altezza. Una bottiglia d'olio su uno scaffale da 33 cm cresce solo di 1,1.
- **Le assi degli scaffali a parete sono profonde 55 cm, e il resto fino al muro è schienale.** I 26 cm dietro li riempie il fondo, chiuso sopra dalla fascia nel colore principale. Il dietro resta sulla linea (M23). *Perché:* la merce sta tutta davanti, dove arriva la mano, e il gioco si guarda dall'alto. Con le assi da 72 cm dietro ai pezzi restava una striscia bianca di 43 cm, in media, e lo scaffale sembrava mezzo vuoto; con 55 ne restano 28. ✅ Assi più profonde servono a poco: ho rifatto il conto con la funzione che dispone i pezzi, sugli scaffali 003, da 008 a 010 e 014, quelli delle cose grandi. Con 55 cm si vedono meno pezzi di quanti ne tiene il ripiano in 116 coppie su 790, con 72 in 97. ✅
- **Il bordo davanti è pieno.** In quattro coppie su cinque i pezzi in prima fila coprono più del 70% del bordo.
- **Le assi delle gondole vengono più avanti:** il bordo sta 7,5 cm dentro il filo, invece di 19. 💡 Ogni lato è così profondo 38 cm, e 156 dei 157 prodotti ammessi ci stanno a grandezza vera, come vuole M13. Fanno eccezione le cucce, profonde 42 cm: su 005, 006 e 007 si vedono un po' più piccole. Con il bordo a 19 cm ne restavano fuori 18, fra cui giochi da tavolo e vestiti piegati. ✅ contati. Chi prende si sposta indietro di 11 cm ([negozio-3d.md](negozio-3d.md), 7.5).
- **Una gondola piena sembra piena.** ✅ Sulla 005, con otto prodotti della fase 1 su dieci, i pezzi coprono più dell'80% del bordo. Olio e aceto ne coprono un quarto: sono alti, quindi non si possono ingrandire, e la capienza è la metà di quella di uno scaffale a parete lungo uguale. In cima c'è solo una fascia stretta, così la merce più in alto si vede anche da sopra. La 007 si guarda nella fase 2. ❓
- **Il 003 ha quattro assi, alla stessa quota di 001 e 002, anche se è alto 2,40.** 💡 Sopra c'è una fascia alta, da 1,85 in su: una quinta asse starebbe oltre la mano, e uno schienale vuoto sembrava un'asse che manca. Sopra la quarta restano 40 cm liberi, come negli altri due. *Perché non 60:* con una pila piena il pezzo in cima farebbe da solo 54 cm fino al palmo; con 40 ne fa 36, quanti ne fa già oggi su 001 e 002. ✅ calcolato
- **Ogni scaffale si riconosce dalla sagoma.** 💡 Il 013 ha tre vassoi che pendono; il 014 gambe grosse anche davanti, due piani e niente fascia; il 015 cinque vassoi stretti che salgono a gradini, e i suoi bordi non scendono sotto l'asse, perché la luce è giusta; il 012 quattro vasche del secondo colore. Gli angoli 008 e 009 e la testata 010 hanno le assi alla quota della gondola 006, e il bordo sullo stesso filo.

**Le vetrine dei freschi** (023, 024, 026 e da 050 a 054) hanno un piano solo, dritto, con i ripiani uno accanto all'altro. *Perché non inclinato:* i pezzi si posano su assi dritte, e su un piano in pendenza metà resterebbe per aria. Sopra la merce non c'è niente: così si vede tutta, anche dall'alto (AS-146). 💡 Si prende e si rifornisce da davanti, dove il vetro è basso e non intralcia la mano. Dietro sono chiuse e lisce, perché possono stare contro un muro. ✅ calcolato: tutta la capienza si vede, con i pezzi ingranditi da 1,07 a 1,87 volte. Per starci, i pesci si coprono un poco come le tegole e le vaschette della carne fanno più strati (`lay`, sezione 2); gli spicchi si impilano (`stacks`).

- **Il pesce sta sul ghiaccio** (AS-146, fase 2). Il ghiaccio è un pezzo della vetrina 024: un letto di scaglie chiare su tutto il piano, alto 4 cm e un po' mosso. Resta anche quando il pesce è finito. I punti `board_…` stanno appena sotto le cime delle scaglie: così il pesce ci affonda un poco, e la mano lo trova lì. Il pesce comincia 15 cm dietro il vetro: davanti resta una striscia di ghiaccio, con due fette di limone e il prezzemolo per ogni ripiano. Le forme invece non hanno ghiaccio, nemmeno il mucchio di calamari e di cozze (`shape-seafood`): finirebbe in mano e sulla cassa. 💡
- **La pellicola** di vassoi, vaschette e spicchi è liscia, quindi brilla un poco. In Bassa no: lì i materiali non riflettono. 💡
- **Pane e dolci** (da 046 a 049, fase 4) stanno in arredi con l'interno color crema, un poco luminoso: è la luce calda di AS-146. È una zona fissa. 💡

**Il collo** è una scatola di cartone in tre misure, con l'etichetta del prodotto su due lati. Quale, lo dice l'ingombro di tutto il collo: piccola fino a 10, media fino a 20, grande oltre. 💡 Nel catalogo di oggi sono 110, 113 e 48 prodotti; gli altri 18 sono ingombranti e hanno una scatola loro. ✅ contati

**Il collo aperto** (`crate-small--open`, e così gli altri due) è la stessa scatola con la stessa etichetta, le quattro falde alzate e dentro il vuoto: sta a terra mentre se ne tirano fuori i pezzi. 💡 I pezzi dentro li disegna il gioco, sul fondo, che è scritto nel file come un'asse: `board_1_1`, con larghezza, profondità e altezza fino al bordo. Le falde sporgono al massimo 8 cm per lato. *Perché quasi dritte:* accanto può esserci un muro o un arredo, e una falda ci entrerebbe. Il nastro è tagliato in mezzo e resta attaccato agli orli. ✅ 116 triangoli da vicino e 48 da lontano.

**In un modulo del magazzino si vedono tutti i colli**, uno per uno. 💡 Lo scaffale 118 ha quattro piani, due per modulo; su ognuno ci sono almeno due colli affiancati, e altri dietro. Un collo è grande come in mano a chi lo porta. Se così non ci stanno tutti, si rimpiccioliscono insieme. Si riempie prima il piano più alto, dal davanti. *Perché:* il gioco si guarda dall'alto, e uno scaffale pieno deve sembrare pieno. ✅ Contati nel gioco su un modulo del 118, con i 225 prodotti che ci vanno: i colli sono da 1 a 34; con 115 restano a grandezza vera, con gli altri scendono al massimo a tre quarti. Nel 124 restano a grandezza vera con 27 prodotti su 37.

**Lo scaffale refrigerato** (124) è della stessa famiglia: gli stessi montanti e gli stessi piani, tre per modulo, fra tre pannelli isolanti. In alto, dietro, c'è la cassa del freddo, con due ventole e un fiocco di neve su una faccia inclinata verso chi guarda. 💡 *Perché:* nel retro i colori dell'azienda non ci sono (AS-19), quindi che è freddo lo deve dire la forma. ✅ Si riconosce anche a 28 metri, e la cassa non copre i colli: arriva solo a metà della profondità.

**La scatola degli ingombranti** (fase 4, AS-147) è un file solo per tutti e 18, e la grandezza gliela dà il gioco. 💡 È la stessa in magazzino, in mano a chi rifornisce e sul carrello di chi compra. Ha la forma del prodotto, rimpicciolito tutto insieme finché entra in uno spazio lungo 100 cm, largo 62 e alto 60. Ciò che è alto più di una volta e mezza il suo lato di base più lungo, come un frigorifero o un armadio, resta in piedi e arriva a 90. Nessun lato scende sotto i 20 cm. Così una scatola lunga è un divano e una sottile un televisore.

- ✅ Guardata a 5, 13 e 28 metri: anche tirata di 2,7 volte sembra fatta su misura. Sopra un carrello non supera 1,60 m da terra, e di chi spinge si vedono testa e spalle, da davanti e di lato.
- Su due lati c'è l'etichetta del collo; sul lato di sopra il pittogramma, grande, perché si guarda dall'alto.
- Dopo la cassa ha intorno un nastro del colore principale. Sui due lati lunghi porta il simbolo del negozio in un disco. Nastro e dischi sono un pezzo a parte, così non si tirano insieme alla scatola. 💡 ❓ in movimento, fase 4

**La scatola del pacco** si vede quando un arredo è arrivato ma non è ancora montato (CO-55). È una sola per tutti, `shapes/parcel`: di cartone, senza scritte, larga e profonda 90 cm e alta 80. Il gioco ne mette una per ogni casella dell'arredo ([negozio-3d.md](negozio-3d.md), 6.4). È chiusa con il nastro chiaro e legata con due reggette, e su ogni lato ha le due frecce «questo lato in alto». *Perché:* i colli hanno il nastro colorato e l'etichetta del prodotto. Una scatola senza niente, accanto a loro, sembrerebbe merce finita nel posto sbagliato. ✅ 152 triangoli da vicino e 76 da lontano

I file stanno accanto alle forme: `crate-small`, `crate-medium` e `crate-large`, ognuno anche con `--open`, `crate-bulky` e `parcel`.

**I cestini e i carrelli da prendere** (da 175 a 179 e 182, `art/furniture/basket_cart.py`) sono quelli che i clienti hanno in mano (decisione 105): stesse misure, da `style.people`, vuoti e infilati uno nell'altro. 💡

- **I cestini** stanno a pile, uno ogni 9 cm. In quello in cima il manico è alzato, negli altri è piegato sul davanti. Il 175 ha due pile da cinque; il 182 quattro pile su due gradini; il 176 una pila da otto su un carrellino con le ruote, fra due guide a terra.
- **I carrelli** stanno in fila lungo il lato più largo, con il manico verso destra per chi guarda: si prende l'ultimo. Il primo è intero davanti; agli altri manca la parete dietro, perché lo sportello si alza quando uno entra nell'altro. Dietro gira un tubo con il cartello, a terra un cordolo largo quanto le caselle: così due file accanto sembrano una sola. Il 177 ne ha 8, il 179 dodici per corsia, il 178 sei, otto decimi degli altri.
- **Nella fila grande i carrelli sono più distanti**, 43 cm invece di 28, e hanno meno lati. *Perché:* sono 24, e a 28 cm l'uno il modello passava i 4.500 triangoli e i 28 kB. ✅ Guardata nelle anteprime da 15 metri, accanto alla 177, la differenza non si nota.
- **I colori si cambiano in due punti**, la struttura e i manici. Nelle file, con i manici cambiano anche il bordo, i dischi e il cartello, come nel carrello di chi compra. Se uno li vernicia, ciò che il cliente ha in mano resta con i colori del negozio. ❓
- **La fila è piena o vuota sempre uguale:** cestini e carrelli non finiscono, e il modello non li toglie.

---

## 8. Le persone

### 8.1 Il corpo

Forme nostre (decisione 17), nello stile scelto da Manuel: «Giocattolo» (AS-12, decisione 61). La testa, tonda, è un terzo dell'altezza e ha naso e orecchie. Il corpo è corto e tondo, con spalle che scendono morbide dal collo al braccio. Le mani sono grandi, con il pollice; i piedi hanno scarpe vere; gomiti e ginocchia si piegano. Non si fanno mai la testa a cilindro con il bottone sopra, le mani a pinza e le gambe a blocco: con una testa così grande il rischio degli omini LEGO è più vicino (AS-09).

Tutte le misure stanno in `art/style.py`, nella tabella `people`. I programmi le leggono da lì, movimenti compresi.

Uno scheletro solo per tutti, 17 ossa: bacino, schiena, petto, testa; braccio, avambraccio e mano; coscia, gamba e piede; più `prop`, l'osso di ciò che si porta con due mani (carrello, collo).

| Persona alta 1,70 m, ferma con le braccia lungo i fianchi | Altezza da terra |
|---|---|
| Occhi | 1,33 m |
| Mento | 1,11 m |
| Spalla | 0,92 m |
| Gomito | 0,76 m |
| Polso | 0,61 m |
| Anca | 0,53 m |
| Ginocchio | 0,30 m |
| Dalla spalla al palmo, a braccio teso | 0,39 m |

**Queste altezze sono ferme dal 25 dicembre 2026** (AS-14): ci si appoggiano tutti i movimenti. Con braccia e gambe così corte non vanno bene le misure delle cose vere. Ciò che le persone toccano si fa quindi a misura loro: 💡

| Che cosa | Misura | Perché |
|---|---|---|
| Bordo della cassa, e ogni piano a cui si lavora in piedi | 0,75 m da terra | È il gomito. A 0,95 della cassiera si vedrebbe solo la testa |
| Lettore delle carte | 0,88 m | Poco sotto la spalla |
| Manico dei carrelli: quello dei clienti, 130, 131 e 132 | 0,75 m | Come sopra |
| Sedute | 0,32 m | Il ginocchio è a 0,30 |
| Busta della spesa | 30 cm più i manici | La mano pende a 0,54 m: più lunga toccherebbe terra |
| Cappelli | larghi al massimo 55 cm | La testa con i capelli è larga 51. Due persone che si incrociano si scansano di 28 cm a testa, e fra le teste ne restano 5 |

Le assi non si abbassano: con la `luce` del catalogo i cinque piani di un frigo arrivano almeno a 1,46 m, e oggi a 1,50. Lì cambia il gesto (8.5).

### 8.2 I pezzi

Una persona è un corpo, più capelli, maglia, pantaloni e scarpe. Può avere cappello, occhiali e qualcosa in mano. Tutti i pezzi sono costruiti sullo stesso scheletro, quindi ogni pezzo va bene a ogni persona.

**Il vestito sostituisce il corpo.** Il pezzo «corpo» ha solo testa, collo e mani. Una maglia a maniche corte porta con sé gli avambracci nudi, un paio di pantaloncini le gambe. ✅ Così la pelle non buca mai il vestito.

**Forme e colori.** I numeri della guida (pag. 104) sono combinazioni pronte, non forme tutte diverse:

| Guardaroba | Voci | Forme da modellare 💡 | Come si arriva al numero |
|---|---|---|---|
| Corporature | 4 | nessuna | Un numero dice quanto si allarga il corpo: minuta −0,3, media 0, robusta 0,5, molto robusta 1. In più l'altezza va dal 92% al 108%. |
| Pelle | 8 | nessuna | I colori di AS-79 |
| Acconciature | 66 | 14 | Gli 8 colori di AS-79 |
| Espressioni | 15 | nessuna | Disegni di occhi, sopracciglia e bocca: cinque visi per tre umori (AS-87) |
| Maglie e felpe | 50 | 10 | Colore principale e colore dei bordi |
| Pantaloni e gonne | 30 | 6 | Colore |
| Scarpe | 20 | 4 | Colore e suola |
| Cappelli | 20 | 6 | Colore e bordo |
| Occhiali | 15 | 5 | Colore |

Ogni voce è una riga di `src/shared/wardrobe.json`, con un codice fisso, come `hair-07`, che non si riusa mai. Come si passa da una persona ai suoi vestiti è in 8.3.

**Quanto pesa tutto.** Con divise, borse, giacche, segni delle feste e oggetti in mano si arriva a poco più di 80 pezzi. Insieme ai movimenti fanno circa 0,6 MB da scaricare: nelle prove un pezzo pesa 4 kB e un secondo di movimento 5. ✅ calcolato

**Il proprietario** è una donna o un uomo, con un aspetto fisso (PA-23, AS-88): due combinazioni dello stesso guardaroba, che i clienti non usano. 💡 Lei ha la coda e le ciglia, lui il ciuffo: così si distinguono anche da lontano e di spalle (AS-81).

**I bambini** (fase 2, AS-86) sono fatti con gli stessi pezzi, più due numeri: tutto il corpo a 0,67, la testa 1,2 volte più grande (decisione 105 👤). ✅ La testa cresce dalla base del cranio, a 1,11 m: il mento resta sul collo, e capelli, cappello e occhiali la seguono. *Perché 1,2:* Manuel l'ha scelta fra 1,0, 1,1 e 1,2, viste una accanto all'altra: con la testa di un adulto il bambino sembra un adulto lontano. Per stare al passo dei genitori usano la corsa: camminando farebbero più di quattro passi al secondo. 💡

**I clienti anziani** (fase 2, AS-84) hanno la testa 4 cm più avanti e un cardigan con il dorso tondo. La schiena sembra curva, ma le braccia restano dove sono e la mano arriva ai ripiani. ✅

**L'oggetto del profilo** (AS-84) è una parte a sé, `gear`: si porta insieme a busta, cestino o carrello. ✅ Sono zaino, borsa a tracolla, borsetta rigida e macchina fotografica; le cuffie arrivano con gli appassionati di tecnologia, nella fase 4. Cinghie e tracolle si appoggiano al vestito, qualunque sia, e si allargano con la corporatura. *Perché la borsetta sta in basso e di lato:* in mezzo al petto, da lontano, sembrava una seconda macchina fotografica.

**Ciò che si aggiunge.** La giacca d'inverno prende il posto della maglia (AS-75, fase 4). I segni delle feste sono in AS-77 (fase 4).

**Ciò che si porta** è un pezzo anche lui. Nella fase 1 la busta con il simbolo del negozio (AS-90) e la chiave per montare; dalla 2 cestino e carrello, dove la spesa è un mucchio di confezioni in tre altezze: poche, metà, pieno ✅; dopo la cassa nel carrello ci sono le buste, una, due o tre ✅, che il gioco fa copiando la busta; dalla 3 scopa e mocio con secchio; dalla 5 la tavoletta (AS-94). Prodotti, colli e scatole degli ingombranti non sono pezzi nuovi: sono gli stessi dei ripiani e dello scarico ([negozio-3d.md](negozio-3d.md), 4.2). Il carrello di rifornimento (130), il transpallet (131) e il carrello per ingombranti (132) sono invece arredi del catalogo: hanno il manico alla stessa altezza degli altri carrelli (8.1), e chi li spinge usa lo stesso movimento.

**La busta si deve riconoscere dalla distanza normale.** Chi ha pagato ce l'ha, un ladro no, e nient'altro li distingue (AS-90, AS-95). È di carta, larga 32 cm, profonda 17 e alta 30 più i manici. Sui due lati larghi ha il simbolo del negozio in un disco del colore principale: è un disegno a parte, perché la busta di una spesa abbandonata (CL-101) è la stessa, senza. Sta nella mano sinistra, con il lato largo lungo la gamba. 💡

- **Com'è fatta** ✅. Il pezzo è `bag`, da 156 e 60 triangoli. I colori della sua voce sono tre: carta, colore principale del negozio per il disco, e il marrone di interno e manici. I due manici si stringono nel palmo, e il centro sta 7 cm più in fuori della mano: così la gamba, camminando, non ci entra. Solo sul disco le coordinate dell'immagine vanno da 0 a 1: lì si può disegnare il simbolo.
- **Quanto si vede** ✅. A 28 metri, in Full HD, la busta occupa da 320 a 650 punti dello schermo: l'ho misurata alta 36 cm, a 30 sono un sesto in meno. Un pezzo in mano ne occupa da 25 a 110, due da 140 a 240, un cestino pieno da 560 a 1.000.
- **In immagini ferme** ✅. Ne ho guardate 16, con 12-16 persone, senza sapere chi fosse il ladro. In dieci si vedeva, e l'ho trovato sempre; nelle cinque senza ladro non ho accusato nessuno; nell'ultima era già fuori dall'immagine.
- **In movimento** ❓, fase 3 (AS-E15).
- **La chiave** ✅ è il pezzo `wrench`, da 76 e 52 triangoli: una chiave fissa lunga 35 cm, con la testa dalla parte del pollice. Sta nella mano destra e gira con lei. I colori della sua voce sono due: acciaio `#c6ced3` e impugnatura arancio `#ff9433`. *Perché così grande:* una chiave vera, da 28 metri, sarebbe un puntino. Ce l'ha chi monta, finché dura `build`.
- **Il cestino** ✅ è `basket`, da 292 e 136 triangoli: del colore principale del negozio, con il simbolo su un disco del secondo colore. Pende dalla sinistra come la busta, e resta dritto. In chi è molto robusto sta 3 cm più in fuori.
- **Il carrello** ✅ è `cart`, da 580 e 296 triangoli: vasca chiara con il bordo e il manico del colore principale, che è anche quello del disco con il simbolo, sui due fianchi. Le pareti sono piene, con qualche fessura disegnata. *Perché non una rete di fili:* sotto i 2,5 cm, dall'alto, sfarfalla (AS-14). Il manico è a 0,75 m e la vasca è larga 49 cm. Sta fermo rispetto alla persona, 33 cm davanti: le mani si appoggiano sul manico, da sopra.
- **La spesa** ✅ è una parte sua, `load`: tre mucchi per il cestino e tre per il carrello, da `basket_few` a `cart_full`. Ogni mucchio ha più cose del precedente, e si riconoscono: latte, pasta, mele, banane, insalata, uova. Nessuna entra in un'altra. 💡 Non sono le confezioni vere di quel cliente: quelle le dice la sua scheda. *Perché:* ogni cliente ne avrebbe un elenco diverso, e dall'alto non si vedrebbe la differenza.
- **Chi prende da un ripiano posa il cestino a terra,** e lo riprende a gesto finito. ✅ Lo fa la vista ([negozio-3d.md](negozio-3d.md), 7.5). *Perché:* per allungarsi la sinistra va indietro, e il cestino entrerebbe di 4-6 cm nelle gambe. Fermi e in cammino non si toccano mai. ✅
- **Le borse dei profili** (AS-84) stanno a tracolla o a spalla, mai in mano, e non sono color carta. *Perché:* le mani servono per la spesa, e da lontano un ladro sembrerebbe avere la busta. 💡
- **Dalla fase 4, se nella spesa c'è una baguette, spunta dalla busta** (AS-90). Non è un pezzo nuovo: è la forma dei ripiani, `shape-baguette`, lunga 55 cm e infilata un po' storta. Ne esce poco più di un terzo; a 28 metri si vede quanto un prodotto tenuto in mano. 💡

#### Che cosa c'è in `people.glb`

- **La radice è lo scheletro**, `people`: 17 ossa e, accanto, i pezzi. Un pezzo si chiama come la sua forma nel guardaroba, più `_near` o `_far`: `top_hoodie_near`. Il corpo è `body`, e ce l'hanno tutti.
- **Ogni vertice segue al massimo due ossa.** *Perché:* la scheda grafica ne legge due ([negozio-3d.md](negozio-3d.md), 4.4). I pezzi sono modellati con le braccia aperte di 40 gradi: così l'ascella si piega bene in ogni gesto. Le braccia lungo i fianchi sono già una posa.
- **Le zone sono otto, uguali per tutti i pezzi.** `skin` e `face` prendono il colore della pelle. `first`, `second` e `third` prendono i colori della voce del guardaroba, nell'ordine in cui sono scritti: per la felpa tessuto, bordi e girocollo. `fourth`, `fifth` e `sixth` le usa solo la spesa. ✅
- **Il viso** è la zona `face`: lì le coordinate dell'immagine vanno da 0 a 1, dall'alto in basso come in un disegno. Il gioco ci disegna sopra l'espressione. Contano solo lì e sul disco con il simbolo di busta, cestino e carrello.
- **Sulla radice**, oltre a `zones`, c'è `palms`: il centro del palmo sinistro e del destro, sei numeri, negli assi del gioco e a braccia aperte. Moltiplicato per la posa della mano dice dove sta ciò che la persona tiene. `prop` è invece il centro della base di ciò che si porta con due mani.
- **Un movimento sposta le ossa, oltre a girarle, solo dove serve.** Sempre bacino e `prop`; nelle prese alte anche braccio, avambraccio e mano, che si allungano. Nel file ogni osso così ha la sua `translation`. ✅
- **Un capo è chiuso anche dove non si vede**: al collo, all'orlo, ai polsi, in fondo ai pantaloni, sotto le gonne e i cappelli. `Piece.plug` ci mette una faccia sola, e se ne accorge M32. *Perché:* il sole ci passava dentro, e nell'ombra a terra si vedevano puntini chiari. ✅
- **Ciò che pende dai fianchi segue la coscia**: gonna e cappotto con gli stessi numeri, `hang` in `style.py`, una quota e un angolo alla volta, dal davanti al dietro. Proprio in mezzo la stoffa segue metà una coscia e metà l'altra. Un bottone segue il punto su cui sta. Sotto una gonna la gamba nuda arriva fino al fianco, perché a chi si accuccia la si vede. Se ne accorge M33. ✅
- **Dove pende il braccio un capo è liscio.** Il gilet è gonfio davanti e dietro, di lato no. *Perché:* la manica è di un altro colore: se entra in una trapunta, se ne vede il bordo a zigzag. ✅
- **La corporatura** è `_STOUT`: tre numeri in più per vertice, in metri e negli assi del gioco, cioè di quanto si sposta in una persona molto robusta. Li scrive `girth.py` con una regola sola per la pelle e per ogni capo. *Perché una sola:* se ogni pezzo crescesse a modo suo, la pelle di un robusto bucherebbe la maglia. La pancia cresce fino a 6 cm, quasi tutta davanti; mani, piedi e testa quasi niente. ✅
- **Le ombre di un capo si cuociono addosso a una persona sola**, con uno dei pezzi del proprietario per ogni altra parte. La testa, i cappelli e gli occhiali si cuociono senza capelli. *Perché:* con tutto il guardaroba addosso insieme era tutto scuro, e a un calvo restava in fronte l'ombra della frangia di un altro. ✅

**I visi** stanno in `src/shared/symbols/faces.json`: per ogni viso tre umori, `happy`, `calm` e `upset`, come nei messaggi. Un umore è un elenco di tracciati da dipingere uno sull'altro, in un quadrato di 24 × 24. Ognuno ha il suo colore: otto cifre vuol dire che lascia vedere sotto. `hair` è quello dei capelli, per sopracciglia e barba.

- **Sono cinque:** `owner`, il più semplice; `lashes`, con le ciglia; `freckles`, con le lentiggini; `beard`, con la barba; `elder`, con le rughe e le sopracciglia folte. Li disegna `faces.py`.
- **Ciò che è `hair` si dipinge sempre sopra a tutto il resto**, perché il gioco lo tiene in uno strato a parte. La barba ha quindi un buco a forma di bocca, uno per umore: se no la coprirebbe. ✅
- **La bocca chiusa è una linea scura più un labbro chiaro** (AS-80). *Perché tutti e due:* sulla pelle chiara si vede la linea, su quella scura il labbro. ✅

### 8.3 Gli abbinamenti vietati

- **Chignon, coda alta, ricci o ciuffo con un cappello:** mai insieme. Ne uscirebbero.
- **Altri capelli e cappello:** ciò che il cappello copre si stringe da solo del 20%. Dal suo bordo in giù i capelli restano come sono: si vedono, e stringendosi farebbero spuntare la pelle. Una prova guarda ogni coppia ammessa: niente esce dal cappello. ✅
- **Niente davanti agli occhi:** capelli, cappelli e visiere non li coprono, visti di fronte e di lato a 45 gradi. Lo guarda una prova, con cinque raggi per occhio. ✅
- **Gonna e cappotto:** le gambe restano sotto la stoffa anche accucciati, in cammino e con il carrello (M33). ✅ Da seduti si guarda a mano la prima volta. ❓

Le coppie vietate stanno in `wardrobe.json`, forma con forma: «chignon e berretto», non una riga per ogni colore.

#### Da un numero ai vestiti

Di una persona le regole tengono solo due numeri: `look`, tirato a sorte, e `wardrobe`, l'edizione del guardaroba con cui è nata ([formati.md](formati.md), 4). Ai vestiti ci arriva una funzione sola, `dress`, in `src/shared/dress.ts`. La usano il Negozio 3D, la scheda del cliente e le prove. Il tiro a sorte è lo stesso delle regole ([regole.md](regole.md), 4): solo numeri interi, quindi uguale in ogni browser. 💡

1. **Una parte alla volta, sempre in quest'ordine:** l'oggetto del profilo (zaino, cuffie, macchina fotografica), cappello, capelli, occhiali, maglia, pantaloni, scarpe, giacca; poi pelle, viso e corporatura, che sono voci come le altre. Per ognuna si fa un tiro con `look`, il flusso 0 dei vestiti e il numero della parte, e quello sceglie una voce. I numeri delle parti stanno in `dress.ts` e non cambiano mai: una parte nuova prende il primo libero. L'altezza è un numero, non una voce: la dà una funzione accanto, `tall`, con lo stesso tiro; la testa dei bambini e degli anziani la dà `head`. ✅
2. **Fra quali voci.** Quelle arrivate non dopo la sua edizione (`since`). Se in quella parte ce ne sono per il suo profilo (`for`), solo fra quelle; se no fra quelle di tutti. Così l'anziano ha sempre capelli grigi e cardigan, e il visitatore sempre il cappello (AS-79, AS-84). Una voce con `not` non va mai a quelle persone: un profilo, `child` (un bambino di famiglia), `woman` o `man`.
3. **Cappello e occhiali possono mancare.** Prima si tira se ci sono: un cliente su otto ha il cappello, uno su quattro gli occhiali. Chi ha voci del suo profilo li ha sempre.
4. **Si sceglie solo fra ciò che va d'accordo** con quello che la persona ha già addosso, così una coppia vietata non esce mai. Se per un cappello o un paio di occhiali non resta niente, resta senza. *Perché non «la voce dopo», come si pensava:* chi sta dopo una voce vietata uscirebbe il doppio delle altre. ✅
5. **Chi lavora** sceglie i capelli come se avesse già in testa il cappello di una divisa, quindi mai lo chignon. Così cambia ruolo senza cambiare testa (SQ-117).
6. **I compagni di un gruppo** hanno lo stesso `look`: nel tiro si aggiunge il loro posto nel gruppo. Due genitori e due anziani sono quasi sempre, nove volte su dieci, una donna e un uomo; un figlio ha la pelle di uno dei due. ✅
7. **Donna o uomo.** Di chi guida la spesa lo dicono le regole, con `woman`, d'accordo con il suo nome (CL-02): capelli lunghi, caschetto, chignon, coda, ciglia, gonna e ballerine vanno solo alle donne; barba, ciuffo e stempiati solo agli uomini; i capelli corti e i ricci a tutti. Se `woman` non c'è, e per chi lo accompagna, si tira a sorte. ✅
8. **Chi è nato con la prima edizione** tiene uno dei venti vestiti completi (AS-81), in `outfits`, nello stesso file, e l'altezza di allora: il numero dice solo quale. I due avatar sono sempre vestiti completi (AS-88). I campioni della fase 2, da `student-0` a `regular-0`, sono spariti: le loro voci restano. ✅

**Perché Elena resta uguale** (AS-82):

- **Una voce non si toglie, non cambia posto e non cambia profilo.** Le nuove vanno in fondo. Forma e colori si possono ancora ritoccare.
- **Anche una coppia vietata ha la sua edizione**, e vale solo per chi nasce da lì in poi. ✅ Nella prova, senza, tre coppie nuove hanno cambiato i vestiti al 2% di chi c'era già.
- **Una parte che prima non esisteva**, come le giacche della fase 4 (AS-75), la riceve anche chi c'era già: per lui vale l'edizione in cui quella parte è nata. ✅
- **L'edizione cresce una volta per fase**, quando la fase arriva su `main`. Da quel momento una prova tiene scritti i vestiti di cento numeri, e si ferma se ne cambia uno. 💡

**Che cosa c'è nel file.** Di ogni voce: `id`, `part`, `shape`, `colors`, `since` e, se servono, `for` e `not`. Accanto alle voci: `edition`; `never`, le coppie vietate, ognuna con il suo `since`; `share`, quanti su mille hanno cappello e occhiali; `outfits`, i vestiti completi; dalla fase 3 `uniforms`, i pezzi di ogni ruolo (8.4). Ci scrive questa officina; i campi si cambiano solo con il direttore. 💡

**Il controllo** (`models:check`) guarda che a nessuno possa mancare la maglia: per ogni profilo, in ogni parte che non può mancare, almeno una voce va d'accordo con tutto. ✅ Nella prova ha trovato da solo una coppia impossibile, capelli lunghi e cappotto, in un profilo che ha solo cappotti.

✅ Provato con un guardaroba finto, grande come quello di 8.2, e con gli indizi di AS-84. Su 200.000 persone nessuna coppia vietata; con un'edizione in più, nessuna delle 320.000 di prima è cambiata. Con il guardaroba vero, su 21.600 persone nessuna coppia vietata, nessun pezzo mancante e nessuna voce che non esce mai. I triangoli stanno nel limite di 3.3 in media (2.410 da vicino, 790 da lontano); una combinazione su tredici lo supera, al massimo del 5% (caschetto, cappotto, jeans e stivaletti: 2.736).

### 8.4 Le divise

Una divisa sono pezzi più colori, scelti per **ruolo** (`ruoli.csv`). Chi la indossa tiene i suoi capelli, viso e occhiali. Un cappello suo non ce l'ha: porta quello della divisa, o niente.

Quale **forma** distingue ogni ruolo è nella tabella di AS-92. *Perché la forma:* dalla telecamera del gioco gilet e cappellini si distinguono, due polo dello stesso colore no. ✅ Oltre a polo, camicia, cardigan e cappellino, che stanno già nel guardaroba, servono 9 pezzi: 💡

- **sul corpo:** grembiule lungo, gilet con strisce riflettenti, gilet corto, gilet elegante, salopette, giacca (con o senza la fascia al braccio), completo;
- **in testa:** berretto rigido con visiera;
- **in più:** cravatta.

Un pezzo può coprire due posti: salopette e completo valgono come maglia e pantaloni.

### 8.5 I movimenti

| Movimento | Nome | Secondi | Quante volte | Contatto | Fase |
|---|---|---|---|---|---|
| Attendere | `idle` | 3,2 | di continuo | – | 1 ✅ |
| Camminare | `walk` | 0,6 | di continuo | – | 1 ✅ |
| Portare con due mani | `carry` | 0,6 | di continuo | – | 1 ✅ |
| Stare fermi con un collo in mano | `carry_idle` | 3,2 | di continuo | – | 1 ✅ |
| Prendere o posare su un ripiano aperto, a tre altezze | `take_low`, `take_mid`, `take_high` | 1,4 | più volte | 0,48 | 1 ✅ |
| Lo stesso dietro un'anta con la cerniera a sinistra | `door_left_low`, `…_mid`, `…_high` | 3,0 | più volte | 0,525 | 1 ✅ |
| Lo stesso con la cerniera a destra | `door_right_low`, `…_mid`, `…_high` | 3,0 | più volte | 0,525 | 1 ✅ |
| Prendere o posare un collo con due mani, a tre altezze | `lift_low`, `lift_mid`, `lift_high` | 1,0 | più volte; con un collo, una | 0,45 | 1 ✅ |
| Passare i prodotti in cassa | `scan` | 1,2 | di continuo | 0,45 | 1 ✅ |
| Pagare | `pay` | 1,0 | una | 0,45 | 1 ✅ |
| Scuotere la testa | `shake` | 1,0 | una | – | 1 ✅ |
| Montare | `build` | 1,6 | di continuo | – | 1 ✅ |
| Spingere il carrello | `push` | 0,6 | di continuo | – | 2 ✅ |
| Stare fermi con le mani sul carrello | `push_idle` | 3,2 | di continuo | – | 2 ✅ |
| Parlare e indicare | `talk` | 3,0 | di continuo | – | 2 |
| Guardare l'ora | `glance` | 1,5 | una | – | 2 ✅ |
| Correre | `run` | 0,5 | di continuo | – | 2 ✅ |
| Spazzare | `sweep` | 1,6 | di continuo | – | 3 |
| Lavare con il mocio | `mop` | 2,0 | di continuo | – | 3 |
| Sedersi (al contrario, alzarsi) | `sit_down` | 1,0 | una | – | 3 |
| Stare seduti | `sit` | 4,0 | di continuo | – | 3 |
| Fermare qualcuno | `stop` | 1,0 | una | 0,45 | 3 |
| Premere un pulsante | `press` | 0,8 | una | 0,45 | 4 |
| Lavorare alla scrivania | `type` | 2,4 | di continuo | – | 5 |

Le righe senza ✅ sono proposte 💡 da costruire nella fase indicata. In tutto sono 32 movimenti e 59 secondi, 20 nella fase 1; la tabella dei movimenti ne tiene 68 e si può allargare ([negozio-3d.md](negozio-3d.md), 4.4).

- **Girarsi non è un movimento a parte:** il corpo gira da solo verso dove va. Se la persona è ferma, o si sposta meno di un passo, è il gioco a farle fare dei passetti ([negozio-3d.md](negozio-3d.md), 7.3): così non scivola. ✅
- **Prendere e posare sono lo stesso movimento.** Cambia solo chi ha l'oggetto prima e dopo il contatto. I `lift_…` cominciano e finiscono con le mani davanti, come in `carry`: così valgono in tutti e due i versi. ✅
- **La mano si ferma dove sta il pezzo.** I tre `take_…` e i `door_…` portano il palmo a 0,36, 0,95 e 1,45 m; i `lift_…` a 0,29, 0,70 e 1,23; `pay` a 0,88. Il gioco mescola i due vicini. L'altezza di ognuno è in `motions.json`, nel campo `height`. ✅ *Perché 1,23:* i palmi tengono il collo 12 cm sopra la sua base, e il terzo ripiano dello scaffale 118 è a 1,11 m. Più in basso il collo salterebbe da solo degli ultimi centimetri; così ci arriva davvero, in punta di piedi (AS-100).
- **I ripiani alti.** Una bottiglia sull'asse più alta di un frigo ha il centro a 1,63 m, e questa persona con i piedi a terra arriva a 1,23. Nella presa alta va in punta di piedi, alza la spalla e allunga il braccio di un quarto, solo in quel gesto: così arriva a 1,45. Gli ultimi centimetri li fa il pezzo, che salta nella mano. Niente saltello: chi rifornisce ne farebbe venti di fila. 💡 ❓
- **Il mezzo passo fa parte del movimento.** Il cliente sta al centro della casella davanti all'arredo; per arrivare al pezzo gli mancano 33 cm. Li fa con un affondo, e i piedi non scivolano. In basso e in alto si muovono tutti e due i piedi: in basso ci si accuccia, con le suole a terra; in alto si va in punta di piedi. ✅ *Perché non un ginocchio a terra:* con un piede rimasto indietro la caviglia si piegava di oltre 90 gradi, e il risvolto dei pantaloni si staccava dalla scarpa.
- **La mano che non prende va indietro**, di circa 30 gradi, in tutti i `take_…` e i `door_…`, come fa chi si allunga davvero: così non tocca né il ripiano né l'anta che si apre. Dietro un'anta con la cerniera a destra, dopo la presa va indietro anche la destra, finché l'anta non si è chiusa. ✅
- **Un collo si alza con due mani.** ✅ Al contatto la sua base sta 12 cm sotto i palmi, il suo centro 70 cm davanti alla persona, e le mani toccano i due lati corti, dove ci sono le maniglie. Sono larghe quanto il collo medio. *Perché 20 cm avanti e non 33, come per un pezzo:* le assi del magazzino arrivano a 52 cm da chi ci sta davanti. Di quanto si abbassa e di quanto avanza la scatola lo dice l'osso `prop`: le mani seguono la loro strada e lei segue le mani.
- **Alla cassa.** ✅ Chi serve sta davanti al lettore dei codici: la destra viene dalla parte del cliente e si ferma sul vetro, la sinistra mette via. Un bip ogni volta che la mano è sul vetro, cioè al contatto. Chi paga appoggia la carta sul lettore, arrivandoci da sopra.
- **Montare è stringere un bullone.** ✅ La sinistra tiene fermo il pezzo; la destra ha la chiave e la tira giù due volte per ciclo. La testa della chiave resta ferma sul bullone, è il manico che gira. Chi prepara un ingombrante (ME-96) fa lo stesso gesto senza la chiave.
- **Chi non trova** (AS-97) si raddrizza, guarda, scuote la testa due volte per parte e allarga un po' le mani. ✅ *Perché anche le mani:* dalla distanza normale la testa si vede da sopra, e da sola si nota poco.
- **Davanti a un'anta che gira serve un passo indietro.** Al centro della casella si sta dentro il giro dell'anta, che attraverserebbe il corpo. Il movimento fa quindi 45 cm indietro e 15 di lato, verso la maniglia, tira indietro la schiena di 8 gradi, aspetta, prende, torna indietro e lascia chiudere. *Perché così poco di lato:* alle due ante dello stesso frigo si sta a un metro uno dall'altro. Con 46 cm per parte, due clienti insieme finivano uno dentro l'altro. Prendono anche la maniglia a due altezze, 0,80 e 1,08 m: così non si toccano nemmeno gli avambracci, in nessuna coppia di istanti (M19). ✅ La mano libera prima sale vicino al corpo e poi va avanti, quando l'anta le è già passata accanto. L'anta si apre fra 0,142 e 0,378 del gesto e si chiude fra 0,728 e 0,95, partendo e arrivando piano: 0,71 secondi per aprirsi e 0,67 per chiudersi. A un istante `k` fra 0 e 1 è aperta di `3k² − 2k³`. ✅ L'anta passa a due centimetri dai capelli più larghi e sfiora la felpa di chi è molto robusto. Davanti a un'anta che scorre si usa il gesto normale.
- **Camminare:** un ciclo sono due passi e un metro e mezzo di strada, per una persona di 1,70 m. Al passo del proprietario, 2,5 metri al secondo, fa 3,3 passi al secondo. È un passo svelto, con un breve istante in cui nessun piede tocca terra. ✅ I clienti vanno più piano o più forte secondo il profilo (CL-05), con lo stesso movimento.
- **Il piede a terra va indietro a velocità costante**, e quando si inclina gira sulla punta o sul tallone. Così sul dritto non scivola, a qualunque velocità: lo scarto è mezzo millimetro. E la suola non entra mai nel pavimento. ✅ Nelle curve lo tiene fermo il gioco ([negozio-3d.md](negozio-3d.md), 7.3). Vale anche per la corsa.
- **La corsa è una sola**, `run`: due metri e mezzo a ciclo. ✅ Nella fase 2 la usano i bambini, per stare al passo (8.2). Dalla 3 anche il proprietario e la guardia, quando inseguono un ladro (SQ-141, SQ-144): a 5 metri al secondo fanno quattro passi al secondo.
- **Un ladro non ha gesti suoi** (SQ-182, AS-95): prende, porta e cammina come gli altri clienti. Lo tradisce solo la busta che non ha (8.2).
- **Il montacarichi (135, fase 4) porta colli, non persone** (SV-104). Il magazziniere ci spinge sopra il transpallet con il suo bancale e preme il pulsante con `press`. La porta scorre, la piattaforma sale e sparisce nel soffitto; al piano di sopra spunta dal pavimento, e il collega prende i colli con `lift_…`. Se di sopra non c'è nessuno (SV-105), il magazziniere sale dalle scale e li prende lui. 💡 ❓

### 8.6 L'accordo con le regole

Le regole dicono: «la persona 12 prende dal ripiano 3, dall'istante A all'istante B». **La durata la decidono loro; il movimento si adatta.** Lo fa il gioco ([negozio-3d.md](negozio-3d.md), 7.5), con ciò che ogni movimento dichiara:

- **La durata naturale**, quella della tabella. Il gioco va fra 0,8 e 1,15 volte quella velocità. Più piano sembra al rallentatore, più forte uno scatto. 💡
- **Quante volte si fa.** «Di continuo»: va al suo passo finché dura il lavoro. «Più volte»: tanti gesti quanti ce ne stanno. «Una»: un gesto solo e, se avanza tempo, la persona prima aspetta ferma. ✅ Senza questa differenza, con un cassiere lento il cliente pagherebbe quattro volte. Vale anche per un collo e per la scatola di un ingombrante: si alzano una volta sola.
- **Dove può fermarsi.** Quando il tempo è poco un gesto perde la coda: `take_…` e `lift_…` a 0,80, `door_…` a 0,74, `pay` a 0,50, subito dopo il contatto. Da lì la persona passa al movimento seguente. 💡
- **La parte che si ripete.** Solo per `door_…`: con più pezzi si ripete il tratto fra 0,36 e 0,722, circa un secondo, mentre l'anta è aperta. In quei due istanti la posa è la stessa: 1 cm di scarto al massimo (M25). ✅
- **Il contatto è scritto in ogni voce**, nel campo `touch`: 0,48 per i `take_…`, 0,525 per i `door_…`, 0,45 per gli altri. È uguale per le tre altezze, perché il gioco le mescola. In quell'istante la mano tocca e si vede il pezzo passare; le regole lo contano a gesto finito (ME-04). 💡
- **Quando un piede è a terra.** Per chi cammina, corre, porta o spinge: fra 0,08 e 0,30 del ciclo; l'altro piede mezzo ciclo dopo. ✅

**Tutte le durate di oggi, controllate una per una** ✅. Il numero che vale è sempre quello della regola; qui si legge come ci sta il gesto.

| Che cosa succede (regola) | Secondi | Movimento | Come ci sta |
|---|---|---|---|
| Il cliente prende il primo pezzo (CL-61) | 1,5 | `take_…` | Intero, naturale |
| Lo stesso, dietro un'anta che gira (CL-61) | 3 | `door_…` | Intero, naturale |
| Ogni altro pezzo uguale (CL-61) | 0,25 in più | gli stessi | Lo stesso gesto, un po' più lento |
| Passare la spesa in cassa (CL-86) | 0,25 a pezzo, e almeno 1,2 | `scan` | Di continuo: il primo è intero, poi la mano torna sul lettore ogni 1,2 secondi. Un bip a ogni tocco, anche per più pezzi (AS-119) |
| Dalla fase 2, prendere cestino o carrello entrando (CL-61). Nella 1 non ci sono: si entra senza fermarsi | 1 | `take_…` | Come il primo pezzo, con la mano sul manico 💡 |
| Pagare (CL-86) | 1 | `pay` | Intero, naturale |
| Pagare con il ripiano per imbustare (CL-77) | 0,5 | `pay` | Si ferma a 0,50, naturale |
| Pagare a una cassa automatica (CL-86) | 1,5 | `pay` | Mezzo secondo fermo, poi intero |
| Scoprire che un prodotto manca o costa troppo (CL-59, AS-97) | 1 | `shake` | Intero, naturale. Chi non l'avrebbe preso comunque (CL-149) guarda fermo, con `idle`, e riparte |
| Prendere o posare un collo (ME-63) | 1 | `lift_…` | Intero, naturale |
| Raccogliere una spesa abbandonata (CL-103), caricare l'auto (CL-61) | 2 | `lift_…` | Due, naturali |
| Sistemare un ripiano aperto (ME-63) | Mezzo, più 1 ogni 5 di ingombro | `take_…` | Tante prese quante ce ne stanno, mai sopra 1,15 volte |
| Lo stesso, dietro un'anta che gira (ME-63) | 1,5 in più a ripiano | `door_…` | Da 3 secondi in su: il primo è intero, poi si ripete la parte centrale |
| Fermare un ladro (SQ-183) | 1 | `stop` | Intero, naturale. Il ladro intanto sta fermo, con `idle` |
| Il cliente prende un ingombrante (CL-61, CL-71) | 1 | `lift_…` | Intero, naturale |
| Chi rifornisce prende un ingombrante (ME-96) | 5 | `build`, poi `lift_…` | 4 secondi per prepararlo, senza la chiave in mano, e 1 per alzarlo 💡 |
| Chi rifornisce posa un ingombrante (ME-96) | 1 | `lift_…` | Intero, naturale |
| Aiutare alla cassa (CL-87), pulire (SQ-122), montare (CO-61) | da 2 in su | `talk`, `sweep`, `mop`, `build` | Di continuo |
| Riposarsi in pausa (SQ-36) | da 15 in su | `sit_down`, `sit` | Il primo secondo per sedersi, l'ultimo per alzarsi |
| Andare in bagno (CL-158) | 5 | `walk` | Da 0,9 a 1,4 secondi per entrare, porta compresa, e altrettanti per uscire. In mezzo la persona non si vede 💡 |
| Aspettare quando la pazienza sta finendo (AS-98) | – | `glance` | Lo sceglie la vista, circa ogni 6 secondi, mentre la persona è ferma 💡 |

- **Nessun gesto va più svelto del naturale** (AS-96, decisione 65). La mano sta sotto i 2,5 metri al secondo, e un'anta impiega almeno 0,65 secondi ad aprirsi. *Perché:* Manuel ha trovato troppo svelti i primi gesti. Misurata, la mano davanti al frigo andava a 7 metri al secondo; quella di una persona vera va a 2 o 3. Per questo CL-61 e ME-63 danno più tempo. ✅ misurato
- **I dipendenti vanno dal 27% al 152%** del ritmo normale, mettendo insieme stelle, energia e umore (SQ-24). Il più lento fa più gesti, o aspetta. Il più veloce arriva a 1,15 volte, tagliando la coda del gesto: si guarda nella fase 3. ❓
- **Se una regola cambia durata**, una prova in `tests/world/` rifà questi conti, con il ritmo più lento e il più veloce, e si ferma quando un gesto esce dalla misura.

Tutto ciò che un movimento dichiara sta in **una tabella comune**, `src/shared/motions.json` ([formati.md](formati.md), 10), che leggono sia il Negozio 3D sia `clips.py`. Le regole non la usano: per loro esistono solo le azioni. **Le voci le scriviamo noi; cambiare i campi passa dal direttore.** Quattro campi li hanno solo alcuni movimenti:

- `height`, a che altezza da terra si ferma il palmo, in metri, per chi tocca qualcosa;
- `stride`, i metri di un ciclo, per chi cammina, corre, porta o spinge;
- `repeat`, la parte che si ripete;
- `door`, i quattro istanti dell'anta: comincia ad aprirsi, è aperta, comincia a chiudersi, è chiusa.

---

## 9. Come si giudica un modello

`npm run models:show -- door_cooler 017` mette il modello sul pavimento del gioco, con la luce e la telecamera del gioco, e in circa quattro secondi fa tre immagini ✅:

- **i quattro lati**, uno accanto all'altro;
- **com'è giocando, da 12 metri**, a grandezza vera su uno schermo alto 2160 punti: chiuso, con le ante aperte e, in fondo a destra, nella forma da lontano;
- **lo stesso da 28 metri.**

**Il resto si guarda con una scena scritta a mano**, un JSON: il formato è in cima ad `art/preview.py`, che fa anche le immagini del comando. Serve per la merce sui ripiani, il campione della famiglia e una persona di 1,70 m accanto, i sei colori aziendali (PA-21) e le tre finiture di scaffali e gondole. La notte si aggiunge nella fase 2. Lo sfarfallio (domanda 8) si vede solo nel gioco, perché un'immagine è ferma.

Chi prova risponde sì o no:

1. Da 12 metri si capisce che cos'è, senza leggere?
2. Si distingue dagli altri della stessa famiglia? Se no si cambia la forma, non la tinta (AS-02).
3. Non c'è niente di nero o bruciato, né di giorno né di notte?
4. Gli spigoli sono smussati come quelli del campione? Spessori e altezza dello zoccolo sono gli stessi?
5. La merce si riconosce attraverso il vetro, vista dall'alto?
6. La mano arriva sul ripiano senza attraversare vetro, montanti o altra merce?
7. Il cartellino si vede da 5 metri e non copre la merce?
8. Muovendo piano la telecamera a 28 metri non sfarfalla niente?
9. Passando dalla forma vicina a quella lontana non si nota un salto?
10. Ogni zona verniciabile si colora da sola, e il modello sta bene con tutti i colori aziendali, senza superare i tre colori di AS-06?

Dieci sì, e il modello va al direttore. **Il primo di ogni kit lo guarda il direttore prima che si facciano gli altri.** Se la mano attraversa il vetro o il prezzo non si legge, si corregge il pezzo comune, non il singolo modello (guida 99).

---

## 10. Ricette

### Aggiungere un arredo a una famiglia

1. Leggi la sua riga nel catalogo: `kit`, misure, `ripiani`, lati di accesso, `parti_colorabili`, `dati` (la `luce` e le ante girevoli), note.
2. Guarda il campione del kit con `npm run models:show`.
3. Se la funzione del kit basta con altre misure, non scrivere codice: vai al punto 6.
4. Se serve una parte nuova, aggiungila come **opzione** della funzione, non come copia. Usa i mattoni di `kit.py`. Se ne manca uno, chiedilo al direttore.
5. Segui quest'ordine: zone, struttura, assi con i loro punti, parti mobili, posti delle persone. Segna `detail` ciò che da lontano non serve: griglie, supporti, viti. Salta solo le facce che poggiano: sotto l'arredo, a terra. Tutto ciò che è sospeso si chiude anche sotto, da vicino e da lontano, o il sole ci passa attraverso (M32). Il dietro si chiude sempre (M21).
6. `npm run models -- <kit> <codice>`, poi `npm run models:check`.
7. Rispondi alle dieci domande della sezione 9.
8. Un commit solo con programma, `.glb` e `index.json`.

```python
# art/furniture/door_cooler.py: item è la riga del catalogo, m il modello da riempire
def door_cooler(m, item):
    m.define_zone('panels', paint=True, rough=0.45)                  # parte dal colore di paint-names.json, se non se ne scrive un altro
    m.define_zone('inner', '#ffffff', rough=0.6, glow=0.28)          # zona fissa
    w, h, doors = item.width - 0.08, item.height, item.width         # un'anta per casella
    for side in (-1, 1):
        m.box((side * (w / 2 - 0.025), 0.03, h / 2), (0.05, 0.78, h), 'panels', cuts=((), (), levels))
    m.hook('board_1_1', (x, y, z), size=(0.85, 0.62, 0.28))
    m.begin_part('pivot_1', hinge, open_deg=-100)                    # da qui in poi tutto gira con l'anta
    m.pane(center, door_w, door_h, 'glass')
    m.end_part()
```

### Aggiungere una confezione

1. Cerca in `forme.csv` una forma che va già bene. Se c'è, basta la riga del prodotto: forma, colore, etichetta nelle due lingue, misure se sono diverse da quelle della forma. Un eventuale file su misura lo fa da solo `build.py` (sezione 7). Poi vai al punto 4.
2. Se no, chiedi al direttore la riga della forma nuova, con le misure vere in centimetri.
3. Aggiungi la funzione in `art/shapes/packages.py`, con le zone `body`, `cap` (se c'è) e `label`. Per l'etichetta ci sono due mattoni: uno piano e uno che fa il giro.
4. **Guarda qualche confezione vera** di quel prodotto, poi disegna il foglio: una funzione nel file del suo reparto, in `art/prints/`, con il nome del prodotto. La marca si sceglie fra le nostre (sezione 7); se ne serve una nuova, prima si cerca se esiste già. Un disegno che serve a due prodotti va in `PARTS`.
5. Se il prodotto non ha un pittogramma, né suo né del suo gruppo, disegnalo in `labels.json` (sezione 7).
6. `npm run models -- packages`, poi `npm run models:check`: M27 guarda il foglio, M18 se è dritto. Per ritoccare solo il disegno basta `npm run models -- packs`.
7. Guardala sul ripiano, accanto alle altre della stessa marca e dello stesso reparto: da 12 metri si riconoscono la forma e il colore, da 5 si leggono la marca e il nome, in italiano e in inglese, davanti e dietro.

Prima di fare una serie si provano insieme una bottiglia, una scatola e un vasetto (guida 103).

### Aggiungere un movimento

1. Guarda quanto dura quell'azione nelle regole. Aggiungi la riga in `motions.json`: nome, durata naturale, quante volte, contatto, dove può fermarsi, fase. Se serve un campo che non c'è, chiedilo al direttore.
2. In `clips.py` scrivi una funzione che, per un istante fra 0 e 1, dice dove stanno mani, piedi e busto. Gomiti e ginocchia li calcola la libreria.
3. Comincia e finisci nella posizione di `idle`, o di `carry` se si fa con due mani. Se va di continuo, l'ultimo fotogramma è uguale al primo. Se ha un contatto, nell'istante `touch` la mano è sul bersaglio. Per il resto valgono gli istanti della sezione 8.6.
4. Rifai `people` e lancia il controllo: velocità della mano, altezza del contatto, piedi e parte che si ripete li guarda M25. Se la mano corre troppo, prima si toglie la punta di velocità dal gesto; allungarlo tocca le durate delle regole, e passa dal direttore.
5. Guardalo su una persona minuta e su una molto robusta, con la gonna, e con in mano ciò che deve portare. Se chi gioca lo deve riconoscere, guardalo anche a 28 metri, dal lato aperto e da dietro uno scaffale: lì contano la sagoma e da che parte è girato il corpo, non la mano.
6. Prova anche l'interruzione: il gioco può passare ad `idle` o a `walk` in qualunque momento, e nessuna parte del corpo deve attraversare l'arredo (guida 105).

### Aggiungere un capo

1. Modellalo sul corpo medio, ad anelli attorno alle ossa. Ogni anello dice a quali ossa è legato e quanto cresce con la corporatura.
2. Se lascia scoperta la pelle, il capo porta con sé quel pezzo di braccio o di gamba.
3. Spessori di almeno 2,5 cm per ciò che si vede dall'alto.
4. Provalo in `walk`, `take_low` e `sit`, sulle quattro corporature.
5. Aggiungi le voci **in fondo** a `wardrobe.json`, con i colori e l'edizione della fase in corso, e le coppie vietate, se ce ne sono (8.3). Poi `npm run models:check`.

---

## 11. Lo stile scelto

**Manuel l'ha scelto il 25 dicembre 2026, guardando** (AS-11, AS-12). Prima le persone, in tre strade affiancate: ha preso «Giocattolo» (decisione 61). Poi, con quelle persone davanti, arredi, edificio e colori: ha preso «Morbida» (decisione 62). Infine ha guardato il proprietario camminare dentro il gioco, al passo vero di 2,5 metri al secondo: gli va bene.

**Lo stile è un file di numeri**, `art/style.py`, con due tabelle separate: `fixtures` per arredi, confezioni ed edificio, `people` per le persone. Così si ritocca una parte senza spostare l'altra (AS-13).

| Che cosa | Misura |
|---|---|
| Smusso dei pezzi grandi: scocche, assi, zoccoli | 11 mm |
| Smusso dei pezzi piccoli: telai, bordi, maniglie | 6 mm |
| Montanti; assi degli scaffali; assi dentro un frigo | 45, 30 e 22 mm |
| Bordo davanti a un'asse; zoccolo | 55 e 120 mm |

**I colori non sono in quel file.** Quelli di partenza degli arredi stanno in `paint-names.json` (AS-18). Quelli dell'edificio li mette il negozio (AS-16): nei suoi modelli `start` è un nome, come `wall` o `band`. Quelli della merce vengono dal catalogo (sezione 7).

**I campioni** sono lo scaffale 001, il frigo 017, il muro e il proprietario. `kit.py`, `style.py` e le misure di 8.1 non cambiano più (AS-14): ogni modello nuovo si confronta con loro.

---

## 12. Errori già fatti

| Che cosa si vede | Perché | Come si evita |
|---|---|---|
| Schienali chiari quasi neri | Le ombre partivano dal vertice esatto, chiuso dentro un altro pezzo | Sezione 5; regola M10 |
| Metalli neri in Media e Bassa | Il metallo mostra solo i riflessi, e lì non ce ne sono | Regola M9 |
| Arredo sollevato di qualche millimetro | Smusso su una faccia tolta | Dove manca la faccia, niente smusso; regola M2 |
| Sotto le assi di uno scaffale corre un filo scuro e tratteggiato | Lo smusso di sotto: la telecamera lo vede quasi di taglio, più sottile di un pixel | Sotto niente smusso: la scatola di `kit.py` scende dritta fino al bordo ✅ |
| Vasetti e bottiglie con il bordo a spigoli | Dodici lati bastano su un ripiano, non quando la confezione riempie un riquadro del tablet | I triangoli vanno nei lati: niente fondo, e il bordo di un coperchio è un giro solo ✅ |
| Etichette capovolte | L'origine delle coordinate nel `.glb` è in alto a sinistra | Non ribaltare: è già come nel disegno |
| Il gioco non trova un'anta | three.js toglie i punti dai nomi | Regola M5 |
| L'anta gira sull'asse sbagliato | I dati aggiunti restano negli assi di Blender | Scriverli già negli assi del gioco |
| Il carrello sfarfalla da lontano | Fili più sottili di un pixel | Pareti piene; niente sotto i 2,5 cm |
| I capelli bucano il viso, da lontano | Pochi triangoli e forme quasi sovrapposte | Almeno 1,5 cm fra i due strati |
| Maniche a punta | Troppi pochi anelli vicino alla spalla | Almeno due anelli dentro la spalla |
| Il frigo sembra vuoto dall'alto | Vetro disegnato due volte, troppo opaco | Una lastra sola per anta |
| La camminata sembra una marcetta | A 2,5 metri al secondo, un ciclo da un metro fa cinque passi al secondo | Un metro e mezzo per ciclo |
| La punta della scarpa entra di 4 cm nel pavimento | La caviglia si alzava meno di quanto girava il piede, e il controllo guardava la caviglia | La scarpa gira sulla punta o sul tallone; si misura la suola |
| Sul bordo di un muro abbassato ci sono strisce colorate | Uno spigolo tondo sopra il taglio: schiacciato, ha facce che non guardano né in su né di lato | Sopra 0,9 m solo facce verticali, o smussi piani a 45 gradi (sezione 2) |
| Da lontano, una punta scende dall'ascella fino al fianco | Il raggio che cerca l'ascella restava dentro il busto, largo quasi come le spalle, e usciva solo dall'orlo | Si piega in fuori finché esce sotto il braccio; se ne accorge M16 |
| Fra due pezzi di muro si vede la giuntura | Il davanzale faceva ombra sugli spigoli del suo pezzo, e il muro accanto non lo sapeva | L'ombra delle pareti è quella del muro pieno, per tutti (sezione 2) |
| Il gesto ripetuto fa un salto | Si ripeteva la parte fra 0,30 e 0,72, con la persona in due punti lontani 28 cm | Fra due istanti con la stessa posa; il controllo le confronta (M25) |
| La mano si ferma a mezz'aria | Il movimento dichiarava 0,35 m, ma il braccio non ci arrivava e si fermava a 0,58 | Regola M19: conta dove arriva il palmo, non il numero scritto |
| Il gesto sembra uno scatto | La durata era stata scelta senza guardare le regole: pagare durava 1,6 secondi, la regola ne dà uno | Prima la regola, poi il gesto (8.6) |
| La mano davanti al frigo va a 7 metri al secondo | Il gesto era stato provato solo fermo, un'immagine alla volta | Si misura la strada del palmo fra una posa e l'altra: regola M25 |
| Nella presa bassa il risvolto dei pantaloni si stacca dalla scarpa | Il piede dietro restava a terra, e la caviglia si piegava di oltre 90 gradi | Avanti tutti e due i piedi, e ci si accuccia (8.5) |
| Nell'ombra di una persona ci sono puntini chiari | Il capo era aperto sotto il cappuccio, all'orlo o al polso, e il sole ci passava | Ogni capo è chiuso anche dove non si vede (8.2): regola M32 |
| A chi si accuccia la coscia esce dalla gonna o dal cappotto | La stoffa seguiva la coscia per meno di metà | Davanti e di fianco la segue quasi del tutto, dietro resta appesa (`hang`, 8.2): regola M33 |
| L'ombra di un cubo, di un ripiano o di una ruota è vuota in mezzo | La faccia di sotto, o quella di dentro, era stata saltata perché dall'alto non si vede | Si saltano solo le facce che poggiano a terra: regola M32 |
| La busta dondola come un bastone | Seguiva anche il giro della mano | Il quarto numero del vertice a 1: si sposta con il palmo e resta dritta (3.4) |
| Quando la telecamera si allontana sparisce una maniglia colorata | La forma da lontano teneva solo la sagoma | Regola M26 |
| Le assi non ci stanno in altezza | Ogni ripiano era largo una casella, o quanto tutto l'arredo | La terza strada di 3.2: uno accanto all'altro |
| L'anta passa attraverso chi la apre | Da fermi, al centro della casella, si è dentro il suo giro | I movimenti `door_…`, con il passo indietro |
| Una persona cambia vestiti dopo un aggiornamento | Una coppia vietata nuova valeva anche per chi c'era già | Anche le coppie hanno la loro edizione (8.3) |
| Le lettere dell'insegna escono magre | Di un carattere variabile Blender prende il peso normale | Un file per ogni peso (sezione 2) |
| Da dietro si guarda dentro il frigo | La schiena era stata saltata: «tanto sta contro un muro» | Regola M21 |
| «1 kg» finisce sulla piega del sacchetto | Il riquadro della scritta arrivava al bordo del foglio | Le scritte piccole stanno lontane da pieghe e saldature; dopo ogni ritocco si riguarda la confezione sul ripiano |
| Un prodotto alto 40 cm risulta adatto a uno spazio di 33 | Il conto dei pezzi partiva da «almeno uno» (`max(1, …)`) | Se il conto non torna deve dire «non ci sta» |

---

## 13. Le pagine della guida

| Pagina | Dove sta qui |
|---|---|
| 4 | Insegna, lettere e simboli: sezione 2 |
| 16, 22 | Pezzi dell'edificio: sezione 2 |
| 20, 21 | Vetrine dei freschi: sezione 7. Tutto arriva già pronto (decisione 35) |
| 24, 102 | Frigo 017: sezioni 1, 3, 9, ricetta dell'arredo |
| 25, 26 | Finiture e parti colorabili: sezione 4 |
| 27, 28 | Divise: 8.4. Il menu degli armadietti è nel cap. 8. |
| 32, 46 | Bagno: sezione 3 |
| 40 | Ingombranti: la scatola nella sezione 7, i gesti in 8.6. Li porta via il cliente (decisione 52) |
| 41 | Busta di una spesa abbandonata: 8.2 |
| 79 | Come si riconosce un ladro: 8.2 (decisione 54) |
| 99, 100 | Prima il negozio di prova, poi le famiglie: sezioni 9 e 11, e `PIANO.md` |
| 101 | Elenco di ciò che serve: sezione 2. Interfaccia e suoni sono di altre officine. |
| 103 | Confezioni: sezione 7 e ricetta. Inkscape e GIMP non servono: le etichette le disegna il gioco. |
| 104 | Guardaroba: 8.2 e 8.3 |
| 105 | Movimenti: 8.5 e 8.6 |
| 106 | Scala, origine, cartelle, stesso commit: sezioni 2 e 3 |
