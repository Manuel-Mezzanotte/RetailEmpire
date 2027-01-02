import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, snapshot, takeFrame } from '../../src/rules'
import { beside } from '../../src/rules/beside'
import { enter, leave } from '../../src/rules/people/people'
import { shelfLook } from '../../src/rules/view/looks'
import { Slots } from '../../src/rules/view/slots'
import { sendTo } from '../../src/rules/walk/walk'
import { cellNumber } from '../../src/shared/basics'
import { ACTION, NONE, readSegments } from '../../src/shared/frame'
import { BusyShop } from './busy'
import { at, go, newShop, order, sound } from './shop'
import { Viewer } from './viewer'

test('uno stato completo, più mille messaggi, è lo stato completo di quel momento', () => {
  const busy = new BusyShop(newShop(), 1)
  const viewer = new Viewer(busy.state)
  viewer.same()
  while (viewer.messages < 1_000) {
    // di solito un passo per messaggio; ogni tanto di più, come quando il computer è lento
    for (let steps = viewer.messages % 7 === 0 ? 5 : 1; steps > 0; steps--) busy.step()
    viewer.next()
    if (viewer.messages % 20 === 0) viewer.same()
  }
  viewer.same()
  assert.ok(viewer.heaviest < 4_096, `il messaggio più pesante è di ${viewer.heaviest} byte`)
  const { people, furniture, history } = busy.state
  // all'inizio ci sono già i 42 pezzi del piazzale
  assert.ok(people.length > 5 && furniture.length > 60 && history.goods.length > 3, `${people.length} persone, ${furniture.length} arredi, ${history.goods.length} prodotti`)
})

test('i messaggi si possono anche unire: ciò che conta è che non se ne perda nessuno', () => {
  const busy = new BusyShop(newShop(), 2)
  const viewer = new Viewer(busy.state)
  for (let i = 0; i < 40; i++) { for (let steps = 0; steps < 50; steps++) busy.step(); viewer.next(); viewer.same() }
})

test('il posto di chi se ne va non si ridà nello stesso messaggio; dal messaggio dopo sì', () => {
  const state = newShop()
  const come = (col: number) => enter(state, { kind: 'customer', look: col, wardrobe: 1, cell: cellNumber(at(col, 5)), facing: 0 })
  const slotOf = ({ id }: { id: number }) => beside(state).people.of(id)
  const [first, second] = [come(4), come(5)]
  assert.deepEqual([first, second].map(slotOf), [1, 2])
  takeFrame(state)
  leave(state, first)
  const third = come(6)
  assert.equal(slotOf(third), 3, 'nello stesso messaggio il posto 1 è ancora di chi è uscito')
  takeFrame(state)
  const fourth = come(7), fifth = come(8)
  assert.deepEqual([fourth, fifth].map(slotOf), [1, 4], 'dal messaggio dopo il più basso libero')
  // chi entra ed esce fra un messaggio e l'altro
  leave(state, fifth)
  assert.equal(slotOf(come(9)), 5)
})

test('lo stesso vale per gli arredi, che usano gli stessi posti', () => {
  const slots = new Slots([{ id: 10 }, { id: 20 }, { id: 30 }])
  assert.deepEqual([10, 20, 30].map((id) => slots.of(id)), [0, 1, 2])
  slots.leave(10)
  assert.equal(slots.take(40), 3)
  slots.sent()
  assert.equal(slots.take(50), 0)
  assert.equal(slots.size, 4)
  assert.throws(() => slots.of(10), /non ha un posto/)
  assert.throws(() => slots.take(50), /ha già un posto/)
})

test('un tratto comincia quando comincia il passo: due caselle e mezza in un messaggio da un secondo', () => {
  const state = newShop()
  order(state, go(11, 2))
  takeFrame(state)
  advance(state, state.now + 1_000)
  const [first, second, third, ...others] = readSegments(takeFrame(state))
  assert.equal(others.length, 0)
  // (11, 11) del lotto è la casella 59, 77 dell'isolato: il suo centro è a 58,5 e 76,5 metri
  const near = (value: number) => Math.round(value * 1e4) / 1e4
  assert.deepEqual([first, second, third].map(({ fromX, fromZ, toX, toZ, start, end }) => [fromX, fromZ, toX, toZ, near(start), near(end)]), [
    [58.5, 76.5, 58.5, 75.5, -1, -0.6], [58.5, 75.5, 58.5, 74.5, -0.6, -0.2], [58.5, 74.5, 58.5, 73.5, -0.2, 0.2],
  ])
  assert.deepEqual({ ...first, start: 0, end: 0 }, {
    who: 0, action: ACTION.walk, atOnce: false, floor: 0, cart: null, puts: false, furniture: NONE, shelf: 0, units: 0, fromX: 58.5, fromZ: 76.5, toX: 58.5, toZ: 75.5, start: 0, end: 0,
  })
})

test('chi si ferma manda un tratto da fermo, girato da dove stava andando', () => {
  const state = newShop()
  order(state, go(13, 11))
  advance(state, state.now + 2_000)
  const last = readSegments(takeFrame(state)).at(-1)
  assert.deepEqual([last?.action, last?.fromX, last?.fromZ, last?.toX, last?.toZ], [ACTION.idle, 60.5, 76.5, 61.5, 76.5])
})

test('il blocco dei tratti si riusa se basta, e quello che avanza non conta', () => {
  const state = newShop()
  takeFrame(state)
  order(state, go(2, 3))
  advance(state, state.now + 1_000)
  const spare = new ArrayBuffer(4_096)
  new Uint8Array(spare).fill(255)
  const frame = takeFrame(state, spare)
  assert.equal(frame.segments, spare)
  assert.deepEqual([frame.count, readSegments(frame).length], [3, 3])
  advance(state, state.now + 1_000)
  const small = new ArrayBuffer(32)
  const other = takeFrame(state, small)
  assert.notEqual(other.segments, small, 'non ci stanno: se ne fa uno nuovo')
  assert.equal(other.count, 3)
})

test('chi esce mentre cammina non si sveglia più: di lui non si dice altro', () => {
  const state = newShop()
  const customer = enter(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(4, 5)), facing: 0 })
  sendTo(state, customer, cellNumber(at(9, 5)))
  advance(state, state.now + 100)
  leave(state, customer)
  takeFrame(state)
  advance(state, state.now + 5_000)
  sound(state)
  const { count, changes } = takeFrame(state)
  assert.deepEqual([count, changes], [0, []])
})

test('un ripiano vuoto fa vedere il prodotto del cartellino; con dei pezzi il loro, e il cartellino solo se è già di un altro, o tolto (ME-49, ME-50)', () => {
  assert.deepEqual(shelfLook({ label: 'butter', product: null, units: 0 }), { product: 'butter', units: 0 })
  assert.deepEqual(shelfLook({ label: null, product: null, units: 0 }), { product: null, units: 0 })
  assert.deepEqual(shelfLook({ label: 'butter', product: 'butter', units: 3 }), { product: 'butter', units: 3 })
  assert.deepEqual(shelfLook({ label: null, product: 'butter', units: 3 }), { product: 'butter', units: 3, label: null })
  assert.deepEqual(shelfLook({ label: 'yogurt', product: 'butter', units: 3 }), { product: 'butter', units: 3, label: 'yogurt' })
})

test('un messaggio senza novità è vuoto, e le novità si prendono una volta sola', () => {
  const state = newShop()
  order(state, go(2, 3))
  assert.equal(takeFrame(state).changes.filter(({ is }) => is === 'path').length, 1)
  const { now, ...rest } = takeFrame(state)
  assert.equal(now, state.now)
  assert.deepEqual(rest, { paused: true, segments: new ArrayBuffer(0), count: 0, changes: [] })
})

test('lo stato completo di una partita nuova: il lotto, i prezzi consigliati, il proprietario', () => {
  const all = snapshot(newShop())
  assert.deepEqual(all.shop, { name: 'Da Marta', symbol: 3, main: 24, second: 9, sign: 'structure-store-sign', state: 'closed' })
  assert.equal(all.balance, 150_000)
  // SO-02: finché nessuno li cambia, i prezzi sono quelli consigliati. Il latte costa 1,60 €, le penne 1,10
  assert.equal(Object.keys(all.prices).length, 64)
  assert.deepEqual([all.prices['fresh-milk'], all.prices.penne], [160, 110])
  assert.deepEqual(all.dock, [null, null, null, null, null, null])
  assert.deepEqual(all.people, [{ who: 0, person: { id: 53, kind: 'owner', look: 1, wardrobe: 2, companions: 0 }, holds: null, face: 'calm', hurry: false }])
  // 48 caselle fra marciapiede e vialetto, 4 posti auto
  assert.equal(all.furniture.length, 52)
  assert.deepEqual(all.path, new Uint16Array())
})
