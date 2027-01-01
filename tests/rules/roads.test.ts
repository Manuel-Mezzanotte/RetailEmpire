import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellNumber, lot, type CatalogId, type Facing } from '../../src/shared/basics'
import { cellsBySpot, cellsToBuild, cellsToUse } from '../../src/rules/plan/access'
import { finishBuilding } from '../../src/rules/plan/building'
import { addFurniture } from '../../src/rules/plan/furniture'
import { cellBeside } from '../../src/rules/plan/cells'
import { buildPlan, canStand, noWall, planOf, type Placed, type Plan, type Walkers } from '../../src/rules/plan/plan'
import { arrivalFrom, roadFrom, roadsTo, stepsFrom } from '../../src/rules/plan/roads'
import { structureOf } from '../../src/rules/plan/structure'
import type { State } from '../../src/rules'
import { BESIDE_CRATE } from './by-hand'
import { at, inLot, newShop } from './shop'

const number = (col: number, row: number) => cellNumber(lot(col, row))
const road = (plan: Plan, from: readonly [number, number], to: readonly [number, number], who: Walkers = 'squad') =>
  roadFrom(roadsTo(plan, [number(...to)], who), number(...from), null)?.map(inLot)
const put = (state: State, model: CatalogId, col: number, row: number, facing: Facing = 2, stage: 'ghost' | 'parcel' | 'ready' = 'ready') =>
  addFurniture(state, { model, place: { ...at(col, row), facing }, paid: 100, state: stage })

test('PA-E9: da (11, 11) a (2, 3) sono 17 caselle, prima otto a nord e poi nove a ovest; al ritorno prima est e poi sud', () => {
  const plan = planOf(newShop())
  const there = road(plan, [11, 11], [2, 3])
  assert.equal(there?.length, 17)
  assert.deepEqual(there, [...[10, 9, 8, 7, 6, 5, 4, 3].map((row) => [11, row]), ...[10, 9, 8, 7, 6, 5, 4, 3, 2].map((col) => [col, 3])])
  const back = road(plan, [2, 3], [11, 11])
  assert.deepEqual(back, [...[3, 4, 5, 6, 7, 8, 9, 10, 11].map((col) => [col, 3]), ...[4, 5, 6, 7, 8, 9, 10, 11].map((row) => [11, row])])
})

test('PA-115: mai in diagonale, nemmeno fra due arredi che si toccano solo con lo spigolo', () => {
  const state = newShop()
  // due scaffali da una casella in (5, 5) e (6, 6): fra (5, 6) e (6, 5) si passa solo girandoci intorno
  put(state, 'wall-shelf-small', 5, 5)
  put(state, 'wall-shelf-small', 6, 6)
  const way = road(planOf(state), [5, 6], [6, 5])
  assert.equal(way?.length, 6)
  let here: readonly [number, number] = [5, 6]
  for (const next of way ?? []) { assert.equal(Math.abs(next[0] - here[0]) + Math.abs(next[1] - here[1]), 1); here = next }
})

test('PA-116: a parità di caselle vince la strada con meno curve', () => {
  const state = newShop()
  // da (4, 8) a (7, 5): uno scaffale in (4, 6) chiude la salita dritta, e in (7, 8) la strada verso est
  put(state, 'wall-shelf-small', 4, 6)
  put(state, 'wall-shelf-small', 7, 8)
  // restano solo strade con almeno due curve: si sale di uno, si va a est, si sale. Prima il nord
  assert.deepEqual(road(planOf(state), [4, 8], [7, 5]), [[4, 7], [5, 7], [6, 7], [7, 7], [7, 6], [7, 5]])
})

test('PA-116: com’era girato prima di partire non conta, ma camminando sì', () => {
  const plan = planOf(newShop())
  const map = roadsTo(plan, [number(8, 4)], 'squad')
  // da (5, 7) si può salire e poi girare, o andare a est e poi salire: una curva sola tutte e due
  assert.deepEqual(roadFrom(map, number(5, 7), null)?.map(inLot)[0], [5, 6], 'da fermo vince il nord')
  assert.deepEqual(roadFrom(map, number(5, 7), 1)?.map(inLot)[0], [6, 7], 'chi arriva andando a est tira dritto')
})

test('PA-116: lo stesso confronto sceglie fra due posti ugualmente vicini', () => {
  const plan = planOf(newShop())
  const nearest = (...goals: [number, number][]) => arrivalFrom(roadsTo(plan, goals.map(([col, row]) => number(col, row)).sort((a, b) => a - b), 'squad'), number(6, 6))
  assert.deepEqual(inLot(nearest([6, 9], [9, 6]) ?? 0), [9, 6], 'est prima di sud')
  assert.deepEqual(inLot(nearest([3, 6], [6, 3], [9, 6]) ?? 0), [6, 3], 'nord prima di tutti')
  assert.deepEqual(inLot(nearest([4, 5], [6, 9]) ?? 0), [6, 9], 'meno curve prima della direzione')
  assert.deepEqual(inLot(nearest([2, 2], [6, 9]) ?? 0), [6, 9], 'prima di tutto la distanza')
})

/** Tutte le strade più corte fino alla più vicina delle mete, cercate una per una: sono la risposta giusta, scritta in un altro modo. */
function everyShortest(plan: Plan, from: number, goals: ReadonlySet<number>, who: Walkers): Facing[][] {
  const open = (cell: number, side: Facing) => {
    const next = cellBeside(cell, side)
    return next >= 0 && canStand(plan, next, who) && noWall(plan, cell, side, who) ? next : null
  }
  let layer = new Map<number, Facing[][]>([[from, [[]]]])
  const seen = new Set([from])
  while (layer.size > 0) {
    const arrived = [...layer].filter(([cell]) => goals.has(cell)).flatMap(([, ways]) => ways)
    if (arrived.length > 0) return arrived
    const next = new Map<number, Facing[][]>()
    for (const [cell, ways] of layer) for (const side of [0, 1, 2, 3] as const) {
      const there = open(cell, side)
      if (there === null || seen.has(there)) continue
      next.set(there, [...(next.get(there) ?? []), ...ways.map((way) => [...way, side])])
    }
    for (const cell of next.keys()) seen.add(cell)
    if ([...next.values()].reduce((sum, ways) => sum + ways.length, 0) > 20_000) return []       // troppe: questo caso si salta
    layer = next
  }
  return []
}
const turnsOf = (way: readonly Facing[]) => way.filter((side, i) => i > 0 && way[i - 1] !== side).length
const best = (ways: readonly Facing[][]) => [...ways].sort((a, b) => turnsOf(a) - turnsOf(b) || (a.join() < b.join() ? -1 : 1))[0]

test('PA-116: su 300 negozi a caso la strada è quella che si trova provandole tutte', () => {
  let random = 7
  const upTo = (n: number) => { random = (Math.imul(random, 1_103_515_245) + 12_345) >>> 0; return Math.floor((random / 4_294_967_296) * n) }
  const structure = structureOf(newShop())
  let compared = 0, unreachable = 0
  for (let shop = 0; shop < 300; shop++) {
    // da 10 a 60 ostacoli da una casella nella sala, che è 12 × 10
    const shelves = Array.from({ length: 10 + upTo(51) }, (_, id): Placed =>
      ({ id, model: 'wall-shelf-small', number: id + 1, place: { ...at(2 + upTo(12), 2 + upTo(10)), facing: 2 }, state: 'ready' }))
    const plan = buildPlan(structure, shelves)
    const free = () => { for (;;) { const cell = number(2 + upTo(12), 2 + upTo(10)); if (canStand(plan, cell, 'squad')) return cell } }
    const from = free(), goals = [...new Set(Array.from({ length: 1 + upTo(3) }, free))].sort((a, b) => a - b)
    const ways = everyShortest(plan, from, new Set(goals), 'squad')
    const map = roadsTo(plan, goals, 'squad'), found = roadFrom(map, from, null)
    if (stepsFrom(map, from) === null) { unreachable++; assert.equal(ways.length, 0); assert.equal(found, null); continue }
    if (ways.length === 0) continue
    let here = from
    const cells = best(ways).map((side) => (here = cellBeside(here, side)))
    assert.deepEqual(found, cells, `negozio ${shop}: da ${inLot(from)} a ${goals.map((goal) => `(${inLot(goal)})`).join(' ')}`)
    compared++
  }
  assert.ok(compared > 200, `strade confrontate: ${compared}`)
  assert.ok(unreachable > 20, `casi senza strada: ${unreachable}`)
})

test('PA-117: per usare un arredo si va davanti ai suoi lati di accesso, per montarlo va bene ogni casella accanto', () => {
  const state = newShop()
  // il frigo a due porte 017, 2 × 1, in (6, 5) girato verso sud: si usa solo dal davanti
  const fridge = put(state, 'fridge-double-door', 6, 5, 2)
  const cells = (numbers: readonly number[]) => numbers.map(inLot)
  assert.deepEqual(cells(cellsToUse(planOf(state), fridge, 'squad')), [[6, 6], [7, 6]])
  assert.deepEqual(cells(cellsToBuild(planOf(state), fridge)), [[6, 4], [7, 4], [5, 5], [8, 5], [6, 6], [7, 6]])
  // da (3, 5) per montarlo basta arrivare a (5, 5); per usarlo bisogna girare davanti
  const nearest = (goals: readonly number[]) => inLot(arrivalFrom(roadsTo(planOf(state), goals, 'squad'), number(3, 5)) ?? 0)
  assert.deepEqual(nearest(cellsToBuild(planOf(state), fridge)), [5, 5])
  assert.deepEqual(nearest(cellsToUse(planOf(state), fridge, 'squad')), [6, 6])
})

test('PA-117: girando l’arredo gira anche il davanti (CO-03), e i due lati della gondola sono fronte e retro', () => {
  const state = newShop()
  // la gondola 005, 2 × 1, girata verso est: occupa una colonna e due righe
  const gondola = put(state, 'gondola-small', 6, 5, 1)
  const cells = (numbers: readonly number[]) => numbers.map(inLot)
  assert.deepEqual(cells(cellsToUse(planOf(state), gondola, 'customers')), [[5, 5], [7, 5], [5, 6], [7, 6]])
  assert.equal(canStand(planOf(state), number(6, 6), 'squad'), false)
  assert.equal(canStand(planOf(state), number(7, 5), 'squad'), true)
  // la cassa 108: i clienti davanti, la squadra dietro
  const checkout = put(state, 'checkout-compact', 9, 8, 3)
  assert.deepEqual(cells(cellsToUse(planOf(state), checkout, 'customers')), [[8, 8]])
  assert.deepEqual(cells(cellsToUse(planOf(state), checkout, 'squad')), [[10, 8]])
})

test('PA-117: di là da un muro non si monta e non si usa', () => {
  const state = newShop()
  // in (13, 9), contro il muro est della sala: di là c'è lo scarico, dove si cammina
  const shelf = put(state, 'wall-shelf-small', 13, 9, 3)
  assert.deepEqual(cellsToBuild(planOf(state), shelf).map(inLot), [[13, 8], [12, 9], [13, 10]])
})

test('ME-104: un collo si prende da ognuna delle caselle che ha accanto, se ci si può stare e se in mezzo non c’è un muro', () => {
  const state = newShop(), cells = (plan: Plan): string[][] => BESIDE_CRATE.map((_, spot) => cellsBySpot(plan, spot).map((cell) => inLot(cell).join()).sort())
  assert.deepEqual(cells(planOf(state)), BESIDE_CRATE.map((all) => [...all].sort()))
  const SEVENTH = ['19,11', '20,10', '20,12', '21,11']
  // due scaffali da deposito a ovest dei colli
  put(state, 'storage-rack-small', 16, 9, 3)
  put(state, 'storage-rack-small', 16, 10, 3)
  assert.deepEqual(cells(planOf(state)), [['17,8'], ['18,8'], ['19,8', '20,9'], ['17,11'], ['18,11'], ['19,11', '20,10'], SEVENTH])
  // un muro fra (18, 8) e il collo in (18, 9): da lì non lo si prende più
  state.plan.pieces.push({ edge: { ...at(18, 9), side: 'north' }, piece: 'structure-wall', paid: 0 })
  assert.deepEqual(cells(buildPlan(structureOf(state), state.furniture)), [['17,8'], [], ['19,8', '20,9'], ['17,11'], ['18,11'], ['19,11', '20,10'], SEVENTH])
})

test('su una sagoma pagata si cammina, sul suo pacco no (CO-49)', () => {
  const state = newShop()
  const ghost = put(state, 'wall-shelf-small', 6, 6, 2, 'ghost')
  assert.ok(canStand(planOf(state), number(6, 6), 'squad'))
  assert.ok(ghost.id > 0)
  put(state, 'wall-shelf-small', 8, 6, 2, 'parcel')
  assert.equal(canStand(planOf(state), number(8, 6), 'squad'), false)
})

test('due mete, o due modi di camminare, hanno mappe diverse; la stessa si fa una volta sola', () => {
  const plan = planOf(newShop())
  const map = roadsTo(plan, [number(3, 3)], 'squad')
  assert.equal(roadsTo(plan, [number(3, 3)], 'squad'), map)
  assert.notEqual(roadsTo(plan, [number(3, 3)], 'customers'), map)
  assert.notEqual(roadsTo(plan, [number(3, 3), number(4, 3)], 'squad'), map)
})

test('si tengono al massimo mille mappe, e buttarne una non cambia la strada', () => {
  const plan = planOf(newShop())
  const first = road(plan, [11, 11], [2, 3])
  for (let i = 0; i < 1_200; i++) roadsTo(plan, [cellNumber({ col: (i % 120) + 1, row: 1 + Math.floor(i / 120), floor: 0 })], 'squad')
  assert.equal(plan.roads.size, 1_000)
  assert.deepEqual(road(plan, [11, 11], [2, 3]), first)
})

/** Una sala divisa in due da una fila di scaffali in riga 6, con un varco dietro una cassa in (6, 6) e, se si vuole, un altro in fondo a est. */
function halves(stage: 'ghost' | 'parcel' | 'ready', other: boolean): { state: State; till: ReturnType<typeof put> } {
  const state = newShop()
  // la cassa guarda a est: chi serve sta in (5, 6), i clienti in (7, 6)
  const till = put(state, 'checkout-compact', 6, 6, 1, stage)
  for (let col = 2; col <= (other ? 12 : 13); col++) if (col !== 5 && col !== 6) put(state, 'wall-shelf-small', col, 6)
  return { state, till }
}
test('CL-161: un cliente gira intorno a una cassa montata anche se la strada è molto più lunga; il proprietario passa', () => {
  const { state } = halves('ready', true), from = [5, 8] as const, to = [5, 4] as const
  assert.equal(road(planOf(state), from, to, 'squad')?.length, 4)
  // fino a (13, 6) e ritorno: otto colonne di più all'andata e otto al ritorno
  const way = road(planOf(state), from, to, 'customers')
  assert.equal(way?.length, 20)
  assert.ok(way?.some(([col, row]) => col === 13 && row === 6))
  // «il più vicino» conta la strada che farà davvero (CL-58)
  assert.equal(stepsFrom(roadsTo(planOf(state), [number(...to)], 'customers'), number(...from)), 20)
})

test('CL-161: se non c’è un’altra strada passa di lì, e se è lì che deve andare ci va; chi ci si trova esce', () => {
  const { state } = halves('ready', false)
  assert.deepEqual(road(planOf(state), [5, 8], [5, 4], 'customers'), [[5, 7], [5, 6], [5, 5], [5, 4]])
  assert.deepEqual(road(planOf(halves('ready', true).state), [5, 8], [5, 6], 'customers'), [[5, 7], [5, 6]])
  assert.deepEqual(road(planOf(halves('ready', true).state), [5, 6], [5, 4], 'customers'), [[5, 5], [5, 4]])
})

test('CL-161: vale solo per le casse montate, e appena una è pronta la strada cambia', () => {
  for (const stage of ['ghost', 'parcel'] as const) assert.equal(road(planOf(halves(stage, true).state), [5, 8], [5, 4], 'customers')?.length, 4, stage)
  const { state, till } = halves('parcel', true)
  finishBuilding(state, till)
  assert.equal(road(planOf(state), [5, 8], [5, 4], 'customers')?.length, 20)
})

/** La strada di un cliente, trovata provando ogni casella finché niente migliora: prima le caselle da evitare, poi i passi, poi PA-116. */
function skirting(plan: Plan, from: number, goals: ReadonlySet<number>, shunned: ReadonlySet<number>): number[] | null | undefined {
  const NEVER = 1_000_000, cost = new Map<number, number>([...goals].map((goal) => [goal, 0])), inHall = Array.from({ length: 120 }, (_, index) => number(2 + (index % 12), 2 + Math.floor(index / 12)))
  const open = (cell: number, side: Facing): number | null => {
    const next = cellBeside(cell, side)
    return inHall.includes(next) && canStand(plan, next, 'customers') && noWall(plan, cell, side, 'customers') ? next : null
  }
  const step = (next: number): number => 1 + (shunned.has(next) && !goals.has(next) ? 1_000 : 0)
  for (let better = true; better;) {
    better = false
    for (const cell of inHall) if (!goals.has(cell) && canStand(plan, cell, 'customers')) for (const side of [0, 1, 2, 3] as const) {
      const next = open(cell, side)
      const all = next === null ? NEVER : (cost.get(next) ?? NEVER) + step(next)
      if (all < (cost.get(cell) ?? NEVER)) { cost.set(cell, all); better = true }
    }
  }
  if (!cost.has(from)) return null
  let ways: { readonly cell: number; readonly way: readonly Facing[] }[] = [{ cell: from, way: [] }]
  const done: Facing[][] = []
  while (ways.length > 0) {
    if (ways.length > 20_000) return undefined
    ways = ways.flatMap(({ cell, way }) => {
      if (goals.has(cell)) { done.push([...way]); return [] }
      return ([0, 1, 2, 3] as const).flatMap((side) => { const next = open(cell, side); return next !== null && cost.has(next) && cost.get(next)! + step(next) === cost.get(cell) ? [{ cell: next, way: [...way, side] }] : [] })
    })
  }
  let here = from
  return best(done).map((side) => (here = cellBeside(here, side)))
}
test('CL-161, PA-116: in 300 negozi a caso con delle casse, la strada di un cliente è quella che si trova provandole tutte', () => {
  let random = 11, compared = 0, round = 0, forced = 0
  const upTo = (n: number): number => { random = (Math.imul(random, 1_103_515_245) + 12_345) >>> 0; return Math.floor((random / 4_294_967_296) * n) }
  const structure = structureOf(newShop())
  for (let shop = 0; shop < 300; shop++) {
    const pieces = Array.from({ length: 15 + upTo(45) }, (_, id): Placed =>
      ({ id, model: id < 6 ? 'checkout-compact' : 'wall-shelf-small', number: id + 1, place: { ...at(2 + upTo(12), 2 + upTo(10)), facing: upTo(4) as Facing }, state: id === 5 ? 'parcel' : 'ready' }))
    const plan = buildPlan(structure, pieces), free = (): number => { for (;;) { const cell = number(2 + upTo(12), 2 + upTo(10)); if (canStand(plan, cell, 'customers')) return cell } }
    // chi serve sta dietro: dalla parte opposta a quella dove guarda la cassa. Si contano solo le prime cinque, montate
    const behind = pieces.slice(0, 5).map(({ place }) => cellBeside(cellNumber(place), ((place.facing + 2) % 4) as Facing))
    const shunned = new Set(behind.filter((cell, index) => canStand(plan, cell, 'squad') && noWall(plan, cellNumber(pieces[index].place), ((pieces[index].place.facing + 2) % 4) as Facing, 'squad')))
    const from = free(), goals = [...new Set(Array.from({ length: 1 + upTo(3) }, free))].sort((a, b) => a - b), found = roadFrom(roadsTo(plan, goals, 'customers'), from, null)
    // la sala ha un ingresso, e da fuori non si torna dentro da un'altra parte: la strada resta sempre in sala
    const right = skirting(plan, from, new Set(goals), shunned)
    if (right === undefined) continue
    assert.deepEqual(found?.map(inLot) ?? null, right?.map(inLot) ?? null, `negozio ${shop}: da ${inLot(from)} a ${goals.map((goal) => `(${inLot(goal)})`).join(' ')}`)
    if (found === null) continue
    compared++
    if (found.slice(0, -1).some((cell) => shunned.has(cell))) forced++
    else if (found.length !== roadFrom(roadsTo(plan, goals, 'squad'), from, null)?.length) round++
  }
  assert.ok(compared > 200 && round > 10 && forced > 5, `confrontate ${compared}, girano intorno ${round}, ci passano ${forced}`)
})
