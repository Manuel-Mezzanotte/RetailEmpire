// «Rifornisci» (docs/progetto/3-merce.md, ME-52…66): dal collo al ripiano, un gesto dopo l'altro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getProduct, holds } from '../../src/catalog'
import { advance, apply, check, fingerprint, pack, readPage, takeFrame, unpack, type State } from '../../src/rules'
import { beside } from '../../src/rules/beside'
import { ownerOf } from '../../src/rules/people/owner'
import { leave } from '../../src/rules/people/people'
import { byNeed, labelledIn } from '../../src/rules/goods/shelves'
import { cellsForShelf } from '../../src/rules/plan/access'
import { planOf } from '../../src/rules/plan/plan'
import { whyNotPlay } from '../../src/rules/possible'
import type { Handling, Part } from '../../src/rules/state'
import { whyNotWork } from '../../src/rules/tasks/jobs'
import { isBringing } from '../../src/rules/tasks/restock'
import { giveTask } from '../../src/rules/tasks/tasks'
import { cellNumber, type CatalogId, type Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { ACTION, NONE, readSegments } from '../../src/shared/frame'
import type { NoticesPage } from '../../src/shared/pages/notices'
import { sayReason } from '../../src/text'
import { assign, buyFrom, doNow, helper, inHand, instead, label, restock, restockProduct, standAt, story, takeBack, whole, work } from './errands'
import { E, N, S, W, put, shopWith, type Piece } from './placing'
import { at, go, inLot, must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, onTheWay, soldBefore, toDock, toShelf } from './stock'
import { Viewer } from './viewer'

const SHELF = 'wall-shelf-small', LARGE = 'wall-shelf-large', FRIDGE = 'fridge-double-door', RACK = 'storage-rack-small', COLD = 'cold-storage-rack'
const last = (state: State): Id => state.furniture.at(-1)!.id
/** Un negozio con uno scaffale solo, già del suo prodotto, e il proprietario allo scarico: fino allo scaffale sono 20 caselle. */
function pantry(product: CatalogId, ...crates: readonly number[]): { readonly state: State; readonly shelf: Id } {
  const state = shopWith([SHELF, 2, 2, S]), shelf = last(state)
  label(state, shelf, product)
  crates.forEach((units, crate) => toDock(state, crate, product, units))
  standAt(state, 16, 9)
  return { state, shelf }
}
test('ME-52 e ME-04: prende il collo allo scarico, lo porta e lo sistema; i pezzi passano di mano solo alla fine di ogni gesto', () => {
  const { state, shelf } = pantry('penne', 24), owner = ownerOf(state)
  const seen = () => [atDock(state)[0], inHand(state), onShelves(state, shelf)[0], owner.gesture?.kind ?? (owner.from === null ? 'fermo' : 'cammina')]
  must(state, restock(shelf, 1))
  advance(state, state.now + 999)
  assert.deepEqual(seen(), [['penne', 24], [], null, 'take'], 'mentre le prende sono ancora allo scarico')
  advance(state, state.now + 1)
  assert.deepEqual(seen(), [null, ['24 penne d0'], null, 'cammina'])
  advance(state, state.now + 7_999)
  assert.deepEqual(seen(), [null, ['24 penne d0'], null, 'cammina'])
  advance(state, state.now + 1)
  assert.deepEqual([seen(), inLot(owner.cell), owner.facing], [[null, ['24 penne d0'], null, 'put'], [2, 3], N])
  advance(state, state.now + 5_499)
  assert.deepEqual(seen(), [null, ['24 penne d0'], null, 'put'], 'mentre le sistema non sono ancora esposte')
  advance(state, state.now + 1)
  assert.deepEqual([seen(), state.tasks, owner.wake], [[null, [], ['penne', 24], 'fermo'], [], null])
  pass(state, 5)
})

test('ME-E12 e ME-63: quanto dura un rifornimento, andata e ritorno, con 20 caselle fra lo scarico e i ripiani', () => {
  /** Dal collo fino a quando è di nuovo allo scarico. */
  const roundTrip = (state: State, furniture: Id, ...shelves: readonly number[]): number => {
    const start = state.now
    whole(state, restock(furniture, ...shelves))
    must(state, go(16, 9))
    while (ownerOf(state).goal !== null || ownerOf(state).from !== null) advance(state, state.now + 100)
    return (ownerOf(state).since - start) / 1_000
  }
  const byHand = (['penne', 'spaghetti', 'rice', 'flour'] as const).map((product) => {
    const { state, shelf } = pantry(product, getProduct(product).crate)
    return roundTrip(state, shelf, 1)
  })
  assert.deepEqual([byHand, byHand.reduce((sum, minutes) => sum + minutes, 0)], [[22.5, 21.5, 19.5, 20.5], 84])
  // il frigo a due porte guarda verso ovest: la porta destra si usa da (2, 3), a 20 caselle, la sinistra da (2, 2), a 21
  const milk = (...labelled: readonly number[]): number => {
    const state = shopWith([FRIDGE, 3, 2, W]), fridge = last(state)
    for (const shelf of labelled) state.furniture.at(-1)!.shelves[shelf - 1].label = 'fresh-milk'
    toDock(state, 0, 'fresh-milk', 24)
    standAt(state, 16, 9)
    const minutes = roundTrip(state, fridge, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
    assert.deepEqual(labelled.map((shelf) => onShelves(state, fridge)[shelf - 1]), labelled.map(() => ['fresh-milk', 8]))
    return minutes
  }
  assert.deepEqual([milk(6, 7, 8), milk(6, 7, 1)], [29, 29.8])
  // l'ultima riga della tabella vuole il carrello di rifornimento: arriva nella fase 3
})

test('ME-E3: la porta sinistra del frigo assegnata al latte tiene 40 bottiglie; portandone 24 si riempiono i primi tre ripiani dall’alto', () => {
  const state = shopWith([FRIDGE, 4, 2, S]), fridge = last(state), milk: CatalogId = 'fresh-milk'
  label(state, fridge, milk, milk, milk, milk, milk)
  assert.equal(5 * holds(getFurniture(FRIDGE), getProduct(milk)), 40)
  toDock(state, 0, milk, 24)
  whole(state, restock(fridge, 1, 2, 3, 4, 5))
  assert.deepEqual(onShelves(state, fridge), [[milk, 8], [milk, 8], [milk, 8], null, null, null, null, null, null, null])
})

test('ME-E16: con 12 spaghetti esposti su 30 e un collo da 20 nel retro, ne entrano 18 e due restano dov’erano', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 16, 2, S]), [shelf, rack] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, shelf, 1, 'spaghetti', 12)
  toShelf(state, rack, 1, 'spaghetti', 20)
  whole(state, restock(shelf, 1))
  assert.deepEqual([onShelves(state, shelf), onShelves(state, rack)], [[['spaghetti', 30]], [['spaghetti', 2], null]])
})

test('ME-53: un ripiano solo, tutto un arredo, oppure tutti i ripiani di un prodotto', () => {
  /** Due frighi con il latte e il burro, e tutto ciò che serve allo scarico. */
  const shop = () => {
    const state = shopWith([FRIDGE, 4, 2, S], [FRIDGE, 7, 2, S]), [one, two] = state.furniture.slice(-2).map(({ id }) => id)
    label(state, one, 'fresh-milk', 'fresh-milk', 'butter')
    label(state, two, 'butter', 'fresh-milk')
    for (const crate of [0, 1]) toDock(state, crate, 'fresh-milk', 24)
    for (const crate of [2, 3, 4, 5]) toDock(state, crate, 'butter', 20)
    return { state, one, two, seen: () => [onShelves(state, one).slice(0, 3).map((held) => held?.[1] ?? 0), onShelves(state, two).slice(0, 2).map((held) => held?.[1] ?? 0)] }
  }
  const single = shop()
  whole(single.state, restock(single.one, 2))
  assert.deepEqual(single.seen(), [[0, 8, 0], [0, 0]])
  const piece = shop()
  whole(piece.state, restock(piece.one, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10))
  assert.deepEqual(piece.seen(), [[8, 8, 25], [0, 0]])
  const product = shop()
  whole(product.state, restockProduct('fresh-milk'))
  assert.deepEqual(product.seen(), [[8, 8, 0], [0, 8]])
})

test('ME-54: si riempie fino in cima facendo più viaggi, e prima di ogni viaggio si ricontrolla quanto manca', () => {
  const { state, shelf } = pantry('penne', 24, 24)
  toShelf(state, shelf, 1, 'penne', 10)
  must(state, restock(shelf, 1))
  // il primo viaggio ne porta 20; mentre cammina un cliente ne compra 6, e il secondo porta quelle
  pass(state, 4)
  assert.deepEqual(inHand(state), ['20 penne d0'])
  buyFrom(state, shelf, 1, 'penne', 6)
  story(state)
  assert.deepEqual([onShelves(state, shelf), atDock(state).slice(0, 2)], [[['penne', 30]], [null, ['penne', 22]]])
  assert.deepEqual(order(state, restock(shelf, 1)), { ok: false, why: { code: 'restock.full' } })
})

test('ME-54: in un ordine ogni ripiano si riempie una volta sola: in cima è finito, anche se poi un cliente ne prende', () => {
  const state = shopWith([FRIDGE, 4, 2, S]), fridge = last(state)
  label(state, fridge, 'fresh-milk')
  toShelf(state, fridge, 2, 'yogurt', 12)
  toShelf(state, fridge, 3, 'butter', 25)
  for (const [crate, product, units] of [[0, 'fresh-milk', 24], [1, 'yogurt', 20], [2, 'butter', 20]] as const) toDock(state, crate, product, units)
  standAt(state, 16, 9)
  must(state, restock(fridge, 1, 2, 3))
  const told: string[] = [], follow = (until: () => boolean): void => { told.push(...story(state, { until }).map((line) => line.split(' | ').slice(2).join(' '))) }
  follow(() => onShelves(state, fridge)[0] !== null)
  assert.deepEqual([isBringing(state, 'fresh-milk'), isBringing(state, 'yogurt')], [false, true], 'il latte è in cima: chi ne vuole altro lo chiede (SC-57)')
  // comprano del latte, e del burro, che quando si è dato l'ordine era già in cima
  buyFrom(state, fridge, 1, 'fresh-milk', 3)
  buyFrom(state, fridge, 3, 'butter', 5)
  follow(() => inHand(state).length > 0)
  // insieme al latte aveva preso gli 8 yogurt che mancavano (ME-58); mentre li porta ne comprano 3: quel ripiano lo finisce
  buyFrom(state, fridge, 2, 'yogurt', 3)
  follow(() => false)
  assert.deepEqual(told, ['take d0 8', 'take d1 8', 'put 1.1 8', 'put 1.2 8', 'take d1 3', 'put 1.2 3', 'fine'])
  assert.deepEqual([onShelves(state, fridge).slice(0, 3), atDock(state).slice(0, 3)], [[['fresh-milk', 5], ['yogurt', 20], ['butter', 20]], [['fresh-milk', 16], ['yogurt', 9], ['butter', 20]]])
  // un ordine nuovo ricomincia da capo
  assert.deepEqual(whole(state, restock(fridge, 1, 2, 3)).map((line) => line.split(' | ').slice(2).join(' ')), ['take d0 3', 'take d2 5', 'put 1.1 3', 'put 1.3 5', 'fine'])
})

test('ME-54: i ripiani di un ordine sono quelli di quando lo si dà; se uno lo finisce un altro, è finito per tutti', () => {
  // un ripiano assegnato dopo non ne fa parte
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S]), [first, later] = state.furniture.slice(-2).map(({ id }) => id)
  label(state, first, 'penne')
  for (const crate of [0, 1, 2]) toDock(state, crate, 'penne', 24)
  standAt(state, 16, 9)
  must(state, restockProduct('penne'))
  label(state, later, 'penne')
  story(state)
  assert.deepEqual([onShelves(state, first), onShelves(state, later)], [[['penne', 30]], [null]])

  // in due sulla stessa gondola: il proprietario porta 24 penne nel lato più vicino e un collo di riso nell'altro, e poi altro riso; il secondo, le
  // ultime 11 penne, arrivate quando il proprietario era già per strada
  const both = shopWith(['gondola-small', 5, 5, S]), gondola = last(both)
  label(both, gondola, 'rice', 'penne')
  for (const [crate, product, units] of [[0, 'penne', 24], [2, 'rice', 10], [4, 'rice', 10]] as const) toDock(both, crate, product, units)
  standAt(both, 16, 9)
  must(both, restock(gondola, 1, 2))
  pass(both, 5)
  toDock(both, 1, 'penne', 11)
  const other = helper(both, 16, 8)
  giveTask(both, other, { kind: 'restock', furniture: gondola, shelves: [2] })
  while (both.tasks.some(({ who }) => who === other.id)) advance(both, both.now + 100)
  leave(both, other)
  assert.deepEqual([onShelves(both, gondola)[1], both.tasks.length], [['penne', 35], 1], 'del riso è ancora da portare')
  buyFrom(both, gondola, 2, 'penne', 10)
  toDock(both, 3, 'penne', 24)
  story(both)
  assert.deepEqual([onShelves(both, gondola), atDock(both)[3]], [[['rice', 20], ['penne', 25]], ['penne', 24]])
})

test('ME-54: oppure finché c’è merce', () => {
  const { state, shelf } = pantry('penne', 7)
  assert.deepEqual(whole(state, restock(shelf, 1)), ['0 | 16,9 | take | d0 7', '9 | 2,3 | put | 1.1 7', '11.5 | 2,3 | fine'])
  assert.deepEqual(onShelves(state, shelf), [['penne', 7]])
})

test('ME-54 e ME-35: ciò che aspettava sul camion scende appena posa la merce, e il rifornimento continua con quello', () => {
  const { state, shelf } = pantry('penne', 24)
  for (const crate of [1, 2, 3, 4, 5]) toDock(state, crate, 'fresh-milk', 24)
  onTheWay(state, 18, [['penne', 24]])
  pass(state, 18)
  assert.deepEqual([atDock(state)[0], state.deliveries.map(({ goods }) => goods)], [['penne', 24], [[{ product: 'penne', units: 24 }]]], 'il collo nuovo aspetta sul camion')
  // finché ha in mano le prime 24 il loro posto allo scarico resta loro (ME-07); posate, scendono le altre
  assert.deepEqual(whole(state, restock(shelf, 1)), ['0 | 16,9 | take | d0 24', '9 | 2,3 | put | 1.1 24', '22.5 | 17,8 | take | d0 6', '31.5 | 2,3 | put | 1.1 6', '34 | 2,3 | fine'])
  assert.deepEqual([onShelves(state, shelf)[0], atDock(state)[0], state.deliveries], [['penne', 30], ['penne', 18], []])
})

test('ME-56: prima dallo scarico, poi dal magazzino; dal posto con meno pezzi, a parità dal più vicino; in magazzino prima i moduli che ora sono di un altro prodotto', () => {
  // da (16, 9) il primo scaffale del retro è il più lontano
  const state = shopWith([LARGE, 2, 2, S], [RACK, 20, 2, S], [RACK, 15, 2, S], [RACK, 17, 2, S]), [large, far, near, other] = state.furniture.slice(-4).map(({ id }) => id)
  label(state, large, 'penne')
  toDock(state, 0, 'penne', 24)
  toDock(state, 3, 'penne', 5)
  toShelf(state, far, 1, 'penne', 10)
  toShelf(state, near, 1, 'penne', 10)
  toShelf(state, near, 2, 'penne', 3)
  toShelf(state, other, 1, 'penne', 12)
  label(state, other, 'rice')
  standAt(state, 16, 9)
  const takes = whole(state, restock(large, 1)).filter((line) => line.includes('take')).map((line) => line.split(' | ')[3])
  assert.deepEqual(takes, ['d3 5', 'd0 19', 'd0 5', '4.1 12', '3.2 3 + 3.1 4', '3.1 6', '2.1 10'])
})

test('ME-57: prima il ripiano più vuoto in proporzione, non quello con meno pezzi; ognuno si riempie del tutto prima del dopo', () => {
  // 10 spaghetti su 30 sono un terzo, 20 su 80 un quarto
  const state = shopWith([SHELF, 2, 2, S], [LARGE, 4, 2, S]), [small, large] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, small, 1, 'spaghetti', 10)
  toShelf(state, large, 1, 'spaghetti', 20)
  for (const crate of [0, 1, 2, 3]) toDock(state, crate, 'spaghetti', 20)
  must(state, restockProduct('spaghetti'))
  const puts = story(state).filter((line) => line.includes('put')).map((line) => line.split(' | ')[3])
  // dopo il primo collo il grande è a metà, e il piccolo ancora a un terzo: ma il grande prima si finisce
  assert.deepEqual(puts, ['2.1 20', '2.1 20', '2.1 20', '1.1 20'])
})

test('ME-57: a parità il più vicino a chi parte, poi il più in alto, poi il più a sinistra', () => {
  // tre porte: chi sta davanti a quella di mezzo ha la prima e la terza alla stessa distanza
  const state = shopWith(['fridge-triple-door', 5, 2, S]), fridge = last(state), { shelves } = state.furniture.at(-1)!
  for (const [index, shelf] of shelves.entries()) if (![5, 8].includes(index)) shelf.label = 'fresh-milk'
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'fresh-milk', 24)
  standAt(state, 6, 3)
  must(state, restock(fridge, ...shelves.map((_, index) => index + 1)))
  const [trip] = state.tasks[0].trips
  assert.deepEqual(trip.put.map(({ place, units }) => [place.at === 'onShelf' && place.shelf, units]), [[7, 8], [8, 8], [10, 8]], 'la porta di mezzo, dall’alto')
  // senza quella di mezzo: prima i due ripiani in alto, da sinistra
  const sides = shopWith(['fridge-triple-door', 5, 2, S]), door = last(sides)
  for (const index of [0, 1, 2, 3, 4, 10, 11, 12, 13, 14]) sides.furniture.at(-1)!.shelves[index].label = 'fresh-milk'
  toDock(sides, 0, 'fresh-milk', 24)
  standAt(sides, 6, 3)
  must(sides, restock(door, 14, 13, 12, 11, 5, 4, 3, 2, 1))
  assert.deepEqual(sides.tasks[0].trips[0].put.map(({ place }) => place.at === 'onShelf' && place.shelf), [1, 11, 2])
  // l'ordine non dipende da come arrivano i ripiani
  const from = { cell: ownerOf(sides).cell, walkers: 'squad' } as const, shelves14 = labelledIn(sides.furniture.at(-1)!)
  assert.deepEqual([shelves14, shelves14.toReversed()].map((given) => byNeed(sides, given, from).map(({ shelf }) => shelf)), Array.from({ length: 2 }, () => [1, 11, 2, 12, 3, 13, 4, 14, 5, 15]))
})

test('ME-57: vuoti uguale e lontani uguale: prima tutto l’arredo comprato prima; e di un arredo largo conta la casella più vicina', () => {
  // da (6, 3) la porta destra del primo frigo e la sinistra del secondo sono a un passo
  const state = shopWith([FRIDGE, 4, 2, S], [FRIDGE, 7, 2, S]), [one, two] = state.furniture.slice(-2).map(({ id }) => id)
  must(state, assign(one, [6, 7, 8, 9, 10], 'fresh-milk'))
  must(state, assign(two, [1, 2, 3, 4, 5], 'fresh-milk'))
  toDock(state, 0, 'fresh-milk', 24)
  standAt(state, 6, 3)
  must(state, restockProduct('fresh-milk'))
  assert.deepEqual(state.tasks[0].trips[0].put.map(({ place }) => place.at === 'onShelf' && [place.furniture === one, place.shelf]), [[true, 6], [true, 7], [true, 8]])
  // da (7, 3) allo scaffale piccolo sono cinque passi; a quello grande quattro, ma fino alla sua casella più lontana cinque
  const wide = shopWith([SHELF, 12, 2, S], [LARGE, 2, 2, S]), [small, large] = wide.furniture.slice(-2).map(({ id }) => id)
  for (const id of [small, large]) label(wide, id, 'penne')
  toDock(wide, 0, 'penne', 24)
  standAt(wide, 7, 3)
  must(wide, restockProduct('penne'))
  assert.deepEqual(wide.tasks[0].trips[0].put, [{ place: { at: 'onShelf', furniture: large, shelf: 1 }, units: 24 }])
})

test('ME-57: un ripiano con la merce di prima è pieno di quella: 10 bottiglie d’olio su 20 sono metà, non un terzo', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S], [RACK, 16, 2, S]), [oil, penne] = state.furniture.slice(-3).map(({ id }) => id)
  toShelf(state, oil, 1, 'olive-oil', 10)
  label(state, oil, 'penne')
  toShelf(state, penne, 1, 'penne', 12)
  toDock(state, 0, 'penne', 24)
  standAt(state, 16, 9)
  // l'altro ha 12 penne su 30, meno della metà: viene prima
  const told = whole(state, restockProduct('penne')).map((line) => line.split(' | ').slice(2).join(' '))
  assert.deepEqual(told, ['take d0 18', 'take 1.1 10', 'put 2.1 18', 'put 3.2 10', 'take d0 6', 'put 1.1 6', 'fine'])
})

test('ME-58 e ME-59: a mano si porta un collo di un prodotto solo; 8 bottiglie di latte e 10 yogurt sono due colli, e due viaggi', () => {
  const state = shopWith([FRIDGE, 4, 2, S]), fridge = last(state)
  label(state, fridge, 'fresh-milk', 'yogurt')
  toShelf(state, fridge, 2, 'yogurt', 10)
  toDock(state, 0, 'fresh-milk', 8)
  toDock(state, 1, 'yogurt', 10)
  const takes = whole(state, restock(fridge, 1, 2)).filter((line) => line.includes('take')).map((line) => line.split(' | ')[3])
  assert.deepEqual(takes, ['d0 8', 'd1 10'])
  // e di un prodotto solo, mai più di un collo
  const { state: other, shelf } = pantry('penne', 24, 24)
  assert.deepEqual(whole(other, restock(shelf, 1)).filter((line) => line.includes('take')).map((line) => line.split(' | ')[3]), ['d0 24', 'd1 6'])
})

test('ME-06: chi parte riserva i pezzi che prenderà e il posto dove li porterà: nessun altro li può usare', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 3, 2, S]), [one, two] = state.furniture.slice(-2).map(({ id }) => id), job = (furniture: Id) => ({ kind: 'restock', furniture, shelves: [1] }) as const
  label(state, one, 'penne')
  label(state, two, 'penne')
  toDock(state, 0, 'penne', 24)
  standAt(state, 16, 9)
  must(state, restock(one, 1))
  const other = helper(state, 4, 3)
  // il proprietario non li ha ancora toccati, ma sono suoi
  assert.deepEqual([atDock(state)[0], whyNotWork(state, other, job(two))], [['penne', 24], { code: 'restock.nothing', product: 'penne' }])
  // con un altro collo: nel primo scaffale di posto ne restano 6, nel secondo 30
  toDock(state, 1, 'penne', 24)
  giveTask(state, other, job(one))
  assert.deepEqual(state.tasks[1].trips[0], { product: 'penne', take: [{ place: { at: 'atDock', crate: 1 }, units: 6 }], put: [{ place: { at: 'onShelf', furniture: one, shelf: 1 }, units: 6 }] })
  assert.deepEqual(whyNotWork(state, { ...other, id: 9_999 }, job(one)), { code: 'restock.full' }, 'per un terzo lì non c’è più niente da fare')
  while (state.tasks.length > 0) advance(state, state.now + 100)
  leave(state, other)
  sound(state)
  assert.deepEqual([onShelves(state, one), atDock(state).slice(0, 2)], [[['penne', 30]], [null, ['penne', 18]]])
})

test('ME-06: anche il posto nel retro dove riporterà la merce vecchia: un ordine nuovo non lo può prendere', () => {
  const state = shopWith([SHELF, 2, 2, S]), shelf = last(state), buy: Command = { do: 'goods.order', lines: [{ product: 'salt', crates: 1 }], cost: 20 * 40 + 200 }
  toShelf(state, shelf, 1, 'penne', 20)
  label(state, shelf, 'rice')
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'rice', 10)
  standAt(state, 5, 5)
  must(state, restock(shelf, 1))
  assert.deepEqual(state.tasks[0].trips[0].put, [{ place: { at: 'atDock', crate: 5 }, units: 20 }])
  assert.deepEqual(order(state, buy), { ok: false, why: { code: 'order.noRoom', crates: 1, fits: 0 } })
  // anche quando ha le penne in mano; quando il riso è sul ripiano, i posti che si sono liberati sono liberi davvero. Posate le penne nel
  // sesto posto prende il riso dal quinto e dal quarto, che sono lì accanto; poi, dal negozio, dal più vicino (ME-56)
  while (inHand(state).length === 0) pass(state, 0.1)
  assert.deepEqual(order(state, buy), { ok: false, why: { code: 'order.noRoom', crates: 1, fits: 0 } })
  story(state)
  assert.deepEqual([onShelves(state, shelf), atDock(state)], [[['rice', 30]], [null, ['rice', 10], ['rice', 10], null, null, ['penne', 20]]])
  must(state, buy)
})

test('ME-06: se l’arredo da cui vanno presi i pezzi viene venduto, restano riservati e li va a prendere dove sono finiti', () => {
  const setUp = (...others: readonly Piece[]) => {
    const state = shopWith([LARGE, 2, 2, S], [RACK, 15, 2, S], ...others), [large, rack] = state.furniture.slice(-2 - others.length).map(({ id }) => id)
    label(state, large, 'penne')
    toShelf(state, rack, 1, 'penne', 40)
    standAt(state, 5, 5)
    must(state, restock(large, 1))
    pass(state, 2)
    assert.deepEqual(state.tasks[0].trips[0].take, [{ place: { at: 'inStockroom', furniture: rack, shelf: 1 }, units: 24 }])
    must(state, { do: 'furniture.sell', furniture: rack, value: 0 })
    return { state, large }
  }
  // in un altro scaffale, dove prende lo stesso i suoi 24, e poi gli altri 16
  const { state, large } = setUp([RACK, 19, 2, S])
  assert.deepEqual(state.tasks[0].trips[0].take, [{ place: { at: 'inStockroom', furniture: last(state), shelf: 2 }, units: 24 }])
  assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['take 3.2 24', 'take 3.2 16', 'put 1.1 24', 'put 1.1 16', 'fine'])
  assert.deepEqual(onShelves(state, large), [['penne', 40]])
  // da due moduli allo stesso posto dello scarico, dove intanto sono arrivate altre 5 penne: una voce sola, con tutti i suoi pezzi
  const both = shopWith([LARGE, 2, 2, S], [RACK, 15, 2, S]), [wall, storage] = both.furniture.slice(-2).map(({ id }) => id)
  label(both, wall, 'penne')
  toShelf(both, storage, 1, 'penne', 10)
  toShelf(both, storage, 2, 'penne', 14)
  standAt(both, 5, 5)
  must(both, restock(wall, 1))
  toDock(both, 3, 'penne', 5)
  must(both, { do: 'furniture.sell', furniture: storage, value: 0 })
  assert.deepEqual(both.tasks[0].trips[0].take, [{ place: { at: 'atDock', crate: 3 }, units: 19 }, { place: { at: 'atDock', crate: 0 }, units: 5 }])
  // allo scarico, divisi in due colli: i suoi sono nel primo
  const dock = setUp()
  assert.deepEqual([atDock(dock.state).slice(0, 2), dock.state.tasks[0].trips[0].take], [[['penne', 24], ['penne', 16]], [{ place: { at: 'atDock', crate: 0 }, units: 24 }]])
  assert.deepEqual(story(dock.state).map((line) => line.split(' | ').slice(2).join(' ')), ['take d0 24', 'take d1 16', 'put 1.1 24', 'put 1.1 16', 'fine'])
})

test('ME-07: finché la merce è in mano, il posto da cui è partita resta occupato', () => {
  const { state, shelf } = pantry('penne', 24), buy: Command = { do: 'goods.order', lines: [{ product: 'salt', crates: 1 }], cost: 20 * 40 + 200 }
  for (const crate of [1, 2, 3, 4, 5]) toDock(state, crate, 'rice', 10)
  must(state, restock(shelf, 1))
  pass(state, 5)
  assert.deepEqual([atDock(state)[0], inHand(state)], [null, ['24 penne d0']])
  const refused = { ok: false, why: { code: 'order.noRoom', crates: 1, fits: 0 } }
  assert.deepEqual(order(state, buy), refused, 'il posto è vuoto, ma è delle penne')
  // anche se il proprietario si ferma e va altrove
  must(state, go(5, 5))
  pass(state, 30)
  assert.deepEqual(order(state, buy), refused)
  whole(state, restock(shelf, 1))
  must(state, buy)
})

test('ME-07: anche un ripiano in sala: finché chi l’ha svuotato ha in mano la merce vecchia, un altro non ci porta quella nuova; lui sì', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 16, 2, S]), [shelf, rack] = state.furniture.slice(-2).map(({ id }) => id), job = { kind: 'restock', furniture: shelf, shelves: [1] } as const
  toShelf(state, shelf, 1, 'penne', 20)
  label(state, shelf, 'rice')
  toDock(state, 0, 'rice', 10)
  standAt(state, 2, 3)
  must(state, restock(shelf, 1))
  while (inHand(state).length === 0) pass(state, 0.1)
  must(state, { do: 'owner.stop' })
  assert.deepEqual([inHand(state), onShelves(state, shelf)], [['20 penne 1.1'], [null]])
  // il ripiano è vuoto, ma le penne potrebbero ancora tornarci
  assert.deepEqual(whyNotWork(state, { ...ownerOf(state), id: 9_999, goods: [] }, job), { code: 'restock.full' })
  assert.deepEqual(whole(state, restock(shelf, 1)).map((line) => line.split(' | ').slice(2).join(' ')), ['put 2.2 20', 'take d0 10', 'put 1.1 10', 'fine'])
  assert.deepEqual([onShelves(state, shelf), onShelves(state, rack)], [[['rice', 10]], [null, ['penne', 20]]])
})

test('ME-07: se l’arredo da cui è partita viene venduto, il posto si cerca altrove insieme a quello del resto', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S], [RACK, 16, 2, S]), [shelf, rice, rack] = state.furniture.slice(-3).map(({ id }) => id)
  const sell = (): unknown => { const reply = order(state, { do: 'furniture.sell', furniture: rack, value: 0 }); return reply.ok ? null : reply.why }
  label(state, shelf, 'penne')
  label(state, rice, 'rice')
  toShelf(state, rack, 1, 'penne', 40)
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'rice', 10)
  standAt(state, 16, 3)
  must(state, restock(shelf, 1))
  pass(state, 2)
  must(state, { do: 'owner.stop' })
  assert.deepEqual([inHand(state), onShelves(state, rack)[0]], [['30 penne 3.1'], ['penne', 10]])
  assert.deepEqual(sell(), { code: 'sell.noRoom', units: 16 }, 'per tutti e 40, anche quelli in mano, c’è un posto solo dello scarico, da 24')
  // con un altro posto ci stanno; i primi a trovarlo sono i pezzi che ha in mano
  state.dock[4] = null
  state.history.goods.find(({ product }) => product === 'rice')!.bought -= 10
  assert.equal(sell(), null)
  assert.deepEqual([inHand(state), atDock(state).slice(4)], [['24 penne d4', '6 penne d5'], [null, ['penne', 10]]])
  assert.deepEqual(whole(state, restock(rice, 1)).slice(0, 3).map((line) => line.split(' | ').slice(2).join(' ')), ['put d5 6', 'put d4 24', 'take d3 10'])
})

test('PA-124: da quale casella si usa ogni ripiano, com’è girato l’arredo', () => {
  /** Di ogni ripiano, le caselle da cui lo si usa. */
  const from = (piece: Piece): unknown[] => {
    const state = shopWith(piece), furniture = state.furniture.at(-1)!
    return furniture.shelves.map((_, index) => cellsForShelf(planOf(state), furniture, index + 1, 'squad').map((cell) => inLot(cell).join(',')).join(' '))
  }
  const times = (count: number, cell: string): string[] => Array.from({ length: count }, () => cell)
  // il frigo 017 ha due porte: chi guarda l'anta sinistra ha l'altra alla sua destra
  assert.deepEqual(from([FRIDGE, 5, 5, S]), [...times(5, '5,6'), ...times(5, '6,6')])
  assert.deepEqual(from([FRIDGE, 5, 5, N]), [...times(5, '6,4'), ...times(5, '5,4')])
  assert.deepEqual(from([FRIDGE, 5, 5, E]), [...times(5, '6,6'), ...times(5, '6,5')])
  assert.deepEqual(from([FRIDGE, 5, 5, W]), [...times(5, '4,5'), ...times(5, '4,6')])
  // cinque ripiani su due caselle, otto su tre
  assert.deepEqual(from(['meat-display-case', 5, 5, S]), [...times(3, '5,6'), ...times(2, '6,6')])
  assert.deepEqual(from(['refrigerated-vegetable-wall', 5, 5, S]), [...times(3, '5,6'), ...times(2, '6,6'), ...times(3, '7,6')])
  // la gondola 005 ha un ripiano per lato: sono meno delle caselle, e ognuno si usa da tutte quelle del suo
  assert.deepEqual(from(['gondola-small', 5, 5, S]), ['5,6 6,6', '5,4 6,4'])
  assert.deepEqual(from(['gondola-small', 5, 5, E]), ['6,5 6,6', '4,5 4,6'])
  assert.deepEqual(from([LARGE, 5, 5, S]), ['5,6 6,6'])
  // e quella che si usa da tutti i lati, da tutte le caselle accanto
  assert.deepEqual(from(['melon-bin', 5, 5, S]), ['5,4 4,5 6,5 5,6'])
})

test('PA-124: per usare due ripiani di caselle diverse va davanti al primo, finisce, e cammina fino al secondo', () => {
  const state = shopWith([FRIDGE, 5, 5, S]), fridge = last(state)
  label(state, fridge, 'fresh-milk')
  state.furniture.at(-1)!.shelves[5].label = 'fresh-milk'
  toDock(state, 0, 'fresh-milk', 16)
  standAt(state, 5, 7)
  const told = whole(state, restock(fridge, 1, 6)).map((line) => line.split(' | '))
  assert.deepEqual(told.map(([, cell, kind, parts]) => [cell, kind, parts]), [['17,8', 'take', 'd0 16'], ['5,6', 'put', '1.1 8'], ['6,6', 'put', '1.6 8'], ['6,6', 'fine', undefined]])
  // ogni ripiano: mezzo minuto, due per dieci di ingombro, e uno e mezzo per l'anta; in mezzo una casella
  assert.deepEqual([Number(told[2][0]) - Number(told[1][0]), Number(told[3][0]) - Number(told[2][0])].map((minutes) => Math.round(minutes * 10) / 10), [4.4, 4])
})

test('ME-104: allo scarico ci si ferma nella casella accanto a quel posto, la più vicina per chi arriva se ce ne sono due', () => {
  /** Dove prende il collo di un posto, da 0, e da che parte guarda, partendo da una casella. */
  const stopFor = (crate: number, col: number, row: number): string => {
    const { state, shelf } = pantry('penne')
    toDock(state, crate, 'penne', 5)
    standAt(state, col, row)
    must(state, restock(shelf, 1))
    while (ownerOf(state).gesture === null) advance(state, state.now + 100)
    const { gesture, cell, facing, since, wake } = ownerOf(state)
    assert.deepEqual([gesture, wake! - since], [{ kind: 'take', product: 'penne', parts: [{ place: { at: 'atDock', crate }, units: 5 }] }, 1_000])
    return `${inLot(cell).join(',')} ${'NESO'[facing]}`
  }
  const all = [0, 1, 2, 3, 4, 5]
  // dal retro si arriva dalla porta sul fondo, da nord; e da chi è fuori, a sud, i tre posti del nord si raggiungono girando intorno
  assert.deepEqual(all.map((crate) => stopFor(crate, 17, 6)), ['17,8 S', '18,8 S', '19,8 S', '16,10 E', '18,11 N', '20,10 O'])
  assert.deepEqual(all.map((crate) => stopFor(crate, 18, 14)), ['16,9 E', '18,8 S', '20,9 O', '17,11 N', '18,11 N', '19,11 N'])
  assert.deepEqual([stopFor(0, 16, 9), stopFor(3, 16, 9), stopFor(5, 20, 10)], ['16,9 E', '16,10 E', '20,10 O'], 'chi è già lì accanto non si muove, o fa un passo')
})

test('ME-104: chi prende un collo da più posti fa una fermata per ognuno, un minuto l’una', () => {
  const { state, shelf } = pantry('penne')
  toDock(state, 0, 'penne', 5)
  toDock(state, 5, 'penne', 19)
  standAt(state, 17, 8)
  // dal primo al sesto sono sei passi intorno al blocco
  assert.deepEqual(whole(state, restock(shelf, 1)).slice(0, 2), ['0 | 17,8 | take | d0 5', '3 | 20,10 | take | d5 19'])
})

test('ME-56: fra due colli uguali prende quello con la casella più vicina, non il primo', () => {
  const first = (col: number, row: number): string => {
    const { state, shelf } = pantry('penne')
    for (const crate of [0, 2, 3, 5]) toDock(state, crate, 'penne', 10)
    standAt(state, col, row)
    return whole(state, restock(shelf, 1))[0].split(' | ')[3]
  }
  assert.deepEqual([first(17, 7), first(20, 8), first(16, 12), first(20, 12)], ['d0 10', 'd2 10', 'd3 10', 'd5 10'])
})

test('ME-104, PA-119: chi ha salvato quando un collo si prendeva anche da lontano riapre, e quel gesto finisce', () => {
  const state = shopWith([SHELF, 2, 2, S]), shelf = last(state)
  label(state, shelf, 'penne')
  toDock(state, 0, 'penne', 5)
  toDock(state, 5, 'penne', 19)
  standAt(state, 17, 8)
  must(state, restock(shelf, 1))
  advance(state, state.now + 100)
  // com'era allora: dalla casella del primo posto, tutti e due insieme
  const owner = ownerOf(state)
  owner.gesture = { kind: 'take', product: 'penne', parts: state.tasks[0].trips[0].take }
  assert.equal(owner.gesture.parts.length, 2)
  assert.deepEqual(check(state).map(({ rule }) => rule), ['ME-104'], 'adesso non succede più')
  const again = unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
  while (inHand(again).length === 0) advance(again, again.now + 100)
  assert.deepEqual(inHand(again).length, 2)
  assert.deepEqual(story(again).slice(-1).map((line) => line.split(' | ')[2]), ['fine'])
  assert.deepEqual(onShelves(again, shelf), [['penne', 24]])
})

test('ME-104, CO-64: di un gesto riaperto non conta da dove lo fa, ma deve essere una parte del suo viaggio', () => {
  const { state, shelf } = pantry('penne', 5, 19), owner = ownerOf(state)
  must(state, restock(shelf, 1))
  const [first, second]: readonly Part[] = state.tasks[0].trips[0].take
  const why = (gesture: Partial<Handling>): string | undefined => {
    owner.gesture = { kind: 'take', product: 'penne', parts: [first], ...gesture }
    return whyNotPlay(state)?.rule
  }
  assert.deepEqual([first.units, second.units], [5, 19])
  for (const parts of [[first], [second], [first, second]]) assert.equal(why({ parts }), undefined)
  assert.equal(why({ parts: [] }), 'CO-64', 'non prende niente')
  assert.equal(why({ parts: [{ ...first, units: 4 }] }), 'CO-64', 'meno pezzi di quelli del viaggio')
  assert.equal(why({ parts: [first, { place: { at: 'atDock', crate: 4 }, units: 1 }] }), 'CO-64', 'un collo che non è del viaggio')
  assert.equal(why({ product: 'rice' }), 'CO-64', 'un altro prodotto')
  assert.equal(why({ kind: 'put', parts: state.tasks[0].trips[0].put }), 'CO-64', 'posa ciò che non ha ancora preso')
})

test('un ripiano che ha ancora i pezzi di prima: li riporta in magazzino, e poi porta quelli nuovi (ME-50, ME-51)', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge, cold] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, fridge, 1, 'butter', 10)
  toShelf(state, fridge, 2, 'butter', 7)
  label(state, fridge, 'yogurt', 'yogurt', 'yogurt')
  toDock(state, 0, 'yogurt', 20)
  toDock(state, 1, 'yogurt', 20)
  standAt(state, 4, 3)
  // il ripiano vuoto viene per primo (ME-57); nello stesso viaggio il burro, tutto in un collo (ME-58): un minuto, più uno e mezzo per ogni ripiano dietro l’anta
  const told = whole(state, restock(fridge, 1, 2, 3))
  assert.deepEqual(told.map((line) => line.split(' | ').slice(2).join(' ')), ['take d0 20', 'take 1.2 7 + 1.1 10', 'put 1.3 20', 'put 2.1 17', 'take d1 20', 'put 1.2 20', 'fine'])
  const [taking, leaving] = [1, 2].map((index) => Number(told[index].split(' | ')[0]))
  // tutto da (4, 3): con il burro in mano comincia subito a sistemare lo yogurt
  assert.equal(Math.round((leaving - taking) * 10), Math.round((1 + 1.5 + 1.5) * 10))
  assert.deepEqual([onShelves(state, fridge).slice(0, 3), onShelves(state, cold)], [[null, ['yogurt', 20], ['yogurt', 20]], [['butter', 17], null]])
})

test('la merce vecchia è più di un collo: fa più viaggi, e finché non l’ha presa i clienti la comprano ancora (ME-50, ME-51)', () => {
  const state = shopWith([LARGE, 2, 2, S], [RACK, 16, 2, S]), [large, rack] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, large, 1, 'penne', 60)
  label(state, large, 'rice')
  toDock(state, 0, 'rice', 10)
  standAt(state, 3, 3)
  must(state, restock(large, 1))
  // mentre prende il primo collo ne comprano 50: dei 24 che voleva ne trova 10
  pass(state, 0.5)
  buyFrom(state, large, 1, 'penne', 50)
  assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['take 1.1 24', 'put 2.2 10', 'take d0 10', 'put 1.1 10', 'fine'])
  assert.deepEqual([onShelves(state, large), onShelves(state, rack)], [[['rice', 10]], [null, ['penne', 10]]])
  // e quando sono tanti li porta tutti, prima di toccare il riso
  const other = shopWith([LARGE, 2, 2, S], [RACK, 16, 2, S]), shelf = other.furniture.at(-2)!.id
  toShelf(other, shelf, 1, 'penne', 60)
  label(other, shelf, 'rice')
  toDock(other, 0, 'rice', 10)
  assert.deepEqual(whole(other, restock(shelf, 1)).map((line) => line.split(' | ').slice(2).join(' ')),
    ['take 1.1 24', 'take 1.1 24', 'put 2.2 24', 'put 2.2 24', 'take 1.1 12', 'put 2.2 12', 'take d0 10', 'put 1.1 10', 'fine'])
})

test('se la merce vecchia non trova posto il ripiano si salta, e se era l’unico si rifiuta; se di quella nuova non ce n’è non si tocca niente (ME-51, ME-102)', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 3, 2, S], [RACK, 16, 2, S]), [old, empty, rack] = state.furniture.slice(-3).map(({ id }) => id), refused = (code: object) => ({ ok: false, why: code })
  for (const shelf of [1, 2]) toShelf(state, rack, shelf, 'salt', 125)
  toShelf(state, old, 1, 'penne', 30)
  label(state, old, 'rice')
  label(state, empty, 'rice')
  assert.deepEqual(order(state, restock(old, 1)), refused({ code: 'restock.nothing', product: 'rice' }), 'le penne restano in vendita')
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'rice', 10)
  // un posto dello scarico è libero, ma ci stanno solo 24 penne
  assert.deepEqual(order(state, restock(old, 1)), refused({ code: 'takeBack.noRoom', units: 6 }))
  whole(state, restockProduct('rice'))
  assert.deepEqual([onShelves(state, old), onShelves(state, empty)], [[['rice', 20]], [['rice', 30]]], 'riempito l’altro, allo scarico si è fatto posto')
  // il posto di ciò che è in viaggio non è libero (ME-33); e uno scaffale nel retro qui non c'è
  const busy = shopWith([SHELF, 2, 2, S]), shelf = last(busy)
  toShelf(busy, shelf, 1, 'penne', 20)
  label(busy, shelf, 'rice')
  for (const crate of [0, 1, 2, 3, 4]) toDock(busy, crate, 'rice', 10)
  onTheWay(busy, 120, [['salt', 20]])
  assert.deepEqual(order(busy, restock(shelf, 1)), refused({ code: 'rack.needed', product: 'penne', keeps: 'normal' }))
})

test('ME-65: se viene fermato la merce resta in mano sua, e il rifornimento si riprende con un altro «Rifornisci»', () => {
  const { state, shelf } = pantry('penne', 24)
  must(state, restock(shelf, 1))
  pass(state, 3)
  must(state, { do: 'owner.stop' })
  pass(state, 30)
  assert.deepEqual([inHand(state), state.tasks, onShelves(state, shelf)], [['24 penne d0'], [], [null]])
  // fermato a un gesto dalla fine: non si è mosso niente, e si ricomincia da quello (ME-04)
  must(state, restock(shelf, 1))
  pass(state, 10.4)
  assert.equal(ownerOf(state).gesture?.kind, 'put')
  must(state, { do: 'owner.stop' })
  assert.deepEqual([inHand(state), onShelves(state, shelf)], [['24 penne d0'], [null]])
  assert.deepEqual(whole(state, restock(shelf, 1)), ['0 | 2,3 | put | 1.1 24', '5.5 | 2,3 | fine'])
})

test('ME-65: se gli si chiede di portare un altro prodotto, prima rimette quello che ha dove l’ha preso', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 3, 2, S], [RACK, 16, 2, S]), [penne, rice, rack] = state.furniture.slice(-3).map(({ id }) => id)
  label(state, penne, 'penne')
  label(state, rice, 'rice')
  toDock(state, 3, 'penne', 5)
  toShelf(state, rack, 1, 'penne', 40)
  toDock(state, 0, 'rice', 10)
  standAt(state, 16, 9)
  must(state, restock(penne, 1))
  // prende i 5 allo scarico e 19 in magazzino, e poi si cambia idea
  pass(state, 6)
  assert.deepEqual(inHand(state), ['5 penne d3', '19 penne 3.1'])
  must(state, restock(rice, 1))
  doNow(state)
  const told = story(state, { until: () => state.tasks.length === 1 }).map((line) => line.split(' | ').slice(2).join(' '))
  // quello interrotto è ancora in lista: con il riso in mano le riprende, per lui (ME-58)
  assert.deepEqual(told, ['put 3.1 19', 'put d3 5', 'take d0 10', 'take d3 5', 'take 3.1 19', 'put 2.1 10'], 'prima l’ultimo preso, che è il più vicino')
  assert.deepEqual([onShelves(state, rack)[0], atDock(state)[3], onShelves(state, penne)[0]], [['penne', 21], null, null])
  assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['put 1.1 24', 'take 3.1 6', 'put 1.1 6', 'fine'])
})

test('ME-65: con la merce in mano la porta nei ripiani scelti; ciò che non ci sta torna da dove l’ha presa, e poi si continua', () => {
  const state = shopWith([SHELF, 2, 2, S], [SHELF, 3, 2, S]), [empty, nearlyFull] = state.furniture.slice(-2).map(({ id }) => id)
  label(state, empty, 'penne')
  toShelf(state, nearlyFull, 1, 'penne', 20)
  toDock(state, 0, 'penne', 24)
  standAt(state, 16, 9)
  must(state, restock(empty, 1))
  pass(state, 3)
  instead(state, restock(nearlyFull, 1))
  assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['put 2.1 10', 'put d0 14', 'fine'])
  assert.deepEqual([onShelves(state, empty), onShelves(state, nearlyFull), atDock(state)[0]], [[null], [['penne', 30]], ['penne', 14]])
})

test('ME-66: se il ripiano ha un altro prodotto la merce va in un altro di quel prodotto; se non ce n’è, torna da dove è partita', () => {
  const setUp = (...others: readonly CatalogId[]) => {
    const state = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S]), [shelf, other] = state.furniture.slice(-2).map(({ id }) => id)
    label(state, shelf, 'penne')
    label(state, other, ...others)
    toDock(state, 0, 'penne', 24)
    standAt(state, 16, 9)
    must(state, restock(shelf, 1))
    return { state, shelf, other }
  }
  const change = (state: State, furniture: Id, product: CatalogId | null = 'rice'): void => { must(state, assign(furniture, [1], product)) }
  // mentre cammina, e mentre sta sistemando: il gesto si ferma senza spostare niente (ME-04)
  for (const minutes of [4, 12]) {
    const { state, shelf, other } = setUp('penne')
    pass(state, minutes)
    change(state, shelf)
    assert.deepEqual([ownerOf(state).gesture, inHand(state)], [null, ['24 penne d0']])
    assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['put 2.1 24', 'fine'], `dopo ${minutes} minuti`)
    assert.deepEqual([onShelves(state, shelf), onShelves(state, other)], [[null], [['penne', 24]]])
  }
  const { state, shelf } = setUp('rice')
  pass(state, 12)
  change(state, shelf)
  assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['put d0 24', 'fine'])
  // un ripiano senza più un cartellino non ne vuole altra
  const free = setUp('rice')
  pass(free.state, 4)
  change(free.state, free.shelf, null)
  assert.deepEqual([story(free.state).map((line) => line.split(' | ').slice(2).join(' ')), onShelves(free.state, free.shelf)], [['put d0 24', 'fine'], [null]])
  // prima di aver preso qualcosa non c'è niente da riportare: il lavoro è finito
  const early = setUp('rice')
  pass(early.state, 0.5)
  change(early.state, early.shelf)
  assert.deepEqual([early.state.tasks, ownerOf(early.state).gesture, atDock(early.state)[0]], [[], null, ['penne', 24]])
})

test('ME-66: se cambia strada facendo mette in un ripiano quanto adesso ci sta, contando ciò che intanto è stato comprato; il resto torna', () => {
  // 20 penne per il primo ripiano, che ne ha 10 su 30, e 4 per il secondo, che ne ha 40 su 80
  const state = shopWith([SHELF, 2, 2, S], [LARGE, 5, 2, S]), [small, large] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, small, 1, 'penne', 10)
  toShelf(state, large, 1, 'penne', 40)
  toDock(state, 0, 'penne', 24)
  standAt(state, 16, 9)
  must(state, restockProduct('penne'))
  pass(state, 4)
  assert.deepEqual(state.tasks[0].trips[0].put.map(({ units }) => units), [20, 4])
  buyFrom(state, small, 1, 'penne', 2)
  must(state, assign(large, [1], 'rice'))
  assert.deepEqual(story(state).map((line) => line.split(' | ').slice(2).join(' ')), ['put 1.1 22', 'put d0 2', 'fine'])
  assert.deepEqual([onShelves(state, small), atDock(state)[0]], [[['penne', 30]], ['penne', 2]])
})

test('ME-66: lo stesso se il ripiano viene venduto; se è stato solo spostato lo raggiunge, e ricomincia il gesto', () => {
  const setUp = () => {
    const state = shopWith([SHELF, 2, 2, S], [SHELF, 5, 2, S]), [shelf, other] = state.furniture.slice(-2).map(({ id }) => id)
    label(state, shelf, 'penne')
    label(state, other, 'penne')
    toDock(state, 0, 'penne', 24)
    standAt(state, 16, 9)
    must(state, restock(shelf, 1))
    pass(state, 12)
    assert.equal(ownerOf(state).gesture?.kind, 'put')
    return { state, shelf, other }
  }
  const sold = setUp()
  must(sold.state, { do: 'furniture.sell', furniture: sold.shelf, value: 0 })
  assert.deepEqual(story(sold.state).map((line) => line.split(' | ').slice(2).join(' ')), ['put 2.1 24', 'fine'])
  const moved = setUp(), start = moved.state.now
  must(moved.state, { do: 'furniture.move', furniture: moved.shelf, place: { ...at(8, 2), facing: S } })
  // da (2, 3) a (8, 3) sono sei caselle, e poi cinque minuti e mezzo da capo
  assert.deepEqual([story(moved.state), onShelves(moved.state, moved.shelf), moved.state.now - start], [['2.4 | 8,3 | put | 1.1 24', '7.9 | 8,3 | fine'], [['penne', 24]], 7_900])
  // spostato anche lui, ma sempre davanti a chi lavora: il gesto va avanti, come per un pacco (CO-64)
  const near = setUp(), { since, wake } = ownerOf(near.state)
  must(near.state, { do: 'furniture.move', furniture: near.shelf, place: { ...at(2, 2), facing: S } })
  assert.deepEqual([ownerOf(near.state).since, ownerOf(near.state).wake, ownerOf(near.state).gesture?.kind], [since, wake, 'put'])
})

test('ME-E15: il primo giorno, minuto per minuto: alle 09:50 le penne sono esposte, alle 10:09 le buste sono nella cassa', () => {
  const state = newShop()
  must(state, { do: 'furniture.buy', model: 'checkout-compact', place: { ...at(9, 9), facing: E }, cost: 60_000 })
  must(state, { do: 'furniture.buy', model: SHELF, place: { ...at(2, 2), facing: S }, cost: 15_000 })
  const [till, shelf] = state.furniture.slice(-2).map(({ id }) => id), lines = [{ product: 'penne', crates: 1 }, { product: 'paper-bags', crates: 1 }]
  must(state, { do: 'goods.order', lines, cost: 24 * 50 + 100 * 5 + 250 })
  const until = (minute: number): void => pass(state, minute - state.now / 1_000), clock = (hour: number, minute: number): number => hour * 60 + minute
  must(state, go(2, 3))
  until(clock(8, 0))
  must(state, work({ kind: 'build', furniture: shelf }))
  until(clock(8, 15))
  assert.equal(state.furniture.find(({ id }) => id === shelf)?.state, 'ready')
  label(state, shelf, 'penne')
  must(state, go(8, 9))
  until(clock(9, 0))
  assert.deepEqual([inLot(ownerOf(state).cell), atDock(state).slice(0, 2)], [[8, 9], [['penne', 24], ['paper-bags', 100]]], 'il camion è arrivato alle 09:00')
  must(state, work({ kind: 'build', furniture: till }))
  until(clock(9, 30))
  assert.equal(state.furniture.find(({ id }) => id === till)?.state, 'ready')
  // 14 caselle, 1 minuto, 20 caselle, 5 minuti e mezzo: 20,1 minuti; poi 21 caselle, 1 minuto, 19 caselle, 2 minuti e mezzo: 19,5
  assert.deepEqual(whole(state, restock(shelf, 1)), ['5.6 | 16,9 | take | d0 24', '14.6 | 2,3 | put | 2.1 24', '20.1 | 2,3 | fine'])
  assert.deepEqual([onShelves(state, shelf), Math.floor(state.now / 1_000)], [[['penne', 24]], clock(9, 50)])
  assert.deepEqual(whole(state, restock(till, 1)), ['8.4 | 18,8 | take | d1 100', '17 | 8,9 | put | 1.1 100', '19.5 | 8,9 | fine'])
  assert.deepEqual([onShelves(state, till), Math.floor(state.now / 1_000)], [[['paper-bags', 100]], clock(10, 9)])
})

test('le buste: si portano alla cassa un collo alla volta fino a 500, e ogni cassa è un ripiano per conto suo (ME-111, ME-112)', () => {
  const state = shopWith(['checkout-compact', 9, 9, E], ['checkout-compact', 9, 6, E]), [one, two] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, two, 1, 'paper-bags', 400)
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(state, crate, 'paper-bags', 100)
  const told = whole(state, restock(one, 1))
  assert.equal(told.filter((line) => line.includes('put')).length, 5)
  assert.deepEqual([onShelves(state, one), onShelves(state, two)], [[['paper-bags', 500]], [['paper-bags', 400]]])
  whole(state, restockProduct('paper-bags'))
  assert.deepEqual([onShelves(state, two), atDock(state).filter((spot) => spot !== null)], [[['paper-bags', 500]], []])
  assert.deepEqual(order(state, restock(one, 1)), { ok: false, why: { code: 'restock.full' } })
})

test('una cassa ancora da montare non prende le buste, anche se il suo cartellino ce l’ha già (CO-63, ME-112)', () => {
  const state = shopWith(), till = put(state, ['checkout-compact', 9, 9, E], 'parcel')
  toDock(state, 0, 'paper-bags', 100)
  assert.deepEqual(state.furniture.at(-1)!.shelves, [{ label: 'paper-bags', product: null, units: 0 }])
  assert.deepEqual(order(state, restockProduct('paper-bags')), { ok: false, why: { code: 'impossible' } })
  must(state, work({ kind: 'build', furniture: till }))
  story(state)
  whole(state, restockProduct('paper-bags'))
  assert.deepEqual(onShelves(state, till), [['paper-bags', 100]])
})

test('i ripiani di un incarico stanno in ordine e una volta sola, comunque li si scelga', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge] = state.furniture.slice(-2).map(({ id }) => id)
  toShelf(state, fridge, 7, 'butter', 5)
  toDock(state, 0, 'butter', 20)
  const works = [restock(fridge, 7, 2, 2, 1), takeBack(fridge, 7, 2, 2, 1)].map((command) => { instead(state, command); return state.tasks[0].work })
  assert.deepEqual(works, ['restock', 'takeBack'].map((kind) => ({ kind, furniture: fridge, shelves: [1, 2, 7] })))
})

test('perché non si può rifornire: il primo motivo della tabella di ME-102, e il comando non cambia niente', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [RACK, 16, 2, S]), [fridge, rack] = state.furniture.slice(-2).map(({ id }) => id), ghost = put(state, [SHELF, 8, 2, S], 'ghost'), parcel = put(state, [SHELF, 9, 2, S], 'parcel')
  const why = (command = restock(fridge, 1)): unknown => { const reply = order(state, command); return reply.ok ? null : reply.why }
  assert.deepEqual([why(restock(999, 1)), why(restock(rack, 1)), why(restock(fridge, 11)), why(restock(fridge, 0)), why(restock(fridge)), why(restock(fridge, 1))],
    [{ code: 'gone' }, ...Array.from({ length: 5 }, () => ({ code: 'impossible' }))], 'un modulo si riempie da solo; un ripiano che non c’è, o senza cartellino, non è una domanda')
  assert.deepEqual([ghost, parcel].map((id) => why(restock(id, 1))), [ghost, parcel].map((id, index) => ({ code: 'notReady', furniture: { id, model: SHELF, number: index + 1 } })))
  assert.deepEqual(why(restockProduct('fresh-milk')), { code: 'impossible' })
  label(state, fridge, 'fresh-milk', 'butter')
  assert.deepEqual(why(), { code: 'restock.nothing', product: 'fresh-milk' })
  // in viaggio: l'ora della prima consegna che ne ha; ciò che aspetta sul camion un'ora non ce l'ha più
  onTheWay(state, 300, [['fresh-milk', 24]])
  onTheWay(state, 120, [['butter', 20]])
  const first = onTheWay(state, 180, [['butter', 20], ['fresh-milk', 24]])
  assert.deepEqual([why(), why(restockProduct('fresh-milk'))], Array.from({ length: 2 }, () => ({ code: 'restock.nothing', product: 'fresh-milk', arrives: first.arrives })))
  // due prodotti che mancano: si dice quello del ripiano che verrebbe riempito per primo
  assert.deepEqual(why(restock(fridge, 1, 2)), { code: 'restock.nothing', product: 'fresh-milk', arrives: first.arrives })
  toShelf(state, fridge, 1, 'fresh-milk', 1)
  assert.deepEqual((why(restock(fridge, 1, 2)) as { product: string }).product, 'butter')
  toShelf(state, fridge, 1, 'fresh-milk', 7)
  assert.deepEqual(why(), { code: 'restock.full' })
  assert.deepEqual([state.tasks, ownerOf(state).goal], [[], null])
})

test('ME-102 e ME-35: se è rimasta tutta sul camion il motivo dice di fare posto, come l’avviso; anche se dell’altra arriva dopo', () => {
  const { state, shelf } = pantry('penne')
  soldBefore(state, 'penne')
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(state, crate, 'rice', 10)
  advance(state, onTheWay(state, 30, [['penne', 24]]).arrives)
  assert.equal(state.truck.doing, 'here')
  const aboard = { ok: false, why: { code: 'restock.aboard', product: 'penne' } }
  assert.deepEqual([order(state, restock(shelf, 1)), order(state, restockProduct('penne'))], [aboard, aboard])
  onTheWay(state, 30, [['penne', 24]])
  assert.deepEqual(order(state, restock(shelf, 1)), aboard)
  assert.deepEqual((readPage(state, { page: 'notices' }) as NoticesPage).notices.find(({ code }) => code === 'product.missing')?.data, { then: 'aboard' })
  assert.equal(sayReason({ code: 'restock.aboard', product: 'penne' }, 'it'), 'Penne: la merce è ancora sul camion, fai posto e scende')
})

test('se allo scarico, o al ripiano, non si arriva, non parte; se la strada si chiude smette (PA-38)', () => {
  const { state, shelf } = pantry('penne', 24)
  // chiuso in un angolo fra due arredi, da cui una posa vera non lo lascerebbe
  put(state, [SHELF, 13, 9, W])
  put(state, [SHELF, 12, 10, N])
  put(state, [SHELF, 13, 11, W])
  put(state, [SHELF, 12, 11, N])
  ownerOf(state).cell = cellNumber(at(13, 10))
  assert.deepEqual(apply(state, restock(shelf, 1)), { ok: false, why: { code: 'walk.noWay' } })
  // il ripiano si chiude mentre ci sta andando: l'incarico finisce, e la merce gli resta in mano
  const closing = pantry('penne', 24)
  must(closing.state, restock(closing.shelf, 1))
  pass(closing.state, 5)
  put(closing.state, [SHELF, 3, 2, S])
  put(closing.state, [SHELF, 2, 3, E])
  assert.deepEqual([closing.state.tasks, ownerOf(closing.state).goal, inHand(closing.state)], [[], null, ['24 penne d0']])
  assert.deepEqual(apply(closing.state, restock(closing.shelf, 1)), { ok: false, why: { code: 'walk.noWay' } })
})

/** Un negozio con due frighi, uno scaffale e del magazzino, e un pomeriggio di lavoro in cui cambia di tutto. */
function busyAfternoon(): { readonly state: State; readonly steps: readonly (readonly [step: number, act: (state: State) => void])[] } {
  const state = shopWith([FRIDGE, 4, 2, S], [FRIDGE, 7, 2, S], [LARGE, 10, 2, S], [RACK, 15, 2, S], [COLD, 17, 2, S]), [one, two, large, rack, cold] = state.furniture.slice(-5).map(({ id }) => id)
  label(state, one, 'fresh-milk', 'fresh-milk', 'butter', 'yogurt', null, 'fresh-milk')
  label(state, two, 'fresh-milk', 'cream')
  toShelf(state, two, 2, 'butter', 15)
  label(state, two, 'fresh-milk', 'cream')
  label(state, large, 'penne')
  toShelf(state, rack, 1, 'penne', 60)
  toShelf(state, cold, 1, 'fresh-milk', 40)
  toDock(state, 0, 'fresh-milk', 9)
  toDock(state, 2, 'cream', 16)
  toDock(state, 3, 'butter', 20)
  const act = (command: Command) => (now: State): void => { must(now, command) }
  return { state, steps: [
    [0, act(restockProduct('fresh-milk'))], [160, act({ do: 'owner.stop' })], [190, act(restock(two, 1, 2))], [430, act({ do: 'furniture.move', furniture: two, place: { ...at(8, 6), facing: N } })],
    [600, act(restock(large, 1))], [700, act({ do: 'furniture.sell', furniture: rack, value: 0 })], [820, (now) => { must(now, assign(large, [1], 'rice')) }],
    [900, act(restock(one, 1, 2, 3, 4, 5, 6))], [1_100, act(go(3, 5))], [1_130, act(restock(one, 6, 3))],
  ] }
}
const AFTERNOON = 1_600

test('una vista che segue i messaggi vede rifornire come chi arriva adesso', () => {
  const { state, steps } = busyAfternoon(), viewer = new Viewer(state)
  for (let step = 0; step < AFTERNOON; step++) {
    for (const [when, act] of steps) if (when === step) act(state)
    advance(state, state.now + 100)
    viewer.next()
    if (step % 5 === 0) viewer.same()
    if (step % 10 === 0) sound(state)
  }
  assert.deepEqual([state.tasks, inHand(state)], [[], []])
})

test('salvando a metà di un rifornimento e riaprendo si continua uguale (PA-94, PA-95)', () => {
  const play = (stopEvery: number): State => {
    const { state: start, steps } = busyAfternoon()
    let state = start
    for (let step = 0; step < AFTERNOON; step++) {
      for (const [when, act] of steps) if (when === step) act(state)
      advance(state, state.now + 100)
      if (stopEvery > 0 && step % stopEvery === 0) state = unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
    }
    sound(state)
    return state
  }
  const never = fingerprint(play(0))
  for (const every of [1, 7, 50]) assert.equal(fingerprint(play(every)), never, `riaperta ogni ${every} passi`)
})

test('alla vista: prende e posa un collo, sistema un ripiano, toglie la merce vecchia; di ogni gesto quale posto e quanti pezzi (ME-51, ME-63)', () => {
  const state = shopWith([FRIDGE, 4, 2, S], [COLD, 17, 2, S]), [fridge, cold] = state.furniture.slice(-2).map(({ id }) => id), names = new Map([[NONE, 'niente']])
  for (const [id, name] of [[fridge, 'frigo'], [cold, 'cella']] as const) names.set(beside(state).furniture.of(id), name)
  toShelf(state, fridge, 1, 'butter', 10)
  toShelf(state, fridge, 2, 'butter', 7)
  label(state, fridge, 'yogurt', 'yogurt')
  toDock(state, 0, 'yogurt', 5)
  toDock(state, 3, 'yogurt', 12)
  standAt(state, 16, 9)
  takeFrame(state)
  must(state, restock(fridge, 1, 2))
  const said: unknown[] = []
  while (state.tasks.length > 0) {
    advance(state, state.now + 100)
    for (const { action, puts, furniture, shelf, units, start, end } of readSegments(takeFrame(state))) {
      if (action !== ACTION.walk && action !== ACTION.idle) said.push([action !== ACTION.crate ? 'sistema' : puts ? 'posa' : 'prende', names.get(furniture), shelf, units, Math.round((end - start) * 1_000)])
    }
  }
  assert.deepEqual(said, [
    ['prende', 'frigo', 2, 7, 4_000],          // i due ripiani, dietro due ante: un minuto più uno e mezzo per ognuna. Si dice il primo
    ['posa', 'cella', 1, 17, 1_000],
    ['prende', 'niente', 1, 5, 1_000],         // due posti dello scarico, il primo e il quarto: una fermata per ognuno (ME-104)
    ['prende', 'niente', 4, 12, 1_000],
    ['sistema', 'frigo', 2, 17, 4_000],        // mezzo minuto, due per 8,5 di ingombro, uno e mezzo per l'anta
  ])
})
