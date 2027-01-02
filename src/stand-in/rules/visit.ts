// La visita di un cliente nel negozio finto: chi è, come porta la spesa, la sua lista e che cosa pensa (CL-129). Soddisfazione e pazienza
// non si contano ancora, come nelle regole vere: restano `null`, e la scheda non le mostra.
import { CARRIES, MINUTE, PILES, getProduct, minutes } from '../../catalog'
import type { CatalogId, Slot } from '../../shared/basics'
import type { Holding, PersonLook } from '../../shared/frame'
import { whoIs } from '../../shared/names'
import type { GoTo } from '../../shared/notices'
import type { Doing, ListItem, Thinking, Visit, Went, Why } from '../../shared/pages/customer'
import type { Carrier, Thought } from '../../shared/visitors'
import type { FakeShop } from './shop'
import { LISTS, PROFILES } from './stock'

/** Quanti gruppi vengono, uno dopo l'altro: poi si ricomincia, e chi torna ha lo stesso nome e gli stessi vestiti. */
const GROUPS = PROFILES.length * LISTS.length
/** I pensieri che si leggono, e quanti ne servono perché i prezzi sembrino buoni (CL-130). */
const SHOWN = 4, GOOD_PRICES = 3, LONG_LINE = minutes(15)
const IN_HANDS = 12

/** Una visita mentre si fa. `taken`: ogni pezzo che ha preso; resta anche dopo aver pagato. */
export interface FakeVisit extends Pick<Visit, 'name' | 'woman' | 'profile' | 'regular' | 'companions' | 'travel' | 'visits' | 'budget' | 'carrier'> {
  readonly pace: number
  readonly taken: CatalogId[]
  list: readonly ListItem[]
  thoughts: readonly Thinking[]
  doing: Doing
}

/** A mano fino a quattro pezzi; poi un cestino, e per una famiglia, o con più di dodici pezzi, un carrello (CL-65). */
function carrierOf(profile: Visit['profile'], units: number): Carrier {
  if (units <= CARRIES.hand) return 'hand'
  return profile === 'family' || units > CARRIES.basket ? 'cart' : 'basket'
}

/** La visita numero `visit`, dalla prima del negozio: la stessa partita fa venire sempre le stesse persone. */
export function visitOf(seed: number, visit: number): { readonly look: Omit<PersonLook, 'id'>; readonly visit: FakeVisit } {
  const { profile, pace, companions, travel, budget } = PROFILES[visit % PROFILES.length], goods = LISTS[visit % LISTS.length], group = visit % GROUPS
  const { name, woman } = whoIs(seed, group), before = Math.floor(visit / GROUPS) + (group % PILES.heights) * 2, list = goods.map(([product, units]): ListItem => ({ product, units, went: 'toTake', cost: null }))
  return {
    look: { kind: 'customer', look: group * 7919 + 17, wardrobe: 2, profile, woman, travel, companions },
    visit: {
      name, woman, profile, companions, travel, budget, pace, visits: before + 1, regular: before >= GOOD_PRICES, carrier: carrierOf(profile, goods.reduce((sum, [, units]) => sum + units, 0)),
      taken: [], list, thoughts: [], doing: { is: 'coming' },
    },
  }
}

/** Com'è andata con un articolo. I pezzi li paga al prezzo consigliato, l'unico che c'è qui. */
export function settle(visit: FakeVisit, product: CatalogId, went: Went, units = 0): void {
  visit.taken.push(...Array.from({ length: units }, () => product))
  visit.list = visit.list.map((item) => (item.product === product ? { ...item, went, ...(units > 0 && units < item.units && { took: units }), cost: units ? units * getProduct(product).price : null } : item))
}
/** Un pensiero nuovo sta in cima; lo stesso, in una visita, viene una volta sola. */
export function think(shop: FakeShop, visit: FakeVisit, thought: Thought, goTo: GoTo = {}): void {
  if (visit.thoughts.some((one) => JSON.stringify(one.thought) === JSON.stringify(thought))) return
  visit.thoughts = [{ at: shop.now, thought, goTo }, ...visit.thoughts].slice(0, SHOWN)
}
/** Ha preso un articolo: al terzo i prezzi gli sembrano buoni, perché qui sono quelli consigliati. */
export function took(shop: FakeShop, visit: FakeVisit, product: CatalogId): void {
  if (visit.list.filter(({ went }) => went === 'taken').length === GOOD_PRICES) think(shop, visit, { is: 'goodPrices', product })
}
/** Perché esce senza niente (CL-97). Chi non aveva finito la lista lo ha mandato via la chiusura, e non ha niente da rimproverare (PA-70). */
export function whyNothing({ list, thoughts }: FakeVisit): Why | null {
  const product = list.some(({ went }) => went === 'toTake') ? undefined : list.find(({ went }) => went === 'missing')?.product
  const thinks = thoughts.find(({ thought }) => thought.is === 'notFound' && thought.product === product)
  return product === undefined ? null : { cause: 'missing', product, goTo: thinks?.goTo ?? {} }
}
/** Ciò che pensa chi è in fila. */
export function waitInLine(shop: FakeShop, who: Slot, visit: FakeVisit): void {
  const goTo = { furniture: shop.piece(shop.checkout).look.id }
  if (shop.now - (shop.joined.get(who) ?? shop.now) >= LONG_LINE) think(shop, visit, { is: 'longQueue' }, goTo)
  if (shop.bags === 0) think(shop, visit, { is: 'noBags' }, goTo)
}

/** Che cosa ha in mano, e quanto è alto il mucchio. Chi ha pagato ha una busta, e con il carrello la tiene lì dentro (AS-90). */
export function handsOf({ carrier, taken }: FakeVisit, paid = false): Holding | null {
  const products = taken.slice(0, IN_HANDS), full = carrier === 'cart' ? PILES.cart : CARRIES.basket
  const fill = Math.min(PILES.heights, Math.ceil((taken.length * PILES.heights) / full)) as Holding['fill']
  if (carrier === 'cart') return { what: 'cart', products, fill, ...(paid ? { paid } : {}) }
  if (paid) return { what: 'bag', products, fill }
  return carrier === 'basket' ? { what: 'basket', products, fill } : taken.length ? { what: 'units', products, fill: 0 } : null
}

/** «Trovati» conta anche il prodotto simile preso al posto di quello in lista (SC-65). */
export const isFound = (went: Went): boolean => went === 'taken' || went === 'similar'

/** La visita com'è adesso, per la sua scheda. */
export function visitNow(shop: FakeShop, who: Slot, visit: FakeVisit): Visit {
  const { name, woman, profile, regular, companions, travel, visits, budget, carrier, thoughts, doing } = visit, joined = shop.joined.get(who)
  // finita la spesa, ciò che non ha cercato non è più «da prendere»
  const list = ['coming', 'seeking', 'browsing'].includes(doing.is) ? visit.list : visit.list.map((item): ListItem => (item.went === 'toTake' ? { ...item, went: 'notTaken' } : item))
  return {
    name, woman, profile, regular, companions, travel, visits, budget, carrier, list, thoughts, satisfaction: null, patience: null,
    doing: doing.is === 'inLine' && joined !== undefined ? { is: 'inLine', minutes: Math.floor((shop.now - joined) / MINUTE) } : doing,
    found: list.filter(({ went, extra }) => !extra && isFound(went)).length, wanted: list.filter(({ extra }) => !extra).length,
  }
}
