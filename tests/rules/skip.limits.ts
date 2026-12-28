// Quanto dura il salto (PA-84): dodici ore di gioco, un minuto alla volta come nel processo delle regole.
import { test } from 'node:test'
import { openReady } from '../../src/ready'
import { advance, readPage, type State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { assign, work } from './errands'
import { E, S, put } from './placing'
import { at, must, newShop } from './shop'
import { onTheWay, toShelf } from './stock'
import { best, lasts, within } from './timing'

const NIGHT = 720
function skipNight(state: State): number {
  return lasts(() => { for (let minute = 0; minute < NIGHT; minute++) advance(state, state.now + 1_000) })
}
const GOODS = ['spaghetti', 'penne', 'rice', 'flour', 'sugar', 'salt', 'olive-oil', 'vinegar', 'polenta', 'couscous']
/** Cento scaffali in sala, tutti vuoti: a ogni minuto si guarda di ognuno che cosa manca. E dieci consegne in viaggio. Stanno uno sull'altro: qui conta quanti sono. */
function bigShop(seed: number): State {
  const state = newShop({ seed })
  for (let shelf = 0; shelf < 100; shelf++) {
    const { shelves } = addFurniture(state, { model: 'wall-shelf-large', place: { ...at(3 + (shelf % 10), 2 + (shelf % 7)), facing: S }, paid: 0, state: 'ready' })
    shelves.forEach((one, index) => { one.label = GOODS[(shelf + index) % GOODS.length] })
  }
  for (let truck = 0; truck < 10; truck++) onTheWay(state, 60 + truck * 30, GOODS.map((product) => [product, 5]))
  return state
}

test('PA-84: dodici ore di gioco si saltano in 5 secondi veri al massimo, con il lotto di partenza pieno e con cento scaffali vuoti', (context) => {
  within(context, best((seed) => ({ 'il lotto pieno, ms': skipNight(openReady('full-plan')), 'cento scaffali vuoti, ms': skipNight(bigShop(seed)) })),
    { 'il lotto pieno, ms': [25, 5_000], 'cento scaffali vuoti, ms': [60, 5_000] })
})

test('PA-82: con una notte davanti e otto lavori in lista, la prima lettura di «Apertura» li prova su una copia; le altre no', (context) => {
  within(context, best((seed) => {
    const state = newShop({ seed })
    advance(state, 21 * 60_000)
    const rack = put(state, ['storage-rack-small', 15, 2, S])
    toShelf(state, rack, 1, 'rice', 100)
    const shelves = [2, 4, 6, 8].map((col) => put(state, ['wall-shelf-large', col, 2, S]))
    for (const [index, furniture] of shelves.entries()) {
      must(state, assign(furniture, [1], 'rice'))
      must(state, work({ kind: 'restock', furniture, shelves: [1] }))
      must(state, work({ kind: 'build', furniture: put(state, ['wall-shelf-small', 4, 6 + index, E], 'parcel') }))
    }
    const read = (): number => lasts(() => readPage(state, { page: 'opening' }))
    return { 'la prima volta, ms': read(), 'le altre, ms': read() }
  }), { 'la prima volta, ms': [8, 40], 'le altre, ms': [0.05, 20] })
})
