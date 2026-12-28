// Le pagine del tablet: Costruisci, Prodotti, la scheda di un prodotto, Finanze.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId, Cents, Size, Time } from '../../shared/basics'
import { format, plural } from '../format'
import type { Topic } from '../sentences'

const { count, fullMoney, money, hour, weekday, duration, percent } = format.it
const DAY = 1_440_000
/** Il giorno di un arrivo, se non è oggi: «martedì». */
const otherDay = (at: Time, now: Time): string | null => {
  const [then, today] = [at, now].map((time) => Math.floor(time / DAY) + 1)
  return then === today ? null : weekday(then)
}
/** L'ora di un arrivo, dentro una frase: «alle 10:40», «martedì alle 01:20». */
const when = (at: Time, now: Time): string => [otherDay(at, now), `alle ${hour(at)}`].filter(Boolean).join(' ')
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)
const crateCount = (crates: number): string => plural(crates, '1 collo', `${count(crates)} colli`)
/** Che cosa manca in sala per un prodotto, dalla categoria del catalogo (ME-24). */
const LACKING: Readonly<Record<string, string>> = { shelving: 'uno scaffale', refrigeration: 'un frigo', checkouts: 'una cassa' }

export const tablet = {
  // quando nel retro non c'è più posto (SC-162): in «Magazzino», e nella scheda dello scarico
  buttons: { addRack: 'Aggiungi uno scaffale' },
  words: {
    // una ricerca che non trova niente, fra gli arredi o fra i prodotti (SC-11)
    nothing: 'Non c’è niente con questo nome.',
  },
  build: {
    // un pezzo di muro si prende in mano, e si paga mettendolo (SC-44)
    buttons: { buy: 'Compra', place: 'Metti' },
    words: {
      // le categorie (SC-73)
      all: 'Tutto',
      shelving: 'Scaffali',
      refrigeration: 'Refrigerazione',
      checkouts: 'Casse',
      stockroom: 'Magazzino',
      structures: 'Strutture',
      categories: 'Categorie',
      search: 'Cerca un arredo',
      items: ({ items }: { items: number }) => plural(items, '1 articolo', `${count(items)} articoli`),
      // quanto è largo un pezzo di muro
      cells: ({ cells }: { cells: number }) => plural(cells, '1 casella', `${count(cells)} caselle`),
      // «Dipingi» (SC-51): che cosa si colora, e con quante tinte
      surfaces: 'Pareti e pavimenti',
      tints: ({ tints }: { tints: number }) => `${count(tints)} colori`,
      // quanti ne tiene, accanto alle misure (SC-74): su un ripiano ce ne sta uno
      products: ({ products }: { products: number }) => plural(products, 'un prodotto', `fino a ${count(products)} prodotti`),
      // quanto contiene (SC-75), con un prodotto che ci va: «5 ripiani · Latte fresco 8 l’uno»
      shelf: ({ product, units }: { product: CatalogId; units: number }) => `1 ripiano · ${nameOf(product).it} ${count(units)}`,
      shelves: ({ shelves, product, units }: { shelves: number; product: CatalogId; units: number }) => `${count(shelves)} ripiani · ${nameOf(product).it} ${count(units)} l’uno`,
      modules: ({ shelves, product, units }: { shelves: number; product: CatalogId; units: number }) => `${count(shelves)} moduli · ${nameOf(product).it} ${count(units)} l’uno`,
      bags: ({ units }: { units: number }) => plural(units, '1 busta', `${count(units)} buste`),
    },
  },
  products: {
    buttons: {
      // le pagine, sotto i nomi delle sezioni (SC-70); «Ordini inviati» sta sotto i reparti (SC-77)
      order: 'Ordina',
      stockroom: 'Magazzino',
      sent: 'Ordini inviati',
      add: '+1 collo',
      // nel carrello, ai lati di quanti colli sono
      less: '−1',
      more: '+1',
      review: 'Guarda e paga',
      pay: ({ total }: { total: Cents }) => `Paga ${fullMoney(total)}`,
      accept: 'Tieni solo questi',
      // il pulsante di una pagina vuota (SC-11)
      goOrder: 'Ordina merce',
      // nella pagina di un prodotto: tutti i suoi ripiani, con un clic (ME-53)
      restockAll: 'Rifornisci tutti',
      // in «Magazzino»: una riga per prodotto, o gli scaffali del retro (SC-81)
      goods: 'Prodotti',
      racks: 'Scaffali',
    },
    info: {
      crateCost: 'Il prezzo è quello di tutto il collo, non di un pezzo.',
      room: 'La merce in viaggio conta come già arrivata.',
    },
    words: {
      pages: 'Pagine',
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
      // gli ordini inviati (SC-79)
      noOrders: 'Nessun ordine in viaggio.',
      goodsComing: 'Che cosa arriva',
      arrival: 'Arriva',
      left: 'Quanto manca',
      arrivesAt: ({ at, now }: { at: Time; now: Time }) => {
        const day = otherDay(at, now)
        return day ? `${capital(day)} ${hour(at)}` : hour(at)
      },
      timeLeft: ({ left }: { left: Time }) => (left === 0 ? 'Aspetta posto sul camion' : duration(left)),
      // il magazzino (SC-80)
      noGoods: 'Qui vedrai la merce che non è in sala.',
      room: 'Posto libero',
      roomLeft: ({ free, space }: { free: Size; space: Size }) => `Posto libero: ${percent(Math.floor((free * 100) / space) * 10)}`,
      view: 'Che cosa si vede',
      noRacks: 'Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.',
      product: 'Prodotto',
      inStockroom: 'In magazzino',
      atDock: 'Allo scarico',
      coming: 'In viaggio',
      // la pagina di un prodotto (SC-84); per le buste di carta, le casse al posto dei ripiani
      where: 'Dov’è la merce',
      arriving: ({ units, arrives, now }: { units: number; arrives: Time; now: Time }) =>
        arrives > now ? `${plural(units, '1 arriva', `${count(units)} arrivano`)} ${when(arrives, now)}` : plural(units, '1 aspetta posto sul camion', `${count(units)} aspettano posto sul camion`),
      displayed: 'Esposti',
      atCheckouts: 'Alle casse',
      carried: 'In mano',
      withCustomers: 'Con i clienti',
      soldToday: 'Venduti oggi',
      soldInWeek: 'Venduti negli ultimi sette giorni',
      shelves: 'I suoi ripiani',
      checkouts: 'Le casse',
      noShelf: 'Non ha un ripiano in sala.',
      noCheckout: 'Non c’è ancora una cassa.',
      oldShelf: 'non si rifornisce più',
    },
  },
} satisfies Topic
