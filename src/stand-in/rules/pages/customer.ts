// La scheda di un cliente (SC-65).
import { DAY, getProduct, hours, minutes } from '../../../catalog'
import type { CatalogId, Time } from '../../../shared/basics'
import type { CustomerPage, Visit, Went } from '../../../shared/pages/customer'
import { visitNow } from '../visit'
import type { FakePage } from './index'

const page = 'customer', id = 61

/** Ciò che ha preso, al prezzo consigliato: i pezzi dello stesso prodotto insieme, dove ha preso il primo. */
function inventory(pieces: readonly CatalogId[]): Pick<CustomerPage, 'goods' | 'total'> {
  const goods = [...new Set(pieces)].map((product) => {
    const units = pieces.filter((one) => one === product).length
    return { product, units, cost: units * getProduct(product).price }
  })
  return { goods, total: goods.reduce((sum, { cost }) => sum + cost, 0) }
}

/** Una riga della lista d'esempio; senza `went` l'ha presa. */
type Row = readonly [product: CatalogId, units: number, went?: Went]
/** Una scheda d'esempio: inventario, costi e «Trovati» si contano dalla lista, così non dicono mai due cose diverse. */
function example(at: Time, look: number, list: readonly Row[], visit: Omit<Visit, 'list' | 'found' | 'wanted'>): CustomerPage {
  const has = (went: Went): boolean => went === 'taken' || went === 'similar', rows = list.map(([product, units, went = 'taken']) => ({ product, units, went }))
  return {
    page, at, id, look, person: { id, kind: 'customer', look, wardrobe: 2, profile: visit.profile, woman: visit.woman, travel: visit.travel, companions: visit.companions },
    ...inventory(rows.filter(({ went }) => has(went)).flatMap(({ product, units }) => Array.from({ length: units }, () => product))),
    visit: {
      ...visit, found: rows.filter(({ went }) => has(went)).length, wanted: rows.length,
      list: rows.map((row) => ({ ...row, cost: has(row.went) ? row.units * getProduct(row.product).price : null })),
    },
  }
}
/** Il reparto dove sta ciò che cerca, e la cassa: gli arredi delle altre schede d'esempio. */
const FRIDGE = { furniture: 1_042 }, CHECKOUT = { furniture: 1_007 }
/** Un sabato: il 34, quello della barra d'esempio. */
const clock = (hour: number, minute: number): Time => 33 * DAY + hours(hour) + minutes(minute)

export const customer: FakePage<CustomerPage> = {
  /** Mentre fa la spesa: la famiglia con il carrello di CL-E10 e della tavola f2-clienti. Le due barre ci sono, come dal giro 2. */
  full: example(clock(17, 26), 15, [
    ['fresh-milk', 2, 'toTake'], ['spaghetti', 3], ['rice', 3], ['flour', 1], ['eggs', 1], ['yogurt', 2], ['butter', 1], ['mozzarella', 2], ['polenta', 1],
    ['cream', 1, 'toTake'], ['ricotta', 1, 'toTake'], ['salt', 1, 'toTake'],
  ], {
    name: 'Marco Rossi', woman: false, profile: 'family', regular: true, companions: 2, travel: 'car', visits: 17, satisfaction: 860, patience: 540, budget: 8_500, carrier: 'cart',
    doing: { is: 'seeking', product: 'fresh-milk' }, thoughts: [{ at: clock(17, 21), thought: { is: 'goodPrices', product: 'rice' }, goTo: {} }],
  }),
  /** Appena entrata, con niente in mano. */
  empty: example(clock(10, 0), 15, [['fresh-milk', 1, 'toTake'], ['penne', 2, 'toTake'], ['eggs', 1, 'toTake']], {
    name: 'Giulia Serra', woman: true, profile: 'student', regular: false, companions: 0, travel: 'bike', visits: 1, satisfaction: null, patience: null, budget: 2_400, carrier: 'hand',
    doing: { is: 'seeking', product: 'fresh-milk' }, thoughts: [],
  }),
  read(shop, { of }) {
    const person = [...shop.people.values()].find(({ look }) => look.kind === 'customer' && look.id === of)
    if (!person) return null
    // ciò che ha preso resta anche dopo che ha pagato
    const { who, look, visit, goods } = person
    return { page, at: shop.now, id: look.id, look: look.look, person: look, ...inventory(visit?.taken ?? goods), ...(visit && { visit: visitNow(shop, who, visit) }) }
  },
}

/** Gli altri momenti di una visita, dalla stessa tavola: in fila alla cassa, uscita con la spesa, uscita senza. Questi ultimi due si vedono dal giro 2 (SC-66). */
export const MOMENTS: Readonly<Record<'inLine' | 'left' | 'gaveUp', CustomerPage>> = {
  inLine: example(clock(11, 47), 8, [['butter', 1, 'missing'], ['fresh-pasta', 1, 'price'], ['lactose-free-milk', 2, 'similar'], ['rice', 1], ['eggs', 1], ['yogurt', 4]], {
    name: 'Anna Ferri', woman: true, profile: 'worker', regular: false, companions: 0, travel: 'motorcycle', visits: 4, satisfaction: 530, patience: 130, budget: 3_800, carrier: 'basket',
    doing: { is: 'inLine', minutes: 16 },
    thoughts: [
      { at: clock(11, 46), thought: { is: 'longQueue' }, goTo: CHECKOUT }, { at: clock(11, 22), thought: { is: 'notFound', product: 'butter' }, goTo: FRIDGE },
      { at: clock(11, 17), thought: { is: 'tooDear', product: 'fresh-pasta' }, goTo: { page: { page: 'prices', of: 'fresh-pasta' } } },
      { at: clock(11, 9), thought: { is: 'goodPrices', product: 'rice' }, goTo: {} },
    ],
  }),
  left: example(clock(18, 52), 23, [['fresh-milk', 2], ['penne', 2], ['eggs', 1], ['mozzarella', 1], ['ricotta', 1], ['yogurt', 2]], {
    name: 'Sara Conti', woman: true, profile: 'student', regular: false, companions: 0, travel: 'foot', visits: 3, satisfaction: 960, patience: 710, budget: 2_400, carrier: 'basket',
    doing: { is: 'left', at: clock(9, 15), why: null }, thoughts: [{ at: clock(9, 8), thought: { is: 'foundAll' }, goTo: {} }],
  }),
  gaveUp: example(clock(18, 52), 31, [['fresh-milk', 2, 'missing'], ['butter', 1, 'missing'], ['salt', 1, 'without']], {
    name: 'Elena Bianchi', woman: true, profile: 'family', regular: false, companions: 1, travel: 'car', visits: 2, satisfaction: 210, patience: 480, budget: 5_200, carrier: 'hand',
    doing: { is: 'left', at: clock(18, 13), why: { cause: 'missing', product: 'fresh-milk', goTo: FRIDGE } },
    thoughts: [{ at: clock(18, 11), thought: { is: 'notFound', product: 'butter' }, goTo: FRIDGE }, { at: clock(18, 9), thought: { is: 'notFound', product: 'fresh-milk' }, goTo: FRIDGE }],
  }),
}
