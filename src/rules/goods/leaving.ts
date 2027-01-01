// La merce di un arredo che si vende (CO-72): dove andrà, e chi ci stava lavorando. A muoverla è chi lo vende.
import { getFurniture } from '../../catalog'
import type { Id } from '../../shared/basics'
import type { FurnitureState, Part, State, Stay } from '../state'
import { onlyHeld } from './hands'
import { pickUp, type Move } from './move'
import { merged } from './parts'
import { isIn, keyOf } from './stay'
import { isStorage } from './storage'
import { boardOf, settle, type Board, type Load, type Stowing } from './stow'

/** `board`: il retro come sarà dopo, senza quell'arredo e con la sua merce già al posto nuovo. */
export interface Leaving extends Stowing { readonly board: Board }

/**
 * Dove andrà: in magazzino, poi allo scarico. Per primi i pezzi che qualcuno ha in mano e che erano partiti da lì: il posto a cui
 * tornare se ne va, e gliene serve un altro (ME-07).
 */
export function leavingOf(state: State, { id, model, shelves }: FurnitureState): Leaving {
  const at = isStorage(getFurniture(model)) ? 'inStockroom' : 'onShelf', board = boardOf(state, id)
  const inHand = state.people.flatMap((person) => person.goods.flatMap(({ product, units, home }): readonly Load[] =>
    (isIn(home, id) ? [{ product, units, from: { at: 'carried', person: person.id } }] : [])))
  const inside = shelves.flatMap(({ product, units }, index): readonly Load[] => (product === null ? [] : [{ product, units, from: { at, furniture: id, shelf: index + 1 } }]))
  return { ...settle(board, [...inHand, ...inside]), board }
}

/**
 * Chi ha in mano della merce partita da lì, e chi stava andando a prenderne in un modulo, la ritrova nel posto nuovo (ME-06, ME-07). Chi
 * la stava togliendo da un ripiano in sala non ha più niente da fare lì: ci ha già pensato la vendita, e di quel viaggio resta ciò che ha in mano.
 */
export function follow(state: State, furniture: Id, moves: readonly Move<Stay>[]): void {
  const moved = moves.map(({ product, units, from, to }) => ({ from: from.at === 'carried' ? `${from.person} ${product}` : from.at === 'inStockroom' ? keyOf(from) : '', to, units }))
  /** I posti nuovi di tanti pezzi che erano lì. Chi chiede per primo ha i primi. */
  const whereNow = (from: string, units: number): readonly Part[] => {
    let left = units
    return moved.filter((row) => row.from === from).flatMap((row) => {
      const some = Math.min(row.units, left)
      row.units -= some
      left -= some
      return some > 0 ? [{ place: row.to, units: some }] : []
    })
  }
  for (const { id, goods } of state.people) for (const { product, units, home } of goods.splice(0)) {
    if (!isIn(home, furniture)) pickUp(goods, product, units, home)
    else for (const part of whereNow(`${id} ${product}`, units)) pickUp(goods, product, part.units, part.place)
  }
  for (const task of state.tasks) if (task.trips.some(({ take }) => take.some(({ place }) => isIn(place, furniture)))) {
    task.trips = task.trips.flatMap((trip) => {
      if (trip.take.some(({ place }) => place.at === 'onShelf' && isIn(place, furniture))) return onlyHeld(trip) ?? []
      return [{ ...trip, take: merged(trip.take.flatMap((part) => (isIn(part.place, furniture) ? whereNow(keyOf(part.place), part.units) : [part]))) }]
    })
  }
}
