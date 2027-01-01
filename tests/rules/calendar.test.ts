// Il calendario, e come comincia una partita (capitolo 1).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, createGame, snapshot, takeFrame } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import { dayOf, seasonOf, startOf, weekdayOf, yearOf } from '../../src/rules/time/clock'
import { line, receipt } from './sales'
import { MARTA, inLot, newShop, sound } from './shop'

const WEEK = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']
const weekday = (day: number): string => WEEK[weekdayOf(day)]
const DAY = 1_440_000

test('PA-49 e PA-E4: i giorni 1 e 8 sono lunedì, il 4 giovedì, il 12 venerdì, il 28 domenica, il 34 sabato', () => {
  assert.deepEqual([1, 8, 4, 12, 28, 34].map(weekday), ['lunedì', 'lunedì', 'giovedì', 'venerdì', 'domenica', 'sabato'])
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(weekday), WEEK)
})

test('PA-50: un giorno va dalle 00:00 alle 24:00, e ogni cosa conta nel giorno in cui succede, anche a negozio aperto', () => {
  assert.deepEqual([0, DAY - 1, DAY, 2 * DAY - 1, 2 * DAY].map(dayOf), [1, 1, 2, 2, 3])
  assert.deepEqual([1, 2, 57].map(startOf), [0, DAY, 56 * DAY])
  const state = newShop()
  const sell = (price: number) => receipt(state, [line('rice', 1, price)])
  advance(state, DAY - 1)
  sell(100)
  advance(state, DAY)
  sell(200)
  advance(state, 2 * DAY - 1)
  sell(300)
  sound(state)
  assert.deepEqual(state.money.days.map(({ day, kinds }) => [day, kinds.map(({ amount }) => amount)]), [[1, [100]], [2, [500]]])
})

test('PA-51: primavera dal giorno 1 al 14, estate dal 15 al 28, autunno dal 29 al 42, inverno dal 43 al 56, poi di nuovo primavera', () => {
  const borders = [1, 14, 15, 28, 29, 42, 43, 56, 57, 70, 71]
  assert.deepEqual(borders.map(seasonOf), ['spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter', 'spring', 'spring', 'summer'])
})

test('PA-52: dopo il giorno 56 viene il 57, dell’anno 2, e le date valgono uguali ogni anno', () => {
  assert.deepEqual([1, 56, 57, 112, 113].map(yearOf), [1, 1, 2, 2, 3])
  assert.equal(dayOf(startOf(56) + DAY), 57, 'il numero del giorno non riparte')
  for (const day of [1, 14, 15, 40, 56]) assert.deepEqual([seasonOf(day + 56), weekdayOf(day + 56)], [seasonOf(day), weekdayOf(day)], `giorno ${day}`)
})

test('PA-27: si parte con un edificio vuoto, lo scarico laterale, quattro posti auto, 1.500 €, livello 1 e zero punti', () => {
  const state = newShop(), all = snapshot(state)
  assert.equal(all.balance, 150_000)
  assert.deepEqual([state.growth.level, state.growth.xp, state.growth.points], [1, 0, 0])
  assert.deepEqual(all.dock, [null, null, null, null, null, null])
  assert.deepEqual(state.deliveries, [])
  assert.deepEqual(state.people.map(({ kind, goods }) => [kind, goods]), [['owner', []]], 'nessun dipendente')
  const models = all.furniture.map(({ now }) => now.model)
  assert.deepEqual([...new Set(models)].sort(), ['parking-space', 'sidewalk'], 'nessun arredo, solo ciò che c’è sul piazzale')
  assert.equal(models.filter((model) => model === 'parking-space').length, 4)
  assert.deepEqual(all.structure.uses, ['sales', 'back', 'dock'])
  assert.equal(all.shop.state, 'closed')
})

test('PA-28: è lunedì, giorno 1, primo di primavera, alle 07:00; il proprietario è in (7, 8), lontano dall’ingresso, e guarda verso nord', () => {
  const state = createGame(MARTA), day = dayOf(state.now), owner = ownerOf(state)
  assert.deepEqual([weekday(day), day, seasonOf(day), yearOf(day)], ['lunedì', 1, 'spring', 1])
  assert.equal(state.now, 7 * 60 * 1_000)
  assert.deepEqual([inLot(owner.cell), owner.facing], [[7, 8], 0])
  assert.equal(takeFrame(state).paused, true, 'e aspetta il giocatore (PA-48)')
})
