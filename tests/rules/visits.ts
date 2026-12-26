// Per le prove: un cliente già in negozio, con la visita scritta a mano.
import { getProduct } from '../../src/catalog'
import type { State } from '../../src/rules'
import { accepts } from '../../src/rules/money/accept'
import { enter } from '../../src/rules/people/people'
import type { PersonState, VisitState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId } from '../../src/shared/basics'
import { at } from './shop'

export function come(state: State, visit: Partial<VisitState> = {}): PersonState {
  const whole: VisitState = { group: 0, day: 1, list: [], taken: [], aim: null, leaving: false, ...visit }
  return enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0, visit: whole })
}
/** Uno che comincia adesso la spesa da quella casella: un pezzo per prodotto. È il primo che ai prezzi di adesso li prenderebbe tutti; con `gladly` falso, nessuno. */
export function shopper(state: State, products: readonly CatalogId[], [col, row]: readonly [number, number], gladly = true): PersonState {
  const isHere = (group: number): boolean => state.people.some(({ visit }) => visit?.group === group)
  let group = 0
  while (isHere(group) || !products.every((product) => accepts(state, { group, day: 1 }, product, getProduct(product).price) === gladly)) group++
  const person = come(state, { group, list: products.map((product) => ({ product, units: 1, went: null })) })
  person.cell = cellNumber(at(col, row))
  setWake(state, 'person', person, state.now)
  return person
}
