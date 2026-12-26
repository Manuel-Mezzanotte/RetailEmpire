// Le consegne: partono appena l'ordine è pagato, arrivano al loro minuto ed entrano da sole (ME-27, ME-34…36).
import type { Id } from '../../shared/basics'
import type { OrderLine } from '../../shared/commands'
import { beside } from '../beside'
import { newId, type DeliveryState, type State } from '../state'
import { setWake } from '../time/wakes'
import { inOrder, loadsOf, shipmentsOf } from './arrivals'
import { moveUnits } from './move'
import { stow } from './stow'
import { awaitNext, bring, isAboard, rest } from './truck'

/** Una consegna ancora vuota. */
export function addDelivery(state: State, orderId: Id, arrives = state.now): DeliveryState {
  const delivery: DeliveryState = { id: newId(state), orderId, arrives, goods: [], wake: null, order: 0 }
  state.deliveries.push(delivery)
  return delivery
}

/** Parte un ordine: una consegna per ogni ora di arrivo (ME-27). */
export function send(state: State, orderId: Id, lines: readonly OrderLine[]): void {
  for (const { arrives, loads } of shipmentsOf(state.now, lines)) {
    const delivery = addDelivery(state, orderId, arrives)
    setWake(state, 'delivery', delivery, arrives)
    for (const load of loads) moveUnits(state, { ...load, to: { at: 'inTransit', delivery: delivery.id } })
  }
  awaitNext(state)
}

/** Suona la sua sveglia: il camion è allo scarico, e la merce entra da sola (ME-36). */
export function deliver(state: State, delivery: DeliveryState): void {
  bring(state, delivery.goods)
  unload(state, delivery)
  rest(state)
}

/** Fa scendere ciò che ci sta. Il resto conta ancora come «in viaggio», e aspetta sul camion (ME-35). */
function unload(state: State, delivery: DeliveryState): void {
  for (const move of stow(state, loadsOf(delivery)).moves) moveUnits(state, move)
  if (delivery.goods.length === 0) state.deliveries.splice(state.deliveries.indexOf(delivery), 1)
}

/**
 * Ciò che era rimasto sul camion scende appena si libera un posto, dalla consegna arrivata prima (ME-35). Si riprova dopo ogni mossa del
 * giocatore, e dopo ogni sveglia che ha liberato un posto: chi lo libera lo dice con `roomFreed`. *Perché non dopo ogni sveglia:* con 400
 * clienti in giro ne suonano mille al secondo, e guardare un magazzino da duemila moduli costa un terzo di millesimo.
 */
export function unloadWaiting(state: State): void {
  beside(state).roomFreed = false
  if (!state.deliveries.some(isAboard)) return
  for (const delivery of inOrder(state).filter(isAboard)) unload(state, delivery)
  if (!state.deliveries.some(isAboard)) rest(state)
}
