// La scheda di un prodotto, o delle buste di carta (SC-84): dov'è la sua merce (ME-09, ME-10), e i suoi ripiani in sala.
import { getFurniture, holds, isBuilt } from '../../catalog'
import type { GoodsModel } from '../../shared/catalog'
import type { PageRequest } from '../../shared/pages'
import type { Coming, ProductPage, ProductShelf } from '../../shared/pages/product'
import { inOrder } from '../goods/arrivals'
import { whereIs, worthOf } from '../goods/count'
import { stockIn } from '../goods/reorder'
import { isStorage } from '../goods/storage'
import { canBuy } from '../growth/open'
import { tagOf } from '../money/prices'
import { incomeADay, lastsFor, soldBefore } from '../money/sales'
import { ownerOf } from '../people/owner'
import { named } from '../plan/names'
import type { State } from '../state'
import { whyNotGive } from '../tasks/tasks'
import { ALL_GOODS } from './order'
import { HIDDEN } from './parts'
import { asSeen } from './seen'

export function product(state: State, { of }: PageRequest): ProductPage | null {
  const goods = ALL_GOODS.find(({ id }) => id === of)
  if (!goods || !isBuilt(goods)) return null
  const seen = asSeen(state), { id, department } = goods, { inTransit, atDock, inStockroom, onShelf, carried, withCustomer } = whereIs(seen)(id)
  const soldToday = state.history.goods.find((count) => count.product === id)?.today ?? 0, stock = stockIn(state)(id)
  return {
    page: 'product', at: state.now, product: id,
    coming: comingOf(state, goods), dock: atDock, stockroom: inStockroom, displayed: onShelf,
    soldToday: department === null ? null : soldToday, soldInWeek: department === null ? null : soldBefore(state, id),
    carried, withCustomers: withCustomer, ...(stock && { stock }),
    // tutti i pezzi, anche quelli in viaggio (SO-33)
    reserve: { worth: worthOf(seen, id), days: lastsFor(state, id, inTransit + atDock + inStockroom + onShelf + carried + withCustomer), income: incomeADay(state, id) },
    shelves: shelvesOf(seen, goods), price: department === null ? null : tagOf(state, id),
    can: { order: canBuy(state, id) ? null : HIDDEN, restock: whyNotGive(state, ownerOf(state), { kind: 'restockProduct', product: id }) },
  }
}

/** Consegna per consegna, dalla prima. Ciò che è rimasto sul camion è ancora in viaggio (ME-35): la sua ora è già passata. */
const comingOf = (state: State, { id }: GoodsModel): readonly Coming[] =>
  inOrder(state).flatMap(({ arrives, goods }) => goods.filter((stack) => stack.product === id).map(({ units }) => ({ units, arrives })))

/** Quelli con il suo cartellino, e quelli in cui restano dei suoi pezzi anche se il cartellino è di un altro, o non c'è più (ME-49, ME-50). */
const shelvesOf = ({ furniture }: State, goods: GoodsModel): readonly ProductShelf[] => furniture.flatMap((piece) => {
  const model = getFurniture(piece.model)
  if (piece.state !== 'ready' || isStorage(model)) return []
  return piece.shelves.flatMap(({ label, product: held, units }, index) => {
    const assigned = label === goods.id, isIts = held === goods.id
    return assigned || isIts ? [{ furniture: named(piece), shelf: index + 1, units: isIts ? units : 0, holds: holds(model, goods), assigned }] : []
  })
})
