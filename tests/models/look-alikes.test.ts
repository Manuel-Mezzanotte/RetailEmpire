// Forme, colori e scritte dei prodotti, letti dai file del catalogo (docs/CATALOGO.md; docs/progetto/9-aspetto.md). I numeri e i colori sono
// riscritti a mano dalle regole.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT, table, type Row } from '../../scripts/models/catalog'
import { contrast, inkOn } from '../../src/world/labels'
import { colorsOf } from '../../src/world/product-colors'

const products = table('prodotti'), goods = [...products, ...table('materiali')], shapes = table('forme'), furniture = table('arredi'), departments = table('reparti')
const groupOf = new Map(shapes.map((row) => [row.id, row.gruppo]))
/** AS-24: i venti colori, e se la scritta sopra è bianca. */
const COLORS: Readonly<Record<string, readonly [color: string, white: boolean]>> = {
  bianco: ['#f7f7f2', false], crema: ['#f7ebc8', false], beige: ['#dcc39a', false], giallo: ['#f5c518', false], oro: ['#c4932a', false], arancione: ['#f5862b', false], rosso: ['#cf2e2b', true],
  'rosso scuro': ['#8a1f30', true], rosa: ['#f08bb0', false], viola: ['#7a49ad', true], blu: ['#1f58b5', true], azzurro: ['#4aaee6', false], celeste: ['#bfe3f2', false], verde: ['#2c8340', true],
  'verde chiaro': ['#a4d35e', false], 'verde scuro': ['#1b5533', true], marrone: ['#7a4a2b', true], grigio: ['#9aa5a8', false], argento: ['#c6ced3', false], nero: ['#26292c', true],
}
/** «001-003,021»: i codici uno per uno. */
const codes = (cell: string): string[] => cell.split(',').filter(Boolean).flatMap((part) => {
  const [from, to = from] = part.split('-').map(Number)
  return Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(3, '0'))
})
/** I prodotti che si confondono: stessa forma e stesso colore, in reparti che un giocatore può vedere vicini. */
function twins(all: readonly Row[]): string[] {
  const near = (a: string, b: string): boolean => {
    const [one, other] = [a, b].map((id) => departments.find((row) => row.id === id) ?? assert.fail(id)), shared = (left: string[], right: string[]) => left.some((x) => right.includes(x))
    return a === b || shared(one.nodi.split(','), other.nodi.split(',')) || shared(codes(one.arredo_consigliato), codes(other.arredo_consigliato))
  }
  return all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.forma === b.forma && a.colore === b.colore && near(a.reparto, b.reparto)).map((b) => `${a.id} e ${b.id}`))
}

test('AS-24, AS-E3: ogni prodotto ha uno dei venti colori, e nel gioco è quello; la scritta è bianca sugli otto più scuri, e il contrasto è sempre almeno 4,5', () => {
  assert.equal(Object.keys(COLORS).length, 20)
  assert.deepEqual(goods.filter(({ colore }) => !(colore in COLORS)).map(({ id }) => id), [])
  for (const { id, colore } of goods) assert.equal(colorsOf(id).main, COLORS[colore][0], id)
  for (const [name, [color, white]] of Object.entries(COLORS)) {
    assert.equal(inkOn(color) === '#ffffff', white, name)
    assert.ok(contrast(color, inkOn(color)) >= 4.5, `${name}: ${contrast(color, inkOn(color)).toFixed(2)}`)
  }
})

test('AS-35: due latti hanno la stessa bottiglia e un altro colore; nello stesso reparto due prodotti non sono mai uguali', () => {
  const [fresh, free] = ['fresh-milk', 'lactose-free-milk'].map((id) => products.find((row) => row.id === id) ?? assert.fail(id))
  assert.equal(fresh.forma, free.forma)
  assert.notEqual(fresh.colore, free.colore)
  assert.notEqual(fresh.etichetta_it, free.etichetta_it)
  for (const { id } of departments) assert.deepEqual(twins(products.filter(({ reparto }) => reparto === id)), [], id)
  assert.deepEqual(twins([fresh, { ...free, colore: fresh.colore }]), ['fresh-milk e lactose-free-milk'])
})

test('CA-25: la scritta è in maiuscolo, di al massimo 14 caratteri, nelle due lingue; 178 voci su 289 l’hanno sulla confezione', () => {
  for (const { id, etichetta_it, etichetta_en } of goods) for (const label of [etichetta_it, etichetta_en]) assert.ok(label.length > 0 && label.length <= 14 && label === label.toUpperCase(), `${id}: «${label}»`)
  assert.equal(products.length, 289)
  assert.equal(products.filter(({ forma }) => groupOf.get(forma) === 'confezione').length, 178)
  assert.equal(products.filter(({ forma }) => groupOf.get(forma) !== 'confezione').length, 111)
})

test('CA-26: 92 forme per 290 voci; due prodotti non si confondono nemmeno fra reparti vicini', () => {
  assert.equal(goods.length, 290)
  assert.deepEqual(['confezione', 'fresco', 'oggetto'].map((group) => shapes.filter(({ gruppo }) => gruppo === group).length), [40, 16, 36])
  assert.equal(shapes.length, 92)
  assert.deepEqual(shapes.filter(({ id }) => !goods.some(({ forma }) => forma === id)).map(({ id }) => id), [])
  assert.deepEqual(goods.filter(({ forma }) => !groupOf.has(forma)).map(({ id }) => id), [])
  assert.deepEqual(twins(products), [])
  // la dispensa e la colazione stanno sullo stesso scaffale: una cosa uguale, nei due reparti, si trova
  const one = products.find(({ reparto }) => reparto === 'dept-pantry') as Row
  assert.equal(twins([one, { ...one, id: 'altro', reparto: 'dept-breakfast' }]).length, 1)
})

test('CA-41: 78 famiglie di arredi e 92 forme; ogni famiglia ha un programma solo, che fa tutti i suoi arredi', () => {
  assert.equal(furniture.length, 266)
  assert.equal(new Set(furniture.map(({ kit }) => kit)).size, 78)
  const today = furniture.filter(({ fase }) => fase === '1'), kits = [...new Set(today.map(({ kit }) => kit))]
  assert.ok(kits.length < today.length)
  for (const kit of kits) {
    const file = path.join(ROOT, `art/furniture/${kit.replace('kit-', '').replaceAll('-', '_')}.py`)
    assert.ok(existsSync(file), kit)
    // le misure le legge dal catalogo, quindi un arredo in più è una riga in più
    assert.match(readFileSync(file, 'utf8'), /item\.(width|depth|height)/, kit)
  }
})
