// I lavori con la merce, nelle prove: darli al proprietario, seguirlo finché ha finito, e raccontare che cosa ha fatto.
import assert from 'node:assert/strict'
import { advance, type State } from '../../src/rules'
import { moveUnits } from '../../src/rules/goods/move'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import type { Part, PersonState } from '../../src/rules/state'
import { checkTrips } from '../../src/rules/tasks/tasks'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId, type Id } from '../../src/shared/basics'
import type { Command, OwnerWork } from '../../src/shared/commands'
import { S } from './placing'
import { at, inLot, must, sound } from './shop'

export const work = (its: OwnerWork): Command => ({ do: 'owner.work', work: its })
export const restock = (furniture: Id, ...shelves: readonly number[]): Command => work({ kind: 'restock', furniture, shelves })
export const restockProduct = (product: CatalogId): Command => work({ kind: 'restockProduct', product })
export const takeBack = (furniture: Id, ...shelves: readonly number[]): Command => work({ kind: 'takeBack', furniture, shelves })

/** «Assegna prodotto»; con `null` «Nessun prodotto». */
export const assign = (furniture: Id, shelves: readonly number[], product: CatalogId | null): Command => ({ do: 'shelf.assign', furniture, shelves, product })
/** Dà i cartellini ai primi ripiani, o moduli, di un arredo. */
export const label = (state: State, furniture: Id, ...products: readonly (CatalogId | null)[]): void =>
  products.forEach((product, index) => { must(state, assign(furniture, [index + 1], product)) })
/** Smette quello che fa, qualunque cosa sia, e fa questo: la lista resta con un lavoro solo. */
export function instead(state: State, command: Command): void {
  must(state, { do: 'owner.stop' })
  must(state, command)
}
/** «Fallo subito» sull'ultimo lavoro della lista: passa davanti a tutti (PA-128). */
export const doNow = (state: State): void => { must(state, { do: 'owner.sort', task: state.tasks.at(-1)!.id, before: state.tasks[0].id }) }
/** Il proprietario comincia da qui. */
export const standAt = (state: State, col: number, row: number): void => { ownerOf(state).cell = cellNumber(at(col, row)) }
/** Un secondo che lavora, come ce ne saranno dalla fase 3. Va tolto prima di `sound` se non ha niente da fare: solo il proprietario può stare fermo. */
export const helper = (state: State, col: number, row: number): PersonState =>
  enter(state, { kind: 'employee', look: 1, wardrobe: 1, cell: cellNumber(at(col, row)), facing: 0 })
/** Un cliente fermo in una casella per un bel po': serve a chi guarda ciò che gli sta intorno. */
export function customerAt(state: State, col = 12, row = 10): PersonState {
  const customer = enter(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(col, row)), facing: S })
  setWake(state, 'person', customer, state.now + 100_000_000)
  return customer
}
/** Un cliente compra dei pezzi da un ripiano, mentre il proprietario fa altro. */
export function buyFrom(state: State, furniture: Id, shelf: number, product: CatalogId, units: number): void {
  const customer = state.people.find(({ kind }) => kind === 'customer') ?? customerAt(state)
  moveUnits(state, { product, units, from: { at: 'onShelf', furniture, shelf }, to: { at: 'withCustomer', person: customer.id } })
  checkTrips(state)
}
/** Che cosa ha in mano, e da dove l'ha preso. */
export const inHand = (state: State, person = ownerOf(state)): readonly string[] => person.goods.map(({ product, units, home }) => `${units} ${product} ${home ? nameOf({ place: home, units }) : 'da nessuna parte'}`)

/** Il primo arredo comprato in un negozio nuovo ha questo codice; nei racconti è il numero 1. */
const FIRST = 54
const nameOf = ({ place }: Part): string => (place.at === 'atDock' ? `d${place.crate}` : `${place.furniture - FIRST + 1}.${place.shelf}`)

/**
 * Va avanti finché il proprietario ha finito, e racconta i suoi gesti, uno per riga: il minuto in cui comincia, la casella, che cosa fa, e
 * da quali posti o in quali, con quanti pezzi. `d0` è il primo posto dello scarico, `2.3` il terzo ripiano del secondo arredo comprato.
 * L'ultima riga dice quando e dove ha finito.
 */
export function story(state: State, { most = 400, until = () => false }: { readonly most?: number; readonly until?: () => boolean } = {}): readonly string[] {
  const start = state.now, lines: string[] = [], owner = ownerOf(state)
  let seen: unknown = null
  const line = (...rest: readonly string[]): number => lines.push([(owner.since - start) / 1_000, inLot(owner.cell).join(','), ...rest].join(' | '))
  while (!until()) {
    const { gesture } = owner
    if (gesture && gesture !== seen && 'parts' in gesture) line(gesture.kind, gesture.parts.map((part) => `${nameOf(part)} ${part.units}`).join(' + '))
    seen = gesture
    if (state.tasks.length === 0) { line('fine'); break }
    assert.ok(state.now < start + most * 1_000, `dopo ${most} minuti non ha ancora finito: ${lines.join('; ')}`)
    advance(state, state.now + 100)
    if (state.now % 1_000 === 0) sound(state)
  }
  sound(state)
  return lines
}
/** Un lavoro dall'inizio alla fine. */
export function whole(state: State, command: Command): readonly string[] {
  must(state, command)
  return story(state)
}
