# Che cosa si è fatto davvero

Una sezione per ogni fase chiusa: che cosa c'è, che cosa è diverso dal previsto e perché, che cosa resta aperto. Il previsto è in [PIANO.md](PIANO.md), le scelte sono in [DECISIONI.md](DECISIONI.md), lo stato di oggi è in [STATO.md](STATO.md).

## Fase 1: Il primo negozio

Cominciata il 25 dicembre 2026, chiusa il 1° gennaio 2027 con l'ok di Manuel. Ramo `first-store`, ventinove unioni.

**Che cosa si può fare.** Creare un account, costruire un negozietto, ordinare la merce, esporla, vendere da soli e riprendere la partita da un altro computer. L'elenco completo è in [STATO.md](STATO.md), «Che cosa si può già fare».

**Come si è provato.**
- Tutte le 578 regole della fase hanno la loro prova, o stanno fra quelle che si guardano a occhio.
- `verify` passa. L'immagine Docker della fase passa, provata su questo Mac.
- Il giro intero nel browser si è fatto alla ventottesima unione: 458 prove su 460, e le due cadute passano da sole. Alla ventinovesima si sono rifatte solo quelle dei pezzi toccati: 108 su 108.
- Manuel ha giocato il 31 dicembre. Ciò che ha chiesto è stato costruito il 1° gennaio, e l'ha provato un sottoagente che non l'aveva scritto, giocando due giornate intere.

### Che cosa è diverso dal previsto

| Era previsto | È andata così | Perché |
|---|---|---|
| Provare anche in Firefox | Solo in Helium; gli altri browser li prova Manuel prima di andare online | Decisione 60 |
| Le finestre disegnate mentre si costruivano | Bocciate il 28 dicembre, ridisegnate e rifatte tutte nello stile «Giocattolo a tessere» | Erano monotone e fitte. Da allora il disegno si approva prima, ed è il modello esatto (decisioni 85 e 90) |
| Suoni nostri per ogni gesto | Sedici suoni, scelti da Manuel ascoltandoli; quelli di un punto si sentono solo da vicino | Clic, passi e tablet davano fastidio (decisioni 92 e 93) |
| Il logo con gli scaffali a gradini | Un'insegna in 3D, e una busta-corona come icona | Nella home non convinceva (decisione 91) |
| Un lavoro per volta al proprietario | Una lista di lavori, e due colli per viaggio | Cliccando un secondo lavoro ci si aspettava che lo facesse dopo; con un collo solo era troppo lento (decisioni 75 e 94) |
| Le persone che si danno il passo | Si attraversano, in tutto il gioco | Il gioco è più libero e più leggero (decisione 77) |
| Il Conto con margine e utile | Incassi, Merce comprata, Costruzioni, Trasporto, Soldi di oggi | Si capisce al volo dove sono andati i soldi (decisione 95) |
| L'olio dall'inizio, a 8,90 € | Costa 4,90 € e si sblocca più avanti | Da solo faceva quasi tutto l'incasso (decisione 83) |

### Che cosa si è imparato

- **Un disegno approvato prima costa meno di una finestra rifatta dopo.** Vale per ogni pagina nuova delle prossime fasi.
- **Serve qualcuno che giochi, oltre alle prove.** I difetti dell'ultimo giorno, la lista dei lavori che spariva e l'avviso con i colli sbagliati, li ha trovati chi giocava: le prove automatiche passavano tutte.
- **I salvataggi si convertono a ogni cambiamento.** Le partite di Manuel dei formati 2, 3 e 4 si aprono tutte nel formato 5.

### Che cosa resta aperto

- **Per la fase 2:** se nessuno serve per ore, i clienti che non entrano in fila si fermano nella stessa casella (CL-91).
- **Con lo zoom al massimo e Q** la vista può finire dietro un muro.
- **Nessun sottoagente può giudicare i suoni:** nel gioco sono misurati, non ascoltati. Se a Manuel qualcosa non torna, si cambia.
- **Mai provati:** l'immagine Docker sul mini PC, Firefox, Safari, Windows, l'isolato con 1.500 arredi (CO-109).
- I difetti più piccoli sono in [STATO.md](STATO.md), «Difetti aperti».
