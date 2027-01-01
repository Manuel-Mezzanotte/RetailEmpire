# Come si lavora

Le regole per chiunque tocchi questo progetto. Ogni sottoagente le legge prima di cominciare. Le decisioni di Manuel su cui si basano sono le numero 27-33 e 60 di `DECISIONI.md`.

## Chi fa cosa

| Chi | Che cosa fa | Che cosa non fa |
|---|---|---|
| **Manuel** | Dà il via a ogni fase, sceglie lo stile, gioca alla fine, dà l'ok per `main` | – |
| **Direttore** (l'assistente che parla con Manuel) | Divide il lavoro, scrive i compiti, legge i rapporti, decide nei dubbi, tiene in ordine i documenti, fa le domande a Manuel | Non scrive codice, non fa lavori lunghi |
| **Autore** (uno per officina) | Costruisce il suo pezzo con le sue prove | Non scrive fuori dalle sue cartelle |
| **Chi prova** (mai l'autore) | Cerca di far fallire il pezzo, aggiunge prove, scrive i difetti | Non corregge il codice |
| **Chi apre il giro** | Scrive, prima che le officine partano, ciò che in quel giro serve a due di loro | Non costruisce il resto del giro |
| **Chi unisce** | Mette insieme i quattro rami, risolve i conflitti, rifà tutte le prove | Non aggiunge funzioni |
| **Chi chiude la fase** (non ha scritto niente in quella fase) | Gioca nel browser, misura, confronta il gioco con le regole scritte | Non corregge il codice |

Circa quattro autori insieme. Un dubbio va sempre al direttore, mai deciso in silenzio. Con Manuel parla solo il direttore.

**Il ragionamento.** Tutti lavorano con Opus 5.6 e impegno **extra** (`xhigh`), non più al massimo (`max`). Per i lavori facili e ripetitivi va bene **alto** (`high`), ma solo se il risultato resta buono. 👤 Scelta di Manuel del 27 dicembre 2026. *Perché: si consuma meno, e il lavoro deve restare fatto bene.*

---

## La strada di un pezzo

Vale per i pezzi delle officine, per le basi e per l'apertura di ogni giro. Basi e apertura si provano prima che le officine partano: su quelle costruiscono tutte e quattro.

1. Il direttore scrive il **compito** (modello più sotto).
2. L'autore legge i documenti indicati, costruisce, prova, fa commit piccoli e li manda sul suo ramo. Alla fine scrive il **rapporto**.
3. Un altro sottoagente **prova** il pezzo e scrive i difetti.
4. L'autore corregge. Chi ha trovato i difetti ricontrolla quelli. Dopo tre giri così, decide il direttore.
5. Quando i quattro pezzi del giro sono a posto, un sottoagente li **unisce**.
6. Chi unisce aggiorna `STATO.md`, a ogni unione. Il direttore guarda il risultato e comincia il giro dopo.

### Quando un pezzo è finito

- Tutte le regole assegnate sono costruite, e **ognuna ha almeno una prova che porta il suo codice nel nome** (`CL-12: …`). Un controllo automatico elenca le regole della fase rimaste senza prova. Quelle che si possono giudicare solo guardando stanno in un elenco a parte, per chi chiude la fase.
- Gli «Esempi che devono tornare» dei capitoli danno esattamente quei numeri. Fanno eccezione quelli che vengono da una simulazione, per esempio CL-19, CL-137 e CL-E13 💡: lì conta che il gioco dia la stessa figura, non lo stesso numero. *Perché:* li ha dati un altro programma, con altri tiri a sorte.
- Tutti i controlli del progetto passano.
- I testi ci sono in italiano e in inglese.
- Nessun numero di gioco è scritto a mano fuori dal catalogo e dai valori delle regole.
- Se qualcosa è venuto diverso dalla regola scritta, è nel rapporto, con il perché.

---

## Rami e cartelle

Il ramo della fase ha il titolo della fase in inglese. Ogni officina ha il suo ramo, che vive per tutta la fase.

```
main                          solo ciò che Manuel ha approvato
└─ first-store                la fase, sempre sana
   ├─ first-store-rules       officina Regole
   ├─ first-store-models      officina Modelli
   ├─ first-store-world       officina Negozio 3D
   ├─ first-store-app         officina Sito e tablet
   ├─ first-store-core        dalle basi della fase 1: il cuore delle regole
   ├─ first-store-docs        i documenti; nel secondo giro della fase 1 anche metà delle regole. Sta nella copia `rules`
   ├─ first-store-scene       quando il Negozio 3D si fa in due: strada, insegna, colli, cartellini e camion
   ├─ first-store-account     quando Sito e tablet sono in due: account e server
   ├─ first-store-cards       dal secondo giro della fase 1: le schede di ciò che si sceglie nel negozio
   ├─ first-store-test-a      chi prova
   ├─ first-store-test-b      chi prova, quando sono in due
   ├─ first-store-research    le ricerche sui giochi simili
   └─ first-store-merge       dove si unisce e si prova, prima di toccare il ramo della fase
```

- La cartella principale sta sul **ramo della fase**: è quella che Manuel può aprire in ogni momento e che deve sempre funzionare.
- Ogni officina lavora in una **copia separata** della cartella, dentro `.worktrees/`, fatta con `git worktree`. Senza copie separate quattro sottoagenti si cambierebbero i file sotto le mani a vicenda.
- Unioni, aperture e cambi ai formati si fanno su `…-merge`, un sottoagente alla volta. Solo quando tutte le prove passano il ramo della fase avanza fino a lì. Così **il ramo della fase non è mai rotto**: dopo le basi ci scrive direttamente solo il direttore, e solo i documenti.
- Dopo ogni unione le quattro officine ripartono dal ramo della fase aggiornato. Glielo dice il direttore.
- **L'apertura del giro.** Prima che le officine partano, un solo sottoagente scrive ciò che in quel giro serve a due di loro: i tipi delle pagine del tablet e le funzioni comuni. Nel primo giro della fase 1 è il controllo della posa, che serve alle Regole per decidere e al Negozio 3D per colorare la sagoma. *Perché: i rami si uniscono solo a fine giro, quindi senza questo passo due officine si aspetterebbero a vicenda.*
- **Mezzo giro.** Se un'officina finisce un pezzo che un'altra sta aspettando, chi unisce lo porta subito sul ramo della fase, con le stesse prove, senza aspettare la fine del giro. Prende il ramo di quell'officina fino a un commit che funziona, mai un pezzo di commit.
- Ogni copia ha le sue porte e il suo database (`TECNICA.md`, 17): quattro officine che provano insieme non si disturbano.
- I rami non si cancellano a fine fase: restano come traccia.

**I comandi**, con i nomi della fase 1. ✅ Provati il 24 dicembre 2026 in un deposito finto, con tutte le varianti.

| Quando | Chi | Che cosa fa |
|---|---|---|
| Prima delle basi | Il direttore | Nella cartella principale, da `main`: `git switch -c first-store`, poi le copie di lavoro (`TECNICA.md`, 17) |
| Durante le basi | Sei sottoagenti insieme | Ognuno il suo pezzo, nella sua copia (`TECNICA.md`, 13). Chi fa il progetto unisce anche gli altri |
| Un'officina comincia, riparte, o prende un formato cambiato | L'autore, quando glielo dice il direttore | Fa un commit di ciò che ha, poi `git merge first-store`, poi guarda che cosa è cambiato sotto (qui sotto) |
| Comincia un'apertura o un'unione | Chi apre, o chi unisce | In `.worktrees/merge`: `git merge first-store`, così ha anche i documenti aggiornati dal direttore. Chi unisce porta poi un ramo alla volta, con le prove dopo ognuno |
| Mezzo giro | Chi unisce | In `.worktrees/merge`: `git merge first-store`, poi `git merge <commit che funziona> -m "merge: …"`, poi le prove |
| Dopo un ramo unito le prove non passano | L'autore, poi chi unisce | L'autore porta nella sua copia ciò che è già unito, `git merge first-store-merge`, così vede lo stesso errore anche se da solo il suo ramo funziona. Corregge, fa un commit, e chi unisce riprende il suo ramo. Un ramo che promette male si prova prima del commit: `git merge --no-ff --no-commit <ramo>`, poi `git commit --no-edit` se passa, `git merge --abort` se no |
| Il ramo della fase avanza | Chi apre, o chi unisce | Nella cartella principale: `git switch first-store && git merge --ff-only first-store-merge`. Poi `git rev-parse first-store first-store-merge` deve dare due righe uguali. Se git dice di no, qualcuno intanto ha scritto sul ramo della fase: si riporta `first-store` in `merge` e si rifanno le prove. Se dice che le modifiche locali sarebbero sovrascritte, il direttore ha un documento non ancora in un commit: non lo si tocca, glielo si dice, e dopo il suo commit si riprova |
| Cambia un documento | Il direttore | Un commit subito, nella cartella principale, dei soli documenti: `git add docs`, poi `git commit -m "docs: …" -- docs`. *Perché: `git merge first-store` porta agli altri solo ciò che è in un commit, e durante le basi in quella cartella c'è anche il lavoro a metà di chi le fa* |
| Fine della fase, dopo l'ok di Manuel | Chi unisce | Nella cartella principale: `git switch main && git merge --no-ff first-store`, poi `git push`. Senza `--no-ff` il commit di unione non nasce |
| Comincia la fase dopo | Chi fa le basi; poi ogni autore e chi unisce | Nella cartella principale, da `main`: `git switch -c customers`. A basi finite, in ogni copia che c'è già, `merge` compresa: `git switch -c customers-rules customers`, poi **sempre** `npm ci` e `npm run setup` |

- **Ogni comando dice la sua cartella:** `git -C .worktrees/rules …`. *Perché: un sottoagente a ogni comando riparte dalla cartella principale, e lì un commit finirebbe sul ramo della fase.* Le altre due trappole, `git stash` e i conflitti, sono in `TECNICA.md`, 17.
- **Dopo ogni unione**, anche prima del suo commit, si guarda che cosa è cambiato sotto: `git diff --name-only ORIG_HEAD -- package-lock.json prisma/migrations`. Se esce `package-lock.json` serve `npm ci`, se esce una migrazione `npm run setup`. Vale anche nella cartella principale.
- **`git switch` nella cartella principale non è di troppo:** se fosse rimasta su `main`, avanzerebbe `main`.

### Commit e GitHub

- **Commit piccoli e frequenti**, uno per ogni cosa che funziona. Se il lavoro si interrompe, si riprende dall'ultimo.
- Messaggi in inglese: `feat: …`, `fix: …`, `test: …`, `refactor: …`, `docs: …`. Le unioni tengono il messaggio che scrive git; nel mezzo giro si scrive che cosa si porta (`merge: …`).
- A nome di Manuel, con la sua identità git già configurata. Nessuna riga `Co-Authored-By`, nessuna menzione di Claude o di intelligenza artificiale nei messaggi.
- I rami delle officine si mandano su GitHub durante il lavoro: la prima volta con `git push -u origin first-store-rules`, poi basta `git push`.
- **Su `main` si unisce e si manda solo dopo l'ok di Manuel**, a fine fase, con un commit di unione. Dalla messa online in poi, `main` aggiorna da solo il sito.
- Mai riscrivere la storia di un ramo già mandato, mai un push forzato.

### Ognuno nelle sue cartelle

L'elenco preciso è in `TECNICA.md`. L'idea è questa: ogni cartella ha una sola officina che ci scrive, e un controllo automatico verifica che le parti non si usino a vicenda di nascosto. Le regole non conoscono la grafica; la grafica e il tablet non cambiano mai lo stato del negozio, chiedono alle regole di farlo.

### I formati comuni

Le quattro parti si parlano con formati scritti una volta sola: com'è fatta la fotografia del negozio che le regole mandano al 3D e al tablet, quali comandi può dare il giocatore, com'è fatta una voce del catalogo.

Si scrivono nelle «basi» di ogni fase; le pagine del tablet, nell'apertura del giro che le usa. Se durante un giro un autore ne ha bisogno di uno diverso, o di una pagina in più:
1. lo dice al direttore: che cosa manca, perché, chi altro lo usa;
2. il direttore decide;
3. un solo sottoagente fa la modifica su `…-merge`; quando le prove passano, le officine la prendono dal ramo della fase.

Nessuno li cambia per conto suo: è il modo più sicuro per rompere il lavoro di altri tre.

---

## I conflitti

Prima si evitano, con le cartelle separate e unendo a ogni giro. Quando ci sono:

1. Si capisce **che cosa voleva fare ognuna delle due parti**, leggendo i commit, i compiti e le regole numerate. Non si sceglie una versione intera e via.
2. Si scrive il risultato che rispetta tutte e due le intenzioni.
3. Si rifanno le prove dopo **ogni** ramo unito, anche quando git non segnala conflitti: due modifiche possono andare d'accordo per git e non per il gioco.
4. Se le due intenzioni si contraddicono davvero, decide il direttore. Se tocca il modo di giocare, decide Manuel.

L'ordine di unione: Regole, Modelli, Negozio 3D, Sito e tablet. Prima ciò su cui gli altri si appoggiano. Un'officina che è in due ha due rami, uno dopo l'altro: prima account e server, poi barre e tablet; prima il lavoro delle persone, poi la merce che arriva.

---

## Le prove

**Poche, veloci e semplici.** Lo ha chiesto Manuel il 30 dicembre 2026: «cerca di farli veloci». *Perché:* le prove lunghe consumano il limite settimanale e tengono ferme le officine.
- **Chi scrive prova solo ciò che tocca:** una prova corta per ogni comportamento nuovo, non una per ogni caso immaginabile. Senza browser quando si può; nel browser solo il percorso principale. Alla fine un `npm run verify`.
- **Il giro intero lo fa chi unisce:** tutte le prove nel browser e le partite a caso.
- **Una prova vecchia che cade perché il gioco è cambiato apposta** si aggiorna o si toglie, senza aggiungerne altre intorno.

Chi prova parte dalle regole scritte, non dal codice: legge la regola, immagina come può fallire, e poi guarda se fallisce. Lavora nella cartella dell'officina quando l'autore ha finito. Aggiunge solo prove.

Cerca soprattutto:
- i **casi scomodi**: chiudere, spostare, vendere, licenziare, salvare proprio in quel momento;
- le **cose che non devono mai succedere**: un pezzo di merce che si crea o sparisce, un incasso doppio, una persona bloccata per sempre, un saldo che non corrisponde ai movimenti;
- le regole che nessuno ha costruito e di cui nessuno ha parlato;
- le prove che passano sempre, anche se il codice è sbagliato: si rompe il codice apposta e si guarda se la prova se ne accorge. Una o due volte, dove un errore farebbe perdere soldi o partite.

Ogni difetto si scrive così:

> **Regola** SQ-14 · **Gravità** blocca / da sistemare / piccolo
> **Come si ripete:** i passi esatti, con il seme della partita.
> **Che cosa doveva succedere** e **che cosa succede**.

Alla fine un giudizio solo: passa, oppure non passa.

### Prove che girano sempre

Sono quelle di `npm run verify`. Le lancia ogni autore, una volta, prima di consegnare, e chi unisce dopo ogni ramo:
- controllo del codice e dei tipi, prove delle regole, del server e del database;
- stesso inizio e stesse mosse danno la stessa partita;
- nessuna parte usa di nascosto un'altra;
- il catalogo è completo e coerente;
- i testi hanno le stesse voci nelle due lingue;
- il peso dei file e i tempi di calcolo restano sotto i limiti;
- il gioco si costruisce anche dentro Docker (a ogni fine fase).

### Dove si guarda il gioco

- **Le prove automatiche** usano un Chromium senza finestra, che c'è già sul Mac. Ogni copia ha le sue porte, quindi girano tutte insieme.
- **Chi guarda con i suoi occhi** lo fa in Helium, il browser di Manuel, con l'estensione di Claude (decisione 60). Uno alla volta, con la scheda davanti: una scheda nascosta mette il gioco in pausa (PA-46). È il browser vero di Manuel, quindi lì si aprono solo le pagine del gioco su questo Mac, e alla fine si chiudono.
- **La vetrina** è il gioco sempre acceso per Manuel. Finito un giro di unioni, chi unisce lancia `npm run showcase` in `.worktrees/merge` (`TECNICA.md`, 17), e il direttore dà a Manuel l'indirizzo.
- **Nessun altro browser da installare.** Firefox, Safari e un PC Windows li prova Manuel prima di andare online.

---

## Il compito e il rapporto

**Il compito**, scritto dal direttore:

```
Fase, giro, officina, ramo, cartella
Che cosa costruire: i codici delle regole
Che cosa leggere prima: i documenti e le parti di codice
Con chi si parla: i formati comuni da usare
Quando è finito: che cosa si deve poter fare o vedere
Attenzione a: i punti in cui è facile sbagliare
```

**Il rapporto**, massimo 35 righe:

```
Che cosa funziona adesso
Regole costruite, e quali no
Prove aggiunte e risultato dei controlli (con i numeri, anche se sono brutti)
Che cosa è diverso da come era scritto, e perché
Che cosa devono sapere gli altri
Domande per il direttore
```

Un rapporto dice le cose come stanno. «Non l'ho provato» è una frase utile; «dovrebbe funzionare» no.

---

## Da non fare mai

- `rm -rf` o altre cancellazioni a cartelle intere, senza chiederlo a Manuel.
- Leggere, stampare o copiare un file `.env`. Le password e le chiavi le scrive solo Manuel. Fa eccezione il segreto delle copie di sviluppo: lo scrive `npm run setup`, a caso, e nessuno lo legge.
- Fermare programmi per nome (`pkill node`, `killall`): sul Mac girano i server degli altri progetti di Manuel. Si ferma solo ciò che si è avviato, dal suo numero, e a fine lavoro non si lascia niente acceso. Fa eccezione la vetrina di `.worktrees/merge`.
- Installare un pacchetto senza la versione esatta, o aggiungerne uno senza l'ok del direttore.
- Scrivere nelle cartelle degli altri progetti. Si possono leggere.
- Mettere online qualcosa, o toccare il mini PC e Cloudflare.

---

## I documenti

| Documento | A che serve | Chi lo aggiorna, e quando |
|---|---|---|
| `DECISIONI.md` | Le scelte, che vincono su tutto | Il direttore, appena Manuel decide |
| `PROGETTO.md` e i capitoli | Le regole del gioco | Il direttore, o chi incarica, quando una regola cambia o viene costruita diversa |
| `CATALOGO.md` e i CSV | Arredi, prodotti, ruoli, nodi | L'officina Modelli e l'officina Regole, tramite il direttore |
| `TECNICA.md` e `tecnica/` | Come è costruito | Chi cambia qualcosa di comune |
| [`SUONI.md`](SUONI.md) | I suoni che ci sono e quelli che mancano, con il testo da dare a Codex per farli | Chi aggiunge una cosa che potrebbe avere un suono, e chi mette un suono nel gioco |
| `PIANO.md` | Le fasi | Il direttore, a inizio e fine fase |
| `fasi/` | Per ogni fase: chi costruisce quale regola, in quale giro, e le risposte a chi comincia | Chi fa la prova a vuoto, prima delle basi |
| `STATO.md` | A che punto siamo adesso, in una pagina: che cosa si può già fare, che cosa manca, come si guarda, difetti aperti | Chi unisce, a ogni unione |
| `RESOCONTO.md` | Che cosa si è fatto davvero in ogni fase, e che cosa è diverso dal previsto | Il direttore, a fine fase |

`STATO.md` e `RESOCONTO.md` nascono con la fase 1.

Tutto in italiano semplice, con il perché accanto a ogni scelta. Il codice, i nomi dei file, i rami e i commit sono in inglese; i nomi delle prove e i commenti in italiano.
