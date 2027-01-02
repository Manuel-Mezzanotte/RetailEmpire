// Le pagine con cui si cambia l'edificio: «Strutture», in Costruisci e nella barra in basso; la scheda di un pezzo di muro; l'insegna.
// Prezzi e bordi sono riscritti a mano da CO-38 e dal disegno di CO-07.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fingerprint, readPage, takeFrame, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { lot, type CatalogId, type Edge } from '../../src/shared/basics'
import type { BuildPage, WallQuote } from '../../src/shared/pages/build'
import type { SignPage } from '../../src/shared/pages/sign'
import type { WallPage } from '../../src/shared/pages/wall'
import { EXAMPLES, PAGES } from '../../src/stand-in/rules/pages'
import { put } from './placing'
import { must, newShop, order } from './shop'
import { BACK, COST, DOOR, GLASS, LARGE, SMALL, WALL } from './wall-prices'

type WallPlace = readonly [col: number, row: number, side: 'north' | 'west']
const HIDDEN = { code: 'impossible' }, PARTITION = 'structure-partition', INNER_DOOR = 'structure-interior-door'
/** Nel negozio finto si vedono già, in quello vero arrivano con il loro modello. */
const WITHOUT_MODEL = ['structure-automatic-door', 'structure-partition-with-window', 'structure-low-wall', 'structure-glass-partition', 'structure-interior-double-door']
const edge = ([col, row, side]: WallPlace): Edge => ({ ...lot(col, row), side })
const wall = (state: State, at: WallPlace): WallPage | null => readPage(state, { page: 'wall', of: edge(at) }) as WallPage | null
const build = (state: State, of?: CatalogId): BuildPage => readPage(state, { page: 'build', ...(of ? { of } : {}) }) as BuildPage
/** I cinque pezzi, ognuno come se lo si avesse in mano. */
const inHand = (state: State): readonly WallQuote[] => [WALL, SMALL, LARGE, GLASS, DOOR].map((piece) => build(state, piece).wall!)
const sign = (state: State): SignPage => readPage(state, { page: 'sign' }) as SignPage
const put1 = (state: State, piece: CatalogId, at: WallPlace, cost: number, value = 0): void => { must(state, { do: 'wall.put', piece, at: edge(at), cost, value }) }
const withBalance = (cents: number): State => { const state = newShop(); state.money.start = state.money.balance = cents; return state }

test('CO-127: in «Strutture» ci sono i cinque pezzi dei muri esterni, poi divisorio e porta interna, nell’ordine della tabella, ai prezzi di CO-38', () => {
  const state = newShop(), before = fingerprint(state)
  const { walls, wall: held, quote, items } = build(state)
  assert.deepEqual(walls.map(({ piece, price, where, can }) => [piece, price, where, can.buy]), [
    ...[WALL, SMALL, LARGE, GLASS, DOOR].map((piece) => [piece, COST[piece], 'outer', null]), [PARTITION, 6_000, 'inner', null], [INNER_DOOR, 14_000, 'inner', null],
  ])
  assert.deepEqual([held, quote, items.length], [null, null, 26])
  assert.equal(fingerprint(state), before)
  // con un pezzo in mano arriva solo lui, con quanto resta; con un arredo solo il suo preventivo
  assert.deepEqual(build(state, GLASS), { page: 'build', at: state.now, items: [], walls: [], quote: null, wall: { ...walls[3], after: 150_000 - COST[GLASS], short: null } })
  assert.deepEqual([build(state, 'wall-shelf-small').walls, build(state, 'wall-shelf-small').wall], [[], null])
  assert.deepEqual(build(state, PARTITION).wall, { ...walls[5], after: 144_000, short: null })
  // ciò che non ha ancora il suo modello non c'è
  for (const piece of ['structure-automatic-door', 'structure-low-wall', 'structure-glass-partition', 'structure-partition-with-window', 'structure-interior-double-door']) assert.equal(build(state, piece), null)
})

test('SO-14: di ogni pezzo si legge quanto manca, contando ciò che torna dal muro che rende di più; il muro pieno è gratis e c’è sempre', () => {
  const short = (cents: number) => inHand(withBalance(cents)).map(({ after, can: { buy } }) => (buy?.code === 'money.short' ? -buy.missing : after))
  for (const cents of [COST[GLASS], COST[GLASS] - 1, 0]) assert.deepEqual(short(cents), [WALL, SMALL, LARGE, GLASS, DOOR].map((piece) => cents - COST[piece]), `${cents}`)
  // con un muro che rende qualcosa basta la differenza, e quanto manca si conta da lì: la finestra comprata vale 64 € per una vetrata
  const enough = COST[SMALL] + COST[GLASS] - BACK[SMALL]
  for (const [cents, why] of [[enough - 1, { code: 'money.short', missing: 1 }], [enough, null]] as const) {
    const state = withBalance(cents)
    put1(state, SMALL, [4, 12, 'north'], COST[SMALL])
    assert.deepEqual(build(state).walls[3].can.buy, why)
    assert.deepEqual(order(state, { do: 'wall.put', piece: GLASS, at: edge([4, 12, 'north']), cost: COST[GLASS], value: BACK[SMALL] }), why ? { ok: false, why } : { ok: true })
  }
  // un pezzo largo che ne copre due prende da tutti e due, anche cominciando prima del bordo che rende
  const wide = withBalance(2 * COST[SMALL] + COST[LARGE] - 2 * BACK[SMALL])
  for (const col of [4, 5]) put1(wide, SMALL, [col, 12, 'north'], COST[SMALL])
  assert.equal(build(wide).walls[2].can.buy, null)
  must(wide, { do: 'wall.put', piece: LARGE, at: edge([4, 12, 'north']), cost: COST[LARGE], value: 2 * BACK[SMALL] })
  assert.equal(wide.money.balance, 0)
})

test('SO-13: anche per un muro si legge se dopo non basterebbero i soldi per una cassa; per quello gratis mai', () => {
  // la cassa costa 600 €: dopo la finestra grande deve restare tutta, con un centesimo di meno no
  const short = (cents: number) => inHand(withBalance(cents)).map((one) => one.short)
  assert.deepEqual(short(60_000 + COST[LARGE]), [null, null, null, null, 'checkout'])
  assert.deepEqual(short(60_000 + COST[LARGE] - 1), [null, null, 'checkout', null, 'checkout'])
  assert.deepEqual(short(100), [null, null, null, null, null], 'se non si può comprare, non serve avvisare')
})

test('SC-59 e SC-45: la scheda di una vetrata dice che pezzo è e quanto torna; quella dell’unico ingresso perché non si toglie', () => {
  const state = newShop()
  assert.deepEqual(wall(state, [11, 12, 'north']), { ...EXAMPLES.wall.empty, at: state.now })
  put1(state, GLASS, [4, 12, 'north'], COST[GLASS])
  assert.deepEqual(wall(state, [4, 12, 'north']), { ...EXAMPLES.wall.full, at: state.now })
  // il numero della scheda è quello che il comando vuole
  must(state, { do: 'wall.remove', at: edge([4, 12, 'north']), value: BACK[GLASS] })
  assert.deepEqual([state.money.balance, wall(state, [4, 12, 'north'])?.piece], [150_000 - COST[GLASS] + BACK[GLASS], WALL])
})

test('SC-59, CO-128: sotto «Cambialo con» ci sono gli altri quattro pezzi, con quanto costano e quanto torna di quello di adesso; un clic li mette davvero', () => {
  const at = [4, 12, 'north'] as const, swaps = (state: State) => wall(state, at)!.swaps
  assert.deepEqual(swaps(newShop()), [[SMALL, 8_000], [LARGE, 20_000], [GLASS, 15_000], [DOOR, 40_000]].map(([piece, price]) => ({ piece, price, back: 0, can: null })), 'da un muro pieno non torna niente')
  /** Lì c'è una finestra pagata 80 €, da cui ne tornano 64, e in cassa sono rimasti questi centesimi. */
  const withWindow = (left: number): State => { const state = withBalance(8_000 + left); put1(state, SMALL, at, 8_000); return state }
  assert.deepEqual(swaps(withWindow(100_000)), [[WALL, 0], [LARGE, 20_000], [GLASS, 15_000], [DOOR, 40_000]].map(([piece, price]) => ({ piece, price, back: 6_400, can: null })))
  // con quei 64 € e altri 86 si compra una vetrata da 150; con un centesimo di meno no
  assert.deepEqual(swaps(withWindow(8_600)).map(({ can }) => can), [null, { code: 'money.short', missing: 5_000 }, null, { code: 'money.short', missing: 25_000 }])
  assert.deepEqual(swaps(withWindow(8_599))[2].can, { code: 'money.short', missing: 1 })
  // ogni tessera accesa è un comando che le regole accettano, con quei due numeri
  for (const { piece, price, back } of swaps(withWindow(100_000))) {
    const state = withWindow(100_000)
    must(state, { do: 'wall.put', piece, at: wall(state, at)!.edge, cost: price, value: back })
    assert.deepEqual([wall(state, at)!.piece, state.money.balance], [piece, 100_000 - price + back])
  }
})

test('SC-59: un pezzo che lì non ci sta non si propone; l’unico ingresso si vede con che cosa si cambierebbe, ma spento; dentro ci vanno solo i pezzi di dentro', () => {
  const state = newShop(), of = (at: WallPlace) => wall(state, at)!.swaps
  // l'ultimo tratto della facciata, prima dell'angolo: i pezzi larghi due uscirebbero dal muro
  assert.deepEqual(of([13, 12, 'north']).map(({ piece }) => piece), [SMALL, GLASS])
  assert.deepEqual(of([11, 12, 'north']).map(({ piece, can }) => [piece, can]), [WALL, SMALL, LARGE, GLASS].map((piece) => [piece, { code: 'wall.lastEntrance' }]))
  assert.deepEqual(of([14, 5, 'west']), [{ piece: INNER_DOOR, price: 14_000, back: 0, can: null }])
  assert.deepEqual(of([14, 3, 'west']), [{ piece: PARTITION, price: 6_000, back: 0, can: null }])
})

test('SC-59: un pezzo largo ha la stessa scheda da tutti i suoi bordi; dove un muro non c’è la scheda non si apre', () => {
  const state = newShop()
  put1(state, LARGE, [4, 12, 'north'], COST[LARGE])
  assert.deepEqual(wall(state, [5, 12, 'north']), wall(state, [4, 12, 'north']))
  assert.deepEqual([wall(state, [5, 12, 'north'])?.width, wall(state, [5, 12, 'north'])?.edge], [2, edge([4, 12, 'north'])])
  for (const at of [[5, 5, 'west'], [1, 1, 'north']] as const) assert.equal(wall(state, at), null)
  assert.equal(readPage(state, { page: 'wall' }), null)
  assert.equal(readPage(state, { page: 'wall', of: 54 }), null)
})

test('CO-127: lo stesso pezzo è un ingresso se dà sulla sala e un portone se dà su un retro; prima si dice il lato a nord o a ovest', () => {
  const state = newShop(), look = (at: WallPlace) => { const { piece, door, sides } = wall(state, at)!; return [piece, door, ...sides] }
  assert.deepEqual(look([11, 12, 'north']), [DOOR, 'entrance', 'sales', 'outside'])
  assert.deepEqual(look([16, 7, 'north']), [DOOR, 'loading', 'back', 'dock'])
  assert.deepEqual(look([14, 3, 'west']), ['structure-interior-door', null, 'sales', 'back'])
  assert.deepEqual(look([14, 5, 'west']), ['structure-partition', null, 'sales', 'back'])
  assert.deepEqual(look([2, 5, 'west']), [WALL, null, 'outside', 'sales'])
})

test('CO-33, CO-30 e SC-59: un muro pieno si cambia e basta; dalla fase 2 un divisorio e una porta interna si cambiano, si spostano e si demoliscono', () => {
  const state = newShop(), can = (at: WallPlace) => wall(state, at)!.can
  assert.deepEqual(can([4, 12, 'north']), { change: null, move: HIDDEN, remove: { code: 'wall.closesBuilding' } })
  // tolta la porta resta un divisorio; tolto il divisorio sala e retro sarebbero una stanza sola, e non c'è un altro retro per la merce né un'altra sala per i clienti
  assert.deepEqual(can([14, 3, 'west']), { change: null, move: null, remove: null })
  const dock = { code: 'place.closesWay', to: 'dock', others: 0 }
  assert.deepEqual([can([14, 5, 'west']), wall(state, [14, 5, 'west'])!.joins], [{ change: null, move: null, remove: dock }, { sales: dock, back: { code: 'wall.lastEntrance' } }])
  // il portone si sposta, ma senza la merce non arriva più al retro
  assert.deepEqual(can([16, 7, 'north']), { change: null, move: null, remove: { code: 'place.closesWay', to: 'dock', others: 0 } })
})

test('CO-32 e CO-35: con un secondo ingresso il primo si può togliere, e non torna niente; di quello comprato torna l’80%', () => {
  const state = newShop()
  applyDev(state, { do: 'dev.money', more: 100_000 })
  put1(state, DOOR, [4, 12, 'north'], COST[DOOR])
  const [first, second] = [wall(state, [11, 12, 'north'])!, wall(state, [4, 12, 'north'])!]
  assert.deepEqual([first.back, first.can.remove, second.back, second.can.remove], [0, null, BACK[DOOR], null])
  must(state, { do: 'wall.remove', at: first.edge, value: first.back })
  assert.deepEqual(wall(state, [4, 12, 'north'])!.can.remove, { code: 'wall.lastEntrance' })
})

test('CO-31: con qualcosa di appeso non si cambia, non si sposta e non si demolisce, e si legge che cosa togliere prima', () => {
  const state = newShop()
  put1(state, GLASS, [4, 12, 'north'], COST[GLASS])
  // nella fase 1 da appendere non si vende ancora niente: la cornice la mette la prova
  const id = put(state, ['window-frame-decor', 4, 11, 0]), why = { code: 'sell.holds', furniture: { id, model: 'window-frame-decor', number: 1 } }
  assert.deepEqual(wall(state, [4, 12, 'north'])!.can, { change: why, move: why, remove: why })
  assert.deepEqual(wall(state, [6, 12, 'north'])!.can.change, null, 'la cornice è larga due caselle: il muro dopo è libero')
})

test('SC-64 e PA-21: la scheda dell’insegna ha nome, simbolo e i due colori, e segue il cambio, che è gratis', () => {
  const state = newShop(), { name, symbol } = state.shop
  assert.deepEqual(Object.keys(sign(state)).sort(), Object.keys(EXAMPLES.sign.full).sort())
  must(state, { do: 'shop.colors', main: 28, second: 26 })
  assert.deepEqual(sign(state), { page: 'sign', at: state.now, name, symbol, main: 28, second: 26, can: { name: null } })
  assert.equal(state.money.balance, 150_000)
  assert.ok(takeFrame(state).changes.some(({ is }) => is === 'colors'))
})

test('SC-64 e PA-19: mentre si scrive un nome la scheda dell’insegna dice perché non va bene, con lo stesso motivo del comando, e tiene quello di adesso', () => {
  const state = newShop(), { name: before } = state.shop, ask = (typed: string): SignPage => readPage(state, { page: 'sign', name: typed }) as SignPage
  for (const typed of ['', ' ', 'B', 'x'.repeat(25), '-&.', 'Da Marta @', '@#$%€!?']) {
    const { name, can } = ask(typed)
    assert.equal(name, before)
    assert.notEqual(can.name, null, `«${typed}» va bene`)
    assert.deepEqual(order(state, { do: 'shop.name', name: typed }), { ok: false, why: can.name }, `«${typed}»`)
  }
  assert.deepEqual([ask('  Dall’Angolo  ').can, ask(before).can, sign(state).can], [{ name: null }, { name: null }, { name: null }])
  must(state, { do: 'shop.name', name: '  Dall’Angolo  ' })
  assert.equal(sign(state).name, "Dall'Angolo")
})

test('SC-73: l’esempio finto di «Costruisci» ha gli stessi pezzi di muro di quello vero', () => {
  for (const [cents, example] of [[90_000, PAGES.build.full], [0, PAGES.build.empty]] as const) assert.deepEqual(build(withBalance(cents)).walls, example.walls.filter(({ piece }) => !WITHOUT_MODEL.includes(piece)))
  for (const [cents, example] of [[80_000, PAGES.wallQuote.full], [6_000, PAGES.wallQuote.empty]] as const) {
    const state = withBalance(cents)
    assert.deepEqual(build(state, example.wall!.piece), { ...example, at: state.now })
  }
})
