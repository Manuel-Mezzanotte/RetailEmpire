// Le voci del manuale (SC-157, SC-158), nell'ordine in cui si leggono, e ciò che ci sta intorno. Ogni fase aggiunge le sue (SC-159).
// Una voce risponde a una domanda che si fa chi gioca, con le parole che si leggono sui pulsanti. `goTo` è il suo «Portami lì»: una pagina, o
// `shop`, il negozio, per ciò che si fa cliccando un arredo, o `checkout` senza dire quale: la prima cassa che c'è (docs/TECNICA.md, 6).
import type { ManualEntry, Topic } from '../sentences'

export const manualPage = {
  buttons: { goThere: 'Portami lì' },
  words: { sections: 'Argomenti', questions: 'Domande', search: 'Cerca nel manuale', nothing: 'Non c’è niente con questa parola.' },
} satisfies Topic

export const manual: readonly ManualEntry[] = [
  {
    id: 'first-steps', section: 'Primi passi', question: 'Da dove comincio?', lines: [
      { text: 'Compra una cassa', where: 'Costruisci › Casse, «Compra», poi un punto dove la sagoma è verde' },
      { text: 'Compra uno scaffale', where: 'Costruisci › Scaffali, allo stesso modo' },
      { text: 'Ordina la merce e le buste di carta', where: 'Prodotti › Ordina, «Aggiungi» sul prodotto e sulle buste, in «Materiali»; «Guarda e paga», poi «Paga»' },
      { text: 'Fai partire il tempo', where: 'Il triangolo in alto, o la barra spaziatrice' },
      { text: 'Monta i pacchi, quando arrivano', where: 'Il pacco, poi «Monta»' },
      { text: 'Scegli che cosa vendere', where: 'Lo scaffale, un ripiano, poi «Metti un prodotto»' },
      { text: 'Porta la merce sul ripiano e le buste alla cassa', where: 'Lo stesso ripiano, poi «Rifornisci»; dopo, la cassa e ancora «Rifornisci»' },
      { text: 'Apri il negozio', where: '«Chiuso», in alto, poi «Apri ora»' },
      { text: 'Servi i clienti', where: 'La cassa, poi «Servi». Dopo ogni altro lavoro va premuto di nuovo' },
      { text: 'Guarda com’è andata', where: 'Il saldo, in alto: si apre il conto del giorno' },
    ],
  },
  {
    id: 'buy', section: 'Costruzione', question: 'Come compro un arredo?', lines: [
      { text: 'Scegli l’arredo e premi «Compra». La sagoma segue il mouse.', goTo: { page: 'build' } },
      { text: 'Verde va bene: con un clic lo paghi. Rossa no, e accanto c’è scritto perché. Con R la giri.', goTo: { page: 'build' } },
      { text: 'Cliccando la sagoma leggi fra quanto arriva. Arriva un pacco: cliccalo e premi «Monta».', goTo: { page: 'shop' } },
      { text: 'Hai tre pacchi? Premi «Monta» su tutti e tre: li fai uno dopo l’altro.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'move', section: 'Costruzione', question: 'Posso spostare o vendere un arredo?', lines: [
      { text: 'Sì. Cliccalo e premi «Sposta»: è gratis, e la merce resta sui ripiani.', goTo: { page: 'shop' } },
      { text: 'Con «Vendi» ti torna il 30% di quanto l’hai pagato. La merce va in magazzino o allo scarico.', goTo: { page: 'shop' } },
      { text: 'Se alla cassa c’è qualcuno in fila non si può: aspetta che abbia pagato.', goTo: { page: 'checkout' } },
    ],
  },
  {
    id: 'choose', section: 'Costruzione', question: 'Quale arredo scelgo?', lines: [
      { text: 'Clicca un arredo: nella sua pagina leggi quanti pezzi tiene, quando arriva e dove va.', goTo: { page: 'build' } },
      { text: 'Ogni ripiano tiene un prodotto solo. Più ripiani hai, più cose diverse vendi.', goTo: { page: 'build', show: 'shelving' } },
      { text: 'Latte, yogurt e gli altri freschi vogliono un frigorifero: su uno scaffale non si possono mettere.', goTo: { page: 'build', show: 'refrigeration' } },
      { text: '«Ambiente» dice quanto un arredo rende più bello il negozio.', goTo: { page: 'build' } },
    ],
  },
  {
    id: 'windows', section: 'Costruzione', question: 'Come metto una vetrata?', lines: [
      { text: 'In «Strutture» scegli un pezzo e premi «Metti».', goTo: { page: 'build', show: 'structures' } },
      { text: 'Clicca un muro esterno: il pezzo nuovo prende il posto del vecchio. Ne metti uno per clic, e con Esc smetti.', goTo: { page: 'build', show: 'structures' } },
      { text: 'Hai cambiato idea? Clicca il pezzo. Con «Sposta» è gratis, con «Demolisci» ti torna l’80% di quanto hai speso.', goTo: { page: 'shop' } },
      { text: 'Un ingresso ci vuole sempre: l’unico che hai si sposta, ma non si demolisce.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'paint', section: 'Costruzione', question: 'Come cambio i colori?', lines: [
      { text: 'Clicca un muro e premi «Dipingi». È gratis.', goTo: { page: 'shop' } },
      { text: 'Scegli una tinta e trascina il pennello su muri e pavimento. Vale quando premi «Applica».', goTo: { page: 'shop' } },
      { text: 'Il nome e i due colori del negozio si cambiano cliccando l’insegna.', goTo: { page: 'sign' } },
    ],
  },
  {
    id: 'order', section: 'Merci', question: 'Come ordino la merce?', lines: [
      { text: 'Premi «Aggiungi» su ciò che vuoi. Arriva un collo, con dentro più pezzi.', goTo: { page: 'order' } },
      { text: '«Guarda e paga» ti dice quanto costa, quando arriva e dove va. Poi premi «Paga».', goTo: { page: 'order' } },
      { text: 'Quanto manca lo leggi in «Ordini inviati».', goTo: { page: 'orders' } },
      { text: 'Paghi il trasporto a ogni ordine: conviene ordinare più colli insieme.', goTo: { page: 'order' } },
    ],
  },
  {
    id: 'shelf', section: 'Merci', question: 'Come riempio uno scaffale?', lines: [
      { text: 'Clicca lo scaffale, poi un ripiano. Con «Metti un prodotto» scegli che cosa ci va.', goTo: { page: 'shop' } },
      { text: 'Quando la merce è arrivata premi «Rifornisci»: ce la porti tu.', goTo: { page: 'shop' } },
      { text: 'Finiti i pezzi, nessuno li rimette al posto tuo. Ti arriva un avviso quando in sala non ne resta nemmeno uno.', goTo: { page: 'shop' } },
      { text: 'Latte, yogurt e gli altri freschi vanno in un frigorifero.', goTo: { page: 'build', show: 'refrigeration' } },
    ],
  },
  {
    id: 'stockroom', section: 'Merci', question: 'Perché la merce arrivata resta fuori?', lines: [
      { text: 'Entra da sola in magazzino, se lì c’è un posto adatto. Se no i colli restano allo scarico, fuori dal negozio.', goTo: { page: 'dock' } },
      { text: 'Il posto lo fa uno scaffale da retro. Per latte, yogurt e gli altri freschi serve quello refrigerato.', goTo: { page: 'build', show: 'stockroom' } },
      { text: 'Quando è montato clicca lo scarico, poi «Porta in magazzino». Porti dentro due colli per volta.', goTo: { page: 'dock' } },
      { text: 'Vuoi tenere un posto solo per il riso? Clicca lo scaffale da retro, scegli un modulo e premi «Metti un prodotto».', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'modules', section: 'Merci', question: 'Quanti moduli lascio liberi?', lines: [
      { text: 'Circa la metà. Un modulo libero serve a tutti, a turno: appena si svuota torna libero.', goTo: { page: 'stockroom' } },
      { text: 'Gli altri dalli ai prodotti che vendi più in fretta. Un modulo assegnato aspetta il suo prodotto anche da vuoto.', goTo: { page: 'stockroom' } },
      { text: 'Se li assegni tutti, la merce degli altri prodotti resta allo scarico.', goTo: { page: 'dock' } },
    ],
  },
  {
    id: 'reorder', section: 'Merci', question: 'Come so che cosa riordinare?', lines: [
      { text: 'Lo leggi in «Magazzino»: in cima ci sono i prodotti da riordinare, con quanti colli servono.', goTo: { page: 'stockroom' } },
      { text: 'Premi «Ordina»: quei colli vanno nel carrello. Poi li paghi tu, quando vuoi.', goTo: { page: 'stockroom' } },
      { text: 'Nella pagina di un prodotto scegli il minimo e il massimo. Arrivato al minimo, è da riordinare.', goTo: { page: 'stockroom' } },
    ],
  },
  {
    id: 'milk', section: 'Merci', question: 'Il latte scade?', lines: [
      { text: 'No. Non scade niente: quello che avanza la sera lo vendi il giorno dopo.', goTo: { page: 'stockroom' } },
      { text: 'Può aspettare quanto vuoi anche fuori, allo scarico.', goTo: { page: 'dock' } },
    ],
  },
  {
    id: 'opening', section: 'Regole', question: 'Come apro il negozio?', lines: [
      { text: 'Clicca «Chiuso», in alto, poi «Apri ora». La prima volta lo fai tu.', goTo: { page: 'opening' } },
      { text: 'Serve una cassa montata, con dentro le buste di carta.', goTo: { page: 'checkout' } },
      { text: 'Dopo apre e chiude da solo, agli orari che scegli per ogni giorno.', goTo: { page: 'opening' } },
      { text: 'Quando chiude non entra più nessuno. Chi ha già preso qualcosa va alla cassa: servilo.', goTo: { page: 'checkout' } },
    ],
  },
  {
    id: 'skip', section: 'Regole', question: 'Posso saltare la notte?', lines: [
      { text: 'Sì, quando il negozio è chiuso. Clicca lo stato in alto e scegli a che ora arrivare.', goTo: { page: 'opening' } },
      { text: 'Intanto la merce arriva, e tu fai i lavori che hai in lista.', goTo: { page: 'owner' } },
      { text: 'Alla fine leggi che cosa è arrivato e che cosa hai montato.', goTo: { page: 'opening' } },
    ],
  },
  {
    id: 'prices', section: 'Conti', question: 'Come scelgo i prezzi?', lines: [
      { text: 'Ogni prodotto ha già il prezzo consigliato: puoi lasciarlo così.', goTo: { page: 'prices' } },
      { text: 'Per cambiarlo scrivilo e premi Invio. Vale subito, su tutti i ripiani.', goTo: { page: 'prices' } },
      { text: 'Il margine è quanto ti resta di un pezzo, tolto quello che è costato a te.', goTo: { page: 'prices' } },
    ],
  },
  {
    id: 'account', section: 'Conti', question: 'Dove sono andati i miei soldi?', lines: [
      { text: 'Clicca il saldo, in alto: nel conto del giorno leggi quanti ne sono entrati, e per che cosa sono usciti.', goTo: { page: 'account' } },
      { text: 'Il giorno che compri merce o arredi è rosso, ed è normale. La merce ti torna in soldi quando la vendi.', goTo: { page: 'account' } },
      { text: 'Ogni entrata e ogni spesa, una per una, sta nel Registro.', goTo: { page: 'ledger' } },
      { text: 'Più in basso ci sono le vendite perse: chi è uscito a mani vuote, quanto avrebbe speso, e perché.', goTo: { page: 'account' } },
    ],
  },
  {
    id: 'serve', section: 'Clienti', question: 'Perché alla cassa non paga nessuno?', lines: [
      { text: 'Alla cassa ci devi essere tu. Cliccala, poi premi «Servi».', goTo: { page: 'checkout' } },
      { text: 'Se vai a fare un altro lavoro lasci la cassa, e non ci torni da solo. Quando hai finito premi di nuovo «Servi».', goTo: { page: 'owner' } },
      { text: 'Senza buste di carta la cassa si ferma. Se ne hai, cliccala e premi «Rifornisci».', goTo: { page: 'checkout' } },
    ],
  },
  {
    id: 'bags', section: 'Clienti', question: 'A che cosa servono le buste di carta?', lines: [
      { text: 'Senza, una cassa si ferma. I clienti non le pagano: le compri tu.', goTo: { page: 'checkout' } },
      { text: 'Ordinane un collo: sono fra i «Materiali».', goTo: { page: 'order', show: 'supplies' } },
      { text: 'Quando sono arrivate, clicca la cassa e premi «Rifornisci».', goTo: { page: 'checkout' } },
      { text: 'Non ne hai più nemmeno una, e nemmeno i soldi? Un collo lo puoi ordinare lo stesso: il saldo va sotto zero.', goTo: { page: 'order', show: 'supplies' } },
    ],
  },
  {
    id: 'customers', section: 'Clienti', question: 'Perché un cliente esce a mani vuote?', lines: [
      { text: 'Cliccalo: leggi chi è, quanto può spendere, che cosa cerca e che cosa ha trovato.', goTo: { page: 'shop' } },
      { text: 'Se un prodotto manca o costa troppo, c’è chi ne prende uno simile e chi ne fa a meno.', goTo: { page: 'prices' } },
      { text: 'Se manca proprio quello che gli serve, qualcuno lascia lì tutta la spesa.', goTo: { page: 'account' } },
      { text: 'Un avviso ti dice quanti non hanno trovato niente, e il prodotto più cercato. Ordinalo, e dagli un ripiano.', goTo: { page: 'order' } },
    ],
  },
  {
    id: 'baskets', section: 'Clienti', question: 'A che cosa servono cestini e carrelli?', lines: [
      { text: 'A vendere di più. In mano un cliente porta 4 pezzi, in un cestino 12, in un carrello tutta la spesa.', goTo: { page: 'build', show: 'customerServices' } },
      { text: 'Il portacestini va in sala. Mettilo vicino all’ingresso: i clienti prendono il cestino appena entrati.', goTo: { page: 'build', show: 'customerServices' } },
      { text: 'La fila di carrelli va fuori, nel piazzale: li prendono prima di entrare.', goTo: { page: 'build', show: 'customerServices' } },
      { text: 'Non finiscono mai: ne basta uno per tipo. Senza, i clienti entrano lo stesso e comprano meno.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'tasks', section: 'Partita e comandi', question: 'Posso dare più lavori di fila?', lines: [
      { text: 'Sì. Se stai già facendo qualcosa, il lavoro che clicchi va in lista. Ne aspettano al massimo dieci.', goTo: { page: 'owner' } },
      { text: 'La lista è sopra la barra in basso. Un clic su un lavoro e lo fai subito; trascinalo per cambiare l’ordine.', goTo: { page: 'shop' } },
      { text: '«Servi» sta sempre per ultimo: alla cassa ci resti finché non clicchi un altro lavoro, o il negozio chiude.', goTo: { page: 'checkout' } },
      { text: '«Fermati», nella tua scheda, svuota la lista. Anche un clic destro sul pavimento.', goTo: { page: 'owner' } },
    ],
  },
  {
    id: 'keys', section: 'Partita e comandi', question: 'Quali tasti posso usare?', lines: [
      { text: 'Barra spaziatrice: ferma il tempo e lo fa ripartire. Esc: chiude ciò che è aperto.', goTo: { page: 'shop' } },
      { text: 'W, A, S, D o le frecce spostano la vista. Q ed E la girano, + e − la avvicinano e la allontanano.', goTo: { page: 'shop' } },
      { text: '0 mostra tutto il negozio, P ti trova, M alza i muri, V guarda da fuori, G mostra la griglia.', goTo: { page: 'shop' } },
      { text: '1 apre Costruisci, 2 Prodotti, 5 Finanze. N apre gli avvisi, O l’apertura, H questo manuale.', goTo: { page: 'build' } },
    ],
  },
  {
    id: 'outside', section: 'Partita e comandi', question: 'Come vedo il negozio da fuori?', lines: [
      { text: 'Premi «Fuori», in basso a sinistra, o il tasto V. L’edificio si chiude, e vedi il tetto e la facciata.', goTo: { page: 'shop' } },
      { text: 'Da lì clicca l’insegna: cambi il nome e i due colori del negozio.', goTo: { page: 'sign' } },
      { text: 'Premi di nuovo «Fuori» e torni dentro. Se prendi in mano un arredo ci torni da solo.', goTo: { page: 'shop' } },
    ],
  },
  {
    id: 'sounds', section: 'Partita e comandi', question: 'Perché non sento i suoni?', lines: [
      { text: 'Dall’alto il negozio tace. Avvicinati con la rotella: senti la cassa, la porta, il camion.', goTo: { page: 'shop' } },
      { text: 'Il brusio c’è solo dove sta tanta gente. Gli avvisi li senti da ovunque.', goTo: { page: 'shop' } },
      { text: 'I volumi sono sette: uno generale, e uno per ogni tipo di suono. Li scegli tu.', goTo: { page: 'settings', show: 'sounds' } },
    ],
  },
  {
    id: 'save', section: 'Partita e comandi', question: 'Come salvo la partita?', lines: [
      { text: 'Si salva da sola nello slot 1, ogni 2 minuti e quando esci.', goTo: { page: 'settings' } },
      { text: 'Vuoi provare una cosa? Salva prima nello slot 2, con «Salva qui».', goTo: { page: 'settings' } },
      { text: 'Per tornare indietro premi «Carica» su quello slot.', goTo: { page: 'settings' } },
    ],
  },
  {
    id: 'computers', section: 'Partita e comandi', question: 'Posso giocare su due computer?', lines: [
      { text: 'Sì, uno alla volta. Entra con lo stesso account, e ritrovi la stessa partita.', goTo: { page: 'settings', show: 'account' } },
      { text: 'È ancora aperta di là? Premi «Continua qui»: riparti dall’ultimo salvataggio, e di là si ferma.', goTo: { page: 'settings' } },
      { text: 'Prima di cambiare computer premi «Esci»: così si salva tutto.', goTo: { page: 'settings' } },
    ],
  },
]
