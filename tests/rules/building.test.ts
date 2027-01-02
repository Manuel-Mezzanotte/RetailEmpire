// L'edificio che cresce e si rimpicciolisce, e le stanze (capitolo 2, «Edificio a porzioni» e «Stanze»). Prezzi, misure e caselle sono riscritti a
// mano dalle regole e dal disegno di CO-07: la sala è (2–13, 2–11), il retro (14–20, 2–6), lo scarico (14–20, 7–11).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PORTIONS, getStructure } from '../../src/catalog'
import { check, fingerprint, pack, readPage, snapshot, takeFrame, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { applyToPlan, checkGrow, checkShrink, growWork, planFrom, removalWork, shrinkWork, wallWork } from '../../src/rules/placement'
import { pay } from '../../src/rules/money/pay'
import { edgeNumber, fromRuns } from '../../src/rules/plan/cells'
import { removeFurniture } from '../../src/rules/plan/furniture'
import { buildPlan, canStand, planOf } from '../../src/rules/plan/plan'
import { cellNumber, lot, type CatalogId, type Edge, type Portion } from '../../src/shared/basics'
import type { Command, IndoorUse } from '../../src/shared/commands'
import type { RoomPage, RoomsPage } from '../../src/shared/pages/rooms'
import type { Reason } from '../../src/shared/reasons'
import { customerAt } from './errands'
import { E, S, put } from './placing'
import { inLot, must, newShop, order } from './shop'

type WallPlace = readonly [col: number, row: number, side: 'north' | 'west']
const WALL = 'structure-wall', PARTITION = 'structure-partition', DOOR = 'structure-door', INNER_DOOR = 'structure-interior-door', GLASS = 'structure-window'
const SALES = 1, BACK = 2
const edge = ([col, row, side]: WallPlace): Edge => ({ ...lot(col, row), side })
const growing = (portion: Portion, [col, row]: readonly [number, number], room: number | IndoorUse, cells: number, value = 0): Command => ({ do: 'building.grow', portion, at: lot(col, row), room, cost: cells * 2_500, value })
const shrinking = (portion: Portion, [col, row]: readonly [number, number], value = 0): Command => ({ do: 'building.shrink', portion, at: lot(col, row), value })
const putting = (piece: CatalogId, at: WallPlace, cost: number, value = 0): Command => ({ do: 'wall.put', piece, at: edge(at), cost, value })
const pieceAt = (state: State, at: WallPlace): CatalogId | null => state.plan.pieces.find((one) => edgeNumber(one.edge) === edgeNumber(edge(at)))?.piece ?? null
/** Le stanze: l'uso, e quante caselle. */
const rooms = (state: State): readonly (readonly [string, number])[] => state.plan.rooms.map(({ use, cells }) => [use, fromRuns(cells).length])
const cellsOf = (state: State, room: number): readonly string[] => fromRuns(state.plan.rooms[room - 1].cells).map((cell) => inLot(cell).join(','))
const START = [['sales', 120], ['back', 35], ['dock', 35]] as const
/** Una partita nuova con 10.000 € e il registro vuoto. */
function rich(): State {
  const state = newShop()
  applyDev(state, { do: 'dev.money', more: 850_000 })
  state.money.rows.length = 0
  return state
}
const rows = (state: State): unknown[] => state.money.rows.map(({ kind, amount, about }) => [kind, amount, about])
function refused(state: State, command: Command): Reason | null {
  const before = fingerprint(state), reply = order(state, command)
  assert.equal(fingerprint(state), before, 'un comando rifiutato non cambia niente (ME-102)')
  return reply.ok ? null : reply.why
}
/** Se ne va, come venduto. */
const take = (state: State, id: number): void => { removeFurniture(state, state.furniture.find((one) => one.id === id)!) }
/** Spende fino a restare con questi centesimi. */
const spend = (state: State, left: number): void => { pay(state, { kind: 'works', amount: left - state.money.balance, about: PARTITION }) }
/** La casella libera a ovest della sala. */
const WEST = [1, 5] as const

test('i numeri di CO-23 e CO-38: le porzioni sono di 1, 3 e 6 caselle per lato, e una casella al piano terra costa 25 €', () => {
  assert.deepEqual([PORTIONS, getStructure('structure-floor').price], [[1, 3, 6], 2_500])
})

test('CO-E12 e CO-23: per riempire le venti caselle accanto al retro bastano quattro clic da 3 × 3, e si pagano solo quelle che non sono ancora edificio', () => {
  const state = rich()
  for (const [at, cells, cost] of [[[21, 2], 9, 22_500], [[21, 4], 6, 15_000], [[22, 2], 3, 7_500], [[22, 4], 2, 5_000]] as const) {
    const { balance } = state.money
    // la sagoma dice già quanto costa; una cifra vecchia non passa
    const work = growWork(planOf(state), { portion: 3, room: BACK }, lot(at[0], at[1]))
    assert.deepEqual('code' in work ? work : [work.cells.length, work.price, work.back], [cells, cost, 0])
    assert.deepEqual(refused(state, { ...growing(3, at, BACK, cells), cost: 22_501 } as Command), { code: 'cost.changed', now: cost })
    must(state, growing(3, at, BACK, cells))
    assert.equal(state.money.balance, balance - cost)
  }
  assert.equal(1_000_000 - state.money.balance, 50_000)
  assert.deepEqual(rooms(state), [['sales', 120], ['back', 55], ['dock', 35]])
  assert.deepEqual(rows(state), [22_500, 15_000, 7_500, 5_000].map((cost) => ['works', 0 - cost, 'structure-floor']))
  // tutta edificio: un quinto clic lì non fa niente
  assert.deepEqual(refused(state, growing(3, [22, 3], BACK, 0)), { code: 'building.already' })
})

test('CO-24 e CO-25: il muro fra le caselle nuove e la loro stanza sparisce, e l’edificio si richiude da solo', () => {
  const state = rich()
  must(state, growing(3, [21, 2], BACK, 9))
  for (const row of [2, 3, 4]) assert.deepEqual([pieceAt(state, [21, row, 'west']), pieceAt(state, [24, row, 'west'])], [null, WALL], `riga ${row}`)
  for (const col of [21, 22, 23]) assert.deepEqual([pieceAt(state, [col, 2, 'north']), pieceAt(state, [col, 5, 'north'])], [WALL, WALL], `colonna ${col}`)
  // gli altri restano com'erano
  assert.deepEqual([pieceAt(state, [21, 5, 'west']), pieceAt(state, [14, 2, 'west'])], [WALL, PARTITION])
  // subito: ci si cammina, e ci si posa (CO-20)
  assert.ok(canStand(planOf(state), cellNumber(lot(23, 2)), 'squad'))
  must(state, { do: 'furniture.buy', model: 'storage-rack-small', place: { ...lot(22, 2), facing: S }, cost: getCost(state, 'storage-rack-small') })
})
const getCost = (state: State, model: CatalogId): number => (readPage(state, { page: 'build' }) as unknown as { items: { model: string; price: number }[] }).items.find((one) => one.model === model)!.price

test('CO-24: una stanza nuova tocca l’edificio con un lato, si aggiunge a clic, e verso le altre ha un divisorio; ci si entra aprendo una porta', () => {
  const state = rich()
  assert.deepEqual(refused(state, growing(1, [23, 5], 'back', 1)), { code: 'building.apart' })
  // in un angolo non basta
  assert.deepEqual(refused(state, growing(1, [1, 1], 'sales', 1)), { code: 'building.apart' })
  const room = must(state, growing(3, [21, 2], 'sales', 9))
  assert.equal(room, 4, 'le tre di prima tengono il loro numero')
  assert.deepEqual(rooms(state), [...START, ['sales', 9]])
  for (const row of [2, 3, 4]) assert.equal(pieceAt(state, [21, row, 'west']), PARTITION)
  // il secondo clic si aggiunge a lei: deve toccare lei, non un'altra
  assert.deepEqual(refused(state, growing(1, [21, 6], room, 1)), { code: 'room.apart' })
  must(state, growing(1, [21, 5], room, 1))
  assert.deepEqual([cellsOf(state, room).length, pieceAt(state, [21, 5, 'north']), pieceAt(state, [21, 5, 'west'])], [10, null, PARTITION])
  // chiusa: nessuno ci arriva, e quindi lì non si posa niente. Con una porta sì
  assert.equal(order(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(22, 2), facing: S }, cost: getCost(state, 'wall-shelf-small') }).ok, false)
  const pages = readPage(state, { page: 'rooms' }) as RoomsPage
  assert.deepEqual(pages.rooms, [
    { room: 1, use: 'sales', number: 1, cells: 120 }, { room: 2, use: 'back', number: null, cells: 35 }, { room: 3, use: 'dock', number: null, cells: 35 }, { room: 4, use: 'sales', number: 2, cells: 10 },
  ])
})

test('CO-24 e CO-80: le caselle nuove fanno un pezzo solo con la loro stanza, e prima si toglie ciò che sparirebbe con il muro', () => {
  const state = rich()
  // le 3 × 3 in (21, 2) toccano il retro, non la sala; in (1, 1) è il contrario
  assert.deepEqual(refused(state, growing(3, [21, 2], SALES, 9)), { code: 'room.apart' })
  assert.deepEqual(refused(state, growing(1, [1, 1], SALES, 1)), { code: 'room.apart' })
  for (const room of [0, 3, 4, 9]) assert.deepEqual(refused(state, growing(1, WEST, room, 1)), { code: 'impossible' }, `stanza ${room}`)
  must(state, putting(GLASS, [2, 5, 'west'], 15_000))
  // nel muro che sparisce, e in quello che finirebbe fra due stanze
  for (const room of [SALES, 'back'] as const) assert.deepEqual(refused(state, growing(1, WEST, room, 1)), { code: 'wall.first', piece: GLASS })
  // accanto sì: la finestra dà ancora fuori
  must(state, growing(1, [1, 4], SALES, 1))
  // anche una porta: si legge se è l'ingresso o il portone
  must(state, putting(DOOR, [2, 8, 'west'], 40_000))
  assert.deepEqual(refused(state, growing(1, [1, 9], SALES, 1)), { code: 'wall.first', piece: DOOR, door: 'entrance' })
  must(state, putting(DOOR, [21, 3, 'west'], 40_000))
  assert.deepEqual(refused(state, growing(3, [21, 2], BACK, 9)), { code: 'wall.first', piece: DOOR, door: 'loading' })
})

test('CO-24 e CO-31: ciò che è appeso a un muro che sparisce si toglie prima; se il muro diventa un divisorio resta', () => {
  const state = rich(), id = put(state, ['wall-clock', 2, 5, E]), why = { code: 'sell.holds', furniture: { id, model: 'wall-clock', number: 1 } }
  assert.deepEqual(refused(state, growing(1, WEST, SALES, 1)), why)
  must(state, growing(1, WEST, 'back', 1))
  assert.equal(pieceAt(state, [2, 5, 'west']), PARTITION)
})

test('CO-23: le caselle nuove vanno su asfalto libero del proprio lotto; posti auto, scarico e passaggio prima si spostano', () => {
  const state = rich()
  const parking = state.furniture.find(({ model }) => model === 'parking-space')!
  for (const [at, portion, room, why] of [
    [[0, 5], 1, SALES, { code: 'place.notYours' }], [[-1, 5], 3, SALES, { code: 'place.notYours' }],
    [[2, 13], 3, SALES, { code: 'place.taken', by: { id: parking.id, model: 'parking-space', number: 1 } }],
    [[19, 5], 3, BACK, { code: 'place.wrongRoom', needs: 'dockClear' }],
    [[21, 6], 3, BACK, { code: 'place.truckBlocked' }],
  ] as const) {
    assert.deepEqual(refused(state, growing(portion, at, room, portion * portion)), why, String(at))
    // la sagoma dice la stessa cosa, sulla copia della vista
    assert.deepEqual(checkGrow(planFrom(snapshot(state)), { portion, room }, lot(at[0], at[1]), state.money.balance), why, String(at))
  }
  // un arredo all'aperto, anche se è ancora in viaggio
  const row = put(state, ['cart-row', 21, 2, E], 'ghost')
  assert.deepEqual(refused(state, growing(3, [21, 2], BACK, 9)), { code: 'place.taken', by: { id: row, model: 'cart-row', number: 1 } })
})

test('CO-23 e CO-126: su un terreno appena comprato si costruisce subito', () => {
  const state = rich()
  assert.deepEqual(refused(state, growing(6, [-5, 2], SALES, 36)), { code: 'place.notYours' })
  must(state, { do: 'lot.buy', lot: 1, cost: 300_000 })
  // fra la sala e il terreno c'è la colonna 1
  assert.deepEqual(refused(state, growing(6, [-5, 2], SALES, 36)), { code: 'room.apart' })
  must(state, growing(6, [-4, 2], SALES, 36))
  assert.deepEqual(rooms(state)[0], ['sales', 156])
  assert.equal(state.money.balance, 1_000_000 - 300_000 - 90_000)
})

test('CO-23 e CO-35: il marciapiede coperto sparisce e rende l’80% di quanto si era pagato, che entra per primo; quello dell’inizio rende 0 €', () => {
  const state = rich(), paved = (): number => state.furniture.filter(({ model }) => model === 'sidewalk').length
  const before = paved()
  // (2, 12) è marciapiede dell'inizio, e sta sotto la facciata
  must(state, growing(1, [2, 12], SALES, 1))
  assert.deepEqual([paved(), rows(state)], [before - 1, [['works', -2_500, 'structure-floor']]])
  // uno comprato a 40 €: ne tornano 32. Nella fase 2 non si vende ancora, e ce lo mette la prova
  state.furniture.find(({ model, place }) => model === 'sidewalk' && cellNumber(place) === cellNumber(lot(3, 12)))!.paid = 4_000
  spend(state, 100)
  assert.deepEqual(refused(state, growing(1, [3, 12], SALES, 1, 0)), { code: 'cost.changed', now: 3_200 })
  // con 1 € in cassa bastano i 32 che tornano: una casella ne costa 25
  must(state, growing(1, [3, 12], SALES, 1, 3_200))
  assert.deepEqual([state.money.balance, rows(state).slice(-2)], [800, [['resale', 3_200, 'sidewalk'], ['works', -2_500, 'structure-floor']]])
  assert.deepEqual(refused(state, growing(1, [4, 12], SALES, 1)), { code: 'money.short', missing: 1_700 })
})

test('CO-51 e CO-48: ingrandendo non si chiude la strada a nessuno, e davanti a una porta si resta liberi', () => {
  const state = rich()
  // l'ingresso è largo due, in (11, 12): una sala nuova davanti lo metterebbe fra due stanze
  assert.deepEqual(refused(state, growing(1, [11, 12], 'sales', 1)), { code: 'wall.first', piece: DOOR, door: 'entrance' })
  // davanti alla facciata ci sono due righe di marciapiede: chiuse a est e a ovest della porta, dalla strada non ci si arriva più
  for (const at of [[13, 12], [13, 13], [10, 12]] as const) must(state, growing(1, at, SALES, 1))
  assert.deepEqual(refused(state, growing(1, [10, 13], SALES, 1)), { code: 'place.closesWay', to: 'entrance', others: 0 })
})

test('CO-34: rimpicciolendo spariscono le caselle e i loro muri, il resto si richiude, e torna l’80% di ciò che si era comprato', () => {
  const state = rich()
  must(state, growing(3, [21, 2], BACK, 9))
  const { balance } = state.money, work = shrinkWork(planOf(state), 3, lot(22, 2))
  // la porzione esce dall'edificio: contano solo le sei caselle che copre. 6 × 20 €
  assert.deepEqual('code' in work ? work : [work.cells.length, work.back], [6, 12_000])
  assert.deepEqual(refused(state, shrinking(3, [22, 2], 11_999)), { code: 'cost.changed', now: 12_000 })
  must(state, shrinking(3, [22, 2], 12_000))
  assert.deepEqual([state.money.balance - balance, rooms(state)[1], rows(state).slice(1)], [12_000, ['back', 38], [['resale', 12_000, 'structure-floor']]])
  for (const row of [2, 3, 4]) assert.deepEqual([pieceAt(state, [22, row, 'west']), pieceAt(state, [24, row, 'west'])], [WALL, null])
  // le caselle dell'inizio rendono 0 €: qui tre comprate e tre di prima
  must(state, shrinking(3, [20, 2], 6_000))
  assert.deepEqual([rooms(state)[1], pieceAt(state, [20, 3, 'west']), state.plan.bought], [['back', 32], WALL, []])
  assert.ok(canStand(planOf(state), cellNumber(lot(20, 3)), 'customers'), 'è di nuovo asfalto: prima era il retro')
})

test('CO-34 e CO-80: la parte è vuota e senza porte né finestre, e ciò che resta è un pezzo solo', () => {
  const state = rich()
  assert.deepEqual(refused(state, shrinking(3, [22, 2])), { code: 'place.noFloor' })
  // l'ingresso, il portone, una vetrata
  assert.deepEqual(refused(state, shrinking(1, [11, 11])), { code: 'wall.first', piece: DOOR, door: 'entrance' })
  assert.deepEqual(refused(state, shrinking(1, [16, 6])), { code: 'wall.first', piece: DOOR, door: 'loading' })
  assert.deepEqual(refused(state, shrinking(1, [13, 3])), { code: 'wall.first', piece: INNER_DOOR })
  must(state, putting(GLASS, [2, 3, 'west'], 15_000))
  assert.deepEqual(refused(state, shrinking(1, [2, 3])), { code: 'wall.first', piece: GLASS })
  // un arredo, anche se è ancora in viaggio
  const shelf = put(state, ['wall-shelf-small', 2, 7, E], 'ghost')
  assert.deepEqual(refused(state, shrinking(1, [2, 7])), { code: 'building.notEmpty' })
  take(state, shelf)
  // una striscia di tre caselle: tolta quella in mezzo, la punta resterebbe da sola
  for (const col of [21, 22, 23]) must(state, growing(1, [col, 2], BACK, 1))
  assert.deepEqual(refused(state, shrinking(1, [22, 2], 2_000)), { code: 'building.splits' })
  assert.deepEqual(checkShrink(planFrom(snapshot(state)), 1, lot(22, 2)), { code: 'building.splits' })
  must(state, shrinking(1, [23, 2], 2_000))
  must(state, shrinking(1, [22, 2], 2_000))
})

test('CO-34 e CO-26: se ciò che resta di una stanza è in due parti le stanze sono due; una tolta tutta non c’è più', () => {
  const state = rich()
  // il retro in due, passando dalla sala: le righe 2–6 senza la colonna 19, che confina solo con il retro e con lo scarico
  for (const row of [2, 3, 4, 5]) must(state, shrinking(1, [20, row]))
  assert.deepEqual(rooms(state), [['sales', 120], ['back', 31], ['dock', 35]])
  const room = must(state, growing(1, WEST, 'back', 1))
  assert.deepEqual([room, rooms(state)[3]], [4, ['back', 1]])
  must(state, shrinking(1, WEST, 2_000))
  assert.deepEqual([rooms(state).length, pieceAt(state, [2, 5, 'west'])], [3, WALL])
})

test('CO-34, CO-50 e CO-124: chi è dove l’edificio arriva si sposta fuori, chi è nella parte che sparisce dentro ciò che resta, nella casella più vicina', () => {
  const state = rich()
  state.people[0].cell = cellNumber(lot(22, 2))
  must(state, growing(3, [21, 2], BACK, 9))
  assert.deepEqual(inLot(state.people[0].cell), [22, 1])
  state.people[0].cell = cellNumber(lot(23, 3))
  must(state, shrinking(3, [21, 2], 18_000))
  assert.deepEqual(inLot(state.people[0].cell), [20, 3])
})

test('CO-113 e CO-34: le tinte di ciò che sparisce spariscono, le altre restano', () => {
  const state = rich()
  must(state, { do: 'paint', spots: [{ floor: lot(20, 3) }, { floor: lot(19, 3) }, { wall: edge([21, 3, 'west']), side: 0 }, { wall: edge([20, 2, 'north']), side: 1 }, { wall: edge([19, 2, 'north']), side: 1 }], tint: 12 })
  must(state, shrinking(1, [20, 2]))
  must(state, shrinking(1, [20, 3]))
  assert.deepEqual(state.plan.floorTints.map(({ cell }) => inLot(cell)), [[19, 3]])
  assert.deepEqual(state.plan.wallTints.map(({ edge: { col, row, side } }) => [col - 48, row - 66, side]), [[19, 2, 'north']])
})

test('CO-28: una stanza cambia uso se ogni arredo può ancora starci, se resta un ingresso e se dentro non ci sono clienti', () => {
  const state = rich(), using = (room: number, use: IndoorUse): Command => ({ do: 'room.use', room, use }), card = (room: number): RoomPage => readPage(state, { page: 'room', of: room }) as RoomPage
  const other = must(state, growing(3, [21, 2], 'sales', 9))
  must(state, putting(INNER_DOOR, [21, 3, 'west'], 14_000, 0))
  // ci si arriva solo passando dal retro, dove i clienti non vanno: ma uno scaffale lo devono raggiungere
  assert.deepEqual(refused(state, using(SALES, 'back')), { code: 'wall.lastEntrance' })
  assert.deepEqual(card(SALES).can.change, { code: 'wall.lastEntrance' })
  // il retro è l'unico in cui arriva la merce
  assert.deepEqual(refused(state, using(BACK, 'sales')), { code: 'place.closesWay', to: 'dock', others: 0 })
  for (const [room, use] of [[3, 'sales'], [SALES, 'sales'], [9, 'back'], [0, 'back']] as const) assert.deepEqual(refused(state, using(room, use)), { code: 'impossible' })
  assert.deepEqual([card(3).can.change, readPage(state, { page: 'room', of: 9 })], [{ code: 'impossible' }, null])
  const customer = customerAt(state, 22, 3)
  assert.deepEqual([card(other).can.change, refused(state, using(other, 'back'))], [{ code: 'room.customers' }, { code: 'room.customers' }])
  // uscito dalla stanza
  customer.cell = cellNumber(lot(5, 5))
  assert.equal(card(other).can.change, null)
  const { balance } = state.money
  must(state, using(other, 'back'))
  assert.deepEqual([rooms(state)[3], state.money.balance], [['back', 9], balance])
  // adesso i retri sono due: il primo può diventare una sala, e la merce arriva all'altro passandoci
  must(state, using(BACK, 'sales'))
  const till = put(state, ['checkout-compact', 9, 9, E])
  assert.deepEqual(refused(state, using(SALES, 'back')), { code: 'room.cannotHold', use: 'back', furniture: { id: till, model: 'checkout-compact', number: 1 } })
})

test('CO-28 e CO-13: cambiata la stanza, lo stesso pezzo da ingresso diventa portone e viceversa', () => {
  const state = rich(), other = must(state, growing(3, [21, 2], 'sales', 9)), at = [24, 3, 'west'] as const
  must(state, putting(DOOR, at, 40_000))
  const door = (): unknown => (readPage(state, { page: 'wall', of: edge(at) }) as unknown as { door: string }).door
  assert.equal(door(), 'entrance')
  must(state, { do: 'room.use', room: other, use: 'back' })
  assert.equal(door(), 'loading')
})

test('CO-27 e CO-26: un divisorio che taglia in due una stanza ne fa due con lo stesso uso; finché resta un passaggio la stanza è una', () => {
  const state = rich()
  for (const row of [2, 3, 4, 5, 6, 7, 8, 9, 10]) must(state, putting(PARTITION, [7, row, 'west'], 6_000))
  assert.deepEqual(rooms(state), START)
  must(state, putting(PARTITION, [7, 11, 'west'], 6_000))
  // la parte più grande tiene il numero 1: a est ci sono sette colonne, a ovest cinque
  assert.deepEqual([rooms(state), cellsOf(state, 4)[0]], [[['sales', 70], START[1], START[2], ['sales', 50]], '2,2'])
  // con una porta si entra, e torna l'80% del divisorio che copre; tolta, torna un divisorio: le stanze restano due (CO-30)
  must(state, putting(INNER_DOOR, [7, 5, 'west'], 14_000, 4_800))
  must(state, { do: 'wall.remove', at: edge([7, 5, 'west']), value: 11_200 })
  assert.deepEqual([pieceAt(state, [7, 5, 'west']), rooms(state).length], [PARTITION, 4])
  // tolto un divisorio c'è un varco, e le due sale sono di nuovo una; quello richiuso da solo rende 0 €
  must(state, { do: 'wall.remove', at: edge([7, 5, 'west']), value: 0 })
  assert.deepEqual([pieceAt(state, [7, 5, 'west']), rooms(state)], [null, START])
  must(state, { do: 'wall.remove', at: edge([7, 6, 'west']), value: 4_800 })
})

test('CO-27 e CO-28: se si uniscono una sala e un retro sceglie il giocatore, e vale ciò che vale per cambiare uso', () => {
  const state = rich(), between = [14, 5, 'west'] as const, page = () => readPage(state, { page: 'wall', of: edge(between) }) as unknown as { joins: unknown; can: { remove: unknown } }
  const removing = (becomes?: IndoorUse): Command => ({ do: 'wall.remove', at: edge(between), value: 0, ...(becomes ? { becomes } : {}) })
  // un secondo retro, a cui la merce arriva passando dal primo
  must(state, growing(3, [21, 2], 'back', 9))
  must(state, putting(INNER_DOOR, [21, 3, 'west'], 14_000))
  assert.deepEqual([page().joins, page().can.remove], [{ sales: null, back: { code: 'wall.lastEntrance' } }, null])
  // prima si sceglie
  assert.deepEqual([refused(state, removing()), refused(state, removing('back'))], [{ code: 'impossible' }, { code: 'wall.lastEntrance' }])
  // uno scaffale da retro in sala non può stare
  const rack = put(state, ['storage-rack-small', 17, 2, S])
  assert.deepEqual(refused(state, removing('sales')), { code: 'room.cannotHold', use: 'sales', furniture: { id: rack, model: 'storage-rack-small', number: 1 } })
  take(state, rack)
  must(state, { do: 'paint', spots: [{ floor: lot(3, 3) }], tint: 4 })
  must(state, removing('sales'))
  assert.deepEqual(rooms(state), [['sales', 155], ['dock', 35], ['back', 9]])
  // lo scarico ha un altro numero, ma è sempre lo stesso
  assert.deepEqual(snapshot(state).structure.uses, ['sales', 'dock', 'back'])
  assert.deepEqual([state.plan.floorTints.length, check(state)], [1, []])
})

test('CO-33 e CO-30: dentro i pezzi si spostano gratis: dov’era una porta torna un divisorio, dov’era un divisorio resta un varco', () => {
  const state = rich(), { balance } = state.money, moving = (from: WallPlace, to: WallPlace, becomes?: IndoorUse): Command => ({ do: 'wall.move', from: edge(from), to: edge(to), ...(becomes ? { becomes } : {}) })
  must(state, moving([14, 4, 'west'], [14, 6, 'west']))
  assert.deepEqual([4, 6].map((row) => pieceAt(state, [14, row, 'west'])), [PARTITION, INNER_DOOR])
  // una porta interna anche dove il muro non c'è ancora
  must(state, moving([14, 6, 'west'], [6, 6, 'north']))
  assert.deepEqual([pieceAt(state, [14, 6, 'west']), pieceAt(state, [6, 6, 'north']), rooms(state)], [PARTITION, INNER_DOOR, START])
  // il divisorio fra sala e retro: si unirebbero, e qui non va bene nessuna delle due
  assert.deepEqual(refused(state, moving([14, 5, 'west'], [8, 5, 'west'])), { code: 'impossible' })
  assert.deepEqual(refused(state, moving([14, 5, 'west'], [8, 5, 'west'], 'back')), { code: 'wall.lastEntrance' })
  must(state, growing(3, [21, 2], 'back', 9))
  must(state, putting(INNER_DOOR, [21, 3, 'west'], 14_000))
  must(state, moving([14, 5, 'west'], [8, 5, 'west'], 'sales'))
  assert.deepEqual([pieceAt(state, [14, 5, 'west']), pieceAt(state, [8, 5, 'west']), rooms(state)[0]], [null, PARTITION, ['sales', 155]])
  assert.equal(state.money.balance, balance - 22_500 - 14_000, 'si pagano solo le caselle e la porta')
})

test('CO-80 e CO-127: un pezzo di dentro va dentro, non passa sotto un arredo, e non divide ciò che è largo più di un bordo', () => {
  const state = rich(), inside = { code: 'place.wrongRoom', needs: 'inside' }
  for (const at of [[5, 12, 'north'], [1, 5, 'west'], [14, 9, 'west']] as const) assert.deepEqual(refused(state, putting(PARTITION, at, 6_000)), inside, String(at))
  assert.deepEqual(refused(state, putting(GLASS, [8, 5, 'west'], 15_000)), { code: 'wall.needsOuter' })
  assert.deepEqual(refused(state, putting(PARTITION, [14, 5, 'west'], 6_000)), { code: 'wall.same', piece: PARTITION })
  const shelf = put(state, ['fridge-double-door', 5, 5, S])
  assert.deepEqual(refused(state, putting(PARTITION, [6, 5, 'west'], 6_000)), { code: 'place.taken', by: { id: shelf, model: 'fridge-double-door', number: 1 } })
  // l'ingresso è largo due, e comincia in (11, 12): un divisorio lungo la colonna 12 lo darebbe a due stanze
  for (const row of [2, 3, 4, 5, 6, 7, 8, 9, 10]) must(state, putting(PARTITION, [12, row, 'west'], 6_000))
  assert.deepEqual(refused(state, putting(PARTITION, [12, 11, 'west'], 6_000)), { code: 'wall.first', piece: DOOR, door: 'entrance' })
})

test('CO-127 e CO-26: ogni pezzo di dentro chiude una stanza; un ingresso interno a due ante sta fra due stanze, e tolto torna un divisorio', () => {
  const plan = planOf(newShop()), DOUBLE = 'structure-interior-double-door'
  const work = (piece: CatalogId, at: WallPlace) => wallWork(plan, { piece }, edge(at))
  for (const [piece, price] of [[PARTITION, 6_000], ['structure-partition-with-window', 8_000], ['structure-low-wall', 4_000], ['structure-glass-partition', 12_000], [INNER_DOOR, 14_000]] as const) {
    const found = work(piece, [6, 6, 'north'])
    assert.deepEqual('code' in found ? found : [found.price, found.back, found.joins, found.structure.uses.length], [price, 0, false, 3], piece)
  }
  const found = work(DOUBLE, [14, 5, 'west'])
  assert.deepEqual('code' in found ? found : [found.price, found.covers.length], [30_000, 2])
  assert.deepEqual([work(DOUBLE, [6, 6, 'north']), work(DOUBLE, [14, 6, 'west'])], [{ code: 'wall.tooShort' }, { code: 'wall.tooShort' }])
  if ('code' in found) return
  const after = buildPlan(found.structure, plan.furniture), removed = removalWork(after, edge([14, 6, 'west']))
  assert.equal(after.doors.filter(({ entrance }) => entrance).length, 1, 'non conta come ingresso')
  assert.deepEqual('code' in removed ? removed : [removed.back, removed.joins, removed.structure.edges.filter(({ edge: { col, row, side } }) => side === 'west' && col === 62 && row > 70 && row < 73).map(({ piece }) => piece)], [24_000, false, [PARTITION, PARTITION]])
})

test('PA-94: un negozio cresciuto, diviso e ristretto si salva e si riapre uguale, e la copia della vista è la stessa pianta', () => {
  const state = rich(), copy = planFrom(snapshot(state))
  takeFrame(state)
  const room = must(state, growing(3, [21, 2], 'back', 9))
  must(state, putting(INNER_DOOR, [21, 3, 'west'], 14_000))
  must(state, growing(1, [2, 12], SALES, 1))
  must(state, growing(1, [21, 5], room, 1))
  must(state, shrinking(1, [23, 4], 2_000))
  assert.deepEqual(state.plan.bought, [{ paid: 2_500, cells: [68, 69, 70, 71].flatMap((row) => { const first = (row - 1) * 120 + 68; return row < 70 ? [first, 3] : row === 70 ? [first, 2] : [first, 1] }).concat([(78 - 1) * 120 + 49, 1]) }])
  for (const change of takeFrame(state).changes) applyToPlan(copy, change)
  for (const table of ['rooms', 'stand', 'solid', 'passes'] as const) assert.deepEqual(copy[table], planOf(state)[table], table)
  const again = unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
  assert.equal(fingerprint(again), fingerprint(state))
})
