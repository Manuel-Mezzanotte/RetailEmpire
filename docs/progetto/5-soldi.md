# 5. Soldi

Quanto si può chiedere per un litro di latte, che cosa si paga e quando, perché si può guadagnare e avere meno soldi, che cosa succede sotto zero, quanto dura la partita.

I prezzi di ogni prodotto e di ogni arredo sono nel catalogo (`docs/catalogo/`). Il trasporto è nel cap. 3, le paghe nel cap. 6, i moltiplicatori delle tre difficoltà nel cap. 1.

**SO-01 · 💡 Gli arrotondamenti.** Ogni importo che si paga o si incassa è al centesimo. Se un calcolo non dà una cifra esatta si va al centesimo più vicino; mezzo centesimo diventa uno. `fase 1 · guida 61, 62`

---

## Il prezzo

**SO-02 · Il prezzo lo sceglie il giocatore.** In «Prezzi» e nella pagina del prodotto si leggono il costo, il prezzo consigliato e il margine di un pezzo, cioè il prezzo meno il costo. In «Ordina» no: c'è solo quanto costa il collo (SC-77). `fase 1 · guida 53, 57 · dec. 73`

**SO-03 · 💡 Si comincia dal consigliato.** Un prodotto appena aperto ha già il prezzo consigliato: si può vendere senza toccare niente. `fase 1 · guida 57`

**SO-04 · 💡 Da un centesimo a dieci volte.** Il prezzo va da 0,01 € a dieci volte il consigliato. *Perché: più in alto non compra nessuno, e così una cifra scritta per sbaglio si ferma.* `fase 1 · guida 57`

**SO-05 · 💡 Un prezzo per prodotto.** È lo stesso su tutti i ripiani e a tutti i piani, e cambia subito dappertutto. Chi ha già preso il pezzo paga il prezzo di prima (CL-64). `fase 1 · guida 57`

**SO-06 · 💡 Quanto accetta ogni cliente.** Per ogni articolo della lista il cliente ha un prezzo massimo, deciso insieme alla visita (CL-14). Se il prezzo è più alto non lo prende (CL-51). `fase 1 · guida 39, 57`

**SO-07 · 💡 Quanti lo accettano.** Su cento clienti che cercano un articolo, quanti lo prendono a quel prezzo nel Medio. Al prezzo consigliato un articolo normale lo prendono 86 clienti su cento nel Facile e 60 nel Difficile (SO-10). Nella fase 1 per tutti vale la riga «Normale». **Al giocatore non si mostra mai**, in nessuna pagina, avviso o voce del manuale: né il numero, né una frase come «a questo prezzo lo comprano in pochi». Si legge solo ciò che è già successo: quanti pezzi si sono venduti (SC-84), chi è uscito per un prezzo e fino a quanto avrebbe pagato l'ultimo di loro (CL-98, CL-99). *Perché: capire da soli il prezzo giusto è una delle difficoltà del gioco.* `fase 1 · guida 57 · dec. 73`

| Prezzo rispetto al consigliato | −20% | −10% | uguale | +10% | +20% | +30% | +50% | il doppio |
|---|---|---|---|---|---|---|---|---|
| Essenziale | 100 | 99 | 98 | 96 | 93 | 87 | 62 | 5 |
| Normale | 93 | 87 | 77 | 62 | 45 | 29 | 9 | 0 |
| Facoltativo | 87 | 77 | 62 | 45 | 29 | 17 | 5 | 0 |

**SO-08 · 💡 La formula, per chi costruisce.** La quota è 1 ÷ (1 + e^x), con x = 7 × (prezzo ÷ consigliato ÷ tolleranza − 1,17 − spostamento). La tolleranza è il numero della difficoltà (PA-25), nel Medio 1. Lo spostamento è +0,40 per un articolo essenziale, 0 per uno normale, −0,10 per uno facoltativo, più quello del profilo. *Perché: con questi numeri tornano le tre prove del latte della guida (SO-E1).* `fase 1 · guida 57`

**SO-09 · 💡 Chi guarda di più al prezzo.** Per un articolo normale, fino a quanto accetta nel Medio metà dei clienti di quel profilo. `fase 2 · guida 38, 57`

| Profilo | Metà accetta fino a | Spostamento |
|---|---|---|
| Studente | +9% | −0,08 |
| Cliente anziano | +14% | −0,03 |
| Lavoratore, famiglia | +17% | 0 |
| Appassionato di tecnologia | +20% | +0,03 |
| Visitatore occasionale | +22% | +0,05 |
| Alto potere di spesa | +32% | +0,15 |

**SO-10 · 💡 La difficoltà.** Moltiplica tutto il prezzo massimo del cliente (PA-25). Per un latte da 1,60 €, chi nel Medio arriva a 1,92 € nel Facile arriva a 2,11 € e nel Difficile a 1,73 €. `fase 2 · guida 4`

**SO-11 · 💡 Non c'è un prezzo furbo.** Cambiando tutti i prezzi insieme, l'utile non sale mai più del 5%. *Perché: il prezzo deve restare una scelta. Chi alza perde clienti, chi abbassa deve servirne di più per guadagnare meno.* Le tabelle vengono da simulazioni fatte prima di costruire il gioco: spiegano la regola, e nella fase 2 nessuna prova le misura 💡. *Perché: quanto si guadagna lo giudica Manuel giocando, e i prezzi fini li ritocca lui.* `fase 2 · guida 4, 57, 66`

| Tutti i prezzi, nel Medio | Negozietto | Minimarket | Supermercato | Ipermercato |
|---|---|---|---|---|
| −20% | −22% | −83% | −67% | −52% |
| −10% | −7% | −32% | −26% | −20% |
| −5% | −1% | −11% | −11% | −8% |
| +5% | −3% | +1% | 0% | 0% |
| +10% | −14% | −9% | −10% | −10% |
| +20% | −29% | −28% | −34% | −40% |
| +30% | −41% | −51% | −67% | −64% |

La tabella dice quanto cambia l'utile di una giornata. Stesso negozio e stessi arredi, quattro settimane con i prezzi nuovi, media delle ultime due. Le persone si pagano per le ore che servono: con più clienti sono di più. Se nella fase 5 si riprovano, sono ammessi 5 punti di scarto nelle righe del 5%, 10 nelle altre. Nelle altre due difficoltà, vicino al consigliato:

| Difficoltà e prezzi | Negozietto | Minimarket | Supermercato | Ipermercato |
|---|---|---|---|---|
| Facile, −5% | −3% | −13% | −13% | −10% |
| Facile, +5% | −1% | +2% | +5% | +3% |
| Facile, +10% | −9% | −3% | 0% | −3% |
| Difficile, −10% | −2% | −26% | −21% | −14% |
| Difficile, −5% | +1% | −10% | −7% | −4% |
| Difficile, +5% | −7% | −6% | −6% | −6% |

**SO-12 · 💡 Quanto margine lascia il prezzo consigliato.** In media il consigliato è il doppio del costo. La tabella dà a ogni reparto un obiettivo per il catalogo: quanta parte dell'incasso resta dopo aver pagato la merce, e quanto costa in media un pezzo, con 5 punti di scarto ammessi sul margine e il 20% sul prezzo. Le medie si fanno sui prodotti di base e pesano con la richiesta (CL-45): le varianti sono più care apposta. *Perché: con il 40% degli esempi della guida il negozio va in perdita appena si paga il personale (SO-E4).* `fase 1 · guida 57, 66`

| Reparto | Margine | Pezzo medio | Reparto | Margine | Pezzo medio |
|---|---|---|---|---|---|
| Dispensa | 47% | 2,50 € | Pulizia della casa | 52% | 3,80 € |
| Conserve e salse | 50% | 1,90 € | Cura personale | 52% | 3,40 € |
| Colazione | 49% | 4,00 € | Animali | 48% | 7,40 € |
| Snack e dolci | 53% | 2,10 € | Cucina e tavola | 57% | 13,50 € |
| Bevande | 51% | 1,60 € | Cartoleria e libri | 57% | 6,70 € |
| Banco frigo | 50% | 2,30 € | Giocattoli | 50% | 23,50 € |
| Frutta | 50% | 2,20 € | Moda | 58% | 29,50 € |
| Verdura | 55% | 2,00 € | Elettronica | 40% | 290 € |
| Surgelati | 45% | 4,80 € | Elettrodomestici | 40% | 240 € |
| Forno e dolci | 60% | 2,60 € | Arredamento | 48% | 230 € |
| Gastronomia | 41% | 5,00 € | Sport e tempo libero | 48% | 65 € |
| Carne e pesce | 42% | 8,50 € | Bricolage e giardino | 50% | 18 € |

---

## La prima spesa

**SO-13 · Un avviso, non un divieto.** Prima di confermare un acquisto un avviso dice se dopo mancheranno i soldi per una di queste cose. Si può confermare lo stesso. `fase 1 · guida 58`

| Che cosa manca | Quanto serve | Fase |
|---|---|---|
| Una cassa, se non ce n'è nessuna | Il prezzo della cassa meno cara | 1 |
| La merce, se non ce n'è da nessuna parte | Il collo meno caro fra i prodotti aperti, con il trasporto | 1 |
| Le buste di carta, se non ce n'è da nessuna parte | Un collo, con il trasporto | 1 |
| Ciò che scade fino al prossimo lunedì compreso | La somma delle scadenze (SO-26) | 2 |

**SO-14 · Se i soldi non bastano non si compra.** Merce, arredi, lavori e terreni si comprano solo se il saldo basta per tutto. Se manca anche solo un centesimo si legge quanto: «Ti mancano 120 €». Quando si cambia un pezzo di edificio, o un arredo, con un altro, ciò che torna del vecchio entra per primo: basta avere la differenza (CO-128, CO-78), e «spesi» è la differenza, non il prezzo pieno (SC-44) 💡. Anche nell'elenco di «Costruisci» un pezzo di muro si può prendere se basta la differenza più piccola con un muro che c'è, e quanto manca si conta da lì 💡. C'è una sola eccezione: se di buste di carta non ce n'è da nessuna parte e non ne stanno arrivando, un collo si ordina anche andando sotto zero (ME-113). *Perché: senza buste non si incassa più niente, e la partita resterebbe bloccata.* `fase 1 · guida 64 · dec. 70`

**SO-15 · Il preventivo.** Prima di ogni acquisto si leggono prezzo per quantità, eventuali lavori, totale e saldo dopo la conferma. `fase 1 · guida 59`

---

## Che cosa si paga, e quando

**SO-16 · Saldo e utile sono due numeri diversi.** Il saldo è il denaro che si può spendere. L'utile dice quanto si è guadagnato o perso in un giorno, anche se i soldi si muovono prima o dopo. Il Conto dice i soldi (SO-34). L'utile il gioco lo calcola ogni giorno, ma nella fase 1 non lo mostra; dalla 2 si legge in una riga sotto il Conto (SO-35), e serve per tasse, XP, prestiti e statistiche. *Perché: Manuel vuole leggere ciò che vede succedere al saldo (decisione 95).* `fase 1 · guida 62 · dec. 95, 98`

L'utile di un giorno: incassi − costo dei pezzi venduti − costo delle buste uscite con la spesa − trasporto degli ordini del giorno; dalla fase 2 − utenze, − merce persa, − interessi; dalla 3 − detergenti, − un settimo delle paghe e le penali. È quello che dice la colonna «Utile» di SO-17.

**SO-17 · Che cosa muove il saldo e che cosa l'utile.** L'ultima colonna dice in quale casella del Conto va ogni movimento (SO-34). `fase 1 · guida 61, 62, 65 · dec. 95`

| Che cosa succede | Saldo | Utile | Quando | Fase | Casella del Conto |
|---|---|---|---|---|---|
| Un cliente paga | + incasso | + incasso, − costo dei pezzi e delle buste (CL-159) | Al pagamento | 1 | Incassi |
| Ordine di merce, buste comprese | − merce e trasporto | − solo il trasporto | Alla conferma (ME-29) | 1 | Merce comprata; il trasporto in Trasporto |
| Arredo, lavoro, terreno | − prezzo | niente | Alla conferma | 1 | Costruzioni |
| Vendita di un arredo, o di un pezzo di edificio o piazzale | + rimborso (CO-70, CO-35) | niente | Subito | 1 | Costruzioni, in meno |
| Liquidazione di merce | + incasso (ME-97) | + incasso, − costo dei pezzi | Subito | 2 | Incassi 💡 |
| Utenze | − | − | A mezzanotte | 2 | Spese fisse |
| Detergenti | − | − | A mezzanotte | 3 | Spese fisse |
| Stipendi | − la settimana intera, o la parte di chi è arrivato a metà (SQ-90) | − un settimo al giorno (SO-20) | Saldo: lunedì alle 09:00 (SQ-89) | 3 | Personale |
| Licenziamento | − tutto ciò che è dovuto | − la penale | Subito (SQ-96) | 3 | Personale |
| Merce rubata o non battuta | niente | − costo dei pezzi | Rubata: quando il ladro sparisce (SQ-183). Non battuta: quando il cliente paga (SQ-82) | 3 | Nessuna: il saldo non cambia |
| Tasse | − | niente: hanno una riga a parte | Lunedì alle 09:00 | 2 | Tasse |
| Prestito ricevuto | + | niente | Subito | 2 | Prestiti, in più |
| Rata | − | − solo gli interessi | Lunedì alle 09:00 | 2 | Prestiti |

**SO-18 · 💡 L'ordine del lunedì.** Alle 09:00 si pagano prima gli stipendi, poi le tasse, poi le rate. `fase 2 · guida 61, 69`

**SO-19 · Quanto è costato un pezzo.** Vale il costo del catalogo, trasporto escluso. `fase 1 · guida 57, 61, 62`

**SO-20 · 💡 Le paghe pesano un po' ogni giorno.** Ogni giorno di calendario l'utile perde un settimo della paga di ogni persona, dal giorno dell'assunzione. Se per le ore già fatte si deve di più (SQ-90, SQ-97), la differenza pesa sull'ultimo giorno: la domenica, o quello in cui la persona se ne va. *Perché: altrimenti ogni lunedì sembrerebbe un disastro e gli altri giorni un affare.* `fase 3 · guida 61, 62`

**SO-21 · 💡 Le utenze.** Si contano i minuti in cui il negozio è stato aperto e quelli in cui è stato chiuso, e le caselle che l'edificio ha a mezzanotte, su tutti i piani. Il totale della giornata si arrotonda ai 10 centesimi. *Perché: chi riparte da zero deve farcela con 3 € al giorno, come nella guida; chi si ingrandisce lo sente.* `fase 2 · guida 61, 65`

| Ogni 100 caselle di edificio | Un'ora aperto o in chiusura | Un'ora chiuso |
|---|---|---|
| Fino a 200 caselle | 0,12 € | 0,03 € |
| Dalla casella 201 in poi | 1,20 € | 0,30 € |

| Edificio, aperto dalle 08 alle 20 | 155 caselle | 260 | 750 | 2.350 |
|---|---|---|---|---|
| Utenze al giorno | 2,80 € | 14,40 € | 102,60 € | 390,60 € |

**SO-22 · 💡 I detergenti.** Costano 10 centesimi per ogni minuto di pulizia scritto in SQ-122: 0,20 € una traccia, 0,50 € una macchia, 1 € lo sporco accumulato. Si pagano anche quando pulisce il proprietario. `fase 3 · guida 61, 65, 78`

**SO-23 · 💡 Le spese fisse.** Sono utenze e detergenti. Sono le uniche spese che cambiano con la difficoltà (PA-25). `fase 2 · guida 4, 61`

**SO-24 · 💡 Le tasse.** Sono il 10% dell'utile della settimana, da lunedì a domenica, se è sopra lo zero. Una settimana in perdita non paga niente, e la perdita non si scala da quella dopo. `fase 2 · guida 61`

**SO-25 · I soldi già impegnati.** Accanto al saldo si legge quanto è già da mettere da parte: le tasse calcolate fin qui sulla settimana in corso e le paghe maturate. Una paga matura come in SO-20. Il saldo cala solo quando si paga. `fase 2 · guida 61`

**SO-26 · Le prossime scadenze.** Per i sette giorni che vengono si leggono utenze, stipendi, tasse e rate, ognuna con giorno, ora, importo e saldo previsto dopo il pagamento. Il saldo previsto conta solo le uscite già certe: non prova a indovinare gli incassi. `fase 2 · guida 61, 62`

**SO-27 · La merce rubata.** Vale quanto è costata. Quella che si riprende a un ladro torna in vendita, quindi non è persa (SQ-183). Le vendite che si potevano fare non si aggiungono: sono un altro numero. `fase 3 · guida 61 · dec. 54`

**SO-28 · Quanto costa la sicurezza.** Varchi, telecamere ed etichette sono arredi, le guardie sono stipendi: nel conto compaiono lì, una volta sola. Il confronto con i furti è in SQ-151. `fase 3 · guida 61`

**SO-85 · 💡 Quanto costano i ladri.** Il negozio del giocatore normale a fine tappa, una settimana, senza che il proprietario insegua nessuno. La guardia ha tre stelle e costa 850 €. Nella fase 3 si prova la colonna del Minimarket, nella 5 le altre. *Perché: la sicurezza è una spesa, e in un negozio piccolo può costare più di ciò che salva.* `fase 3 · guida 61, 79 · dec. 54`

| Merce rubata in una settimana | Minimarket | Supermercato | Ipermercato |
|---|---|---|---|
| Nessuna sicurezza | 470 € | 1.420 € | 3.450 € |
| Una guardia | 300 € | 850 € | 2.110 € |
| Una guardia a tutte le ore | 90 € | 240 € | 580 € |
| Una guardia a tutte le ore e i varchi | 30 € | 80 € | 200 € |
| Tutto, anche telecamere, specchi e «Sorveglianza» | 0 € | 0 € | 0 € |

| Utile in più, rispetto a nessuna sicurezza | Minimarket | Supermercato | Ipermercato |
|---|---|---|---|
| Una guardia | −300 € | 60 € | 1.610 € |
| Una guardia a tutte le ore | −970 € | 170 € | 2.090 € |
| Una guardia a tutte le ore e i varchi | −920 € | 320 € | 2.470 € |
| Tutto, anche telecamere, specchi e «Sorveglianza» | −890 € | 400 € | 2.670 € |

Da sola una guardia copre l'uscita 37 ore e mezza su 84: per averla sempre ne servono poco più di due. L'utile in più mette insieme la merce che non sparisce, le paghe e i clienti che vengono volentieri dove c'è una guardia (CL-34); varchi, telecamere e specchi si pagano a parte, una volta sola.

La prova riesce se la merce rubata è quella della tabella, con uno scarto del 20% o di 30 €, e se una guardia a tutte le ore fa guadagnare di più nell'Ipermercato e di meno nel Minimarket.

**SO-29 · Il registro.** Ogni movimento del saldo è una riga, con giorno, ora, voce, importo e saldo dopo; un ordine è una riga sola, anche se arriva in due consegne (ME-27) o se riunisce più ordini automatici (SV-91). Le spese si possono vedere anche reparto per reparto. Riga per riga restano gli ultimi sette giorni, poi il totale di ogni voce per ogni giorno. `fase 1 · guida 61`

**SO-30 · Da ogni spesa a dove si cambia.** Selezionando una voce si apre il posto in cui si può fare qualcosa. `fase 2 · guida 61`

| Voce | Che cosa si apre |
|---|---|
| Stipendi | Turni e contratti |
| Utenze | Orari di apertura |
| Detergenti | Le macchie, zona per zona |
| Merce e trasporto | Gli ordini: quanti sono e quanti colli hanno |
| Costruzioni 💡 | Il Registro di quel giorno, sugli arredi e sui lavori |
| Merce persa, che non sta nel Conto ma nel riepilogo della sera | La merce liquidata, rubata o non battuta |
| Tasse, rate | Le scadenze |

**SO-31 · Rispetto alla settimana prima.** Ogni voce si confronta con la settimana precedente. Le tre che sono cresciute di più in euro dicono di quanto, «96,20 € in più». `fase 2 · guida 61`

**SO-32 · Quanto denaro è fermo.** Per ogni prodotto e per tutto il negozio si legge quanto è costata la merce che c'è, divisa fra sala e retro. `fase 2 · guida 61`

**SO-33 · 💡 Per quanti giorni basta.** Per ogni prodotto si dividono tutti i pezzi, anche quelli in viaggio, per quanti se ne vendono in media al giorno nell'ultima settimana. Se non se n'è venduto nessuno si legge «–». Accanto c'è quanto si incassa in media al giorno con quel prodotto. *Perché: prima di rimandare un ordine si vede che cosa finirà e quanto si perderebbe.* `fase 2 · guida 62`

---

## Il conto del giorno e le statistiche

**SO-34 · Il conto del giorno.** Dice dove sono andati i soldi: Incassi − Merce comprata − Costruzioni − Trasporto = **Soldi di oggi**, cioè di quanto è cambiato il saldo. Ogni movimento conta nel giorno in cui i soldi si muovono: un incasso quando il cliente paga, un ordine quando lo si conferma, anche se arriva domani. Si chiude a mezzanotte, anche se il negozio è aperto; ciò che si paga a mezzanotte è del giorno che finisce. Le caselle sono queste; la fase dice quando arrivano. *Perché: parole di Manuel, «al posto di merce venduta mettere merce comprata, quindi acquisti fatti; togliere poi il margine, e metterei al posto costruzioni comprate».* `fase 1 · guida 51, 52, 53, 62 · dec. 95`

| Casella | Che cosa contiene | Fase |
|---|---|---|
| Incassi | Tutto ciò che i clienti hanno pagato; dalla fase 2 anche la merce liquidata 💡 | 1 |
| − Merce comprata | Gli ordini pagati oggi, buste di carta comprese, senza il trasporto | 1 |
| − Costruzioni | Tutto ciò che si paga in «Costruisci»: arredi, muri, finestre, vetrate e porte; dalla fase 2 anche porzioni di edificio, piazzale e terreni, dalla 4 i rivestimenti (CO-112). Ciò che torna vendendo un arredo o togliendo un pezzo si toglie da qui 💡 | 1 |
| − Trasporto | Quello degli ordini pagati oggi | 1 |
| − Spese fisse | Utenze e, dalla fase 3, detergenti | 2 |
| − Tasse | Quelle pagate oggi | 2 |
| − Prestiti 💡 | Le rate, intere. Un prestito ricevuto entra qui, con il «+» | 2 |
| − Personale | Le paghe e i licenziamenti pagati oggi | 3 |
| = Soldi di oggi | Di quanto è cambiato il saldo | 1 |

- **Tutto ha una casella, e una sola** 💡: quale, lo dice l'ultima colonna di SO-17. Il capitale di partenza più i soldi di tutti i giorni fa sempre il saldo, in ogni momento, anche in rosso. Un controllo lo guarda in ogni partita automatica.
- **Una casella può andare al contrario** 💡. Se vendendo arredi torna più di quanto si è speso, «Costruzioni» è verde con il «+», e davanti ha un «+» al posto del «−».
- **Un giorno in cui si compra tanto è rosso, ed è normale.** Dalla fase 3 lo è anche il lunedì delle paghe.
- **Un ordine confermato non si annulla** (ME-29). Se un giorno si potrà, ciò che torna si toglierà da «Merce comprata» e da «Trasporto» 💡.
- **Merce venduta, margine, buste usate, merce persa e interessi** non sono soldi che si muovono oggi, o non in quella cifra: riguardano l'utile (SO-16), e fra le caselle non ci sono. Dalla fase 2 se ne legge solo il risultato, nella riga di SO-35.

**SO-35 · 👤 L'utile in una riga sotto il Conto.** «Utile della settimana 420 €, tasse da mettere da parte 42 €» (SO-24, SO-25). Le caselle restano quelle di SO-34. *Perché: chi paga le tasse vede da dove viene la cifra, e il Conto continua a dire i soldi.* `fase 2 · guida 61, 62 · dec. 95, 98`

- **L'utile è quello del periodo scelto:** nel conto di un giorno «Utile di venerdì 64,10 €, tasse da mettere da parte 6,41 €» ([f2-soldi](../finestre/f2-soldi.webp)).
- **Si paga la cifra della settimana** 💡 (SO-24): una giornata in perdita dice 0 €, ma abbassa le tasse delle altre, quindi la somma dei giorni può essere un po' più alta. Nella stagione si sommano le sue due settimane.
- **È sempre prima delle tasse** 💡, ovunque si parli di utile, anche per gli XP (SV-04). Sotto zero si legge con il meno, e le tasse sono 0 €.

**SO-77 · 💡 Quanto si conserva.** Le vendite di ogni prodotto restano giorno per giorno per 56 giorni, cioè un anno di gioco, poi settimana per settimana. I numeri ora per ora, cioè gente, fila e voci del conto, restano 28 giorni; quelli di un solo piano, reparto o prodotto 7. I totali di ogni giorno restano per sempre. *Perché: un salvataggio con ogni riga di un anno sarebbe troppo grande.* `fase 2 · guida 12, 50, 51`

**SO-36 · 💡 Giorno, settimana, stagione.** Per ognuno si leggono le caselle di SO-34, scontrini e scontrino medio, cioè incassi ÷ scontrini. L'utile c'è per tutti e tre, calcolato come in SO-16, nella riga di SO-35. Il margine si legge solo prodotto per prodotto (SO-40) 💡, perché nel Conto Manuel non lo vuole (decisione 95). La settimana va da lunedì a domenica; la stagione dura 14 giorni (PA-51). `fase 2 · guida 51`

**SO-37 · Confrontare due periodi.** Si confrontano solo periodi della stessa durata. `fase 2 · guida 51`

**SO-38 · 💡 Un periodo non ancora finito.** Si confronta con la stessa parte dell'altro, fino allo stesso giorno e alla stessa ora. Se quel giorno è di più di 28 giorni fa, o di più di 7 quando si filtra (SO-39), le sue ore non ci sono più (SO-77): tutti e due si fermano alla sera prima. In quel caso, nel primo giorno del periodo non c'è ancora niente da confrontare. *Perché: altrimenti di mercoledì la settimana sembrerebbe sempre andare male.* `fase 2 · guida 51`

**SO-39 · Filtrare.** Per piano, per reparto o per singolo prodotto. Scegliendo un giorno si apre il suo conto. `fase 2 · guida 51`

**SO-40 · Il dettaglio di un prodotto.** Pezzi venduti, incasso, costo, margine e margine di un pezzo. La redditività è il margine diviso l'incasso. Trasporto e personale restano fuori. `fase 2 · guida 51, 53`

**SO-41 · 👤 Venduti e non trovati.** Per ogni prodotto si legge quanti pezzi se ne sono venduti e quanti clienti non l'hanno trovato, perché mancava. Da ogni caso non trovato si apre la visita. **Sul prezzo non c'è nessun numero,** né quanti lo cercavano né quanti l'hanno lasciato lì: «lo capisci da quanto vendi e da che cosa dicono i clienti». *Perché: con quei numeri si ricava subito il prezzo giusto, che deve scoprire chi gioca.* La guida li mostrava: qui si cambia. `fase 2 · guida 22, 51, 53 · dec. 100`

**SO-42 · La classifica dei prodotti.** Si ordinano per incasso 💡, pezzi venduti, non trovati, margine in euro o margine per casella. «Richieste» e «casi persi» della guida non ci sono: direbbero quanti lasciano un prodotto per il prezzo (SO-41). `fase 2 · guida 51 · dec. 100`

**SO-43 · 💡 Quante caselle occupa un prodotto.** Sono quelle dei suoi arredi, in proporzione ai ripiani che gli sono assegnati: metà dei ripiani di una gondola da 4 caselle vale 2 caselle. `fase 2 · guida 51`

**SO-44 · 💡 Perché un ripiano è rimasto vuoto.** Per ogni prodotto si leggono le ore senza merce esposta, divise in due. Se nel retro ce n'era, mancava chi la portasse; se non ce n'era, mancava un ordine. *Perché: nel primo caso si guardano i turni, nel secondo gli ordini. Se il ripiano si svuota anche fra due rifornimenti puntuali, serve un arredo più grande.* `fase 2 · guida 22, 59`

**SO-45 · Il risultato di ogni reparto.** Incassi, merce venduta, personale e ciò che resta. Qui si giudica il reparto, non il saldo: conta ciò che è costata la merce venduta, non quella comprata oggi. Spese fisse, merce persa e personale comune stanno sotto, in righe loro: non si dividono fra i reparti. `fase 3 · guida 52`

**SO-46 · 💡 Di quale reparto è una paga.** Le paghe di cassieri e assistenti alle casse automatiche si dividono secondo i pezzi venduti, quelle di scaffalisti e magazzinieri secondo i minuti di lavoro. Pulizie, guardie, uffici e capi sono personale comune. `fase 3 · guida 52`

**SO-47 · La produttività.** Si confrontano persone con lo stesso ruolo, nelle stesse ore. Le ore attive sono quelle passate a fare un incarico, senza pause e attese. `fase 3 · guida 52`

| Ruolo | Che cosa si conta |
|---|---|
| Cassiere | Pezzi battuti per ogni ora alla cassa |
| Scaffalista | Ripiani riforniti per ogni ora attiva |
| Addetto alle pulizie | Macchie tolte e minuti per ognuna |
| Guardia | Interventi e valore della merce recuperata |
| Gli altri | Lavori finiti per ogni ora attiva |

**SO-48 · Prima di dire che uno è lento.** Accanto al numero si legge come sono passate le altre ore: nessuno in fila, in pausa, senza una postazione libera, stanco. Si legge anche quanti clienti c'erano in quelle ore e quanto hanno aspettato. `fase 3 · guida 52`

---

## Sotto zero

**SO-49 · Si gioca anche in rosso.** Con il saldo sotto zero si può fare tutto ciò che non costa: servire, rifornire, spostare, vendere arredi e merce, cambiare prezzi, salvare. In più si può ordinare il collo di buste di ME-113. I clienti non se ne accorgono. `fase 2 · guida 64`

**SO-50 · 💡 Il rosso non costa interessi.** Un saldo sotto zero resta quello che è: cambia solo con incassi e pagamenti. `fase 2 · guida 64`

**SO-51 · Che cosa può mandare in rosso.** Utenze, detergenti, tasse, rate e licenziamenti si pagano comunque. Merce, arredi, lavori e terreni no: senza soldi non si comprano (SO-14), tranne un collo di buste quando non ce n'è più nessuna (ME-113). Nemmeno le paghe: se i soldi non bastano restano da pagare (SQ-92). `fase 2 · guida 64`

**SO-52 · Come se ne esce.** Quando il saldo è sotto zero un avviso apre le tre cose da guardare, quattro dalla fase 3, ognuna con la sua cifra. Se nemmeno vendendo tutto si arriva a una cassa e a un collo di merce, l'avviso lo dice e ricorda che si può cominciare una partita nuova (PA-29). `fase 2 · guida 64, 65`

| Che cosa | Che cifra si legge |
|---|---|
| Merce ancora da vendere | Quanto vale ai prezzi di oggi |
| Merce da liquidare e arredi da rivendere | Quanto si incasserebbe |
| Scadenze dei prossimi sette giorni | Quanto si deve pagare |
| Persone da licenziare (fase 3) | Quanto costa subito e quanto si risparmia a settimana |

**SO-53 · Accorciare un turno non fa risparmiare.** La paga della settimana è fissa (SQ-88). L'avviso lo ricorda. `fase 3 · guida 61, 64`

**SO-54 · 💡 Una paga saldata in ritardo.** Pesa sull'utile nei giorni in cui è maturata (SO-20), non in quello in cui si paga. `fase 3 · guida 62, 64`

---

## Il prestito

**SO-55 · 💡 Quando si può chiedere.** Dopo quattordici giorni di apertura. *Perché: prima di prestare, la banca vuole vedere come va il negozio. E nelle prime ore si impara il gioco: con un prestito dopo sette giorni il Negozietto durerebbe la metà.* `fase 2 · guida 65, 66`

**SO-56 · 💡 Quanto presta la banca.** Le rate di una settimana, vecchie e nuove insieme, possono arrivare al massimo a un terzo dell'utile di una settimana media. Si contano gli ultimi 14 giorni di apertura. L'importo si sceglie a passi di 100 €, da 500 € in su. `fase 2 · guida 65`

**SO-57 · 💡 Quando dice di no.** Se quell'utile è zero o meno, se c'è una paga in arretrato, o se il massimo non arriva a 500 €. Si legge quale dei tre motivi vale e che cosa cambierebbe la risposta. `fase 2 · guida 65`

**SO-58 · 💡 Dieci rate.** Sono uguali, una ogni lunedì alle 09:00. La prima è il primo lunedì ad almeno sette giorni dalla firma. `fase 2 · guida 65`

**SO-59 · Quanto costa un prestito.** Si restituisce il 10% in più di quanto si è ricevuto. In ogni rata un decimo del prestito riduce il debito, il resto sono interessi. `fase 2 · guida 61, 65`

**SO-60 · Prima di firmare.** Si leggono importo, interessi, totale da restituire e tutte e dieci le date, ognuna con le altre scadenze di quel giorno. `fase 2 · guida 61, 65`

**SO-61 · Una rata si paga sempre.** Anche se porta il saldo sotto zero: una rata non resta mai arretrata. `fase 2 · guida 64, 65`

**SO-62 · 💡 Più prestiti.** Se ne può avere più di uno, finché le rate stanno nel limite. `fase 2 · guida 65`

---

## Quanto conviene spendere

**SO-64 · Quanto costano le cose.** I prezzi del catalogo restano dentro queste fasce. Gli scaffali da magazzino stanno fra le scaffalature, tranne il portapallet (122), che sta con celle e compattatori fra le attrezzature industriali. Le vetrine per salumi e formaggi (052, 053 e 054) stanno fra i frigoriferi. `fase 1 · guida 59`

| Categoria | Da | A | Che cosa cambia fra i modelli |
|---|---|---|---|
| Scaffalature | 150 € | 1.500 € | Capienza, lati, ripiani |
| Frigoriferi | 800 € | 6.000 € | Porte, volume, ripiani |
| Congelatori | 1.000 € | 8.000 € | Un lato o due |
| Casse con cassiere | 600 € | 4.500 € | Spazio sul nastro, velocità |
| Casse automatiche | 5.000 € | 15.000 € | Quanti terminali |
| Attrezzature industriali | 2.000 € | 25.000 € | Capacità di lavoro o di deposito |
| Scale mobili | 25.000 € | 60.000 € | Quante persone passano |
| Montacarichi | 30.000 € | 80.000 € | Carico e tempi |
| Ascensori | 40.000 € | 100.000 € | Capienza e piani serviti |

**SO-65 · Aperta non vuol dire alla portata.** Una cosa sbloccata nell'albero può ancora costare troppo. Resta in vista con il suo prezzo e quanto manca. `fase 1 · guida 59`

**SO-66 · 💡 Quanto costerà ogni giorno.** Ingrandendo l'edificio, accanto al totale si leggono le utenze in più al giorno. Per un arredo no: le utenze dipendono solo da caselle e ore (SO-21), e direbbe sempre zero. Dalla fase 3, se è una postazione, si legge anche un settimo della paga di un full-time da tre stelle, con scritto «se assumi». `fase 2 · guida 59`

**SO-67 · 💡 Quante vendite servono.** Si legge anche a quanti scontrini corrisponde la spesa: il prezzo diviso il margine di uno scontrino medio degli ultimi sette giorni. `fase 2 · guida 23, 59`

**SO-68 · 💡 Fra quanto si potrà comprare.** Se i soldi non bastano si legge fra quanti giorni basteranno: ciò che manca diviso l'utile medio degli ultimi sette giorni, arrotondato per eccesso. Se l'utile non è sopra zero non si legge niente. `fase 2 · guida 63`

---

## Quanto dura la partita

Questi numeri vengono da partite simulate, quasi tutte fatte prima di costruire il gioco: dicono com'è stato pensato. **Nella fase 2 non si misura quanto si guadagna né quanto dura il Negozietto** 💡: lo giudica Manuel giocando. Le partite automatiche cercano errori e conti che non tornano ([partite-automatiche.md](../tecnica/partite-automatiche.md), 1). *Perché: la partenza lenta è voluta (decisione 83), i prezzi li ritocca lui, e una misura da rifare a ogni cambiamento costa giorni.*

**SO-78 · 💡 Di quanto possono sbagliare.** I numeri simulati non contano le buste di carta, che tolgono all'utile circa il 2%, o meno. Valgono con uno scarto: il 10% per i negozi di SO-75 e le ore di SO-74, il 30% per le prime settimane, la metà in più o in meno per le rinunce. Fuori da questi limiti si guardano le leve di SO-76, ma nella fase 2 nessuno li misura. `fase 2 · guida 66`

**SO-71 · 💡 Le prime settimane.** Sono tre modi di giocare, tutti senza prestiti. L'esperto apre con tre scaffali, riordina quattro volte al giorno e tiene da parte poco; il normale apre con due; il tranquillo tiene sempre una riserva e compra una sera su due. I numeri vengono dalle regole vere, venti partite per giocatore, e il giorno è quello in cui ci è arrivata metà delle partite. *Perché così lenta: è voluto (decisione 83). Il primo frigo si deve guadagnare.* Il proprietario porta due colli per viaggio (ME-58): la partenza è un po' più svelta, e non si compensa niente (decisione 94). `fase 1 · guida 58, 66 · dec. 71, 72, 83, 94`

| | Esperto | Normale | Tranquillo |
|---|---|---|---|
| Secondo scaffale | prima di aprire | prima di aprire | prima di aprire |
| Terzo scaffale | prima di aprire | giorno 1 | giorno 2 |
| Primo frigo, 1.000 € | giorno 11 | giorno 11 | giorno 17 |
| Scaffale di deposito | giorno 11 | giorno 12 | giorno 6 |
| Utile del primo giorno | 54 € | 41 € | 25 € |
| Utile al giorno, prima settimana | 87 € | 84 € | 72 € |
| Utile al giorno, seconda settimana | 122 € | 113 € | 101 € |
| Utile al giorno, terza settimana | 177 € | 175 € | 133 € |

**Misurata di nuovo il 1° gennaio 2027,** con due colli per viaggio: i giocatori finti di `tests/rules/player.ts` rifornendo un ripiano ne mettono in lista anche un secondo. Con un collo solo gli utili erano 51, 86, 115 e 173 € per l'esperto, 38, 82, 106 e 169 € per il normale, 23, 69, 100 e 123 € per il tranquillo. Il primo frigo arriva negli stessi giorni. Chi clicca un ripiano alla volta, come prima, guadagna quanto prima.

**La misura del 29 dicembre 2026.** Prima la terza settimana dava 195 €, 191 € e 127 €. Il gioco non è cambiato: è cambiato che cosa mettono nel frigo. Prima c'erano uova e mozzarella, adesso ci sono i primi cinque prodotti del Banco frigo, come dice la regola ([partite-automatiche.md](../tecnica/partite-automatiche.md), 3): latte, latte senza lattosio, yogurt, burro e panna. I clienti e gli scontrini sono gli stessi, ma latte senza lattosio e panna si chiedono meno e rendono meno: lo scontrino medio dell'esperto passa da 4,85 a 4,19 €. Le altre differenze, pochi euro e i giorni del tranquillo, le fa la sorte: lui compra una sera su due, e con cento partite il deposito torna al giorno 4.

In ore vere, il giocatore normale compra il frigo dopo circa due ore e tre quarti. Quasi ogni sera ha i soldi per uno scaffale piccolo e un collo di riso, che insieme costano 172 €. La difficoltà non cambia questi numeri: conta dalla fase 2 (PA-24).

**Che cosa cambia dopo la fase 1.** Il portacestini, 500 €, si può comprare dalla fase 2 (decisione 101), il primo dipendente dalla 3. Prima della decisione 83 il dipendente arrivava il giorno 8, 9 o 14: adesso arriva più tardi. Questi numeri non si rimisurano.

**SO-72 · 💡 Mai solo aspettare.** Finché resta un reparto da aprire, 98 sere su 100 c'è qualcosa di utile che si può comprare entro quattro giorni di gioco (un'ora vera), contando anche un prestito; nelle altre si aspetta al massimo sei giorni. Nelle prime due settimane basta un giorno, senza prestiti. «Utile» vuol dire che fa salire il guadagno di ogni giorno, o che fa posto a ciò che lo fa salire: un terreno, uno scaffale di magazzino. *Perché: la guida chiede di misurare quanto passa fra due decisioni utili.* `fase 5 · guida 66`

**SO-79 · 💡 Sempre qualcosa di piccolo.** Dal primo giorno c'è almeno una cosa che si vede in negozio, costa meno di 100 € e non chiede punti: un muro con finestra, 80 € (CO-38). Cambiare colore a pareti e pavimenti è gratis (CO-112). *Perché: anche chi risparmia per il frigo deve poter fare qualcosa che si vede.* `fase 1 · guida 66 · dec. 47, 79`

**SO-73 · 💡 Mai tutto subito.** Nel Medio fra due acquisti dell'elenco ([partite-automatiche.md](../tecnica/partite-automatiche.md), sezione 5) passano in media da 5 a 7 giorni di gioco. *Perché: se si può comprare ogni espansione appena la si vede, tenere aperti più reparti costa troppo poco.* `fase 5 · guida 66`

**SO-80 · 💡 Quando finisce una tappa, in questi conti.** Quando il negozio è diventato quello della sua colonna in SO-75; chi salta degli acquisti (SO-82) finisce la tappa con l'ultimo acquisto della sua riga. Per il Negozietto servono il primo frigo, il primo dipendente e venti prodotti; nella fase 2, al posto del primo dipendente, bastano 500 € in cassa per il primo stipendio (SV-125). Il nome che si legge sul tablet segue quella regola, e può cambiare prima o dopo. `fase 2 · guida 66, 90`

**SO-74 · Quante ore.** La prima colonna è l'obiettivo della guida, le altre vengono da partite simulate nel Medio. Una giornata sono 15 minuti veri, 12 di apertura e 3 di preparazione: le notti si saltano e le pause non si contano. Il Negozietto durerà più di così: queste ore sono di prima della decisione 83, che sposta il primo frigo cinque o sei giorni più in là. Quanto dura davvero lo dice Manuel, giocando alla fine della fase 2. Le altre tappe si guardano dalla fase 3, quando ci sono la squadra e le paghe. *Perché: la guida conta le ore «di gioco attivo». Chi mette in pausa per costruire con calma ci mette di più.* `fase 5 · guida 14, 66`

| Tappa | Guida | Senza un acquisto inutile | Esperto | Normale | Tranquillo |
|---|---|---|---|---|---|
| Negozietto | 4–7 ore | 5 | 5 | 5 | 6 |
| Minimarket | 8–13 | 13 | 15 | 20 | 27 |
| Supermercato | 16–25 | 24 | 27 | 32 | 39 |
| Ipermercato | 20–35 | 14 | 21 | 26 | 30 |
| Direzione | 12–20 | 5 | 8 | 9 | 9 |
| In tutto | 40, 60 o 100 | 61 | 75 | 92 | 111 |

Per gli arrotondamenti una somma può non tornare di un'ora. Rispetto alla guida il Minimarket e il Supermercato durano di più, la Direzione di meno; il totale del giocatore normale è vicino alle 100 ore.

**SO-82 · 💡 Come giocano i quattro.** Le prime settimane sono in SO-71; dal Minimarket in poi i quattro giocatori di SO-74 fanno come nella tabella. L'elenco degli acquisti, e ciò che serve per rifare le stesse partite, è in [partite-automatiche.md](../tecnica/partite-automatiche.md). `fase 3 · guida 66`

| | Senza un acquisto inutile | Esperto | Normale | Tranquillo |
|---|---|---|---|---|
| Prestito, il lunedì, se manca qualcosa per il prossimo acquisto | fino al massimo | fino al massimo | fino a metà del massimo | mai |
| Quanto guadagna, rispetto a un negozio senza sprechi | 100% | 95% | 88% | 80% |
| Soldi che tiene da parte | 0,4 riserve | 0,6 | 1 | 1,5 |
| Quando ha i soldi, compra | la sera stessa | la sera stessa | la seconda sera | la quarta sera |
| Che cosa compra prima, dentro la tappa | ciò che rende di più per ogni euro | come il primo | segue l'elenco | segue l'elenco |

La riserva intera è la merce venduta in un giorno più un quinto, due giornate di paghe e 100 €. Le paghe già maturate, le tasse e la rata del lunedì non contano fra i suoi soldi.

Il primo gioca per arrivare presto al nome Direzione (SV-125): 280 persone insieme, e nessuna postazione coperta da lui. Salta dodici acquisti: luci e insegne, gastronomia, forno, bagni, secondo piano, bricolage, sport, quattro casse, scala mobile, 40 posti auto, capienza doppia, atrio. Li salta perché per quel nome non servono: i reparti si ripagano lo stesso (SO-84), ma tardi.

**SO-83 · 💡 Quante ore nelle altre difficoltà.** Rispetto al Medio, il giocatore normale ci mette circa un decimo in meno nel Facile e circa un quarto in più nel Difficile. *Perché: la difficoltà si sceglie una volta sola, quindi si deve sentire; ma nessuna deve diventare una punizione.* `fase 5 · guida 4, 66 · dec. 42, 50`

| Ore in tutto, circa | Senza un acquisto inutile | Esperto | Normale | Tranquillo |
|---|---|---|---|---|
| Facile | 58 | 72 | 82 | 101 |
| Medio | 61 | 75 | 92 | 111 |
| Difficile | 73 | 91 | 114 | 135 |

**SO-75 · 💡 I conti a fine tappa.** Il negozio del giocatore normale, mandato avanti senza sprechi: lui ne ottiene l'88% (SO-82). Per il Negozietto è la terza settimana, con i prodotti dell'ultima sera. `fase 5 · guida 45, 59, 66`

| | Negozietto | Minimarket | Supermercato | Ipermercato | Direzione |
|---|---|---|---|---|---|
| Prodotti in sala | 20 | 64 | 144 | 244 | 244 |
| Caselle di edificio | 155 | 275 | 737 | 2.307 | 2.307 |
| Posti auto | 4 | 8 | 36 | 108 | 148 |
| Attrattiva | 52 | 66 | 78 | 88 | 90 |
| Gruppi al giorno | 100 | 228 | 476 | 678 | 716 |
| Scontrini al giorno | 90 | 212 | 437 | 641 | 683 |
| Scontrino medio | 7 € | 13 € | 23 € | 43 € | 43 € |
| Incasso al giorno | 650 € | 2.810 € | 9.900 € | 27.700 € | 29.500 € |
| Merce venduta, sull'incasso | 52% | 50% | 52% | 52% | 52% |
| Personale, sull'incasso | 6% | 23% | 21% | 15% | 16% |
| Full-time che servono | mezzo | 6 | 18 | 37 | 42 |
| Utile al giorno | 250 € | 640 € | 2.440 € | 8.400 € | 8.600 € |
| Speso nella tappa | 4.870 € | 22.600 € | 113.000 € | 356.000 € | 144.000 € |

**SO-76 · 💡 I valori di partenza e che cosa spostano.** Ogni riga cambia una cosa sola. La partita normale dura 92 ore. `fase 5 · guida 66`

| Leva | Valore di partenza | Dove si cambia | Se diventa | Ore |
|---|---|---|---|---|
| Margine del prezzo consigliato | in media 50% | SO-12, catalogo | 5 punti in meno | 115 |
| | | | 5 punti in più | 77 |
| Paghe | da 500 a 1.500 € a settimana | SQ-20 | il 20% in più | 110 |
| Abitanti intorno | 10.948 gruppi | CL-08 | il 15% in meno | 104 |
| Tasse | 10% | SO-24 | 20% | 102 |
| Edificio | 25 € a casella, 40 € ai piani | CO-38 | il doppio | 100 |
| Arredi e merce per riempirli | – | catalogo | il 30% in più | 96 |
| Utenze | 0,12 € e 1,20 € | SO-21 | il doppio | 94 |

**SO-81 · 💡 Vince chi ha di tutto.** Fra le partite automatiche ce ne sono alcune con gli stessi soldi e negozi diversi, di ogni tipo il migliore. La prova riesce se il vario guadagna almeno il doppio di uno con una cosa sola o senza alimentari, un quarto più di uno piccolo e, rispetto a uno con soli alimentari, un decimo in più nella fase 3 e un quarto in più nella fase 4. La riga dell'olio è di quando costava 8,90 € (decisione 83): il prodotto migliore da solo si cerca da capo nella fase 3. Nella fase 3 si usano i prodotti delle fasi 1, 2 e 3; nella fase 4, con tutti i reparti, si rifà da capo. *Perché: quando il modo migliore di vincere è il più brutto, la voglia passa.* `fase 3 · guida 66 · dec. 44`

| Utile al giorno | Fase | Con circa 27.000 € | Con circa 140.000 € | Con circa 500.000 € |
|---|---|---|---|---|
| Una cosa sola, la migliore delle fasi 1, 2 e 3: l'olio d'oliva | 3 | 120 € | 150 € | – |
| Senza alimentari: Pulizia, Cura, Animali e Cucina | 3 | −10 € | 0 € | – |
| Piccolo e normale: 30 prodotti | 3 | 300 € | 410 € | – |
| Solo alimentari | 3 | 660 € | 2.180 € | – |
| **Vario** | 3 | 800 € | 2.830 € | – |
| Una cosa sola, la migliore di tutte: la focaccia | 4 | 210 € | 260 € | – |
| Una cosa sola: i telefoni | 4 | −90 € | −90 € | – |
| Senza alimentari | 4 | 70 € | 790 € | 1.150 € |
| Solo alimentari | 4 | 660 € | 2.380 € | 2.970 € |
| **Vario** | 4 | 900 € | 3.520 € | 8.270 € |

Sono, arrotondate, le somme spese fino alla fine del Minimarket, del Supermercato e dell'Ipermercato (SO-75). Con la prima si aprono quattro o cinque reparti oltre alla Dispensa. Con la seconda, nella fase 3, il negozio migliore è quello che li ha tutti e quindici. Con la terza il vario è il negozio di SO-75, con tutti i 24 reparti. Che cosa vende ogni negozio è in [partite-automatiche.md](../tecnica/partite-automatiche.md).

**SO-84 · 💡 Un reparto nuovo conviene sempre.** Chi può permettersi uno dei nove reparti che si comprano di rado (CL-156) ci guadagna, in qualunque ordine li apra. La prova prende il negozio di SO-75 e lo manda avanti cinque settimane, con e senza quel reparto. Riesce se il reparto si ripaga entro 90 giorni alla fine del Supermercato, ed entro 120 quando è l'ultimo che manca nell'Ipermercato. *Perché: se di un reparto si può fare a meno, metà dell'albero non la compra nessuno.* `fase 4 · guida 66 · dec. 44`

| Reparto | Costo | Alla fine del Supermercato: guadagno in più al giorno | Si ripaga in | Ultimo dell'Ipermercato: guadagno in più al giorno | Si ripaga in |
|---|---|---|---|---|---|
| Moda | 10.450 € | 394 € | 27 giorni | 377 € | 35 giorni |
| Cartoleria e libri | 4.950 € | 209 € | 24 | 68 € | 93 |
| Giocattoli | 7.250 € | 299 € | 24 | 205 € | 43 |
| Cucina e tavola | 5.250 € | 223 € | 24 | 119 € | 55 |
| Elettronica | 19.450 € | 807 € | 24 | 1.210 € | 18 |
| Elettrodomestici | 15.000 € | 472 € | 32 | 554 € | 32 |
| Arredamento | 19.000 € | 353 € | 54 | 349 € | 66 |
| Sport e tempo libero | 10.250 € | 218 € | 47 | 192 € | 67 |
| Bricolage e giardino | 8.000 € | 182 € | 44 | 111 € | 91 |

Il costo comprende arredi, merce e caselle di edificio. Nell'Ipermercato si costruisce al secondo piano, e il reparto costa fino al 27% in più. Dal guadagno sono già tolte paghe, utenze, furti e tasse. Chi apre uno di questi reparti già alla fine del Minimarket ci guadagna lo stesso, ma lo ripaga in 60-180 giorni, il Bricolage in circa 250.

Lo stesso vale per i reparti di tutti i giorni, provati insieme a quelli che l'albero apre con loro ([partite-automatiche.md](../tecnica/partite-automatiche.md), sezione 9): alla fine del Supermercato, con ognuno il negozio deve guadagnare più che senza.

---

## Esempi che devono tornare

**SO-E1 · Tre prezzi per il latte (guida 57).** Un collo da 24 costa 14,40 €, una bottiglia 0,60 €. Il consigliato è 1,60 €. Lo cercano 34 clienti, articolo normale, profilo senza spostamento.

| Prezzo | Vendute | Incasso | Margine |
|---|---|---|---|
| 1,40 € | 30 | 42,00 € | 24,00 € |
| 1,60 € | 26 | 41,60 € | 26,00 € |
| 1,90 € | 16 | 30,40 € | 20,80 € |

**SO-E2 · Il latte in un giorno (guida 51).** 26 bottiglie vendute: incasso 41,60 €, costo 15,60 €, margine 26,00 €, 1,00 € a bottiglia, redditività 62,5%. Nella sua pagina si legge «Venduti 26» e «Non trovati 8» (SO-41).

**SO-E3 · Una settimana di incassi (guida 51).** 720 + 810 + 780 + 930 + 1.050 + 1.200 + 990 = 6.480 €. Il sabato ha 480 € di margine e 100 € di utile: i conti sono in SO-E5. Scegliendolo si apre il suo Conto, che dice i soldi (SO-34).

**SO-E4 · Perché il 40% di margine non basta (guida 51, 52).** La settimana di pag. 51 con i costi di pag. 52 tutti i giorni: margine 6.480 × 40% = 2.592 €; meno personale 1.680 €, spese comuni 700 € e perdite 280 €. Restano −68 €: sono in utile solo venerdì (40 €), sabato (100 €) e domenica (16 €). Con il 50% di margine la stessa settimana chiude a +580 €.

**SO-E5 · Un sabato per reparto (guida 52).**

| Reparto | Incassi | Merce | Personale | Resta |
|---|---|---|---|---|
| Dispensa | 500 € | 300 € | 80 € | 120 € |
| Freschi | 400 € | 260 € | 100 € | 40 € |
| Casa | 300 € | 160 € | 60 € | 80 € |
| Totale | 1.200 € | 720 € | 240 € | 240 € |

240 − 100 di spese comuni − 40 di merce persa = 100 € di utile.

**SO-E6 · Chi rende quanto (guida 52).** Cassiere: 240 pezzi in 2 ore = 120 all'ora, cioè 24 clienti da 5 pezzi: a una cassa compatta sono 54 minuti su 60 (CL-86). Scaffalista: 18 ripiani in 3 ore attive = 6 all'ora. Pulizie: 8 macchie in 40 minuti = 5 minuti l'una. Guardia: 2 interventi, 35 € recuperati.

**SO-E7 · I primi 1.500 € (guida 58, corretta).** Uno scaffale piccolo tiene 30 pezzi di un prodotto solo. I 400 € di merce della guida non entrano nemmeno nei sei posti dello scarico: sei colli di riso costano 120 €. Questa spesa invece si può fare.

| Acquisto | Costo | Saldo |
|---|---|---|
| Cassa compatta | 600 € | 900 € |
| Scaffale piccolo per il riso | 150 € | 750 € |
| Scaffale piccolo per le penne | 150 € | 600 € |
| 3 colli di riso (30 pezzi) e 1 di penne (24 pezzi) | 72 € | 528 € |
| 1 collo di buste di carta (100 buste) | 5 € | 523 € |
| Trasporto di 5 colli | 4 € | 519 € |

Con ciò che resta si compra un terzo scaffale con la sua merce, oppure si tiene da parte. Un portacestini (500 €, dalla fase 2) qui non conviene: lascerebbe 19 €.

Il Conto di quel giorno, prima di aprire (SO-34): Incassi 0 − Merce comprata 77 − Costruzioni 900 − Trasporto 4 = −981 €. E 1.500 − 981 = 519 €, il saldo.

**SO-E8 · Un avviso alla prima spesa (guida 58).** Con 1.500 €, sette scaffali piccoli lasciano 450 €: l'avviso dice che non bastano per una cassa da 600 €. Confermando lo stesso, il saldo è 450 €.

**SO-E9 · Utile di 100 €, ma meno soldi (guida 53, 62).** È lunedì, il saldo è 2.000 €. La squadra costa 1.680 € a settimana. È stata assunta il giorno prima e la domenica non ha lavorato: alle 09:00 se ne paga un settimo, cioè 240 €. La settimana prima è finita in perdita, quindi niente tasse.

| Voce | Utile | Saldo |
|---|---|---|
| Vendite incassate | +1.200 € | +1.200 € |
| Merce venduta | −720 € | 0 € |
| Stipendi | −240 € | −240 € |
| Spese fisse | −100 € | −100 € |
| Merce persa | −40 € | 0 € |
| Nuove scorte | 0 € | −1.000 € |
| Totale | +100 € | −140 € |

Il saldo finale è 1.860 €. La merce in negozio vale 240 € in più: 1.000 comprati − 760 usciti. Per le tasse si mettono da parte 10 €.

Nel Conto di quel giorno si legge la colonna del saldo: Incassi 1.200 − Merce comprata 1.000 − Spese fisse 100 − Personale 240 = −140 €. Dalla fase 2 i 100 € di utile si leggono nella riga sotto (SO-35).

**SO-E11 · Quanto ci vuole (guida 63).** Mancano 10.000 € e l'utile medio è 200 € al giorno: 50 giorni.

**SO-E12 · Lunedì alle 08:00, −90 € (guida 64).** Nessun dipendente, nessun pezzo da vendere, qualche busta ancora nella cassa, uno scaffale grande vuoto. Ordinare è rifiutato: per un collo di riso «Ti mancano 112 €». Si può vendere lo scaffale, spostare la cassa, aprire e salvare.

**SO-E13 · Ripartire con uno scaffale (guida 65).**

| Che cosa si fa | Movimento | Saldo |
|---|---|---|
| | | −90 € |
| Si vende lo scaffale grande, pagato 380 € | +114 € | 24 € |
| Si ordina un collo di riso: 10 confezioni da 2 €, più il trasporto | −22 € | 2 € |
| Dieci clienti ne comprano una a testa, a 3 € | +30 € | 32 € |
| Utenze 2,80 € e una traccia pulita 0,20 € | −3 € | 29 € |

Utile del giorno: 30 − 20 − 2 − 3 e dieci buste, 0,50 €: 4,50 €. Le buste erano già pagate, quindi il saldo non le conta. Lo scaffale ha perso 266 € di valore, che nell'utile non compaiono. Nella fase 2, senza ancora la pulizia, il saldo finale è 29,20 €.

Nel Conto: Incassi 30 − Merce comprata 20 + Costruzioni 114 − Trasporto 2 − Spese fisse 3 = +119 €, da −90 a 29. «Costruzioni» è positiva perché si è solo venduto.

**SO-E14 · Un prestito di 1.000 € (guida 65).** Dieci rate da 110 €: 1.100 € in tutto, 100 € di interessi. Alla firma il saldo sale di 1.000 €, che nel Conto sono in «Prestiti» con il «+», e l'utile non cambia. Ogni rata toglie 110 € dal saldo, 10 € dall'utile e 100 € dal debito. Servono almeno 330 € di utile a settimana, perché la rata non deve superare un terzo.

**SO-E15 · Quanto può chiedere il giocatore normale.** Dopo due settimane ha guadagnato in media 212,50 € al giorno, cioè 1.487,50 € a settimana. Un terzo è 495,83 €: con rate da 110 € ogni 1.000 €, il massimo è 4.500 €.

**SO-E16 · Le tasse di una settimana.** Utile di 1.351 €: si pagano 135,10 € il lunedì alle 09:00, dopo gli stipendi. Con un utile di −68 € si pagano 0 €, e la settimana dopo riparte da zero.

---

## Da dove viene

| Pagina | Regole | Che cosa non è qui |
|---|---|---|
| 51 | SO-34, SO-36–SO-43, SO-77, SO-E2, SO-E3, SO-E4 | I mesi della guida sono diventati stagioni |
| 52 | SO-34, SO-45–SO-48, SO-E4, SO-E5, SO-E6 | La mappa dei percorsi: SV-99 |
| 57 | SO-02–SO-09, SO-11, SO-12, SO-19, SO-E1 | Aprire una famiglia e ordinarla sono due decisioni: SV-24, ME-24. Il calendario non cambia i prezzi: PA-54. Provare due prezzi nella stessa giornata: si salva, si prova e si torna indietro (PA-E11) |
| 58 | SO-13, SO-71, SO-E7, SO-E8 | Che cosa c'è già nel lotto: PA-27 |
| 59 | SO-15, SO-44, SO-64–SO-67, SO-75 | I banchi serviti: nessuno sta dietro un banco (decisione 35) |
| 61 | SO-01, SO-17–SO-32, SO-35, SO-53, SO-59, SO-60, SO-85 | Le pause pagate: cap. 6. Il negozio è già allacciato: luce e acqua non hanno una spesa iniziale |
| 62 | SO-01, SO-16, SO-17, SO-19, SO-20, SO-26, SO-33–SO-35, SO-54, SO-E9 | |
| 63 | SO-68, SO-E11 | Rivedere un'ora con un altro progetto: «Prova turno» non c'è (decisione 57). Si salva, si prova e, se va male, si torna indietro: PA-E11 |
| 64 | SO-14, SO-49–SO-54, SO-61, SO-E12 | Sette giorni per una paga: SQ-94. Gli scaffali vuoti: CL-22. Ricominciare: PA-29 |
| 65 | SO-17, SO-21, SO-22, SO-52, SO-55–SO-62, SO-E13, SO-E14 | Il rimborso degli arredi: CO-70. Il trasporto: ME-25 |
| 66 | SO-11, SO-12, SO-55, SO-71–SO-76, SO-78–SO-84 | Quanta esperienza serve: cap. 7. Con il giocatore normale il totale resta fra 60 e 100 ore. Rispetto alla guida il Minimarket e il Supermercato durano sette ore in più, la Direzione tre in meno: si ritocca nella fase 5 |

Dalle pagine di altri capitoli: 4 in SO-10, SO-11, SO-23, SO-83; 12 in SO-77; 14 in SO-74; 22 in SO-41, SO-44; 23 in SO-67; 38 in SO-09; 39 in SO-06; 45 in SO-75; 50 in SO-77; 53 in SO-02, SO-34, SO-40, SO-41, SO-E9; 69 in SO-18; 78 in SO-22; 79 in SO-85; 90 in SO-80.
