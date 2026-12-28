// «Finanze»: il conto di un giorno (SC-86) e il registro (SC-89). E i prezzi (SC-82), che si aprono da «Prodotti».
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId, Cents, Named, Time } from '../../shared/basics'
import type { OwnerSaying, Sayings } from '../../shared/pages/saying'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { Sentence, Topic } from '../sentences'

/** Che cosa stava facendo chi gioca: una frase per ogni codice, come nella sua scheda. */
type OwnerThen = { readonly [C in OwnerSaying['code']]: Sentence<Sayings[C]> }

const { count, fullMoney, hour, weekday } = format.it
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)
const customerCount = (customers: number): string => plural(customers, '1 cliente', `${count(customers)} clienti`)
/** `lost`: quanto valevano le loro liste (CL-55); `null` se non si sa, e allora non c'è nessuna cifra. */
const left = (customers: number, lost: Cents | null): string => customerCount(customers) + (lost === null ? '' : ` · ${fullMoney(lost)} persi`)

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
      missing: ({ customers, lost }: { customers: number; lost: Cents | null }) => `Prodotto mancante · ${left(customers, lost)}`,
      price: ({ customers, lost }: { customers: number; lost: Cents | null }) => `Prezzo troppo alto · ${left(customers, lost)}`,
      closing: ({ customers }: { customers: number }) => `Il negozio chiudeva · ${customerCount(customers)}`,
    },
  },
  /** La fotografia dell'ultimo che se n'è andato per un motivo (CL-99): com'era il negozio quando se n'è accorto. */
  moment: {
    words: {
      last: ({ at }: { at: Time }) => `L’ultimo caso, alle ${hour(at)}`,
      // `place`: «terzo ripiano a destra»; niente, se l'arredo ne ha uno solo
      shelf: ({ furniture, place }: { furniture: Named; place: string }) => `Ripiano vuoto: ${[furnitureName(furniture, 'it'), place].filter(Boolean).join(', ')}.`,
      noShelf: 'Non aveva un ripiano in sala.',
      goods: ({ inStockroom, atDock }: { inStockroom: number; atDock: number }) => `In magazzino ${plural(inStockroom, '1 pezzo', `${count(inStockroom)} pezzi`)}, allo scarico ${count(atDock)}.`,
      price: ({ price, most }: { price: Cents; most: Cents }) => `Costava ${fullMoney(price)}: avrebbe pagato fino a ${fullMoney(most)}.`,
    },
    // che cosa facevi tu: le stesse voci della tua scheda (src/text/it/cards.ts, `says`), al passato
    owner: {
      words: {
        'owner.idle': 'Non stavi facendo niente.',
        'owner.going': 'Stavi andando dove avevi cliccato.',
        'owner.build': ({ furniture }) => `Stavi montando: ${furnitureName(furniture, 'it')}.`,
        'owner.restock': ({ product }) => `Stavi rifornendo: ${nameOf(product).it}.`,
        'owner.takeBack': ({ product }) => `Stavi riportando indietro: ${nameOf(product).it}.`,
        'owner.putBack': ({ product }) => `Stavi rimettendo a posto: ${nameOf(product).it}.`,
        'owner.store': ({ product }) => `Stavi portando in magazzino: ${nameOf(product).it}.`,
        'owner.serve': ({ furniture }) => `Stavi servendo: ${furnitureName(furniture, 'it')}.`,
        'owner.finishing': ({ furniture }) => `Stavi finendo lo scontrino: ${furnitureName(furniture, 'it')}.`,
      } satisfies OwnerThen as OwnerThen,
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
