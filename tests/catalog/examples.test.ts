// Gli esempi in fondo a docs/CATALOGO.md, con i numeri della guida riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, FURNITURE, getGoods, getProduct, TREE_NODES } from '../../src/catalog'
import { pointsFor } from '../../src/rules/growth/levels'
import type { FurnitureModel } from '../../src/shared/catalog'

const coded = (code: string): FurnitureModel => FURNITURE.find((model) => model.code === code) ?? assert.fail(`il ${code} non c’è`)
/** Quanti pezzi stanno in un ripiano, o in un modulo: lo spazio diviso l'ingombro, senza i decimali (ME-15). */
const pieces = (model: FurnitureModel, goods: string): number => (fits(model, getGoods(goods)) ? Math.floor(model.space / getGoods(goods).size) : 0)

test('CA-E1: due scaffali piccoli o uno grande', () => {
  const [small, large] = [coded('001'), coded('002')], { price, cost } = getProduct('spaghetti')
  assert.deepEqual([pieces(small, 'spaghetti'), pieces(large, 'spaghetti')], [30, 80])
  assert.deepEqual([2 * small.price, large.price, large.price - 2 * small.price], [300_00, 380_00, 80_00])
  assert.equal(price - cost, 40)
  assert.equal((large.price - 2 * small.price) / (price - cost), 200)
})

test('CA-E2: quanti pezzi stanno in un modulo da deposito', () => {
  const rack = coded('118'), cold = coded('124'), wanted = { 'tomatoes': 200, 'fresh-milk': 80, 'spaghetti': 100, 'plush-toys': 30, 'smartphones': 40, 'televisions': 5, 'washing-machines': 2 }
  assert.deepEqual([rack.space, cold.space], [100_00, 100_00])
  for (const [id, count] of Object.entries(wanted)) assert.equal(pieces(getProduct(id).keeps === 'cold' ? cold : rack, id), count, id)
})

test('CA-E3: il latte nel frigo', () => {
  const fridge = coded('017'), onShelf = pieces(fridge, 'fresh-milk')
  assert.deepEqual([fridge.shelves, onShelf], [10, 8])
  assert.equal(3 * onShelf, 24)
  assert.equal(getProduct('fresh-milk').crate, 24)
  assert.equal(fridge.shelves - 3, 7)
})

test('CA-E4: dieci colli nel retro', () => {
  const rack = coded('118'), { crate } = getProduct('spaghetti'), all = rack.shelves * pieces(rack, 'spaghetti')
  assert.deepEqual([rack.shelves, rack.space, all, crate, all / crate], [2, 100_00, 200, 20, 10])
})

test('CA-E5: che cosa si porta a mano e che cosa sopra un carrello', () => {
  const carried = ['fresh-milk', 'smartphones', 'televisions', 'washing-machines'].map((id) => getProduct(id).carried)
  assert.deepEqual(carried, ['hand', 'hand', 'bulky', 'bulky'])
})

test('CA-E6: le spese di Elena e di Marco', () => {
  const cost = (...ids: string[]): number => ids.reduce((sum, id) => sum + getProduct(id).price, 0)
  assert.deepEqual(['fresh-milk', 'coffee', 'cookies', 'cereal'].map((id) => getProduct(id).price), [160, 590, 250, 300])
  assert.equal(cost('fresh-milk', 'coffee', 'cookies', 'cereal'), 13_00)
  assert.deepEqual(['spaghetti', 'tomatoes', 'chocolate'].map((id) => getProduct(id).price), [140, 230, 180])
  assert.equal(cost('fresh-milk', 'fresh-milk', 'spaghetti', 'spaghetti', 'spaghetti', 'tomatoes', 'cookies', 'chocolate'), 14_00)
})

test('CA-E7: un posto auto con la colonnina', () => {
  assert.deepEqual([coded('260').price, coded('265').price, coded('260').price + coded('265').price], [500_00, 2_000_00, 2_500_00])
})

test('CA-E8, SV-E5: l’albero intero costa 419 punti, e ognuna delle tre strategie della guida ne costa 4', () => {
  assert.equal(TREE_NODES.length, 152)
  assert.equal(TREE_NODES.flatMap(({ rings }) => rings).reduce((sum, { cost }) => sum + cost, 0), 419)
  const strategies = [
    'node-dairy node-meat node-fish node-single-fridge', 'node-dairy node-dairy:2 node-single-fridge', 'node-cashier node-warehouse-worker node-storage-rack node-restocking-cart',
  ]
  for (const strategy of strategies) {
    const points = strategy.split(' ').map((step) => {
      const [id, ring = '1'] = step.split(':')
      return TREE_NODES.find((node) => node.id === id)?.rings[Number(ring) - 1].cost ?? assert.fail(id)
    })
    assert.equal(points.reduce((a, b) => a + b, 0), 4, strategy)
  }
})

test('SV-E6: quanto costano i tre nodi da cinque anelli', () => {
  const rings = (id: string): number[] => (TREE_NODES.find((node) => node.id === id) ?? assert.fail(id)).rings.map(({ cost }) => cost)
  assert.deepEqual(rings('node-full-delegation'), [3, 3, 4, 4, 6])
  for (const id of ['node-director', 'node-floor-monitoring']) assert.deepEqual(rings(id), [3, 3, 4, 4, 5], id)
  assert.deepEqual([3 + 3 + 4 + 4 + 6, 3 + 3 + 4 + 4 + 5], [20, 19])
})

test('SV-E7: i cinque lavori fatti con le mani costano 6 punti; tutta la scala 76, cioè il livello 56', () => {
  /** Quanto costano quei gradini, con i nodi che ci sono sulla strada. `id:5`: fino al quinto anello. */
  const cost = (steps: string): number => {
    const rings = new Map<string, number>()
    const open = (step: string): void => {
      const [id, ring = '1'] = step.split(':'), before = rings.get(id) ?? 0
      rings.set(id, Math.max(before, Number(ring)))
      if (before === 0) (TREE_NODES.find((node) => node.id === id) ?? assert.fail(id)).requires.forEach(open)
    }
    steps.split(' ').forEach((step) => { open(`node-${step}`) })
    return TREE_NODES.reduce((sum, node) => sum + node.rings.slice(0, rings.get(node.id) ?? 0).reduce((all, one) => all + one.cost, 0), 0)
  }
  const hands = 'cashier warehouse-worker cleaning guard stocker restocking-cart'
  assert.equal(cost(hands), 6)
  assert.equal(cost(`${hands} break-room self-checkouts department-manager head-of-security purchasing-clerk order-proposal automatic-order staff-manager shift-proposal director:5 full-delegation:5`), 76)
  const points = (level: number): number => Array.from({ length: level - 1 }, (_, i) => pointsFor(i + 2)).reduce((a, b) => a + b, 0)
  assert.ok(points(55) < 76 && points(56) >= 76, `${points(55)} e ${points(56)}`)
})

test('CA-E9: il negozio di prova si costruisce tutto nella fase 1', () => {
  const shelf = ['spaghetti', 'rice', 'penne', 'flour', 'sugar'], cold = ['fresh-milk', 'yogurt', 'butter', 'cream', 'mozzarella']
  for (const code of ['001', '017', '108']) assert.equal(coded(code).phase, 1, code)
  for (const [code, inside] of [['001', shelf], ['017', cold]] as const) for (const id of inside) {
    assert.equal(getProduct(id).phase, 1, id)
    assert.ok(pieces(coded(code), id) > 0, `${id} non sta nel ${code}`)
  }
})

test('CA-E10: le buste di una cassa', () => {
  const checkout = coded('108'), { size, crate, cost } = getGoods('paper-bags'), full = pieces(checkout, 'paper-bags')
  assert.deepEqual([checkout.space, size, full, crate, full / crate], [50_00, 10, 500, 100, 5])
  assert.deepEqual([crate * cost, cost], [5_00, 5])
})
