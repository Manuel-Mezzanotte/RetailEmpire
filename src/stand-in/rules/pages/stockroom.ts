// «Magazzino» (SC-80, SC-81).
import { DAY, hours } from '../../../catalog'
import type { StockroomGoods, StockroomPage } from '../../../shared/pages/stockroom'
import { isShort, stockIn } from '../reorder'
import { isRack, labelOf, named } from '../shop'
import { Stores, everywhere, reserveOfAll, spaceLeft } from '../stores'
import { moduleOf, modulesOf } from './furniture'
import type { FakePage } from './index'
import { ALL_BUILT } from './order'

const page = 'stockroom', at = 2 * DAY + hours(10)

export const stockroom: FakePage<StockroomPage> = {
  /**
   * Lo scaffale di `modules`, con i suoi due moduli. Il riso in arrivo occupa già dieci posti dei sessanta che restano (ME-33). Solo gli
   * spaghetti hanno una scorta: gli altri non hanno né un modulo né un ripiano.
   */
  full: {
    page, at, room: { free: 5_000, space: 20_000 }, freeModules: 0, worth: { shop: 0, back: 18_990 }, income: 0,
    goods: [
      { product: 'spaghetti', stockroom: 100, dock: 0, coming: 0, stock: { have: 100, min: 20, max: 80, space: 100, module: true, crates: 0 } }, { product: 'rice', stockroom: 40, dock: 0, coming: 10 },
      { product: 'flour', stockroom: 0, dock: 18, coming: 0 }, { product: 'fresh-milk', stockroom: 0, dock: 0, coming: 48 },
    ],
    racks: [{ id: 22, model: 'storage-rack-small', number: 1, shelves: [moduleOf('spaghetti', 100, 100), moduleOf('rice', 40, 100, null)] }],
  },
  /** Nessuno scaffale nel retro, e niente che non sia in sala. */
  empty: { page, at, room: { free: 0, space: 0 }, worth: { shop: 0, back: 0 }, income: 0, goods: [], racks: [] },

  read(shop) {
    const where = everywhere(shop), stockOf = stockIn(shop), racks = [...shop.pieces.values()].filter(({ look }) => look.state === 'ready' && isRack(look.model)), { modules } = Stores.of(shop)
    const labelled = new Set(racks.flatMap(({ look }) => look.shelves.map(labelOf)))
    const goods = ALL_BUILT.flatMap((product): StockroomGoods[] => {
      const { stockroom: inside, dock, coming } = where(product), stock = stockOf(product)
      return inside + dock + coming > 0 || labelled.has(product) || isShort(stock) ? [{ product, stockroom: inside, dock, coming, ...(stock && { stock }) }] : []
    })
    return {
      page, at: shop.now, room: spaceLeft(shop), ...(modules.length ? { freeModules: modules.filter(({ label, units }) => label === null && units === 0).length } : {}),
      ...reserveOfAll(shop),
      goods: [...goods.filter(({ stock }) => isShort(stock)), ...goods.filter(({ stock }) => !isShort(stock))], racks: racks.map((piece) => ({ ...named(piece), shelves: modulesOf(piece) })),
    }
  },
}
