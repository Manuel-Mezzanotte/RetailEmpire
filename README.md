# Retail Empire

Gestionale 3D di un supermercato, da giocare nel browser su PC e Mac. Si parte da un edificio vuoto con 1.500 € e quattro posti auto. Si arriva a un ipermercato su più piani che sa andare avanti da solo.

**A che punto siamo:** i documenti sono scritti e controllati. La fase 1, «Il primo negozio», è cominciata il 25 dicembre 2026: a che punto è lo dice [`docs/STATO.md`](docs/STATO.md).

## I documenti

Chi arriva per la prima volta li legge in quest'ordine.

| File | Che cosa dice |
|---|---|
| [`docs/DECISIONI.md`](docs/DECISIONI.md) | Le scelte fatte, chi le ha fatte e perché. Vince su tutti gli altri |
| [`docs/PROGETTO.md`](docs/PROGETTO.md) | Che gioco è, le parole che usiamo e l'indice dei nove capitoli di regole |
| [`docs/PIANO.md`](docs/PIANO.md) | In che ordine si costruisce: cinque fasi, e quando ognuna è finita |
| [`docs/COME-SI-LAVORA.md`](docs/COME-SI-LAVORA.md) | Chi fa cosa, i rami, le prove |
| [`docs/fasi/`](docs/fasi/) | Il foglio di lavoro di ogni fase: chi costruisce quale regola, e in quale giro |
| [`docs/CATALOGO.md`](docs/CATALOGO.md) | Come leggere gli elenchi di arredi, prodotti, ruoli e nodi, che stanno in `docs/catalogo/` |
| [`docs/TECNICA.md`](docs/TECNICA.md) | Come è costruito, con il 3D e i modelli in `docs/tecnica/` |
| [`docs/ricerca/`](docs/ricerca/) | Le ricerche su cui si basano alcune scelte |
| [`docs/guida/guida.txt`](docs/guida/guida.txt) | Il testo della guida di Manuel, da cui viene tutto |

## Con che cosa si fa

three.js per il 3D, React e Next.js per tablet e sito, TypeScript per le regole, PostgreSQL per account e salvataggi, Blender per i modelli. Tutto in Docker sul mini PC di Manuel.
