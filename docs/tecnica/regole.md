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
7. Si contano le ore del giorno finito, prima che se ne vadano le visite di otto giorni fa (SO-77, `customers/by-hour.ts`). Poi comincia il giorno nuovo: i pezzi venduti «oggi» tornano a zero (ME-09), e dopo 56 giorni le vendite di ogni prodotto diventano una riga a settimana (SO-77, `money/sales.ts`), famiglie appena aperte (SV-24), attrattiva (CL-28), chi vorrebbe venire (CL-13). Se il negozio è aperto, anche le liste della spesa.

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
| `deliveries`, `dock`, `truck` | Le consegne: di quale ordine, quando arrivano, che cosa resta da scaricare. I sei posti dello scarico, e un settimo solo finché serve (ME-113). Che cosa sta facendo il camion, da quando, e che cosa ha portato |
| `limits` | Il minimo e il massimo del magazzino, solo dei prodotti in cui il giocatore li ha scelti (ME-68). Gli altri si contano sui moduli (ME-67) |
| `people` | Tutti quelli che sono nel lotto adesso: proprietario, clienti, dipendenti. Dalla fase 3 anche chi è sul marciapiede lì davanti: un ladro, e chi lo insegue. Che cosa si salva di chi cammina è nella sezione 9; di chi lavora ci sono anche il gesto che sta facendo (sezione 10) e, di ogni pezzo che ha in mano, da dove l'ha preso (ME-07). Di un cliente c'è la sua visita (CL-143): la lista, quanto importa ogni articolo e com'è andata finora, ciò che ha preso e a che prezzo, il ripiano a cui va. In `party`: in quanti sono, il mezzo, il budget, come portano la spesa, quando sono arrivati, entrati e quando hanno pagato. `party` è `null` per chi era nel lotto in una partita salvata prima della fase 2: non è un gruppo del quartiere |
| `visits` | Chi deve ancora arrivare. La sua sveglia è l'arrivo del prossimo, solo a negozio aperto. `photo`, la fotografia del giorno (CL-39): i prodotti che i clienti chiedono, e quelli che avevano un ripiano in sala alla prima apertura. `late`, chi ha trovato chiuso e viene nella prima mezz'ora, a che minuto (CL-17). `inside`, i gruppi che a mezzanotte erano ancora nel lotto (CL-13). `openDays`, in quanti giorni finiti il negozio ha aperto: dice se sono ancora i primi sette (CL-40, CL-146). Chi vorrebbe venire, e con che lista, non si salva: lo ridà il seme (CL-14) |
| `lines` | Di ogni cassa con qualcuno in fila, o che ci sta andando: chi aspetta, dal primo e da quando, e chi è ancora per strada (CL-90, CL-143). In che casella sta ognuno si ricava dalla pianta (sezione 9) |
| `ground` | Ciò che è a terra. Dalla fase 2 le spese abbandonate: dove, che cosa c'è dentro, da quando, e se sono già state raccolte e aspettano solo un posto (CL-101, 104). Dalla fase 3 anche la merce ripresa a un ladro, se non trova posto (SQ-183), e casella per casella i passaggi che sporcano (SQ-123, 124) e i minuti che mancano a una pulizia interrotta (SQ-126), contati al ritmo del 100%: quanto ci mette davvero dipende da chi la finisce (SQ-128) |
| `groups` | Il ricordo di ogni gruppo già venuto (CL-132), in ordine di numero: l'`id` qui è il suo numero nel quartiere, e non viene dal contatore. Nasce quando esce la prima volta. I giorni in cui è venuto sono un numero solo, una cifra binaria a giorno: la più bassa è l'ultimo |
| `money` | Saldo; i prezzi diversi dal consigliato, uno per prodotto 💡; movimenti, con i pezzi di ogni scontrino e di ogni ordine; di ogni giorno il totale di ogni voce, da cui vengono le caselle del Conto (SO-34), l'utile diviso in ciò che lo fa (SO-16), quanti hanno pagato e quanti sono usciti senza comprare, causa per causa; il prestito |
| `growth` | XP, livello, punti; i nodi, con il giorno in cui è stato preso ogni anello (CL-148); la tappa, e a che punto è la prossima (SV-125); le deleghe e, dalla fase 5, la proposta pronta di ognuna, con un segno dopo «Non adesso» (SV-36, SC-113); le famiglie che hanno avuto un ripiano in sala, e da quale giorno (CL-38) |
| `staff`, `shifts`, `tasks` | Squadra, turni, incarichi: che cosa si salva è nella sezione 10 |
| `security` | Dalla fase 3: a che punto sono i due conti dei ladri, e quanti punti aspettano ancora un ladro (sezione 4); il profilo dell'ultimo cliente entrato da solo (SQ-175), quanti clienti sono usciti da ogni porta negli ultimi sette giorni (SQ-144) |
| `notices` | Avvisi: codice, di che cosa parla, i dati della frase, da quando, fino a quando, se è stato letto. Il resto si ricava (sezione 10) |
| `history` | Visite, voti, chi è rimasto a casa, vendite, ore e giorni passati; dalla fase 3 il lavoro di ogni persona, i ladri usciti, uno per uno, e la merce non battuta. Per quanto si tengono è in [salvataggi.md](salvataggi.md), 1 |

**Che cosa si ricava e non si salva mai.** Sta in un oggetto a parte, che si rifà all'apertura.

| Si ricava | Da |
|---|---|
| La coda delle sveglie | `wake` e `order` di ogni cosa |
| Le mappe delle strade, e le caselle delle file | La pianta (sezioni 8 e 9) |
| Quanta merce c'è di ogni prodotto, e dove | Ripiani, scarico, persone, spese a terra |
| Le icone sopra gli arredi | Ripiani, cartellini, pacchi (sezione 10) |
| Zona e profilo di un gruppo del quartiere; nome, aspetto e carattere | Il suo numero; il seme (sezione 4) |

**Tre regole**
- **Mai** `Infinity`, `NaN`, `−0` o `undefined`. Un file JSON non li sa scrivere, e tornano diversi. `canonical()`, che scrive lo stato per l'impronta, si ferma e dice dove sono; `pack()` fa lo stesso, e quella partita non si salva. ✅ Nel prototipo un `Infinity` diventava `null` dopo un salvataggio.
- **Gli elenchi sono in ordine di id.** Mai scorrere una `Map`, un `Set` **o un oggetto con chiavi di testo**, come i prezzi o le scorte per prodotto: dopo aver riaperto la partita l'ordine è un altro. ✅ In una prova la giornata cambiava 12 volte su 12. Per cercare vanno bene. Per scorrere i prodotti si usa l'elenco del catalogo, in ordine di `id`. Il controllo dei confini rifiuta `for…in`, e `Object.keys`, `values` ed `entries` senza un `sort` accanto.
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
| Chi fa la spesa: donna o uomo, cognome, nome; aspetto (`look`) | 1, 2 | gruppo; per il flusso 1 anche quale delle tre cose | CL-02, AS-82 |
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

- **Il nome lo dà una funzione sola**, `whoIs(seed, group)` in `src/shared/names.ts`: se è una donna o un uomo, nome e cognome. La usano le schede e la vista, e non si salva niente. Gli elenchi dei nomi sono gli stessi in italiano e in inglese, e **non si toccano più**, nemmeno per aggiungerne uno in fondo: ogni cliente cambierebbe nome. Li blocca una prova.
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
- **Il pagamento di un cliente sono tre chiamate nello stesso istante** (CL-92): `moveUnits` fa uscire pezzi e buste, `pay` incassa, `earn(state, 'receipt')` dà gli XP (SV-01). Le fa la cassa. Se il gruppo non aveva ancora speso niente c'è anche `earn(state, 'firstPurchase')` (SV-03): lo dice il suo ricordo, `spent`. `pay` scrive anche quanti pezzi di ogni prodotto si sono venduti oggi, e a quanto (SO-77): da lì vengono l'incasso medio e per quanti giorni basta la merce (SO-33). Un controllo confronta i pezzi usciti con quelli degli scontrini (sezione 12).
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
- **Se un ordine ci sta lo dice `planOrder`** (`goods/order.ts`): nella copia dei posti fa arrivare le consegne in viaggio e quelle nuove, dalla prima (ME-31). L'ordine si rifiuta se un suo pezzo resta fuori, o se resta fuori un pezzo in viaggio che senza di lui ci stava. Ciò che è già fermo sul camion non è colpa sua. Se non ci sta, per ogni prodotto si cerca quanti colli al massimo ci stanno dimezzando ogni volta la distanza fra un numero che va bene e uno che non va (ME-32). Se di buste non ce n'è, si comincia tenendone un collo, che non si toglie più: se non ha posto resta da solo, e allora passa lo stesso (ME-113). Ogni prova mette i prodotti nell'ordine del carrello, *perché* è l'ordine in cui scendono dal camion. *Perché non un collo alla volta:* in un magazzino da 1.800 moduli una prova costa un terzo di millesimo, e il carrello si rilegge quattro volte al secondo. ✅ In 6.400 ordini a caso propone sempre ciò che propone il conto fatto un collo alla volta.
- **L'ultimo collo di buste** (ME-113) sta in `goods/last-bags.ts`. `isLastBags` dice quando un ordine passa senza guardare né il posto né i soldi. All'arrivo, se in negozio non c'è nemmeno una busta e il collo non ha posto, `bagsToLand` lo fa scendere nel settimo (ME-35 💡). *Perché «in negozio» e non «da nessuna parte»:* con due consegne di buste ferme ognuna aspetterebbe l'altra.
- **Il settimo posto** è una voce in fondo a `dock`, che nasce quando ci si posa il collo e sparisce quando è vuota e nessuno ha in mano buste partite da lì (ME-07). *Perché non sempre sette voci:* così una partita salvata prima si apre senza conversione, e chi guarda `dock` conta sei posti finché sono sei. Non è un posto libero: `boardOf` non lo dà a nessuno. Da lì si prende, ci si torna, e «Porta in magazzino» lo svuota come gli altri. La casella è `EXTRA_CRATE`, nell'angolo accanto agli altri sei; ci si cammina anche mentre il collo c'è. *Perché:* la pianta e le strade non cambiano per un collo che dura qualche minuto. Nella fase 1 lì non si può posare niente; dalla fase 2 lo deve sapere anche `taken`.
- **Il posto per tutto il resto** (ME-33) lo danno due funzioni di `goods/incoming.ts`. `boardAfterArrivals` è la copia dei posti con la merce in viaggio già dentro: serve a chi porta merce in magazzino. `neededAt` riceve la copia come sarebbe dopo un cambiamento, e dice l'ora della prima consegna che così resterebbe senza posto: serve a chi vende un arredo o cambia prodotto a un modulo.
- **Il cartellino di un ripiano, o di un modulo, lo cambia una funzione sola,** `setLabel` (`goods/labels.ts`): subito, e la merce che c'è resta dov'è (ME-42, ME-50). In sala apre anche la famiglia del prodotto (CL-38). Subito dopo `checkTrips` lo dice a chi sta portando della merce: la porta altrove, o la rimette a posto (ME-66).
- **Quando suona, una consegna entra da sola** (ME-36). Ciò che non ci sta resta nella consegna, e conta come «in viaggio» (ME-35). Ci riprova dopo ogni mossa del giocatore, e dopo ogni sveglia che ha liberato un posto: lo segna, in `roomFreed` accanto allo stato, chi toglie un pezzo da un modulo o dallo scarico, chi posa ciò che aveva in mano, chi lascia o cambia un viaggio, e chi finisce di montare un arredo. *Perché non dopo ogni sveglia:* con 400 clienti in giro ne suonano mille al secondo. Se il posto lo libera chi posa ciò che aveva in mano, la merce scende prima che lui decida che cosa fare dopo: così «Rifornisci» continua con quella, e non finisce un attimo prima che arrivi (ME-54).
- **Il camion non decide niente.** `goods/truck.ts` guarda le consegne e lo fa partire in tempo. Una consegna entra al suo minuto dovunque lui sia, e se ne va solo quando è vuoto.
- **I colli** contano solo in viaggio, allo scarico e in magazzino. Un collo aperto resta un collo con meno pezzi.
- **Che cosa va riordinato, e quanti colli, lo dice una funzione sola,** `stockIn` (`goods/reorder.ts`, dalla fase 2). Con un modulo assegnato guarda i due numeri del magazzino (ME-67, 70); senza, i suoi ripiani (ME-105). Nello stato c'è solo ciò che il giocatore ha scelto, in `limits` (ME-68), e resta scritto com'era: se i moduli non bastano più i due numeri che valgono scendono da soli, e se il modulo torna risalgono 💡. *Perché:* chi sposta uno scaffale non deve riscriverli. Nella fase 5 la usano anche «Proposta ordine» (SV-79) e l'addetto acquisti (SV-47); dice anche per quali prodotti non c'è posto, e perché (SV-133). *Perché una sola:* i pezzi esposti contano solo nel secondo caso, e chi se ne dimentica ordina la stessa merce due volte. **La prova:** ordinati i colli di ME-71 un prodotto non è più segnato, con o senza un modulo, qualunque siano i due numeri che ME-69 permette. Se il modulo c'è, ci stanno tutti. ✅ Provato con un programma su dieci milioni di casi.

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
checkWall(plan, item: { piece: CatalogId; moving?: Edge; becomes?: IndoorUse }, edge, balance, customers?): Reason | null   // un pezzo di muro: CO-80. `becomes` è la scelta se si uniscono una sala e un retro (CO-27)
wallWork(plan, item, edge): { covers: WallPiece[]; price: Cents; back: Cents; structure: StructureLook; joins: boolean } | Reason   // che cosa copre, quanto costa, quanto torna, com'è l'edificio dopo: si legge prima del clic (CO-128). `joins`: si uniscono una sala e un retro
checkRemoval(plan, edge, becomes?, customers?): Reason | null       // «Demolisci» (SC-45): perché il pezzo su quel bordo non si può togliere
removalWork(plan, edge, becomes?): WallWork | Reason   // lo stesso formato, con `price` 0: che pezzo se ne va, e quanto torna
checkGrow(plan, item: { portion: Portion; room: number | IndoorUse | null }, cell, balance): Reason | null   // una porzione di edificio: CO-23, CO-24
growWork(plan, item, cell): { cells; price; back; room; structure; … } | Reason   // le caselle nuove, quanto costano, quanto torna di ciò che coprono
checkShrink(plan, portion, cell): Reason | null   // rimpicciolire: CO-34
shrinkWork(plan, portion, cell): { cells; back; structure; … } | Reason   // le caselle che spariscono, e quanto torna
checkUse(plan, room, use, customers): Reason | null   // cambiare uso a una stanza: CO-28
checkLot(structure, lot: number, balance): Reason | null   // un terreno: tocca il suo, e ci sono i soldi (CO-15); con lui `lotsLeft`, `lotOpen`, `lotPrice`
checkPaint(structure, spots): Reason | null   // perché questi colpi non colorano niente (CO-115)
paintWith(structure, spots, tint): { structure: StructureLook; changed: Part[] }   // l'edificio dopo aver dipinto, e le parti che cambiano; con lei `partsOf`, `tintAt` per il contagocce, `roomIn`, `firstOf`, `cellFacing`, `partKey`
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
- **Nella fase 1 si va e si torna per la stessa via:** se da un ingresso si arriva a un arredo, da lì si arriva anche a una cassa e all'uscita. Dalla fase 2 il ritorno delle auto si guarda a parte, con una seconda ricerca: nelle corsie a senso unico non è la stessa via. Va rifatto prima delle corsie (CO-83). 💡
- **Un pezzo di muro si controlla in quest'ordine:** è su un muro esterno, ci sta tutto dritto, lì non ce n'è già uno uguale, resta un ingresso; poi le righe 7, 9 e 10 di CO-54 sulla pianta come sarebbe dopo; per ultimi i soldi, e l'80% di ciò che copre entra per primo (CO-35, CO-128). Se si sposta, dove stava il muro si richiude prima di guardare. 💡
- **Un lavoro sui muri è una cosa sola** (`plan/walls.ts`): `wall.put`, `wall.move` e `wall.remove` si controllano con queste funzioni, e il cambiamento è l'elenco `edges` che hanno già dato alla sagoma. Ciò che torna entra per primo, un pezzo per volta; poi si paga. Dei pezzi che restano non cambia quanto si erano pagati, un muro richiuso da solo è pagato 0 €. 💡
- **Le stanze si rifanno dai muri** (`placement/layout.ts`), dopo ogni lavoro: ci si sparge da una casella all'altra finché non c'è un pezzo di muro, e ogni parte è una stanza (CO-26, CO-27). Chi c'era tiene il suo numero: di una divisa lo tiene la parte più grande, di due unite vale il più piccolo, le nuove vanno in fondo. I muri si rimettono da soli: fuori un muro dove manca, fra due stanze un divisorio, dentro la stessa stanza niente se era un muro pieno (CO-25). Lo scarico non è una stanza da rifare: ha il suo posto. 💡
- **Di ogni casella comprata si tiene il prezzo** in `plan.bought`, a tratti e in ordine di prezzo: le altre c'erano già, e rendono 0 € (CO-35). Alla vista arriva come `bought` in `StructureLook`, perché la sagoma di «Demolisci» dica quanto torna.
- **Una porzione si controlla in quest'ordine:** il terreno è suo, c'è qualcosa di nuovo, lo scarico, un arredo all'aperto, il passaggio del camion, la stanza scelta o l'edificio si toccano, le porte e le finestre da togliere, ciò che è appeso; poi tutto il resto sull'edificio come sarebbe dopo; per ultimi i soldi. Per rimpicciolire: lì c'è edificio, è vuoto, niente porte né finestre, ciò che resta è un pezzo solo, poi il resto. 💡
- **Togliendo un pezzo di dentro** resta un varco se era un divisorio, un muretto o una parete di vetro, e un divisorio se era una porta o una finestra: se no togliendo una porta si unirebbero due stanze. 💡
- **Un terreno comprato è un numero in più** in `plan.lots`, sempre in ordine crescente: l'asfalto non si scrive, è ciò che c'è dove non c'è altro (CO-126). Lo compra `lot.buy`, e `structureChanged` (`plan/walls.ts`) rifà la pianta e manda l'edificio intero alla vista: la stessa funzione di un lavoro sui muri. Con pochi soldi il terreno che tocca il suo non ha il lucchetto, si legge quanto manca. 💡
- **Ciò che è appeso si toglie prima** (CO-31): il motivo è lo stesso di quando si vende un tavolo con sopra qualcosa, «Prima togli: …» (`sell.holds`). Nella fase 1 da appendere non si vende ancora niente. 💡
- **Un muro nuovo tiene i colori di quello che copre** (CO-128), perché le tinte stanno sui bordi e non sui pezzi. Uno largo più di un bordo prende, per lato, quella del bordo in cui comincia: è già quella della sagoma. 💡
- **Dipingere non cambia la pianta:** niente `planChanged`, nessuno rifà la strada. Alla vista arriva l'edificio intero, e solo se una tinta è cambiata davvero. 💡
- **La vista tiene una sua copia della pianta:** nasce dallo stato completo con `planFrom` e segue i messaggi con `applyToPlan`. Fra il verde e il clic può cambiare qualcosa: per questo il comando ricontrolla.
- **Che cosa vedono telecamere e specchi lo dice solo `seenFrom`** (dalla fase 3): le caselle della zona che nessuna parete nasconde, e gli arredi con merce che hanno lì almeno una casella da cui i clienti prendono (SQ-135). `reach` è il lato della zona, 5, 7, 13 o 19 caselle; `null` vuol dire tutto il piano (SQ-145). La usano la sagoma (SC-40, AS-101), la scheda (SC-59), il conto dei ladri e la guardia (SQ-134, SQ-184). *Perché una sola:* il numero letto mentre si posa deve essere quello che poi conta. 💡 Una casella si vede se la linea dritta fra i due centri non attraversa un muro, un divisorio, una porta o una parete di vetro. Un muretto non conta, perché telecamere e specchi stanno in alto. Se la linea passa da uno spigolo, basta che sia libera una delle due vie intorno.
- **Chi resta sotto o chiuso si sposta dentro `planChanged`** (CO-50, CO-124), quindi a ogni posa, arrivo, spostamento, vendita o lavoro, senza che chi lo fa debba ricordarsene; dalla fase 2 anche le spese a terra. Chi era dentro l'edificio resta dentro, e chi era fuori fuori: si sposta anche chi sta dove l'edificio arriva o dove sparisce. Poi tutti ricalcolano la strada (CO-53). Per le regole chi è spostato è già arrivato: la casella è quella nuova da subito, e per un terzo di secondo la sua sveglia è la fine del gesto. ⚠️ Prende quindi il posto di quella che aveva: chi stava facendo altro lì, per esempio prendere un prodotto, quando suona decide da capo.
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
- **I clienti girano intorno alle casse** (CL-161). Vale solo per la mappa dei clienti. Prima conta quante caselle da evitare si attraversano, poi PA-116 com'è. *Perché non un numero di passi in più:* con una penalità di 20, a chi ne deve fare 21 converrebbe ancora passare dietro la cassa.
  - *Come si fa.* Allargandosi dalla meta, una casella da evitare si mette da parte. Quando il resto è finito si riparte da quelle, dalla più vicina alla meta: ogni casella si guarda ancora una volta sola, quindi il tempo quasi non cambia: ✅ 0,046 ms invece di 0,042 con tre casse. La meta non si mette mai da parte.
  - *Una casella può mandare solo* in una che ha un passo in meno **e** non ha più caselle da evitare davanti. *Perché:* contando solo i passi, accanto a una cassa la strada taglierebbe di lì lo stesso. Il secondo numero serve solo durante il calcolo: la mappa resta di 4 byte a casella.
  - *I passi scritti restano quelli veri della strada.* Li usa «il più vicino» (CL-58, CL-59).
  - ✅ In 264 negozi a caso su 264 è la strada che si trova provandole tutte.
  - *Le caselle da evitare sono della pianta:* si ricavano con lei, e di nuovo quando si finisce di montare una cassa. Non si salvano, e non dipendono da chi c'è: stessa partita, stesso risultato (PA-42).
- **Il posto davanti a un arredo** è la più vicina fra le caselle dei suoi lati di accesso (PA-117). A parità decide lo stesso ordine delle strade.
- **Un ripiano si usa dalla sua casella** (PA-124). Se in quel lato i ripiani sono almeno quante le caselle, il ripiano `n` sta davanti alla casella `ceil((2n − 1) × caselle ÷ (2 × ripiani del lato))`, contando da sinistra per chi guarda quel lato. Se sono di meno vanno bene tutte le caselle davanti; se l'arredo si usa da ogni lato, tutte quelle accanto. Con la merce su due lati si conta lato per lato. ✅ Provato con un programma: dà 5 e 5 ripiani nel frigo 017, 3 e 2 nella vetrina 023, 3, 2 e 3 nel murale 041. Chi rifornisce i ripiani 5 e 6 del 017 finisce quindi il primo, fa un passo e usa il secondo.
- **Un clic destro su una casella occupata** (SC-38) porta alla libera più vicina, contata in righe più colonne come in CO-124; a parità a quella con la strada più corta. Deve essere nella stessa stanza, o fuori se il clic era fuori. 💡 *Perché:* dietro uno scaffale a parete c'è il piazzale. La strada e i terreni non comprati contano come «fuori».
- **Un ordine nuovo mentre si cammina:** il passo cominciato si finisce, e da lì si riparte come da fermi. Se invece è cambiata la pianta, chi cammina continua: come sta andando conta ancora (PA-116). 💡

**Fra i piani** (fase 4). Una strada è una catena: fino alla scala, la scala, dal suo arrivo alla meta. Scale e ascensori sono pochi: si provano tutte le combinazioni con le distanze già pronte e si tiene la più veloce (CL-76). ✅ provato con scale mobili su tre piani; ❓ ascensori, dove conta anche l'attesa.

**Le automobili** (fase 2) usano lo stesso sistema su una pianta loro: le corsie, con il loro senso (CO-83). Un'auto occupa le caselle che copre, solo per le altre auto: le persone le attraversa, sempre (CL-78, decisione 102). Nessuna precedenza, nemmeno sul marciapiede.

**Quali corsie sono unite e quali posti sono collegati lo dice `yardOf(plan)`**, una volta sola per regole e vista. Per ogni posto non collegato dà anche che cosa manca (CO-129).

- **Due pezzi si uniscono** se si toccano per almeno tre caselle, anche di due pezzi in fila, e i sensi lo permettono. Due corsie doppie solo di testa, o la testa di una contro il fianco dell'altra: **mai fianco contro fianco**. Con il passaggio del camion da ogni lato (CO-84). Una curva (268) vale come una corsia a senso unico (CO-83).
- **Una o due caselle libere in mezzo si uniscono da sole:** fra una corsia e un raccordo o il passaggio del camion, e fra un posto e la corsia, il passaggio o la strada (CO-84, CO-85).
- **Dalla strada si entra** da un raccordo di ingresso, dal passaggio del camion o in un posto auto che la tocca. Una corsia che arriva alla strada senza raccordo non è un accesso (CO-82).
- **Per posti, raccordi e camion la strada comincia subito sotto la riga 84.** Il marciapiede pubblico si attraversa e non si conta. *Perché:* altrimenti nemmeno i quattro posti iniziali toccherebbero la strada, e il camion non entrerebbe.
- **Un posto è collegato** solo se un'auto può arrivarci dalla strada e poi tornarci: due ricerche, una nel senso delle corsie e una al contrario. La risposta dice quale delle due manca, o che lì davanti non c'è una corsia. Le prove sono CO-E18 e CO-E19.

**Il camion** nella fase 1 fa sempre la stessa strada. Dalla 2 fa la più corta fra quelle possibili, quando arriva e di nuovo quando riparte (CO-86): si cerca come le altre, facendo scorrere un quadrato di 4 × 4 caselle, con al massimo una svolta nel lotto, 8 caselle dritte prima e 8 dopo, e una fila libera in più all'interno della curva. `truckPath` dice tutte le caselle da lasciare libere, quella fila compresa. Una via c'è sempre, perché CO-51 rifiuta ciò che le chiuderebbe tutte. *Perché una svolta sola:* la vista disegna un camion lungo con una curva vera, che comincia 8 metri prima e finisce 8 metri dopo ([negozio-3d.md](negozio-3d.md), 4.5).

---

## 9. Camminare insieme

**Da dove si arriva.** Chi viene a piedi compare e sparisce sull'ultima riga del lotto, dove dice CO-51, anche se lì c'è già qualcuno. Nel lotto di partenza è in fondo al vialetto, `lot(14, 18)`. Il passo fra il marciapiede e il lotto lo aggiunge la vista. Un ladro uscito dal negozio (fase 3) lì non sparisce: prosegue sul marciapiede verso il capo dell'isolato più lontano (CO-10), fino a 60 caselle di strada dalla porta, ma mai prima di aver lasciato il lotto (SQ-141).

**Le persone si attraversano, in tutte le fasi** (CL-78, decisione 77). Quando la sveglia suona, chi cammina va nella casella che gli indica la mappa della sua meta. Non guarda chi c'è, non aspetta e non cerca un'altra strada. Di un gruppo le regole muovono solo chi guida la spesa: gli altri li mette la vista ([negozio-3d.md](negozio-3d.md), 4.4).

*Perché:* avevamo provato una casella a testa, con le precedenze, i posti prenotati e chi si scosta. Non si bloccava, ma con tanta gente un passaggio stretto rallentava il negozio intero: le misure sono in [TECNICA.md](../TECNICA.md), 15. Così spariscono anche le cose da salvare per chi era bloccato. **Di chi cammina si salvano** dov'è, da dove viene, dove va e quando finisce il passo.

### Ripiani, casse, carrelli

- **Davanti a un ripiano prendono tutti insieme** (CL-60). La meta è la casella davanti al ripiano, la più vicina se sono più d'una; chi ci arriva prende, chiunque ci sia. Chi guarda i pezzi conta già quelli che un altro sta prendendo (ME-05).
- **Solo la fila dà un posto a testa** (`checkout/spots.ts`). **Due file non si toccano mai:** ogni casella è della fila di una cassa sola. Per questo due casse non possono avere davanti la stessa casella: lo rifiuta la posa (CO-54). Si calcolano insieme quando cambia la pianta, e quando si finisce di montare un arredo: contano solo quelli pronti. Ogni volta chi è in fila riguarda dove deve stare, anche se nessuno serve. Prima quattro caselle dritte per ognuna, dopo quella di chi paga; poi si allungano a turno, fino a 22, e dove c'è un muro girano. In una corsia, cioè davanti a un arredo che espone, vanno solo se non c'è altro posto; a meno di quattro caselle da una porta solo se non c'è nemmeno quello; proprio davanti a una porta mai. 💡 *Perché anche vicino alle porte:* nel negozio di partenza una fila, da lì lontana, avrebbe avuto cinque caselle, e gli altri sarebbero stati uno dentro l'altro.
- **Si entra in fila arrivando alla sua ultima casella.** Chi la trova più lunga delle sue caselle ne fa parte lo stesso, da quando è a tre caselle: aspetta finché non c'è un posto per lui. Nella fase 1 si ferma dov'è, e più persone finiscono nella stessa casella; **dalla fase 2 ognuno prende la casella libera più vicina alla fine della fila** (CL-91). *Perché:* la fila ha al massimo 22 caselle, e con i carrelli sono 11 gruppi.
- **Chi passa attraversa la fila** (CL-91): chi è in fila resta sulla sua casella.
- **Il carrello** (fase 2) sta davanti a chi lo spinge. Se davanti c'è un arredo o un muro segue, sulla casella appena lasciata; in fila segue sempre. Le altre persone non contano. *Perché:* in fondo a una corsia girare il carrello davanti a sé sarebbe impossibile.
- **Chi è in bagno** (CL-158, fase 4) non sta su nessuna casella, e nemmeno il cestino o il carrello che ha lasciato fuori. Se è libero si guarda arrivando: chi lo trova occupato riprende la spesa. 💡
- **I cestini** stanno appena dentro l'ingresso, **i carrelli** fuori, nel piazzale: chi ne vuole uno passa di lì prima di entrare, e uscendo lo riporta (CL-65, CL-70). Non si contano e non finiscono mai (decisione 101): nello stato di un arredo non c'è niente di nuovo, e nessuno aspetta.

### Raggiungere un ladro (fase 3)

**Una funzione sola, `intercept`, dice dove e a che minuto lo si raggiunge, oppure niente.** La strada che gli resta è già decisa, quindi di ogni sua casella si sa quando ci passa. Una mappa che parte da chi insegue dice quanto ci mette lui, a 5 caselle al minuto (SQ-141, PA-37), dall'istante in cui finisce il gesto che sta facendo (PA-33). Vale la prima casella in cui arriva prima del ladro, o insieme. Chi insegue però si ferma su quella accanto. 💡 *Perché:* sulla stessa si vedrebbero uno dentro l'altro. ✅ Provato con un programma: ridà la tabella di SQ-E17 e il minuto 14 di SQ-E23.

- **La usano in tre:** il pulsante «Fermalo», che senza una risposta è spento (SQ-141), il proprietario e la guardia (SQ-144).
- **Si rifà quando cambia la pianta** (CO-53): le altre persone non fanno perdere un passo a nessuno. Se non ci si arriva più, la corsa finisce lì.
- **Possono inseguirlo in due**, il proprietario e una guardia sola (quale, sezione 4). Appena uno comincia a fermarlo la corsa dell'altro finisce: la guardia torna alla sua porta, il proprietario passa al prossimo della sua lista, o resta dov'è.
- **Fermarlo dura un minuto.** Poi la merce torna al suo posto, con la funzione di una spesa raccolta (sezione 6). Il ladro va avanti per la sua strada a mani vuote e sparisce dove sarebbe sparito comunque.

### La prova del sabato pieno (fase 2)

Su tre piante e tre semi, con corsie da una casella e senza uscita comprese:

- la strada di ognuno dura quanto le sue caselle, da solo o in mezzo a 400 persone;
- nessuno sta fermo senza un motivo: un gesto, la fila, il bagno;
- dopo la chiusura il negozio si svuota sempre.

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

**Due domande diverse su ciò che è aperto**, e la merce rimasta

- **Prima ancora, `isBuilt(voce)`: c'è già nel gioco?** ✅ Sta in `src/catalog/built.ts`, ed è l'unico posto che lo dice: la fase finita, e della fase dopo i reparti e gli arredi già arrivati con il modello e la confezione. La guardano le regole, le finestre e i disegni: un reparto che non c'è non si ordina, non finisce nella lista di nessuno e non si mostra. A ogni giro si aggiunge lì ciò che è arrivato; una prova (`tests/models/sold.test.ts`) si ferma se manca un modello. *Perché un elenco solo:* se no «Costruisci» venderebbe un blocco grigio, o i clienti cercherebbero cose che nessuno può ordinare.
- **`canBuy(state, id)`: si può comprare?** Nelle fasi 1 e 2 sì, per tutto ciò che è costruito (SV-21). Poi lo dice l'albero. È no per cinque voci che nel lotto ci sono già, ma si comprano più avanti: posto auto (260), marciapiede (272), casella di edificio, divisorio, porta interna (CO-23, CO-38, CO-81). L'elenco è `NOT_SOLD_YET`, in `src/catalog/numbers/`: nella fase 2 ogni voce esce quando si costruisce la sua regola, e alla fine è vuoto.
- **`isAsked(state, node)`: i clienti la chiedono?** Una famiglia è il nodo che la apre. Prima dell'albero, da quando quella famiglia ha avuto un ripiano in sala (CL-38). Poi dalla mezzanotte dopo il nodo (SV-24, CL-148).
- **`leftovers(state)`: che cosa c'è in negozio che non si compra?** Un prodotto costruito che non si può ordinare. Fino al giro 1 della fase 2 era l'olio di una partita cominciata prima della decisione 83; adesso l'olio si compra (SV-21) e non ce n'è nessuno, finché non arriva l'albero. Si assegna, ha un prezzo e i clienti lo chiedono finché ha un ripiano; non si ordina, non apre la sua famiglia, e quando finisce non c'è un avviso (ME-24, CL-38). `isOver(state, product)` dice quando ne è finito l'ultimo pezzo, senza contare quelli già di un cliente: da lì l'articolo si toglie dalle liste già scritte (CL-39), quando uno esce di casa e a ogni passo della spesa. 💡 *Perché dalla lista e non dalla fotografia:* con un prodotto in meno in sala le liste di tutti gli altri si accorcerebbero a metà giornata. Si ricava dai pezzi: nei salvataggi non c'è niente di nuovo. **L'olio di prima:** chi lo aveva già su un ripiano in sala si trova aperta la sua famiglia, senza un avviso di novità, perché di solito la apre solo un cartellino messo dopo. Lo fa la conversione dal formato 5 al 6.

*Perché due:* con una sola, nella fase 2 i clienti chiederebbero anche famiglie mai viste in negozio, e uscirebbero quasi tutti delusi.

**Chi abita intorno** sta in `customers/neighbourhood.ts`: dal numero di un gruppo la zona e il profilo, e con il seme l'aspetto e il carattere. **Che cosa vuole quel giorno** sta in `customers/wishes.ts`, **chi arriva davvero** in `customers/arrivals.ts`, **che cosa ne resta** in `customers/memory.ts`.

- **Chi vorrebbe venire si conta una volta al giorno**, passando da tutti i 10.948 gruppi: chi è uscito a sorte (CL-15), e per cui vale la pena (CL-18). Il risultato sta accanto allo stato, in `beside`, e non si salva. Il minuto sono due tiri dello stesso flusso: prima la fascia (CL-16), poi l'istante lì dentro, in millesimi di minuto.
- **La soglia di CL-18 è in millesimi di punto.** *Perché:* con l'attrattiva uguale al primo numero della zona non viene nessuno, con il secondo vengono tutti, e in mezzo non ci sono scalini. Nei giri 1 e 2 della fase 2 l'attrattiva è una costante, `PROVISIONAL_ATTRACTION`.
- **Che il negozio sia nuovo** (CL-40, CL-146) lo dicono i giorni finiti in cui ha aperto: tutto il giorno vale la stessa risposta. Per chi è stato rimandato da ieri si guarda oggi. 💡 *Perché:* di un giorno in cui il negozio non ha aperto non si può dire se era uno dei primi sette.
- **Un gruppo nel lotto c'è una volta sola.** Chi ieri aveva trovato chiuso e arriva oggi, se vorrebbe tornare prima di essere uscito resta a casa.
- **Il passo è quello del profilo** (CL-05): quanto dura una casella è un numero intero, 400 diviso il passo.
- **Quanto accettano di pagare** dipende da quanto importa l'articolo, da chi è e dalla difficoltà (SO-07…10). Il tiro resta uno, il 29: cambia solo la fila in cui lo si cerca. I prezzi li scoprono in negozio: nessuno resta a casa perché oggi tutto è caro. Per chi era nel lotto nella fase 1 vale la riga «Normale», a ogni difficoltà.
- **Il ricordo si scrive quando escono dal lotto**, con la visita intera. Chi non è mai entrato non lascia niente (CL-134).

**La sveglia di una persona** la segue chi la riguarda: di chi lavora il suo incarico, di un cliente la sua visita (`customers/wake.ts`), di chi va alla cassa la sua fila. Un cliente che se ne va cerca a ogni passo la casella della strada più vicina e, finito l'ultimo passo, sparisce (CO-51). 💡 *Perché a ogni passo:* se intanto la pianta cambia può essere un'altra (CO-53).

**La spesa si decide da capo a ogni sveglia** (`customers/shopping.ts`), da dove il cliente sta e da ciò che gli resta della lista: a quale ripiano va, e se è davanti che cosa fa. Resta scritto solo a quale ripiano sta andando. 💡 *Perché:* un ripiano che si svuota, si sposta o si vende (CL-138) non è un caso a parte. **I pezzi che uno sta prendendo sono già suoi** (ME-05), ma passano a lui alla fine del gesto: nessun altro, cliente o viaggio di chi lavora, ci conta più. Chi arriva quando gli altri stanno già prendendo tutto ciò che c'è cerca un altro ripiano, e se non c'è l'articolo manca.

**Che cosa va a prendere**, in quest'ordine, si decide a ogni sveglia:

1. Il simile di un articolo appena mancato, o troppo caro (CL-52, `customers/similar.ts`). Nella visita è `swap`, finché lo cerca; preso, la coppia va in `swaps` e l'articolo diventa `similar`.
2. Niente, se gli manca un essenziale e non transige (CL-53).
3. Ciò che lo tenta mentre passa (CL-56, CL-57, `customers/impulse.ts`): `impulse` è scritto da quando decide. 💡 Ciò che sta accanto alla sua fila lo guarda quando ha finito la lista, prima di andarci: *perché* una volta in fila non ne esce più.
4. L'articolo più vicino fra quelli che gli mancano (CL-58).

**Se lo prende** lo dice un posto solo, `customers/wants.ts`: quanti pezzi, quanto accetta e quanti soldi gli restano, tolti quelli per gli altri essenziali (CL-50). 💡 Del simile prende i pezzi che gli servivano, o quelli che ci stanno; d'impulso se ne prende uno, che conta come un facoltativo. Un prodotto già in lista, o già preso, non sostituisce niente. **Ciò che non porta via** è in `lacked`, con pezzi, prezzo, ripiano e ora (CL-54, CL-63): resta nella storia della visita.

**I pensieri** (CL-130) nascono in `customers/thoughts.ts`, quando succede la cosa, e stanno in `thoughts` con la loro ora. 💡 Lo stesso, in una visita, viene una volta sola. Dove porta un clic si decide quando si legge la scheda: intanto il ripiano può essere cambiato. Per ora ci sono quelli di chi trova, non trova o non può portare tutto; quelli della fila e delle buste nascono alla cassa, nel giro 2.

💡 **Chi lascia tutto** e ha già preso qualcosa, nel giro 1 paga quello: la spesa lasciata a terra arriva con CL-101.

**Il giro di chi non trova niente** (CL-147) sta in `customers/browse.ts`: tre ripiani, prima uno per arredo 💡, e poi gli articoli mancano tutti insieme. In `browse` ci sono i ripiani visti, che cosa si vendeva, che è la sua fotografia (CL-99), e `gaveUp`, quando si è arreso: l'avviso del giorno conta da lì, perché un giro può passare la mezzanotte. 💡 Chi intanto prende qualcosa d'impulso finisce il giro lo stesso, e paga quella: non è una rinuncia. 💡 Sulla sua scheda la causa è «Niente di ciò che cercava»; nel conto del giorno, che non ha ancora quella riga, conta come «Prodotto mancante» del primo articolo.

**Chi esce senza comprare** si conta nel conto del giorno, per causa e prodotto (`customers/cause.ts`): quanti sono, quanto valevano le loro liste ai prezzi di quel momento (CL-55), e la fotografia dell'ultimo (CL-99), una sola per causa. 💡 *Perché una:* a dire che cosa non va basta la più recente, e in un giorno storto sarebbero più di cento. L'elenco delle visite arriva nella fase 2.

- **La fotografia si fa quando si accorge dell'articolo,** alla fine del gesto, non quando esce. 💡 *Perché:* intanto può camminare fino a un altro ripiano, e quello di prima lo riempiono. Resta nella sua visita finché non si sa se ha comprato qualcosa: allora si butta. Se poi gli manca un articolo più in alto nella lista, che è quello che conta (CL-97), se ne fa un'altra.
- **I pezzi in magazzino e quelli allo scarico sono due numeri.** 💡 *Perché:* nei primi giorni la merce sta quasi tutta allo scarico, e «in magazzino: 0» farebbe pensare che bisognava ordinarla.
- **Dopo sette giorni le fotografie si tolgono,** con le righe del registro (SO-29). Quanti erano e quanto valevano restano. 💡 *Perché:* una partita di anni non deve pesare di più a ogni salvataggio.

### Gli incarichi

Un incarico è una riga: `{ id, work, who, trips, toFill }`. `work` è il lavoro, scritto come nel comando ([formati.md](formati.md), 2). `trips` sono i colli che porta o sta andando a prendere, uno per voce: da dove ogni collo va ancora preso e dove va posato, cioè ciò che ha riservato (ME-06). A mani vuote è un elenco vuoto. `toFill` sono i ripiani che restano a un «Rifornisci» (ME-54). Dalla fase 3 si aggiunge chi l'ha chiesto e quando. Nella fase 1 lo usa già il proprietario, con lo stesso motore dei dipendenti: *perché altrimenti nella fase 3 si riscriverebbe tutto*.

- **È fatto di gesti.** Andare, prendere, portare, sistemare: un gesto alla volta, ognuno con la sua sveglia. Da sola una persona smette solo fra un gesto e l'altro, e alla fine di ogni gesto i conti tornano. Camminando si può fermare a ogni passo: così la guardia lascia il suo giro appena esce un ladro (SQ-108).
- **La lista del proprietario** (PA-32, PA-128) è in `tasks/list.ts`, che decide solo l'ordine: gli incarichi di una persona in `tasks`, dal primo, che è quello in corso. Per questo non stanno in ordine di `id`. Uno in attesa non riserva niente, tranne il collo già preso, o in arrivo, per lui (ME-58), e `toFill` è `null` finché non tocca a lui la prima volta: allora si guarda se si può fare, e se no si salta (PA-129). Uno interrotto tiene `toFill`.
- **Un lavoro finito esce nello stesso istante in cui comincia il prossimo** 💡: niente lo fa aspettare, nemmeno un minuto.
- **Di chi è la merce in mano** lo dicono i viaggi: un lavoro interrotto tiene quello del collo che ha già preso, con il suo posto, e perde ciò che non aveva ancora preso (ME-65, PA-129). Quali pezzi sono di quale viaggio si ricava (`goods/hands.ts`): ogni viaggio, nell'ordine della lista, ha i primi del suo prodotto. «Rimetti a posto» fa uscire tutti i lavori che hanno un collo in mano, e non gli altri (PA-128). *Perché ricavato:* due colli uguali in mano si uniscono, e un segno su ogni pezzo sarebbe una cosa in più da tenere giusta.
  - *Quando il primo finisce*, o esce, si guarda il secondo con la stessa domanda di sempre, `next`. Se la risposta è «niente» esce e si passa a quello dopo, nello stesso istante. In pausa e durante il salto è uguale: nessuna regola a parte.
  - *«Servi» non finisce finché il negozio è aperto*, quindi: un lavoro nuovo, cliccato mentre serve, va per primo e lui esce; uno in attesa resta in fondo. Davanti ad altri può stare solo se il giocatore lo ha chiesto subito.
  - *Gli avvisi guardano solo il lavoro in corso:* `product.missing` non dice `coming`, e `checkout.unserved` non si chiude, per un lavoro che aspetta. *Perché:* finché aspetta non ci sta andando nessuno. Fa eccezione il collo già preso per lui: quella merce sta arrivando davvero.
- **Un ordine che passa davanti interrompe subito** (PA-33), anche a metà di un gesto, e non si perde niente: è un clic destro, «Fermati», un lavoro messo per primo nella lista o, dalla fase 3, «Fermalo». Di un montaggio resta il lavoro fatto (CO-62), ogni altro gesto non ha ancora spostato niente e si rifà (ME-04). Solo uno scontrino cominciato si finisce sempre (PA-33). *Perché:* un frigo si monta in 40 minuti, e chi clicca altrove non può aspettarli.
- **Che cosa fare adesso lo dice una funzione sola** per ogni lavoro, `next`: andare in una casella, cominciare un gesto lì dov'è, aspettare lì (solo «Servi»), o niente, se ha finito o non si può più fare (PA-38). Si chiede quando suona la sveglia della persona e ogni volta che cambia la pianta. Se la risposta è il gesto che sta già facendo non smette: così chi monta un pacco spostato lo raggiunge e continua, e se è ancora lì accanto non se ne accorge nemmeno (CO-64). *Perché una sola:* a che punto è si ricava da dove sta, da che cosa ha in mano e da ciò che manca al viaggio, quindi non può essere sbagliato; e la stessa domanda la fa il controllo della sezione 12, che scopre chi lavora a vuoto.
- **Chi porta merce ha al massimo due colli** (ME-58), ognuno con il suo viaggio: un prodotto solo, con i pezzi e il posto decisi prima di andarlo a prendere. Prima si prendono tutti e due, poi si posano nello stesso ordine.
  - *Il secondo si sceglie appena il primo è in mano* (`takeAnother`, in `tasks/loads.ts`), non prima. Prima dallo stesso incarico, poi da quelli dopo nella lista; al primo che non porta merce ci si ferma. Serve un posto libero adesso, e una strada. 💡 *Perché non alla partenza:* camminando verso lo scarico la lista può ancora cambiare, e chi aspetta non deve tenere da parte niente (PA-129).
  - *Se il secondo non va più bene prima di essere preso* si lascia perdere, e non se ne cerca un altro: il primo va avanti.
  - *Quando il lavoro in corso ha finito i suoi e resta il collo di quello dopo*, quello si consegna prima di ripartire. Un collo rimasto senza lavoro torna a posto, da solo (ME-65).
  - *Un lavoro che comincia senza un collo suo* prende tutto ciò che trova in mano: lo usa, o lo rimette a posto.
- **Il motore dei viaggi è uno solo** (`tasks/errand.ts`): un lavoro dice perché non si può fare, qual è il prossimo viaggio e dove può posare ciò che ha già in mano; «Rifornisci» dice anche quali ripiani riempirà. Se il viaggio va ancora bene si guarda a ogni arrivo, e quando cambia un cartellino, un arredo o la pianta, o qualcuno compra (`checkTrips`). Se no, a mani vuote se ne sceglie un altro; con la merce in mano la si porta dove il lavoro dice, e ciò che non ci sta torna da dove è partito (ME-65, ME-66). «Rimetti a posto» è il lavoro più piccolo: non ha viaggi, e non ha posti da proporre.
- **I ripiani di «Rifornisci» si decidono quando l'incarico comincia**, e si seguono nell'ordine di ME-57. Uno arrivato in cima si toglie dall'elenco, e l'incarico non ci torna più (ME-54). 💡 *Perché un elenco, e non cercarli a ogni viaggio:* con i clienti che comprano ce ne sarebbe sempre uno a cui manca qualcosa.
- **«Porta in magazzino» guarda solo i moduli,** con il posto che resta contando la merce in viaggio (ME-33). *Perché:* la stessa funzione, `settle`, finiti i moduli riempie lo scarico; e dallo scarico allo scarico non è un lavoro. Se ha già in mano un collo preso lì, il primo viaggio è quello; l'altra merce prima torna a posto (ME-65).
- **Si assegna solo quando cambia qualcosa:** nasce un incarico, o una persona si libera. Mai con un giro di controllo a ogni passo.
- **Chi lo prende:** l'ordine di SQ-103, poi la richiesta più vecchia, poi la più vicina (SQ-104). Fra più persone la più vicina, poi quella assunta prima (SQ-105).
- **Prima di partire si ricontrolla** (SQ-109). Un incarico che non si può più fare si chiude da solo, o aspetta la merce (SQ-112), e libera ciò che aveva riservato.

**«Servi» è un incarico che non finisce da solo** (PA-34): resta aperto anche senza clienti e senza buste (CL-160). Lo chiudono il negozio, quando diventa «Chiuso», cioè uscito l'ultimo cliente (`endServing`) 💡, un altro incarico, la ✕ nella lista, «Fermati», la vendita di quella cassa, una strada che si chiude (PA-38) e, dalla fase 3, il cassiere di turno che arriva. Dopo ogni altro lavoro il proprietario passa al prossimo della lista (PA-128); se non ce n'è resta dov'è.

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

**Le icone si guardano insieme agli avvisi**, con gli stessi conti, e alla vista si dice solo ciò che cambia. La scatola vuota sta su ogni arredo che ha un ripiano di un prodotto finito, con il numero del primo di quei ripiani. «Finito» è un prodotto che in sala c'è già stato: se ne è venduto almeno un pezzo, o un cliente ne ha uno in mano (`wasOnSale`). *Perché:* uno appena scelto non è finito, non è ancora arrivato. «Non c'è niente in vendita» aspetta il primo «Apri ora». L'avviso, che è uno solo, porta al primo di quegli arredi.

**Quanto è grave, dove porta un clic, che cosa fare con un arredo pronto** non si salvano: si ricavano quando qualcuno legge l'avviso 💡. *Perché:* intanto quell'arredo può essere stato venduto, e il primo ripiano può essere un altro.

**Quattro non raccontano un guaio, ma una cosa successa** (SC-126). Li apre chi la fa succedere, e il confronto non li tocca. 💡

| Avviso | Quando nasce | Quando si chiude |
|---|---|---|
| `day.closed` | A mezzanotte, quando si chiude il conto del giorno | Quando lo si legge |
| `delivery.arrived` | Uno al giorno, alla prima consegna di merce. Ogni altra prende il suo posto: dice solo i suoi colli, e torna da leggere, con la sua ora. Due nello stesso momento si sommano. I numeri sono quelli dell'arrivo; cambiano solo se dal camion scende ancora qualcosa di quella consegna | Quando lo si legge, o quando allo scarico e sul camion non resta più un collo. Se erano andati tutti in magazzino, solo leggendolo |
| `furniture.ready` | A fine montaggio, uno per arredo; non per ciò che è pronto appena pagato (CO-20) | Se c'è un prodotto da scegliere, appena un suo ripiano ne ha uno. Altrimenti quando lo si legge. In ogni caso se l'arredo si vende |
| `customers.foundNothing` | Uno al giorno, al primo che esce senza trovare niente di ciò che cercava (CL-145). Il numero cresce da solo, e non torna da leggere 💡: la notizia è la stessa | Quando lo si legge |

Se nessuno li legge spariscono dopo sette giorni (SC-130). *Perché questi si possono accendere quando la cosa succede:* non c'è un guaio che può finire altrove. E un arredo svuotato mesi dopo non è «pronto» un'altra volta.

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

È lo stesso `advance`, a pezzi di circa 50 millesimi di secondo vero, per poter dire a che ora si è arrivati (SC-137). Nessuna scorciatoia: ogni sveglia suona come sempre. ✅ Nel prototipo una giornata intera da ipermercato, con i clienti, dura circa un secondo. Con le regole vere dodici ore del lotto di partenza pieno ne prendono 25 millesimi, con cento scaffali vuoti 60.

- **`time.skip` non cambia lo stato,** tranne quando il negozio aspetta di aprire: allora `stopWaiting` lo chiude fino alla prossima fascia, come «Chiudi ora» (PA-76). Dice solo se si può e fino a che ora; il tempo lo porta avanti il processo, un minuto alla volta. *Perché:* la partita deve essere quella di chi ha aspettato (PA-80), e così ha anche la stessa impronta ✅. Fra le mosse da rifare resta scritta, ma chi le rifà va avanti da sé fino alla mossa dopo.
- **Finché non è arrivato, ogni altra mossa è rifiutata** con `impossible`, anche la pausa (PA-84). Dove si trova il salto sta accanto allo stato, in `beside.ts`: non si salva. Chi chiude la pagina a metà la ritrova all'ora a cui era arrivata 💡.
- **I controlli girano come sempre**, a ogni minuto nelle prove e in sviluppo, a mezzanotte online (sezione 12). Se uno ferma le regole il salto finisce lì.
- **Che cosa arriva si sa già alla partenza** (PA-82): sono le consegne e gli arredi in viaggio con l'ora entro quella d'arrivo, compresa. Durante il salto non si ordina niente, quindi il riepilogo dice le stesse cose (PA-83). Ciò che aspetta sul camion è già arrivato, e non si conta.
- **«Resta da montare» conta i pacchi già qui e quelli che arrivano,** meno quelli che il proprietario ha in lista e fa in tempo a montare (PA-81). Quanti sono lo dice una prova su una copia della partita, in `hours/preview.ts`, che si ferma appena in lista non c'è più niente da montare. *Perché non un conto:* fra un pacco e l'altro può rifornire, e un giro dipende da ogni passo e da ogni collo. Con otto lavori in lista e una notte davanti costa circa 8 millesimi di secondo ✅, quindi si fa una volta sola: vale fino alla prossima mossa, *perché* con il negozio chiuso, senza mosse, non cambia niente; se apre o chiude da solo si rifà. Se tocca a «Servi» la lista si ferma lì.
- **Che cosa è stato montato si guarda all'arrivo:** gli arredi pronti che alla partenza non lo erano.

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
| Saldo = capitale iniziale + i soldi di tutti i giorni, e i soldi di un giorno = le sue caselle del Conto. Uno scontrino e un ordine valgono i loro pezzi; il conto di ogni giorno = somma delle sue righe | SO-17, SO-29, SO-34 |
| Ogni pezzo venduto e ogni busta data hanno il loro scontrino, e ogni scontrino i suoi pezzi e le sue buste | SO-34, CL-159 |
| ⛔ Nessuna persona dentro un arredo o un muro. Quante stanno sulla stessa casella non conta | CL-78 |
| ⛔ Ogni persona ha una sveglia, tranne il proprietario quando è fermo, chi serve e non ha ancora nessuno davanti, e chi aspetta al suo posto in fila; e ogni sagoma ne ha una; nessuna sveglia è nel passato, e un passo, un gesto o un pacco finiscono entro un giorno | sezione 2, CO-56 |
| Un passo, un gesto e un pacco durano quanto dice il gioco di adesso, e il prossimo cliente arriva quando dice il seme | PA-37, CO-56, CO-62, CO-64, CL-13, CL-17, CL-61, CL-86 |
| ⛔ Il proprietario c'è, ed è uno; il conto aperto e la mezzanotte che si aspetta sono quelli di oggi, e nessuna partita è prima delle 07:00 del giorno 1 | PA-28, PA-31, PA-50 |
| ⛔ Stanze, muri, tinte, colli, via del camion e arredi stanno nella griglia, in un piano che c'è; e in negozio si può entrare | CO-03, CO-07, CO-14, CO-29, CO-32, CO-87, CO-113, ME-43 |
| L'edificio è chiuso tutto intorno, su ogni bordo c'è un pezzo solo, ed è dipinto solo ciò che c'è, un pezzo largo in una tinta sola per lato. Muri e tinte sono in ordine di posto | CO-26, CO-30, CO-113, CO-115, CO-128 |
| ⛔ Il simbolo, i colori e gli avatar sono fra quelli che ci sono | PA-20, PA-21, PA-23 |
| Ciò che è ricavato è uguale a ciò che si ricaverebbe adesso | sezione 3 |
| ⛔ Davanti a ogni arredo c'è spazio, e tutte le vie di CO-51 sono aperte | CO-47, CO-51 |
| ⛔ Ogni incarico è di una persona che c'è, e che ne ha uno solo in corso, il primo. Gli altri aspettano senza un viaggio, e parlano di arredi che ci sono: mai due uguali, un solo «Servi», in fondo se aspetta. I colli sono due al massimo, e di chi aspetta c'è solo quello già preso o in arrivo; ogni pezzo in mano è di un viaggio, o sta per tornare a posto. Chi monta fa quello che il suo incarico chiede adesso; chi prende o posa, una parte del suo viaggio | PA-32, PA-128, ME-58, CO-64 |
| Chi prende o posa della merce sta dove quel posto si usa. *Non è ⛔:* da un'altra casella il gesto finisce lo stesso, e chi ha salvato prima del 27 dicembre 2026 può averne uno così | ME-104, PA-124 |
| ⛔ Uno scontrino cominciato è del primo della fila, e dura quanto deve, anche se chi serve ha già un altro incarico. Chi paga finisce insieme a chi lo serve | PA-33, CL-86 |
| Ogni incarico si può ancora fare, con un viaggio che va ancora bene | PA-38, ME-66 |
| ⛔ Del montaggio già fatto ce l'ha solo un pacco | CO-62 |
| ⛔ Di ogni pezzo in mano a chi lavora si sa da dove viene, e lì il posto c'è ancora | ME-07 |
| Ciò che è riservato c'è davvero: i pezzi da prendere nel retro, e il posto per quelli da posare | ME-06, ME-07, ME-13 |
| ⛔ L'orario può esistere, e il negozio sa quando apre o quando chiude | PA-58, PA-61 |
| In chiusura c'è ancora qualcuno dentro. Se il negozio aspetta una cassa, la fascia è cominciata e una cassa pronta con le buste non c'è. Fuori dall'orario è aperto solo se lo ha voluto il giocatore | PA-60, PA-64, PA-66, PA-67 |
| Di ogni causa c'è una riga sola al giorno, con almeno un cliente, e ogni lista valeva almeno un centesimo. Una fotografia non viene dal futuro, non ha più di sette giorni, e dice un prezzo più alto di quanto il cliente avrebbe pagato; chi è in negozio ne ha una solo se qualcosa non l'ha preso, ed è di quella causa | CL-55, CL-97, CL-99 |
| Un pensiero non viene dal futuro, non è doppio, e dice ciò che è successo davvero: chi non trova il riso ha il riso in lista, e non l'ha preso | CL-130 |
| ⛔ Il prossimo cliente arriva entro un giorno, e solo a negozio aperto. Nessuno viene due volte | CL-14, PA-68 |
| ⛔ Un cliente può finire ciò che sta facendo: l'articolo è sulla sua lista, ha davanti il ripiano, e i pezzi che sta prendendo ci sono. | CL-58, CL-60, CL-61, ME-05 |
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
| Un `Infinity` come «nessun limite» | ✅ Dopo un salvataggio diventa `null` | Un campo che può essere `null`, o un numero vero |
| Salvare qualcosa che si ricava | Due copie della stessa cosa che un giorno dicono numeri diversi | La tabella della sezione 3 |
| Fidarsi dell'ordine di una `Map` o delle chiavi di un oggetto | ✅ Partita diversa dopo averla riaperta | Elenchi in ordine di id |
| Una casella per persona, con chi cede il passo e chi aspetta | ✅ Persone ferme per ore, e un negozio che non si svuota ([TECNICA.md](../TECNICA.md), 15) | Le persone si attraversano (sezione 9) |
| Muovere la merce all'inizio del gesto | Il pezzo sparisce se il gesto si interrompe | Solo a fine gesto |
| Prendere il numero della prova dal catalogo | La prova passa anche con la cifra sbagliata | Riscrivere a mano il numero del capitolo |
