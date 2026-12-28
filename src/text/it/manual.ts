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
      { text: 'Ordina la merce e le buste di carta', where: 'Prodotti › Ordina, «+1 collo» sul prodotto e sulle buste, in «Materiali»; «Guarda e paga», poi «Paga»' },
      { text: 'Fai partire il tempo', where: 'Il triangolo in alto, o la barra spaziatrice' },
      { text: 'Monta i pacchi, quando arrivano', where: 'Il pacco, poi «Monta»' },
      { text: 'Scegli che cosa vendere', where: 'Lo scaffale, un ripiano, poi «Assegna prodotto»' },
      { text: 'Porta la merce sul ripiano e le buste alla cassa', where: 'Lo stesso ripiano, poi «Rifornisci»; dopo, la cassa e ancora «Rifornisci»' },
      { text: 'Apri il negozio', where: '«Chiuso», in alto, poi «Apri ora»' },
      { text: 'Servi i clienti', where: 'La cassa, poi «Servi». Dopo ogni altro lavoro va premuto di nuovo' },
      { text: 'Guarda com’è andata', where: 'Il saldo, in alto: si apre il conto del giorno' },
    ],
  },
  {
    id: 'stockroom', section: 'Merci', question: 'Perché la merce arrivata resta fuori?', lines: [
      { text: 'Entra da sola in magazzino, se lì c’è un posto adatto. Se no i colli restano allo scarico, fuori dal negozio.', goTo: { page: 'dock' } },
      { text: 'Il posto lo fa uno scaffale da retro. Per latte, yogurt e gli altri freschi serve quello refrigerato.', goTo: { page: 'build', show: 'stockroom' } },
      { text: 'Quando è montato clicca lo scarico, poi «Porta in magazzino». Porti dentro un collo per volta.', goTo: { page: 'dock' } },
      { text: 'Vuoi tenere un posto solo per l’olio? Clicca lo scaffale da retro, scegli un modulo e premi «Assegna prodotto».', goTo: { page: 'stockroom' } },
    ],
  },
  {
    id: 'serve', section: 'Clienti', question: 'Perché alla cassa non paga nessuno?', lines: [
      { text: 'Alla cassa ci devi essere tu. Cliccala, poi premi «Servi».', goTo: { page: 'checkout' } },
      { text: 'Se vai a fare un altro lavoro lasci la cassa, e non ci torni da solo. Quando hai finito premi di nuovo «Servi».', goTo: { page: 'owner' } },
      { text: 'Senza buste di carta la cassa si ferma. Ordinane un collo: sono fra i «Materiali».', goTo: { page: 'order', show: 'supplies' } },
      { text: 'Quando le buste sono arrivate, clicca la cassa e premi «Rifornisci».', goTo: { page: 'checkout' } },
    ],
  },
]
