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

export const finance = {
  words: {
    pages: 'Pagine',
    day: ({ day }: { day: number }) => `${capital(weekday(day))} · giorno ${count(day)}`,
  },
  account: {
    // il pulsante si chiama così dovunque (SC-161)
    buttons: { goThere: 'Portami lì' },
    info: {
      building: 'Arredi, muri e porte. Ciò che torna vendendoli si toglie da qui.',
    },
    words: {
      title: 'Conto',
      // i soldi del giorno, in grande, e i sette giorni accanto: ognuno è un pulsante
      moneyToday: ({ day }: { day: number }) => `Soldi di oggi, ${weekday(day)}`,
      moneyOf: ({ day }: { day: number }) => `Soldi di ${weekday(day)}, giorno ${count(day)}`,
      week: 'I soldi, giorno per giorno',
      today: 'Oggi',
      shortDay: ({ day }: { day: number }) => capital(weekday(day)).slice(0, 3),
      before: 'Il giorno prima',
      after: 'Il giorno dopo',
      // le caselle (SO-34), con i segni in mezzo. L'ultima dice di che giorno sono i soldi
      plus: 'più',
      minus: 'meno',
      equals: 'uguale',
      income: 'Incassi',
      goods: 'Merce comprata',
      building: 'Costruzioni',
      transport: 'Trasporto',
      totalToday: 'Soldi di oggi',
      totalOf: ({ day }: { day: number }) => `Soldi di ${weekday(day)}`,
      // chi è entrato: quanti hanno pagato, quanti no e perché (CL-98)
      receipts: ({ receipts }: { receipts: number }) => plural(receipts, 'scontrino', 'scontrini'),
      without: ({ customers }: { customers: number }) => plural(customers, 'uscito senza comprare', 'usciti senza comprare'),
      // quanto valevano le liste di chi è uscito senza niente (CL-55), e sotto ogni prodotto il motivo
      lostSales: 'Vendite perse',
      noLost: 'Nessuna vendita persa.',
      missing: 'Mancava',
      // si accorda con il prodotto, che si legge subito sopra (SC-182): `words.price[endingOf(product)]`
      price: { o: 'Troppo caro', a: 'Troppo cara', i: 'Troppo cari', e: 'Troppo care' },
      customerCount: ({ customers }: { customers: number }) => customerCount(customers),
      closing: ({ customers }: { customers: number }) => `Il negozio chiudeva: ${customerCount(customers)}`,
      // che cosa apre la tessera di un motivo, per chi legge ad alta voce
      lastMissing: ({ product }: { product: CatalogId }) => `L’ultima volta che mancava: ${nameOf(product).it}`,
      lastPrice: ({ product }: { product: CatalogId }) => `L’ultima volta che costava troppo: ${nameOf(product).it}`,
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
      showAll: 'Mostra tutto',
      show: ({ what }: { what: string }) => `Mostra: ${what}`,
    },
    words: {
      title: 'Registro',
      nothing: 'Nessun movimento.',
      all: 'Tutto',
      // i tre numeri in alto, fermi mentre il resto scorre
      gained: 'Entrate di oggi',
      spent: 'Uscite di oggi',
      difference: 'Differenza',
      // i giorni, uno sotto l'altro
      today: ({ day }: { day: number }) => `Oggi, ${weekday(day)}`,
      day: ({ day }: { day: number }) => capital(weekday(day)),
      // gli scontrini vicini in una riga sola, da che ora
      receipts: ({ receipts }: { receipts: number }) => plural(receipts, '1 scontrino', `${count(receipts)} scontrini`),
      from: ({ at }: { at: Time }) => `dalle ${hour(at)}`,
      // il saldo dopo quel movimento
      left: ({ after }: { after: Cents }) => `resta ${fullMoney(after)}`,
      // un ordine, e sotto quanta merce
      order: 'Ordine',
      ordered: ({ products, crates }: { products: number; crates: number }) => `${plural(products, '1 prodotto', `${count(products)} prodotti`)}, ${plural(crates, '1 collo', `${count(crates)} colli`)}`,
      // sotto il nome di un arredo, e di un pezzo di muro
      bought: 'hai comprato',
      sold: 'hai venduto',
      built: 'hai costruito',
      removed: 'hai tolto',
      // al posto dell'ora, nei giorni di cui resta solo il totale di ogni voce (SO-29)
      wholeDay: 'tutto il giorno',
    },
    // le voci (SO-17), quando sono un movimento solo e quando sono il totale di un giorno. Di un ordine che si sa quant'è grande si legge `order`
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
      // quanto resta di un pezzo: sotto c'è la cifra
      gain: 'guadagni',
      lose: 'perdi',
      // la casella e i suoi due pulsanti, per chi legge ad alta voce
      priceOf: ({ product }: { product: CatalogId }) => `Prezzo: ${nameOf(product).it}`,
      less: ({ product }: { product: CatalogId }) => `Abbassa il prezzo: ${nameOf(product).it}`,
      more: ({ product }: { product: CatalogId }) => `Alza il prezzo: ${nameOf(product).it}`,
      toAdvised: ({ product }: { product: CatalogId }) => `Torna al consigliato: ${nameOf(product).it}`,
    },
  },
} satisfies Topic
