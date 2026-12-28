// Le consegne: partono appena l'ordine è pagato, arrivano al loro minuto ed entrano da sole (ME-27, ME-34…36).
import { getGoods } from '../../catalog'
import type { Id } from '../../shared/basics'
import type { OrderLine } from '../../shared/commands'
import { beside } from '../beside'
import { goodsArrived, goodsUnloaded, type Unloaded } from '../notices/events'
import { newId, type DeliveryState, type Stack, type State } from '../state'
import { setWake } from '../time/wakes'
import { inOrder, loadsOf, shipmentsOf } from './arrivals'
import { cratesFor, cratesOf } from './count'
import { bagsToLand } from './last-bags'
import { moveUnits, type Move } from './move'
import { stow } from './stow'
import { awaitNext, bring, isAboard, rest, showCargo } from './truck'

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
  const crates = cratesOf(delivery.goods)
  bring(state, delivery.goods)
  goodsArrived(state, { crates, ...unload(state, delivery) })
  rest(state)
}

/** Fa scendere ciò che ci sta, e dice dove. Il resto conta ancora come «in viaggio», e aspetta sul camion; le ultime buste scendono sempre (ME-35). */
function unload(state: State, delivery: DeliveryState): Unloaded {
  const { goods } = delivery, before = goods.map((stack) => ({ ...stack })), moves = [...stow(state, loadsOf(delivery)).moves]
  for (const move of moves) moveUnits(state, move)
  const bags = bagsToLand(state, delivery)
  if (bags) { moveUnits(state, bags); moves.push(bags) }
  if (goods.length === 0) state.deliveries.splice(state.deliveries.indexOf(delivery), 1)
  if (moves.length > 0) showCargo(state)
  return unloaded(before, moves, goods)
}
/**
 * I colli scesi per intero. I pezzi riempiono prima il magazzino, poi lo scarico, e gli ultimi restano a bordo: un collo diviso fra i
 * primi due conta allo scarico (ME-41), uno rimasto a metà sul camion conta quando finisce di scendere.
 */
function unloaded(before: readonly Stack[], moves: readonly Move[], left: readonly Stack[]): Unloaded {
  let stockroom = 0, dock = 0
  for (const { product, units } of before) {
    const aboard = cratesFor(product, left.find((stack) => stack.product === product)?.units ?? 0)
    const inside = moves.reduce((sum, { product: one, units: some, to }) => (one === product && to.at === 'inStockroom' ? sum + some : sum), 0)
    const outside = cratesFor(product, Math.max(0, units - aboard * getGoods(product).crate - inside))
    dock += outside
    stockroom += cratesFor(product, units) - aboard - outside
  }
  return { stockroom, dock }
}

/**
 * Ciò che era rimasto sul camion scende appena si libera un posto, dalla consegna arrivata prima (ME-35). Si riprova dopo ogni mossa del
 * giocatore, e dopo ogni sveglia che ha liberato un posto: chi lo libera lo dice con `roomFreed`. *Perché non dopo ogni sveglia:* con 400
 * clienti in giro ne suonano mille al secondo, e guardare un magazzino da duemila moduli costa un terzo di millesimo.
 */
export function unloadWaiting(state: State): void {
  beside(state).roomFreed = false
  if (!state.deliveries.some(isAboard)) return
  for (const delivery of inOrder(state).filter(isAboard)) goodsUnloaded(state, delivery.arrives, unload(state, delivery))
  if (!state.deliveries.some(isAboard)) rest(state)
}
