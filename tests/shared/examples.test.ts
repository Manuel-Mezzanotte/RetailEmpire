import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import type { FurnitureModel, ProductModel, StructurePiece, SupplyModel } from '@/shared/catalog'
import type { Command } from '@/shared/commands'
import type { Notice, NoticeData } from '@/shared/notices'
import type { Reply } from '@/shared/reasons'
import { csvExample, jsonExample, objectExample, ROOT } from './doc'

// Ogni esempio di formati.md è riscritto qui con il suo tipo, e il documento deve dire la stessa cosa.
// Se un formato cambia e non lo accetta più, si ferma `npm run typecheck`.

test('formati, 2: il comando d’esempio, uno scaffale a parete piccolo da 150 €', () => {
  const command = {
    do: 'furniture.buy', model: 'wall-shelf-small', place: { col: 50, row: 68, floor: 0, facing: 2 }, cost: 15_000,
  } as const satisfies Command
  assert.deepEqual(jsonExample('{ "do": "furniture.buy"'), command)
})

test('formati, 3: il rifiuto d’esempio, che chiude la strada verso la cassa 1 e altri 3', () => {
  const reply = {
    ok: false, why: { code: 'place.closesWay', to: { id: 1042, model: 'checkout-compact', number: 1 }, others: 3 },
  } as const satisfies Reply
  assert.deepEqual(jsonExample('{ "ok": false'), reply)
})

test('formati, 7: l’avviso d’esempio è del giorno 34 alle 11:24', () => {
  const data = { then: 'restock' } as const satisfies NoticeData['product.missing']
  const notice = {
    id: 5120, code: 'product.missing', level: 'warning', about: 'fresh-milk', data,
    since: 33 * 1_440_000 + 11 * 60_000 + 24 * 1_000, until: null, read: false, goTo: { furniture: 1042 },
  } as const satisfies Notice
  assert.deepEqual(jsonExample('{ "id": 5120'), notice)
})

test('formati, 8: il frigorifero 017, com’è nel gioco', () => {
  const fridge = {
    id: 'fridge-double-door', code: '017', name: { it: 'Frigorifero a due porte', en: 'Double-door fridge' },
    category: 'refrigeration', width: 2, depth: 1, height: 2000, stands: 'floor', customers: 'front', staff: 'front',
    keeps: 'cold', shelves: 10, space: 1000, appeal: 2, price: 125_000, buildMinutes: 40,
    node: 'node-double-fridge', ring: 1, stationOf: null, needsStaff: false,
    paintable: ['frame', 'handles', 'panels', 'bands'], kit: 'kit-door-cooler', phase: 1, line: 18,
    data: { clearance: 300, swingDoors: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  } as const satisfies FurnitureModel
  assert.deepEqual(objectExample("{ id: 'fridge-double-door'"), fridge)
})

test('formati, 8: il latte fresco, com’è nel gioco', () => {
  const milk = {
    id: 'fresh-milk', department: 'dept-chilled', name: { it: 'Latte fresco', en: 'Fresh milk' },
    label: { it: 'LATTE', en: 'MILK' }, shape: 'shape-bottle', color: 'blue', keeps: 'cold',
    size: 125, crate: 24, cost: 60, price: 160, demand: 'high', carried: 'hand',
    node: 'node-dairy', ring: 1, variant: false, stage: 2, phase: 1, line: 84,
    data: { similar: 'fresh-milk', measures: [76, 76, 255] },
  } as const satisfies ProductModel
  assert.deepEqual(objectExample("{ id: 'fresh-milk'"), milk)
})

test('formati, 8: le buste di carta, come sono nel gioco', () => {
  const bags = {
    id: 'paper-bags', department: null, name: { it: 'Buste di carta', en: 'Paper bags' },
    label: { it: 'BUSTE DI CARTA', en: 'PAPER BAGS' }, shape: 'shape-bag-bundle', color: 'beige', keeps: 'normal',
    size: 10, crate: 100, cost: 5, node: 'start', ring: 1, phase: 1, line: 2,
  } as const satisfies SupplyModel
  assert.deepEqual(objectExample("{ id: 'paper-bags'"), bags)
})

test('formati, 8: il muro con finestra grande, com’è nel gioco', () => {
  const wall = {
    id: 'structure-wall-with-large-window', name: { it: 'Muro con finestra grande', en: 'Wall with large window' },
    paidBy: ['edge'], width: 2, depth: 0, price: 9000, node: 'start', ring: 1, phase: 1, line: 4, data: {},
  } as const satisfies StructurePiece
  assert.deepEqual(objectExample("{ id: 'structure-wall-with-large-window'"), wall)
})

test('formati, 8: le quattro righe d’esempio sono ancora quelle dei file del catalogo', () => {
  for (const [file, start] of [['arredi', '017;'], ['prodotti', 'fresh-milk;'], ['materiali', 'paper-bags;'], ['struttura', 'structure-wall-with-large-window;']]) {
    const rows = readFileSync(path.join(ROOT, 'docs/catalogo', `${file}.csv`), 'utf8').split('\n').filter((row) => row.startsWith(start))
    assert.equal(rows.length, 1, `${file}.csv, ${start}`)
    const example = csvExample(start)
    assert.equal(rows[0].slice(0, example.length), example, `${file}.csv, ${start}`)
  }
})
