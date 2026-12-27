// «Finanze»: il conto di un giorno (SC-86) e il registro (SC-89). E i prezzi (SC-82), che si aprono da «Prodotti».
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { format, plural } from '../format'
import type { Topic } from '../sentences'

const { count, weekday } = format.it
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)
const customerCount = (customers: number): string => plural(customers, '1 cliente', `${count(customers)} clienti`)

export const finance = {
  words: {
    pages: 'Pagine',
    day: ({ day }: { day: number }) => `${capital(weekday(day))} · giorno ${count(day)}`,
  },
  account: {
    // il pulsante si chiama così dovunque (SC-161)
    buttons: { goThere: 'Portami lì' },
    info: {
      goods: 'Quanto erano costati i pezzi venduti. La merce comprata e non ancora venduta qui non conta.',
    },
    words: {
      title: 'Conto',
      soFar: 'finora',
      before: 'Il giorno prima',
      after: 'Il giorno dopo',
      // le righe (SO-34)
      income: 'Incassi',
      goods: 'Merce venduta',
      margin: 'Margine lordo',
      bags: 'Buste',
      transport: 'Trasporto',
      profit: 'Utile',
      // chi è entrato: quanti hanno pagato, quanti no e perché (CL-98)
      customers: 'Clienti',
      receipts: 'Scontrini',
      without: 'Usciti senza comprare',
      missing: ({ customers }: { customers: number }) => `Prodotto mancante · ${customerCount(customers)}`,
      price: ({ customers }: { customers: number }) => `Prezzo troppo alto · ${customerCount(customers)}`,
      closing: ({ customers }: { customers: number }) => `Il negozio chiudeva · ${customerCount(customers)}`,
    },
  },
  ledger: {
    buttons: {
      showAll: 'Mostra: tutto',
      show: ({ what }: { what: string }) => `Mostra: ${what}`,
    },
    words: {
      title: 'Registro',
      nothing: 'Nessun movimento.',
      all: 'Tutto',
      day: 'Giorno',
      hour: 'Ora',
      what: 'Voce',
      amount: 'Importo',
      after: 'Saldo dopo',
      // al posto dell'ora, nei giorni di cui resta solo il totale di ogni voce (SO-29)
      wholeDay: 'tutto il giorno',
    },
    // le voci (SO-17), quando sono un movimento solo e quando sono il totale di un giorno
    moves: {
      words: { sale: 'Scontrino', goods: 'Ordine di merce', furniture: 'Arredo', works: 'Lavori', land: 'Terreno', resale: 'Rimborso' },
    },
    totals: {
      words: { sale: 'Incassi', goods: 'Ordini di merce', furniture: 'Arredi', works: 'Lavori', land: 'Terreni', resale: 'Rimborsi' },
    },
  },
  prices: {
    buttons: { advised: 'Torna al consigliato' },
    words: {
      title: 'Prezzi',
      product: 'Prodotto',
      cost: 'Costo',
      advised: 'Consigliato',
      price: 'Prezzo',
      margin: 'Margine di un pezzo',
      // la casella e i suoi due pulsanti, per chi legge ad alta voce
      priceOf: ({ product }: { product: CatalogId }) => `Prezzo: ${nameOf(product).it}`,
      less: ({ product }: { product: CatalogId }) => `Abbassa il prezzo: ${nameOf(product).it}`,
      more: ({ product }: { product: CatalogId }) => `Alza il prezzo: ${nameOf(product).it}`,
    },
  },
} satisfies Topic
