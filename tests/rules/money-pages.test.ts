// Le pagine dei soldi e quella del livello (docs/tecnica/formati.md, 6): qui che cosa dicono; che abbiano i campi giusti lo guarda pages.test.ts.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import { DEPARTMENTS, PRODUCTS, SUPPLIES } from '../../src/catalog'
import { advance, readPage, type State } from '../../src/rules'
import { gaveUp, sentAway } from '../../src/rules/money/days'
import { pay } from '../../src/rules/money/pay'
import { addFurniture } from '../../src/rules/plan/furniture'
import type { AccountPage } from '../../src/shared/pages/account'
import type { LedgerPage } from '../../src/shared/pages/ledger'
import { EXAMPLES } from '../../src/stand-in/rules/pages'
import { line, receipt } from './sales'
import { at, must, newShop, sound } from './shop'
import { gone } from './visits'

const DAY = 1_440_000, OPENING = 7 * 60_000
const account = (state: State, day?: number): AccountPage | null => readPage(state, day === undefined ? { page: 'account' } : { page: 'account', of: day }) as AccountPage | null
const ledger = (state: State, show?: string): LedgerPage => readPage(state, show === undefined ? { page: 'ledger' } : { page: 'ledger', show }) as LedgerPage
/** Le 07:00 di un giorno. */
const until = (state: State, day: number): void => advance(state, (day - 1) * DAY + OPENING)

/** Il primo giorno: un ordine di riso, latte e buste per 39,40 € più 3,00 € di trasporto, una cassa, e uno scontrino da 7,60 € con una busta. */
function firstDay(): State {
  const state = newShop()
  pay(state, { kind: 'goods', about: 60, lines: [line('rice', 10, 200), line('fresh-milk', 24, 60), line('paper-bags', 100, 5)], transport: 300 })
  pay(state, { kind: 'furniture', about: 'checkout-compact', amount: -60_000 })
  advance(state, state.now + 5_000)
  receipt(state, [line('rice', 2), line('fresh-milk', 1)], 1)
  return state
}

test('formati.md, 6: il conto di un giorno ha le caselle di SO-34 con il loro segno, chi ha comprato e chi no, e si gira da un giorno all’altro', () => {
  const state = firstDay()
  const rows = [
    { row: 'income', amount: 760 }, { row: 'goods', amount: -3_940 }, { row: 'building', amount: -60_000 }, { row: 'transport', amount: -300 },
    { row: 'total', amount: -63_480 },
  ]
  const nobody = { receipts: 1, without: 0, causes: [], closing: 0 }
  assert.deepEqual(account(state), { page: 'account', at: OPENING + 5_000, day: 1, today: true, previous: null, next: null, rows, ...nobody })
  until(state, 3)
  assert.deepEqual(account(state, 1), { page: 'account', at: state.now, day: 1, today: false, previous: null, next: 2, rows, ...nobody })
  const { day, today, previous, next, receipts, rows: nothing } = account(state)!
  assert.deepEqual([day, today, previous, next, receipts, nothing.map(({ amount }) => amount)], [3, true, 2, null, 0, [0, 0, 0, 0, 0]])
  assert.deepEqual([account(state, 0), account(state, 4), readPage(state, { page: 'account', of: 'rice' })], [null, null, null], 'giorni che non ci sono stati')
  sound(state)
})

test('SO-34, SO-E7: il conto dice i soldi, e il capitale più i soldi di ogni giorno fa sempre il saldo, anche vendendo più di quanto si compra', () => {
  const state = newShop(), boxes = (day?: number) => account(state, day)!.rows.map(({ amount }) => amount), total = (day?: number): number => boxes(day).at(-1)!
  // la prima spesa della guida: una cassa, due scaffali, tre colli di riso, uno di penne e uno di buste
  for (const [about, price] of [['checkout-compact', 600_00], ['wall-shelf-small', 150_00], ['wall-shelf-small', 150_00]] as const) pay(state, { kind: 'furniture', about, amount: -price })
  pay(state, { kind: 'goods', about: 60, lines: [line('rice', 30, 200), line('penne', 24, 50), line('paper-bags', 100, 5)], transport: 400 })
  assert.deepEqual([boxes(), state.money.balance], [[0, -77_00, -900_00, -4_00, -981_00], 519_00])
  until(state, 2)
  // muri e arredi stanno insieme, e ciò che torna si toglie da lì: qui torna più di quanto si spende
  pay(state, { kind: 'works', about: 'structure-window', amount: -150_00 })
  pay(state, { kind: 'resale', about: 'checkout-compact', amount: 180_00 })
  receipt(state, [line('rice', 2)], 1)
  assert.deepEqual(boxes(), [6_00, 0, 30_00, 0, 36_00])
  assert.equal(state.money.start + total(1) + total(), state.money.balance)
  sound(state)
})

test('CL-98: nel conto ogni causa è una riga, dalla più frequente, e «Portami lì» porta al ripiano, alla scheda del prodotto o al suo prezzo (SC-161 la finisce il tablet)', () => {
  const state = newShop(), shelf = addFurniture(state, { model: 'wall-shelf-small', place: { ...at(4, 2), facing: 2 }, paid: 15_000, state: 'ready' }).id
  must(state, { do: 'shelf.assign', furniture: shelf, shelves: [1], product: 'rice' })
  gone(state, 'price', 'rice')
  for (const product of ['fresh-pasta', 'rice', 'fresh-pasta', 'rice', 'rice']) gone(state, 'missing', product)
  gone(state, 'price', 'fresh-milk')
  sentAway(state)
  const { causes, closing, without, receipts } = account(state)!, to = (page: string, of: string) => ({ page: { page, of } })
  assert.deepEqual(causes, [
    { cause: 'missing', product: 'rice', customers: 3, lost: 300, moment: null, goTo: { furniture: shelf } },
    // a parità, chi è successo prima. I prezzi troppo alti sono una causa sola, anche se i prodotti sono due; senza più la fotografia si aprono i prezzi e basta
    { cause: 'price', customers: 2, lost: 200, moment: null, goTo: { page: { page: 'prices' } } },
    // la pasta fresca non ha un ripiano in sala
    { cause: 'missing', product: 'fresh-pasta', customers: 2, lost: 200, moment: null, goTo: to('product', 'fresh-pasta') },
  ])
  assert.deepEqual([closing, without, receipts], [1, 8, 0], 'chi è uscito perché si chiudeva sta a parte, ma non ha comprato (CL-134)')
})

test('CL-98, CL-99, SO-07: nessuna pagina dice quanti trovano caro un prodotto: a parti scambiate fra due prodotti si legge lo stesso, e si apre solo l’ultimo caso', () => {
  // tre clienti trovano caro il riso e uno il latte, oppure il contrario; l'ultimo è lo stesso
  const shop = (...products: readonly string[]): State => {
    const state = newShop(), shelf = addFurniture(state, { model: 'wall-shelf-small', place: { ...at(4, 2), facing: 2 }, paid: 15_000, state: 'ready' }).id
    must(state, { do: 'shelf.assign', furniture: shelf, shelves: [1], product: 'rice' })
    for (const [index, product] of products.entries()) gaveUp(state, { cause: 'price', product, lost: 250, moment: { at: index + 1, price: 400, most: 350 } })
    return state
  }
  const one = shop('fresh-milk', 'rice', 'rice', 'rice'), other = shop('rice', 'fresh-milk', 'fresh-milk', 'rice')
  assert.notDeepEqual(one.money.days, other.money.days, 'le regole lo sanno')
  const all = [...PRODUCTS, ...SUPPLIES, ...DEPARTMENTS].map(({ id }) => id), things = [undefined, 1, ...one.furniture.map(({ id }) => id), ...one.people.map(({ id }) => id), ...all]
  let read = 0
  // ogni file è una pagina, anche quelle che verranno; di ciò che non ha quella pagina non si legge niente
  for (const file of readdirSync(new URL('../../src/rules/pages/', import.meta.url))) for (const of of things) {
    const page = file.replace('.ts', ''), [mine, its] = [one, other].map((state) => { try { return readPage(state, { page, ...(of !== undefined && { of }) }) } catch { return null } })
    if (mine) read++
    assert.deepEqual(mine, its, `${page}, ${of}`)
  }
  assert.ok(read > all.length, `pagine lette: ${read}`)
  const [cause] = account(one)!.causes
  assert.deepEqual(cause, { cause: 'price', customers: 4, lost: 1_000, moment: { product: 'rice', at: 4, price: 400, most: 350 }, goTo: { page: { page: 'prices', of: 'rice' } } })
  sound(one)
})

test('SO-29: di un ordine si dice quanti prodotti e quanti colli, con un reparto scelto solo i suoi; di uno salvato senza i suoi prodotti non si sa', () => {
  const state = newShop(), order = (show?: string) => ledger(state, show).rows.map((row) => row.order)
  // un collo di riso da 10, due di latte da 24 e uno di buste da 100
  pay(state, { kind: 'goods', about: 60, lines: [line('rice', 10, 200), line('fresh-milk', 48, 60), line('paper-bags', 100, 5)], transport: 350 })
  assert.deepEqual([order(), order('dept-pantry'), order('dept-chilled'), order('supplies')], [[{ products: 3, crates: 4 }], [{ products: 1, crates: 1 }], [{ products: 1, crates: 2 }], [{ products: 1, crates: 1 }]])
  const { rows } = ledger(state)
  state.money.rows = state.money.rows.map((row) => ({ ...row, lines: [] }))
  assert.deepEqual(ledger(state).rows, [{ ...rows[0], order: null }])
})

test('SO-29: ogni movimento è una riga con ora, voce, importo e saldo dopo, anche per un reparto solo; dopo sette giorni resta il totale di ogni voce', () => {
  const state = firstDay(), { rows, choices, days } = ledger(state)
  assert.deepEqual(rows, [
    { at: OPENING + 5_000, kind: 'sale', thing: null, order: null, amount: 760, after: 86_520 },
    { at: OPENING, kind: 'furniture', thing: 'checkout-compact', order: null, amount: -60_000, after: 85_760 },
    { at: OPENING, kind: 'goods', thing: null, order: { products: 3, crates: 3 }, amount: -4_240, after: 145_760 },
  ], 'il più recente per primo')
  assert.deepEqual([choices, days], [['dept-pantry', 'dept-chilled', 'supplies'], []])
  // di un reparto, la sua parte: il trasporto non si divide, il saldo è quello dopo tutto il movimento, e le buste date con la spesa non sono una vendita
  const partOf = (show: string) => ledger(state, show).rows.map(({ kind, amount, after }) => [kind, amount, after])
  assert.deepEqual(partOf('dept-pantry'), [['sale', 600, 86_520], ['goods', -2_000, 145_760]])
  assert.deepEqual(partOf('dept-chilled'), [['sale', 160, 86_520], ['goods', -1_440, 145_760]])
  assert.deepEqual(partOf('supplies'), [['goods', -500, 145_760]])
  assert.deepEqual(partOf('dept-bakery'), [], 'un reparto senza movimenti')

  until(state, 3)
  receipt(state, [line('butter', 1)])
  until(state, 8)
  assert.deepEqual([ledger(state).rows.length, ledger(state).days], [4, []], 'il primo giorno è ancora riga per riga: ne sono finiti sette')
  until(state, 9)
  const first = { day: 1, totals: [{ kind: 'sale', amount: 760 }, { kind: 'goods', amount: -4_240 }, { kind: 'furniture', amount: -60_000 }] }
  assert.deepEqual([ledger(state).rows.map(({ amount }) => amount), ledger(state).days], [[310], [first]])
  assert.deepEqual([ledger(state, 'dept-pantry').rows, ledger(state, 'dept-chilled').days, ledger(state).choices], [[], [], ['dept-chilled']])
  until(state, 11)
  assert.deepEqual([ledger(state).rows, ledger(state).days], [[], [{ day: 3, totals: [{ kind: 'sale', amount: 310 }] }, first]], 'dal più recente, senza i giorni vuoti')
  sound(state)
})

test('formati.md, 6: la finestrella del livello dice quanti XP mancano e da dove arrivano; all’ultimo non ne mancano più', () => {
  const state = newShop(), level = () => ({ ...readPage(state, { page: 'level' }), at: 0 })
  assert.deepEqual(level(), { ...EXAMPLES.level.empty, at: 0 })
  Object.assign(state.growth, { level: 12, xp: 1_450, points: 4 })
  assert.deepEqual(level(), { ...EXAMPLES.level.full, at: 0 })
  receipt(state, [line('rice', 1)])
  assert.deepEqual(level(), { ...EXAMPLES.level.full, at: 0, xp: 1_452, missing: 548 })
  Object.assign(state.growth, { level: 300, xp: 40, points: 419 })
  assert.deepEqual(level(), { page: 'level', at: 0, level: 300, xp: 40, xpNeeded: null, missing: null, points: 419, sources: [{ from: 'receipt', xp: 2 }, { from: 'firstPurchase', xp: 3 }] })
})
