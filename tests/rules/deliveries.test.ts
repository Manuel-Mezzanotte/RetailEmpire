// La merce che arriva (docs/progetto/3-merce.md, ME-33…46) e il camion che la porta (docs/tecnica/negozio-3d.md, 4.5).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getProduct, holds } from '../../src/catalog'
import { advance, fingerprint, takeFrame, type State } from '../../src/rules'
import { countUnits } from '../../src/rules/goods/count'
import { send } from '../../src/rules/goods/deliveries'
import { boardAfterArrivals, neededAt } from '../../src/rules/goods/incoming'
import { moveUnits } from '../../src/rules/goods/move'
import { billOf, planOrder } from '../../src/rules/goods/order'
import { boardOf, settle } from '../../src/rules/goods/stow'
import { ownerOf } from '../../src/rules/people/owner'
import { getById } from '../../src/rules/state'
import type { CatalogId, Id } from '../../src/shared/basics'
import { ACTION, TRUCK, readSegments } from '../../src/shared/frame'
import { put, S, shopWith, type Piece } from './placing'
import { go, must, newShop, pass, sound } from './shop'
import { atDock, onShelves, onTheWay, toDock, toShelf } from './stock'
import { Viewer } from './viewer'

type Goods = readonly [product: CatalogId, crates: number]
/** Ordina, e dà l'ora di arrivo. */
function buy(state: State, ...goods: readonly Goods[]): number {
  const lines = goods.map(([product, crates]) => ({ product, crates }))
  must(state, { do: 'goods.order', lines, cost: billOf(lines).total })
  return state.deliveries.at(-1)!.arrives
}
const label = (state: State, rack: Id, ...products: readonly (CatalogId | null)[]): void =>
  products.forEach((product, index) => { getById(state.furniture, rack, 'lo scaffale').shelves[index].label = product })
/** Porta avanti fino a un certo minuto della giornata, scritto come «09:00». */
const until = (state: State, clock: string): void => {
  const [hour, minute] = clock.split(':').map(Number), today = Math.floor(state.now / 1_440_000) * 1_440_000, then = today + (hour * 60 + minute) * 1_000
  pass(state, (then - state.now + (then < state.now ? 1_440_000 : 0)) / 1_000)
}
const rack = 'storage-rack-small'

test('ME-34: una consegna arriva al minuto scritto, anche di notte e a negozio chiuso', () => {
  const state = newShop()
  advance(state, 420_000 + 30_400)                    // le 07:30 e 24 secondi
  assert.equal(buy(state, ['rice', 1]), 570_000, 'le 09:30: a minuti interi, com’è scritto')
  advance(state, 569_900)
  assert.deepEqual([atDock(state)[0], state.deliveries.length], [null, 1])
  advance(state, 570_000)
  assert.deepEqual([atDock(state)[0], state.deliveries.length], [['rice', 10], 0])
  until(state, '23:15')
  assert.equal(buy(state, ['salt', 1]), 1_440_000 + 75_000, 'l’una e un quarto del giorno dopo')
  advance(state, 1_440_000 + 75_000)
  assert.deepEqual(atDock(state)[1], ['salt', 20])
  assert.equal(state.shop.state, 'closed')
})

test('ME-34: saltando la notte in un colpo solo arriva tutto lo stesso, e la partita è uguale a quella passata minuto per minuto', () => {
  const play = (steps: number): State => {
    const state = shopWith([rack, 16, 2, S])
    buy(state, ['rice', 2], ['fresh-milk', 1])
    advance(state, state.now + 60_000)
    buy(state, ['penne', 3])
    for (let step = 1; step <= steps; step++) advance(state, 480_000 + (720_000 / steps) * step)
    sound(state)
    return state
  }
  const [once, slowly] = [play(1), play(7_200)]
  assert.equal(fingerprint(once), fingerprint(slowly))
  assert.deepEqual([onShelves(once, once.furniture.at(-1)!.id), atDock(once)[0]], [[['penne', 72], ['rice', 20]], ['fresh-milk', 24]])
  assert.equal(once.truck.doing, 'away')
})

test('ME-E5: sette colli di spaghetti in due scaffali con posto per quattro: gli altri tre restano allo scarico', () => {
  const state = shopWith([rack, 15, 2, S], [rack, 17, 2, S]), [one, two] = state.furniture.slice(-2).map(({ id }) => id)
  // dieci colli da 20 per scaffale, in due moduli
  assert.equal(holds(getFurniture(rack), getProduct('spaghetti')) * 2, 200)
  for (const id of [one, two]) { label(state, id, 'spaghetti', 'spaghetti'); toShelf(state, id, 1, 'spaghetti', 60); toShelf(state, id, 2, 'spaghetti', 100) }
  advance(state, buy(state, ['spaghetti', 7]))
  const full = ['spaghetti', 100]
  assert.deepEqual([onShelves(state, one), onShelves(state, two)], [[full, full], [full, full]], 'due scaffali a 10 su 10')
  assert.deepEqual(atDock(state), [['spaghetti', 20], ['spaghetti', 20], ['spaghetti', 20], null, null, null], 'tre posti su sei')
  sound(state)
})

/** Riempie lo scarico di penne, tranne gli ultimi due posti, e fa arrivare del riso e del sale: uno di riso e quello di sale non ci stanno. */
function overfull(...pieces: readonly Piece[]): State {
  const state = shopWith(...pieces)
  for (const crate of [0, 1, 2, 3]) toDock(state, crate, 'penne', 24)
  advance(state, onTheWay(state, 30, [['rice', 30], ['salt', 20]]).arrives)
  sound(state)
  return state
}
const PENNE = ['penne', 24], RICE = ['rice', 10], SALT = ['salt', 20]

test('ME-35: ciò che non trova posto resta sul camion, conta ancora come in viaggio, e scende appena si libera un posto', () => {
  const state = overfull(['wall-shelf-large', 2, 2, S]), [held] = state.deliveries, shelf = state.furniture.at(-1)!.id
  assert.deepEqual(atDock(state), [PENNE, PENNE, PENNE, PENNE, RICE, RICE])
  assert.deepEqual([held.goods, countUnits(state)], [[{ product: 'rice', units: 10 }, { product: 'salt', units: 20 }], 146])
  pass(state, 200)
  assert.deepEqual([state.truck.doing, state.deliveries.length], ['here', 1], 'il camion aspetta quanto serve')
  // le penne di un posto vanno su uno scaffale in sala mentre il proprietario cammina: nel gioco i pezzi si muovono così, quando suona la
  // sveglia di qualcuno. Finché le ha in mano quel posto è ancora loro (ME-07)
  label(state, shelf, 'penne')
  const hands = { at: 'carried', person: ownerOf(state).id } as const
  const bring = (crate: number): void => {
    const before = structuredClone(held.goods), spot = { at: 'atDock', crate } as const
    for (const [from, to] of [[spot, hands], [hands, { at: 'onShelf', furniture: shelf, shelf: 1 }]] as const) {
      if (from === hands) assert.deepEqual([atDock(state)[crate], held.goods], [null, before], 'le ha in mano')
      moveUnits(state, { product: 'penne', units: 24, from, to })
      advance(state, state.now + 400)
      sound(state)
    }
  }
  must(state, go(3, 4))
  bring(1)
  assert.deepEqual([atDock(state)[1], held.goods], [RICE, [{ product: 'salt', units: 20 }]], 'prima il riso, che era il primo')
  bring(3)
  assert.deepEqual([atDock(state)[3], state.deliveries], [SALT, []])
  // dopo l'ultimo collo il camion resta ancora un momento, e se ne va
  pass(state, 9)
  assert.equal(state.truck.doing, 'here')
  pass(state, 1)
  assert.equal(state.truck.doing, 'leaving')
})

test('ME-35: un posto si libera anche montando uno scaffale in magazzino', () => {
  const state = overfull(), parcel = put(state, [rack, 16, 2, S], 'parcel')
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: parcel } })
  while (getById(state.furniture, parcel, 'lo scaffale').state === 'parcel') pass(state, 1)
  assert.deepEqual([onShelves(state, parcel), state.deliveries], [[SALT, RICE], []])
  assert.deepEqual(atDock(state), [PENNE, PENNE, PENNE, PENNE, RICE, RICE], 'ciò che era già allo scarico non si muove (ME-46)')
})

test('ME-35: ci riprova anche dopo una mossa del giocatore, che può liberare un posto senza muovere niente', () => {
  const state = shopWith([rack, 16, 2, S]), id = state.furniture.at(-1)!.id
  label(state, id, 'flour', 'flour')
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(state, crate, 'penne', 24)
  advance(state, onTheWay(state, 30, [['rice', 10]]).arrives)
  assert.equal(state.deliveries.length, 1)
  // togliere il prodotto a un modulo vuoto lo rende libero (ME-39): qui a mano, e poi una mossa qualsiasi
  getById(state.furniture, id, 'lo scaffale').shelves[0].label = null
  must(state, { do: 'owner.stop' })
  assert.deepEqual([onShelves(state, id), state.deliveries], [[RICE, null], []])
})

test('ME-36: la merce entra un prodotto alla volta, nell’ordine del carrello; nello stesso minuto, prima l’ordine più vecchio', () => {
  const arrived = (...orders: readonly (readonly Goods[])[]): unknown[] => {
    const state = shopWith([rack, 16, 2, S]), seen = (board: ReturnType<typeof boardOf>) => board.map(({ to, product, units }) => [to, product, units])
    for (const goods of orders) { buy(state, ...goods); advance(state, state.now + 100) }
    const before = seen(boardAfterArrivals(state))
    advance(state, 540_000)
    sound(state)
    assert.deepEqual(seen(boardOf(state)), before, 'il conto fatto prima dice già dove finisce ogni pezzo (ME-31)')
    return [onShelves(state, state.furniture.at(-1)!.id), atDock(state)[0]]
  }
  // il primo prende il modulo in basso, che è il secondo; il terzo resta fuori
  assert.deepEqual(arrived([['rice', 1], ['salt', 1], ['penne', 1]]), [[SALT, RICE], PENNE])
  assert.deepEqual(arrived([['penne', 1], ['salt', 1], ['rice', 1]]), [[SALT, PENNE], RICE])
  assert.deepEqual(arrived([['penne', 1]], [['rice', 1], ['salt', 1]]), [[RICE, PENNE], SALT])
})

test('ME-40: nei moduli assegnati, poi in quelli liberi che ne hanno già, poi in quelli vuoti, e alla fine allo scarico', () => {
  const state = shopWith([rack, 15, 2, S], [rack, 17, 2, S], [rack, 19, 2, S]), [one, two, three] = state.furniture.slice(-3).map(({ id }) => id)
  label(state, three, 'rice')
  label(state, one, 'salt')
  toShelf(state, two, 1, 'rice', 90)
  toShelf(state, two, 2, 'penne', 1)
  const where = (): unknown[] => [one, two, three].map((id) => onShelves(state, id))
  advance(state, buy(state, ['rice', 10]))
  assert.deepEqual(where(), [[null, null], [['rice', 90], ['penne', 1]], [['rice', 100], null]], 'il modulo assegnato, anche se è dell’ultimo scaffale')
  advance(state, buy(state, ['rice', 1]))
  assert.deepEqual(where()[1], [['rice', 100], ['penne', 1]], 'quello che ne ha già')
  advance(state, buy(state, ['rice', 10]))
  assert.deepEqual(where()[0], [null, ['rice', 100]], 'quello vuoto dello scaffale comprato prima: l’altro modulo è del sale')
  advance(state, buy(state, ['rice', 11]))
  assert.deepEqual([where()[2], atDock(state)[0]], [[['rice', 100], ['rice', 100]], RICE])
  sound(state)
})

test('ME-41: un collo si divide fra due moduli, e fra magazzino e scarico', () => {
  const state = shopWith([rack, 16, 2, S]), id = state.furniture.at(-1)!.id
  toShelf(state, id, 1, 'penne', 95)
  toShelf(state, id, 2, 'penne', 90)
  // quindici pezzi in magazzino e nove allo scarico: è un collo che si vede allo scarico
  const { stockroom, dock } = planOrder(state, [{ product: 'penne', crates: 1 }])
  assert.deepEqual([stockroom, dock], [0, 1])
  advance(state, buy(state, ['penne', 1]))
  assert.deepEqual([onShelves(state, id), atDock(state)[0]], [[['penne', 100], ['penne', 100]], ['penne', 9]])
})

test('ME-43: allo scarico un posto tiene un prodotto solo, al massimo un collo: trenta bottiglie di latte sono 24 e 6', () => {
  const state = newShop()
  toDock(state, 0, 'rice', 1)
  advance(state, onTheWay(state, 20, [['fresh-milk', 30]]).arrives)
  assert.deepEqual(atDock(state), [['rice', 1], ['fresh-milk', 24], ['fresh-milk', 6], null, null, null])
  advance(state, onTheWay(state, 10, [['fresh-milk', 20]]).arrives)
  assert.deepEqual(atDock(state).slice(1, 4), [['fresh-milk', 24], ['fresh-milk', 24], ['fresh-milk', 2]], 'i pezzi sfusi si riuniscono')
})

test('ME-45: senza un arredo da deposito tutta la merce resta allo scarico', () => {
  // un armadio frigo da montare non conta, e uno scaffale in sala non è un magazzino
  const state = shopWith(['wall-shelf-small', 2, 2, S])
  put(state, ['cold-storage-rack', 16, 2, S], 'parcel')
  advance(state, buy(state, ['rice', 2], ['fresh-milk', 1]))
  assert.deepEqual(atDock(state), [RICE, RICE, ['fresh-milk', 24], null, null, null])
})

test('ME-46: dallo scarico la merce non si muove da sola, nemmeno se in magazzino adesso c’è posto', () => {
  const state = newShop()
  advance(state, buy(state, ['rice', 2]))
  put(state, [rack, 16, 2, S])
  pass(state, 60)
  advance(state, buy(state, ['rice', 1]))
  assert.deepEqual([onShelves(state, state.furniture.at(-1)!.id), atDock(state).slice(0, 2)], [[null, RICE], [RICE, RICE]], 'entra solo quella che arriva')
})

test('il posto della merce in viaggio è già occupato: per tutto il resto si conta quello che resterebbe (ME-33)', () => {
  const state = shopWith([rack, 16, 2, S]), id = state.furniture.at(-1)!.id
  onTheWay(state, 60, [['penne', 100]])
  const room = (product: CatalogId, units: number): number => settle(boardAfterArrivals(state), [{ product, units, from: { at: 'supplier' } }]).left
  // un modulo è già delle penne: restano l'altro e i sei posti dello scarico
  assert.deepEqual([room('rice', 160), room('rice', 161)], [0, 1])
  assert.deepEqual(onShelves(state, id), [null, null], 'è solo un conto')
  // si conta nell'ordine in cui arriva, non in quello in cui si è ordinata: i divani ci mettono otto ore, il riso due
  const later = shopWith([rack, 16, 2, S])
  send(later, 1, [{ product: 'sofas', crates: 2 }])
  send(later, 2, [{ product: 'rice', crates: 20 }])
  assert.deepEqual(boardAfterArrivals(later).slice(0, 4).map(({ product }) => product), ['rice', 'rice', 'sofas', 'sofas'])
})

test('non si toglie il posto alla merce in viaggio: si dice per quale consegna serve (ME-33)', () => {
  const state = shopWith([rack, 15, 2, S], [rack, 17, 2, S]), [one, two] = state.furniture.slice(-2).map(({ id }) => id)
  const first = onTheWay(state, 60, [['rice', 100]]), second = onTheWay(state, 120, [['penne', 200]])
  assert.equal(neededAt(state, boardOf(state)), null)
  // senza uno scaffale il riso ne ha ancora uno, e delle penne ce ne stanno 100 in un modulo e 100 allo scarico
  assert.equal(neededAt(state, boardOf(state, one)), null)
  for (const crate of [0, 1]) toDock(state, crate, 'salt', 20)
  assert.equal(neededAt(state, boardOf(state, one)), second.arrives, 'adesso allo scarico restano quattro posti, da 24')
  // con i moduli di quello che resta dati a un altro prodotto, il riso non entra più in magazzino, e ne avanza già alla prima
  label(state, two, 'flour', 'flour')
  assert.equal(neededAt(state, boardOf(state, one)), first.arrives)
})

test('ciò che è già fermo sul camion non vieta niente: un posto non glielo si può togliere, non ce l’ha (ME-33, ME-35)', () => {
  const state = overfull([rack, 16, 2, S]), id = state.furniture.at(-1)!.id
  label(state, id, 'flour', 'flour')
  const stuck = onTheWay(state, 10, [['sugar', 120]])
  advance(state, stuck.arrives)
  assert.equal(stuck.wake, null, 'è arrivata, e aspetta')
  assert.equal(neededAt(state, boardOf(state, id)), null)
})

/** Che cosa vede la vista del camion da adesso a un certo minuto: ogni tratto e ogni partenza, con le ore della giornata. */
function seen(state: State, until: number): string[] {
  const said: string[] = [], clock = (at: number): string => new Date(Math.round(at * 60_000)).toISOString().slice(11, 16)
  takeFrame(state)
  while (state.now < until) {
    advance(state, state.now + 100)
    const message = takeFrame(state)
    for (const { who, action, fromX, fromZ, toX, toZ, start, end } of readSegments(message)) {
      if (who !== TRUCK) continue
      const from = message.now / 1_000 + start, to = message.now / 1_000 + end, name = action === ACTION.drive ? 'va' : 'fermo'
      said.push(`${clock(from)}-${clock(to)} ${name} da (${fromX}, ${fromZ}) a (${toX}, ${toZ})`)
    }
    for (const change of message.changes) if (change.is === 'leave' && change.who === TRUCK) said.push(`${clock(change.at / 1_000)} esce`)
  }
  return said
}
const comes = (start: string, corner: string, stop: string): string[] => [
  `${start}-${corner} va da (140, 88.25) a (70, 88.25)`, `${corner}-${stop} va da (70, 88.25) a (70, 75.5)`, `${stop}-${stop} fermo da (70, 75.5) a (70, 74.5)`,
]
const goes = (start: string, corner: string, end: string): string[] => [
  `${start}-${corner} va da (70, 75.5) a (70, 88.25)`, `${corner}-${end} va da (70, 88.25) a (-20, 88.25)`, `${end} esce`,
]

test('il camion parte in tempo, sta allo scarico dieci minuti e se ne va', () => {
  const state = newShop()
  buy(state, ['rice', 1])
  assert.deepEqual(seen(state, 600_000), [...comes('08:47', '08:55', '09:00'), ...goes('09:10', '09:19', '09:29')])
  assert.deepEqual(state.truck, { doing: 'away', since: 569_000, brought: [], wake: null, order: state.truck.order })
})

test('di un viaggio i pezzi di strada si mandano insieme, quando parte: alla svolta non si ferma', () => {
  const state = newShop()
  buy(state, ['rice', 1])
  advance(state, 527_000 - 1)
  takeFrame(state)
  advance(state, 527_000)
  assert.deepEqual(readSegments(takeFrame(state)).map(({ who, start, end }) => [who, start, end]), [[TRUCK, 0, 8], [TRUCK, 8, 13]])
})

test('il camion è uno solo: se la prossima consegna è troppo vicina per andare e tornare, l’aspetta allo scarico', () => {
  const second = (minutes: number): string[] => {
    const state = newShop()
    buy(state, ['rice', 1])
    advance(state, state.now + minutes * 1_000)
    buy(state, ['salt', 1])
    return seen(state, 700_000)
  }
  // il primo arriva alle 09:00 e avrebbe finito alle 09:10. Per uscire e rientrare ci vogliono 19 minuti e 13
  assert.deepEqual(second(42), [...comes('08:47', '08:55', '09:00'), ...goes('09:52', '10:01', '10:11')], 'alle 09:42 non farebbe in tempo')
  assert.deepEqual(second(43), [...comes('08:47', '08:55', '09:00'), ...goes('09:10', '09:19', '09:29'), ...comes('09:30', '09:38', '09:43'), ...goes('09:53', '10:02', '10:12')])
  // se arriva mentre è lì, i dieci minuti ricominciano
  assert.deepEqual(second(5), [...comes('08:47', '08:55', '09:00'), ...goes('09:15', '09:24', '09:34')])
  // e ciò che ha portato si somma, un prodotto per riga: è quello che dice la sua scheda
  const state = newShop()
  onTheWay(state, 20, [['rice', 10], ['salt', 20]])
  advance(state, onTheWay(state, 22, [['rice', 20]]).arrives)
  assert.deepEqual(state.truck.brought, [{ product: 'rice', units: 30 }, { product: 'salt', units: 20 }])
})

/** Che cosa c'è a bordo, ogni volta che la vista ne sa qualcosa, fino a un certo minuto. Ogni volta deve sapere ciò che saprebbe chi arrivasse allora. */
function cargo(state: State, viewer: Viewer, until: number): (readonly [clock: string, ...crates: (readonly [CatalogId, number])[]])[] {
  const told: (readonly [string, ...(readonly [CatalogId, number])[]])[] = []
  while (state.now < until) {
    advance(state, state.now + 100)
    for (const change of viewer.next().changes) {
      if (change.is === 'cargo') told.push([new Date(change.at * 60).toISOString().slice(11, 16), ...change.crates.map(({ product, units }) => [product, units] as const)])
    }
    viewer.same()
  }
  return told
}

test('la vista sa quali colli ci sono sul camion: quando parte per venire qui, e dopo ogni scarico, finché scende l’ultimo (ME-35)', () => {
  const fits = newShop(), penne = ['penne', 24] as const, rice = ['rice', 10] as const, salt = ['salt', 20] as const
  onTheWay(fits, 60, [['rice', 20], ['salt', 20]])
  // due ordini nello stesso minuto sono un viaggio solo, e scendono uno dopo l'altro; quello di stasera non è su questo camion
  onTheWay(fits, 60, [['penne', 24]])
  onTheWay(fits, 600, [['flour', 12]])
  assert.deepEqual(cargo(fits, new Viewer(fits), 540_000), [['07:47', rice, rice, salt, penne], ['08:00', penne], ['08:00', penne], ['08:00']])

  // con due posti liberi allo scarico scendono due colli; il terzo e il sale restano a bordo finché un posto non si libera
  const state = shopWith(['wall-shelf-large', 2, 2, S]), shelf = state.furniture.at(-1)!.id
  label(state, shelf, 'penne')
  for (const crate of [0, 1, 2, 3]) toDock(state, crate, 'penne', 24)
  onTheWay(state, 60, [['rice', 30], ['salt', 20]])
  const viewer = new Viewer(state)
  assert.deepEqual(cargo(state, viewer, 500_000), [['07:47', rice, rice, rice, salt], ['08:00', rice, salt]])
  // come nel gioco, i pezzi si muovono mentre il proprietario cammina
  const free = (crate: number, col: number): void => {
    must(state, go(col, 4))
    const hands = { at: 'carried', person: ownerOf(state).id } as const
    moveUnits(state, { product: 'penne', units: 24, from: { at: 'atDock', crate }, to: hands })
    moveUnits(state, { product: 'penne', units: 24, from: hands, to: { at: 'onShelf', furniture: shelf, shelf: 1 } })
  }
  assert.deepEqual(cargo(state, viewer, 510_000), [], 'finché non cambia niente non se ne parla')
  free(0, 3)
  assert.deepEqual(cargo(state, viewer, 520_000).map(([, ...crates]) => crates), [[salt]])
  free(1, 6)
  assert.deepEqual(cargo(state, viewer, 560_000).map(([, ...crates]) => crates), [[]])

  // nel freddo entrano solo i pezzi per cui c'è posto: di un prodotto scende per primo il collo già cominciato
  const cold = shopWith(['cold-storage-rack', 16, 2, S]), id = cold.furniture.at(-1)!.id, most = holds(getFurniture('cold-storage-rack'), getProduct('fresh-milk'))
  toShelf(cold, id, 1, 'fresh-milk', most - 10)
  toShelf(cold, id, 2, 'fresh-milk', most)
  for (const crate of [0, 1, 2, 3, 4, 5]) toDock(cold, crate, 'penne', 24)
  onTheWay(cold, 60, [['fresh-milk', 48]])
  assert.deepEqual(cargo(cold, new Viewer(cold), 500_000), [['07:47', ['fresh-milk', 24], ['fresh-milk', 24]], ['08:00', ['fresh-milk', 14], ['fresh-milk', 24]]])
})

test('la merce non aspetta mai il camion: se una consegna suona mentre lui è altrove, è già allo scarico (ME-34)', () => {
  for (const [minutes, doing] of [[-12, 'coming'], [11, 'leaving']] as const) {
    const state = newShop(), first = onTheWay(state, 20, [['rice', 10]]).arrives
    advance(state, first + minutes * 1_000)
    assert.equal(state.truck.doing, doing)
    // nel gioco non capita: fra l'ordine e l'arrivo ci sono almeno due ore
    const { arrives } = onTheWay(state, 1, [['salt', 20]]), viewer = new Viewer(state)
    advance(state, arrives)
    sound(state)
    viewer.next()
    viewer.same()
    assert.deepEqual([state.truck.doing, state.truck.brought.at(-1)], ['here', { product: 'salt', units: 20 }])
    pass(state, 60)
    assert.deepEqual([state.truck.doing, atDock(state).slice(0, 2).map((spot) => spot?.[0]).sort()], ['away', ['rice', 'salt']])
  }
})
