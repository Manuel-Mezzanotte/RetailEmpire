// Quanto costa leggere una pagina del tablet in un negozio grande. Quella aperta si rilegge fino a quattro volte al secondo, nello stesso
// processo che fa andare avanti il negozio: non lo può fermare più a lungo del suo passo più lungo (docs/TECNICA.md, 10).
import { test } from 'node:test'
import { readPage, type State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import type { PageRequest } from '../../src/shared/pages'
import { S } from './placing'
import { at, newShop } from './shop'
import { onTheWay } from './stock'
import { best, lasts, within } from './timing'

const GOODS = ['spaghetti', 'penne', 'rice', 'flour', 'sugar', 'salt', 'olive-oil', 'vinegar', 'polenta', 'couscous']
/** Cento scaffali da magazzino, ogni modulo del suo prodotto, e dieci consegne in viaggio. Stanno uno sull'altro: qui conta solo quanti sono. */
function wholesale(seed: number): State {
  const state = newShop({ seed })
  for (let rack = 0; rack < 100; rack++) {
    const { shelves } = addFurniture(state, { model: 'storage-rack-small', place: { ...at(14 + (rack % 7), 2 + (rack % 5)), facing: S }, paid: 0, state: 'ready' })
    shelves.forEach((shelf, index) => { shelf.label = GOODS[(rack + index) % GOODS.length] })
  }
  for (let truck = 0; truck < 10; truck++) onTheWay(state, 60 + truck, GOODS.map((product) => [product, 5]))
  return state
}
const SLOW = '«Magazzino» chiede circa 300 ms invece di 20: per ogni modulo rifà da capo il conto delle consegne in viaggio (ME-33)'

test('TECNICA 10: leggere una pagina con cento scaffali in magazzino e dieci consegne in viaggio', { todo: SLOW }, (context) => {
  within(context, best((seed) => {
    const state = wholesale(seed), of = state.furniture.at(-1)!.id
    const reading = (page: PageRequest): number => { readPage(state, page); return lasts(() => readPage(state, page)) }
    return {
      '«Magazzino», ms': reading({ page: 'stockroom' }), 'la scheda di uno scaffale, ms': reading({ page: 'furniture', of }),
      'la scelta del prodotto di un modulo, ms': reading({ page: 'assign', of, shelves: [1] }),
    }
  }), { '«Magazzino», ms': [4, 20], 'la scheda di uno scaffale, ms': [4, 20], 'la scelta del prodotto di un modulo, ms': [4, 20] })
})
