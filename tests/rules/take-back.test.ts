// «Riporta in magazzino» (docs/progetto/3-merce.md, ME-51): dal ripiano al retro, un collo per volta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, fingerprint, pack, takeFrame, unpack, type State } from '../../src/rules'
import { beside } from '../../src/rules/beside'
import { readPage } from '../../src/rules/pages'
import { ownerOf } from '../../src/rules/people/owner'
import { leave } from '../../src/rules/people/people'
import { getById } from '../../src/rules/state'
import { whyNotWork } from '../../src/rules/tasks/jobs'
import { giveTask } from '../../src/rules/tasks/tasks'
import type { CatalogId, Id } from '../../src/shared/basics'
import { ACTION, readSegments } from '../../src/shared/frame'
import type { FurniturePage } from '../../src/shared/pages/furniture'
import type { OwnerPage } from '../../src/shared/pages/owner'
import { assign, buyFrom, helper, inHand, label, restock, standAt, story, takeBack, whole } from './errands'
import { N, S, W, put, shopWith, type Piece } from './placing'
import { at, go, must, order, pass, sound } from './shop'
import { atDock, onShelves, onTheWay, toDock, toShelf } from './stock'
import { Viewer } from './viewer'

const SHELF = 'wall-shelf-small', LARGE = 'wall-shelf-large', FRIDGE = 'fridge-double-door', RACK = 'storage-rack-small', COLD = 'cold-storage-rack'
const refused = (why: object) => ({ ok: false, why })
const NEEDS_RACK = { code: 'rack.needed', product: 'penne', keeps: 'normal' }
/** Solo che cosa fa, senza minuti né caselle. */
const plain = (lines: readonly string[]): readonly string[] => lines.map((line) => line.split(' | ').slice(2).join(' '))
const lastIds = (state: State, many: number): readonly Id[] => state.furniture.slice(-many).map(({ id }) => id)

/** Uno scaffale di penne, il proprietario lì davanti, e ciò che si vuole nel retro. */
function shelfOf(units: number, ...others: readonly Piece[]): { readonly state: State; readonly shelf: Id; readonly rest: readonly Id[] } {
  const state = shopWith([SHELF, 2, 2, S], ...others), [shelf, ...rest] = lastIds(state, 1 + others.length)
  toShelf(state, shelf, 1, 'penne', units)
  standAt(state, 2, 3)
  return { state, shelf, rest }
}

test('ME-51: prende i pezzi dal ripiano e li porta in magazzino; il cartellino resta (ME-49)', () => {
  const { state, shelf, rest: [rack] } = shelfOf(20, [RACK, 16, 2, S])
  // un collo si prende in un minuto; da (2, 3) a (16, 3) sono 14 caselle a due e mezza al minuto; e per posarlo un altro minuto
  assert.deepEqual(whole(state, takeBack(shelf, 1)), ['0 | 2,3 | take | 1.1 20', '6.6 | 16,3 | put | 2.2 20', '7.6 | 16,3 | fine'])
  assert.deepEqual(onShelves(state, rack), [null, ['penne', 20]])
  assert.deepEqual(getById(state.furniture, shelf, 'lo scaffale').shelves, [{ label: 'penne', product: null, units: 0 }])
})

test('ME-51: se in magazzino non c’è posto va allo scarico; ciò che non sta da nessuna parte resta sul ripiano', () => {
  const { state, shelf } = shelfOf(30)
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'rice', 10)
  // allo scarico si va dal retro, con la merce in mano (CO-12): il posto libero è il più lontano, a 25 caselle, e ci sta un collo da 24
  assert.deepEqual(whole(state, takeBack(shelf, 1)), ['0 | 2,3 | take | 1.1 24', '11 | 19,11 | put | d5 24', '12 | 19,11 | fine'])
  assert.deepEqual([onShelves(state, shelf), atDock(state)[5]], [[['penne', 6]], ['penne', 24]])
  assert.deepEqual(order(state, takeBack(shelf, 1)), refused(NEEDS_RACK))
  // prima il magazzino: ciò che non entra nell'ultimo modulo va allo scarico, nello stesso viaggio
  const both = shelfOf(20, [RACK, 16, 2, S]), [rack] = both.rest
  toShelf(both.state, rack, 1, 'rice', 100)
  toShelf(both.state, rack, 2, 'penne', 92)
  assert.deepEqual(plain(whole(both.state, takeBack(both.shelf, 1))), ['take 1.1 20', 'put 2.2 8', 'put d0 12', 'fine'])
})

test('ME-51: di più prodotti porta quelli che nel retro trovano posto, e di ognuno solo i pezzi che ci stanno', () => {
  // il burro non entra da nessuna parte; il latte ha i suoi moduli
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge, cold] = lastIds(state, 2)
  label(state, cold, 'fresh-milk', 'fresh-milk')
  toShelf(state, fridge, 1, 'butter', 10)
  toShelf(state, fridge, 2, 'fresh-milk', 8)
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(state, crate, 'yogurt', 20)
  assert.deepEqual(plain(whole(state, takeBack(fridge, 1, 2))), ['take 1.2 8', 'put 2.1 8', 'fine'])
  assert.deepEqual(onShelves(state, fridge).slice(0, 2), [['butter', 10], null])
  // dove ci stanno ancora 8 penne ne porta 8, e non un collo intero
  const { state: tight, shelf, rest: [rack] } = shelfOf(20, [RACK, 16, 2, S])
  toShelf(tight, rack, 1, 'rice', 100)
  toShelf(tight, rack, 2, 'penne', 92)
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(tight, crate, 'rice', 10)
  assert.deepEqual(plain(whole(tight, takeBack(shelf, 1))), ['take 1.1 8', 'put 2.2 8', 'fine'])
  assert.deepEqual(onShelves(tight, shelf), [['penne', 12]])
})

test('ME-51: si comincia dal ripiano più vicino, poi dal più in alto e più a sinistra; l’ordine in cui li si sceglie non conta', () => {
  /** Il prodotto del primo viaggio, da davanti alla porta di mezzo di un frigo che ne ha tre: le altre due sono lontane uguale. */
  const first = (...filled: readonly (readonly [shelf: number, product: CatalogId])[]): unknown => {
    const state = shopWith(['fridge-triple-door', 5, 2, S], [COLD, 17, 2, S]), [fridge] = lastIds(state, 2)
    for (const [shelf, product] of filled) toShelf(state, fridge, shelf, product, 5)
    standAt(state, 6, 3)
    must(state, takeBack(fridge, ...filled.map(([shelf]) => shelf)))
    return state.tasks[0].trips[0].product
  }
  assert.equal(first([1, 'cream'], [2, 'butter'], [9, 'yogurt'], [11, 'fresh-milk']), 'yogurt', 'la porta di mezzo, anche se è più in basso')
  assert.equal(first([2, 'butter'], [11, 'fresh-milk']), 'fresh-milk', 'il più in alto, anche se è a destra')
  assert.equal(first([11, 'fresh-milk'], [1, 'cream']), 'cream', 'il più a sinistra, anche se è stato scelto dopo')
})

test('ME-51: se non c’è posto da nessuna parte si rifiuta, contando anche ciò che è in viaggio (ME-33), e non si muove niente (ME-102)', () => {
  /** Lo scaffale nel retro c'è, ed è pieno di sale. */
  const packed = (...others: readonly Piece[]): ReturnType<typeof shelfOf> => {
    const all = shelfOf(20, [RACK, 16, 2, S], ...others)
    for (const shelf of [1, 2]) toShelf(all.state, all.rest[0], shelf, 'salt', 125)
    return all
  }
  const full = packed()
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(full.state, crate, 'rice', 10)
  const before = fingerprint(full.state)
  assert.deepEqual(order(full.state, takeBack(full.shelf, 1)), refused({ code: 'takeBack.noRoom', units: 20 }))
  assert.equal(fingerprint(full.state), before)
  // senza uno scaffale, o con uno solo freddo, si legge che cosa manca: di più ripiani, il primo prodotto che non ce l'ha
  const none = shelfOf(20, [COLD, 16, 2, S], [SHELF, 5, 2, S])
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(none.state, crate, 'rice', 10)
  assert.deepEqual(order(none.state, takeBack(none.shelf, 1)), refused(NEEDS_RACK))
  // un posto è libero, ma è della consegna che sta arrivando
  const coming = packed()
  for (const crate of [0, 1, 2, 3, 4]) toDock(coming.state, crate, 'rice', 10)
  onTheWay(coming.state, 120, [['salt', 20]])
  assert.deepEqual(order(coming.state, takeBack(coming.shelf, 1)), refused({ code: 'takeBack.noRoom', units: 20 }))
  // un posto è vuoto, ma è quello del collo che ha in mano: ci torna quello (ME-07)
  const held = packed([SHELF, 5, 2, S]), [, salt] = held.rest
  label(held.state, salt, 'salt')
  for (const crate of [1, 2, 3, 4, 5]) toDock(held.state, crate, 'rice', 10)
  toDock(held.state, 0, 'salt', 20)
  must(held.state, restock(salt, 1))
  while (inHand(held.state).length === 0) pass(held.state, 0.1)
  must(held.state, { do: 'owner.stop' })
  assert.deepEqual([atDock(held.state)[0], order(held.state, takeBack(held.shelf, 1))], [null, refused({ code: 'takeBack.noRoom', units: 20 })])
})

test('ME-06: il posto che ha già scelto è suo: ridargli lo stesso ordine a metà va bene, anche se di altri non ce n’è', () => {
  const { state, shelf } = shelfOf(24)
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'rice', 10)
  must(state, takeBack(shelf, 1))
  pass(state, 0.5)
  must(state, { do: 'owner.stop' })
  assert.deepEqual(plain(whole(state, takeBack(shelf, 1))), ['take 1.1 24', 'put d5 24', 'fine'])
})

test('ME-06: i pezzi che uno sta andando a togliere, un altro non li conta', () => {
  const state = shopWith([LARGE, 2, 2, S], [RACK, 16, 2, S]), [large, rack] = lastIds(state, 2), job = { kind: 'takeBack', furniture: large, shelves: [1] } as const
  toShelf(state, large, 1, 'penne', 40)
  standAt(state, 8, 3)
  must(state, takeBack(large, 1))
  const other = helper(state, 4, 3)
  giveTask(state, other, job)
  assert.deepEqual(state.tasks.map(({ trips: [trip] }) => trip.take.map(({ units }) => units)), [[24], [16]])
  assert.deepEqual(whyNotWork(state, { ...other, id: 9_999 }, job), { code: 'takeBack.nothing' }, 'per un terzo non c’è niente da portare via')
  while (state.tasks.length > 0) advance(state, state.now + 100)
  leave(state, other)
  sound(state)
  assert.deepEqual([onShelves(state, large), onShelves(state, rack)], [[null], [null, ['penne', 40]]])
})

test('ME-51: finché non li ha presi i clienti li comprano ancora: porta ciò che resta, e se non resta niente non va da nessuna parte', () => {
  const { state, shelf } = shelfOf(20, [RACK, 16, 2, S])
  must(state, takeBack(shelf, 1))
  pass(state, 0.5)
  buyFrom(state, shelf, 1, 'penne', 15)
  assert.deepEqual(plain(story(state)), ['take 1.1 20', 'put 2.2 5', 'fine'])
  // comprati tutti mentre sta arrivando, o mentre li prende
  for (const [col, minutes] of [[8, 1], [2, 0.5]] as const) {
    const sold = shelfOf(20, [RACK, 16, 2, S])
    standAt(sold.state, col, 3)
    must(sold.state, takeBack(sold.shelf, 1))
    pass(sold.state, minutes)
    buyFrom(sold.state, sold.shelf, 1, 'penne', 20)
    story(sold.state)
    assert.deepEqual([inHand(sold.state), onShelves(sold.state, sold.rest[0]), sold.state.tasks], [[], [null, null], []], `comprati dopo ${minutes} minuti`)
  }
})

test('ME-51: più ripiani insieme: due colli per viaggio, ognuno di un prodotto solo (ME-58, ME-59), dal ripiano più vicino; dietro un’anta che gira ci vuole di più (ME-63)', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge, cold] = lastIds(state, 2)
  for (const [shelf, product, units] of [[1, 'butter', 10], [2, 'butter', 7], [3, 'fresh-milk', 8], [7, 'butter', 5]] as const) toShelf(state, fridge, shelf, product, units)
  standAt(state, 4, 3)
  // il burro sono 22 pezzi, e un collo ne tiene 20. Ogni ripiano prende un minuto e mezzo in più; il minuto del collo è uno per fermata.
  // Il ripiano 7 è dietro l'altra anta, una casella più in là; da lì alla cella, che comincia in (17, 3), sono 12 caselle
  assert.deepEqual(whole(state, takeBack(fridge, 1, 2, 3, 7)), [
    '0 | 4,3 | take | 1.1 10 + 1.2 7', '4.4 | 5,3 | take | 1.7 3', '6.9 | 5,3 | take | 1.7 2',
    '14.2 | 17,3 | put | 2.1 20', '15.2 | 17,3 | put | 2.1 2',
    '21.4 | 4,3 | take | 1.3 8', '29.5 | 18,3 | put | 2.2 8', '30.5 | 18,3 | fine',
  ])
  assert.deepEqual([onShelves(state, fridge).every((shelf) => shelf === null), onShelves(state, cold)], [true, [['butter', 22], ['fresh-milk', 8]]])
  // solo i ripiani che si sono scelti, e quando sono tanti in più viaggi
  const large = shopWith([LARGE, 2, 2, S], [SHELF, 5, 2, S], [RACK, 16, 2, S]), [sixty, other] = lastIds(large, 3)
  toShelf(large, sixty, 1, 'penne', 60)
  toShelf(large, other, 1, 'penne', 9)
  assert.deepEqual(plain(whole(large, takeBack(sixty, 1))), ['take 1.1 24', 'take 1.1 24', 'put 3.2 24', 'put 3.2 24', 'take 1.1 12', 'put 3.2 12', 'fine'])
  assert.deepEqual(onShelves(large, other), [['penne', 9]])
})

test('ME-51: in magazzino prima il modulo assegnato a quel prodotto (ME-40)', () => {
  const { state, shelf, rest: [near, far] } = shelfOf(20, [RACK, 15, 2, S], [RACK, 20, 2, S])
  label(state, far, 'penne')
  whole(state, takeBack(shelf, 1))
  assert.deepEqual([onShelves(state, near), onShelves(state, far)], [[null, null], [['penne', 20], null]])
})

test('ME-65: se viene fermato la merce gli resta in mano, e «Riporta in magazzino» riprende da lì', () => {
  const { state, shelf } = shelfOf(20, [RACK, 16, 2, S])
  must(state, takeBack(shelf, 1))
  pass(state, 2)
  must(state, { do: 'owner.stop' })
  pass(state, 30)
  assert.deepEqual([inHand(state), state.tasks, onShelves(state, shelf)], [['20 penne 1.1'], [], [null]])
  assert.deepEqual(plain(whole(state, takeBack(shelf, 1))), ['put 2.2 20', 'fine'])
})

test('ME-65: se gli si chiede altro, prima rimette i pezzi sul ripiano da cui li ha presi', () => {
  const { state, shelf, rest: [rice] } = shelfOf(20, [SHELF, 5, 2, S], [RACK, 16, 2, S])
  label(state, rice, 'rice')
  toDock(state, 0, 'rice', 10)
  must(state, takeBack(shelf, 1))
  pass(state, 1.6)
  // finisce il secondo passo (0,2) e torna indietro (0,8); per sistemarli mezzo minuto, e uno ogni 5 pezzi (ME-63); poi 20 caselle fino allo scarico
  must(state, { do: 'owner.stop' })
  const told = whole(state, restock(rice, 1))
  assert.deepEqual([plain(told), told.slice(0, 2).map((line) => line.split(' | ')[0])], [['put 1.1 20', 'take d0 10', 'put 2.1 10', 'fine'], ['1', '13.5']])
  assert.deepEqual([onShelves(state, shelf), onShelves(state, rice)], [[['penne', 20]], [['rice', 10]]])
  // lo stesso se il ripiano ha lo stesso numero, ma è di un altro arredo
  const pair = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S], [RACK, 16, 2, S]), [penne, salt] = lastIds(pair, 3)
  toShelf(pair, penne, 1, 'penne', 20)
  toShelf(pair, salt, 1, 'salt', 20)
  standAt(pair, 2, 3)
  must(pair, takeBack(penne, 1))
  pass(pair, 1.6)
  must(pair, { do: 'owner.stop' })
  assert.deepEqual(plain(whole(pair, takeBack(salt, 1))), ['put 1.1 20', 'take 2.1 20', 'put 3.2 20', 'fine'])
  // in mano ha i pezzi di due ripiani, e se ne vuole svuotare uno solo: gli altri tornano dov'erano
  for (const wanted of [1, 2]) {
    const two = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge, cold] = lastIds(two, 2)
    toShelf(two, fridge, 1, 'butter', 10)
    toShelf(two, fridge, 2, 'butter', 7)
    standAt(two, 4, 3)
    must(two, takeBack(fridge, 1, 2))
    pass(two, 5)
    assert.deepEqual(inHand(two), ['10 butter 1.1', '7 butter 1.2'])
    must(two, { do: 'owner.stop' })
    whole(two, takeBack(fridge, wanted))
    const kept = [['butter', 10], ['butter', 7]].map((held, index) => (index + 1 === wanted ? null : held))
    assert.deepEqual([onShelves(two, fridge).slice(0, 2), onShelves(two, cold)[0]], [kept, ['butter', wanted === 1 ? 10 : 7]], `solo il ripiano ${wanted}`)
  }
})

test('ME-66: se intanto lo scaffale si vende ha finito, e ciò che ha già in mano lo porta; se si sposta lo raggiunge', () => {
  const sell = (furniture: Id) => ({ do: 'furniture.sell', furniture, value: 0 }) as const
  // mentre ci va: la merce l'ha già portata nel retro la vendita (CO-72)
  const early = shelfOf(20, [RACK, 16, 2, S])
  standAt(early.state, 8, 3)
  must(early.state, takeBack(early.shelf, 1))
  pass(early.state, 1)
  must(early.state, sell(early.shelf))
  assert.deepEqual([early.state.tasks, onShelves(early.state, early.rest[0])], [[], [null, ['penne', 20]]])
  // con la merce in mano
  const late = shelfOf(20, [RACK, 16, 2, S])
  must(late.state, takeBack(late.shelf, 1))
  pass(late.state, 3)
  must(late.state, sell(late.shelf))
  assert.deepEqual([plain(story(late.state)), onShelves(late.state, late.rest[0])], [['put 2.2 20', 'fine'], [null, ['penne', 20]]])
  // anche se nel retro il solo posto è proprio quello in cui la stava portando
  const tight = shelfOf(20)
  for (const crate of [0, 1, 2, 3, 4]) toDock(tight.state, crate, 'rice', 10)
  must(tight.state, takeBack(tight.shelf, 1))
  pass(tight.state, 3)
  must(tight.state, sell(tight.shelf))
  assert.deepEqual([plain(story(tight.state)), atDock(tight.state)[5]], [['put d5 20', 'fine'], ['penne', 20]])
  // e se è il modulo in cui la portava a sparire, ne cerca un altro posto
  const gone = shelfOf(20, [RACK, 16, 2, S])
  must(gone.state, takeBack(gone.shelf, 1))
  pass(gone.state, 3)
  must(gone.state, sell(gone.rest[0]))
  assert.deepEqual([plain(story(gone.state)), atDock(gone.state)[0]], [['put d0 20', 'fine'], ['penne', 20]])
  // spostato mentre ci va
  const moved = shelfOf(20, [RACK, 16, 2, S])
  standAt(moved.state, 8, 3)
  must(moved.state, takeBack(moved.shelf, 1))
  pass(moved.state, 1)
  must(moved.state, { do: 'furniture.move', furniture: moved.shelf, place: { ...at(8, 8), facing: S } })
  assert.deepEqual(story(moved.state)[0].split(' | ').slice(1), ['8,9', 'take', '1.1 20'])
})

test('chi cambia il cartellino intanto non cambia niente: si riportano i pezzi che ci sono, anche se sono di un altro prodotto (ME-50, ME-51)', () => {
  const { state, shelf, rest: [rack] } = shelfOf(20, [RACK, 16, 2, S])
  label(state, shelf, 'rice')
  must(state, takeBack(shelf, 1))
  pass(state, 0.5)
  must(state, assign(shelf, [1], null))
  assert.deepEqual([plain(story(state)), onShelves(state, rack)], [['take 1.1 20', 'put 2.2 20', 'fine'], [null, ['penne', 20]]])
})

test('perché non si può riportare in magazzino: il primo motivo che vale, e il comando non cambia niente (ME-51, ME-102)', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 16, 2, S], ['checkout-compact', 8, 8, S]), [shelf, rack, checkout] = lastIds(state, 3)
  const parcel = put(state, [SHELF, 5, 2, S], 'parcel'), { number } = state.furniture.at(-1)!
  toShelf(state, rack, 1, 'penne', 20)
  toDock(state, 0, 'paper-bags', 100)
  whole(state, restock(checkout, 1))
  const before = fingerprint(state)
  for (const [command, why] of [
    [takeBack(9_999, 1), { code: 'gone' }],
    [takeBack(parcel, 1), { code: 'notReady', furniture: { id: parcel, model: SHELF, number } }],
    [takeBack(rack, 1), { code: 'impossible' }],          // è già nel retro
    [takeBack(checkout, 1), { code: 'impossible' }],      // le buste restano alla cassa (ME-112)
    [takeBack(shelf), { code: 'impossible' }],
    [takeBack(shelf, 1, 2), { code: 'impossible' }],
    [takeBack(shelf, 1), { code: 'takeBack.nothing' }],
  ] as const) assert.deepEqual(order(state, command), refused(why))
  assert.equal(fingerprint(state), before)
  // chiuso fra due arredi e il muro, da cui una posa vera non lo lascerebbe, non ci può andare
  const { state: closed, shelf: far } = shelfOf(20, [RACK, 16, 2, S], [SHELF, 12, 10, N], [SHELF, 13, 9, W], [SHELF, 13, 11, W])
  standAt(closed, 13, 10)
  assert.deepEqual(apply(closed, takeBack(far, 1)), refused({ code: 'walk.noWay' }))
})

test('ME-102: di più ripiani il motivo parla sempre del primo, ovunque sia il proprietario, e qualunque sia l’ordine in cui li si sceglie', () => {
  // un ripiano di riso e uno di zucchero, nessuno scaffale nel retro e lo scarico pieno: i due prodotti stanno sui due lati di una gondola
  const state = shopWith(['gondola-small', 6, 5, S]), [gondola] = lastIds(state, 1), { length } = getById(state.furniture, gondola, 'la gondola').shelves
  toShelf(state, gondola, 1, 'rice', 10)
  toShelf(state, gondola, length, 'sugar', 10)
  for (let crate = 0; crate < 6; crate++) toDock(state, crate, 'penne', 24)
  const needs = refused({ code: 'rack.needed', product: 'rice', keeps: 'normal' }), all = Array.from({ length }, (_, index) => index + 1)
  for (const [col, row] of [[6, 4], [6, 7], [2, 2], [13, 11]] as const) {
    standAt(state, col, row)
    for (const shelves of [all, all.toReversed()]) assert.deepEqual(order(state, takeBack(gondola, ...shelves)), needs, `da ${col}, ${row}`)
  }
})

test('nella scheda «Riporta in magazzino» c’è su ogni ripiano in sala, spento se è vuoto; e quella del proprietario dice che cosa riporta (SC-59, SC-60)', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S], ['checkout-compact', 8, 8, S]), [fridge, cold, checkout] = lastIds(state, 3)
  const buttons = (of: Id) => (readPage(state, { page: 'furniture', of }) as FurniturePage).shelves.map(({ can }) => can.takeBack)
  toShelf(state, fridge, 2, 'butter', 7)
  assert.deepEqual(buttons(fridge), Array.from({ length: 10 }, (_, index) => (index === 1 ? null : { code: 'takeBack.nothing' })))
  assert.deepEqual([buttons(cold), buttons(checkout)], [[{ code: 'impossible' }, { code: 'impossible' }], [{ code: 'impossible' }]])
  must(state, takeBack(fridge, 2))
  const says = () => (readPage(state, { page: 'owner' }) as OwnerPage).says
  assert.deepEqual(says(), { code: 'owner.takeBack', product: 'butter' })
  // se lo si ferma e gli si chiede altro, prima rimette a posto il burro
  while (inHand(state).length === 0) pass(state, 0.1)
  toDock(state, 0, 'yogurt', 20)
  label(state, fridge, 'yogurt')
  must(state, { do: 'owner.stop' })
  must(state, restock(fridge, 1))
  assert.deepEqual(says(), { code: 'owner.putBack', product: 'butter' })
  story(state)
})

test('alla vista: prende il collo dal ripiano, e lo posa nel retro; di ogni gesto quale ripiano e quanti pezzi (ME-51, ME-63)', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge, cold] = lastIds(state, 2), { furniture: places } = beside(state)
  toShelf(state, fridge, 3, 'butter', 20)
  standAt(state, 4, 3)
  takeFrame(state)
  must(state, takeBack(fridge, 3))
  const said: unknown[] = []
  while (state.tasks.length > 0) {
    advance(state, state.now + 100)
    for (const { action, puts, furniture, shelf, units, start, end } of readSegments(takeFrame(state))) {
      if (action !== ACTION.walk && action !== ACTION.idle) said.push([action, puts ? 'posa' : 'prende', furniture, shelf, units, Math.round((end - start) * 1_000)])
    }
  }
  assert.deepEqual(said, [[ACTION.crate, 'prende', places.of(fridge), 3, 20, 2_500], [ACTION.crate, 'posa', places.of(cold), 1, 20, 1_000]])
})

/** Mezz'ora di merce che torna indietro, fermandosi e cambiando idea. */
function busyHalfHour() {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S], [SHELF, 8, 2, S]), [fridge, , shelf] = lastIds(state, 3)
  const goods: readonly (readonly [number, CatalogId, number])[] = [[1, 'butter', 25], [2, 'butter', 7], [6, 'fresh-milk', 8]]
  for (const [number, product, units] of goods) toShelf(state, fridge, number, product, units)
  toShelf(state, shelf, 1, 'penne', 20)
  const steps: readonly (readonly [number, (state: State) => void])[] = [
    [0, (game) => must(game, takeBack(fridge, 1, 2, 6))], [70, (game) => buyFrom(game, fridge, 1, 'butter', 3)],
    [150, (game) => must(game, takeBack(shelf, 1))], [210, (game) => must(game, go(10, 10))], [240, (game) => must(game, takeBack(shelf, 1))],
  ]
  return { state, steps }
}
const HALF_HOUR = 600

test('una vista che segue i messaggi vede riportare la merce come chi arriva adesso; e chi salva e riapre a metà continua uguale (PA-94, PA-95)', () => {
  const { state, steps } = busyHalfHour(), viewer = new Viewer(state)
  for (let step = 0; step < HALF_HOUR; step++) {
    for (const [when, act] of steps) if (when === step) act(state)
    advance(state, state.now + 100)
    viewer.next()
    if (step % 5 === 0) viewer.same()
    if (step % 10 === 0) sound(state)
  }
  assert.deepEqual([state.tasks, inHand(state), ownerOf(state).gesture], [[], [], null])
  const play = (stopEvery: number): string => {
    const { state: start, steps: again } = busyHalfHour()
    let game = start
    for (let step = 0; step < HALF_HOUR; step++) {
      for (const [when, act] of again) if (when === step) act(game)
      advance(game, game.now + 100)
      if (stopEvery > 0 && step % stopEvery === 0) game = unpack(JSON.parse(JSON.stringify(pack(game))) as ReturnType<typeof pack>)
    }
    return fingerprint(game)
  }
  const never = play(0)
  assert.equal(never, fingerprint(state))
  for (const every of [1, 7, 50]) assert.equal(play(every), never, `riaperta ogni ${every} passi`)
})
