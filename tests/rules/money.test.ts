import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, takeFrame, type State } from '../../src/rules'
import { gaveUp, sentAway } from '../../src/rules/money/days'
import { pay } from '../../src/rules/money/pay'
import { share } from '../../src/rules/numbers/share'
import { line, receipt } from './sales'
import { newShop, sound } from './shop'

/** Il conto di oggi: quanto pesa ogni riga, e quanti hanno pagato. */
const account = ({ money }: State) => { const { profit, receipts } = money.days.at(-1) ?? assert.fail('nessun conto'); return { ...profit, receipts } }

test('SO-01: si arrotonda al centesimo più vicino, e mezzo centesimo diventa uno', () => {
  // il 30% di 6 €, il 12,5% di 1 €, il 50% di 1 centesimo, il 49,9% di 1 centesimo
  assert.deepEqual([share(600, 300), share(100, 125), share(1, 500), share(1, 499)], [180, 13, 1, 0])
  // un terzo in millesimi: 333 su 1.000 di 9,99 € è 3,32667 €
  assert.equal(share(999, 333), 333)
  assert.equal(share(0, 500), 0)
  assert.equal(share(12_345, 1_000), 12_345)
  // anche con un miliardo di euro non si perde un centesimo
  assert.equal(share(100_000_000_001, 500), 50_000_000_001)
  assert.throws(() => share(-1, 500), /sotto zero/)
})

test('SO-16, SO-17: saldo e utile sono due numeri diversi, e nella fase 1 li muovono queste cose', () => {
  const state = newShop(), nothing = { income: 0, goods: 0, bags: 0, transport: 0, receipts: 0 }
  const said: number[] = []
  /** Una mossa: quanto cambia il saldo, quanto pesa sull'utile, e com'è dopo il conto del giorno. */
  const move = (does: () => void, amount: number, profit: number, today: Partial<typeof nothing>): void => {
    const balance = state.money.balance + amount
    does()
    const { day, at, kind, ...row } = state.money.rows.at(-1) ?? assert.fail('nessuna riga')
    assert.deepEqual([day, at, row.amount, row.profit, row.after], [1, 420_000, amount, profit, balance], kind)
    assert.deepEqual([state.money.balance, account(state)], [balance, { ...nothing, ...today }], kind)
    sound(state)
    said.push(balance)
  }
  move(() => pay(state, { kind: 'furniture', amount: -60_000, about: 'checkout-compact' }), -60_000, 0, {})
  // un ordine: due colli di latte e uno di buste, 33,80 €, più 3,00 € di trasporto. Dell'utile pesa solo il trasporto
  move(() => pay(state, { kind: 'goods', about: 60, lines: [line('fresh-milk', 48, 60), line('paper-bags', 100, 5)], transport: 300 }), -3_680, -300, { transport: -300 })
  move(() => pay(state, { kind: 'works', amount: -2_000, about: 'structure-window' }), -2_000, 0, { transport: -300 })
  move(() => pay(state, { kind: 'land', amount: -30_000, about: 'lot-small' }), -30_000, 0, { transport: -300 })
  // cinque litri di latte a 1,60 € e tre pacchi di pasta a 1,40 €, che erano costati 3,00 e 3,00 €, in una busta da 5 centesimi
  move(() => receipt(state, [line('fresh-milk', 5), line('spaghetti', 3)], 1), 1_220, 615, { income: 1_220, goods: -600, bags: -5, transport: -300, receipts: 1 })
  move(() => pay(state, { kind: 'resale', amount: 18_000, about: 'checkout-compact' }), 18_000, 0, { income: 1_220, goods: -600, bags: -5, transport: -300, receipts: 1 })
  assert.equal(state.money.start, 150_000)
  assert.deepEqual(state.money.days[0].kinds, [
    { kind: 'furniture', amount: -60_000 }, { kind: 'goods', amount: -3_680 }, { kind: 'works', amount: -2_000 }, { kind: 'land', amount: -30_000 }, { kind: 'sale', amount: 1_220 }, { kind: 'resale', amount: 18_000 },
  ])
  // il saldo nuovo arriva anche alla vista, che colora la sagoma
  assert.deepEqual(takeFrame(state).changes.flatMap((change) => (change.is === 'balance' ? [change.now] : [])), said)
})

test('SO-19, SO-E2: 26 bottiglie di latte a 1,60 € incassano 41,60 €, erano costate 15,60 €, e il trasporto non c’entra', () => {
  const state = newShop()
  pay(state, { kind: 'goods', about: 60, lines: [line('fresh-milk', 48, 60)], transport: 250 })
  for (const units of [2, 1, 1, 2, 3, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1]) receipt(state, [line('fresh-milk', units)])
  assert.deepEqual(account(state), { income: 4_160, goods: -1_560, bags: 0, transport: -250, receipts: 20 })
  // un prezzo sotto il costo toglie dall'utile più di quanto porta: 2,00 € incassati, 4,00 € spesi (SO-02)
  receipt(state, [line('rice', 2, 100)])
  assert.deepEqual([state.money.rows.at(-1)?.profit, account(state).income + account(state).goods], [-200, 2_400])
  sound(state)
})

test('lo scontrino e l’ordine si ricordano i loro pezzi, e le buste sono sullo scontrino a zero (CL-64, CL-159)', () => {
  const state = newShop()
  pay(state, { kind: 'goods', about: 60, lines: [line('rice', 20, 200)], transport: 250 })
  receipt(state, [line('rice', 12, 290), line('salt', 1)], 2)
  receipt(state, [line('salt', 1)])
  pay(state, { kind: 'furniture', amount: -15_000, about: 'wall-shelf-small' })
  assert.deepEqual(state.money.rows.map(({ about, lines }) => [about, lines.map(({ product, units, price }) => [product, units, price])]), [
    [60, [['rice', 20, 200]]], [null, [['rice', 12, 290], ['salt', 1, 90], ['paper-bags', 2, 0]]], [null, [['salt', 1, 90]]], ['wall-shelf-small', []],
  ])
  assert.deepEqual(state.history.goods.map(({ product, sold, billed }) => [product, sold, billed]), [['paper-bags', 2, 2], ['rice', 12, 12], ['salt', 2, 2]])
})

test('chi esce senza comprare si conta nel giorno in cui esce: per causa e prodotto, e a parte chi esce perché si chiude (CL-97, CL-134)', () => {
  const state = newShop(), day = (at: number) => { const { causes, closing } = state.money.days[at - 1]; return [causes.map(({ cause, product, customers }) => [cause, product, customers]), closing] }
  gaveUp(state, { cause: 'missing', product: 'fresh-milk' })
  gaveUp(state, { cause: 'price', product: 'fresh-milk' })
  gaveUp(state, { cause: 'missing', product: 'fresh-milk' })
  gaveUp(state, { cause: 'missing', product: 'eggs' })
  sentAway(state)
  sentAway(state)
  advance(state, 1_440_000)
  gaveUp(state, { cause: 'missing', product: 'fresh-milk' })
  assert.deepEqual([day(1), day(2)], [[[['missing', 'fresh-milk', 2], ['price', 'fresh-milk', 1], ['missing', 'eggs', 1]], 2], [[['missing', 'fresh-milk', 1]], 0]])
  sound(state)
})

test('riga per riga restano i sette giorni finiti prima di oggi più oggi, poi il totale di ogni voce (SO-29)', () => {
  const state = newShop()
  for (let day = 1; day <= 12; day++) {
    receipt(state, [line('rice', day)], 1)
    receipt(state, [line('salt', 1)])
    pay(state, { kind: 'goods', about: day, lines: [line('rice', 10, 200)], transport: 200 })
    sound(state)
    const days = [...new Set(state.money.rows.map((one) => one.day))]
    assert.deepEqual(days, Array.from({ length: Math.min(day, 8) }, (_, i) => Math.max(1, day - 7) + i), `il giorno ${day}`)
    advance(state, day * 1_440_000)
  }
  // i totali restano per sempre
  assert.deepEqual(state.money.days[1], {
    day: 2, kinds: [{ kind: 'sale', amount: 690 }, { kind: 'goods', amount: -2_200 }], profit: { income: 690, goods: -440, bags: -5, transport: -200 }, receipts: 2, causes: [], closing: 0,
  })
  assert.deepEqual(state.money.days.map(({ day }) => day), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
  sound(state)
})

test('SO-34: il conto si chiude a mezzanotte, e un minuto dopo un incasso è del giorno nuovo', () => {
  const state = newShop()
  advance(state, 1_440_000 - 1_000)
  receipt(state, [line('rice', 1)])
  advance(state, 1_440_000 + 1_000)
  receipt(state, [line('rice', 2)])
  assert.deepEqual(state.money.days.map(({ day, profit: { income }, receipts }) => [day, income, receipts]), [[1, 300, 1], [2, 600, 1]])
  // il giorno finito è pronto da leggere: 3,00 € incassati, 2,00 € di riso
  assert.deepEqual(state.notices.filter(({ code }) => code === 'day.closed').map(({ data }) => data), [{ day: 1, profit: 100 }])
  sound(state)
})

test('ciò che si paga a mezzanotte in punto, prima di chiudere il conto, è del giorno che finisce (SO-34)', () => {
  const state = newShop()
  advance(state, 1_440_000 - 1)
  state.now = 1_440_000          // l'istante della mezzanotte, prima che suoni la sua sveglia
  pay(state, { kind: 'works', amount: -100, about: null })
  assert.equal(state.money.rows[0].day, 1)
})

test('un pagamento che non è di centesimi interi non si fa: né l’importo, né un prezzo, né il trasporto', () => {
  const state = newShop(), before = fingerprint(state)
  for (const wrong of [0.5, Number.NaN, Number.POSITIVE_INFINITY]) for (const payment of [
    { kind: 'works', amount: wrong, about: null }, { kind: 'goods', about: 60, lines: [line('rice', 1, wrong)], transport: 150 }, { kind: 'goods', about: 60, lines: [line('rice', 1, 200)], transport: wrong },
    { kind: 'sale', lines: [line('rice', 1, wrong)], bags: 0 },
  ] as const) assert.throws(() => pay(state, payment), /non è un numero intero/, `${payment.kind}: ${wrong}`)
  assert.equal(fingerprint(state), before, 'e non cambia niente')
})
