// I lavori sui muri come comandi: mettere, spostare, demolire (capitolo 2, «Muri, porte e vetrate»), i due colori aziendali e il nome del negozio. I prezzi e i
// bordi sono riscritti a mano da CO-38 e dal disegno di CO-07. Perché un pezzo non può stare lì lo prova walls.test.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STRUCTURE } from '../../src/catalog'
import { advance, apply, fingerprint, pack, snapshot, summaryOf, takeFrame, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { canBuy } from '../../src/rules/growth/open'
import { pay } from '../../src/rules/money/pay'
import { checkRemoval, removalWork } from '../../src/rules/placement'
import { edgeNumber } from '../../src/rules/plan/cells'
import { planOf } from '../../src/rules/plan/plan'
import { setWake } from '../../src/rules/time/wakes'
import { sendTo } from '../../src/rules/walk/walk'
import { cellNumber, lot, type CatalogId, type Edge } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { Reason } from '../../src/shared/reasons'
import { customerAt } from './errands'
import { E, N, S, put, shopWith } from './placing'
import { inLot, must, newShop, order, pass, sound } from './shop'
import { BACK, COST, DOOR, GLASS, LARGE, SMALL, WALL } from './wall-prices'

type WallPlace = readonly [col: number, row: number, side: 'north' | 'west']
/** Con quanto si comincia (PA-27). */
const START = 150_000
const ENTRANCE: WallPlace = [11, 12, 'north'], PORTONE: WallPlace = [16, 7, 'north']
const edge = ([col, row, side]: WallPlace): Edge => ({ ...lot(col, row), side })

const putting = (piece: CatalogId, at: WallPlace, cost: number, value = 0): Command => ({ do: 'wall.put', piece, at: edge(at), cost, value })
const moving = (from: WallPlace, to: WallPlace): Command => ({ do: 'wall.move', from: edge(from), to: edge(to) })
const removing = (at: WallPlace, value: number): Command => ({ do: 'wall.remove', at: edge(at), value })
/** Il pezzo che sta su quel bordo, e quanto si è pagato. */
function pieceAt(state: State, at: WallPlace): [CatalogId, number] | null {
  const found = state.plan.pieces.find((piece) => edgeNumber(piece.edge) === edgeNumber(edge(at)))
  return found ? [found.piece, found.paid] : null
}
const rows = (state: State): unknown[] => state.money.rows.map(({ kind, amount, about }) => [kind, amount, about])
const refused = (state: State, command: Command): Reason | null => {
  const before = fingerprint(state), reply = order(state, command)
  assert.equal(fingerprint(state), before, 'un comando rifiutato non cambia niente (ME-102)')
  return reply.ok ? null : reply.why
}
/** Un negozio nuovo che comincia con questi centesimi. */
const withBalance = (cents: number): State => { const state = newShop(); state.money.start = state.money.balance = cents; return state }
const rich = (state = newShop()): State => { applyDev(state, { do: 'dev.money', more: 1_000_000 }); state.money.rows.length = 0; return state }

test('CO-128: un clic paga il pezzo nuovo e fa tornare l’80% del vecchio, che entra per prima; il bordo che avanza si richiude', () => {
  const state = newShop()
  must(state, putting(LARGE, [4, 12, 'north'], COST[LARGE]))
  assert.deepEqual([state.money.balance, pieceAt(state, [4, 12, 'north']), pieceAt(state, [5, 12, 'north'])], [START - COST[LARGE], [LARGE, COST[LARGE]], null], 'largo due bordi, è un pezzo solo')
  takeFrame(state)
  // la vetrata copre la seconda metà della finestra grande: la prima torna muro
  must(state, putting(GLASS, [5, 12, 'north'], COST[GLASS], BACK[LARGE]))
  assert.equal(state.money.balance, START - COST[LARGE] + BACK[LARGE] - COST[GLASS])
  assert.deepEqual([pieceAt(state, [4, 12, 'north']), pieceAt(state, [5, 12, 'north'])], [[WALL, 0], [GLASS, COST[GLASS]]])
  assert.deepEqual(rows(state), [['works', 0 - COST[LARGE], LARGE], ['resale', BACK[LARGE], LARGE], ['works', 0 - COST[GLASS], GLASS]])
  // la vista riceve l'edificio nuovo, con quanto tornerebbe
  const { changes } = takeFrame(state), structure = changes.flatMap((change) => (change.is === 'structure' ? [change.structure] : []))
  assert.equal(structure.length, 1)
  assert.deepEqual(structure[0].edges.find((one) => edgeNumber(one.edge) === edgeNumber(edge([5, 12, 'north']))), { edge: edge([5, 12, 'north']), piece: GLASS, opens: false, back: BACK[GLASS] })
})

test('CO-128: basta avere la differenza, anche se da solo il pezzo nuovo costa di più', () => {
  // dopo aver pagato la vetrata, della finestra grande bisogna avere ciò che la vetrata non rende: con un centesimo di meno manca quello
  const enough = COST[GLASS] + COST[LARGE] - BACK[GLASS], short = withBalance(enough - 1), just = withBalance(enough)
  for (const state of [short, just]) must(state, putting(GLASS, [4, 12, 'north'], COST[GLASS]))
  assert.deepEqual(refused(short, putting(LARGE, [4, 12, 'north'], COST[LARGE], BACK[GLASS])), { code: 'money.short', missing: 1 })
  must(just, putting(LARGE, [4, 12, 'north'], COST[LARGE], BACK[GLASS]))
  assert.equal(just.money.balance, 0)
})

test('CO-128: tutti e due gli importi si leggono prima del clic: se uno è cambiato non si fa niente, e si legge quello di adesso', () => {
  const state = newShop()
  must(state, putting(LARGE, [4, 12, 'north'], COST[LARGE]))
  assert.deepEqual(refused(state, putting(GLASS, [4, 12, 'north'], COST[GLASS] - 1, BACK[LARGE])), { code: 'cost.changed', now: COST[GLASS] })
  assert.deepEqual(refused(state, putting(GLASS, [4, 12, 'north'], COST[GLASS], BACK[LARGE] - 1)), { code: 'cost.changed', now: BACK[LARGE] })
  // prima il motivo per cui lì non può stare, poi la cifra
  assert.deepEqual(refused(state, putting(LARGE, [5, 12, 'north'], 1, 1)), { code: 'wall.same', piece: LARGE })
  must(state, putting(GLASS, [4, 12, 'north'], COST[GLASS], BACK[LARGE]))
})

test('CO-128: il pezzo nuovo ha gli stessi colori del muro che copre; uno largo prende quello del suo primo bordo', () => {
  const state = newShop(), side = (col: number, seen: 0 | 1) => ({ wall: edge([col, 12, 'north']), side: seen })
  must(state, { do: 'paint', spots: [side(4, 0), side(4, 1)], tint: 12 })
  must(state, { do: 'paint', spots: [side(5, 0)], tint: 7 })
  const tints = (col: number) => state.plan.wallTints.find((wall) => edgeNumber(wall.edge) === edgeNumber(edge([col, 12, 'north'])))?.tints ?? null
  must(state, putting(GLASS, [4, 12, 'north'], COST[GLASS]))
  assert.deepEqual([tints(4), tints(5)], [[12, 12], [7, null]], 'uno stretto non tocca i vicini')
  must(state, putting(LARGE, [4, 12, 'north'], COST[LARGE], BACK[GLASS]))
  assert.deepEqual([tints(4), tints(5), tints(6)], [[12, 12], [12, 12], null])
  // e dove comincia su un muro mai dipinto, torna il colore di partenza
  must(state, moving([4, 12, 'north'], [3, 12, 'north']))
  assert.deepEqual([tints(3), tints(4), tints(5)], [null, null, [12, 12]])
})

test('CO-30: una finestra prende il posto del muro, e quando si toglie o si sposta il muro si richiude da solo, gratis', () => {
  const state = newShop(), before = structuredClone(state.plan.pieces)
  must(state, putting(LARGE, [6, 12, 'north'], COST[LARGE]))
  assert.equal(state.plan.pieces.length, before.length - 1, 'un pezzo al posto di due')
  must(state, moving([6, 12, 'north'], [2, 8, 'west']))
  assert.deepEqual([6, 7].map((col) => pieceAt(state, [col, 12, 'north'])), [[WALL, 0], [WALL, 0]])
  assert.deepEqual([pieceAt(state, [2, 8, 'west']), pieceAt(state, [2, 9, 'west'])], [[LARGE, COST[LARGE]], null])
  must(state, removing([2, 8, 'west'], BACK[LARGE]))
  assert.deepEqual(state.plan.pieces, before, 'e i muri sono di nuovo quelli dell’inizio, nello stesso ordine')
})

test('CO-31: prima si toglie ciò che è appeso: il pezzo di muro non si toglie, non si sposta e non si cambia; e nemmeno l’ingresso sotto la sua pensilina', () => {
  const state = rich()
  must(state, putting(GLASS, [5, 12, 'north'], COST[GLASS]))
  // un orologio sul lato di dentro del muro a sud, uno sulla facciata: guardano ognuno dalla sua parte
  const inside = put(state, ['wall-clock', 5, 11, N])
  const holds = { code: 'sell.holds', furniture: { id: inside, model: 'wall-clock', number: 1 } }
  assert.deepEqual(refused(state, removing([5, 12, 'north'], BACK[GLASS])), holds)
  assert.deepEqual(refused(state, moving([5, 12, 'north'], [8, 12, 'north'])), holds)
  assert.deepEqual(refused(state, putting(SMALL, [5, 12, 'north'], COST[SMALL], BACK[GLASS])), holds)
  assert.deepEqual(refused(state, putting(LARGE, [4, 12, 'north'], COST[LARGE], BACK[GLASS])), holds, 'anche se lo copre solo in parte')
  // sul muro accanto no, e nemmeno uno che è appeso a un altro muro della stessa casella
  must(state, putting(GLASS, [6, 12, 'north'], COST[GLASS]))
  const other = shopWith(['wall-clock', 2, 11, E])
  must(other, putting(GLASS, [2, 12, 'north'], COST[GLASS]))
  assert.deepEqual(refused(other, putting(GLASS, [2, 11, 'west'], COST[GLASS])), { code: 'sell.holds', furniture: { id: other.furniture.at(-1)!.id, model: 'wall-clock', number: 1 } })
  // da fuori: l'insegna luminosa sulla facciata guarda la strada
  const front = shopWith(['wall-clock', 7, 12, S])
  assert.equal(refused(front, putting(GLASS, [7, 12, 'north'], COST[GLASS]))?.code, 'sell.holds')

  const covered = rich(shopWith(['entrance-canopy', 10, 12, S]))
  assert.deepEqual(refused(covered, moving(ENTRANCE, [4, 12, 'north'])), { code: 'sell.holds', furniture: { id: covered.furniture.at(-1)!.id, model: 'entrance-canopy', number: 1 } })
  // il muro accanto alla porta, sotto la stessa pensilina, si cambia
  must(covered, putting(GLASS, [10, 12, 'north'], COST[GLASS]))
})

test('CO-32: l’unico ingresso si può spostare, ma non demolire né cambiare; con due sì, finché ne resta uno', () => {
  const state = rich(), last: Reason = { code: 'wall.lastEntrance' }
  assert.deepEqual(refused(state, removing(ENTRANCE, 0)), last)
  assert.deepEqual(refused(state, removing([12, 12, 'north'], 0)), last, 'anche cliccando la sua seconda metà')
  assert.deepEqual(refused(state, putting(GLASS, ENTRANCE, COST[GLASS])), last)
  must(state, putting(DOOR, [4, 12, 'north'], COST[DOOR]))
  must(state, removing(ENTRANCE, 0))
  assert.deepEqual(refused(state, removing([4, 12, 'north'], BACK[DOOR])), last)
  must(state, moving([4, 12, 'north'], [2, 5, 'west']))
  assert.deepEqual(planOf(state).doors.filter(({ entrance }) => entrance).map(({ cells }) => cells.length > 0), [true])
})

test('CO-33: spostare un pezzo del muro esterno è gratis, anche con il saldo sotto zero, e il pezzo resta com’è', () => {
  const state = newShop()
  must(state, putting(GLASS, [4, 12, 'north'], COST[GLASS]))
  pay(state, { kind: 'works', amount: -200_000, about: null })
  const { balance } = state.money, count = state.money.rows.length
  must(state, moving([4, 12, 'north'], [18, 2, 'north']))
  must(state, moving(ENTRANCE, [3, 12, 'north']))
  must(state, moving(PORTONE, [18, 7, 'north']))
  assert.deepEqual([state.money.balance, state.money.rows.length], [balance, count])
  assert.deepEqual([pieceAt(state, [18, 2, 'north']), pieceAt(state, [3, 12, 'north']), pieceAt(state, [18, 7, 'north'])], [[GLASS, COST[GLASS]], [DOOR, 0], [DOOR, 0]])
  assert.deepEqual([ENTRANCE, [12, 12, 'north'], PORTONE, [17, 7, 'north']].map((at) => pieceAt(state, at as WallPlace)), Array(4).fill([WALL, 0]))
  // di ciò che copre torna l'80%, anche se spostarlo è gratis
  must(state, putting(WALL, [18, 2, 'north'], 0, BACK[GLASS]))
  assert.equal(state.money.balance, balance + BACK[GLASS])
})

test('CO-33: i muri pieni e i pezzi interni non si spostano, e un pezzo che non c’è più nemmeno', () => {
  const state = newShop()
  assert.deepEqual(refused(state, moving([5, 12, 'north'], [6, 12, 'north'])), { code: 'impossible' })
  assert.deepEqual(refused(state, moving([14, 4, 'west'], [14, 2, 'west'])), { code: 'impossible' })
  assert.deepEqual(refused(state, moving([5, 5, 'north'], [6, 12, 'north'])), { code: 'gone' })
  assert.deepEqual(refused(state, moving(ENTRANCE, ENTRANCE)), null, 'rimesso dov’è non cambia niente')
})

test('CO-35: togliendo un pezzo torna l’80% di quanto si era pagato; per ciò che c’era all’inizio, niente', () => {
  const state = rich(), start = state.money.balance
  for (const [piece, at] of [[SMALL, [3, 12, 'north']], [LARGE, [5, 12, 'north']], [GLASS, [8, 12, 'north']], [DOOR, [2, 5, 'west']]] as const) {
    const { balance } = state.money, paid = COST[piece], back = BACK[piece]
    must(state, putting(piece, at, paid))
    // prima del clic si legge la stessa cifra
    const seen = removalWork(planOf(state), edge(at))
    assert.deepEqual('code' in seen ? seen : [seen.back, seen.price, seen.covers.map((one) => one.piece)], [back, 0, [piece]])
    assert.deepEqual(refused(state, removing(at, back + 1)), { code: 'cost.changed', now: back })
    must(state, removing(at, back))
    assert.equal(state.money.balance, balance - paid + back, piece)
  }
  // dei quattro pezzi se n'è perso un quinto
  assert.equal(state.money.balance, start - (COST[SMALL] + COST[LARGE] + COST[GLASS] + COST[DOOR]) / 5)
  assert.deepEqual(rows(state).slice(-2), [['works', 0 - COST[DOOR], DOOR], ['resale', BACK[DOOR], DOOR]])
  // la porta dell'inizio: niente torna, e niente si scrive nel conto
  must(state, putting(DOOR, [4, 12, 'north'], COST[DOOR]))
  const { length } = state.money.rows
  must(state, removing(ENTRANCE, 0))
  assert.equal(state.money.rows.length, length)
})

test('CO-80 e SC-45: un muro esterno pieno non si demolisce, e un pezzo interno nella fase 1 nemmeno; il motivo c’è già prima del clic', () => {
  const state = newShop(), cases: [WallPlace, Reason][] = [
    [[5, 12, 'north'], { code: 'wall.closesBuilding' }], [[14, 9, 'west'], { code: 'wall.closesBuilding' }],
    [[14, 2, 'west'], { code: 'impossible' }], [[14, 4, 'west'], { code: 'impossible' }], [[5, 5, 'north'], { code: 'gone' }],
    [ENTRANCE, { code: 'wall.lastEntrance' }], [PORTONE, { code: 'place.closesWay', to: 'dock', others: 0 }],
  ]
  for (const [at, why] of cases) {
    assert.deepEqual(checkRemoval(planOf(state), edge(at)), why, String(at))
    assert.deepEqual(refused(state, removing(at, 0)), why, String(at))
  }
})

test('CO-38: quanto costa ogni pezzo di muro della fase 1; divisori, muretti, pareti di vetro, porte interne e porta automatica non si comprano ancora', () => {
  for (const [piece, price] of Object.entries(COST)) {
    const state = rich()
    if (piece === WALL) must(state, putting(GLASS, [4, 12, 'north'], COST[GLASS]))
    const { balance } = state.money, back = piece === WALL ? BACK[GLASS] : 0
    must(state, putting(piece, [4, 12, 'north'], price, back))
    assert.equal(state.money.balance, balance - price + back, piece)
  }
  for (const [piece, price] of [['structure-partition', 1_500], ['structure-low-wall', 1_000], ['structure-glass-partition', 3_500], ['structure-interior-door', 8_000], ['structure-automatic-door', 120_000]] as const) {
    assert.deepEqual(refused(rich(), putting(piece, [4, 12, 'north'], price)), { code: 'impossible' }, piece)
    assert.deepEqual(refused(rich(), putting(piece, [14, 3, 'west'], price)), { code: 'impossible' }, piece)
  }
  // e ciò che non è un muro nemmeno
  for (const { id } of STRUCTURE.filter((one) => !(one.id in COST))) assert.equal(canBuy(newShop(), id) && refused(rich(), putting(id, [4, 12, 'north'], 0)) === null, false, id)
})

test('SO-79: dal primo giorno, con i soldi dell’inizio, c’è qualcosa che si vede e costa meno di 100 €', () => {
  const state = newShop(), before = structuredClone(state.plan.pieces)
  assert.equal(state.money.balance, START)
  assert.ok(COST[SMALL] < 10_000 && canBuy(state, SMALL))
  must(state, putting(SMALL, [3, 12, 'north'], COST[SMALL]))
  assert.notDeepEqual(state.plan.pieces, before)
  assert.equal(state.money.balance, START - COST[SMALL])
  must(state, { do: 'paint', spots: [{ room: lot(5, 5), all: 'walls' }], tint: 14 })
  assert.equal(state.money.balance, START - COST[SMALL], 'e dipingere è gratis')
})

test('CO-50: un cliente che è dentro quando la porta cambia posto esce da quella nuova, e uno che è fuori entra di lì', () => {
  const state = newShop(), guest = customerAt(state, 10, 10)
  /** Le caselle da cui passa, fino in fondo. */
  const walk = (col: number, row: number, changes: () => void = () => {}): readonly string[] => {
    const cells: string[] = []
    sendTo(state, guest, cellNumber(lot(col, row)))
    pass(state, 0.5)
    changes()
    while (guest.wake !== null) { advance(state, state.now + 100); cells.push(inLot(guest.cell).join(',')) }
    assert.deepEqual(inLot(guest.cell), [col, row])
    // arrivato, aspetta
    setWake(state, 'person', guest, state.now + 100_000_000)
    sound(state)
    return cells
  }
  const through = (cells: readonly string[], ...some: readonly string[]): boolean => some.some((cell) => cells.includes(cell))
  // la porta di sempre ha fuori (11, 12) e (12, 12); quella nuova, sul lato ovest, ha fuori (1, 5) e (1, 6)
  const out = walk(14, 16), back = walk(10, 10, () => must(state, moving(ENTRANCE, [2, 5, 'west'])))
  assert.deepEqual([through(out, '11,12', '12,12'), through(out, '1,5', '1,6')], [true, false])
  assert.deepEqual([through(back, '11,11', '12,11'), through(back, '1,5', '1,6')], [false, true])
  // e se la si sposta di nuovo mentre esce, cambia strada un'altra volta
  assert.ok(through(walk(14, 16, () => must(state, moving([2, 5, 'west'], [4, 12, 'north']))), '4,12', '5,12'))
})

test('una porta non si apre davanti a uno scaffale, e un comando fatto male non passa', () => {
  const state = shopWith(['wall-shelf-small', 5, 11, N])
  assert.deepEqual(refused(state, putting(DOOR, [5, 12, 'north'], COST[DOOR])), { code: 'place.doorBlocked' })
  assert.deepEqual(refused(state, moving(ENTRANCE, [4, 12, 'north'])), { code: 'place.doorBlocked' })
  for (const odd of [
    { do: 'wall.put', piece: GLASS, at: { ...edge([5, 12, 'north']), side: 'south' }, cost: COST[GLASS], value: 0 }, { do: 'wall.put', piece: 'wall-shelf-small', at: edge([5, 12, 'north']), cost: 0, value: 0 },
    { do: 'wall.put', piece: GLASS, at: { ...edge([5, 12, 'north']), floor: 3 }, cost: COST[GLASS], value: 0 }, { do: 'wall.put', piece: GLASS, at: edge([5, 12, 'north']), cost: COST[GLASS] },
    { do: 'wall.move', from: edge(ENTRANCE), to: { ...edge([5, 12, 'north']), col: 53.5 } }, { do: 'wall.remove', at: null, value: 0 },
  ]) assert.ok(['impossible', 'wall.needsOuter'].includes(refused(state, odd as never)?.code ?? ''), JSON.stringify(odd))
  // nella partita entra solo ciò che è di un bordo
  const at = { ...edge([7, 12, 'north']), note: 'di troppo' }
  must(state, { do: 'wall.put', piece: GLASS, at, cost: COST[GLASS], value: 0 })
  at.col = 1
  assert.deepEqual(state.plan.pieces.find(({ piece }) => piece === GLASS)?.edge, edge([7, 12, 'north']))
})

test('PA-94: un negozio con i muri cambiati si salva e si riapre uguale', () => {
  const state = rich()
  must(state, putting(GLASS, [4, 12, 'north'], COST[GLASS]))
  must(state, moving(ENTRANCE, [2, 5, 'west']))
  must(state, { do: 'paint', spots: [{ room: lot(5, 5), all: 'floor' }, { wall: edge([4, 12, 'north']), side: 1 }], tint: 9 })
  const again = unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
  assert.equal(fingerprint(again), fingerprint(state))
  assert.deepEqual(planOf(again).doors, planOf(state).doors)
})

// ------------------------------------------------------------ i due colori aziendali

test('SC-64 e PA-21: i due colori si cambiano gratis, fra i sei della guida e diversi fra loro', () => {
  const state = newShop(), { balance } = state.money
  takeFrame(state)
  must(state, { do: 'shop.colors', main: 27, second: 25 })
  assert.deepEqual([state.shop.main, state.shop.second, state.money.balance], [27, 25, balance])
  assert.deepEqual(takeFrame(state).changes, [{ is: 'colors', at: state.now, main: 27, second: 25 }])
  for (const [main, second] of [[27, 27], [23, 25], [27, 30], [27, 3], [-1, 25]] as const) assert.deepEqual(refused(state, { do: 'shop.colors', main, second }), { code: 'impossible' }, `${main} e ${second}`)
  // tutti e sei, in ogni coppia: 24, 25, 26, 27, 28 e 29
  for (let main = 24; main < 30; main++) for (let second = 24; second < 30; second++) if (main !== second) must(state, { do: 'shop.colors', main, second })
})

// ------------------------------------------------------------ il nome del negozio

test('PA-26 e SC-64: il nome del negozio si cambia gratis e quando si vuole, e la vista lo sa subito; simbolo e colori restano', () => {
  const state = newShop(), { money: { balance }, shop: { symbol, main, second } } = state
  takeFrame(state)
  for (const [typed, name] of [['Da Marta e figli', 'Da Marta e figli'], ['  Supermercato Dell’Angolo ', "Supermercato Dell'Angolo"], ['Bi', 'Bi']]) {
    assert.deepEqual(apply(state, { do: 'shop.name', name: typed }), { ok: true })
    assert.deepEqual(takeFrame(state).changes, [{ is: 'name', at: state.now, name }])
    assert.deepEqual([state.shop.name, summaryOf(state).shop, snapshot(state).shop.name], [name, name, name])
  }
  assert.deepEqual([state.money.balance, state.shop.symbol, state.shop.main, state.shop.second], [balance, symbol, main, second])
  // il formato è quello di prima: riaprendo la copia il nome nuovo c'è
  assert.equal(unpack(structuredClone(pack(state))).shop.name, 'Bi')
})

test('PA-19: un nome che non va bene si rifiuta dicendo perché, e resta quello di prima', () => {
  const state = newShop(), before = state.shop.name, print = fingerprint(state)
  for (const [name, why] of [
    ['', { code: 'name.malformed', is: 'empty' }], [' a ', { code: 'name.malformed', is: 'short' }], ['a'.repeat(25), { code: 'name.malformed', is: 'long' }], ['& -', { code: 'name.malformed', is: 'noLetters' }],
    ['Da @ Marta @', { code: 'name.notOnSign', signs: ['@'] }], ['@#$%€!?', { code: 'name.notOnSign', signs: ['@', '#', '$', '%', '€'] }],
  ] as const) assert.deepEqual(refused(state, { do: 'shop.name', name }), why, `«${name}»`)
  // questo il tablet non lo manda mai
  assert.deepEqual(refused(state, { do: 'shop.name', name: 12 } as never), { code: 'impossible' })
  assert.deepEqual([state.shop.name, fingerprint(state)], [before, print])
})
