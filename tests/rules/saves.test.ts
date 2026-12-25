import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, CannotOpen, FORMAT, fingerprint, pack, snapshot, summaryOf, takeFrame, unpack, type SavedGame, type State } from '../../src/rules'
import { canonical } from '../../src/rules/saves/canonical'
import { columns, rows } from '../../src/rules/saves/columns'
import { pay } from '../../src/rules/money/pay'
import { enter } from '../../src/rules/people/people'
import { cellNumber } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { at, go, newShop, pass, sound } from './shop'

/** Il file scritto e riletto: passa da un testo vero, come farà il processo dei salvataggi. */
const file = (state: State): SavedGame => JSON.parse(JSON.stringify(pack(state)))
const reopen = (state: State): State => unpack(file(state))
const why = (saved: SavedGame): string => { try { unpack(saved); return 'aperta' } catch (error) { assert.ok(error instanceof CannotOpen); return error.why } }

test('PA-94: una partita fermata a metà, scritta, riletta e continuata è uguale a quella mai fermata', () => {
  const moves: readonly (readonly [number, Command])[] = [[0, go(2, 3)], [5, go(16, 9)], [30, go(14, 18)], [900, go(3, 4)], [1_030, go(18, 5)]]
  const play = (state: State, until: number, stopEvery: number): State => {
    const start = 7 * 60_000
    for (let minute = 0; minute < until; minute++) {
      for (const [when, command] of moves) if (when === minute) assert.deepEqual(apply(state, command), { ok: true })
      // a metà del minuto, quindi quasi sempre in mezzo a un passo, si chiude e si riapre
      advance(state, start + minute * 1_000 + 500)
      if (stopEvery > 0 && minute % stopEvery === 0) state = reopen(state)
      advance(state, start + (minute + 1) * 1_000)
    }
    return state
  }
  const never = play(newShop(), 1_100, 0)
  sound(never)
  for (const every of [1, 3, 7, 1_031]) assert.equal(fingerprint(play(newShop(), 1_100, every)), fingerprint(never), `riaperta ogni ${every} minuti`)
})

test('PA-94 e PA-48: riaperta a metà di un passo, si vede uguale; ma è in pausa, anche se prima non lo era', () => {
  const state = newShop()
  apply(state, { do: 'time.pause', on: false })
  apply(state, go(2, 3))
  pass(state, 1)
  const again = reopen(state)
  assert.deepEqual(snapshot(again), { ...snapshot(state), paused: true })
  assert.equal(snapshot(state).paused, false)
  // la pausa non è della partita: con e senza, l'impronta è la stessa
  assert.equal(fingerprint(again), fingerprint(state))
})

test('l’impronta cambia se cambia una cosa sola, e non dipende dall’ordine in cui sono scritte le chiavi', () => {
  const state = newShop(), before = fingerprint(state)
  assert.match(before, /^[0-9a-f]{8}$/)
  assert.equal(fingerprint(newShop()), before)
  const mixed = Object.fromEntries(Object.entries(state).reverse()) as unknown as State
  assert.equal(fingerprint(mixed), before)
  state.money.balance += 1
  assert.notEqual(fingerprint(state), before)
})

test('le novità che aspettano la vista non contano nell’impronta: una partita guardata e una saltata sono uguali', () => {
  const [seen, skipped] = [newShop(), newShop()]
  for (const state of [seen, skipped]) apply(state, go(2, 3))
  for (let i = 0; i < 50; i++) { advance(seen, seen.now + 100); takeFrame(seen); snapshot(seen) }
  advance(skipped, skipped.now + 5_000)
  assert.equal(fingerprint(seen), fingerprint(skipped))
})

test('ciò che un file non sa scrivere ferma tutto, e dice dov’è', () => {
  const wrong: readonly (readonly [unknown, RegExp])[] = [
    [Infinity, /stato\.a\.b\[1\]: Infinity non si può salvare/], [Number.NaN, /NaN/], [-0, /−0/], [undefined, /undefined/], [0.1, /0\.1/],
    [new Map(), /non è semplice/], [new Date(0), /non è semplice/], [() => 0, /function/], [2 ** 60, /1152921504606847000/],
  ]
  for (const [value, message] of wrong) assert.throws(() => canonical({ a: { b: [1, value] } }), message)
  assert.throws(() => canonical(Array.from({ length: 3 }, (_, i) => (i === 1 ? undefined : i))), /stato\[1\]: undefined/, 'anche dentro un elenco')
  assert.equal(canonical({ b: [1, null, 'è'], a: true }), '{"a":true,"b":[1,null,"è"]}')
})

test('le tabelle si scrivono per colonne, e ogni nome una volta sola', () => {
  const state = { shelves: [{ product: 'fresh-milk', units: 8 }, { product: 'yogurt', units: 3 }, { product: 'fresh-milk', units: 0 }] }
  assert.deepEqual(columns(state), { names: ['fresh-milk', 'yogurt'], state: { shelves: { n: 3, 'product*': [0, 1, 0], units: [8, 3, 0] } } })
})

test('ciò che si scrive per colonne si rilegge uguale: elenchi vuoti, righe diverse, tabelle dentro tabelle, nomi che mancano', () => {
  const values: readonly unknown[] = [
    [], {}, { a: [] }, [{ a: 1 }, { b: 1 }], [{ a: 1 }, null], [null, null], [{}, {}], [[1, 2], [3]], ['uno', 'due'],
    [{ name: 'uno' }, { name: null }], [{ name: null }, { name: null }], [{ mixed: 'uno' }, { mixed: 2 }],
    [{ place: { col: 1, row: 2 }, shelves: [{ units: 1 }] }, { place: { col: 3, row: 4 }, shelves: [] }],
    [{ at: { side: 'north' } }, { at: { side: 'west' } }], [{ at: null }, { at: { side: 'west' } }], { deep: [{ rows: [{ x: [{ y: 1 }] }] }] },
  ]
  for (const value of values) assert.deepEqual(rows(JSON.parse(JSON.stringify(columns(value)))), value, JSON.stringify(value))
  // due nomi sono delle tabelle: usarli nello stato renderebbe il file ambiguo
  for (const value of [{ n: 1 }, { 'a*': 1 }, [{ n: 1 }], [{ 'a*': 1 }]]) assert.throws(() => columns(value), /è un nome delle tabelle/)
})

test('PA-119: una partita rovinata, o di una versione più nuova, non si apre', () => {
  const state = newShop()
  pay(state, { kind: 'furniture', amount: -3_000, about: 'wall-shelf-small' })
  const good = file(state)
  assert.equal(why(good), 'aperta')
  assert.equal(good.format, 1)
  assert.equal(FORMAT, 1)
  assert.equal(why({ ...good, format: 2 }), 'newer')
  for (const [name, bad] of Object.entries({
    'senza formato': { ...good, format: undefined }, 'formato zero': { ...good, format: 0 },
    'il saldo non torna': { ...good, totals: { ...good.totals, balance: 150_000 } },
    'i pezzi non tornano': { ...good, totals: { ...good.totals, units: 1 } },
    'il contatore non torna': { ...good, totals: { ...good.totals, nextId: 1 } },
    'gli XP non tornano': { ...good, totals: { ...good.totals, xp: 5 } },
    'è un’altra partita': { ...good, game: 'altra' },
    'manca un nome': { ...good, names: good.names.slice(0, 2) },
    'manca lo stato': { ...good, state: {} },
    'manca un pezzo dello stato': { ...good, state: { ...(good.state as object), money: undefined } },
  })) assert.equal(why(bad as SavedGame), 'broken', name)
})

test('PA-87: ciò che si legge su uno slot', () => {
  const state = newShop()
  pay(state, { kind: 'furniture', amount: -3_000, about: 'wall-shelf-small' })
  assert.deepEqual(summaryOf(state), { shop: 'Da Marta', symbol: 3, main: 24, second: 9, now: 420_000, balance: 147_000, level: 1, format: 1 })
})

test('una partita appena cominciata pesa poco: quasi tutto è marciapiede', () => {
  const { length } = JSON.stringify(pack(newShop()))
  assert.ok(length < 8_000, `${length} caratteri`)
})

test('i posti dei messaggi, riaprendo, si danno in ordine di id', () => {
  const state = newShop()
  for (let i = 0; i < 3; i++) {
    const customer = enter(state, { kind: 'customer', look: i, wardrobe: 1, cell: cellNumber(at(5 + i, 5)), facing: 0 })
    customer.wake = state.now + 60_000
    customer.order = state.nextOrder++
  }
  assert.deepEqual(snapshot(reopen(state)).people.map(({ who, person }) => [who, person.id]), [[0, 53], [1, 54], [2, 55], [3, 56]])
})
