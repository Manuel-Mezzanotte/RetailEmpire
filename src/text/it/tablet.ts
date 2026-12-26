// Le pagine del tablet: Costruisci, Prodotti, la scheda di un prodotto, Finanze.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId, Cents, Time } from '../../shared/basics'
import { format, plural } from '../format'
import type { Topic } from '../sentences'

const { count, fullMoney, money, hour, weekday } = format.it
const DAY = 1_440_000
/** L'ora di un arrivo; se non è oggi, anche il giorno: «alle 10:40», «martedì alle 01:20». */
const when = (at: Time, now: Time): string => {
  const [then, today] = [at, now].map((time) => Math.floor(time / DAY) + 1)
  return `${then === today ? '' : `${weekday(then)} `}alle ${hour(at)}`
}
const crateCount = (crates: number): string => plural(crates, '1 collo', `${count(crates)} colli`)
/** Che cosa manca in sala per un prodotto, dalla categoria del catalogo (ME-24). */
const LACKING: Readonly<Record<string, string>> = { shelving: 'uno scaffale', refrigeration: 'un frigo', checkouts: 'una cassa' }

export const tablet = {
  words: {
    // una ricerca che non trova niente, fra gli arredi o fra i prodotti (SC-11)
    nothing: 'Non c’è niente con questo nome.',
  },
  build: {
    buttons: { buy: 'Compra' },
    words: {
      // le categorie (SC-73)
      all: 'Tutto',
      shelving: 'Scaffali',
      refrigeration: 'Refrigerazione',
      checkouts: 'Casse',
      stockroom: 'Magazzino',
      categories: 'Categorie',
      search: 'Cerca un arredo',
      items: ({ items }: { items: number }) => plural(items, '1 articolo', `${count(items)} articoli`),
      // quanto contiene (SC-75), con un prodotto che ci va: «5 ripiani · Latte fresco 8 l’uno»
      shelf: ({ product, units }: { product: CatalogId; units: number }) => `1 ripiano · ${nameOf(product).it} ${count(units)}`,
      shelves: ({ shelves, product, units }: { shelves: number; product: CatalogId; units: number }) => `${count(shelves)} ripiani · ${nameOf(product).it} ${count(units)} l’uno`,
      modules: ({ shelves, product, units }: { shelves: number; product: CatalogId; units: number }) => `${count(shelves)} moduli · ${nameOf(product).it} ${count(units)} l’uno`,
      bags: ({ units }: { units: number }) => plural(units, '1 busta', `${count(units)} buste`),
    },
  },
  products: {
    buttons: {
      add: '+1 collo',
      // nel carrello, ai lati di quanti colli sono
      less: '−1',
      more: '+1',
      review: 'Guarda e paga',
      pay: ({ total }: { total: Cents }) => `Paga ${fullMoney(total)}`,
      accept: 'Tieni solo questi',
      // il pulsante di una pagina vuota (SC-11)
      goOrder: 'Ordina merce',
    },
    info: {
      crateCost: 'Il prezzo è quello di tutto il collo, non di un pezzo.',
    },
    words: {
      groups: 'Reparti',
      supplies: 'Materiali',
      search: 'Cerca un prodotto',
      crateCost: 'Prezzo del collo',
      // sotto il nome di un prodotto (SC-77): quanti pezzi ha un collo, quanti ce ne sono nel negozio e quanti stanno arrivando
      have: ({ crate, have, coming }: { crate: number; have: number; coming: number }) => `${count(crate)} pz, ne hai ${count(have)}${coming > 0 ? ` +${count(coming)}` : ''}`,
      crates: ({ crates }: { crates: number }) => crateCount(crates),
      // il carrello (SC-77, SC-78, SC-201)
      cart: 'Carrello',
      inCart: ({ crates, goods }: { crates: number; goods: Cents }) => `Carrello: ${crateCount(crates)} · ${fullMoney(goods)}`,
      emptyCart: 'Il carrello è vuoto.',
      units: ({ units }: { units: number }) => plural(units, '1 pezzo', `${count(units)} pezzi`),
      less: ({ product }: { product: CatalogId }) => `−1 collo: ${nameOf(product).it}`,
      more: ({ product }: { product: CatalogId }) => `+1 collo: ${nameOf(product).it}`,
      goods: ({ crates, units }: { crates: number; units: number }) => `Merce: ${crateCount(crates)}, ${plural(units, '1 pezzo', `${count(units)} pezzi`)}`,
      transport: 'Trasporto',
      total: 'Totale',
      after: 'Dopo restano',
      arrives: ({ crates, at, now }: { crates: number; at: Time; now: Time }) => `${plural(crates, '1 collo arriva', `${count(crates)} colli arrivano`)} ${when(at, now)}`,
      goes: ({ stockroom, dock }: { stockroom: number; dock: number }) => {
        if (dock === 0) return plural(stockroom, 'Andrà in magazzino', 'Andranno tutti in magazzino')
        if (stockroom === 0) return plural(dock, 'Andrà allo scarico', 'Andranno tutti allo scarico')
        return `${count(stockroom)} in magazzino, ${count(dock)} allo scarico`
      },
      fits: 'Un ordine più piccolo, che ci sta:',
      line: ({ product, crates }: { product: CatalogId; crates: number }) => `${nameOf(product).it} · ${crateCount(crates)}`,
      lacking: ({ product, category }: { product: CatalogId; category: string }) => `${nameOf(product).it}: manca ${LACKING[category] ?? 'l’arredo adatto'}`,
      withoutBags: 'Buste di carta: senza non si può aprire',
      shortCheckout: ({ after }: { after: Cents }) => `Dopo restano ${money(after)}: non bastano per una cassa`,
      shortGoods: ({ after }: { after: Cents }) => `Dopo restano ${money(after)}: non bastano per la prima merce`,
      shortBags: ({ after }: { after: Cents }) => `Dopo restano ${money(after)}: non bastano per le buste`,
    },
  },
} satisfies Topic
