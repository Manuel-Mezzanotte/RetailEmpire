// Le mosse che il giocatore non ha (docs/TECNICA.md, 12): portano in un attimo una partita pronta al punto che si vuole guardare. Passano
// dagli stessi controlli di quelle vere, e i conti tornano. Le conosce solo chi rifà una partita pronta, nelle pagine di sviluppo; se
// finissero nel gioco online la costruzione si fermerebbe, per la parola che sta nei loro errori (docs/TECNICA.md, 11).
import { WARDROBE, getFurniture, getGoods, holds, misfit } from '../../catalog'
import type { CatalogId, Cents, Id, Place } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { Reason, Reply } from '../../shared/reasons'
import { serve } from '../checkout/serve'
import { addDelivery, unloadWaiting } from '../goods/deliveries'
import { setLabel } from '../goods/labels'
import { moveUnits } from '../goods/move'
import { isStorage } from '../goods/storage'
import { pay } from '../money/pay'
import { watch } from '../notices/watch'
import { ownerOf } from '../people/owner'
import { enter } from '../people/people'
import { checkPlacement } from '../placement'
import { cellsToUse, facingTo } from '../plan/access'
import { addFurniture } from '../plan/furniture'
import { planOf } from '../plan/plan'
import { findById, type FurnitureState, type State } from '../state'
import { giveTask } from '../tasks/tasks'
import { apply } from './apply'

export type DevCommand = Readonly<
  /** Più capitale iniziale. */
  | { do: 'dev.money'; more: Cents }
  /** Un arredo comprato, già montato. `goods`: che cosa ha su ogni ripiano, dal primo; con 0 pezzi c'è solo il cartellino. */
  | { do: 'dev.furniture'; model: CatalogId; place: Place; goods?: readonly DevGoods[] }
  /** Ogni ripiano in sala e ogni cassa di nuovo pieni, con il prodotto che hanno. Per arrivare a un giorno più avanti senza rifornire a mano. */
  | { do: 'dev.refill' }
  /** Un cassiere già al suo posto: serve lì finché il negozio non chiude. Nel gioco i dipendenti arrivano nella fase 3, e da solo il proprietario ne serve una sola. */
  | { do: 'dev.cashier'; checkout: Id }
>
export interface DevGoods { readonly product: CatalogId; readonly units: number }

/** Una mossa di una partita pronta: una del giocatore, o una di queste. */
export function applyDev(state: State, command: Command | DevCommand): Reply {
  switch (command.do) {
    case 'dev.money': return giveMoney(state, command.more)
    case 'dev.furniture': return furnish(state, command)
    case 'dev.refill': return refill(state)
    case 'dev.cashier': return hire(state, command.checkout)
    default: return apply(state, command)
  }
}

function giveMoney({ money }: State, more: Cents): Reply {
  // dopo il primo movimento le righe del registro non porterebbero più al saldo (SO-29)
  if (money.rows.length > 0) throw new Error('STAND_IN: il capitale di una partita pronta si cambia prima di ogni altra mossa')
  money.start += more
  money.balance += more
  return { ok: true }
}

function furnish(state: State, { model, place, goods = [] }: Extract<DevCommand, { do: 'dev.furniture' }>): Reply {
  const entry = getFurniture(model)
  if (goods.length > entry.shelves) throw new Error(`STAND_IN: ${model} non ha ${goods.length} ripiani`)
  const why = checkPlacement(planOf(state), { model }, place, state.money.balance)
    ?? goods.reduce<Reason | null>((found, { product }) => found ?? misfit(entry, getGoods(product)), null)
  if (why) return { ok: false, why }
  const furniture = addFurniture(state, { model, place, paid: entry.price, state: 'ready' })
  pay(state, { kind: 'furniture', amount: 0 - entry.price, about: model })
  goods.forEach((stack, index) => { fill(state, furniture, index + 1, stack) })
  unloadWaiting(state)
  watch(state)
  return { ok: true, made: furniture.id }
}

function refill(state: State): Reply {
  for (const furniture of state.furniture) if (furniture.state === 'ready' && !isStorage(getFurniture(furniture.model))) furniture.shelves.forEach(({ product, label, units }, index) => {
    const sells = product ?? label, more = sells ? holds(getFurniture(furniture.model), getGoods(sells)) - units : 0
    if (sells && more > 0) fill(state, furniture, index + 1, { product: sells, units: more })
  })
  unloadWaiting(state)
  watch(state)
  return { ok: true }
}

function hire(state: State, station: Id): Reply {
  const work = { kind: 'serve', station } as const, why = serve.check(state, ownerOf(state), work), piece = findById(state.furniture, station)
  if (why || !piece) return { ok: false, why: why ?? { code: 'gone' } }
  const [cell] = cellsToUse(planOf(state), piece, 'squad')
  giveTask(state, enter(state, { kind: 'employee', look: 0, wardrobe: WARDROBE, cell, facing: facingTo(piece, cell) }), work)
  return { ok: true }
}

/** La strada della merce vera, tutta in un istante: pagata, consegnata, portata (ME-03). In magazzino entra da sola (ME-36). */
function fill(state: State, furniture: FurnitureState, shelf: number, { product, units }: DevGoods): void {
  const { crate, cost } = getGoods(product), delivery = addDelivery(state, state.nextId).id, owner = ownerOf(state).id
  if (!isStorage(getFurniture(furniture.model))) setLabel(state, furniture, shelf, product)
  for (let left = units; left > 0; left -= crate) carry(state, { product, units: Math.min(left, crate) }, delivery, owner, furniture, shelf)
  if (units > 0) pay(state, { kind: 'goods', about: delivery, lines: [{ product, units, price: cost }], transport: 0 })
  state.deliveries.pop()
}
function carry(state: State, stack: DevGoods, delivery: Id, person: Id, furniture: FurnitureState, shelf: number): void {
  const inTransit = { at: 'inTransit', delivery } as const, spot = { furniture: furniture.id, shelf }
  moveUnits(state, { ...stack, from: { at: 'supplier' }, to: inTransit })
  if (isStorage(getFurniture(furniture.model))) return moveUnits(state, { ...stack, from: inTransit, to: { at: 'inStockroom', ...spot } })
  const crate = state.dock.indexOf(null)
  moveUnits(state, { ...stack, from: inTransit, to: { at: 'atDock', crate } })
  moveUnits(state, { ...stack, from: { at: 'atDock', crate }, to: { at: 'carried', person } })
  moveUnits(state, { ...stack, from: { at: 'carried', person }, to: { at: 'onShelf', ...spot } })
}
