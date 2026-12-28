// Mettere e spostare un pezzo di muro (CO-30, CO-80, CO-128), che cos'è una stanza, e la copia della pianta che tiene la vista.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE, LOTS, START_PLAN, STRUCTURE } from '../../src/catalog'
import { snapshot, takeFrame, type State } from '../../src/rules'
import { FACINGS, cellBeside, edgeNumber, edgeOf } from '../../src/rules/plan/cells'
import { buildPlan, canStand, noWall, planOf, type Plan } from '../../src/rules/plan/plan'
import { structureOf } from '../../src/rules/plan/structure'
import { applyToPlan, checkPlacement, checkWall, planFrom, wallWork, type PlanCopy, type WallWork } from '../../src/rules/placement'
import { cellCenter, cellFrom, cellNumber, lot, type CatalogId, type Edge, type Named } from '../../src/shared/basics'
import type { Reason } from '../../src/shared/reasons'
import { BusyShop } from './busy'
import { E, N, S, W, put, shopWith, type Piece } from './placing'
import { inLot, newShop } from './shop'

type WallPlace = readonly [col: number, row: number, side: 'north' | 'west']
const RICH = 100_000_000
const edge = ([col, row, side]: WallPlace): Edge => ({ ...lot(col, row), side })
const why = (plan: Plan, piece: CatalogId, to: WallPlace, balance = RICH, moving?: WallPlace): Reason | null =>
  checkWall(plan, moving ? { piece, moving: edge(moving) } : { piece }, edge(to), balance)
/** Il lavoro, quando si può fare. */
function work(plan: Plan, piece: CatalogId, to: WallPlace, moving?: WallPlace): WallWork {
  assert.equal(why(plan, piece, to, RICH, moving), null, `${piece} in (${to})`)
  const found = wallWork(plan, moving ? { piece, moving: edge(moving) } : { piece }, edge(to))
  assert.ok(!('code' in found))
  return found
}
/** La pianta dopo il lavoro. */
const after = (plan: Plan, ...does: Parameters<typeof work> extends [Plan, ...infer Rest] ? Rest : never): Plan =>
  buildPlan({ ...plan.structure, edges: work(plan, ...does).edges }, plan.furniture)
const pieceAt = (plan: Plan, place: WallPlace): CatalogId | undefined => plan.pieces.get(edgeNumber(edge(place)))?.piece
const start = (): Plan => planOf(newShop())

const DOOR = 'structure-door', GLASS = 'structure-window', SMALL = 'structure-wall-with-window', LARGE = 'structure-wall-with-large-window', WALL = 'structure-wall'
const ENTRANCE: WallPlace = [11, 12, 'north'], PORTONE: WallPlace = [16, 7, 'north']

// ------------------------------------------------------------ misure, bordi, stanze

test('CO-01: tutto sta in caselle intere, di un metro per un metro', () => {
  assert.deepEqual([cellCenter(lot(6, 5)).x - cellCenter(lot(5, 5)).x, cellCenter(lot(5, 6)).z - cellCenter(lot(5, 5)).z], [1, 1])
  const areas = [...LOTS, ...START_PLAN.rooms, START_PLAN.sidewalk, START_PLAN.path, ...START_PLAN.parking, START_PLAN.truckWay]
  for (const { width, depth } of [...areas, ...FURNITURE]) assert.ok(Number.isInteger(width) && Number.isInteger(depth) && width > 0 && depth >= 0)
  // mezza casella non è un posto, e nemmeno un verso che non c'è
  for (const place of [{ ...lot(5.5, 5), facing: 0 }, { ...lot(5, 5), row: Number.NaN, facing: 0 }, { ...lot(5, 5, 0.5), facing: 0 }, { ...lot(5, 5, -1), facing: 0 }, { ...lot(5, 5), facing: 4 }]) {
    assert.deepEqual(checkPlacement(start(), { model: 'wall-shelf-small' }, place as never, RICH), { code: 'impossible' })
  }
})

const EMPTY = start()
/** Le caselle che copre un arredo da solo in un negozio vuoto, contate dal lotto. */
function covers([model, col, row, facing]: Piece): string {
  const plan = buildPlan(EMPTY.structure, [...EMPTY.furniture, { id: 900, model, number: 1, place: { ...lot(col, row), facing }, state: 'ready' }])
  return Array.from(plan.stand).flatMap((value, cell) => (value === EMPTY.stand[cell] ? [] : [inLot(cell).join(',')])).join(' ')
}
test('CO-02: la prima misura è la larghezza, lungo il fronte, e la seconda la profondità: un frigo 2 × 1 è largo due caselle', () => {
  assert.equal(covers(['fridge-double-door', 5, 5, S]), '5,5 6,5')
  assert.equal(covers(['parking-space', 22, 8, S]).split(' ').length, 15)
})
test('CO-03: il posto di una cosa è la sua casella più a nord e più a ovest, anche da girata', () => {
  assert.deepEqual([N, E, S, 3].map((facing) => covers(['bulky-storage-rack', 15, 3, facing as 0])), ['15,3 16,3 17,3', '15,3 15,4 15,5', '15,3 16,3 17,3', '15,3 15,4 15,5'])
  assert.deepEqual(START_PLAN.parking.map(({ at }) => inLot(cellNumber(at))), [[2, 14], [5, 14], [8, 14], [11, 14]])
})
test('CO-04: girando di un quarto larghezza e profondità si scambiano, e la casella del suo posto resta ferma', () => {
  // uno per misura
  const sizes = new Map(FURNITURE.filter(({ stands }) => stands === 'floor').map((model) => [`${model.width} × ${model.depth}`, model]))
  assert.ok(sizes.size > 5)
  for (const { id, width, depth } of sizes.values()) for (const facing of FACINGS) {
    const cells = covers([id, 3, 3, facing]).split(' ').map((cell) => cell.split(',').map(Number))
    const [cols, rows] = facing % 2 === 0 ? [width, depth] : [depth, width]
    assert.deepEqual([cells[0], cells.at(-1), cells.length], [[3, 3], [2 + cols, 2 + rows], width * depth], `${id}, ${facing}`)
  }
})
test('CO-05: muri e porte stanno sui bordi e non occupano nessuna casella: una sala di 12 × 10 ne ha 120 da usare', () => {
  const plan = start(), free = (room: number): number => plan.rooms.filter((value, cell) => value === room && canStand(plan, cell, 'squad')).length
  assert.deepEqual([free(1), free(2)], [120, 35])
  // un pezzo è largo uno o più bordi, e profondo niente
  assert.ok(STRUCTURE.filter(({ id }) => plan.structure.edges.some(({ piece }) => piece === id)).every(({ depth }) => depth === 0))
})
test('CO-06: una casella è occupata da un arredo, anche se è ancora una sagoma o un pacco, e dai posti dei colli; una persona non conta', () => {
  for (const stage of ['ghost', 'parcel', 'ready'] as const) {
    const state = newShop()
    put(state, ['wall-shelf-small', 5, 5, S], stage)
    assert.equal(checkPlacement(planOf(state), { model: 'wall-shelf-small' }, { ...lot(5, 5), facing: S }, RICH)?.code, 'place.taken', stage)
  }
  // i sei posti dei colli: ci arriverebbe solo una baia, se il retro fosse lì sopra
  const { structure } = start(), moved = { ...structure, dockCells: [lot(18, 8), lot(19, 8)] }
  assert.deepEqual(checkPlacement(buildPlan(moved, []), { model: 'loading-bay' }, { ...lot(18, 7), facing: S }, RICH), { code: 'place.taken', by: 'dock' })
  // il proprietario comincia in (11, 11), accanto all'ingresso
  const state = newShop(), [owner] = state.people
  owner.cell = cellNumber(lot(5, 5))
  assert.equal(checkPlacement(planOf(state), { model: 'wall-shelf-small' }, { ...lot(5, 5), facing: S }, RICH), null)
})

/** Le caselle a cui si arriva da una senza attraversare nessun pezzo di muro, nemmeno una porta. */
function closedAround(plan: Plan, from: number): number[] {
  const cells = [from]
  for (const cell of cells) for (const side of FACINGS) {
    const next = cellBeside(cell, side)
    if (next >= 0 && !cells.includes(next) && !plan.pieces.has(edgeNumber(edgeOf(cell, side)))) cells.push(next)
    if (cells.length > 500) return cells
  }
  return cells.sort((a, b) => a - b)
}
test('CO-26: una stanza è un gruppo di caselle chiuso tutto intorno da pezzi di muro, di qualunque tipo', () => {
  const plan = after(after(start(), GLASS, [3, 2, 'north']), LARGE, [2, 4, 'west'])
  for (const [room, col, row, size] of [[1, 5, 5, 120], [2, 16, 4, 35]] as const) {
    const cells = closedAround(plan, cellNumber(lot(col, row)))
    assert.equal(cells.length, size)
    assert.deepEqual(cells, Array.from(plan.rooms).flatMap((value, cell) => (value === room ? [cell] : [])))
  }
  // lo scarico è all'aperto: ha un numero, ma nessun muro suo
  assert.ok(closedAround(plan, cellNumber(lot(20, 9))).length > 500)
})

test('CO-29: da un muro non si passa, qualunque pezzo sia: solo dalle porte', () => {
  const { structure } = start(), north = cellNumber(lot(5, 2))
  const pieces = [WALL, 'structure-partition', 'structure-low-wall', SMALL, LARGE, GLASS, 'structure-glass-partition', DOOR, 'structure-automatic-door', 'structure-interior-door']
  for (const piece of pieces) {
    const opens = /door/.test(piece)
    const plan = buildPlan({ ...structure, edges: structure.edges.map((one) => (edgeNumber(one.edge) === edgeNumber(edge([5, 2, 'north'])) ? { ...one, piece, opens } : one)) }, [])
    for (const who of ['customers', 'squad'] as const) assert.equal(noWall(plan, north, N, who), opens, `${piece}, ${who}`)
  }
})

// ------------------------------------------------------------ i motivi di CO-80 per un pezzo di muro

test('CO-80: un pezzo da muro esterno va solo su un muro esterno', () => {
  const plan = start()
  for (const place of [[14, 2, 'west'], [14, 3, 'west'], [5, 5, 'north'], [21, 9, 'west'], [5, 16, 'north'], [1, 1, 'north'], [30, 40, 'west']] as const) {
    assert.deepEqual(why(plan, GLASS, place), { code: 'wall.needsOuter' }, String(place))
  }
  // su ogni lato dell'edificio sì, anche verso lo scarico
  for (const place of [[5, 2, 'north'], [2, 5, 'west'], [5, 12, 'north'], [21, 4, 'west'], [14, 9, 'west'], [19, 7, 'north'], [16, 2, 'north']] as const) assert.equal(why(plan, GLASS, place), null, String(place))
})

test('CO-30 e CO-80: un pezzo largo due bordi vuole un muro che continua dritto, e una stanza sola dall’altra parte', () => {
  const plan = start(), short: Reason = { code: 'wall.tooShort' }
  // l'angolo della sala, l'angolo del retro, il confine fra sala e retro, il confine fra piazzale e scarico
  for (const place of [[13, 12, 'north'], [2, 11, 'west'], [20, 2, 'north'], [13, 2, 'north'], [21, 6, 'west'], [14, 11, 'west']] as const) assert.deepEqual(why(plan, LARGE, place), short, String(place))
  assert.deepEqual(why(plan, LARGE, [14, 6, 'west']), { code: 'wall.needsOuter' }, 'comincia su un divisorio')
  for (const place of [[12, 2, 'north'], [2, 10, 'west'], [19, 2, 'north'], [14, 10, 'west']] as const) assert.equal(why(plan, LARGE, place), null, String(place))
})

test('CO-80: dove ce n’è già uno uguale, anche solo in parte, si legge quale', () => {
  const plan = after(start(), LARGE, [4, 12, 'north'])
  for (const col of [3, 4, 5]) assert.deepEqual(why(plan, LARGE, [col, 12, 'north']), { code: 'wall.same', piece: LARGE }, `colonna ${col}`)
  assert.equal(why(plan, LARGE, [6, 12, 'north']), null)
  assert.deepEqual(why(plan, WALL, [8, 12, 'north']), { code: 'wall.same', piece: WALL })
  assert.deepEqual(why(plan, DOOR, [12, 12, 'north']), { code: 'wall.same', piece: DOOR })
})

test('CO-32: resta sempre almeno un ingresso: l’unico si può spostare, ma non cambiare con un pezzo da cui non si entra', () => {
  const plan = start(), last: Reason = { code: 'wall.lastEntrance' }
  for (const [piece, place] of [[WALL, [11, 12, 'north']], [GLASS, [12, 12, 'north']], [SMALL, [11, 12, 'north']], [LARGE, [10, 12, 'north']]] as const) assert.deepEqual(why(plan, piece, place), last, `${piece} in (${place})`)
  // spostarlo sì, anche di un bordo solo; non sul retro, dove diventerebbe un portone, e nemmeno verso lo scarico
  for (const place of [[3, 12, 'north'], [10, 12, 'north'], [12, 12, 'north'], [2, 5, 'west'], [11, 12, 'north']] as const) assert.equal(why(plan, DOOR, place, 0, ENTRANCE), null, String(place))
  for (const place of [[18, 2, 'north'], [14, 8, 'west']] as const) assert.deepEqual(why(plan, DOOR, place, 0, ENTRANCE), last, String(place))
  // con un secondo ingresso il primo si può cambiare
  assert.equal(why(after(plan, DOOR, [3, 12, 'north']), GLASS, [11, 12, 'north']), null)
  assert.equal(pieceAt(after(plan, DOOR, [3, 12, 'north'], ENTRANCE), [11, 12, 'north']), WALL, 'dove stava il muro si richiude')
})

test('CO-48 e CO-127: davanti a una porta non può stare niente, davanti a ogni altro pezzo di muro qualunque arredo', () => {
  const plan = planOf(shopWith(['wall-shelf-small', 5, 11, N]))
  for (const col of [4, 5]) assert.deepEqual(why(plan, DOOR, [col, 12, 'north']), { code: 'place.doorBlocked' }, `colonna ${col}`)
  assert.equal(why(plan, DOOR, [6, 12, 'north']), null)
  for (const piece of [GLASS, SMALL, LARGE]) {
    assert.equal(why(plan, piece, [5, 12, 'north']), null, piece)
    // e quando c'è già lui, ci si mette davanti uno scaffale o un frigo, da dentro e di schiena
    const open = after(start(), piece, [5, 12, 'north'])
    for (const model of ['wall-shelf-small', 'wall-shelf-large', 'fridge-double-door']) assert.equal(checkPlacement(open, { model }, { ...lot(5, 11), facing: N }, RICH), null, `${model} davanti a ${piece}`)
  }
  // anche se è ancora una sagoma (CO-49)
  const ghosts = newShop()
  put(ghosts, ['wall-shelf-small', 5, 11, N], 'ghost')
  assert.deepEqual(why(planOf(ghosts), DOOR, [5, 12, 'north']), { code: 'place.doorBlocked' })
  // e fuori: un paletto contro il muro
  assert.deepEqual(why(planOf(shopWith(['bollard', 5, 12, S])), DOOR, [5, 12, 'north']), { code: 'place.doorBlocked' })
})

test('CO-51: tolto il portone, la merce non arriva più al retro; e se lì dentro serve a qualcuno, si legge a chi', () => {
  assert.deepEqual(why(start(), WALL, PORTONE), { code: 'place.closesWay', to: 'dock', others: 0 })
  const state = shopWith(['storage-rack-small', 19, 2, S], ['storage-rack-small', 20, 2, S], ['wall-shelf-small', 5, 5, S])
  const rack = state.furniture.find(({ model }) => model === 'storage-rack-small')
  const named: Named = { id: rack?.id ?? 0, model: 'storage-rack-small', number: 1 }
  assert.deepEqual(why(planOf(state), GLASS, [17, 7, 'north']), { code: 'place.closesWay', to: named, others: 2 })
  assert.equal(why(planOf(state), DOOR, [19, 7, 'north'], 0, PORTONE), null, 'spostarlo sì')
  // un ingresso dove dalla strada non si arriva
  const walled = planOf(shopWith(['bollard', 1, 4, S], ['bollard', 1, 7, S]))
  assert.deepEqual(why(walled, DOOR, [2, 5, 'west']), { code: 'place.closesWay', to: 'entrance', others: 0 })
})

test('CO-51: con due ingressi, da ognuno si deve arrivare a tutto, e senza uscire dall’edificio', () => {
  // la sala divisa in due da dieci scaffali: a ovest si entra dalla colonna 3, a est dall'ingresso di sempre
  for (const facing of [E, W] as const) {
    const state = shopWith(...Array.from({ length: 10 }, (_, i): Piece => ['wall-shelf-small', 7, 2 + i, facing]))
    const first = state.furniture.find(({ model }) => model === 'wall-shelf-small')
    // chi entra dall'altra parte non arriva ai ripiani, anche se da fuori potrebbe fare il giro
    assert.deepEqual(why(planOf(state), DOOR, [3, 12, 'north']), { code: 'place.closesWay', to: { id: first?.id, model: 'wall-shelf-small', number: 1 }, others: 9 }, `verso ${facing}`)
  }
})

test('CO-51: la merce va dallo scarico al retro senza uscire: una porta sul piazzale non basta', () => {
  const plan = after(start(), DOOR, [18, 2, 'north'])
  assert.equal(plan.doors.filter(({ entrance }) => entrance).length, 1, 'un retro non ha ingressi')
  assert.deepEqual(why(plan, WALL, PORTONE), { code: 'place.closesWay', to: 'dock', others: 0 })
})

test('se si chiudono più vie insieme si legge prima l’arredo, poi l’ingresso, poi lo scarico', () => {
  // un ingresso spostato dove fuori è chiuso, e dentro ci sono due caselle sole
  const pocket: Piece[] = [['bollard', 1, 4, S], ['bollard', 1, 7, S], ['wall-shelf-small', 3, 5, E], ['wall-shelf-small', 3, 6, E], ['wall-shelf-small', 2, 4, N], ['wall-shelf-small', 2, 7, S]]
  const state = shopWith(...pocket), first = state.furniture.find(({ model }) => model === 'wall-shelf-small')
  assert.deepEqual(why(planOf(state), DOOR, [2, 5, 'west'], 0, ENTRANCE), { code: 'place.closesWay', to: { id: first?.id, model: 'wall-shelf-small', number: 1 }, others: 3 })
  const closed = planOf(shopWith(['bollard', 10, 12, S], ['bollard', 13, 12, S], ['bollard', 11, 13, S], ['bollard', 12, 13, S]))
  assert.deepEqual(why(closed, WALL, PORTONE), { code: 'place.closesWay', to: 'entrance', others: 0 })
})

test('CO-128 e SO-14: i soldi: la metà del pezzo vecchio entra per prima, e basta avere la differenza', () => {
  const plan = start()
  assert.deepEqual(why(plan, DOOR, [3, 12, 'north'], 39_999), { code: 'money.short', missing: 1 })
  assert.equal(why(plan, DOOR, [3, 12, 'north'], 40_000), null)
  const bought = after(plan, LARGE, [2, 12, 'north'])
  assert.deepEqual(why(bought, GLASS, [2, 12, 'north'], 4_999), { code: 'money.short', missing: 1 }, 'costa 150 €, ne tornano 100')
  assert.equal(why(bought, GLASS, [2, 12, 'north'], 5_000), null)
  // un muro pieno non costa niente: si rimette anche con il saldo sotto zero, e qualcosa torna
  assert.equal(why(bought, WALL, [2, 12, 'north'], -90_000), null)
})

test('CO-E15: quattro finestre e un ripensamento, 800 € e poi 850 €', () => {
  let plan = start(), spent = 0
  const click = (piece: CatalogId, col: number): WallWork => {
    const done = work(plan, piece, [col, 12, 'north'])
    spent += done.price - done.back
    plan = buildPlan({ ...plan.structure, edges: done.edges }, plan.furniture)
    return done
  }
  for (const col of [2, 4, 6, 8]) click(LARGE, col)
  assert.equal(spent, 80_000)
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9, 10].map((col) => pieceAt(plan, [col, 12, 'north'])), [...Array<string>(8).fill(LARGE), WALL])
  const { price, back, covers } = click(GLASS, 2)
  assert.deepEqual([price, back, covers.map(({ piece }) => piece)], [15_000, 10_000, [LARGE]])
  assert.deepEqual([2, 3, 4].map((col) => pieceAt(plan, [col, 12, 'north'])), [GLASS, WALL, LARGE])
  assert.equal(spent, 85_000)
})

test('CO-33: spostare un pezzo è gratis e lo porta com’è: si richiude il muro dov’era, e torna la metà di ciò che copre', () => {
  const plan = after(after(start(), LARGE, [2, 12, 'north']), GLASS, [5, 12, 'north'])
  const { price, back, covers } = work(plan, GLASS, [2, 12, 'north'], [5, 12, 'north'])
  assert.deepEqual([price, back, covers.map(({ piece }) => piece)], [0, 10_000, [LARGE]])
  const moved = after(plan, GLASS, [2, 12, 'north'], [5, 12, 'north'])
  assert.deepEqual([2, 3, 4, 5].map((col) => pieceAt(moved, [col, 12, 'north'])), [GLASS, WALL, WALL, WALL])
  assert.equal(moved.pieces.get(edgeNumber(edge([2, 12, 'north'])))?.back, 7_500, 'a toglierla rende ancora la metà di 150 €')
  assert.equal(work(plan, DOOR, [2, 5, 'west'], ENTRANCE).edges.at(-1)?.back, 0, 'e l’ingresso di partenza, pagato niente, rende ancora niente')
  // si prende da uno qualunque dei suoi bordi
  assert.equal(why(plan, LARGE, [7, 12, 'north'], 0, [3, 12, 'north']), null)
  // un muro pieno non si sposta, e ciò che non c'è più nemmeno
  assert.deepEqual(why(plan, WALL, [2, 12, 'north'], 0, [8, 12, 'north']), { code: 'impossible' })
  assert.deepEqual(why(plan, GLASS, [8, 12, 'north'], 0, [9, 12, 'north']), { code: 'gone' })
})

test('un pezzo della fase 2, o un bordo che non è un bordo, il tablet non dovrebbe mai mandarlo', () => {
  for (const piece of ['structure-partition', 'structure-interior-door', 'structure-low-wall', 'structure-glass-partition']) assert.deepEqual(why(start(), piece, [5, 5, 'north']), { code: 'impossible' })
  for (const bad of [{ ...edge([5, 12, 'north']), col: 53.5 }, { ...edge([5, 12, 'north']), side: 'south' }, { ...edge([5, 12, 'north']), floor: -1 }]) {
    assert.deepEqual(checkWall(start(), { piece: GLASS }, bad as Edge, RICH), { code: 'impossible' })
  }
})

// ------------------------------------------------------------ la copia della pianta che tiene la vista

const TABLES = ['rooms', 'ground', 'stand', 'solid', 'passes'] as const
function sameAs(copy: PlanCopy, state: State): void {
  const plan = planOf(state)
  for (const table of TABLES) assert.deepEqual(copy[table], plan[table], table)
  assert.deepEqual(copy.doors, plan.doors)
  assert.deepEqual(copy.furniture.map(({ id, number, place }) => [id, number, place]), plan.furniture.map(({ id, number, place }) => [id, number, place]))
}
test('la copia della vista, un cambiamento alla volta, resta uguale alla pianta delle regole', () => {
  const state = newShop(), copy = planFrom(snapshot(state)), busy = new BusyShop(state, 7)
  takeFrame(state)
  sameAs(copy, state)
  let posed = 0
  for (let step = 0; step < 3_000; step++) {
    busy.step()
    const { changes } = takeFrame(state)
    for (const change of changes) applyToPlan(copy, change)
    if (changes.some(({ is }) => is === 'furniture')) { posed++; sameAs(copy, state) }
  }
  assert.ok(posed > 20, `solo ${posed} arredi`)
  sameAs(planFrom(snapshot(state)), state)
})

test('la copia segue anche una vendita, uno spostamento e un lavoro sui muri; di ciò che non è pianta non si accorge', () => {
  const state = shopWith(['wall-shelf-small', 5, 5, S], ['wall-shelf-small', 6, 5, S]), all = snapshot(state), copy = planFrom(all)
  const [first, second] = all.furniture.slice(-2), at = state.now
  const spot = (col: number, row: number): boolean => canStand(copy, cellNumber(lot(col, row)), 'squad')
  applyToPlan(copy, { is: 'furniture', at, slot: first.slot, now: null })
  assert.deepEqual([spot(5, 5), spot(6, 5)], [true, false])
  applyToPlan(copy, { is: 'furniture', at, slot: second.slot, now: { ...second.now, place: { ...lot(8, 8), facing: S } } })
  assert.deepEqual([spot(6, 5), spot(8, 8)], [true, false])
  // un altro prende il posto lasciato libero dal primo: una sagoma, poi un pacco, e da lì in poi non ci si cammina
  const third = { ...first.now, id: 900, state: 'ghost' } as const
  applyToPlan(copy, { is: 'furniture', at, slot: first.slot, now: third })
  assert.deepEqual([spot(5, 5), copy.furniture.at(-1)?.id], [true, 900])
  applyToPlan(copy, { is: 'furniture', at, slot: first.slot, now: { ...third, state: 'parcel' } })
  assert.deepEqual([spot(5, 5), copy.furniture.filter(({ id }) => id === 900).length], [false, 1])
  assert.deepEqual(checkPlacement(copy, { model: 'wall-shelf-small' }, { ...lot(5, 5), facing: S }, RICH), { code: 'place.taken', by: { id: 900, model: 'wall-shelf-small', number: 1 } })
  // uno solo girato, e l'elenco resta in ordine di acquisto
  applyToPlan(copy, { is: 'furniture', at, slot: second.slot, now: { ...second.now, place: { ...lot(8, 8), facing: E } } })
  assert.equal(copy.furniture.find(({ id }) => id === second.now.id)?.place.facing, E)
  assert.deepEqual(copy.furniture.map(({ id }) => id), copy.furniture.map(({ id }) => id).sort((a, b) => a - b))
  const before = copy.stand
  for (const change of [
    { is: 'balance', at, now: 5 }, { is: 'furniture', at, slot: second.slot, now: { ...second.now, place: { ...lot(8, 8), facing: E }, built: 300 } }, { is: 'shop', at, state: 'open' },
  ] as const) applyToPlan(copy, change)
  assert.equal(copy.stand, before, 'le tabelle non si rifanno per niente')
  const edges = work(copy, DOOR, [3, 12, 'north']).edges
  applyToPlan(copy, { is: 'structure', at, structure: { ...copy.structure, edges } })
  assert.equal(copy.doors.filter(({ entrance }) => entrance).length, 2)
  assert.deepEqual(cellFrom(copy.doors.at(-1)?.cells[0] ?? 0), lot(3, 12))
})

test('un bordo in fondo alla griglia ha il suo numero, e non quello della riga dopo', () => {
  const last = edgeOf(cellNumber({ col: 120, row: 5, floor: 0 }), 1), next = edgeOf(cellNumber({ col: 1, row: 6, floor: 0 }), 3)
  assert.deepEqual([last, next], [{ col: 121, row: 5, floor: 0, side: 'west' }, { col: 1, row: 6, floor: 0, side: 'west' }])
  assert.notEqual(edgeNumber(last), edgeNumber(next))
  // un muro lì chiude la sua casella, e non quella all'altro capo dell'isolato
  const structure = structureOf(newShop())
  const plan = buildPlan({ ...structure, edges: [{ edge: last, piece: WALL, opens: false, back: 0 }] }, [])
  assert.deepEqual([noWall(plan, cellNumber({ col: 120, row: 5, floor: 0 }), 1, 'squad'), noWall(plan, cellNumber({ col: 1, row: 6, floor: 0 }), 3, 'squad')], [false, true])
})
