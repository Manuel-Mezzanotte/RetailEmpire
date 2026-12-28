// «Magazzino»: un prodotto per riga (SC-80), e gli scaffali del retro con i loro moduli (SC-81).
import { getFurniture, getGoods } from '../../catalog'
import type { SpaceLeft, StockroomPage } from '../../shared/pages/stockroom'
import { whereIs } from '../goods/count'
import { boardAfterArrivals, ifLabelled } from '../goods/incoming'
import { racksOf } from '../goods/storage'
import { named } from '../plan/names'
import type { State } from '../state'
import { shelfCards } from './furniture'
import { ALL_GOODS } from './order'

export function stockroom(state: State): StockroomPage {
  const where = whereIs(state), racks = racksOf(state), neededAt = ifLabelled(state), assigned = new Set(racks.flatMap(({ shelves }) => shelves.map(({ label }) => label)))
  const goods = ALL_GOODS.map(({ id }) => {
    const { inStockroom, atDock, inTransit } = where(id)
    return { product: id, stockroom: inStockroom, dock: atDock, coming: inTransit }
  })
  return {
    page: 'stockroom', at: state.now, room: spaceLeft(state),
    goods: goods.filter(({ product, stockroom: inside, dock, coming }) => inside + dock + coming > 0 || assigned.has(product)),
    racks: racks.map((rack) => ({ ...named(rack), shelves: shelfCards(state, rack, neededAt) })),
  }
}

/** Il posto dei moduli, e quanto ne resta quando sarà entrata anche la merce in viaggio (ME-33). */
export function spaceLeft(state: State): SpaceLeft {
  const space = racksOf(state).map(({ model }) => getFurniture(model)).reduce((sum, { shelves, space: each }) => sum + shelves * each, 0)
  const taken = boardAfterArrivals(state).reduce((sum, { stockroom: inside, product, units }) => (inside && product !== null ? sum + units * getGoods(product).size : sum), 0)
  return { free: space - taken, space }
}
