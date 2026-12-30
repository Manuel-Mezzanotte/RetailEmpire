// L'esperienza e i livelli (capitolo 7, «L'esperienza»).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { State } from '../../src/rules'
import { earn, pointsFor, xpForNext } from '../../src/rules/growth/levels'
import { line, receipt } from './sales'
import { newShop, sound } from './shop'

const LEVELS = Array.from({ length: 300 }, (_, i) => i + 1)
/** Livello, XP e punti. */
const growth = ({ growth: { level, xp, points } }: State): readonly number[] => [level, xp, points]
/** Tanti scontrini uno dopo l'altro. */
const receipts = (state: State, many: number): void => { for (let i = 0; i < many; i++) earn(state, 'receipt') }

test('SV-05: 130 XP per il livello 2, poi 170 in più ogni volta fino al 12, poi 10: la tabella del capitolo', () => {
  assert.deepEqual([1, 2, 5, 10, 12, 13, 25, 50, 100, 200, 299, 300].map(xpForNext), [130, 300, 810, 1_660, 2_000, 2_010, 2_130, 2_380, 2_880, 3_880, 4_870, null])
  const total = (level: number) => LEVELS.slice(0, level - 1).reduce((sum, one) => sum + xpForNext(one)!, 0)
  assert.deepEqual([1, 2, 5, 10, 12, 25, 50, 100, 200, 300].map(total), [0, 130, 1_540, 7_290, 10_780, 37_560, 93_810, 225_060, 562_560, 1_000_060])
})

test('SV-06: 5 punti a un livello multiplo di 25, 3 se lo è di 10, 2 se lo è di 5, 1 negli altri: uno solo, il più alto', () => {
  assert.deepEqual([2, 3, 5, 10, 12, 15, 20, 25, 30, 50, 75, 100, 299, 300].map(pointsFor), [1, 1, 2, 3, 1, 2, 3, 5, 3, 5, 5, 5, 1, 5])
})

test('SV-07, SV-E3: si parte dal livello 1 con zero punti, il 300 è l’ultimo, e fin lì se ne ricevono 419: la tabella del capitolo', () => {
  const state = newShop(), received = new Map([[1, 0]])
  assert.deepEqual(growth(state), [1, 0, 0])
  // due XP alla volta fino in fondo sono mezzo milione di scontrini: si riparte ogni volta da uno prima
  for (const level of LEVELS.slice(0, -1)) {
    state.growth.xp = xpForNext(level)! - 2
    earn(state, 'receipt')
    assert.deepEqual([state.growth.level, state.growth.xp], [level + 1, 0])
    received.set(state.growth.level, state.growth.points)
  }
  assert.deepEqual([1, 2, 5, 10, 12, 25, 50, 100, 200, 300].map((level) => received.get(level)), [0, 1, 5, 12, 14, 34, 69, 139, 279, 419])
  assert.equal(received.size, 300)
  // quanti livelli danno 1, 2, 3 e 5 punti: 239 + 48 + 72 + 60
  assert.deepEqual([1, 2, 3, 5].map((points) => LEVELS.filter((level) => level > 1 && pointsFor(level) === points).length), [239, 24, 24, 12])
  // al 300 non c'è un livello dopo
  receipts(state, 5_000)
  assert.deepEqual([state.growth.level, state.growth.points], [300, 419])
})

test('SV-01, SV-02: ogni scontrino dà 2 XP, che sia di un pezzo o di trenta', () => {
  const state = newShop()
  receipt(state, [line('salt', 1)])
  assert.deepEqual(growth(state), [1, 2, 0])
  receipt(state, [line('rice', 20), line('fresh-milk', 10)], 3)
  assert.deepEqual(growth(state), [1, 4, 0])
  // sessantacinque scontrini fanno 130 XP: si sale, e si ricomincia da zero
  receipts(state, 62)
  assert.deepEqual(growth(state), [1, 128, 0])
  receipts(state, 1)
  assert.deepEqual(growth(state), [2, 0, 1])
  sound(state)
})

test('SV-E1, SV-E2: al livello 12 una bottiglia di latte porta da 1.448 a 1.450 XP su 2.000: ne mancano 550, cioè 275 scontrini', () => {
  const state = newShop()
  Object.assign(state.growth, { level: 12, xp: 1_448, points: 14 })
  receipt(state, [line('fresh-milk', 1)])
  assert.deepEqual([...growth(state), xpForNext(12)], [12, 1_450, 14, 2_000])
  receipts(state, 274)
  assert.deepEqual(growth(state), [12, 1_998, 14])
  receipts(state, 1)
  assert.deepEqual(growth(state), [13, 0, 15])
  assert.equal(pointsFor(50), 5, 'non 5 + 3 + 2')
  sound(state)
})

test('SV-08: gli XP in più passano al livello dopo, e salendo due livelli in una volta arrivano tutti e due i premi', () => {
  const state = newShop()
  // un XP dispari, come quelli che danno le altre cose dalla fase 2
  state.growth.xp = 129
  earn(state, 'receipt')
  assert.deepEqual(growth(state), [2, 1, 1])
  // dal 4 con 1.450 XP: 640 per il 5, che dà due punti, e 810 per il 6, che ne dà uno
  Object.assign(state.growth, { level: 4, xp: 1_450, points: 3 })
  earn(state, 'receipt')
  assert.deepEqual(growth(state), [6, 2, 6])
  sound(state)
})

test('SV-21: finché non c’è l’albero i punti si accumulano', () => {
  const state = newShop()
  receipts(state, 65 + 150 + 235)
  assert.deepEqual(growth(state), [4, 0, 3])
  sound(state)
})
