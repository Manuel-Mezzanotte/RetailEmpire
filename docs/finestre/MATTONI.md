# I mattoni delle finestre

**I pezzi con cui si montano tutte le finestre** nello stile «Giocattolo a tessere» ([STILE-E.md](STILE-E.md), decisione 85). Se una tavola chiede qualcosa che qui non c'è, si chiede al direttore: non se ne inventa un altro.

- **Vederli:** `npm run dev`, poi `/dev/ui`. Ci sono tutti, in ogni stato. Con `?window=card`, `sale`, `pick`, `order`, `build` ci sono cinque finestre intere montate solo con loro, da mettere accanto alla tavola; il loro codice, in `src/app/dev/ui/windows.tsx`, è l'esempio più completo.
- **Dove stanno:** `src/ui/parts/`, `src/ui/tablet/grid.tsx`, `src/ui/game/miniature.tsx`. Colori, spessori e misure stanno solo in `src/ui/theme.css`.
- **Le varianti dello spazio** sono due: `low:` se la finestra è alta meno di 700, `narrow:` se è larga meno di 1300. *Perché due:* a 1152 × 620 valgono insieme, ma una finestra larga e bassa deve stringere solo le altezze. Una terza, `middling:`, vale fra 700 e 760 di altezza, e serve solo alle tessere dei cataloghi: a 1280 × 720 l'ultima fila finiva giusto in fondo, e l'elenco sembrava finito (SC-72). Una quarta, `short:`, vale sotto 890 di altezza e serve alle pagine più alte: quelle d'ingresso e quella di un prodotto. Se più d'una vale insieme vince la più bassa: `low:`, poi `middling:`, poi `short:`.

## I contenitori

| Pezzo | Quando | Una riga |
|---|---|---|
| `Card` | Una finestrella sopra il negozio. Dentro ha sei colonne: di suo una tessera le prende tutte. `about`: una riga piccola sotto il nome. `still`: le tessere stanno ferme una sotto l'altra, e scorre solo lo `Scroller` messo fra loro | `<Card name="Scarico" onFind={…} onClose={…} bottom={<Choices wide … />}>` |
| `Card width` | `notices` è larga 470, `opening` 560, senza 432 | `<Card width="opening" beside={<span>Aperto 12 ore</span>} …>` |
| `Card head` | Al posto della riga del titolo, ✕ compresa: il cartello «Chiuso» degli orari, «‹ Settimana». `name` resta, e si sente e basta | `<Card width="opening" name={…} head={<Sign … />}>` |
| `Tablet` | La pagina grande, con la tenda. Nell'angolo c'è l'icona del gioco, la busta-corona. Le pagine o le categorie vanno in `pages`; senza, si legge il nome | `<Tablet pages={<Tabs … />} …>` |
| `Catalog` | Le tessere di un catalogo, che scorre dentro la pagina: `build`, `order`, `wide`, `half`, `racks` dicono quante colonne | `<Catalog columns="order">{tiles}</Catalog>` |
| `CatalogTitle` | Il nome di un reparto in mezzo al catalogo. Se deve restare in cima mentre si scorre il suo reparto, come in Ordina, il catalogo è `CatalogGroups` | `<CatalogGroups columns="order" groups={[{ id, name: 'Banco frigo', tiles }]} />` |
| `Scroller` | Ogni altra cosa che scorre. Vuole un genitore `flex` con un'altezza | `<Scroller point={point}>…</Scroller>` |

Due tessere affiancate in una `Card`: `className="col-span-3"`; tre: `"col-span-2"`.

## Le tessere

| Pezzo | Quando | Una riga |
|---|---|---|
| `Tile` | Si legge e basta: spessa 3 | `<Tile className="p-2">…</Tile>` |
| `Tile money` | Soldi che entrano, escono, vendite mancate: cambia il colore dello spessore | `<Tile money="gain">…</Tile>` |
| `TileButton` | Si preme: spessa 6. `chosen` la fa gialla e abbassata, `why` la spegne | `<TileButton chosen={isOn} onClick={…}>…</TileButton>` |
| `EmptySpot` | Un posto vuoto da riempire, tratteggiato | `<EmptySpot onClick={…}>Metti un prodotto</EmptySpot>` |
| `ActionTile` | Un'azione con l'immagine sopra e il suo segno nell'angolo | `<ActionTile icon={Move} picture={<Cutout model={id} />} onClick={…}>Sposta</ActionTile>` |
| `ProductTile` | Un prodotto fra cui scegliere | `<ProductTile picture={…} name="Riso" note="fino a 20" onClick={…} />` |
| `ModuleTile` | Un modulo o un ripiano: prodotto, quanti, barra | `<ModuleTile picture={…} name="Sale" units={60} holds={125} amount="60 su 125" onClick={…} />` |
| `Corner`, `ChosenMark`, `StepNumber` | Nell'angolo di un'immagine: che cosa succede, la spunta, il numero del passo | `<Picture>…<ChosenMark /></Picture>` |

`as="page"` su `TileButton` si usa quando porta a un'altra pagina: chi legge ad alta voce dice «pagina attuale» e non «premuto».

## I pulsanti

| Pezzo | Quando | Una riga |
|---|---|---|
| `Button tone="main"` | Il principale, blu: **uno solo per finestra** | `<Button tone="main" size="large" wide photo={<Photo of="owner" />} onClick={…}>Rifornisci</Button>` |
| `Button` | Tutti gli altri: tessera bianca | `<Button icon={Plus} onClick={…}>Aggiungi prodotti</Button>` |
| `Button tone="danger"` | Fa perdere qualcosa: scritta rossa, in fondo a destra | `<Button tone="danger" icon={Tag} onClick={…}>Vendi</Button>` |
| `CommandButton` | Un `Button` che dà un comando alle regole: con `main` è blu e lo preme anche Invio | `<CommandButton main wide photo={<Photo of="owner" />} command={…} can={can.restock}>…</CommandButton>` |
| `IconButton` | La sola icona, solo per i segni di AS-138 | `<IconButton icon={X} label={close} onClick={…} />` |
| `Choices`, `Confirm` | «Annulla» e il principale; la conferma prende il posto di ciò che c'era | `<Choices wide other={…} main={…} />` |
| `Quantity` | «−, numero, +»; a 1 il «−» diventa il cestino. `size`: `small`, `normal`, `large`, `huge` | `<Quantity size="large" value={2} unit="48 pezzi" less={…} more={…} />` |
| `Stepper` | Lo stesso con altro in mezzo: un prezzo, un'ora; `size="limit"` per il minimo e il massimo, due nella stessa riga | `<Stepper less={…} more={…}><PriceTag>1,30 €</PriceTag></Stepper>` |
| `Tabs` | Pagine, categorie, reparti (`stack`: l'immagine sopra e il nome sotto; un nome lungo si scrive più stretto), voci in colonna (`list`) | `<Tabs label="Reparti" size="stack" chosen={id} onChoose={…} all={…} />` |
| `Segments` | Una scelta che cambia ciò che si vede, non la pagina | `<Segments size="small" label="Quali avvisi" chosen={id} onChoose={…} all={…} />` |
| `Swatch` | Un colore | `<Swatch color={tint.color} ink={tint.ink} name="Blu" chosen onClick={…} />`; spento, `why="già scelto nell’altra riga"` |
| `SearchField`, `TextField` | Cercare, scrivere. Appena c'è scritto qualcosa `SearchField` mostra da solo la ✕ che la svuota. `most` mostra «20 su 24» | `<TextField alone label="Nome" most={24} value={…} onChange={…} />` |

**Un pulsante spento dice sempre perché** (SC-10): l'unico modo di spegnerlo è `why`. `Button` scrive il motivo accanto da solo. `TileButton`, `ActionTile`, `Swatch`, `Tabs` e «−, +» non hanno posto: il motivo si legge fermando il mouse e lo dice chi legge ad alta voce. Se la tavola lo mostra, lo scrive la finestra.

**Il posto che aspetta ciò che si è scelto** è una `TileButton` con la classe `invites`: gialla come una scelta, ma spessa, perché si deve ancora premere («Metti qui»).

## Le immagini e i segni

| Pezzo | Quando | Una riga |
|---|---|---|
| `Miniature` | Un arredo o un prodotto nel suo riquadro. **Vuole un'altezza** | `<Miniature model="penne" className="h-24" />` |
| `Miniature`, `Cutout` con `crate` | Il collo chiuso di quel prodotto, con la sua etichetta: la finestrella dello scarico | `<Miniature model="rice" crate className="h-20.5" />` |
| `Cutout` | La stessa immagine da sola, dentro un `Picture` o su una mensola | `<Cutout model="rice" className="h-11" />` |
| `Picture` | Il riquadro. `tone`: `plain`, `chosen` dentro un tasto scelto, `gain`, `loss`, `missed`, `you`, `white` sopra il giallo, `floor` (parete e pavimento) dietro chi sta in piedi. **Vuole un'altezza** | `<Picture tone="you" className="h-24">…</Picture>` |
| `Photo` | Le foto del negozio: `truck`, `openTruck` (ritagliato: si vede intero, come `checkout`, `door` e `shelf`), `crates`, `stockroom`, `line`, `sign`, `floor`, `owner`, `basket` e `cart` (il cestino e il carrello pieni, ritagliati). `owner` è il proprietario scelto: lo dice `Avatar`, una volta sola, intorno al negozio | `<Picture className="h-24"><Photo of="truck" /></Picture>` |
| `Customer`, `Owner` | Un cliente dalla vita in su, con il `look` che arriva dalle regole; il proprietario in piedi, `idle`, `carry` o `scan`. Sono immagini pronte in `public/people`: non fanno disegnare niente al negozio. **Vogliono un posto e un'altezza** | `<Picture className="h-33"><Customer look={15} className="bottom-0 aspect-square h-[108%]" /></Picture>` |
| `Shopper` | Un cliente **com'è nel negozio**, con i suoi vestiti e la sua altezza: lo disegna il negozio da `person`. Senza `person` mostra `Customer`. `member`: il suo posto nel gruppo | `<Shopper look={15} person={page.person} height="108%" className="bottom-0" />` |
| `Shelf` | La mensola magenta sotto un prodotto | `<Picture><Shelf /><Cutout … /></Picture>` |
| `FillBar` | Quanto è pieno; `plain` per tutto ciò che non è merce; `well`, `so` e `badly` per come sta una persona. `marks`: le tacche del minimo e del massimo di una scorta | `<FillBar value={44} of={80} marks={[16, 64]} />` |
| `WaitingCount` | Quante decisioni aspettano dietro un pulsante (SC-33). Si dà a `BarButton` e alle sezioni di `Tablet` con `waiting`, che mettono anche le parole | `<BarButton waiting={{ count: 3, words: '3 prodotti da riordinare' }} …>` |
| `Amount` | Una cifra di soldi con segno e colore; lo zero è normale | `<Amount cents={11780} />` |
| `PriceTag`, `Badge` | Il prezzo di vendita; un numero accanto a un nome | `<PriceTag>1,30 €</PriceTag>` |
| `NoticeMark` | Il segno di un avviso; `corner` lo mette nell'angolo | `<NoticeMark level="urgent" corner />` |
| `ShortName` | Un nome su una riga: se è lungo si scrive più stretto | `<ShortName>Latte senza lattosio</ShortName>` |
| `Empty` | Una pagina senza niente, con il pulsante per cominciare | `<Empty action={…}>Nessun ordine inviato.</Empty>` |

*Finché l'immagine non c'è* si vede da sola un'icona adatta, dopo 0,15 secondi: `instead` serve solo dove ne va un'altra. Appena entrati nel negozio le miniature di ciò che si può avere si preparano da sole, quindi di solito l'icona non si vede.

*Perché `Miniature` e `Picture` vogliono un'altezza:* l'immagine si misura sul riquadro, quindi il riquadro non può misurarsi sull'immagine. Senza altezza è alto zero.

## Che cosa ricordare

- **Dentro ciò che è scelto i colori cambiano da soli.** `text-muted-foreground`, `text-loss` e `text-urgent` lì diventano quelli scuri: non si scrivono due volte.
- **Il testo secondario** è appena più scuro sul vassoio che su una tessera (AS-28): si scrive sempre `text-muted-foreground`, e il colore giusto lo mette il fondo.
- **Rosso e arancio come testo piccolo vanno su una tessera, non sul vassoio.** Sul fondo del vassoio il rosso ha un contrasto di 3,9 a 1, su bianco 5,1.
- **`strong`** è il grassetto delle tavole, per titoli e cifre che contano.
- **Cifre che cambiano:** hanno già la larghezza fissa ovunque. Se cambia il numero delle cifre, la larghezza del posto la dà la finestra.

## Ciò che non è un mattone

Linea del giorno, giorni e fasce degli orari, nastro del carrello, scontrino, cursori dei suoni, linea del saldo e segni «−» e «=» del Conto **servono a una finestra sola**: li fa chi ha quella finestra, nel suo file, con i colori del tema (`hours`, `awning`, `tag`).

## I nomi di prima

`useGridPage`, `GridPager`, `Grid`, `Box`, `tone="final"`, i colori `primary`, `final`, `bar-*` e la classe `on-bar` ci sono ancora perché le finestre vecchie si vedano mentre si rifanno. In una finestra nuova non si usano; quando non li usa più nessuno si tolgono.
