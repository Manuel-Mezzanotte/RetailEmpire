// Per le prove: un cliente già in negozio, con la visita scritta a mano.
import { REACTIONS, WHOLE, getProduct } from '../../src/catalog'
import type { State } from '../../src/rules'
import { chooseCarrier } from '../../src/rules/customers/lend'
import { characterOf, homeOf, type Character } from '../../src/rules/customers/neighbourhood'
import { verdictOf } from '../../src/rules/customers/wants'
import { accepts } from '../../src/rules/money/accept'
import { gaveUp } from '../../src/rules/money/days'
import { enter } from '../../src/rules/people/people'
import { planOf } from '../../src/rules/plan/plan'
import { wayInTo } from '../../src/rules/plan/street'
import type { ArticleState, PersonState, VisitState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId, type Cents, type Id } from '../../src/shared/basics'
import { STREAM, pick } from '../../src/shared/dice'
import { assign } from './errands'
import { E, S, put, shopWith } from './placing'
import { at, must } from './shop'
import { toShelf } from './stock'

/** Una sala con la cassa e degli scaffali piccoli contro il muro a nord, ognuno nella sua colonna, con i pezzi dati sul primo ripiano. */
export function sala(...shelves: readonly (readonly [col: number, product: CatalogId, units: number])[]): { readonly state: State; readonly ids: readonly Id[] } {
  const state = shopWith(['checkout-compact', 9, 9, E])
  const ids = shelves.map(([col, product, units]) => {
    const id = put(state, ['wall-shelf-small', col, 2, S])
    if (units > 0) toShelf(state, id, 1, product, units)
    else must(state, assign(id, [1], product))
    return id
  })
  return { state, ids }
}

export function come(state: State, visit: Partial<VisitState> = {}): PersonState {
  const whole: VisitState = { group: 0, day: 1, party: null, list: [], taken: [], aim: null, swap: null, swaps: [], impulse: null, lacked: [], browse: null, moment: null, thoughts: [], leaving: false, ...visit }
  return enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0, visit: whole })
}
/** Uno che comincia adesso la spesa da quella casella: un pezzo per prodotto. È il primo che ai prezzi di adesso li prenderebbe tutti; con `gladly` falso, nessuno. */
export function shopper(state: State, products: readonly CatalogId[], [col, row]: readonly [number, number], gladly = true): PersonState {
  const isHere = (group: number): boolean => state.people.some(({ visit }) => visit?.group === group)
  let group = 0
  while (isHere(group) || !products.every((product) => accepts(state, { group, day: 1 }, product, getProduct(product).price) === gladly)) group++
  const person = come(state, { group, list: products.map((product) => ({ product, units: 1, matters: 'normal', went: null })) })
  person.cell = cellNumber(at(col, row))
  setWake(state, 'person', person, state.now)
  return person
}
export type Wanted = readonly [product: CatalogId, units: number, matters?: ArticleState['matters']]
/** Com'è fatto (CL-06, CL-09). Chi non compra d'impulso qui non lo fa nemmeno dove vale il doppio (CL-57); `byTheLine` lo fa solo lì. */
export type Is = Partial<Pick<Character, 'leavesAll' | 'takesSimilar'>> & { readonly buysOnImpulse?: boolean | 'byTheLine' }
function isSo(state: State, group: number, is: Is): boolean {
  const his = characterOf(state.seed, group)
  if (is.leavesAll !== undefined && is.leavesAll !== his.leavesAll || is.takesSimilar !== undefined && is.takesSimilar !== his.takesSimilar) return false
  const isTwice = pick(WHOLE, state.seed, STREAM.buysOnImpulse, group) < REACTIONS[homeOf(group).profile].buysOnImpulse * 20
  return is.buysOnImpulse === 'byTheLine' ? isTwice && !his.buysOnImpulse : is.buysOnImpulse ? his.buysOnImpulse : !isTwice
}
/** Un gruppo del quartiere che arriva adesso dalla strada con quella lista, e sceglie con che cosa portarla. È il primo fatto così che ai prezzi consigliati la prenderebbe tutta. */
export function comesFor(state: State, wanted: readonly Wanted[], budget: Cents = 100_000, is: Is = {}): PersonState {
  const list = wanted.map(([product, units, matters = 'normal']): ArticleState => ({ product, units, matters, went: null })), isHere = (group: number): boolean => state.people.some(({ visit }) => visit?.group === group)
  const party = { people: 1, travel: 'foot', budget, carrier: 'hand', errand: null, came: state.now, entered: null, paid: null, joined: null, out: null } as const
  const visit = (group: number): VisitState => ({ group, day: 1, party: { ...party }, list, taken: [], aim: null, swap: null, swaps: [], impulse: null, lacked: [], browse: null, moment: null, thoughts: [], leaving: false })
  let group = 0
  while (isHere(group) || !isSo(state, group, is) || !list.every(({ product, matters }) => verdictOf(state, { ...visit(group), party: { ...party, budget: 1_000_000 } }, { product, units: 1, matters, like: product }, getProduct(product).price) === 'takes')) group++
  const person = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: wayInTo(planOf(state)), facing: 0, visit: visit(group) })
  chooseCarrier(state, person)
  setWake(state, 'person', person, state.now)
  return person
}
/** Uno che esce senza comprare per quella causa, senza che sia mai entrato: serve a chi guarda i conti. La sua lista valeva un euro, se non si dice altro. */
export const gone = (state: State, cause: 'missing' | 'price', product: CatalogId, lost: Cents = 100): void => gaveUp(state, { cause, product, lost, moment: null })
