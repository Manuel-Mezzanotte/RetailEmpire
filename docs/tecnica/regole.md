# Le regole: il motore del negozio

Per chi scrive `src/rules/` e `src/runtime/`, e per chi le prova. **Che cosa** succede lo dicono i capitoli. Qui c'è **come** farlo succedere sempre allo stesso modo, in fretta, senza perdere un pezzo né un centesimo.

✅ vuol dire provato con il prototipo, dal 23 al 25 dicembre 2026: i numeri sono in [TECNICA.md](../TECNICA.md), 15. 💡 è una scelta nostra, ❓ è da provare.

---

## 1. La porta

Le altre parti vedono solo queste funzioni:

```ts
// src/rules/index.ts
createGame(choices: NewGame): State                  // una partita nuova (PA-18…28); che cosa sorteggia subito è nella sezione 2
apply(state, command: Command): Reply                // una mossa: tutta o niente
advance(state, until: Time): void                    // porta avanti il negozio fino a quell'istante compreso
takeFrame(state, spare?): Omit<Frame, 'step' | 'pace'>   // le novità per la vista, e le azzera; spare: un blocco vuoto da riempire
snapshot(state): Omit<Snapshot, 'step' | 'pace'>     // tutto, per la vista
readPage(state, request: PageRequest): PageBase | null   // una pagina del tablet; null se la cosa non c'è più
pack(state): SavedGame; unpack(saved): State         // per i salvataggi; se una partita non si apre, CannotOpen dice perché
pageOf(saved): PageState | null                      // da dove si guardava quando si è salvato; null se manca o è rovinato
summaryOf(state): Omit<SlotSummary, 'build'>         // ciò che si legge su uno slot (PA-87)
fingerprint(state): string                           // otto lettere e cifre: due stati uguali danno la stessa
check(state): Problem[]                              // i controlli della sezione 12
checkAccounts(state): Problem[]                      // solo i conti della merce e dei soldi, per il gioco online
```

- **`advance` fa suonare tutte le sveglie fino a `until` compreso. Se `until` è l'istante di adesso non fa niente:** le sveglie messe da un comando suonano al passo dopo. *Perché:* due ordini dati in pausa arrivano tutti e due prima di ogni sveglia, e rifacendo le stesse mosse (sezione 11) deve succedere lo stesso. ✅ Altrimenti la partita rifatta è un'altra.
- **Le novità che aspettano `takeFrame` stanno accanto allo stato, non dentro:** non si salvano e non contano nell'impronta. *Perché:* una partita guardata e una saltata devono essere uguali.
- **`step`, `pace` e la versione del gioco li aggiunge il processo** (`src/runtime/`). *Perché:* le regole non sanno quanti messaggi sono partiti, quanto è veloce il computer e chi le ha costruite.
- **`snapshot` guarda e basta:** le novità che aspettano restano lì. Chi manda uno stato completo prima le butta con `takeFrame`, altrimenti la vista le riceverebbe due volte.
- **La pausa del giocatore sta accanto allo stato, non dentro.** `time.pause` cambia solo quella, e a fermarsi è chi chiama `advance`. *Perché:* una partita si apre sempre in pausa (PA-48), quindi non c'è niente da salvare, e con o senza pausa l'impronta è la stessa.

Una porta a parte, `src/rules/placement/`, risponde alle domande che si fanno prima del clic (sezione 7): è l'unica che anche il Negozio 3D può usare.

```
src/rules/
  index.ts  game.ts  state.ts  check.ts
  time/        orologio, calendario, sveglie       people/     proprietario, clienti, dipendenti
  numbers/     arrotondamenti, percentuali          tasks/      incarichi
  commands/    una mossa per file                   growth/     XP, livelli, albero, deleghe
  plan/        caselle, stanze, strade              notices/    avvisi
  placement/   il controllo della posa, il piazzale pages/      le pagine del tablet
  walk/        camminare e folla                    goods/      merce, ordini, ripiani
  money/       registro, conto, prestiti            saves/      scrivere, rileggere, convertire
  hours/       l'orario, aprire e chiudere          checkout/   la fila, la cassa
```

**Qui dentro non esistono** la pagina, la rete, l'orologio del computer, i numeri a caso, i testi. Tutto arriva come dato: la partita, il catalogo, i comandi, l'istante a cui arrivare.

---

## 2. Il tempo

### Sempre numeri interi

| Che cosa | Unità |
|---|---|
| 1 minuto di gioco (1 secondo vero) | 1.000 |
| Un passo delle regole (un decimo di secondo vero) | 100 |
| Una casella al passo del proprietario (2,5 al minuto) | 400 |
| Un'ora | 60.000 |
| Un giorno | 1.440.000 |

*Perché interi:* sommando diecimila volte 0,1 non si ottiene 1.000, e due computer possono sbagliare in modo diverso. **Una durata si arrotonda una volta sola, quando nasce**, con `minutes(1.5)`. Le durate di un gesto si sommano già intere (ME-63).

### Le sveglie

**Niente si controlla di continuo.** Ogni cosa che deve succedere ha una sveglia: l'istante e un numero d'ordine, preso da un contatore della partita. Si eseguono in ordine di istante; se sono pari, in ordine di numero.

- **Una persona ha una sveglia sola**, scritta su di lei: `wake` e `order`. Ciò che sta facendo dice che cosa succede quando suona. Se le si mette una sveglia nuova, quella vecchia ha un numero diverso e si salta.
- **Una sagoma ha la sua: quando arriva il pacco** (CO-55, CO-56). Sul pacco e sull'arredo montato è `null`. Due pacchi attesi nello stesso istante arrivano quindi nell'ordine in cui sono stati comprati.
- **Una consegna ha la sua: il minuto in cui arriva** (ME-34). Dopo che ha suonato è `null`: se la consegna è ancora lì, una parte della merce aspetta sul camion (ME-35). **Il camion ne ha una alla volta:** quando parte, quando lascia lo scarico, quando è uscito dalla strada ([negozio-3d.md](negozio-3d.md), 4.5).
- **Il negozio ne ha una sola:** il prossimo inizio di fascia se è chiuso, la prossima fine se è aperto (PA-61). Non ce l'ha prima del primo «Apri ora» (PA-60), né quando non c'è una prossima fascia (PA-63). Ciò che aspetta senza un'ora si guarda dopo ogni sveglia e dopo ogni mossa: che arrivi una cassa pronta con le buste (PA-64, PA-127), o che esca l'ultimo cliente (PA-67).
- **La coda non si salva.** Si ricostruisce dalle sveglie scritte su persone, consegne, camion, pacchi e negozio. ✅ Una giornata salvata e riaperta 149 volte finisce identica.
- *Perché sveglie e non un giro su tutti a ogni passo:* con 400 clienti a ogni passo se ne muovono circa 50. È il motivo per cui un passo costa 0,2 millesimi di secondo.

**Il passo è solo un pacchetto.** Ogni cosa succede al suo istante esatto, anche fra un passo e l'altro. Quindi andare avanti di 12 ore in un colpo solo, o in 7.200 passi, dà la stessa partita. ✅ È ciò che rende giusto il salto (PA-80).

### Chi fa scorrere il tempo

`src/runtime/loop.ts`, il solo che guarda l'orologio del computer.

- Dieci volte al secondo porta le regole avanti di 100. Se è in ritardo recupera al massimo 5 passi per volta. Il resto si lascia perdere: il negozio rallenta e nessun minuto si salta (PA-41).
- Nel messaggio alla vista scrive il **ritmo**: tempo di gioco fatto diviso tempo vero passato, nell'ultimo secondo.
- Se si cambia scheda o applicazione si ferma. Al ritorno il tempo passato fuori non conta (PA-46).

### Che cosa succede a mezzanotte, in ordine

È una sveglia sola, che fa queste cose una dopo l'altra. 💡 *Perché un ordine scritto:* se le utenze si pagassero dopo aver chiuso il conto, finirebbero nel giorno sbagliato.

1. Utenze e detergenti del giorno che finisce (SO-21).
2. L'umore della squadra (SQ-79).
3. Il conto del giorno si chiude: totali, riepilogo, avviso (SO-34, CL-136).
4. Gli XP della giornata in utile (SV-04), poi la tappa (SV-125).
5. Se è domenica, i turni della settimana nuova (SQ-42), tranne nei giorni già preparati (SQ-178). Quelli di una postazione sostituita si ricopiano sulla nuova (CO-134).
6. Si tolgono le righe troppo vecchie ([salvataggi.md](salvataggi.md), 1).
7. Comincia il giorno nuovo: i pezzi venduti «oggi» tornano a zero (ME-09), famiglie appena aperte (SV-24), attrattiva (CL-28), chi vorrebbe venire (CL-13). Se il negozio è aperto, anche le liste della spesa.

Il lunedì alle 09:00 l'ordine è paghe, tasse, rate (SQ-89).

**Una partita nuova comincia alle 07:00 del giorno 1** (PA-28), e una mezzanotte prima non c'è stata. Chi vorrebbe venire quel giorno lo decide quindi subito `createGame`, con la stessa funzione del punto 7 (CL-13). L'attrattiva invece aspetta il primo «Apri ora» (CL-28), e le liste la prima apertura, come ogni giorno (CL-39). Chi sarebbe venuto prima delle 07:00 ha già trovato chiuso: conta solo per CL-17.

---

## 3. Lo stato

**Un oggetto solo, fatto di cose semplici:** numeri interi, testi, vero o falso, `null`, elenchi, oggetti. Tutto ciò che c'è dentro si salva; tutto ciò che serve a continuare la partita c'è dentro.

| Parte | Che cosa tiene |
|---|---|
| `seed`, `now`, `nextId`, `nextOrder` | Seme, istante, i due contatori |
| `shop` | Nome, simbolo, colori, insegna, difficoltà. L'orario, e se vale già (PA-60). Se è aperto, in chiusura o chiuso; da quando è aperto, o da quando ha smesso di esserlo (CL-17); se lo ha deciso il giocatore (PA-66); se una fascia è cominciata ma manca ancora una cassa, o le buste (PA-64, PA-127) |
| `plan` | Terreni, stanze, piani; ogni pezzo di struttura e quanto è costato (CO-35); le tinte di pavimenti e muri |
| `furniture` | Posto, stato, ripiani, soglie, quanto è costato; di un pacco, quanto è già montato, in minuti di chi lavora al 100% (CO-62) |
| `deliveries`, `dock`, `truck` | Le consegne: di quale ordine, quando arrivano, che cosa resta da scaricare. I sei posti dello scarico. Che cosa sta facendo il camion, da quando, e che cosa ha portato |
| `people` | Tutti quelli che sono nel lotto adesso: proprietario, clienti, dipendenti. Dalla fase 3 anche chi è sul marciapiede lì davanti: un ladro, e chi lo insegue. Che cosa si salva di chi cammina è nella sezione 9; di chi lavora ci sono anche il gesto che sta facendo (sezione 10) e, di ogni pezzo che ha in mano, da dove l'ha preso (ME-07). Di un cliente c'è la sua visita: la lista e com'è andata finora, ciò che ha preso e a che prezzo, il ripiano a cui va e il posto che ha prenotato lì davanti (CL-143) |
| `visits` | Chi deve ancora arrivare. La sua sveglia è l'arrivo del prossimo, solo a negozio aperto. `photo`, la fotografia del giorno (CL-39): i prodotti che i clienti chiedono, e quelli che avevano un ripiano in sala alla prima apertura. `late`, chi ha trovato chiuso e viene nella prima mezz'ora, a che minuto (CL-17). `inside`, i numeri di chi a mezzanotte era ancora nel lotto (CL-13). Chi vorrebbe venire, e con che lista, non si salva: lo ridà il seme (CL-14) |
| `lines` | Di ogni cassa con qualcuno in fila, o che ci sta andando: chi aspetta, dal primo e da quando, e chi è ancora per strada (CL-90, CL-143). In che casella sta ognuno si ricava dalla pianta (sezione 9) |
| `ground` | Ciò che è a terra. Dalla fase 2 le spese abbandonate: dove, che cosa c'è dentro, da quando, e se sono già state raccolte e aspettano solo un posto (CL-101, 104). Dalla fase 3 anche la merce ripresa a un ladro, se non trova posto (SQ-183), e casella per casella i passaggi che sporcano (SQ-123, 124) e i minuti che mancano a una pulizia interrotta (SQ-126), contati al ritmo del 100%: quanto ci mette davvero dipende da chi la finisce (SQ-128) |
| `groups` | Il ricordo di ogni gruppo già venuto |
| `money` | Saldo; i prezzi diversi dal consigliato, uno per prodotto 💡; movimenti, con i pezzi di ogni scontrino e di ogni ordine; di ogni giorno il totale di ogni voce, le righe del suo conto (SO-34), quanti hanno pagato e quanti sono usciti senza comprare, causa per causa; il prestito |
| `growth` | XP, livello, punti; i nodi, con il giorno in cui è stato preso ogni anello (CL-148); la tappa, e a che punto è la prossima (SV-125); le deleghe e, dalla fase 5, la proposta pronta di ognuna, con un segno dopo «Non adesso» (SV-36, SC-113); le famiglie che hanno avuto un ripiano in sala, e da quale giorno (CL-38) |
| `staff`, `shifts`, `tasks` | Squadra, turni, incarichi: che cosa si salva è nella sezione 10 |
| `security` | Dalla fase 3: a che punto sono i due conti dei ladri, e quanti punti aspettano ancora un ladro (sezione 4); il profilo dell'ultimo cliente entrato da solo (SQ-175), quanti clienti sono usciti da ogni porta negli ultimi sette giorni (SQ-144) |
| `notices` | Avvisi: codice, di che cosa parla, i dati della frase, da quando, fino a quando, se è stato letto. Il resto si ricava (sezione 10) |
| `history` | Visite, voti, chi è rimasto a casa, vendite, ore e giorni passati; dalla fase 3 il lavoro di ogni persona, i ladri usciti, uno per uno, e la merce non battuta. Per quanto si tengono è in [salvataggi.md](salvataggi.md), 1 |

**Che cosa si ricava e non si salva mai.** Sta in un oggetto a parte, che si rifà all'apertura.

| Si ricava | Da |
|---|---|
| La coda delle sveglie | `wake` e `order` di ogni cosa |
| Quali caselle sono occupate, prenotate, attese | Posto, meta e attesa di ogni persona |
| Le mappe delle strade | La pianta (sezione 8). **Non** la strada nuova di chi è bloccato: quella è nello stato (sezione 9) |
| Quanta merce c'è di ogni prodotto, e dove | Ripiani, scarico, persone, spese a terra |
| Le icone sopra gli arredi | Ripiani, cartellini, pacchi (sezione 10) |
| Zona e profilo di un gruppo del quartiere; nome, aspetto e carattere | Il suo numero; il seme (sezione 4) |

**Quattro regole**
- **Mai** `Infinity`, `NaN`, `−0` o `undefined`. Un file JSON non li sa scrivere, e tornano diversi. `canonical()`, che scrive lo stato per l'impronta, si ferma e dice dove sono; `pack()` fa lo stesso, e quella partita non si salva. ✅ Nel prototipo un `Infinity` diventava `null` dopo un salvataggio.
- **Gli elenchi sono in ordine di id.** Mai scorrere una `Map`, un `Set` **o un oggetto con chiavi di testo**, come i prezzi o le scorte per prodotto: dopo aver riaperto la partita l'ordine è un altro. ✅ In una prova la giornata cambiava 12 volte su 12. Per cercare vanno bene. Per scorrere i prodotti si usa l'elenco del catalogo, in ordine di `id`. Il controllo dei confini rifiuta `for…in`, e `Object.keys`, `values` ed `entries` senza un `sort` accanto.
- **Chi aspetta una casella** si ritrova ordinato per precedenza, non per ordine di arrivo in un elenco: così l'ordine è lo stesso dopo una riapertura.
- **Il posto (`Slot`) di una persona** è il primo libero più basso. Non è il suo id. Lo stesso vale per gli arredi. I posti stanno accanto allo stato e non si salvano: riaprendo si ridanno in ordine di id. **Un posto lasciato non si ridà nello stesso messaggio**, dal messaggio dopo sì. *Perché:* i tratti dicono solo il posto. Se nello stesso messaggio uno esce e un altro entra al suo posto, la vista non sa di chi sono.

---

## 4. La sorte

**Non c'è un generatore che va avanti: ogni tiro dipende solo da ciò che lo chiede.**

```ts
// src/shared/dice.ts — qui, e non nelle regole, perché la usa anche dress.ts (modelli.md, 8.3)
function mix(h: number, k: number): number {
  k = Math.imul(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593)
  h ^= k; h = (h << 13) | (h >>> 19); return (Math.imul(h, 5) + 0xe6546b64) | 0
}
/** Un intero da 0 a 4 294 967 295, sempre lo stesso per gli stessi numeri. */
export function roll(seed: number, stream: Stream, a = 0, b = 0, c = 0): number {
  let h = seed | 0
  h = mix(h, stream); h = mix(h, a); h = mix(h, b); h = mix(h, c)
  h ^= 16; h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
/** Un intero da 0 a n−1. */
export const pick = (n: number, seed: number, stream: Stream, a?: number, b?: number, c?: number): number =>
  Math.floor((roll(seed, stream, a, b, c) * n) / 4294967296)
/** Da un id del catalogo a un numero. Non cambia mai: cambierebbero tutte le liste della spesa. */
export function textId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = mix(h, id.charCodeAt(i))
  return h
}
```

✅ Un tiro dura 1,4 miliardesimi di secondo; i risultati sono sparsi in modo uniforme; è identico in ogni motore, perché usa solo operazioni fra interi a 32 bit.

*Perché così.* Con un generatore normale, un cliente in più cambia tutti i tiri dopo il suo. Qui il gruppo 7311 il giorno 12 vuole sempre le stesse cose, qualunque cosa succeda nel negozio. È ciò che chiede CL-14, e in più **una regola nuova non sposta i tiri di quelle vecchie**.

Ogni uso ha il suo flusso, un numero che **non cambia e non si riusa**. Nel codice ha un nome, in `STREAM`, accanto a `roll`: `roll(seed, STREAM.maxPrice, …)`. Lì ci sono solo i flussi che si usano già; chi ne usa uno nuovo lo aggiunge, con il numero di questa tabella. *Perché un nome:* un numero scritto a mano in due posti cambia la sorte senza nessun errore. Questi sono i tiri che chiedono i capitoli:

| Che cosa si tira | Flussi | Dipende da | Regole |
|---|---|---|---|
| I vestiti, una parte alla volta. Al posto del seme c'è `look` | 0 | parte, posto nel gruppo | AS-82; [modelli.md](modelli.md), 8.3 |
| Nome; aspetto (`look`) | 1, 2 | gruppo | CL-02, AS-82 |
| Carattere: pazienza, lascia tutto, accetta un simile, compra d'impulso, quanto spesso vota | 3-7 | gruppo | CL-06, 09, 116 |
| Vorrebbe venire? A che minuto? Con che mezzo? In quanti? Con quale soglia? | 10-14 | gruppo, giorno | CL-15, 16, 03, 05, 18 |
| In che minuto della prima mezz'ora, se era chiuso; che cosa fa se piove | 15, 16 | gruppo, giorno | CL-17, 23 |
| Quanti articoli; spesa grande; budget; viene lo stesso, se in sala non c'è niente che gli serve? | 20-23 | gruppo, giorno | CL-05, 40, 42, 49, 145 |
| Di ogni prodotto che i clienti chiedono: oggi gli serve? In che ordine entra nella lista? | 24, 25 | gruppo, giorno, prodotto | CL-144, 43 |
| Di ogni posto della lista: si sceglie fra gli esposti o fra tutti? | 26 | gruppo, giorno, posto | CL-40, 46 |
| Di ogni articolo: quanti pezzi; quanto importa; prezzo massimo | 27-29 | gruppo, giorno, prodotto | CL-47, 48; SO-06 |
| Vota? Chiede aiuto alla cassa? Viene anche se il negozio era vuoto? Va in bagno? | 30-33 | gruppo, giorno | CL-116, 87, 22, 158 |
| Di ogni prodotto che si compra di rado e non ha un ripiano in sala: resta in lista? | 34 | gruppo, giorno, prodotto | CL-156 |
| Un candidato: nome, stelle, contratto, preferenze, mansioni, aspetto | 40-45 | ruolo, numero del candidato | SQ-14, AS-82 |
| In quale punto del suo giro di conto entra un ladro; in quale ne sfugge uno a una guardia | 50, 51 | numero del giro | SQ-132, 184 |

- **Un ladro nasce come un cliente** (SQ-175): nome, aspetto, carattere, budget e lista, con gli stessi flussi. Al posto del gruppo c'è 100.000 più il suo numero. Il profilo è quello dell'ultimo cliente entrato da solo. Il mezzo e in quanti sono, flussi 12 e 13, non li tira: è sempre uno solo, e a piedi. La lista è lunga il doppio (SQ-133), e gli ingombranti si saltano (CL-71). Il passo esce dal profilo, e mani, cestino o carrello dalla lista, come per ogni cliente (CL-05, CL-65). *Perché:* finché è dentro la sua scheda è quella di un cliente qualsiasi (SC-229), e una scheda nata in un altro modo si riconoscerebbe.
- **Di un ladro il numero non basta.** Finché è in giro si salvano anche la lista, il profilo, il budget, se una telecamera l'ha visto prendere un pezzo (SQ-184), da quale porta è uscito e quando, se un varco ha suonato, se una guardia l'ha riconosciuto. *Perché:* sono decisi in quell'istante, e un minuto dopo verrebbero diversi. Riaprendo la partita cambierebbero il passo e la lista, e l'allarme si spegnerebbe (PA-42). Uscito, resta la sua riga ([salvataggi.md](salvataggi.md), 1). Se è uscito a mani vuote ha anche una causa, trovata come per un cliente (CL-97): la sua scheda è quella di chi non ha comprato (SC-229).
- **Solo la pazienza e il budget di un ladro hanno un limite** (SC-229). La pazienza scende come a tutti, ma si ferma all'1%. Il budget è quello che esce a sorte o, se è di più, quanto costa tutta la sua lista quando entra; se poi un prezzo sale, sale quanto basta a coprire ciò che ha preso. 💡 *Perché si decide all'ingresso:* un budget che cresce a ogni pezzo lo tradirebbe.
- **I ladri si contano: a sorte è solo il momento** (SQ-132, SQ-184). Lo fa una funzione sola, in parti su diecimila. Ogni gruppo che entra ne aggiunge a un conto 10.000, meno la parte che tolgono le protezioni di quel momento (SQ-134): con 30 ladri in meno su 100 ne aggiunge 7.000. Un giro è di 400.000, e in ogni giro entra un ladro, nel punto che esce a sorte. Nei primi sette giorni il conto è fermo. Con le guardie è lo stesso: ogni ladro che varca una porta sorvegliata con merce non pagata aggiunge la parte che la guardia non riconosce, 2.000 se ne ferma 80 su 100. Un giro è di 10.000, e in ogni giro ne sfugge uno. **Se uno solo copre il punto di due giri, il secondo vale per chi viene dopo:** senza, a una guardia che ne ferma 70 su 100 ne sfuggirebbero troppo pochi. I conti sono due per tutto il negozio. Di ognuno si salva a che punto è e quanti punti aspettano ancora un ladro: senza, dopo una riapertura ne sfuggirebbero di meno. ✅ Provato con un programma su 300 semi: ridà sempre la tabella di SQ-E24, torna con ogni percentuale di SQ-184, e se le protezioni cambiano di continuo sbaglia al massimo di un ladro. *Perché su diecimila:* anche 88,75 su cento, una guardia da due stelle e mezza con le telecamere, resta un numero intero.
- **Conta la guardia libera** (SQ-144): al lavoro a quella porta, e non già dietro a un altro. Se sono due, quella con più stelle, a parità quella con l'`id` più basso: è lei che corre. Se nessuna è libera la porta è come senza guardia: il conto resta fermo e, se il varco suona, parte l'avviso (SQ-140).
- **Un candidato che non rispetta SQ-13 si salta**, e si prova il numero dopo.
- **Zona e profilo non si tirano:** i gruppi sono numerati seguendo la tabella di CL-08, che dice quanti sono. Così i totali tornano sempre.
- **Nei tiri un prodotto vale per il suo `id`**, trasformato da `textId`, non per la sua riga nel CSV. *Perché:* un prodotto nuovo nel catalogo non deve cambiare la lista di chi non lo compra. `npm run catalog` si ferma se due `id` danno lo stesso numero.
- **Una cosa sola fra tante** si sceglie mettendo in fila i pesi, interi, sempre nello stesso ordine, e tirando un numero fino alla loro somma.
- **Più cose diverse, tutte con la stessa probabilità,** come gli articoli di una lista (CL-43): ognuna ha il suo tiro, si mettono in ordine e si prendono le prime.
- **Un giorno con più visite, o con meno, cambia la soglia e mai il tiro** (CL-15, 24, 146). *Perché:* chi sarebbe venuto comunque resta lo stesso.
- **Mai tirare a sorte ciò che la regola non dice che è a sorte.** Quale cassa, quale strada, chi si sposta: si decide con un confronto, e a parità con un ordine scritto. Gli errori della squadra si contano, persona per persona: chi è al malumore sbaglia ogni ventesimo lavoro (SQ-81).

---

## 5. I calcoli

**I soldi sono centesimi interi.** `share(amount, perMille)` calcola una percentuale e arrotonda al centesimo più vicino, mezzo centesimo in su (SO-01). Si arrotonda alla fine, una volta sola.

**Di `Math` si possono usare solo `floor`, `ceil`, `trunc`, `round`, `abs`, `sign`, `min`, `max` e `imul`**, che sono esatte. Il controllo dei confini rifiuta tutto il resto, e anche `**`, `toFixed`, `toLocaleString`, `localeCompare` e `sort()` senza un confronto. *Perché un elenco di permessi:* `exp`, `sqrt`, `cbrt` e tante altre possono avere l'ultima cifra diversa da un browser all'altro, e in un elenco di divieti prima o poi se ne dimentica una.

**Come si scrivono le formule dei capitoli**

| Regola | Nel capitolo | Nel codice |
|---|---|---|
| SO-08, quanti accettano un prezzo | 1 ÷ (1 + e^x) | Una tabella di mille interi, calcolata all'avvio con un nostro `exp` fatto di sole somme e moltiplicazioni. Il cliente tira un numero da 0 a 999 e la tabella dice fino a quanti millesimi del consigliato arriva. Lo spostamento di SO-09 si somma; alla fine la difficoltà moltiplica tutto (SO-10). ✅ Ridà la tabella di SO-07 con meno di un decimo di punto di scarto |
| CL-41, quanto è lunga la lista | 40% + 60% × √(prodotti ÷ 240) | `400 + isqrt(1500 × prodotti)` parti su mille, al massimo 1.000; `isqrt` è la radice intera di un intero. Sotto i 12 prodotti mai più della loro metà, per eccesso. ✅ Ridà la tabella del capitolo |
| CL-144, se un prodotto serve quel giorno | 2,5 × peso, su cento | `pick(40000, …) < peso`, con il peso in millesimi. ✅ Il latte pesa 39.000 e serve 97,5 volte su cento; un telefono pesa 60, 0,15 volte |
| Energia, umore, soddisfazione | percentuali | parti su mille, intere |
| Ingombro e spazio | 1,25 | centesimi interi: 125 |

---

## 6. Soldi e merce

### Un posto solo che muove i soldi

`pay(state, payment)` scrive una riga del registro e, nello stesso momento, cambia il saldo e il conto del giorno. `kind` è una voce dell'elenco del capitolo 5. Nessun'altra funzione tocca il saldo. **Chi chiama ha già controllato:** qui non si rifiuta più niente.

- **Di uno scontrino e di un ordine si danno i pezzi** (`lines`): quale prodotto, quanti, a quanto l'uno. Uno scontrino dice anche quante buste (`bags`), un ordine quanto è il trasporto (`transport`). Importo, costo dei pezzi (SO-19) e utile (SO-17) li ricava `pay`. *Perché:* così non si può incassare una cifra diversa da ciò che c'è sullo scontrino.
- **I pezzi restano scritti nella riga**, e le buste con loro, a zero. *Perché:* il registro si guarda anche reparto per reparto (SO-29).
- **Il pagamento di un cliente sono tre chiamate nello stesso istante** (CL-92): `moveUnits` fa uscire pezzi e buste, `pay` incassa, `earn(state, 'receipt')` dà gli XP (SV-01). Le fa la cassa. Un controllo confronta i pezzi usciti con quelli degli scontrini (sezione 12).
- **Chi esce senza comprare** si segna nello stesso conto: `gaveUp` con la causa e il prodotto (CL-97), `sentAway` se esce perché si chiude (CL-134). Il giorno è quello in cui esce.

### Un posto solo che muove la merce

`moveUnits(state, { product, units, from, to, by })` è l'unica che sposta un pezzo fra i sette posti di ME-01.

- **I passaggi permessi sono una tabella**, quella di ME-03, copiata in `goods/passages.ts`. Un passaggio che non c'è ferma le regole con un errore: è un difetto del programma, non una mossa sbagliata del giocatore.
- **Le buste di carta passano da qui come il resto** (ME-111): stessi posti, stesse riserve, stessi controlli. Il ripiano di una cassa è un ripiano qualsiasi, che nasce con il loro cartellino (ME-112). Un passaggio solo è soltanto loro, da esposto a dato con la spesa: succede nell'istante dello scontrino. Ciò che parla di prodotti, come le liste dei clienti, i prezzi, `product.missing` e «niente in vendita», non le vede: scorre `PRODUCTS`, e loro stanno in `SUPPLIES`.
- **Il pezzo passa a fine gesto** (ME-04), quando suona la sveglia. Se il gesto si interrompe prima, non è successo niente.
- **Prima di partire si riserva** (ME-06, 07): i pezzi da prendere e il posto dove andranno. Le riserve stanno sull'incarico, nel viaggio che sta facendo, e sui pezzi in mano: finché li ha, il posto da cui sono partiti resta loro. Quanto è già riservato si ricava sommandole (`goods/reserved.ts`). Così non resta mai una riserva dimenticata.
- **La merce di una spesa raccolta torna a posto tutta insieme** (CL-104, fase 2): sui ripiani del suo prodotto che hanno posto, nell'ordine di ME-57 contando la strada da dov'è la merce, poi in magazzino, poi allo scarico. I posti già riservati non si toccano. Dalla fase 3 la stessa funzione serve quando un ladro è preso (SQ-183).
- **Ciò che non ci sta resta a terra, in una busta, e torna da solo** appena si libera un posto: quando un pezzo esce da un ripiano, da un modulo o dallo scarico, quando si lascia una riserva, o quando cambia un arredo o il suo prodotto. Fra più buste comincia la più vecchia. **Non è un lavoro per nessuno.** *Perché:* se lo fosse, uno scaffalista la raccoglierebbe di continuo, senza sapere dove metterla (SQ-103). La merce di un ladro sta sulla casella libera più vicina alla porta da cui è uscito, dentro, con l'ordine di CO-124.
- **Quanto è costato un pezzo lo dice il catalogo** (SO-19). I pezzi di un prodotto sono tutti uguali (ME-08), quindi accanto alla merce non si salva nessun costo.
- **In quale modulo entra la merce lo dice una funzione sola,** `stow` (ME-40…43): guarda e basta, e risponde con i movimenti da fare e con quanti pezzi restano senza posto. La usano chi vende un arredo (CO-72, CO-73), la consegna e chi riporta indietro. *Perché prima guarda:* una vendita o parte tutta o non parte, e il tablet scrive prima dove andrà la merce. I suoi due passi servono anche da soli: `boardOf` dà una copia dei posti com'è adesso, `settle` la riempie. *Perché:* per sapere se un ordine ci starà si riempie la stessa copia più volte, una consegna dopo l'altra (ME-31). «Più in basso a sinistra» vuol dire: prima i moduli più bassi e, alla stessa altezza, da sinistra; quante colonne ha un arredo si ricava come in [modelli.md](modelli.md), 3.2.
- **Un ordine diventa una o più consegne** appena è pagato (ME-27): una per ogni ora di arrivo, in `goods/arrivals.ts`. L'ora è a minuti interi, per difetto. *Perché:* è quella che si legge nel conto alla rovescia (ME-34), e due consegne «nello stesso minuto» (ME-36) arrivano nello stesso istante. Dell'ordine resta solo la riga del registro (SO-29).
- **Se un ordine ci sta lo dice `planOrder`** (`goods/order.ts`): nella copia dei posti fa arrivare le consegne in viaggio e quelle nuove, dalla prima (ME-31). L'ordine si rifiuta se un suo pezzo resta fuori, o se resta fuori un pezzo in viaggio che senza di lui ci stava. Ciò che è già fermo sul camion non è colpa sua. Se non ci sta, per ogni prodotto si cerca quanti colli al massimo ci stanno dimezzando ogni volta la distanza fra un numero che va bene e uno che non va (ME-32). Se di buste non ce n'è, si comincia tenendone un collo. *Da costruire* (ME-113): in quel caso un ordine del solo collo di buste passa sempre, senza guardare né il posto né i soldi, e allo scarico c'è un posto in più per lui, che anche i controlli della sezione 12 devono ammettere. Ogni prova mette i prodotti nell'ordine del carrello, *perché* è l'ordine in cui scendono dal camion. *Perché non un collo alla volta:* in un magazzino da 1.800 moduli una prova costa un terzo di millesimo, e il carrello si rilegge quattro volte al secondo. ✅ In 6.400 ordini a caso propone sempre ciò che propone il conto fatto un collo alla volta.
- **Il posto per tutto il resto** (ME-33) lo danno due funzioni di `goods/incoming.ts`. `boardAfterArrivals` è la copia dei posti con la merce in viaggio già dentro: serve a chi porta merce in magazzino. `neededAt` riceve la copia come sarebbe dopo un cambiamento, e dice l'ora della prima consegna che così resterebbe senza posto: serve a chi vende un arredo o cambia prodotto a un modulo.
- **Il cartellino di un ripiano, o di un modulo, lo cambia una funzione sola,** `setLabel` (`goods/labels.ts`): subito, e la merce che c'è resta dov'è (ME-42, ME-50). In sala apre anche la famiglia del prodotto (CL-38). Subito dopo `checkTrips` lo dice a chi sta portando della merce: la porta altrove, o la rimette a posto (ME-66).
- **Quando suona, una consegna entra da sola** (ME-36). Ciò che non ci sta resta nella consegna, e conta come «in viaggio» (ME-35). Ci riprova dopo ogni mossa del giocatore, e dopo ogni sveglia che ha liberato un posto: lo segna, in `roomFreed` accanto allo stato, chi toglie un pezzo da un modulo o dallo scarico, chi posa ciò che aveva in mano, chi lascia o cambia un viaggio, e chi finisce di montare un arredo. *Perché non dopo ogni sveglia:* con 400 clienti in giro ne suonano mille al secondo. Se il posto lo libera chi posa ciò che aveva in mano, la merce scende prima che lui decida che cosa fare dopo: così «Rifornisci» continua con quella, e non finisce un attimo prima che arrivi (ME-54).
- **Il camion non decide niente.** `goods/truck.ts` guarda le consegne e lo fa partire in tempo. Una consegna entra al suo minuto dovunque lui sia, e se ne va solo quando è vuoto.
- **I colli** contano solo in viaggio, allo scarico e in magazzino. Un collo aperto resta un collo con meno pezzi.
- **Che cosa va riordinato, e quanti colli, lo dice una funzione sola** (dalla fase 2). Con un modulo assegnato guarda i due numeri del magazzino (ME-67, 70); senza, i suoi ripiani (ME-105). Nella fase 5 la usano anche «Proposta ordine» (SV-79) e l'addetto acquisti (SV-47); dice anche per quali prodotti non c'è posto, e perché (SV-133). *Perché una sola:* i pezzi esposti contano solo nel secondo caso, e chi se ne dimentica ordina la stessa merce due volte. **La prova:** ordinati i colli di ME-71 un prodotto non è più segnato, con o senza un modulo, qualunque siano i due numeri che ME-69 permette. Se il modulo c'è, ci stanno tutti. ✅ Provato con un programma su dieci milioni di casi.

---

## 7. La pianta

- **Il numero di una casella** è `(riga − 1) × 120 + (colonna − 1) + piano × 10.320`. Le tabelle sono elenchi compatti di numeri, uno per casella. Per andare e tornare ci sono due funzioni sole, `cellNumber` e `cellFrom` ([formati.md](formati.md), 1).
- **Le righe sono 86:** le 84 dell'isolato e le due del marciapiede pubblico (CO-10). Lì a piedi si passa sempre e non si costruisce mai. 💡 *Perché già nella fase 1:* dalla 3 un ladro scappa di lì, e allora ogni casella dovrebbe cambiare numero. Un attraversamento sulla strada (CO-88) sta dalla riga 87 in giù, dove le caselle non hanno un numero: nessuno ci cammina, e si guarda solo che non ne copra un altro. *Perché dirlo:* con la formula qui sopra finirebbe sul piano di sopra.
- **I muri stanno sui bordi** (CO-05). Per ogni casella e per ognuno dei quattro lati una tabella dice se si passa, e chi: nessuno, tutti, solo la squadra (CO-13). Un ingresso fa caso a sé: la squadra ci passa, ma non con della merce in mano (CO-12).
- **Due tabelle diverse per «occupato»** (CO-49). Per *posare* conta anche una sagoma pagata. Per *camminare* no, finché non arriva il pacco.
- **Dove si può stare.** All'aperto nei terreni comprati e sul marciapiede pubblico; dentro in ogni stanza. I clienti solo in sala e all'aperto, mai sul passaggio del camion (CO-12). Nessuno sui sei posti dei colli, sotto un arredo o su un posto auto. **Su un terreno non comprato non cammina nessuno.** *Perché:* non è del giocatore. Altrimenti il proprietario prenderebbe scorciatoie nel prato dei vicini, e un ladro non scapperebbe dal marciapiede, come vuole CO-10.
- **Ciò che c'è già sul piazzale sono arredi come gli altri**, pronti e pagati 0 €: il marciapiede e il vialetto uno per casella (272), i quattro posti auto (260), con il davanti a sud. *Perché:* dalla fase 2 si tolgono e si spostano come quelli comprati, senza un caso a parte, e ciò che c'era all'inizio rende 0 € (CO-35).
- **La pianta ricavata è un oggetto solo.** A ogni posa, arrivo, spostamento, vendita o lavoro si butta (`planChanged`) e si rifà la prima volta che serve. Dipingere no. Ciò che si ricava dalla pianta, come le mappe delle strade, sta attaccato a lei e si butta insieme. *Perché non confrontare le piante:* in AI Giants quel confronto costa un quarto del tempo di ogni minuto.

### Prima del clic: `rules/placement`

```ts
// src/rules/placement/index.ts — guardano e basta: non cambiano la partita
checkPlacement(plan, item: { model: CatalogId; moving?: Id }, place, balance): Reason | null       // un arredo o un pezzo del piazzale: CO-54
spaceFor(plan, item: { model: CatalogId; moving?: Id }, place): { cell: Cell; free: boolean }[]   // le caselle da lasciare libere davanti ai suoi lati, e quali lo sono: CO-47
checkWall(plan, item: { piece: CatalogId; moving?: Edge }, edge, balance): Reason | null           // un pezzo di muro: CO-80
wallWork(plan, item, edge): { covers: WallPiece[]; price: Cents; back: Cents; edges: WallPiece[] } | Reason   // che cosa copre, quanto costa, quanto torna: si legge prima del clic (CO-128)
planFrom(all: Snapshot): PlanCopy             // la copia della pianta che tiene la vista
applyToPlan(plan: PlanCopy, change: Change): void   // la aggiorna, un cambiamento alla volta
yardOf(plan): Yard                            // corsie unite e posti collegati (sezione 8), dalla fase 2
seenFrom(plan, item: { model: CatalogId; reach: number | null }, place): { cells: Cell[]; furniture: Id[] }   // che cosa vede una telecamera o uno specchio: SQ-135, dalla fase 3
```

Alla sagoma che si muove e al comando che conferma risponde **la stessa funzione**. *Perché:* una sagoma verde che poi viene rifiutata è il difetto più fastidioso che ci sia.

- **Segue i 14 controlli di CO-54, nell'ordine**, e si ferma al primo che non va. L'ultimo sono i soldi: per questo vuole il saldo.
- **Con `moving` si sposta** (CO-65): le caselle di quella cosa contano come libere, e i soldi non si guardano.
- **Nei motivi, l'arredo che si ha in mano ha l'id 0** e il numero che prenderebbe (CO-123): non è ancora nato. Se il guaio riguarda più arredi lui viene per ultimo, perché è l'ultimo comprato.
- **Lo spazio davanti si dipinge con `spaceFor`** (CO-47): dà ogni casella che serve libera ai clienti o alla squadra, e se lo è. Ha lo stesso conto del controllo 9, quindi se quello rifiuta l'arredo che si ha in mano ce n'è almeno una occupata. Di ciò che si usa da tutti i lati dà solo i lati liberi, o tutti e quattro se non ce n'è nessuno. 💡
- **Le vie da non chiudere** (CO-51) si controllano spargendosi dalle entrate su tutte le caselle raggiungibili, come se l'arredo ci fosse già. ✅ Su un piano costa 0,04 ms, nel caso peggiore 0,5: si può rifare a ogni casella che il puntatore attraversa.
- **Quale via si chiude, in quest'ordine:** gli arredi a cui qualcuno fra clienti, squadra e merce non arriva più, poi gli ingressi (`entrance`), poi il retro (`dock`). Un posto auto si nomina solo se dalla strada si arriva ancora agli ingressi: altrimenti il guaio è la strada. 💡
- **Nella fase 1 si va e si torna per la stessa via:** se da un ingresso si arriva a un arredo, da lì si arriva anche a una cassa e all'uscita. Dalla fase 2 il ritorno va guardato a parte, per le corsie a senso unico delle auto. 💡
- **Un pezzo di muro si controlla in quest'ordine:** è su un muro esterno, ci sta tutto dritto, lì non ce n'è già uno uguale, resta un ingresso; poi le righe 7, 9 e 10 di CO-54 sulla pianta come sarebbe dopo; per ultimi i soldi, e la metà di ciò che copre entra per prima (CO-128). Se si sposta, dove stava il muro si richiude prima di guardare. 💡
- **La vista tiene una sua copia della pianta:** nasce dallo stato completo con `planFrom` e segue i messaggi con `applyToPlan`. Fra il verde e il clic può cambiare qualcosa: per questo il comando ricontrolla.
- **Che cosa vedono telecamere e specchi lo dice solo `seenFrom`** (dalla fase 3): le caselle della zona che nessuna parete nasconde, e gli arredi con merce che hanno lì almeno una casella da cui i clienti prendono (SQ-135). `reach` è il lato della zona, 5, 7, 13 o 19 caselle; `null` vuol dire tutto il piano (SQ-145). La usano la sagoma (SC-40, AS-101), la scheda (SC-59), il conto dei ladri e la guardia (SQ-134, SQ-184). *Perché una sola:* il numero letto mentre si posa deve essere quello che poi conta. 💡 Una casella si vede se la linea dritta fra i due centri non attraversa un muro, un divisorio, una porta o una parete di vetro. Un muretto non conta, perché telecamere e specchi stanno in alto. Se la linea passa da uno spigolo, basta che sia libera una delle due vie intorno.
- **Chi resta sotto o chiuso si sposta dentro `planChanged`** (CO-50, CO-124), quindi a ogni posa, arrivo, spostamento, vendita o lavoro, senza che chi lo fa debba ricordarsene; dalla fase 2 anche le spese a terra. Poi tutti ricalcolano la strada (CO-53). Per le regole chi è spostato è già arrivato: la casella è quella nuova da subito, e per un terzo di secondo la sua sveglia è la fine del gesto. ⚠️ Prende quindi il posto di quella che aveva: chi stava facendo altro lì, per esempio prendere un prodotto, quando suona decide da capo.
- Una spesa a terra non occupa la casella, né per chi posa né per chi cammina (CO-06, CL-102). Però ogni casella ne tiene una sola: la seconda va sulla più vicina che non ne ha, con lo stesso ordine. 💡 *Perché:* di due una sull'altra se ne potrebbe cliccare una sola.

---

## 8. Le strade

**Una mappa delle distanze per ogni meta**, non una strada per ogni persona. Si parte dalla meta e ci si allarga all'indietro: ogni casella sa quanti passi mancano e da che parte andare. Chi va nello stesso posto usa la stessa mappa.

- **Da che parte andare** tiene già conto di PA-116: a parità di lunghezza vince la strada con meno curve, poi nord, est, sud, ovest. Dipende da come si sta camminando, quindi ogni casella ha cinque risposte: una per ogni direzione da cui si arriva e una per chi è fermo. In tutto 4 byte a casella.
- ✅ 0,05 ms per una mappa di 2.400 caselle. In 327 casi su 327 dà la stessa strada di una ricerca completa.
- **Una mappa può avere più mete:** porta alla più vicina, e fra due uguali decide PA-116. Così si sceglie la casella davanti a un arredo (PA-117) e quella accanto a un clic.
- **Si calcolano quando servono** e si buttano con la pianta. ✅ Dopo una posa con 400 persone in giro il primo passo dura 10-16 ms invece di 0,2.
- **Se ne tengono al massimo mille**, circa 40 MB. Oltre si butta la più vecchia. Non cambia mai il risultato, solo il tempo.
- **Mappe diverse per chi può passare da porte diverse:** i clienti, la squadra, e chi della squadra ha della merce in mano, che non passa mai da un ingresso (CO-12). Conta che cosa ha in mano a ogni passo: chi prende o posa la merce segue da lì in poi l'altra mappa.
- **I clienti girano intorno alle casse** (CL-161): *da costruire*. Vale solo per la mappa dei clienti. Prima conta quante caselle da evitare si attraversano, poi PA-116 com'è. *Perché non un numero di passi in più:* con una penalità di 20, a chi ne deve fare 21 converrebbe ancora passare dietro la cassa.
  - *Come si fa.* Allargandosi dalla meta, una casella da evitare si mette da parte. Quando il resto è finito si riparte da quelle, dalla più vicina alla meta: ogni casella si guarda ancora una volta sola, quindi il tempo non cambia ❓ da misurare. La meta non si mette mai da parte.
  - *Una casella può mandare solo* in una che ha un passo in meno **e** non ha più caselle da evitare davanti. *Perché:* contando solo i passi, accanto a una cassa la strada taglierebbe di lì lo stesso. Il secondo numero serve solo durante il calcolo: la mappa resta di 4 byte a casella.
  - *I passi scritti restano quelli veri della strada.* Li usano «il più vicino» (CL-58, CL-59) e le tre caselle di CL-60.
  - *Le caselle da evitare sono della pianta:* si ricavano con lei, e di nuovo quando si finisce di montare una cassa. Non si salvano, e non dipendono da chi c'è: stessa partita, stesso risultato (PA-42).
  - *Dalla fase 2* chi cerca un'altra strada (sezione 9) le tiene per ultime allo stesso modo, e per aggirare qualcuno non ci entra.
- **Il posto davanti a un arredo** è la più vicina fra le caselle dei suoi lati di accesso (PA-117). A parità decide lo stesso ordine delle strade.
- **Un ripiano si usa dalla sua casella** (PA-124). Se in quel lato i ripiani sono almeno quante le caselle, il ripiano `n` sta davanti alla casella `ceil((2n − 1) × caselle ÷ (2 × ripiani del lato))`, contando da sinistra per chi guarda quel lato. Se sono di meno vanno bene tutte le caselle davanti; se l'arredo si usa da ogni lato, tutte quelle accanto. Con la merce su due lati si conta lato per lato. ✅ Provato con un programma: dà 5 e 5 ripiani nel frigo 017, 3 e 2 nella vetrina 023, 3, 2 e 3 nel murale 041. Chi rifornisce i ripiani 5 e 6 del 017 finisce quindi il primo, fa un passo e usa il secondo.
- **Un clic destro su una casella occupata** (SC-38) porta alla libera più vicina, contata in righe più colonne come in CO-124; a parità a quella con la strada più corta. Deve essere nella stessa stanza, o fuori se il clic era fuori. 💡 *Perché:* dietro uno scaffale a parete c'è il piazzale. La strada e i terreni non comprati contano come «fuori».
- **Un ordine nuovo mentre si cammina:** il passo cominciato si finisce, e da lì si riparte come da fermi. Se invece è cambiata la pianta, chi cammina continua: come sta andando conta ancora (PA-116). 💡

**Fra i piani** (fase 4). Una strada è una catena: fino alla scala, la scala, dal suo arrivo alla meta. Scale e ascensori sono pochi: si provano tutte le combinazioni con le distanze già pronte e si tiene la più veloce (CL-76). ✅ provato con scale mobili su tre piani; ❓ ascensori, dove conta anche l'attesa.

**Le automobili** (fase 2) usano lo stesso sistema su una pianta loro: le corsie, con il loro senso (CO-83). Un'auto occupa le caselle che copre. Dove una corsia incrocia un marciapiede passa prima chi è a piedi. ❓

**Quali corsie sono unite e quali posti sono collegati lo dice `yardOf(plan)`**, una volta sola per regole e vista. Per ogni posto non collegato dà anche che cosa manca (CO-129).

- **Due pezzi si uniscono** se si toccano per almeno tre caselle, anche di due pezzi in fila, e i sensi lo permettono. Due corsie doppie solo di testa, o la testa di una contro il fianco dell'altra: **mai fianco contro fianco**. Con il passaggio del camion da ogni lato (CO-84). Una curva (268) vale come una corsia a senso unico (CO-83).
- **Una o due caselle libere in mezzo si uniscono da sole:** fra una corsia e un raccordo o il passaggio del camion, e fra un posto e la corsia, il passaggio o la strada (CO-84, CO-85).
- **Dalla strada si entra** da un raccordo di ingresso, dal passaggio del camion o in un posto auto che la tocca. Una corsia che arriva alla strada senza raccordo non è un accesso (CO-82).
- **Per posti, raccordi e camion la strada comincia subito sotto la riga 84.** Il marciapiede pubblico si attraversa e non si conta. *Perché:* altrimenti nemmeno i quattro posti iniziali toccherebbero la strada, e il camion non entrerebbe.
- **Un posto è collegato** solo se un'auto può arrivarci dalla strada e poi tornarci: due ricerche, una nel senso delle corsie e una al contrario. La risposta dice quale delle due manca, o che lì davanti non c'è una corsia. Le prove sono CO-E18 e CO-E19.

**Il camion** nella fase 1 fa sempre la stessa strada. Dalla 2 fa la più corta fra quelle possibili, quando arriva e di nuovo quando riparte (CO-86): si cerca come le altre, facendo scorrere un quadrato di 4 × 4 caselle. Una c'è sempre, perché CO-51 rifiuta ciò che le chiuderebbe tutte.

---

## 9. Camminare insieme

**Da dove si arriva.** Chi viene a piedi compare e sparisce sull'ultima riga del lotto, dove dice CO-51; se quella casella è occupata, sulla più vicina libera. Nel lotto di partenza è in fondo al vialetto, `lot(14, 18)`. Il passo fra il marciapiede e il lotto lo aggiunge la vista. Un ladro uscito dal negozio (fase 3) lì non sparisce: prosegue sul marciapiede verso il capo dell'isolato più lontano (CO-10), fino a 60 caselle di strada dalla porta, ma mai prima di aver lasciato il lotto (SQ-141).

**Nella fase 1 le persone si attraversano** (CL-78): basta seguire la mappa. La fila sta già nelle caselle di CL-91, e i posti davanti ai ripiani si prenotano già (CL-60), calcolati come qui sotto. Però nessuno occupa la sua casella: chi passa gli va attraverso. *Perché le caselle servono già:* con la sola mappa starebbero tutti nello stesso punto, uno dentro l'altro.

**Dalla fase 2 ognuno occupa la sua casella**, e chi spinge un carrello ne occupa due. Di un gruppo la occupa solo chi guida la spesa: gli altri li mette la vista ([negozio-3d.md](negozio-3d.md), 4.4). Quello che segue è l'algoritmo provato, anche con corsie larghe una casella e senza uscita: il negozio si svuota sempre, e in una casella non ci sono mai due persone ✅ (numeri in [TECNICA.md](../TECNICA.md), 15).

### Un passo

Quando la sveglia suona e la persona deve camminare, si prova in quest'ordine. La prima cosa che riesce è il suo passo.

1. **La casella indicata dalla mappa**, se è libera.
2. **Un'altra casella accanto** che sia più vicina alla meta.
3. **Aggirare**, se chi è davanti è fermo o viene incontro: a destra, poi a sinistra, purché dopo si possa andare avanti.
4. **«Permesso»**: chi è davanti si scosta, se è fermo e ha meno precedenza: di lato se può, se no indietro. Se dietro ha qualcuno, si scosta anche quello, fino a dodici persone di fila. Chi si è scostato poi torna al suo posto.
5. **Aspettare.** Ci si iscrive alla casella e la sveglia suona appena si libera; in ogni caso si riprova dopo mezzo minuto (mezzo secondo vero).

**Quando si parte** si occupa subito la casella d'arrivo e si libera quella lasciata. Il disegno mostra il passo in mezzo.

**Chi ha finito un passo lascia provare prima chi aspetta la sua casella**, se ha più precedenza di lui. *Perché:* due che si spostano di continuo non lascerebbero mai passare il terzo. ✅ È successo.

### Chi passa per primo

Un ordine solo, uguale per tutti e in ogni incontro. *Perché uno solo:* con due criteri diversi A cede a B, B a C e C ad A, e nessuno si muove più. ✅ È successo.

1. **Chi sta andando a una meta:** un ripiano, la coda di una fila, un lavoro, l'uscita. Fra due passa chi ci va da più tempo; a parità chi ha il carrello, poi chi è entrato prima (CL-80).
2. **Chi è in fila.** Fra due, chi è più vicino a pagare; a parità la cassa con il numero più basso.
3. **Chi aspetta un posto davanti a un ripiano.** Fra due, come al punto 1.

Chi sta al punto 2 o 3 cede quindi sempre a chi cammina, e poi torna al suo posto (CL-152). Chi prende un prodotto o paga non si sposta mai.

**Dalla fase 3 prima di tutti passa chi insegue un ladro;** fra due, chi è partito prima. 💡 *Perché:* i secondi di SQ-E17 valgono solo se nessuno gli sbarra la strada.

Chi aspetta davanti a un ripiano e viene spinto a più di tre caselle torna al punto 1 finché non è di nuovo lì vicino. *Perché:* altrimenti cederebbe a tutti anche da lontano. ✅

*Perché la fila ha un ordine suo:* senza, chi arrivava alla sua casella cedeva subito a chi gli stava dietro, e i due si scambiavano per sempre. ✅ È successo.

### Nessuno resta bloccato

Vale per tutti, anche per il proprietario e la squadra (CL-81). L'orologio dell'attesa segna da quando ci si è avvicinati alla meta più di quanto si fosse mai fatto. Non lo azzerano né un passo avanti e uno indietro, né la fila che si sposta.

- **Dopo 3 minuti, e poi ogni 3,** si cerca un'altra strada, che eviti chi è fermo e sia lunga al massimo 40 caselle in più.
- **Dopo 8 minuti** si passa attraverso chi è davanti, al passo di sempre, fino alla prima casella libera da cui manca meno strada. In mezzo non ci si ferma mai: due persone non stanno mai sulla stessa casella. Se una casella libera non c'è, ci si scambia di posto con chi è davanti, **ma solo se ha meno precedenza**. *Perché:* senza, i due si scambiano all'infinito. ✅ È successo in una corsia da una casella.
- Poi si continua a passare finché non si fanno tre passi liberi di fila.

**La garanzia:** chi ha la precedenza più alta di tutti avanza sempre; quando è arrivato tocca al secondo.

**Che cosa si salva di chi cammina.** La strada nuova, casella per casella: dipende da dov'era ferma la gente in quell'istante, quindi dopo non si può più ricavare. Si butta quando ci si avvicina più di quanto si fosse mai fatto, o se la casella dopo è occupata. Con lei si salvano da quando si va a quella meta, quanto e quando ci si è avvicinati di più, quando si cercherà un'altra strada, quanti passi liberi mancano e il posto a cui tornare. ✅ Con tutto questo 300 riaperture danno la stessa partita; ricavando la strada, cambiava 11 volte su 12.

### Ripiani, casse, carrelli

- **Davanti a un ripiano ci sono due posti per casella** (CL-60): *da costruire*, oggi ce n'è uno. Una prenotazione è una casella e un lato, sinistro o destro per chi guarda l'arredo; il lato lo dice l'ultimo passo della strada. La casella è piena con due, qualunque ripiano vogliano. Chi guarda i pezzi conta già quelli che un altro sta prendendo (ME-05).
- **Dalla fase 2 è l'unica casella con due persone** (CL-78). Per chi ci ha prenotato un posto è libera finché ce n'è uno dentro solo; per tutti gli altri è occupata già con uno. Chi ha un carrello, e chi rifornisce, prenotano tutti e due i lati insieme. *Perché insieme, e da tre caselle:* aspettando prima l'uno e poi l'altro, con i clienti che arrivano non toccherebbe mai a loro.
- **Il posto davanti al ripiano si prenota a tre caselle di distanza** (CL-60) e si libera appena preso l'ultimo pezzo, o se lì il prodotto finisce. ✅ Prenotandolo da lontano la visita si allunga: il posto resta vuoto mentre qualcuno ci sta andando.
- **Chi aspetta va di lato** (CL-162): *da costruire*; oggi si ferma dov'è, sulla strada, e da lì nasce la colonna. Le caselle buone sono quelle fino a tre passi da un posto di quel ripiano, dove un cliente può stare, tranne quelle che CL-162 esclude e quelle in linea dietro un posto. Si prende la prima che c'è: nella stessa fila dei posti, lungo l'arredo; poi con un arredo o un muro accanto. Fra due uguali la più vicina, e poi PA-116. Dove vanno gli altri lo dice già la loro meta: niente di nuovo da salvare. Ogni minuto, quando si riprova, si guarda se va ancora bene.
- **Se i posti sono tutti prenotati** si aspetta così. Chi va a quel ripiano da più tempo prende la prenotazione di chi non è ancora arrivato, e l'altro torna ad aspettare lì vicino. *Perché:* chi aspetta cede sempre, quindi il primo bloccava il secondo e il secondo non lasciava mai il posto. ✅ È successo. **Un posto che si libera** va, fra chi lo aspetta, a chi ci va da più tempo. 💡 Chi ha preso un articolo e trova il prossimo dalla stessa casella non la lascia. *Perché:* dovrebbe aspettare proprio lì che finisse chi, dalla fase 2, non può entrarci.
- **Le file non si toccano mai:** ogni casella è della fila di una cassa sola. Per questo due casse non possono avere davanti la stessa casella: lo rifiuta la posa (CO-54). Si calcolano insieme quando cambia la pianta, e quando si finisce di montare un arredo: contano solo quelli pronti. Ogni volta chi è in fila riguarda dove deve stare, anche se nessuno serve. Prima quattro caselle dritte per ognuna, dopo quella di chi paga; poi si allungano a turno, fino a 22. In una corsia, cioè davanti a un arredo che espone, vanno solo se non c'è altro posto; a meno di quattro caselle da una porta solo se non c'è nemmeno quello; proprio davanti a una porta mai. 💡 *Perché anche vicino alle porte:* nel negozio di partenza una fila, da lì lontana, avrebbe avuto cinque caselle, e gli altri sarebbero stati uno dentro l'altro. ✅ Con due file sulla stessa casella ci si blocca a vicenda.
- **Si entra in fila arrivando alla sua ultima casella.** Chi la trova più lunga delle sue caselle ne fa parte lo stesso, da quando è a tre caselle: aspetta dov'è e cede come chi è in fila, finché non c'è un posto per lui. *Perché:* finché ci «stava andando» passava davanti a tutta la fila, e la chiudeva. ✅ È successo.
- **Chi ha pagato e chi va a lavorare alla cassa** attraversano la fila senza aspettare (CL-153).
- **Il carrello sta davanti se c'è posto**, altrimenti segue, sulla casella appena lasciata; in fila segue sempre. Se per un momento non ci sta da nessuna parte non occupa niente, e torna appena può. *Perché:* in fondo a una corsia da due caselle girare il carrello davanti a sé sarebbe impossibile.
- **Se davanti c'è solo il carrello di un altro**, e il suo padrone è fermo, prende o paga, quel carrello si toglie per un momento, qualunque sia la precedenza. *Perché:* chi prende o paga non si sposta, e il suo carrello chiuderebbe una corsia stretta.
- **Chi è in bagno non occupa nessuna casella** (CL-158, fase 4), e nemmeno il cestino o il carrello che ha lasciato fuori. Se è libero si guarda arrivando: chi lo trova occupato riprende la spesa. Per uscire si prenota la casella davanti, come un posto a un ripiano. 💡
- **Alla porta** si entra dal lato destro e si esce dal sinistro. Chi la trova occupata aspetta fuori, in ordine di arrivo. I cestini stanno lontano dalla porta.

### Raggiungere un ladro (fase 3)

**Una funzione sola, `intercept`, dice dove e a che minuto lo si raggiunge, oppure niente.** La strada che gli resta è già decisa, quindi di ogni sua casella si sa quando ci passa. Una mappa che parte da chi insegue dice quanto ci mette lui, a 5 caselle al minuto (SQ-141, PA-37), dall'istante in cui finisce il gesto che sta facendo (PA-33). Vale la prima casella in cui arriva prima del ladro, o insieme. Chi insegue però si ferma su quella accanto: due persone non stanno mai sulla stessa. ✅ Provato con un programma: ridà la tabella di SQ-E17 e il minuto 14 di SQ-E23.

- **La usano in tre:** il pulsante «Fermalo», che senza una risposta è spento (SQ-141), il proprietario e la guardia (SQ-144).
- **Si rifà quando uno dei due perde un passo** per colpa di altri, e quando cambia la pianta (CO-53). Se non ci si arriva più, la corsa finisce lì.
- **Possono inseguirlo in due**, il proprietario e una guardia sola (quale, sezione 4). Appena uno comincia a fermarlo la corsa dell'altro finisce: la guardia torna alla sua porta, il proprietario passa al prossimo della sua lista, o resta dov'è.
- **Fermarlo dura un minuto.** Poi la merce torna al suo posto, con la funzione di una spesa raccolta (sezione 6). Il ladro va avanti per la sua strada a mani vuote e sparisce dove sarebbe sparito comunque.

### La prova della folla

**Che cosa controlla**, su tre piante e tre semi, senza la pazienza (CL-E6):

- con corsie da 2, 3 e 4 caselle, aperte ai due capi, il negozio è vuoto entro sei ore di gioco dalla chiusura, sette nell'Ipermercato;
- con corsie da una casella, o senza uscita, si svuota sempre, in quanto tempo ci vuole;
- nessuna casella ha due persone, tranne quelle davanti a un ripiano, dove sono al massimo due (CL-60). *Le prove di prima avevano un posto solo:* si rifanno con due, e con loro la tabella di CL-E6;
- nell'Ipermercato le corsie più larghe fanno perdere meno tempo per colpa degli altri, nell'ordine 2, 3, 4 caselle; nel Supermercato da 2 a 3. È la durata della visita, meno quella della stessa giornata con le persone che si attraversano. *Perché non la durata e basta:* con corsie larghe il negozio è più grande, e si cammina di più. Nel Minimarket, e fra 3 e 4 caselle nel Supermercato, la differenza è troppo piccola per dire qualcosa.

---

## 10. Clienti, incarichi, avvisi

### I clienti

**Prima il quartiere, poi il negozio** (CL-13). La visita di un gruppo in un giorno è una funzione: gli stessi dati danno sempre la stessa visita.

| Dal seme, il gruppo e il giorno | Dalla fotografia di quel giorno | Dal negozio, minuto per minuto |
|---|---|---|
| Se vorrebbe venire, a che minuto, con che mezzo, budget, pazienza, prezzo massimo di ogni articolo | Se l'attrattiva gli basta; se c'è qualcosa che gli serve; la lista, che si sorteggia fra **tutto ciò che gli serve**, anche se oggi non è in vendita (CL-40, 46, 156) | Se trova posto, che cosa trova, quanto aspetta, che cosa compra |

- **La fotografia si salva:** l'attrattiva di mezzanotte (CL-28), e alla prima apertura del giorno ciò che i clienti chiedono e i prodotti che hanno un ripiano in sala (CL-39). Tutto il resto si ricalcola. Così la lista di chi non è ancora arrivato non occupa posto nel salvataggio.
- **Le medie dell'attrattiva** (CL-28) vengono dai totali di ogni giorno. Ciò che le visite non dicono si somma una volta al minuto, a negozio aperto: quante persone della squadra sono in sala (contano anche il proprietario e la guardia, non chi sta alla cassa: CL-33) e, dalla fase 3, l'indice di pulizia e se c'è una guardia al lavoro (CL-34). 💡 *Perché una volta al minuto:* è una somma sola, e nessuno deve segnare chi entra e chi esce dalla sala. Si salva anche quali prodotti sono stati esposti oggi, almeno un pezzo: a mezzanotte ne resta il numero, per la scelta (CL-29) e per i giorni senza merce (CL-22).
- **Il mezzo lo può cambiare la lista** (fase 4): chi ci ha messo un ingombrante, e ce n'è al massimo uno, viene in auto (CL-71). Quindi si sa con la lista, non a mezzanotte.
- **Di un gruppo si salva solo il ricordo**, e solo se è già venuto: le voci di CL-132 e l'edizione del guardaroba (AS-82).
- **Chi viene rimandato alla prima mezz'ora** (CL-17) si salva finché non arriva, con il minuto nuovo. Quando si apre si prende chi voleva venire nell'ultima mezz'ora, ma non prima dell'ultima chiusura. *Perché:* aprendo e chiudendo più volte in mezz'ora, la stessa persona verrebbe rimandata due volte.
- Chi vota dopo essere uscito ha una sveglia anche lui.
- **Chi a mezzanotte è ancora dentro**, per quel giorno non si sorteggia (CL-13).
- **Quanti clienti restano dentro** quando si chiude (PA-67, PA-85) si conta sulle persone, non sulle visite. *Perché:* un ladro non conta fra le visite (CL-134), ma finché è dentro il negozio non è vuoto.
- **Prima di partire guarda che cosa gli serve quel giorno** (CL-144). Niente: resta a casa. Qualcosa, ma niente che abbia un ripiano in sala: resta a casa nei primi sette giorni di apertura (CL-40), dopo ne viene metà (CL-145). Dalla fase 2 chi non viene per questo si conta, insieme ai prodotti che gli servivano (CL-37). Dalla fase 3 qui Pulizia della casa, Cura personale e Animali non contano, ma nella lista ci vanno (CL-157).

**Due domande diverse su ciò che è aperto**

- **`canBuy(state, id)`: si può comprare?** Nelle fasi 1 e 2 sì, per tutto ciò che è costruito (SV-21). Poi lo dice l'albero. Nella fase 1 è no per cinque voci che ci sono già nel lotto, ma si comprano dalla 2: posto auto (260), marciapiede (272), casella di edificio, divisorio, porta interna (CO-23, CO-38, CO-81). L'elenco sta in `src/catalog/numbers/`.
- **`isAsked(state, node)`: i clienti la chiedono?** Una famiglia è il nodo che la apre. Prima dell'albero, da quando quella famiglia ha avuto un ripiano in sala (CL-38). Poi dalla mezzanotte dopo il nodo (SV-24, CL-148).

*Perché due:* con una sola, nella fase 2 i clienti chiederebbero anche famiglie mai viste in negozio, e uscirebbero quasi tutti delusi.

**Nella fase 1 i gruppi non ci sono** (CL-12), e `groups` resta vuoto. Ogni giorno vorrebbero venire 130 persone per il numero del giorno di CL-15: da lunedì a domenica 104, 117, 111, 130, 150, 156 e 143. Si numerano da 0 ogni giorno, e quel numero fa le veci del gruppo in tutti i tiri. Il minuto viene dalla riga «Tutti» di CL-16, il sabato e la domenica dalla loro. Sono due tiri dello stesso flusso: prima la fascia, poi l'istante lì dentro, in millesimi di minuto. Il passo è il 100%. L'aspetto è uno dei venti di AS-81, **a turno**: il cliente numero `n` del giorno ha il completo che è il resto di `n` diviso per quanti sono, da 0 a 19. Quanti sono è un numero con un nome in `src/catalog/numbers/`. *Perché non a sorte:* lo è già il minuto in cui arriva, e in negozio si vedono mescolati lo stesso. Il flusso 2 comincia nella fase 2.

- **La lista** è sempre quella dei primi giorni (CL-40), anche dopo il settimo. Con almeno quattro prodotti in sala ha da uno a tre articoli, e di ogni articolo metà delle volte si vogliono due pezzi (CL-12): *da costruire*, il codice fa ancora uno o due articoli da un pezzo. CL-46 comincia nella fase 2.
- **Quanto accettano di pagare** lo dice la riga «Normale» di SO-07.
- **Chi della sua lista non prenderebbe niente**, né ai prezzi di oggi né a quelli consigliati, resta a casa. Si guarda nel minuto in cui partirebbe. 💡 *Perché allora:* fino a un attimo prima i prezzi possono cambiare.

**La sveglia di una persona** la segue chi la riguarda: di chi lavora il suo incarico, di un cliente la sua visita (`customers/wake.ts`), di chi va alla cassa la sua fila. Un cliente che se ne va cerca a ogni passo la casella della strada più vicina e, finito l'ultimo passo, sparisce (CO-51). 💡 *Perché a ogni passo:* se intanto la pianta cambia può essere un'altra (CO-53).

**La spesa si decide da capo a ogni sveglia** (`customers/shopping.ts`), da dove il cliente sta e da ciò che gli resta della lista: a quale ripiano va, e se è davanti che cosa fa. Resta scritto solo a quale ripiano sta andando e da quando, perché chi ci va da più tempo passa prima (CL-60). 💡 *Perché:* un ripiano che si svuota, si sposta o si vende (CL-138) non è un caso a parte. **I pezzi che uno sta prendendo sono già suoi** (ME-05), ma passano a lui alla fine del gesto: nessun altro, cliente o viaggio di chi lavora, ci conta più. Chi aspetta un posto lo sveglia chi ne lascia uno, e ogni minuto ci riprova da solo.

### Gli incarichi

Un incarico è una riga: `{ id, work, who, trip, toFill }`. `work` è il lavoro, scritto come nel comando ([formati.md](formati.md), 2). `trip` è il viaggio in corso, se porta merce: da dove prenderla e dove portarla, cioè ciò che ha riservato (ME-06). `toFill` sono i ripiani che restano a un «Rifornisci» (ME-54). Dalla fase 3 si aggiunge chi l'ha chiesto e quando. Nella fase 1 lo usa già il proprietario, con lo stesso motore dei dipendenti: *perché altrimenti nella fase 3 si riscriverebbe tutto*.

- **È fatto di gesti.** Andare, prendere, portare, sistemare: un gesto alla volta, ognuno con la sua sveglia. Da sola una persona smette solo fra un gesto e l'altro, e alla fine di ogni gesto i conti tornano. Camminando si può fermare a ogni passo: così la guardia lascia il suo giro appena esce un ladro (SQ-108).
- **La lista del proprietario** (PA-32, PA-128) è *da costruire*: oggi il codice, a ogni ordine, butta via il lavoro in corso. Gli incarichi suoi sono in fila, e solo il primo è cominciato. Uno in attesa non ha `trip` e non riserva niente (PA-129); uno interrotto tiene `toFill`, e se aveva della merce in mano la tiene (ME-65).
  - *Quando il primo finisce*, o esce, si guarda il secondo con la stessa domanda di sempre, `next`. Se la risposta è «niente» esce e si passa a quello dopo, nello stesso istante. In pausa e durante il salto è uguale: nessuna regola a parte.
  - *«Servi» non finisce*, quindi: un lavoro nuovo, cliccato mentre serve, va per primo e lui esce; uno in attesa resta in fondo. Davanti ad altri può stare solo se il giocatore lo ha chiesto subito.
  - *Gli avvisi guardano solo il lavoro in corso:* `product.missing` non dice `coming`, e `checkout.unserved` non si chiude, per un lavoro che aspetta. *Perché:* finché aspetta non ci sta andando nessuno.
- **Un ordine che passa davanti interrompe subito** (PA-33), anche a metà di un gesto, e non si perde niente: è un clic destro, «Fermati», un lavoro messo per primo nella lista o, dalla fase 3, «Fermalo». Di un montaggio resta il lavoro fatto (CO-62), ogni altro gesto non ha ancora spostato niente e si rifà (ME-04). Solo uno scontrino cominciato si finisce sempre (PA-33). *Perché:* un frigo si monta in 40 minuti, e chi clicca altrove non può aspettarli.
- **Che cosa fare adesso lo dice una funzione sola** per ogni lavoro, `next`: andare in una casella, cominciare un gesto lì dov'è, aspettare lì (solo «Servi»), o niente, se ha finito o non si può più fare (PA-38). Si chiede quando suona la sveglia della persona e ogni volta che cambia la pianta. Se la risposta è il gesto che sta già facendo non smette: così chi monta un pacco spostato lo raggiunge e continua, e se è ancora lì accanto non se ne accorge nemmeno (CO-64). *Perché una sola:* a che punto è si ricava da dove sta, da che cosa ha in mano e da ciò che manca al viaggio, quindi non può essere sbagliato; e la stessa domanda la fa il controllo della sezione 12, che scopre chi lavora a vuoto.
- **Chi porta merce fa un viaggio per volta** (`tasks/errand.ts`): un collo di un prodotto solo, deciso tutto prima di partire. Il motore è uno solo: un lavoro dice perché non si può fare, qual è il prossimo viaggio e dove può posare ciò che ha già in mano; «Rifornisci» dice anche quali ripiani riempirà. Se il viaggio va ancora bene si guarda a ogni arrivo, e quando cambia un cartellino, un arredo o la pianta, o qualcuno compra (`checkTrips`). Se no, a mani vuote se ne sceglie un altro; con la merce in mano la si porta dove il lavoro dice, e ciò che non ci sta torna da dove è partito (ME-65, ME-66). «Rimetti a posto» è il lavoro più piccolo: non ha viaggi, e non ha posti da proporre.
- **I ripiani di «Rifornisci» si decidono quando l'incarico comincia**, e si seguono nell'ordine di ME-57. Uno arrivato in cima si toglie dall'elenco, e l'incarico non ci torna più (ME-54). 💡 *Perché un elenco, e non cercarli a ogni viaggio:* con i clienti che comprano ce ne sarebbe sempre uno a cui manca qualcosa.
- **«Porta in magazzino» guarda solo i moduli,** con il posto che resta contando la merce in viaggio (ME-33). *Perché:* la stessa funzione, `settle`, finiti i moduli riempie lo scarico; e dallo scarico allo scarico non è un lavoro. Se ha già in mano un collo preso lì, il primo viaggio è quello; l'altra merce prima torna a posto (ME-65).
- **Si assegna solo quando cambia qualcosa:** nasce un incarico, o una persona si libera. Mai con un giro di controllo a ogni passo.
- **Chi lo prende:** l'ordine di SQ-103, poi la richiesta più vecchia, poi la più vicina (SQ-104). Fra più persone la più vicina, poi quella assunta prima (SQ-105).
- **Prima di partire si ricontrolla** (SQ-109). Un incarico che non si può più fare si chiude da solo, o aspetta la merce (SQ-112), e libera ciò che aveva riservato.

**«Servi» è un incarico che non finisce da solo** (PA-34): resta aperto anche senza clienti, senza buste (CL-160) e a negozio chiuso. Lo chiudono un altro incarico, la ✕ nella lista, «Fermati», la vendita di quella cassa, una strada che si chiude (PA-38) e, dalla fase 3, il cassiere di turno che arriva. Dopo ogni altro lavoro il proprietario passa al prossimo della lista (PA-128); se non ce n'è resta dov'è.

- **Uno scontrino è un gesto solo di chi serve**, `scan`: passa i pezzi e aspetta che il cliente paghi (CL-86). Comincia quando il primo della fila è davanti alla cassa e c'è almeno una busta. *Perché uno solo:* a metà non deve esserci niente da interrompere (PA-33), e alla fine tutto cambia insieme (CL-92). Se intanto arriva un altro ordine, il gesto resta com'è e l'incarico è già quello nuovo.
- **Il cliente ha il suo**, `pay`, dal momento in cui i pezzi sono passati: serve alla vista. Finisce nello stesso istante.
- **Chi serve e non ha nessuno davanti non ha una sveglia.** Lo sveglia il primo che arriva alla prima casella. Quando qualcuno comincia a servire, o arrivano delle buste, si svegliano quelli in fila; dopo l'ultima busta li sveglia lo scontrino che finisce: chi aspetta va a una cassa che viene prima della sua. Prima vengono quelle aperte, poi quelle con le buste, poi quelle senza (CL-90, CL-160).

### I turni (fase 3)

- **Un turno è una riga:** persona, postazione, inizio, fine, pausa, cambio, zona. Per una guardia la zona è un'uscita, con fino a tre reparti (SQ-144, SQ-185). Dalla fase 5 c'è anche il segno di ciò che è fatto a mano (SV-140), che si ricopia con il turno.
- **Di quale reparto è una casella** (SQ-38) lo dice una funzione sola: quello dell'arredo più vicino nella stessa stanza. Contano solo gli arredi che occupano le loro caselle (CO-44), non cartelli, lampade e tappeti. La distanza è dalla loro casella più vicina, in righe più colonne come in CO-124; a parità vince l'`id` più basso. Uno con ripiani di due reparti vale per tutti e due (CO-118); se non ne ha nessuno, la casella è di tutti. *Perché nella stessa stanza:* lungo un muro il più vicino sarebbe il marciapiede, o uno scaffale del retro. Per una spesa a terra la zona non conta: ci va lo scaffalista libero più vicino (CL-103).
- **Da quali arredi passa una guardia nel suo giro** (SQ-185) lo dice una funzione sola: quelli dei reparti scelti, entro 30 caselle di strada dalla sua uscita. La usano lei, i ladri, che da lì non prendono niente, e il calendario, che scrive «6 su 10» (SC-107).
- **«Togli dal servizio»** (SQ-49) scrive a parte l'ora in cui la persona va via: inizio e fine restano quelli del turno intero, che è quello che si ricopia.
- **Quali turni si ripeteranno lo dice una funzione sola.** La usano la mezzanotte della domenica (SQ-42), il calendario (SC-103), il giorno che si comincia a preparare e le ore della settimana (SQ-178). *Perché:* con due, il calendario mostrerebbe turni che poi non arrivano.
- **Di ogni giorno della prossima settimana si salva se è preparato** (SQ-178). *Perché un segno, e non «ha dei turni»:* un giorno preparato può essere vuoto, e deve restare vuoto. La domenica tornano tutti no. Una settimana confermata li prepara tutti (SV-54).
- **Copiare** (SQ-179…181): la stessa funzione dice che cosa salta e poi scrive. *Perché:* si conferma dopo aver letto ciò che succederà, e deve succedere quello.
- **Una postazione sostituita** (CO-134): i turni futuri passano subito alla nuova. Quelli già fatti restano scritti sulla vecchia, ma si ricopiano sulla nuova: si salva quindi, fino alla domenica, quale ha preso il posto di quale.
- **La proposta del responsabile** (SV-52, fase 5) è una funzione: con la stessa squadra, gli stessi orari e le stesse regole dà gli stessi turni (SV-138). Per lui si salva, di ogni persona, la zona dell'ultimo turno (SV-139).

### Gli avvisi

Quasi ogni codice di avviso ha una funzione che dice **che cosa non va adesso**. Si rifanno tutte insieme, e si confrontano con gli avvisi aperti: nuovo, cambiato, finito. Se un problema torna entro un'ora si riapre lo stesso avviso, con l'ora di prima; se era già stato letto resta letto (SC-125). Se invece cambia livello torna da leggere, con l'ora di adesso (SC-126).

*Perché non accendere un avviso quando succede il guaio:* bisognerebbe ricordarsi di spegnerlo in ogni punto in cui il guaio può finire, e prima o poi uno resta acceso.

**Quando si guarda che cosa non va**

- **A ogni minuto di gioco**, dopo tutto ciò che succede in quell'istante.
- **Dopo ogni comando.** *Perché:* anche in pausa, chi ha appena ordinato il riso deve leggere a che ora arriva.
- **Subito, se cambia qualcosa che ha un'icona** 💡 (SC-132): un ripiano in sala o una cassa che si svuota, o che ha di nuovo merce; un pacco che arriva; un arredo montato; dalla fase 3 un ladro che varca una porta (SQ-140). Chi lo fa succedere lo segna in `watchNow`, accanto allo stato. *Perché:* un minuto è un secondo vero, e la chiave non può restare così a lungo sopra uno scaffale già montato.

✅ Guardare tutto costa 0,4 millesimi di secondo in un negozio con 1.000 ripiani, 1,3 in uno con 5.000.

**Le icone si guardano insieme agli avvisi**, con gli stessi conti, e alla vista si dice solo ciò che cambia. La scatola vuota sta su ogni arredo che ha un ripiano di un prodotto finito, con il numero del primo di quei ripiani. L'avviso, che è uno solo, porta al primo di quegli arredi.

**Quanto è grave, dove porta un clic, che cosa fare con un arredo pronto** non si salvano: si ricavano quando qualcuno legge l'avviso 💡. *Perché:* intanto quell'arredo può essere stato venduto, e il primo ripiano può essere un altro.

**Tre non raccontano un guaio, ma una cosa successa** (SC-126). Li apre chi la fa succedere, e il confronto non li tocca. 💡

| Avviso | Quando nasce | Quando si chiude |
|---|---|---|
| `day.closed` | A mezzanotte, quando si chiude il conto del giorno | Quando lo si legge |
| `delivery.arrived` | Uno al giorno, alla prima consegna di merce. Ogni altra lo aggiorna: torna da leggere, con la sua ora | Quando lo si legge |
| `furniture.ready` | A fine montaggio, uno per arredo; non per ciò che è pronto appena pagato (CO-20) | Se c'è un prodotto da scegliere, appena un suo ripiano ne ha uno. Altrimenti quando lo si legge. In ogni caso se l'arredo si vende |

Se nessuno li legge spariscono dopo sette giorni (SC-130). *Perché questi si possono accendere quando la cosa succede:* non c'è un guaio che può finire altrove. E un arredo svuotato mesi dopo non è «pronto» un'altra volta. Nella fase 2 è così anche quello dei clienti che non hanno trovato niente (CL-145).

**I colli arrivati oggi** comprendono quelli rimasti sul camion (ME-35) 💡. Quando scendono si aggiungono al magazzino o allo scarico del giorno in cui erano arrivati, e l'avviso non torna da leggere: *perché* non è arrivato niente di nuovo. Un collo diviso fra magazzino e scarico conta allo scarico (ME-41). Uno rimasto a metà sul camion conta quando finisce di scendere.

**Quattro guardano anche chi se ne sta già occupando** (SC-131).

- **`product.missing` dice `coming`** quando a un incarico già dato resta da riempire un ripiano di quel prodotto (ME-54), e la merce c'è: in mano a chi lo fa o nel retro. *Perché la seconda condizione:* «Rifornisci» su un arredo intero comprende anche i ripiani per cui non c'è niente da portare, e lì serve «Ordina altri colli». Se la merce è rimasta in mano al proprietario interrotto (ME-65) dice `restock`: basta ripremere «Rifornisci».
- **`checkout.unserved` si apre appena un cliente aspetta**, se nessuno serve quella cassa e nessuno ci sta andando: con «Servi» il proprietario, dalla fase 3 anche chi ha lì il suo turno o ci è stato chiamato. L'icona sulla cassa fa lo stesso (SC-132).
- **`checkout.bags`** ce n'è uno per cassa. Il suo `then` si sceglie come quello di `product.missing`, ma guarda solo chi sta portando le buste lì. Quando resterebbe `order`, una cassa che le ha finite dice `serve` se un'altra pronta ne ha, il negozio non è chiuso e nessuno serve già a una che le ha: fra più casse, quella che ne ha di più. Allora non è urgente, *perché* chi aspettava ci sta già andando. Se è senza buste c'è anche `stops`, e l'avviso è urgente: `customers` se lì c'è una fila, con quanti sono; altrimenti `opening`, se il negozio non è aperto e nessuna cassa pronta ha una busta (PA-127). Finché una cassa è senza buste `checkout.unserved` per lei non si apre: anche con qualcuno al suo posto non servirebbe nessuno.
- **`stockroom.full`** conta solo i pezzi che nessuno sta andando a prendere, e un posto promesso (ME-06, ME-07) vale come pieno. *Perché:* appena parte «Porta in magazzino» l'ultimo posto libero è già di quel collo; contandolo ancora allo scarico, il magazzino sembrerebbe pieno proprio mentre lo si svuota.

---

## 11. Comandi e salto

### Un comando

Un file per comando, con la sua forma e due funzioni:

```ts
// src/rules/commands/furniture-buy.ts
export const furnitureBuy = rule<'furniture.buy'>({
  parts: { model: named(FURNITURE), place, cost: whole },   // i pezzi di cui è fatta, uno per uno
  check(state, { model, place, cost }) {              // guarda e basta: un motivo, o null
    if (!canBuy(state, model)) return { code: 'impossible' }
    const { price } = getFurniture(model)
    return checkPlacement(planOf(state), { model }, place, state.money.balance)   // CO-54: i soldi per ultimi
      ?? (cost === price ? null : { code: 'cost.changed', now: price })
  },
  run(state, { model, place }) {                      // qui non si può più dire di no
    const { price } = getFurniture(model), { building } = waitingFor(model)
    pay(state, { kind: 'furniture', amount: 0 - price, about: model })
    return addFurniture(state, { model, place, paid: price, state: building === 0 ? 'ready' : 'ghost' }).id
  },
})
```

- **`parts` dice com'è fatta la mossa, e si guarda per prima.** Se manca un pezzo, o se uno è di un altro tipo, si rifiuta con `impossible`: `check` riceve solo mosse fatte bene. Un pezzo in più non conta: nella partita entra solo ciò che è suo. Le forme sono le stesse dei salvataggi (`saves/shape.ts`). *Perché:* TypeScript controlla ciò che scriviamo, non ciò che arriva; un `−0` nel posto di uno scaffale si accettava, e la partita non si salvava più ✅.
- **`check` è la stessa funzione che spegne il pulsante** nel tablet (SC-10). Così un pulsante acceso non viene mai rifiutato, se niente è cambiato nel frattempo.
- **Si applica appena arriva**, fra un passo e l'altro, anche in pausa (PA-44). Il suo istante è quello del negozio.
- **Un comando accettato finisce nel giornale delle mosse:** l'istante e il comando. I rifiutati no.

### Il giornale delle mosse

È l'elenco di ciò che il giocatore ha fatto dall'ultima copia fatta o aperta in poi, in ordine. Con quella copia basta a rifare tutto, quindi a ripetere un errore ([TECNICA.md](../TECNICA.md), 8). Lo tiene in memoria il processo delle regole: con la partita non si salva, e ricomincia da capo a ogni copia. Le partite pronte e quelle automatiche sono fatte allo stesso modo: un inizio e un elenco di mosse.

**Stesso inizio, stesse mosse, stessa partita** (PA-42). Gli stessi comandi negli stessi istanti danno la stessa impronta. ✅ È la migliore prova di tutto questo documento.

### Il salto (PA-76)

È lo stesso `advance`, a pezzi di circa 50 millesimi di secondo vero, per poter dire a che ora si è arrivati (SC-137). Nessuna scorciatoia: ogni sveglia suona come sempre. Durante il salto non si accettano comandi e alla vista non si manda niente; alla fine parte lo stato completo. ✅ Nel prototipo una giornata intera da ipermercato, con i clienti, dura circa un secondo; con le regole vere forse da tre a cinque ❓.

---

## 12. I controlli sempre accesi

`check(state)` li rifà tutti. Nelle prove gira dopo ogni comando e a ogni minuto di gioco; in sviluppo a ogni minuto. Il primo che non torna ferma tutto e dice regola, cosa e numeri.

**Quelli segnati ⛔ si rifanno anche nel gioco online**, prima di aprire una partita e prima di salvarla ([salvataggi.md](salvataggi.md), 3): stanno in `possible.ts`. Sono ciò senza cui una partita si fermerebbe, o non si aggiusterebbe più da sé. Gli altri stanno in `check.ts`.

**Un controllo ⛔ non rifà mai un conto con un numero del catalogo** che si può cambiare quando si vuole: un prezzo, dei minuti, quanta gente viene. *Perché:* chi ha salvato prima di un aggiornamento ha un passo, un gesto, un pacco in viaggio o un cliente in arrivo contati con i numeri di allora, e la sua partita deve aprirsi ([salvataggi.md](salvataggi.md), 3). Di una sveglia si guarda che non sia nel passato né più lontana di un giorno. Quanto dura davvero lo guarda `check.ts`.

| Che cosa deve essere vero | Regola |
|---|---|
| Per ogni prodotto, e per le buste di carta: comprati = nei sette posti + usciti | ME-02 |
| I pezzi usciti oggi non sono più di quelli usciti da sempre | ME-09 |
| ⛔ Nessun ripiano, modulo o posto ha più pezzi di quanti ce ne stanno, né merce o un cartellino che lì non possono stare | ME-15, ME-16, ME-17, ME-18, ME-43, ME-103, ME-112 |
| ⛔ Nessuno ha in mano zero pezzi, e nemmeno una consegna; di una scesa tutta non resta niente | ME-01 |
| Ogni consegna arriva al suo minuto. Ciò che aspetta sul camion adesso non ci starebbe da nessuna parte, e il camion è dove deve essere | ME-34, ME-35 |
| Un prezzo è di un prodotto in vendita, va da un centesimo a dieci volte il consigliato, ed è scritto una volta sola e solo se è diverso dal consigliato | SO-03, SO-04, SO-05 |
| Il livello va da 1 a 300. Gli XP non sono mai sotto zero, e non bastano mai per un altro livello. I punti non sono più dei premi ricevuti | SV-01, SV-06, SV-08 |
| Saldo = capitale iniziale + tutti i movimenti. Uno scontrino e un ordine valgono i loro pezzi; il conto di ogni giorno = somma delle sue righe | SO-17, SO-29, SO-34 |
| Ogni pezzo venduto e ogni busta data hanno il loro scontrino, e ogni scontrino i suoi pezzi e le sue buste | SO-34, CL-159 |
| ⛔ Nessuna persona dentro un arredo o un muro; dalla fase 2, mai due sulla stessa casella, tranne i due posti davanti a un ripiano | CL-60, CL-78 |
| ⛔ Ogni persona ha una sveglia, tranne il proprietario quando è fermo, chi serve e non ha ancora nessuno davanti, e chi aspetta al suo posto in fila; e ogni sagoma ne ha una; nessuna sveglia è nel passato, e un passo, un gesto o un pacco finiscono entro un giorno | sezione 2, CO-56 |
| Un passo, un gesto e un pacco durano quanto dice il gioco di adesso, e il prossimo cliente arriva quando dice il seme | PA-37, CO-56, CO-62, CO-64, CL-13, CL-17, CL-61, CL-86 |
| ⛔ Il proprietario c'è, ed è uno; il conto aperto e la mezzanotte che si aspetta sono quelli di oggi, e nessuna partita è prima delle 07:00 del giorno 1 | PA-28, PA-31, PA-50 |
| ⛔ Stanze, muri, tinte, colli, via del camion e arredi stanno nella griglia, in un piano che c'è; e in negozio si può entrare | CO-03, CO-07, CO-14, CO-29, CO-32, CO-39, CO-87, ME-43 |
| ⛔ Il simbolo, i colori e gli avatar sono fra quelli che ci sono | PA-20, PA-21, PA-23 |
| Ciò che è ricavato è uguale a ciò che si ricaverebbe adesso | sezione 3 |
| ⛔ Davanti a ogni arredo c'è spazio, e tutte le vie di CO-51 sono aperte | CO-47, CO-51 |
| ⛔ Ogni incarico è di una persona che c'è, e che ne ha uno solo cominciato. Con la lista, *da costruire*, il proprietario ne può avere altri in attesa: mai due uguali, un solo «Servi». Chi monta fa quello che il suo incarico chiede adesso; chi prende o posa, una parte del suo viaggio | PA-32, PA-128, CO-64 |
| Chi prende o posa della merce sta dove quel posto si usa. *Non è ⛔:* da un'altra casella il gesto finisce lo stesso, e chi ha salvato prima del 27 dicembre 2026 può averne uno così | ME-104, PA-124 |
| ⛔ Uno scontrino cominciato è del primo della fila, e dura quanto deve, anche se chi serve ha già un altro incarico. Chi paga finisce insieme a chi lo serve | PA-33, CL-86 |
| Ogni incarico si può ancora fare, con un viaggio che va ancora bene | PA-38, ME-66 |
| ⛔ Del montaggio già fatto ce l'ha solo un pacco | CO-62 |
| ⛔ Di ogni pezzo in mano a chi lavora si sa da dove viene, e lì il posto c'è ancora | ME-07 |
| Ciò che è riservato c'è davvero: i pezzi da prendere nel retro, e il posto per quelli da posare | ME-06, ME-07, ME-13 |
| ⛔ L'orario può esistere, e il negozio sa quando apre o quando chiude | PA-58, PA-61 |
| In chiusura c'è ancora qualcuno dentro. Se il negozio aspetta una cassa, la fascia è cominciata e una cassa pronta con le buste non c'è. Fuori dall'orario è aperto solo se lo ha voluto il giocatore | PA-60, PA-64, PA-66, PA-67 |
| ⛔ Il prossimo cliente arriva entro un giorno, e solo a negozio aperto. Nessuno viene due volte | CL-14, PA-68 |
| ⛔ Un cliente può finire ciò che sta facendo: l'articolo è sulla sua lista, ha davanti il ripiano, e i pezzi che sta prendendo ci sono. Un posto davanti a un ripiano è di uno solo; con i due lati, *da costruire*, al massimo due per casella, mai sullo stesso lato | CL-58, CL-60, CL-61, ME-05 |
| ⛔ Una fila è di una cassa pronta e di clienti che ci sono, ognuno in una fila sola. Due file non hanno una casella in comune. Chi aspetta al suo posto non ha una sveglia: lo sveglia la fila | CL-90, CL-91, CL-140, CL-143 |
| Dalla fase 3, la persona e la postazione di ogni turno da fare esistono | CO-77 |
| ⛔ Ogni id è unico e minore del contatore | – |
| Lo stato si scrive, si rilegge e dà la stessa impronta | PA-94 |

**Nel gioco online** il conto della merce e quello dei soldi si rifanno a mezzanotte (`checkAccounts`). Se non tornano la partita va avanti, e al sito arrivano il codice del controllo, la versione e il giorno: mai la partita.

---

## 13. Aggiungere una regola senza rompere le altre

1. Si legge la regola, la sua fase, e quali altre toccano le stesse cose.
2. I suoi numeri vanno in `src/catalog/numbers/`, con il codice accanto.
3. Si scrive prima la prova, con i numeri del capitolo: `ME-36: …`.
4. Si sceglie dove vive: un comando, una sveglia, un avviso. Se sembra servire un controllo a ogni passo, quasi sempre manca una sveglia.
5. Se tira a sorte prende un flusso nuovo. Mai un argomento in più a un flusso che c'è già.
6. Se aggiunge un dato allo stato, il formato dei salvataggi cresce di uno, con la sua conversione ([salvataggi.md](salvataggi.md), 3). Nel codice la voce va in `state.ts` e nella sua forma, `saves/state-shape.ts`: senza la seconda il progetto non si compila.
7. Si lanciano `npm test` e `npm run test:random`.
8. **Le partite pronte che non usano la regola devono dare la stessa impronta di prima.** Se cambia, la regola ha toccato qualcosa che non doveva. Se cambia una partita che la usa, si aggiorna l'impronta e lo si scrive nel rapporto.

---

## 14. Errori facili

| Errore | Che cosa succede | Che cosa fare |
|---|---|---|
| Azzerare l'orologio dell'attesa quando la fila avanza | ✅ Persone ferme per ore: ogni passetto ricominciava da capo | Contare da quando ci si è avvicinati più di quanto si fosse mai fatto |
| Perdere il posto fra chi aspetta una casella a ogni nuovo tentativo | ✅ Chi riprova più spesso finisce sempre in coda | Ordinare per precedenza, non per arrivo |
| Un `Infinity` come «nessun limite» | ✅ Dopo un salvataggio diventa `null` | Un campo che può essere `null`, o un numero vero |
| Salvare qualcosa che si ricava | Due copie della stessa cosa che un giorno dicono numeri diversi | La tabella della sezione 3 |
| Fidarsi dell'ordine di una `Map` o delle chiavi di un oggetto | ✅ Partita diversa dopo averla riaperta | Elenchi in ordine di id |
| Ricavare di nuovo la strada di chi era bloccato | ✅ Come sopra | Salvarla, casella per casella |
| Scambiarsi di posto con chi ha più precedenza, o in fila cedere a chi sta dietro | ✅ Due persone si scambiano per sempre | L'ordine della sezione 9, uno solo per tutti |
| Muovere la merce all'inizio del gesto | Il pezzo sparisce se il gesto si interrompe | Solo a fine gesto |
| Prendere il numero della prova dal catalogo | La prova passa anche con la cifra sbagliata | Riscrivere a mano il numero del capitolo |
| Provare con un negozio comodo | ✅ La folla scorreva nel Supermercato e si bloccava nel Minimarket, o con corsie da una casella | Ogni prova di folla su tre piante e tre semi, anche con corsie strette e senza uscita |
