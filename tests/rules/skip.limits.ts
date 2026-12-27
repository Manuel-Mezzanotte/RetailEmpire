// Quanto dura il salto (PA-84): dodici ore di gioco, un minuto alla volta come nel processo delle regole.
import { test } from 'node:test'
import { openReady } from '../../src/ready'
import { advance, type State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { S } from './placing'
import { at, newShop } from './shop'
import { onTheWay } from './stock'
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
    { 'il lotto pieno, ms': [60, 5_000], 'cento scaffali vuoti, ms': [250, 5_000] })
})
