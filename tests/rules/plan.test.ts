import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellNumber, lot, type CatalogId, type Edge } from '../../src/shared/basics'
import { buildPlan, canStand, planOf, type Plan, type Walkers } from '../../src/rules/plan/plan'
import { cellBeside } from '../../src/rules/plan/cells'
import { structureOf } from '../../src/rules/plan/structure'
import { roadFrom, roadsTo, stepsFrom } from '../../src/rules/plan/roads'
import { inLot, newShop, sound } from './shop'

const shop = newShop()
const plan = planOf(shop)
const structure = structureOf(shop)
const number = (col: number, row: number) => cellNumber(lot(col, row))
/** Tutte le caselle del lotto, come [colonna, riga]. */
const LOT = Array.from({ length: 24 * 18 }, (_, i): [number, number] => [(i % 24) + 1, Math.floor(i / 24) + 1])
const count = (wanted: (col: number, row: number) => boolean) => LOT.filter(([col, row]) => wanted(col, row)).length
const rooms = (col: number, row: number) => structure.rooms[0][number(col, row)]
const walks = (col: number, row: number, who: Walkers) => canStand(plan, number(col, row), who)

test('una partita nuova supera tutti i controlli', () => sound(newShop()))

test('CO-07: il lotto è 24 × 18, e sala, retro e scarico sono dove dice il disegno', () => {
  assert.deepEqual(structure.uses, ['sales', 'back', 'dock'])
  const inside = (col: number, row: number, [west, north, width, depth]: readonly number[]) => col >= west && col < west + width && row >= north && row < north + depth
  for (const [col, row] of LOT) {
    const expected = inside(col, row, [2, 2, 12, 10]) ? 1 : inside(col, row, [14, 2, 7, 5]) ? 2 : inside(col, row, [14, 7, 7, 5]) ? 3 : 0
    assert.equal(rooms(col, row), expected, `(${col}, ${row})`)
  }
  assert.deepEqual([1, 2, 3].map((room) => count((col, row) => rooms(col, row) === room)), [120, 35, 35])
  // fuori dal lotto non c'è nessuna stanza
  assert.equal(structure.rooms[0].filter((room) => room > 0).length, 190)
})

test('CO-07: marciapiede, vialetto, quattro posti auto e passaggio del camion', () => {
  const yard = (model: CatalogId) => shop.furniture.filter((piece) => piece.model === model)
  assert.equal(yard('sidewalk').length, 38 + 10)
  assert.deepEqual(yard('parking-space').map(({ place }) => inLot(cellNumber(place))), [[2, 14], [5, 14], [8, 14], [11, 14]])
  assert.ok(yard('parking-space').every(({ place }) => place.facing === 2), 'il davanti è a sud, verso la strada')
  assert.deepEqual(yard('parking-space').map((piece) => piece.number), [1, 2, 3, 4])
  // ciò che c'era all'inizio è pronto, e a toglierlo torna 0 € (CO-35)
  assert.ok(shop.furniture.every((piece) => piece.state === 'ready' && piece.paid === 0))
  assert.ok(structure.edges.every((edge) => edge.back === 0))
  assert.equal(structure.truckPath.length, 48)
  assert.deepEqual(structure.dockCells.map((cell) => inLot(cellNumber(cell))), [[17, 9], [18, 9], [19, 9], [17, 10], [18, 10], [19, 10]])
  assert.deepEqual(structure.lots, [0])
})

test('CO-08: tre aperture larghe due caselle, muri pieni verso l’esterno, divisori fra sala e retro', () => {
  const pieces = new Map<CatalogId, string[]>()
  for (const { piece, edge } of structure.edges) pieces.set(piece, [...(pieces.get(piece) ?? []), where(edge)])
  assert.deepEqual([...pieces].map(([piece, at]) => [piece, at.length]).sort(), [['structure-door', 2], ['structure-interior-door', 2], ['structure-partition', 3], ['structure-wall', 54]])
  assert.deepEqual(pieces.get('structure-door'), ['16,7 nord', '11,12 nord'])
  assert.deepEqual(pieces.get('structure-interior-door'), ['14,3 ovest', '14,4 ovest'])
  assert.deepEqual(pieces.get('structure-partition'), ['14,2 ovest', '14,5 ovest', '14,6 ovest'])
})
const where = (edge: Edge): string => `${edge.col - 48},${edge.row - 66} ${edge.side === 'north' ? 'nord' : 'ovest'}`

test('CO-09: edificio, scarico e posti auto ci sono già; casse, arredi e merce no', () => {
  assert.deepEqual([...new Set(shop.furniture.map((piece) => piece.model))].sort(), ['parking-space', 'sidewalk'])
  assert.deepEqual(shop.dock, [null, null, null, null, null, null])
  assert.deepEqual(shop.deliveries, [])
  assert.deepEqual(shop.people.map((person) => person.kind), ['owner'])
})

test('CO-10: sul marciapiede pubblico, lungo tutto l’isolato, a piedi si passa sempre', () => {
  for (const row of [85, 86]) for (let col = 1; col <= 120; col++) {
    assert.ok(canStand(plan, cellNumber({ col, row, floor: 0 }), 'customers'), `(${col}, ${row})`)
  }
})

test('su un terreno non comprato non cammina nessuno (CO-14)', () => {
  // la casella appena a ovest del lotto, quella appena a est, e quella appena a nord
  for (const [col, row] of [[0, 9], [25, 9], [9, 0]]) assert.equal(walks(col, row, 'squad'), false, `(${col}, ${row})`)
})

test('CO-11 e CO-12: i clienti stanno in sala e all’aperto, mai in retro, scarico e passaggio del camion', () => {
  const customers = count((col, row) => walks(col, row, 'customers')), squad = count((col, row) => walks(col, row, 'squad'))
  // dei 432 del lotto: meno retro 35, scarico 35, passaggio 48, posti auto 60
  assert.equal(customers, 432 - 35 - 35 - 48 - 60)
  // la squadra va dappertutto, tranne che sui sei posti dei colli e sui posti auto
  assert.equal(squad, 432 - 6 - 60)
  for (const [col, row] of LOT) {
    const use = structure.uses[rooms(col, row) - 1]
    if (use === 'back' || use === 'dock') assert.equal(walks(col, row, 'customers'), false, `(${col}, ${row})`)
  }
})

test('CO-12: dalla strada un cliente entra solo dall’ingresso e non trova nessuna via per il retro; la squadra con della merce da lì non passa mai', () => {
  const street = number(14, 18)
  const toSales = roadsTo(plan, [number(7, 7)], 'customers')
  const road = roadFrom(toSales, street, null)
  assert.ok(road)
  const entrance = road.map(inLot).findIndex(([col, row]) => rooms(col, row) === 1)
  assert.deepEqual(road.map(inLot)[entrance][1], 11, 'entra nella riga 11, passando dal muro sud')
  assert.ok([11, 12].includes(road.map(inLot)[entrance][0]), 'dalle colonne 11 e 12')
  assert.equal(stepsFrom(roadsTo(plan, [number(16, 4)], 'customers'), street), null)
  assert.notEqual(stepsFrom(roadsTo(plan, [number(16, 4)], 'squad'), street), null)
  // fra la casella davanti all'ingresso e quella di là c'è un passo; con la merce in mano si gira dallo scarico e dal retro: 5 a est, 6 a nord
  // fino al portone, 2 e 2 fino alla porta interna, uno per passarla, 2 e 7 fin dietro l'ingresso
  const steps = (who: Walkers, from: readonly [number, number], to: readonly [number, number]) => stepsFrom(roadsTo(plan, [number(...to)], who), number(...from))
  assert.deepEqual([steps('squad', [11, 12], [11, 11]), steps('carriers', [11, 12], [11, 11])], [1, 25])
  assert.deepEqual([steps('squad', [12, 11], [12, 12]), steps('carriers', [12, 11], [12, 12])], [1, 23], 'e lo stesso uscendo')
  const around = roadFrom(roadsTo(plan, [number(11, 11)], 'carriers'), number(11, 12), null)?.map(inLot).map(([col, row]) => rooms(col, row)) ?? []
  assert.deepEqual(around.filter((room, index) => room !== around[index - 1]), [0, 3, 2, 1], 'fuori, scarico, retro, sala')
})

test('CO-13: fra due sale passano tutti, dall’esterno in sala si entra, e verso un retro o lo scarico passa solo la squadra', () => {
  // lo stesso edificio, ma dove c'era il retro adesso c'è una seconda sala
  const other = buildPlan({ ...structure, uses: ['sales', 'sales', 'dock'] }, shop.furniture)
  const crosses = (where: Plan, who: Walkers, from: readonly [number, number], to: readonly [number, number]) =>
    stepsFrom(roadsTo(where, [number(...to)], who), number(...from)) === 1
  for (const [what, where, from, to, customers] of [
    ['fra due sale', other, [13, 3], [14, 3], true], ['fra una sala e l’esterno', other, [11, 12], [11, 11], true], ['fra una sala e lo scarico', other, [16, 6], [16, 7], false],
    ['fra sala e retro', plan, [13, 3], [14, 3], false], ['fra retro e scarico', plan, [16, 6], [16, 7], false],
  ] as const) {
    assert.equal(crosses(where, 'squad', from, to), true, what)
    assert.equal(crosses(where, 'customers', from, to), customers, what)
    // la merce passa da tutte le porte, tranne che da un ingresso (CO-12)
    assert.equal(crosses(where, 'carriers', from, to), what !== 'fra una sala e l’esterno', what)
  }
  // un ingresso largo due caselle che per metà dà su un retro, o sullo scarico, non è un ingresso
  for (const [use, room] of [['sales', 1], ['back', 2], ['dock', 3]] as const) {
    const floor = structure.rooms[0].slice()
    floor[number(12, 11)] = room
    assert.equal(crosses(buildPlan({ ...structure, rooms: [floor] }, []), 'customers', [11, 12], [11, 11]), use === 'sales', use)
  }
})

test('fra sala e retro, e fra retro e scarico, in ogni casella delle porte passa solo la squadra (CO-13)', () => {
  for (const [from, to] of [[[13, 3], [14, 3]], [[13, 4], [14, 4]], [[16, 6], [16, 7]], [[17, 6], [17, 7]]] as const) {
    assert.equal(stepsFrom(roadsTo(plan, [number(to[0], to[1])], 'squad'), number(from[0], from[1])), 1, `la squadra da (${from}) a (${to})`)
    assert.equal(stepsFrom(roadsTo(plan, [number(to[0], to[1])], 'customers'), number(from[0], from[1])), null)
  }
  // l'ingresso è per tutti
  for (const col of [11, 12]) assert.equal(stepsFrom(roadsTo(plan, [number(col, 11)], 'customers'), number(col, 12)), 1)
})

test('muri e divisori fermano tutti, da ogni lato dell’edificio (CO-29)', () => {
  for (const [from, to] of [[[7, 2], [7, 1]], [[2, 7], [1, 7]], [[7, 11], [7, 12]], [[13, 2], [14, 2]], [[13, 5], [14, 5]], [[20, 4], [21, 4]], [[13, 9], [14, 9]]] as const) {
    const [here, there] = [number(from[0], from[1]), number(to[0], to[1])]
    const steps = stepsFrom(roadsTo(plan, [there], 'squad'), here)
    assert.ok(steps === null || steps > 1, `da (${from}) a (${to}) si passa attraverso il muro`)
  }
})

test('sul marciapiede si cammina, su un posto auto no (CO-44)', () => {
  assert.ok(walks(5, 13, 'customers'))
  assert.equal(walks(3, 15, 'squad'), false)
})

test('le caselle accanto non escono dalla griglia, e da una riga non si passa a quella dopo', () => {
  const corner = cellNumber({ col: 1, row: 1, floor: 0 }), end = cellNumber({ col: 120, row: 1, floor: 0 })
  assert.deepEqual([0, 1, 2, 3].map((side) => cellBeside(corner, side as 0 | 1 | 2 | 3)), [-1, 1, 120, -1])
  assert.equal(cellBeside(end, 1), -1)
  // il piano di sopra comincia da capo
  assert.equal(cellBeside(cellNumber({ col: 5, row: 1, floor: 1 }), 0), -1)
})
