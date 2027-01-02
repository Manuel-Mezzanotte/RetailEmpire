// «Assegna prodotto» (docs/progetto/3-merce.md, ME-13…19, 38, 39, 42, 47…50, 102, 103): di che prodotto è un ripiano, e perché a volte non può esserlo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getProduct, misfit } from '../../src/catalog'
import { advance, apply, fingerprint, readPage, takeFrame, type State } from '../../src/rules'
import { moveUnits } from '../../src/rules/goods/move'
import { isAsked } from '../../src/rules/growth/open'
import { enter } from '../../src/rules/people/people'
import { getById } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId, type Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { AssignPage } from '../../src/shared/pages/assign'
import type { FurniturePage } from '../../src/shared/pages/furniture'
import type { Reason } from '../../src/shared/reasons'
import { SOLD_NOW } from './by-hand'
import { assign, inHand, restock, restockProduct, standAt, whole } from './errands'
import { S, shopWith } from './placing'
import { at, must, pass } from './shop'
import { atDock, onShelves, onTheWay, toDock, toHand, toShelf } from './stock'
import { Viewer } from './viewer'

const SHELF = 'wall-shelf-small', LARGE = 'wall-shelf-large', FRIDGE = 'fridge-double-door', RACK = 'storage-rack-small', COLD = 'cold-storage-rack'
const PANTRY = ['spaghetti', 'penne', 'rice', 'flour', 'sugar', 'salt', 'olive-oil', 'vinegar', 'polenta', 'couscous']
/** Gli altri reparti che si vendono, nell'ordine del catalogo: conserve, colazione e snack stanno sugli scaffali, le bevande anche al fresco (ME-18). */
const LATER = SOLD_NOW.filter(({ fase }) => fase === '2'), DRINKS = LATER.filter(({ reparto }) => reparto === 'dept-drinks').map(({ id }) => id), JARS = LATER.map(({ id }) => id).filter((id) => !DRINKS.includes(id))
const DRY = [...PANTRY, ...JARS, ...DRINKS]
const CHILLED = ['fresh-milk', 'lactose-free-milk', 'yogurt', 'butter', 'cream', 'mozzarella', 'ricotta', 'eggs', 'pudding', 'fresh-pasta']

/** Sei prodotti per i sei posti dello scarico: chi arriva dopo lì non ne trova. */
const FILLERS = ['penne', 'flour', 'sugar', 'salt', 'vinegar', 'polenta']

/** Gli ultimi arredi messi, in ordine. */
const latest = (state: State, count: number): readonly Id[] => state.furniture.slice(0 - count).map(({ id }) => id)
const labels = (state: State, id: Id): readonly (CatalogId | null)[] => getById(state.furniture, id, 'l’arredo').shelves.map((shelf) => shelf.label)
const pageOf = (state: State, of: Id, ...shelves: readonly number[]): AssignPage => readPage(state, { page: 'assign', of, shelves }) as AssignPage
const cardOf = (state: State, of: Id): FurniturePage => readPage(state, { page: 'furniture', of }) as FurniturePage
/** Si rifiuta con quel motivo, e non cambia niente (ME-102). */
function refused(state: State, command: Command, why: Reason): void {
  const before = fingerprint(state)
  assert.deepEqual(apply(state, command), { ok: false, why }, JSON.stringify(command))
  assert.equal(fingerprint(state), before, 'non è cambiato niente')
}
/** Un cliente compra dei pezzi da un ripiano. */
function buyFrom(state: State, furniture: Id, shelf: number, product: CatalogId, units: number): void {
  let customer = state.people.find(({ kind }) => kind === 'customer')
  if (!customer) {
    customer = enter(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(12, 10)), facing: S })
    setWake(state, 'person', customer, state.now + 1_000_000_000)
  }
  moveUnits(state, { product, units, from: { at: 'onShelf', furniture, shelf }, to: { at: 'withCustomer', person: customer.id } })
}

test('ME-47: a un ripiano, a una porta o a tutto l’arredo; il cartellino cambia subito, e la merce non si muove da sola', () => {
  const state = shopWith([FRIDGE, 4, 2, S]), [fridge] = latest(state, 1), viewer = new Viewer(state)
  toDock(state, 0, 'fresh-milk', 24)
  must(state, assign(fridge, [3], 'butter'))
  assert.deepEqual(labels(state, fridge), [null, null, 'butter', null, null, null, null, null, null, null])
  must(state, assign(fridge, [1, 2, 3, 4, 5], 'fresh-milk'))
  assert.deepEqual(labels(state, fridge), ['fresh-milk', 'fresh-milk', 'fresh-milk', 'fresh-milk', 'fresh-milk', null, null, null, null, null], 'la porta sinistra')
  // nel negozio si vede subito, senza che sia passato un attimo
  viewer.next()
  viewer.same()
  pass(state, 120)
  assert.deepEqual([onShelves(state, fridge), atDock(state)[0], state.tasks], [Array.from({ length: 10 }, () => null), ['fresh-milk', 24], []])
  must(state, assign(fridge, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'yogurt'))
  assert.deepEqual(labels(state, fridge), Array.from({ length: 10 }, () => 'yogurt'), 'tutto')
  must(state, assign(fridge, [10, 1, 1], null))
  assert.deepEqual(labels(state, fridge), [null, 'yogurt', 'yogurt', 'yogurt', 'yogurt', 'yogurt', 'yogurt', 'yogurt', 'yogurt', null], '«Nessun prodotto»')
  viewer.next()
  viewer.same()
  // ridare a un ripiano lo stesso cartellino non è una novità
  must(state, assign(fridge, [2, 10], 'yogurt'))
  must(state, assign(fridge, [2], 'yogurt'))
  assert.deepEqual(takeFrame(state).changes.map((change) => change.is === 'shelf' && change.shelf), [10])
})

test('ME-13: un ripiano e un modulo tengono un prodotto solo, e due varianti sono due prodotti', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 15, 2, S]), [fridge, rack] = latest(state, 2)
  toShelf(state, fridge, 1, 'fresh-milk', 3)
  toShelf(state, rack, 1, 'fresh-milk', 10)
  onTheWay(state, 60, [['lactose-free-milk', 12]])
  pass(state, 60)
  assert.deepEqual(onShelves(state, rack), [['fresh-milk', 10], ['lactose-free-milk', 12]], 'nel primo modulo ci starebbero altre 70 bottiglie, ma non di un altro latte')
  // sul ripiano entra solo quando quello di prima non c'è più
  must(state, assign(fridge, [1], 'lactose-free-milk'))
  const seen: unknown[] = []
  must(state, restock(fridge, 1))
  for (let minute = 0; minute < 60; minute++) {
    pass(state, 1)
    const [now] = onShelves(state, fridge)
    if (JSON.stringify(now) !== JSON.stringify(seen.at(-1))) seen.push(now)
  }
  assert.deepEqual(seen, [['fresh-milk', 3], null, ['lactose-free-milk', 8]])
  assert.deepEqual(onShelves(state, rack), [['fresh-milk', 13], ['lactose-free-milk', 4]])
})

test('ME-14 e ME-15: quanti pezzi stanno su un ripiano o in un modulo: lo spazio diviso l’ingombro, senza i decimali', () => {
  const state = shopWith([SHELF, 2, 2, S], [LARGE, 4, 2, S], ['gondola-small', 4, 6, S], [FRIDGE, 8, 2, S], ['fridge-single-door', 11, 2, S], [RACK, 15, 2, S], [COLD, 17, 2, S])
  const pieces = latest(state, 7), pages = pieces.map((id) => pageOf(state, id, 1).choices)
  const holds = pages.map((choices) => choices.filter(({ product }) => [...PANTRY, ...CHILLED, 'paper-bags'].includes(product)).map((one) => one.holds))
  assert.deepEqual([pages[0], pages[3], pages[5], pages[6]].map((choices) => choices.map(({ product }) => product)), [DRY, [...DRINKS, ...CHILLED], [...DRY, 'paper-bags'], CHILLED])
  // l'unità è un pacco di spaghetti: in 30 di spazio ce ne stanno 30. L'olio ne occupa 1,5, il sale 0,8, il latte 1,25
  assert.deepEqual(holds, [
    [30, 30, 30, 30, 30, 37, 20, 24, 30, 30],
    [80, 80, 80, 80, 80, 100, 53, 64, 80, 80],
    [35, 35, 35, 35, 35, 43, 23, 28, 35, 35],
    [8, 8, 20, 25, 20, 20, 16, 8, 20, 12],
    [8, 8, 20, 25, 20, 20, 16, 8, 20, 12],
    [100, 100, 100, 100, 100, 125, 66, 80, 100, 100, 1_000],
    [80, 80, 200, 250, 200, 200, 166, 80, 200, 125],
  ])
  // in 30 di spazio 200 gomme da masticare da 0,15 o 15 scatole di cereali da 2; in 10, cinque bottiglie d'acqua da 2
  const fit = (page: number, product: CatalogId) => pages[page].find((one) => one.product === product)?.holds
  assert.deepEqual([fit(0, 'chewing-gum'), fit(0, 'cereal'), fit(3, 'still-water'), fit(6, 'still-water')], [200, 15, 5, undefined])
  // e tanti ne entrano davvero: di 48 penne in un ripiano da 30 ne restano fuori 18
  for (const crate of [0, 1]) toDock(state, crate, 'penne', 24)
  must(state, assign(pieces[0], [1], 'penne'))
  whole(state, restock(pieces[0], 1))
  assert.deepEqual([onShelves(state, pieces[0]), atDock(state).slice(0, 2)], [[['penne', 30]], [null, ['penne', 18]]])
})

test('ME-E2: per gli spaghetti due scaffali piccoli o uno grande: 60 pacchi o 80, due prodotti o uno, 300 € o 380 €', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 3, 2, S], [LARGE, 5, 2, S]), [one, two, large] = latest(state, 3)
  const room = (id: Id): number => pageOf(state, id, 1).choices.find(({ product }) => product === 'spaghetti')!.holds
  assert.deepEqual([room(one), room(one) + room(two), room(large)], [30, 60, 80])
  assert.deepEqual([2 * getFurniture(SHELF).price, getFurniture(LARGE).price], [30_000, 38_000])
  must(state, assign(one, [1], 'spaghetti'))
  must(state, assign(two, [1], 'rice'))
  must(state, assign(large, [1], 'spaghetti'))
  assert.deepEqual([one, two, large].map((id) => labels(state, id)), [['spaghetti'], ['rice'], ['spaghetti']])
})

test('ME-19: in un modulo non contano né la forma né l’altezza, bastano la temperatura e lo spazio', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [RACK, 15, 2, S], [COLD, 17, 2, S]), [fridge, rack, cold] = latest(state, 3)
  // ciò che sta all'asciutto in frigo non ci sta per la forma, o solo perché non gli serve il freddo; in un modulo freddo solo per questo. Le bevande in frigo ci stanno (ME-18)
  const boxes = ['salt', 'olive-oil', 'vinegar', 'tomato-puree', 'tea', 'snack-bars', 'chewing-gum']
  assert.deepEqual(pageOf(state, fridge, 1).unfit.map(({ product, why }) => [product, why.code]), [...PANTRY, ...JARS].map((product) => [product, boxes.includes(product) ? 'shelf.only' : 'shelf.wrongShape']))
  assert.deepEqual(pageOf(state, cold, 1).unfit, [...DRY, 'paper-bags'].map((product) => ({ product, why: { code: 'shelf.only', keeps: 'cold' } })))
  assert.deepEqual(pageOf(state, rack, 1).unfit, CHILLED.map((product) => ({ product, why: { code: 'shelf.needs', keeps: 'cold' } })))
  // un sacco di crocchette è alto 60 cm: sullo scaffale in sala non passa, nel retro si sdraia. Le mele hanno la forma di una cassetta
  const [shelf, storage] = [getFurniture(LARGE), getFurniture(RACK)]
  assert.deepEqual(['dog-food', 'apples'].map((product) => [misfit(shelf, getProduct(product))?.code, misfit(storage, getProduct(product))]), [['shelf.tooTall', null], ['shelf.wrongShape', null]])
})

test('ME-103: in sala un pezzo più alto dello spazio sopra il ripiano non ci sta; dove l’altezza non è scritta, non conta', () => {
  // sopra un ripiano di quello scaffale ci sono 33 cm
  const shelf = getFurniture(SHELF), rice = getProduct('rice'), tall = (height: number) => ({ ...rice, data: { ...rice.data, measures: [100, 70, height] as const } })
  assert.deepEqual([shelf.data.clearance, misfit(shelf, tall(330)), misfit(shelf, tall(331))], [330, null, { code: 'shelf.tooTall' }])
  const open = { ...shelf, data: { ...shelf.data, clearance: undefined } }
  assert.equal(misfit(open, tall(3_000)), null)
})

test('perché un ripiano non può essere di un prodotto: il primo motivo della tabella, e non cambia niente (ME-16…18, ME-102)', () => {
  const state = shopWith([SHELF, 2, 2, S], [FRIDGE, 4, 2, S], [RACK, 15, 2, S], [COLD, 17, 2, S], ['checkout-compact', 9, 6, S]), [shelf, fridge, rack, cold, checkout] = latest(state, 5)
  toShelf(state, shelf, 1, 'rice', 4)
  refused(state, assign(shelf, [1], 'eggs'), { code: 'shelf.wrongShape', product: 'eggs' })                  // e gli servirebbe anche il freddo
  refused(state, assign(shelf, [1], 'fresh-milk'), { code: 'shelf.needs', keeps: 'cold' })
  refused(state, assign(rack, [2], 'fresh-milk'), { code: 'shelf.needs', keeps: 'cold' })
  refused(state, assign(fridge, [1, 2], 'rice'), { code: 'shelf.wrongShape', product: 'rice' })
  refused(state, assign(fridge, [1, 2], 'vinegar'), { code: 'shelf.only', keeps: 'cold' })
  refused(state, assign(cold, [1], 'rice'), { code: 'shelf.only', keeps: 'cold' })
  // cose che nessuna schermata manda: un ripiano che non c'è, nessun ripiano, un prodotto di dopo, le buste in sala, la cassa
  for (const shelves of [[], [2], [0], [1, 2], [-1]]) refused(state, assign(shelf, shelves, 'penne'), { code: 'impossible' })
  for (const product of ['apples', 'paper-bags', 'penne-rigate', '']) refused(state, assign(shelf, [1], product), { code: 'impossible' })
  for (const product of ['rice', 'paper-bags', null]) refused(state, assign(checkout, [1], product), { code: 'impossible' })
  for (const id of [1, 53]) refused(state, assign(id, [1], 'rice'), { code: id === 53 ? 'gone' : 'impossible' })
  refused(state, assign(9_999, [1], 'rice'), { code: 'gone' })
})

test('CO-63: una sagoma e un pacco non accettano prodotti; finito il montaggio sì', () => {
  const state = shopWith()
  toDock(state, 0, 'rice', 10)
  const shelf = must(state, { do: 'furniture.buy', model: SHELF, place: { col: 53, row: 69, floor: 0, facing: S }, cost: 15_000 }), furniture = { id: shelf, model: SHELF, number: 1 }
  const closed = (): void => {
    for (const product of ['rice', null]) refused(state, assign(shelf, [1], product), { code: 'notReady', furniture })
    refused(state, restock(shelf, 1), { code: 'notReady', furniture })
    assert.equal(pageOf(state, shelf, 1), null)
  }
  closed()
  pass(state, 60)
  assert.equal(state.furniture.at(-1)!.state, 'parcel')
  closed()
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: shelf } })
  pass(state, 5)
  closed()
  pass(state, 25)
  must(state, assign(shelf, [1], 'rice'))
  whole(state, restock(shelf, 1))
  assert.deepEqual(onShelves(state, shelf), [['rice', 10]])
})

test('ME-48: un prodotto può avere più ripiani, anche in arredi diversi, e il suo posto è la somma', () => {
  const state = shopWith([SHELF, 2, 2, S], [FRIDGE, 4, 2, S], ['fridge-single-door', 7, 2, S], [SHELF, 9, 2, S]), [one, fridge, single, two] = latest(state, 4)
  // nella scheda da cui si sceglie il conto è di tutti i ripiani scelti insieme
  const milk = (id: Id, ...shelves: readonly number[]): number => pageOf(state, id, ...shelves).choices.find(({ product }) => product === 'fresh-milk')!.holds
  assert.deepEqual([milk(fridge, 1), milk(fridge, 1, 2, 3, 4, 5), milk(single, 1, 2, 3, 4, 5), milk(fridge, 1, 1)], [8, 40, 40, 8])
  for (const id of [one, two]) must(state, assign(id, [1], 'spaghetti'))
  must(state, assign(fridge, [1, 6], 'fresh-milk'))
  must(state, assign(single, [5], 'fresh-milk'))
  // sessanta spaghetti in due scaffali, 24 bottiglie in tre ripiani di due frighi: di più non ne entrano
  for (const crate of [0, 1, 2, 3]) toDock(state, crate, 'spaghetti', 20)
  toDock(state, 4, 'fresh-milk', 24)
  toDock(state, 5, 'fresh-milk', 5)
  whole(state, restockProduct('spaghetti'))
  whole(state, restockProduct('fresh-milk'))
  assert.deepEqual([onShelves(state, one), onShelves(state, two)], [[['spaghetti', 30]], [['spaghetti', 30]]])
  assert.deepEqual([onShelves(state, fridge)[0], onShelves(state, fridge)[5], onShelves(state, single)[4]], [['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8]])
  assert.deepEqual(atDock(state).filter((crate) => crate !== null), [['spaghetti', 20], ['fresh-milk', 5]])
})

test('ME-49: finita la merce il cartellino resta; tolto quando ci sono ancora pezzi, si vendono e non se ne portano altri', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S]), [one, two] = latest(state, 2), card = (id: Id) => cardOf(state, id).shelves[0]
  toShelf(state, one, 1, 'rice', 2)
  toShelf(state, two, 1, 'rice', 6)
  toDock(state, 0, 'rice', 10)
  buyFrom(state, one, 1, 'rice', 2)
  pass(state, 600)
  assert.deepEqual([labels(state, one), onShelves(state, one)], [['rice'], [null]], 'è vuoto, e ancora del riso')
  must(state, assign(two, [1], null))
  assert.deepEqual([card(two).label, card(two).product, card(two).units, card(two).can.free, card(two).can.restock], [null, 'rice', 6, { code: 'impossible' }, { code: 'impossible' }])
  buyFrom(state, two, 1, 'rice', 1)
  whole(state, restockProduct('rice'))
  assert.deepEqual([onShelves(state, one), onShelves(state, two), atDock(state)[0]], [[['rice', 10]], [['rice', 5]], null], 'di nuovo ne arriva solo nel ripiano che ha il cartellino')
  refused(state, restock(two, 1), { code: 'impossible' })
  // e finiti anche quelli il ripiano è libero
  buyFrom(state, two, 1, 'rice', 5)
  assert.deepEqual([labels(state, two), onShelves(state, two), cardOf(state, two).says], [[null], [null], { code: 'shelves.free' }])
})

test('ME-50: a un ripiano pieno si cambia prodotto subito; i pezzi vecchi si vendono ancora, e chi porta i nuovi prima li riporta indietro', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 15, 2, S]), [shelf, rack] = latest(state, 2)
  toShelf(state, shelf, 1, 'spaghetti', 30)
  toDock(state, 0, 'rice', 10)
  must(state, assign(shelf, [1], 'rice'))
  const [card] = cardOf(state, shelf).shelves
  assert.deepEqual([card.label, card.product, card.units, card.holds, card.can.restock], ['rice', 'spaghetti', 30, 30, null])
  buyFrom(state, shelf, 1, 'spaghetti', 13)
  standAt(state, 16, 9)
  const told = whole(state, restock(shelf, 1))
  assert.deepEqual([told.map((line) => line.split(' | ').slice(2).join(' ')), onShelves(state, shelf), onShelves(state, rack)], [
    ['take 1.1 17', 'put 2.2 17', 'take d0 10', 'put 1.1 10', 'fine'], [['rice', 10]], [null, ['spaghetti', 17]],
  ])
})

test('ME-38: un modulo si assegna come un ripiano, e lo stesso prodotto ne può avere più di uno', () => {
  const state = shopWith([RACK, 15, 2, S], [RACK, 16, 2, S]), [one, two] = latest(state, 2)
  must(state, assign(two, [1, 2], 'rice'))
  assert.deepEqual([labels(state, one), labels(state, two)], [[null, null], ['rice', 'rice']])
  // anche se comprati dopo, i moduli del riso si riempiono prima di quelli liberi
  onTheWay(state, 60, [['rice', 130], ['penne', 24]])
  pass(state, 60)
  assert.deepEqual([onShelves(state, one), onShelves(state, two)], [[null, ['penne', 24]], [['rice', 30], ['rice', 100]]])
  must(state, assign(two, [1], null))
  assert.deepEqual(labels(state, two), [null, 'rice'])
})

test('ME-39: un modulo assegnato è solo del suo prodotto anche da vuoto; uno libero prende il primo che entra, e svuotandosi torna libero', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 15, 2, S]), [shelf, rack] = latest(state, 2)
  must(state, assign(rack, [2], 'rice'))
  onTheWay(state, 60, [['penne', 24]])
  onTheWay(state, 120, [['flour', 12]])
  pass(state, 120)
  assert.deepEqual([onShelves(state, rack), atDock(state)[0]], [[['penne', 24], null], ['flour', 12]], 'alle penne resta il modulo libero, alla farina lo scarico')
  must(state, assign(shelf, [1], 'penne'))
  whole(state, restock(shelf, 1))
  assert.deepEqual([onShelves(state, rack), labels(state, rack)], [[null, null], [null, 'rice']])
  onTheWay(state, 60, [['salt', 20]])
  pass(state, 60)
  assert.deepEqual(onShelves(state, rack), [['salt', 20], null], 'ed è di nuovo del primo che arriva')
})

test('ME-42: a un modulo pieno si cambia prodotto subito; la merce vecchia resta lì, e quella nuova entra quando è vuoto', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 15, 2, S]), [shelf, rack] = latest(state, 2)
  toShelf(state, rack, 2, 'spaghetti', 20)
  must(state, assign(rack, [1], 'salt'))
  must(state, assign(rack, [2], 'rice'))
  const [, card] = cardOf(state, rack).shelves
  assert.deepEqual([card.label, card.product, card.units], ['rice', 'spaghetti', 20])
  onTheWay(state, 60, [['rice', 10]])
  onTheWay(state, 240, [['rice', 10]])
  pass(state, 60)
  assert.deepEqual([onShelves(state, rack), atDock(state)[0]], [[null, ['spaghetti', 20]], ['rice', 10]])
  must(state, assign(shelf, [1], 'spaghetti'))
  whole(state, restock(shelf, 1))
  assert.deepEqual([onShelves(state, shelf), onShelves(state, rack)], [[['spaghetti', 20]], [null, null]])
  pass(state, 240)
  assert.deepEqual([onShelves(state, rack), atDock(state)[0]], [[null, ['rice', 10]], ['rice', 10]], 'quello già allo scarico non si muove da solo (ME-46)')
})

test('ME-33: un modulo non cambia prodotto, e un arredo non si vende, se la merce in viaggio resterebbe senza posto', () => {
  // allo scarico sei prodotti, e due moduli liberi: il riso che arriva fra due ore conta su uno di quelli
  const state = shopWith([RACK, 15, 2, S], [SHELF, 2, 2, S]), [rack, shelf] = latest(state, 2)
  for (const [crate, product] of FILLERS.entries()) toDock(state, crate, product, 5)
  const at = onTheWay(state, 120, [['rice', 10]]).arrives
  refused(state, { do: 'furniture.sell', furniture: rack, value: 0 }, { code: 'sell.neededAt', at })
  refused(state, assign(rack, [1, 2], 'couscous'), { code: 'shelf.neededAt', at })
  // uno dei due si può dare a chi si vuole; l'altro no. Un ripiano in sala non c'entra
  must(state, assign(rack, [1], 'couscous'))
  must(state, assign(shelf, [1], 'spaghetti'))
  refused(state, assign(rack, [2], 'spaghetti'), { code: 'shelf.neededAt', at })
  const page = pageOf(state, rack, 2)
  assert.deepEqual([page.choices.map(({ product }) => product), page.unfit.find(({ product }) => product === 'penne')?.why], [['rice'], { code: 'shelf.neededAt', at }])
  // darlo proprio al riso va bene; e poi, anche liberandolo, il riso il posto ce l'ha
  must(state, assign(rack, [2], 'rice'))
  assert.equal(cardOf(state, rack).shelves[1].can.free, null)
  must(state, assign(rack, [2], null))
  pass(state, 120)
  assert.deepEqual(onShelves(state, rack), [null, ['rice', 10]])
  // arrivata la merce il cartellino si può cambiare: il riso resta lì finché serve (ME-42)
  must(state, assign(rack, [2], 'spaghetti'))
})

test('un modulo non si libera, se un’altra consegna che arriva prima lo prenderebbe a quella che ci conta (ME-33)', () => {
  // il primo modulo è pieno di penne, allo scarico non c'è posto: le penne in arrivo restano a bordo, il riso ha il modulo che è suo
  const state = shopWith([RACK, 15, 2, S]), [rack] = latest(state, 1)
  for (const [crate, product] of FILLERS.entries()) toDock(state, crate, product, 5)
  toShelf(state, rack, 1, 'penne', 100)
  must(state, assign(rack, [2], 'rice'))
  onTheWay(state, 120, [['penne', 24]])
  assert.equal(cardOf(state, rack).shelves[1].can.free, null)
  const why = { code: 'shelf.neededAt', at: onTheWay(state, 180, [['rice', 10]]).arrives } as const
  assert.deepEqual(cardOf(state, rack).shelves[1].can.free, why)
  refused(state, assign(rack, [2], null), why)
})

test('SC-61: l’elenco di «Assegna prodotto» è sempre nell’ordine del catalogo, e di ciò che non ha un ripiano dice quanto il negozio ne ha già', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 15, 2, S]), [fridge, cold] = latest(state, 2)
  toShelf(state, fridge, 1, 'fresh-milk', 8)
  toShelf(state, fridge, 2, 'butter', 0)
  toDock(state, 0, 'fresh-milk', 24)
  toDock(state, 1, 'fresh-pasta', 12)
  toDock(state, 2, 'yogurt', 5)
  toShelf(state, cold, 1, 'yogurt', 40)
  toHand(state, 'yogurt', 7)
  const top = (page: AssignPage) => page.choices.filter(({ waiting }) => waiting > 0).map(({ product, waiting }) => [product, waiting])
  const page = pageOf(state, fridge, 8)
  assert.deepEqual(top(page), [['yogurt', 52], ['fresh-pasta', 12]], 'allo scarico, nei moduli e in mano; il latte un ripiano ce l’ha')
  const names = (): string[] => pageOf(state, fridge, 8).choices.map(({ product }) => product)
  assert.deepEqual(names(), [...DRINKS, ...CHILLED])
  // assegnandone uno, l'elenco del ripiano accanto non si muove: il clic nello stesso punto sceglie lo stesso prodotto
  must(state, assign(fridge, [7], 'yogurt'))
  assert.deepEqual([names(), top(pageOf(state, fridge, 8))], [[...DRINKS, ...CHILLED], [['fresh-pasta', 12]]])
  must(state, assign(fridge, [7], null))
  assert.deepEqual([page.shelves, page.label, page.can.free], [[8], null, { code: 'impossible' }])
  // per un modulo conta chi non ha un modulo suo: qui nessuno
  assert.deepEqual(top(pageOf(state, cold, 1)), [['fresh-milk', 24], ['yogurt', 52], ['fresh-pasta', 12]])
  must(state, assign(cold, [1], 'yogurt'))
  assert.deepEqual(top(pageOf(state, cold, 2)), [['fresh-milk', 24], ['fresh-pasta', 12]])
  // il cartellino si dice solo se è lo stesso su tutti i ripiani scelti; «Nessun prodotto» c'è se ne ha uno anche uno solo
  assert.deepEqual([[1], [1, 2], [1, 3], [3, 4], [2, 2]].map((shelves) => { const { label, can, shelves: chosen } = pageOf(state, fridge, ...shelves); return [chosen, label, can.free] }), [
    [[1], 'fresh-milk', null], [[1, 2], null, null], [[1, 3], null, null], [[3, 4], null, { code: 'impossible' }], [[2], 'butter', null],
  ])
  // ripiani che non ci sono si saltano; un arredo venduto non ha più la pagina
  assert.deepEqual(pageOf(state, fridge, 12, 3, 0, 1).shelves, [1, 3])
  must(state, { do: 'furniture.sell', furniture: fridge, value: 0 })
  assert.equal(pageOf(state, fridge, 1), null)
})

test('SC-61, ME-35: «Assegna prodotto» conta anche ciò che sta arrivando, e finché non è sceso dal camion', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 15, 2, S]), [fridge, cold] = latest(state, 2)
  const top = (piece: Id, shelf: number) => pageOf(state, piece, shelf).choices.filter(({ waiting, arriving }) => waiting + arriving > 0).map(({ product, waiting, arriving }) => [product, waiting, arriving])
  must(state, assign(fridge, [1], 'fresh-milk'))
  toDock(state, 0, 'fresh-pasta', 12)
  const { arrives } = onTheWay(state, 60, [['fresh-pasta', 12], ['fresh-milk', 24]])
  onTheWay(state, 90, [['ricotta', 60], ['fresh-pasta', 12]])
  assert.deepEqual(top(fridge, 8), [['ricotta', 0, 60], ['fresh-pasta', 12, 24]], 'nell’ordine del catalogo; il latte un ripiano ce l’ha')
  assert.deepEqual(top(cold, 1), [['fresh-milk', 0, 24], ['ricotta', 0, 60], ['fresh-pasta', 12, 24]], 'per un modulo conta chi non ha un modulo suo')
  assert.deepEqual(pageOf(state, fridge, 8).choices.map(({ product }) => product), [...DRINKS, ...CHILLED])
  // tutto pieno: ciò che resta a bordo è ancora in arrivo, e ciò che è sceso il negozio ce l'ha
  toShelf(state, cold, 1, 'yogurt', 200)
  toShelf(state, cold, 2, 'butter', 250)
  for (const crate of [1, 2, 3, 4]) toDock(state, crate, 'mozzarella', 12)
  advance(state, arrives + 1_000)
  assert.deepEqual(top(fridge, 8).filter(([product]) => product === 'fresh-pasta'), [['fresh-pasta', 24, 12]])
  advance(state, arrives + 31_000)
  assert.deepEqual([state.truck.doing, top(fridge, 8).filter(([product]) => product === 'ricotta')], ['here', [['ricotta', 0, 60]]])
})

test('un prodotto che ha un ripiano in sala apre la sua famiglia ai clienti; un modulo e un cartellino tolto no (CL-38)', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 15, 2, S], [RACK, 17, 2, S]), [fridge, cold, rack] = latest(state, 3)
  must(state, assign(cold, [1], 'fresh-milk'))
  must(state, assign(rack, [1], 'paper-bags'))
  assert.deepEqual([isAsked(state, 'node-dairy'), isAsked(state, 'start')], [false, false])
  must(state, assign(fridge, [1], 'butter'))
  assert.deepEqual([isAsked(state, 'node-dairy'), isAsked(state, 'start')], [true, false])
  must(state, assign(fridge, [1], null))
  assert.equal(isAsked(state, 'node-dairy'), true, 'e resta aperta')
})

test('i pulsanti di un ripiano e di un modulo (SC-59, ME-112)', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 15, 2, S], ['checkout-compact', 9, 6, S]), [shelf, rack, checkout] = latest(state, 3), hidden = { code: 'impossible' }
  const buttons = (id: Id) => { const { assign: change, free } = cardOf(state, id).shelves[0].can; return [change, free] }
  assert.deepEqual([shelf, rack, checkout].map(buttons), [[null, hidden], [null, hidden], [hidden, hidden]])
  must(state, assign(shelf, [1], 'rice'))
  must(state, assign(rack, [1], 'rice'))
  assert.deepEqual([shelf, rack].map(buttons), [[null, null], [null, null]])
  // chi sta già lavorando non impedisce di cambiare un cartellino
  toDock(state, 0, 'rice', 10)
  standAt(state, 16, 9)
  must(state, restock(shelf, 1))
  pass(state, 3)
  assert.deepEqual([buttons(shelf), inHand(state)], [[null, null], ['10 rice d0']])
})
