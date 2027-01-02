// Le pagine del tablet: Costruisci, Prodotti, la scheda di un prodotto, Finanze.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId, Cents, Size, Time } from '../../shared/basics'
import { format, plural, thePercent } from '../format'
import { packOf } from '../packs'
import type { Topic } from '../sentences'
import { theProduct } from './endings'

const { count, fullMoney, money, hour, weekday, duration } = format.it
const DAY = 1_440_000
/** Il nome di un prodotto in mezzo a una frase: «di latte fresco». */
const inside = (id: CatalogId): string => nameOf(id).it.replace(/^\p{Lu}(?=\p{Ll})/u, (first) => first.toLowerCase())
/** Il giorno di un arrivo, se non è oggi: «martedì». */
const otherDay = (at: Time, now: Time): string | null => {
  const [then, today] = [at, now].map((time) => Math.floor(time / DAY) + 1)
  return then === today ? null : weekday(then)
}
/** L'ora di un arrivo, dentro una frase: «alle 10:40», «martedì alle 01:20». */
const when = (at: Time, now: Time): string => [otherDay(at, now), `alle ${hour(at)}`].filter(Boolean).join(' ')
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)
const crateCount = (crates: number): string => plural(crates, '1 collo', `${count(crates)} colli`)
const PACKS = { item: ['pezzo', 'pezzi'], bag: ['sacchetto', 'sacchetti'], bunch: ['casco', 'caschi'], punnet: ['vaschetta', 'vaschette'] } as const
/** «20 pezzi», «20 sacchetti» (SC-209). */
const unitCount = (units: number, product?: CatalogId): string => plural(units, `1 ${PACKS[packOf(product)][0]}`, `${count(units)} ${PACKS[packOf(product)][1]}`)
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
      refrigeration: 'Frigoriferi',
      produce: 'Banchi',
      checkouts: 'Casse',
      customerServices: 'Servizi',
      stockroom: 'Magazzino',
      decor: 'Decorazioni',
      outdoor: 'Esterni',
      structures: 'Strutture',
      categories: 'Categorie',
      search: 'Cerca un arredo',
      // al posto di «Compra»: sotto c’è la cifra
      missing: ({ missing }: { missing: Cents }) => plural(missing / 100, 'ti manca', 'ti mancano'),
      // una cassa non tiene prodotti
      oneLine: 'una fila',
      // quanto è largo un pezzo di muro
      cells: ({ cells }: { cells: number }) => plural(cells, '1 casella', `${count(cells)} caselle`),
      // «Dipingi» (SC-51): che cosa si colora, e con quante tinte
      surfaces: 'Pareti e pavimenti',
      tints: ({ tints }: { tints: number }) => `${count(tints)} colori`,
      // quanti ne tiene, accanto alle misure (SC-74): su un ripiano ce ne sta uno
      products: ({ products }: { products: number }) => plural(products, 'un prodotto', `fino a ${count(products)} prodotti`),
      // la pagina di un arredo (SC-75): una tessera per cosa, con la cifra grande e sotto che cos’è. Quanto contiene, con un prodotto che ci va
      pieces: ({ units, product }: { units: number; product: CatalogId }) => unitCount(units, product),
      perShelf: ({ product, shelves }: { product: CatalogId; shelves: number }) => `di ${inside(product)}${shelves > 1 ? ' per ripiano' : ''}`,
      perBin: ({ product, bins }: { product: CatalogId; bins: number }) => `di ${inside(product)}${bins > 1 ? ' per cassetta' : ''}`,
      perModule: ({ product }: { product: CatalogId }) => `di ${inside(product)} per modulo`,
      bags: ({ units }: { units: number }) => plural(units, '1 busta', `${count(units)} buste`),
      forBags: 'per chi paga',
      // ciò che dà a chi fa la spesa (CL-65)
      basket: ({ units }: { units: number }) => `Fino a ${unitCount(units)}`,
      inBasket: 'in ogni cestino',
      cart: 'Ci sta tutto',
      inCart: 'anche le angurie',
      // quando arriva
      trip: ({ building }: { building: Time }) => (building > 0 ? `di viaggio, poi ${duration(building)}` : 'di viaggio, poi si usa subito'),
      atOnce: 'Subito',
      noTrip: 'appena l’hai pagato',
      // quanto è bello il negozio con lui (CL-34)
      appeal: ({ points }: { points: number }) => `Ambiente +${count(points)}`,
      nicer: 'il negozio è più bello',
      // dove va (CO-45)
      goes: { sales: 'In sala', back: 'Nel retro', backGround: 'Nel retro', outside: 'Fuori', inside: 'Dentro', dockWall: 'Allo scarico' },
      there: { sales: 'dove girano i clienti', back: 'dove i clienti non entrano', backGround: 'al piano terra', outside: 'va nel piazzale', inside: 'in sala o nel retro', dockWall: 'contro il muro del retro' },
      // sotto il prezzo
      after: ({ after }: { after: Cents }) => `dopo restano ${money(after)}`,
      missingAll: ({ missing }: { missing: Cents }) => `${plural(missing / 100, 'ti manca', 'ti mancano')} ${money(missing)}`,
    },
  },
  products: {
    buttons: {
      // le pagine, accanto ai nomi delle sezioni (SC-70); «Ordini inviati» sta accanto alla ricerca (SC-77)
      order: 'Ordina',
      stockroom: 'Magazzino',
      sent: 'Ordini inviati',
      // il primo collo di un prodotto; poi al suo posto ci sono «−», il numero e «+»
      add: 'Aggiungi',
      // nel carrello: si torna a scegliere
      addMore: 'Aggiungi prodotti',
      review: 'Guarda e paga',
      toCart: 'Vai al carrello',
      pay: ({ total }: { total: Cents }) => `Paga ${fullMoney(total)}`,
      accept: 'Tieni solo questi',
      // il pulsante di una pagina vuota (SC-11)
      goOrder: 'Ordina merce',
      // nella pagina di un prodotto: tutti i suoi ripiani, con un clic (ME-53)
      restockAll: 'Rifornisci tutti',
      // sotto il prezzo: si rimette quello consigliato
      backTo: ({ advised }: { advised: Cents }) => `Torna a ${fullMoney(advised)}`,
      // in «Magazzino»: una riga per prodotto, o gli scaffali del retro (SC-81)
      goods: 'Prodotti',
      racks: 'Scaffali',
      // un modulo vuoto, e lo stesso mentre si sceglie
      fill: 'Metti un prodotto',
      choose: 'Scegli che cosa',
      leaveFree: 'Lascia libero',
      // ciò che serve, a colli interi ma detto in pezzi: lo mette nel carrello (SC-80)
      orderUnits: ({ units }: { units: number }) => `Ordina ${count(units)}`,
      // un prodotto senza un modulo: apre gli scaffali del retro, e ogni modulo libero ha «Metti qui» (SC-224)
      assignModule: 'Assegna un modulo',
      // lo stesso, dove accanto si legge già «Nessun modulo»
      assign: 'Assegna',
      putHere: 'Metti qui',
    },
    info: {
      // accanto ai moduli liberi (SC-224)
      modules: 'I prodotti senza un modulo usano a turno quelli liberi. Lasciane liberi circa metà.',
      room: 'La merce in viaggio conta come già arrivata.',
    },
    words: {
      pages: 'Pagine',
      groups: 'Reparti',
      supplies: 'Materiali',
      // sul tasto di un reparto, sotto l’immagine, se il suo nome intero in una delle due lingue non ci sta: al massimo 16 caratteri
      shortGroups: { 'dept-canned-goods': 'Conserve e salse', 'dept-snacks': 'Snack e dolci', 'dept-chilled': 'Banco frigo' },
      search: 'Cerca un prodotto',
      // il titolo di ciò che si è trovato, al posto del reparto
      found: 'Prodotti trovati',
      // sotto il nome di un prodotto (SC-77): quanti pezzi arrivano ogni volta, e quanti ce ne sono nel negozio. Quelli in viaggio sono accanto a un camioncino
      have: ({ crate, have, product }: { crate: number; have: number; product: CatalogId }) => `${unitCount(crate, product)}, ne hai ${count(have)}`,
      units: ({ units, product }: { units: number; product: CatalogId }) => unitCount(units, product),
      // chi legge ad alta voce sente di che prodotto sono «Aggiungi», «−» e «+»
      first: ({ product }: { product: CatalogId }) => `Aggiungi ${nameOf(product).it}`,
      less: ({ product }: { product: CatalogId }) => `Un collo in meno: ${nameOf(product).it}`,
      more: ({ product }: { product: CatalogId }) => `Un collo in più: ${nameOf(product).it}`,
      crates: ({ crates }: { crates: number }) => crateCount(crates),
      // il carrello (SC-77, SC-78, SC-201)
      cart: 'Carrello',
      emptyCart: 'Il carrello è vuoto.',
      withTransport: 'trasporto compreso',
      receipt: 'Scontrino dell’ordine',
      line: ({ product, crates }: { product: CatalogId; crates: number }) => `${count(crates)} × ${nameOf(product).it}`,
      products: ({ products }: { products: number }) => plural(products, '1 prodotto', `${count(products)} prodotti`),
      transport: 'Trasporto',
      total: 'Totale',
      after: 'Dopo restano',
      // quando arriva: di solito tutto insieme, se no una riga per volta
      arrives: ({ at, now }: { at: Time; now: Time }) => `Arriva ${when(at, now)}`,
      arrivesPart: ({ crates, at, now }: { crates: number; at: Time; now: Time }) => `${crateCount(crates)} ${when(at, now)}`,
      goes: ({ stockroom, dock }: { stockroom: number; dock: number }) => {
        if (dock === 0) return `${crateCount(stockroom)}, in magazzino`
        if (stockroom === 0) return `${crateCount(dock)}, allo scarico`
        return `${count(stockroom)} in magazzino, ${count(dock)} allo scarico`
      },
      // non ci stanno tutti: accanto c’è un ordine più piccolo
      goesPart: ({ crates, fit }: { crates: number; fit: number }) => `${crateCount(crates)}, ${plural(fit, 'ce ne sta 1', `ce ne stanno ${count(fit)}`)}`,
      fits: 'Ci sta un ordine più piccolo:',
      lacking: ({ product, category }: { product: CatalogId; category: string }) => `${nameOf(product).it}: manca ${LACKING[category] ?? 'l’arredo adatto'}`,
      // lo stesso arredo per più prodotti: una riga sola
      lackingMany: ({ products, category }: { products: number; category: string }) => `Manca ${LACKING[category] ?? 'l’arredo adatto'} per ${count(products)} prodotti`,
      withoutBags: 'Buste di carta: senza non si può aprire',
      shortCheckout: ({ after }: { after: Cents }) => `Dopo restano ${money(after)}: non bastano per una cassa`,
      shortGoods: ({ after }: { after: Cents }) => `Dopo restano ${money(after)}: non bastano per la prima merce`,
      shortBags: ({ after }: { after: Cents }) => `Dopo restano ${money(after)}: non bastano per le buste`,
      // gli ordini inviati (SC-79)
      noOrders: 'Nessun ordine in viaggio.',
      arrivesAt: ({ at, now }: { at: Time; now: Time }) => {
        const day = otherDay(at, now)
        return day ? `${capital(day)} ${hour(at)}` : hour(at)
      },
      arrivesIn: ({ left }: { left: Time }) => `tra ${duration(left)}`,
      // il magazzino (SC-80)
      noGoods: 'Qui vedrai la merce che non è in sala.',
      room: 'Posto libero',
      roomLeft: ({ free, space }: { free: Size; space: Size }) => `Libero ${thePercent(Math.floor((free * 100) / space))}`,
      view: 'Che cosa si vede',
      noRacks: 'Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.',
      // sotto i tre numeri di una tessera
      stock: 'magazzino',
      dock: 'scarico',
      coming: 'in viaggio',
      // gli scaffali del retro, un modulo per volta (SC-81)
      whatGoes: 'Che cosa ci metti?',
      filled: ({ units, holds }: { units: number; holds: number }) => `${count(units)} su ${count(holds)}`,
      only: 'Solo questo',
      // dentro c'è ancora dell'altro, ma il cartellino è già il suo (ME-50)
      onlyLater: ({ product }: { product: CatalogId }) => `Poi solo ${nameOf(product).it}`,
      // sull'immagine: i pezzi che il negozio ha già e che non hanno un modulo
      youHave: ({ units }: { units: number }) => `ne hai ${count(units)}`,
      closePick: 'Chiudi l’elenco',
      upTo: ({ units }: { units: number }) => `fino a ${count(units)}`,
      // la pagina di un prodotto (SC-84); per le buste di carta, le casse al posto dei ripiani
      where: 'Dov’è la merce',
      inStockroom: 'in magazzino',
      atDock: 'allo scarico',
      arriving: ({ units, arrives, now }: { units: number; arrives: Time; now: Time }) =>
        arrives > now ? `${plural(units, '1 arriva', `${count(units)} arrivano`)} ${when(arrives, now)}` : plural(units, '1 aspetta posto sul camion', `${count(units)} aspettano posto sul camion`),
      waiting: 'Aspetta posto',
      displayed: 'in sala',
      atCheckouts: 'alle casse',
      // sopra l’immagine: solo se ce ne sono (ME-10)
      carried: ({ units }: { units: number }) => `${count(units)} in mano`,
      withCustomers: ({ units }: { units: number }) => `${count(units)} con i clienti`,
      // accanto al loro numero
      soldToday: ({ units }: { units: number }) => plural(units, 'venduto oggi', 'venduti oggi'),
      soldInWeek: ({ units }: { units: number }) => plural(units, 'venduto negli ultimi 7 giorni', 'venduti negli ultimi 7 giorni'),
      cost: 'Costo',
      advised: 'Consigliato',
      isAdvised: 'È già il prezzo consigliato',
      // quanto resta di un pezzo, sopra la cifra
      earn: 'guadagni',
      lose: 'perdi',
      shelves: 'I suoi ripiani',
      checkouts: 'Le casse',
      noShelf: 'Non ha un ripiano in sala.',
      noCheckout: 'Non c’è ancora una cassa.',
      oldShelf: 'non si rifornisce più',
      // la scorta (SC-80, SC-84): i prodotti da riordinare in cima, e sotto gli altri
      toReorder: 'Da riordinare',
      stored: 'In magazzino',
      minimumOf: ({ min }: { min: number }) => `minimo ${count(min)}`,
      // il numero sul pulsante «Prodotti», per chi legge ad alta voce (SC-33)
      reorderCount: ({ products }: { products: number }) => `${plural(products, '1 prodotto', `${count(products)} prodotti`)} da riordinare`,
      freeModules: ({ modules }: { modules: number }) => (modules === 0 ? 'Nessun modulo libero' : plural(modules, '1 modulo libero', `${count(modules)} moduli liberi`)),
      reserve: 'Scorta',
      outOf: ({ space }: { space: number }) => `su ${count(space)}`,
      minimum: 'Minimo',
      maximum: 'Massimo',
      lessMinimum: 'Abbassa il minimo',
      moreMinimum: 'Alza il minimo',
      lessMaximum: 'Abbassa il massimo',
      moreMaximum: 'Alza il massimo',
      // al posto di minimo e massimo (SC-224), e mentre se ne sceglie uno
      noModule: 'Nessun modulo',
      // il prodotto c'è, ma non un posto per lui: accanto c'è «Aggiungi uno scaffale»
      noPlaceFor: ({ product }: { product: CatalogId }) => `Non c’è un modulo libero per ${theProduct(product)}.`,
      whereToPut: ({ product }: { product: CatalogId }) => `Dove mettiamo ${theProduct(product)}?`,
      fitHere: ({ units }: { units: number }) => plural(units, 'ce ne sta 1', `ce ne stanno ${count(units)}`),
    },
  },
} satisfies Topic
