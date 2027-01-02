// I terreni intorno al lotto (capitolo 2, «Altro terreno»): quali ci sono, quali si possono comprare, e che cosa succede appena pagati. Le misure e
// i prezzi sono riscritti a mano dalla tabella e dal disegno di CO-14.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOTS } from '../../src/catalog'
import { fingerprint, pack, readPage, snapshot, takeFrame, unpack, type State } from '../../src/rules'
import { checkPlacement, lotOpen } from '../../src/rules/placement'
import { canStand, planOf } from '../../src/rules/plan/plan'
import { roadsTo, stepsFrom } from '../../src/rules/plan/roads'
import { cellNumber, lot, type CatalogId, type Cell, type Place } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { LotsPage } from '../../src/shared/pages/lots'
import type { Reason } from '../../src/shared/reasons'
import { S } from './placing'
import { must, newShop, order } from './shop'

/** In ordine di numero: il modello, le caselle da un angolo all'altro contate dall'isolato, il prezzo. */
const TABLE: readonly (readonly [number, CatalogId, readonly [number, number], readonly [number, number], number])[] = [
  [1, 'lot-small', [37, 67], [48, 84], 300_000], [2, 'lot-small', [73, 67], [84, 84], 300_000],
  [3, 'lot-medium', [37, 37], [60, 66], 1_000_000], [4, 'lot-medium', [61, 37], [84, 66], 1_000_000],
  [5, 'lot-large', [1, 37], [36, 84], 3_000_000], [6, 'lot-large', [85, 37], [120, 84], 3_000_000],
  [7, 'lot-extra-large', [1, 1], [120, 36], 8_000_000],
]
const priceOf = (number: number): number => TABLE[number - 1][4]
const buying = (number: number): Command => ({ do: 'lot.buy', lot: number, cost: priceOf(number) })
const withBalance = (cents: number): State => { const state = newShop(); state.money.start = state.money.balance = cents; return state }
const lotsPage = (state: State) => (readPage(state, { page: 'lots' }) as LotsPage).lots
const ground = (col: number, row: number): Cell => ({ col, row, floor: 0 })
const refused = (state: State, command: Command): Reason | null => {
  const before = fingerprint(state), reply = order(state, command)
  assert.equal(fingerprint(state), before, 'un comando rifiutato non cambia niente (ME-102)')
  return reply.ok ? null : reply.why
}

test('CO-14: l’isolato è di 120 per 84 caselle, e gli otto terreni lo coprono tutto, senza buchi e senza sovrapporsi', () => {
  const owners = new Map<string, number>()
  for (const { number, at, width, depth } of LOTS) for (let col = at.col; col < at.col + width; col++) for (let row = at.row; row < at.row + depth; row++) {
    assert.equal(owners.get(`${col},${row}`), undefined, `(${col}, ${row}) è di due terreni`)
    owners.set(`${col},${row}`, number)
  }
  assert.equal(owners.size, 120 * 84)
  for (const [number, model, [west, north], [east, south]] of TABLE) {
    assert.equal(LOTS[number].model, model)
    assert.deepEqual([[west, north], [east, north], [west, south], [east, south]].map((corner) => owners.get(corner.join(','))), [number, number, number, number])
  }
  // quello di partenza sta in mezzo, contro la strada
  assert.deepEqual([[49, 67], [72, 84]].map((corner) => owners.get(corner.join(','))), [0, 0])
})

test('CO-15 e CO-E11: all’inizio si possono comprare i due piccoli e i due medi, non i grandi e non l’extra grande', () => {
  const state = withBalance(20_000_000)
  assert.deepEqual(lotsPage(state).map(({ lot: number, model, price, open, can }) => [number, model, price, open, can.buy?.code ?? null]), [
    [1, 'lot-small', 300_000, true, null], [2, 'lot-small', 300_000, true, null], [3, 'lot-medium', 1_000_000, true, null], [4, 'lot-medium', 1_000_000, true, null],
    [5, 'lot-large', 3_000_000, false, 'lot.apart'], [6, 'lot-large', 3_000_000, false, 'lot.apart'], [7, 'lot-extra-large', 8_000_000, false, 'lot.apart'],
  ])
  for (const number of [5, 6, 7]) assert.deepEqual(refused(state, buying(number)), { code: 'lot.apart' })
  // con il piccolo a ovest si arriva al grande accanto, non a quello dall'altra parte; con un medio all'extra grande
  must(state, buying(1))
  assert.deepEqual([5, 6, 7].map((number) => lotOpen({ lots: state.plan.lots }, LOTS[number])), [true, false, false])
  must(state, buying(3))
  assert.deepEqual([5, 6, 7].map((number) => lotOpen({ lots: state.plan.lots }, LOTS[number])), [true, false, true])
  // toccarsi in un angolo non basta: il piccolo a ovest e il medio a est si toccano solo passando dal lotto
  assert.equal(lotOpen({ lots: [1] }, LOTS[4]), false)
})

test('CO-15 e CO-E11: comprati tutti e sette si sono spesi 166.000 €, e il lotto è di 10.080 caselle', () => {
  const state = withBalance(16_600_000)
  for (const number of [4, 2, 6, 7, 3, 1, 5]) must(state, buying(number))
  assert.equal(state.money.balance, 0)
  assert.deepEqual(state.plan.lots, [0, 1, 2, 3, 4, 5, 6, 7])
  assert.equal(state.plan.lots.reduce((sum, number) => sum + LOTS[number].width * LOTS[number].depth, 0), 10_080)
  assert.deepEqual([lotsPage(state), refused(state, { do: 'lot.buy', lot: 7, cost: 8_000_000 })], [[], { code: 'impossible' }])
  // nel registro c'è una riga per ognuno, sotto «Terreno»; e non pesano sull'utile (SO-17)
  assert.deepEqual(state.money.rows.filter(({ kind }) => kind === 'land').map(({ amount, about, profit }) => [amount, about, profit]).slice(0, 2), [[-1_000_000, 'lot-medium', 0], [-300_000, 'lot-small', 0]])
  // riaperta è la stessa partita
  assert.equal(fingerprint(unpack(pack(state))), fingerprint(state))
})

test('CO-16: il prezzo e le caselle si leggono prima; con pochi soldi si legge quanto manca, e una cifra vecchia non passa', () => {
  const state = withBalance(1_240_000), medium = lotsPage(state).find(({ lot: number }) => number === 4)!
  // il disegno di SC-47: con 12.400 €, «Dopo te ne restano 2.400,00 €»
  assert.deepEqual(medium, { lot: 4, model: 'lot-medium', width: 24, depth: 30, cells: 720, price: 1_000_000, after: 240_000, open: true, can: { buy: null } })
  assert.deepEqual(refused(state, { do: 'lot.buy', lot: 4, cost: 900_000 }), { code: 'cost.changed', now: 1_000_000 })
  must(state, buying(4))
  assert.equal(state.money.balance, 240_000)
  // tocca il suo lotto, quindi niente lucchetto: mancano i soldi
  const small = lotsPage(state).find(({ lot: number }) => number === 2)!
  assert.deepEqual([small.open, small.after, small.can.buy], [true, null, { code: 'money.short', missing: 60_000 }])
  assert.deepEqual(refused(state, buying(2)), { code: 'money.short', missing: 60_000 })
  for (const wrong of [0, 4, 8, -1]) assert.deepEqual(refused(state, { do: 'lot.buy', lot: wrong, cost: 0 }), { code: 'impossible' })
})

test('CO-126 e CO-17: appena pagato il terreno è asfaltato: ci si cammina, ci si costruisce, e l’asfalto non costa niente', () => {
  const state = withBalance(1_000_000), east = ground(80, 75), parking = { model: 'parking-space' }, place: Place = { ...ground(74, 70), facing: S }
  assert.equal(canStand(planOf(state), cellNumber(east), 'customers'), false)
  assert.deepEqual(checkPlacement(planOf(state), parking, place, 1_000_000), { code: 'place.notYours' })
  takeFrame(state)
  must(state, buying(2))
  assert.equal(state.money.balance, 700_000)
  const plan = planOf(state)
  assert.equal(canStand(plan, cellNumber(east), 'customers'), true)
  assert.equal(checkPlacement(plan, parking, place, 1_000_000), null)
  // senza niente in mezzo: dal terreno nuovo si arriva a piedi al passaggio del camion e all'ingresso
  const road = roadsTo(plan, [cellNumber(lot(11, 12))], 'squad')
  assert.ok(stepsFrom(road, cellNumber(east)) !== null)
  // la vista lo riceve subito, e chi riapre lo trova
  const told = takeFrame(state).changes.flatMap((change) => (change.is === 'structure' ? [change.structure.lots] : []))
  assert.deepEqual([told, snapshot(state).structure.lots], [[[0, 2]], [0, 2]])
})

test('CO-18: un terreno non si rivende: nessun comando lo toglie, e non torna fra quelli da comprare', () => {
  const state = withBalance(300_000)
  must(state, buying(1))
  assert.ok(lotsPage(state).every(({ lot: number }) => number !== 1))
  for (const command of [{ do: 'lot.sell', lot: 1, value: 90_000 }, { do: 'lot.buy', lot: 1, cost: -300_000 }]) assert.deepEqual(refused(state, command as unknown as Command), { code: 'impossible' })
  assert.deepEqual(state.plan.lots, [0, 1])
})
