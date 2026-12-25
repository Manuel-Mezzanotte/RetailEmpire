import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, takeFrame, type State } from '../../src/rules'
import type { CatalogId, Facing } from '../../src/shared/basics'
import { ACTION, readSegments } from '../../src/shared/frame'
import { ownerOf } from '../../src/rules/people/owner'
import { moveUnits, type Where } from '../../src/rules/goods/move'
import { addFurniture } from '../../src/rules/plan/furniture'
import { newId } from '../../src/rules/state'
import { dayOf } from '../../src/rules/time/clock'
import { planChanged } from '../../src/rules/walk/walk'
import { at, go, inLot, newShop, order, pass } from './shop'

const cellOf = (state: State) => inLot(ownerOf(state).cell)
const still = (state: State) => ownerOf(state).from === null && ownerOf(state).goal === null
const put = (state: State, model: CatalogId, col: number, row: number, facing: Facing = 2) => addFurniture(state, { model, place: { ...at(col, row), facing }, paid: 0, state: 'ready' })
/** Cammina finché non si ferma, un passo delle regole alla volta; dice quanti minuti ci ha messo e da dove è passato. */
function walk(state: State): { minutes: number; cells: [number, number][] } {
  const start = state.now, cells: [number, number][] = []
  while (!still(state)) {
    advance(state, state.now + 100)
    const [col, row] = cellOf(state), last = cells.at(-1)
    if (last?.[0] !== col || last[1] !== row) cells.push([col, row])
    assert.ok(state.now - start < 600_000, 'non arriva mai')
  }
  return { minutes: (state.now - start) / 1_000, cells }
}

// Che il giorno 1 sia lunedì, e il primo di primavera, lo dice il calendario (PA-49…52): il codice va davanti quando c'è anche lui.
test('il proprietario comincia in (11, 11) girato verso nord, il giorno 1 alle 07:00 (PA-28), con il gioco in pausa (PA-48)', () => {
  const state = newShop()
  assert.equal(dayOf(state.now), 1)
  assert.deepEqual(cellOf(state), [11, 11])
  assert.equal(ownerOf(state).facing, 0)
  assert.equal(state.now, 7 * 60_000)
  assert.equal(takeFrame(state).paused, true)
})

test('PA-37 e PA-E9: da (11, 11) a (2, 3) sono 17 passi da 0,4 minuti, in tutto 6,8', () => {
  const state = newShop()
  assert.deepEqual(order(state, go(2, 3)), { ok: true })
  const { minutes, cells } = walk(state)
  assert.equal(minutes, 6.8)
  assert.deepEqual(cells.at(-1), [2, 3])
  const walks = readSegments(takeFrame(state)).filter((segment) => segment.action === ACTION.walk)
  assert.equal(walks.length, 17)
  assert.ok(walks.every(({ start, end }) => Math.abs(end - start - 0.4) < 1e-6), 'ogni passo dura 0,4 secondi veri')
})

test('PA-37: in un minuto fa due caselle e mezza, in due minuti cinque', () => {
  const state = newShop()
  order(state, go(11, 2))
  pass(state, 1)
  // due passi finiti, il terzo a metà: la casella d'arrivo è già sua
  assert.deepEqual([cellOf(state), ownerOf(state).from === null], [[11, 8], false])
  pass(state, 1)
  assert.deepEqual(cellOf(state), [11, 5])
})

test('un clic nuovo cambia la meta; il passo cominciato si finisce (PA-31)', () => {
  const state = newShop()
  order(state, go(11, 2))
  pass(state, 0.5)
  assert.deepEqual(cellOf(state), [11, 9], 'è a metà del secondo passo')
  order(state, go(13, 9))
  assert.deepEqual(cellOf(state), [11, 9])
  const { minutes, cells } = walk(state)
  assert.deepEqual(cells.at(-1), [13, 9])
  // 0,3 minuti per finire il passo, poi due caselle a est
  assert.equal(minutes, 1.1)
})

test('con un clic nuovo riparte come da fermo: com’era girato non conta più, e a parità di curve va prima a nord (PA-116)', () => {
  const state = newShop()
  order(state, go(2, 9))
  walk(state)
  order(state, go(8, 9))
  pass(state, 1)
  assert.deepEqual(cellOf(state), [5, 9], 'va verso est')
  // tre caselle a est e tre a nord: continuando dritto farebbe una curva sola, ma partendo da fermo sono pari
  order(state, go(8, 6))
  assert.deepEqual(walk(state).cells.slice(1), [[5, 8], [5, 7], [5, 6], [6, 6], [7, 6], [8, 6]])
})

test('«Fermati» lo ferma alla fine del passo; da fermo non fa niente (PA-31)', () => {
  const state = newShop()
  order(state, go(11, 2))
  pass(state, 0.5)
  assert.deepEqual(order(state, { do: 'owner.stop' }), { ok: true })
  assert.equal(walk(state).minutes, 0.3)
  assert.deepEqual(cellOf(state), [11, 9])
  assert.deepEqual(order(state, { do: 'owner.stop' }), { ok: true })
  pass(state, 5)
  assert.deepEqual(cellOf(state), [11, 9])
})

test('cliccando dov’è già resta lì; e se stava andando via, torna fermo (PA-31)', () => {
  const state = newShop()
  assert.deepEqual(order(state, go(11, 11)), { ok: true })
  assert.ok(still(state))
  order(state, go(2, 3))
  order(state, go(11, 11))
  pass(state, 3)
  assert.deepEqual(cellOf(state), [11, 11])
})

test('va dappertutto: nel retro, allo scarico, e fuori fino alla strada (PA-31)', () => {
  for (const [col, row] of [[17, 4], [16, 9], [14, 18], [22, 15], [1, 1]]) {
    const state = newShop()
    order(state, go(col, row))
    assert.deepEqual(walk(state).cells.at(-1), [col, row])
  }
})

test('se non si arriva non parte, e il comando è rifiutato con il suo motivo (PA-38)', () => {
  const state = newShop()
  // (2, 2) chiusa fra due muri e due scaffali: è libera, ma non ci si arriva (CO-125)
  put(state, 'wall-shelf-small', 3, 2)
  put(state, 'wall-shelf-small', 2, 3, 1)
  assert.deepEqual(order(state, go(2, 2)), { ok: false, why: { code: 'walk.noWay' } })
  pass(state, 2)
  assert.deepEqual(cellOf(state), [11, 11])
})

test('con la merce in mano dall’ingresso dei clienti non passa: se resta solo quella via, non parte (CO-12, PA-38)', () => {
  const state = newShop()
  // la porta del retro chiusa: la posa non lo permette, e quindi qui i controlli non girano
  for (const row of [3, 4]) put(state, 'wall-shelf-small', 13, row)
  assert.deepEqual(apply(state, go(16, 4)), { ok: true }, 'a mani vuote fa il giro da fuori')
  apply(state, { do: 'owner.stop' })
  takeMilk(state)
  assert.deepEqual(apply(state, go(16, 4)), { ok: false, why: { code: 'walk.noWay' } })
})

test('se la strada si chiude ne cerca un’altra; se non c’è, si ferma (PA-38)', () => {
  const state = newShop()
  // un muro di scaffali nella riga 6, con due varchi: in colonna 5 e in colonna 11
  for (const col of [2, 3, 4, 6, 7, 8, 9, 10, 12, 13]) put(state, 'wall-shelf-small', col, 6)
  order(state, go(8, 3))
  pass(state, 0.8)
  put(state, 'wall-shelf-small', 11, 6)
  const { cells } = walk(state)
  assert.ok(cells.some(([col, row]) => col === 5 && row === 6), 'passa dall’altro varco')
  assert.deepEqual(cells.at(-1), [8, 3])
  // va nell'angolo, e mentre arriva l'angolo si chiude: resta di qua
  put(state, 'wall-shelf-small', 2, 3, 1)
  order(state, go(2, 2))
  pass(state, 0.8)
  put(state, 'wall-shelf-small', 3, 2)
  assert.ok(walk(state).cells.every(([col]) => col > 3))
  assert.ok(still(state))
})

test('su una casella occupata va alla libera più vicina della stessa stanza (SC-38)', () => {
  const state = newShop()
  put(state, 'wall-shelf-large', 6, 2)
  order(state, go(6, 2))
  walk(state)
  assert.deepEqual(cellOf(state), [6, 3], 'davanti e non a (5, 2): a parità di distanza la strada più corta')
  // contro il muro sud, e il proprietario è sul marciapiede, proprio lì dietro: è a un passo, ma è fuori
  put(state, 'wall-shelf-small', 6, 11, 0)
  order(state, go(6, 12))
  walk(state)
  assert.deepEqual(cellOf(state), [6, 12])
  order(state, go(6, 11))
  walk(state)
  assert.deepEqual(cellOf(state), [7, 11], 'entra dalla porta e si ferma alla prima delle tre')
})

test('chi clicca sulla strada, su un terreno non suo o su un collo va lì accanto (SC-38)', () => {
  const near = (col: number, row: number) => { const state = newShop(); order(state, go(col, row)); walk(state); return cellOf(state) }
  // la strada comincia dalla riga 87 dell'isolato, cioè dalla 21 del lotto: il marciapiede pubblico finisce alla 20
  assert.deepEqual(near(14, 25), [14, 20])
  // un terreno non comprato a est del lotto
  assert.deepEqual(near(30, 5), [24, 5])
  // il posto del collo in mezzo, nella riga sotto: la casella libera più vicina dello scarico è quella a sud
  assert.deepEqual(near(18, 10), [18, 11])
  // un posto auto: la casella a piedi più vicina è il marciapiede
  assert.deepEqual(near(3, 14), [3, 13])
})

test('un comando senza senso si rifiuta, e non cambia niente', () => {
  const state = newShop()
  for (const to of [{ col: 60.5, row: 77, floor: 0 }, { col: 60, row: 77, floor: 1 }, { col: 60, row: 77, floor: -1 }, { col: Number.NaN, row: 77, floor: 0 }, { col: Infinity, row: 1, floor: 0 }]) {
    assert.deepEqual(order(state, { do: 'owner.go', to }), { ok: false, why: { code: 'impossible' } })
  }
  assert.ok(still(state))
})

test('PA-43 e PA-44: un ordine dato in pausa vale, ma il primo passo comincia quando il tempo riparte', () => {
  const state = newShop()
  order(state, { do: 'time.pause', on: true })
  order(state, go(11, 5))
  // il tempo non passa: `advance` fino ad adesso non fa suonare nessuna sveglia
  advance(state, state.now)
  assert.equal(ownerOf(state).from, null)
  assert.deepEqual(cellOf(state), [11, 11])
  // in pausa si può anche cambiare idea: conta l'ultimo ordine
  order(state, go(8, 11))
  order(state, { do: 'time.pause', on: false })
  assert.deepEqual(walk(state).cells.at(-1), [8, 11])
})

test('la strada disegnata è quella che poi si cammina, e cambia solo quando cambia davvero (AS-88)', () => {
  const state = newShop()
  takeFrame(state)
  order(state, go(2, 3))
  const [first, ...others] = paths(state)
  assert.equal(others.length, 0)
  assert.equal(first.length, 17)
  const { cells } = walk(state)
  assert.deepEqual(cells.slice(-17), first)
  assert.deepEqual(paths(state), [[]], 'mentre cammina non si rimanda; quando arriva è vuota')
  // la pianta cambia e la strada no: si rimanda lo stesso, perché potrebbe essere un'altra
  order(state, go(2, 9))
  takeFrame(state)
  planChanged(state)
  assert.equal(paths(state).length, 1)
})

/** Un litro di latte arriva allo scarico e il proprietario ce l'ha in mano. */
function takeMilk(state: State): void {
  const order = newId(state), move = (from: Where, to: Where) => moveUnits(state, { product: 'fresh-milk', units: 1, from, to })
  state.orders.push({ id: order, goods: [] })
  move({ at: 'supplier' }, { at: 'inTransit', order })
  move({ at: 'inTransit', order }, { at: 'atDock', crate: 0 })
  move({ at: 'atDock', crate: 0 }, { at: 'carried', person: ownerOf(state).id })
}

test('con la merce in mano il proprietario non passa dall’ingresso: fa il giro dal retro, allo stesso passo (CO-12, PA-37)', () => {
  const state = newShop()
  order(state, go(11, 12))
  assert.equal(walk(state).minutes, 0.4, 'a mani vuote è un passo')
  takeMilk(state)
  order(state, go(11, 11))
  const { minutes, cells } = walk(state)
  assert.equal(minutes, 10, '25 passi da 0,4 minuti')
  for (const door of [[16, 6], [13, 4]]) assert.ok(cells.some((cell) => cell.join() === door.join()), `non passa da (${door})`)
  assert.deepEqual(cells.at(-1), [11, 11])
})

test('se la merce gli arriva in mano mentre cammina, la strada disegnata cambia subito (CO-12, AS-88)', () => {
  const state = newShop()
  order(state, go(11, 13))
  assert.deepEqual(paths(state), [[[11, 12], [11, 13]]])
  takeMilk(state)
  const [road, ...others] = paths(state)
  assert.equal(others.length, 0)
  assert.equal(road.length, 26, '25 passi fin davanti all’ingresso, e uno')
  assert.deepEqual(walk(state).cells.slice(-26), road)
  // un altro litro in mano non cambia niente
  order(state, go(11, 14))
  takeFrame(state)
  takeMilk(state)
  assert.deepEqual(paths(state), [])
})
const paths = (state: State) => takeFrame(state).changes.flatMap((change) => (change.is === 'path' ? [Array.from(change.cells, inLot)] : []))
