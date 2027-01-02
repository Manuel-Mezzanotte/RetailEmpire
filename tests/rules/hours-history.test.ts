// Le ore del negozio (SO-77): per 28 giorni si sa, ora per ora, quanta gente c'era, quanto erano lunghe le file e come si è mosso il saldo. Qui
// le conta anche chi sta a guardare: a ogni sveglia guarda chi è in sala e chi è in fila, senza leggere le visite.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openReady } from '../../src/ready'
import { advance, check } from '../../src/rules'
import { wakesOf } from '../../src/rules/time/wakes'
import { letter } from './by-hand'
import { inLot, newShop } from './shop'

const HOUR = 60_000, DAY = 24 * HOUR
interface Seen { entered: number; bought: number; people: number; line: number; income: number }

test('SO-77: ogni ora di un giorno finito dice quanti sono entrati, quanti hanno comprato, quante persone e quanti in fila al massimo, e come si è mosso il saldo', () => {
  const state = openReady('neighbourhood'), day = Math.floor(state.now / DAY) + 1, midnight = day * DAY, from = state.now
  const seen = new Map<number, Seen>(), at = (hour: number): Seen => { const one = seen.get(hour) ?? { entered: 0, bought: 0, people: 0, line: 0, income: 0 }; seen.set(hour, one); return one }
  const inside = new Set<number>()
  /** Chi sta facendo un passo è ancora dov'era. */
  const look = (isFirst: boolean): void => {
    const now = at(Math.floor((state.now % DAY) / HOUR)), here = state.people.filter(({ visit, cell, from: was }) => visit?.party && letter(inLot(was ?? cell)) === 'S')
    for (const { id } of here) if (!inside.has(id)) { inside.add(id); if (!isFirst) now.entered++ }
    now.people = Math.max(now.people, here.reduce((sum, { visit }) => sum + visit!.party!.people, 0))
    now.line = Math.max(now.line, state.lines.reduce((sum, { people }) => sum + people.length, 0))
  }
  look(true)
  while (state.now < midnight) {
    // anche l'inizio di ogni ora è un momento
    const next = Math.min(wakesOf(state).pending()[0]?.at ?? midnight, (Math.floor(state.now / HOUR) + 1) * HOUR)
    if (next >= midnight) break
    advance(state, next)
    look(false)
  }
  const rows = state.money.rows.filter((row) => row.day === day)
  advance(state, midnight + 1)
  assert.deepEqual(check(state), [])
  const { day: last, hours } = state.history.hours.at(-1)!
  assert.equal(last, day)
  const open = [...seen].filter(([hour, one]) => hour > Math.floor((from % DAY) / HOUR) && one.people > 0)
  assert.ok(open.length >= 4 && open.some(([, { line }]) => line > 1), 'si è visto qualcosa')
  for (const [hour, { entered, people, line }] of open) {
    const mine = hours.find((one) => one.hour === hour)!, its = rows.filter((row) => Math.floor((row.at % DAY) / HOUR) === hour)
    assert.deepEqual([mine.entered, mine.people, mine.line], [entered, people, line], `dalle ${hour}`)
    assert.equal(mine.bought, its.filter(({ kind }) => kind === 'sale').length)
    assert.equal(mine.kinds.reduce((sum, { amount }) => sum + amount, 0), its.reduce((sum, { amount }) => sum + amount, 0))
  }
})

test('SO-77: le ore restano 28 giorni; di un’ora in cui non è successo niente non c’è la riga', () => {
  const state = newShop()
  advance(state, 27 * DAY + 1)
  assert.deepEqual([state.history.hours.length, state.history.hours[0].day, state.history.hours.every(({ hours }) => hours.length === 0)], [27, 1, true])
  advance(state, 35 * DAY + 1)
  assert.deepEqual(state.history.hours.map(({ day }) => day), Array.from({ length: 28 }, (_, i) => 8 + i))
})
