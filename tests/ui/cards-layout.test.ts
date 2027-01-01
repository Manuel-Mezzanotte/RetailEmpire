// Il posto dei ripiani nella scheda di un arredo, e che cosa si può fare su quelli scelti (capitolo 8, SC-60, SC-198). Senza browser.
import assert from 'node:assert/strict'
import test from 'node:test'
import { FURNITURE, getFurniture } from '@/catalog'
import { rowOf } from '@/rules/goods/storage'
import type { ShelfCard } from '@/shared/pages/furniture'
import type { Reason } from '@/shared/reasons'
import { placeName } from '@/ui/cards/chosen-name'
import { chosenBy, isDoor, sidesOf, spotOf, together } from '@/ui/cards/layout'

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)

test('SC-60: ogni ripiano sta dov’è nel negozio: una colonna per porta, dall’alto in basso, e una gondola ha un davanti e un dietro', () => {
  assert.deepEqual(sidesOf(getFurniture('fridge-double-door')), [[range(1, 5), range(6, 10)]])
  assert.deepEqual(sidesOf(getFurniture('fridge-single-door')), [[range(1, 5)]])
  assert.deepEqual(sidesOf(getFurniture('gondola-small')), [[[1]], [[2]]])
  assert.deepEqual(sidesOf(getFurniture('storage-rack-small')), [[[1, 2]]])
  assert.deepEqual(sidesOf(getFurniture('cold-storage-rack')), [[[1], [2]]])
  // un ripiano solo, anche se l'arredo è largo due caselle
  assert.deepEqual(sidesOf(getFurniture('wall-shelf-large')), [[[1]]])
  // tre porte: sono quelle di SC-198
  assert.deepEqual(sidesOf(getFurniture('fridge-triple-door')), [[range(1, 5), range(6, 10), range(11, 15)]])
})

test('SC-60: per ogni arredo del catalogo i ripiani ci sono tutti, una volta sola e in ordine, alla stessa altezza che hanno per le regole', () => {
  const shelved = FURNITURE.filter(({ shelves }) => shelves > 0)
  assert.ok(shelved.length > 20, `sono solo ${shelved.length}`)
  for (const model of shelved) {
    const sides = sidesOf(model)
    assert.deepEqual(sides.flat(2), range(1, model.shelves), model.id)
    assert.equal(sides.length, model.staff === 'both' ? 2 : 1, model.id)
    for (const column of sides.flat()) column.forEach((shelf, row) => assert.equal(rowOf(model, shelf), row, `${model.id}, ripiano ${shelf}`))
  }
})

test('SC-60: ha una porta la colonna che sta tutta dietro un’anta: un frigo sì, uno scaffale e una cella no', () => {
  const doors = (id: string): boolean[] => sidesOf(getFurniture(id)).flat().map((column) => isDoor(getFurniture(id), column))
  assert.deepEqual(doors('fridge-double-door'), [true, true])
  assert.deepEqual(doors('fridge-triple-door'), [true, true, true])
  for (const id of ['wall-shelf-small', 'gondola-small', 'storage-rack-small', 'cold-storage-rack']) assert.ok(!doors(id).includes(true), id)
})

test('SC-60: di un ripiano si dice solo ciò che serve a riconoscerlo: l’altezza se ce n’è più di uno in colonna, da che parte sta se le colonne sono due', () => {
  const spots = (id: string, ...shelves: number[]) => shelves.map((shelf) => spotOf(getFurniture(id), shelf))
  assert.deepEqual(spots('fridge-double-door', 1, 8), [{ row: 1, side: 'left', door: null }, { row: 3, side: 'right', door: null }])
  assert.deepEqual(spots('fridge-single-door', 5), [{ row: 5, side: null, door: null }])
  assert.deepEqual(spots('gondola-small', 1, 2), [{ row: null, side: 'front', door: null }, { row: null, side: 'back', door: null }])
  assert.deepEqual(spots('cold-storage-rack', 2), [{ row: null, side: 'right', door: null }])
  assert.deepEqual(spots('fridge-triple-door', 5, 11), [{ row: 5, side: null, door: 1 }, { row: 1, side: null, door: 3 }])
})

test('SC-60: il posto di un ripiano si dice con le stesse parole anche fuori dalla scheda, e di uno solo non c’è niente da dire', () => {
  const says = (...spots: readonly (readonly [model: string, shelf: number])[]) => spots.map(([model, shelf]) => [placeName(model, shelf, 'it'), placeName(model, shelf, 'en')])
  assert.deepEqual(says(['fridge-double-door', 8], ['fridge-single-door', 5], ['gondola-small', 2], ['fridge-triple-door', 11], ['cold-storage-rack', 1], ['storage-rack-small', 2], ['wall-shelf-small', 1]), [
    ['terzo ripiano a destra', 'third shelf on the right'], ['quinto ripiano', 'fifth shelf'], ['dietro', 'at the back'], ['primo ripiano, porta 3', 'first shelf, door 3'],
    ['modulo a sinistra', 'module on the left'], ['secondo modulo', 'second module'], ['', ''],
  ])
})

/** Un ripiano di cui conta solo se si può rifornire e svuotare. */
const shelf = (restock: Reason | null, takeBack: Reason | null = null): ShelfCard =>
  ({ product: 'butter', label: 'butter', units: 0, holds: 25, missing: false, can: { restock, assign: null, free: null, takeBack } })
const full: Reason = { code: 'restock.full' }, nothing: Reason = { code: 'restock.nothing', product: 'butter' }, hidden: Reason = { code: 'impossible' }

test('SC-60: con più ripiani scelti il pulsante si accende se va bene almeno uno; se no si legge il motivo che si può sistemare', () => {
  assert.equal(together([shelf(full), shelf(nothing), shelf(null)], 'restock'), null)
  assert.deepEqual(together([shelf(full), shelf(nothing)], 'restock'), nothing)
  assert.deepEqual(together([shelf(full), shelf(full)], 'restock'), full)
  // un ripiano senza cartellino non è una domanda (ME-49), ma se sono tutti così il pulsante non c'è
  assert.deepEqual(together([shelf(hidden), shelf(full)], 'restock'), full)
  assert.deepEqual(together([shelf(hidden), shelf(hidden)], 'restock'), hidden)
})

test('SC-E2: cliccando un ripiano di un prodotto finito si scelgono tutti quelli con quel cartellino, anche se sopra c’è ancora la merce di prima; se no quello solo', () => {
  const [milk, butter, old, cream] = [
    { product: 'fresh-milk', label: 'fresh-milk', units: 8 }, { product: 'butter', label: 'butter', units: 0, missing: true },
    { product: 'fresh-milk', label: 'butter', units: 8, missing: true }, { product: 'cream', label: 'cream', units: 0, missing: true },
  ].map((one) => ({ ...shelf(null), ...one }))
  const shelves = [milk, butter, old, milk, butter, cream]
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((one) => chosenBy(one, shelves)), [[1], [2, 3, 5], [2, 3, 5], [4], [2, 3, 5], [6]])
  // un ripiano vuoto di un prodotto che altrove c'è ancora non è finito (SQ-156)
  assert.deepEqual(chosenBy(1, [{ ...milk, units: 0 }, milk]), [1])
})

test('SC-60: riportando indietro più ripiani, i pezzi che non hanno un posto si contano insieme', () => {
  const noRoom = (units: number): ShelfCard => shelf(null, { code: 'takeBack.noRoom', units })
  assert.deepEqual(together([noRoom(8), shelf(null, { code: 'takeBack.nothing' }), noRoom(3)], 'takeBack'), { code: 'takeBack.noRoom', units: 11 })
  assert.equal(together([noRoom(8), shelf(null)], 'takeBack'), null)
})
