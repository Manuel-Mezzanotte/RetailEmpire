import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, takeFrame, type State } from '../../src/rules'
import { pay } from '../../src/rules/money/pay'
import { share } from '../../src/rules/numbers/share'
import { newShop, sound } from './shop'

const row = (state: State) => { const { day, at, kind, amount, profit, after } = state.money.rows.at(-1) ?? assert.fail('nessuna riga'); return { day, at, kind, amount, profit, after } }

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

test('che cosa muove il saldo e che cosa l’utile, nella fase 1 (SO-17)', () => {
  const state = newShop()
  const moves: readonly (readonly [Parameters<typeof pay>[1], balance: number, profit: number])[] = [
    [{ kind: 'furniture', amount: -60_000, about: 'checkout-compact' }, 90_000, 0],
    // un ordine da 45 € di merce e 5 € di trasporto: dell'utile pesa solo il trasporto
    [{ kind: 'goods', amount: -5_000, transport: 500, about: 60 }, 85_000, -500],
    [{ kind: 'works', amount: -2_000, about: 'structure-window' }, 83_000, 0],
    [{ kind: 'land', amount: -30_000, about: 'lot-small' }, 53_000, 0],
    // un cliente paga 13,00 €, e i suoi pezzi erano costati 6,50 €
    [{ kind: 'sale', amount: 1_300, cost: 650, about: null }, 54_300, 650],
    [{ kind: 'resale', amount: 18_000, about: 'checkout-compact' }, 72_300, 0],
  ]
  for (const [payment, balance, profit] of moves) {
    pay(state, payment)
    assert.equal(state.money.balance, balance)
    assert.deepEqual(row(state), { day: 1, at: 420_000, kind: payment.kind, amount: payment.amount, profit, after: balance })
    sound(state)
  }
  assert.equal(state.money.start, 150_000)
  // il conto del giorno: l'utile è 6,50 − 5,00
  assert.equal(state.money.days[0].kinds.reduce((sum, kind) => sum + kind.profit, 0), 150)
  // il saldo nuovo arriva anche alla vista, che colora la sagoma
  assert.deepEqual(takeFrame(state).changes.flatMap((change) => (change.is === 'balance' ? [change.now] : [])), [90_000, 85_000, 83_000, 53_000, 54_300, 72_300])
})

test('riga per riga restano i sette giorni finiti prima di oggi più oggi, poi il totale di ogni voce (SO-29)', () => {
  const state = newShop()
  for (let day = 1; day <= 12; day++) {
    pay(state, { kind: 'sale', amount: 100 * day, cost: 40 * day, about: null })
    pay(state, { kind: 'sale', amount: 1, cost: 0, about: null })
    pay(state, { kind: 'goods', amount: -50, transport: 5, about: day })
    sound(state)
    const days = [...new Set(state.money.rows.map((one) => one.day))]
    assert.deepEqual(days, Array.from({ length: Math.min(day, 8) }, (_, i) => Math.max(1, day - 7) + i), `il giorno ${day}`)
    advance(state, day * 1_440_000)
  }
  // i totali restano per sempre
  assert.deepEqual(state.money.days[1], { day: 2, kinds: [{ kind: 'sale', amount: 201, profit: 121 }, { kind: 'goods', amount: -50, profit: -5 }] })
  assert.deepEqual(state.money.days.map(({ day }) => day), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
  sound(state)
})

test('ciò che si paga a mezzanotte in punto, prima di chiudere il conto, è del giorno che finisce (SO-34)', () => {
  const state = newShop()
  advance(state, 1_440_000 - 1)
  state.now = 1_440_000          // l'istante della mezzanotte, prima che suoni la sua sveglia
  pay(state, { kind: 'works', amount: -100, about: null })
  assert.equal(state.money.rows[0].day, 1)
})

test('un pagamento che non è di centesimi interi non si fa: né l’importo, né il costo della merce, né il trasporto', () => {
  const state = newShop(), before = fingerprint(state)
  for (const wrong of [0.5, Number.NaN, Number.POSITIVE_INFINITY]) for (const payment of [
    { kind: 'works', amount: wrong, about: null }, { kind: 'goods', amount: -100, transport: wrong, about: null }, { kind: 'sale', amount: 100, cost: wrong, about: null },
  ] as const) assert.throws(() => pay(state, payment), /non è un numero intero/, `${payment.kind}: ${wrong}`)
  assert.equal(fingerprint(state), before, 'e non cambia niente')
})
