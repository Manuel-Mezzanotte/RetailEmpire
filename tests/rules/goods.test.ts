import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getProduct } from '../../src/catalog'
import { check, takeFrame, type State } from '../../src/rules'
import { countUnits, everyStack } from '../../src/rules/goods/count'
import { holds, moveUnits, type Where } from '../../src/rules/goods/move'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import { addFurniture } from '../../src/rules/plan/furniture'
import { newId } from '../../src/rules/state'
import { cellNumber } from '../../src/shared/basics'
import { at, newShop, sound } from './shop'

const MILK = 'fresh-milk'
/** Un negozio con un frigo, un modulo freddo, un ordine appena pagato e un cliente. Ogni ripiano è del latte. */
function stocked() {
  const state = newShop()
  const put = (model: string, col: number, row: number) => {
    const { id, shelves } = addFurniture(state, { model, place: { ...at(col, row), facing: 2 }, paid: 0, state: 'ready' })
    for (const shelf of shelves) shelf.label = MILK
    return id
  }
  const fridge = put('fridge-double-door', 3, 2), rack = put('cold-storage-rack', 15, 2)
  const order = newId(state)
  state.orders.push({ id: order, goods: [] })
  const customer = enter(state, { kind: 'customer', look: 2, wardrobe: 1, cell: cellNumber(at(7, 7)), facing: 0 }).id
  state.people[1].wake = state.now + 1_000        // un cliente ha sempre una sveglia
  state.people[1].order = 999
  state.nextOrder = 1_000
  const owner = ownerOf(state).id
  const supplier: Where = { at: 'supplier' }, transit: Where = { at: 'inTransit', order }, dock = (crate: number): Where => ({ at: 'atDock', crate })
  const stock = (shelf: number): Where => ({ at: 'inStockroom', furniture: rack, shelf }), shelf = (n: number): Where => ({ at: 'onShelf', furniture: fridge, shelf: n })
  const hands: Where = { at: 'carried', person: owner }, basket: Where = { at: 'withCustomer', person: customer }, sold: Where = { at: 'sold' }
  const move = (units: number, from: Where, to: Where, by?: number) => moveUnits(state, { product: MILK, units, from, to, by })
  return { state, fridge, rack, owner, customer, supplier, transit, dock, stock, shelf, hands, basket, sold, move }
}
/** Dov'è il latte: quanti pezzi in ogni posto. */
function whereIs(state: State): Record<string, number> {
  const held: Record<string, number> = {}
  for (const { at, units } of everyStack(state)) held[at] = (held[at] ?? 0) + units
  return held
}

test('ME-E4: 48 bottiglie comprate sono 24 in viaggio, 8 in magazzino, 10 nel frigo e 6 vendute', () => {
  const { state, supplier, transit, dock, stock, shelf, hands, basket, sold, move } = stocked()
  move(48, supplier, transit)
  move(24, transit, dock(0))
  move(8, dock(0), hands)
  move(8, hands, stock(1))
  for (const n of [1, 2]) { move(8, dock(0), hands); move(8, hands, shelf(n)) }
  move(6, shelf(2), basket)
  sound(state)
  move(6, basket, sold)
  assert.deepEqual(whereIs(state), { inTransit: 24, inStockroom: 8, onShelf: 10 })
  assert.deepEqual(state.history.goods, [{ product: MILK, bought: 48, sold: 6 }])
  assert.equal(countUnits(state), 42)
  sound(state)
})

test('ME-E11: una bottiglia venduta su ventiquattro: 23 restano, 1 è uscita', () => {
  const { state, supplier, transit, dock, shelf, hands, basket, sold, move } = stocked()
  move(24, supplier, transit)
  move(24, transit, dock(5))
  for (const n of [1, 2, 3]) { move(8, dock(5), hands); move(8, hands, shelf(n)) }
  move(1, shelf(1), basket)
  move(1, basket, sold)
  assert.deepEqual([whereIs(state), state.history.goods], [{ onShelf: 23 }, [{ product: MILK, bought: 24, sold: 1 }]])
  assert.deepEqual(state.dock, [null, null, null, null, null, null], 'il posto dello scarico è di nuovo vuoto')
  sound(state)
})

test('ME-03: tutti e soli i passaggi della tabella', () => {
  const allowed = [
    'fornitore → viaggio',
    'viaggio → magazzino', 'viaggio → scarico',
    'scarico → mano', 'magazzino → mano',
    'mano → ripiano', 'mano → magazzino', 'mano → scarico',
    'ripiano → mano',
    'ripiano → cliente',
    'cliente → venduto',
    // si vende l'arredo che la contiene (CO-72)
    'ripiano → magazzino', 'magazzino → magazzino', 'scarico → magazzino', 'ripiano → scarico', 'magazzino → scarico', 'scarico → scarico',
  ]
  const names = ['fornitore', 'viaggio', 'scarico', 'magazzino', 'mano', 'ripiano', 'cliente', 'venduto'] as const
  /** Da dove è passato un pezzo che adesso è lì. */
  const history = { fornitore: [], viaggio: ['viaggio'], scarico: ['viaggio', 'scarico'], magazzino: ['viaggio', 'magazzino'], mano: ['viaggio', 'scarico', 'mano'],
    ripiano: ['viaggio', 'scarico', 'mano', 'ripiano'], cliente: ['viaggio', 'scarico', 'mano', 'ripiano', 'cliente'], venduto: ['viaggio', 'scarico', 'mano', 'ripiano', 'cliente', 'venduto'] } as const
  const passed: string[] = []
  for (const from of names) for (const to of names) {
    const { state, supplier, transit, dock, stock, shelf, hands, basket, sold, move } = stocked()
    const places = { fornitore: supplier, viaggio: transit, scarico: dock(0), magazzino: stock(1), mano: hands, ripiano: shelf(1), cliente: basket, venduto: sold }
    let here: Where = supplier
    for (const next of history[from]) { move(1, here, places[next]); here = places[next] }
    // verso un posto dello stesso tipo si va in un altro
    const target = from !== to ? places[to] : to === 'scarico' ? dock(1) : to === 'magazzino' ? stock(2) : places[to]
    try { move(1, here, target); passed.push(`${from} → ${to}`); sound(state) } catch (error) { assert.match(String(error), /ME-03 non lo permette/, `${from} → ${to}`) }
  }
  assert.deepEqual(passed.sort(), allowed.sort())
})

test('ME-E3: in un ripiano del frigo stanno 8 bottiglie di latte, 20 yogurt, 25 burro, 20 mozzarelle o 20 panne', () => {
  for (const [product, units] of [[MILK, 8], ['yogurt', 20], ['butter', 25], ['mozzarella', 20], ['cream', 20]] as const) {
    const { state, supplier, transit, dock, shelf, hands } = stocked()
    const move = (n: number, from: Where, to: Where) => moveUnits(state, { product, units: n, from, to })
    move(units + 1, supplier, transit)
    move(1, transit, dock(1))
    move(1, dock(1), hands)
    // il resto passa per due posti: un posto dello scarico tiene al massimo un collo
    for (let left = units; left > 0; left -= 5) { const n = Math.min(5, left); move(n, transit, dock(2)); move(n, dock(2), hands) }
    move(units, hands, shelf(1))
    assert.throws(() => move(1, hands, shelf(1)), /c'è posto per 0/)
    sound(state)
  }
})

test('di un ingombrante in sala ce ne sta uno solo, in magazzino quanti ne entrano (ME-15, ME-88)', () => {
  // un murale grande ha 8000 di spazio, un tavolino ne occupa 3000; lo scaffale da ingombranti ne ha 30000
  const [table, shelf, rack] = [getProduct('coffee-tables'), getFurniture('wall-shelf-large'), getFurniture('bulky-storage-rack')]
  assert.deepEqual([table.size, shelf.space, rack.space], [3_000, 8_000, 30_000])
  assert.deepEqual([holds(shelf, table), holds(rack, table)], [1, 10])
  assert.equal(holds(getFurniture('wall-shelf-small'), { ...table, size: 1_000_000 }), 0, 'se viene zero, lì non si può mettere')
})

test('un posto dello scarico tiene un prodotto solo, e al massimo i pezzi di un collo (ME-43)', () => {
  const { state, supplier, transit, dock, move } = stocked()
  move(48, supplier, transit)
  move(24, transit, dock(0))
  assert.throws(() => move(1, transit, dock(0)), /c'è posto per 0/)
  moveUnits(state, { product: 'yogurt', units: 20, from: supplier, to: transit })
  move(6, transit, dock(1))
  assert.throws(() => moveUnits(state, { product: 'yogurt', units: 1, from: transit, to: dock(1) }), /c'è posto per 0/)
  assert.throws(() => move(1, transit, dock(6)), /non ha il posto 6/)
  sound(state)
})

test('due prodotti non si mescolano in un ripiano, e i pezzi che non ci sono non si spostano (ME-02, ME-15)', () => {
  const { state, supplier, transit, dock, shelf, hands, move } = stocked()
  move(24, supplier, transit)
  move(24, transit, dock(0))
  move(4, dock(0), hands)
  move(4, hands, shelf(1))
  moveUnits(state, { product: 'yogurt', units: 5, from: supplier, to: transit })
  moveUnits(state, { product: 'yogurt', units: 5, from: transit, to: dock(1) })
  moveUnits(state, { product: 'yogurt', units: 5, from: dock(1), to: hands })
  assert.throws(() => moveUnits(state, { product: 'yogurt', units: 1, from: hands, to: shelf(1) }), /c'è posto per 0/)
  assert.throws(() => move(21, dock(0), hands), /lì ce ne sono 20/)
  for (const units of [0, -1, 1.5]) assert.throws(() => move(units, dock(0), hands), /quanti pezzi/)
  // un passaggio rifiutato non ha cambiato niente
  assert.deepEqual(whereIs(state), { atDock: 20, onShelf: 4, carried: 5 })
  sound(state)
})

test('la merce passa di mano solo fra chi può averla: la squadra la porta, un cliente la compra', () => {
  const { supplier, transit, dock, owner, customer, shelf, hands, move } = stocked()
  move(8, supplier, transit)
  move(8, transit, dock(0))
  assert.throws(() => move(1, dock(0), { at: 'carried', person: customer }), /«customer»/)
  move(8, dock(0), hands)
  move(8, hands, shelf(1))
  assert.throws(() => move(1, shelf(1), { at: 'withCustomer', person: owner }), /«owner»/)
})

test('ogni passaggio si vede: chi l’ha fatto, e quanti pezzi ci sono adesso', () => {
  const { state, owner, supplier, transit, dock, shelf, hands, basket, move } = stocked()
  move(24, supplier, transit)
  move(24, transit, dock(0))
  takeFrame(state)
  move(8, dock(0), hands, owner)
  move(8, hands, shelf(3), owner)
  move(1, shelf(3), basket)
  const crates = (units: number) => [{ product: MILK, units }, null, null, null, null, null]
  const at = state.now, fridge = 52, person = { owner: 0, customer: 1 }
  assert.deepEqual(takeFrame(state).changes, [
    { is: 'dock', at, crates: crates(16), by: person.owner },
    { is: 'hands', at, who: person.owner, holds: { what: 'crate', products: [MILK], fill: 0 } },
    { is: 'hands', at, who: person.owner, holds: null },
    { is: 'shelf', at, furniture: fridge, shelf: 3, product: MILK, units: 8, by: person.owner },
    { is: 'shelf', at, furniture: fridge, shelf: 3, product: MILK, units: 7 },
    { is: 'hands', at, who: person.customer, holds: { what: 'units', products: [MILK], fill: 0 } },
  ])
})

test('se un pezzo sparisce o si raddoppia, il controllo di ME-02 se ne accorge', () => {
  const { state, supplier, transit, dock, move } = stocked()
  move(24, supplier, transit)
  move(24, transit, dock(0))
  sound(state)
  state.dock[1] = { product: MILK, units: 1 }
  assert.deepEqual(check(state).map(({ rule }) => rule), ['ME-02'])
  state.dock[1] = null
  state.dock[0] = { product: MILK, units: 23 }
  assert.match(check(state)[0].says, /fresh-milk: comprati 24, nei sette posti 23, usciti 0/)
})
