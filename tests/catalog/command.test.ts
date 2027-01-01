// `npm run catalog` dall'inizio alla fine, con i file cambiati solo in memoria (docs/TECNICA.md, 4).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHECKS } from '../../scripts/rules/catalog/checks'
import { explain, inspect, type Report } from '../../scripts/rules/catalog/inspect'
import { differences, refreshed } from '../../scripts/rules/catalog/page'
import { View } from '../../scripts/rules/catalog/view'
import { textId } from '../../src/shared/dice'
import { changed, REAL, set } from './broken'

const inspected = ({ files, paint, documents }: typeof REAL): Report => inspect(files, paint, documents)
const pageOf = ({ files, paint, documents }: typeof REAL): string => refreshed(documents.page, differences(documents.page, new View(files, paint, documents), CHECKS))
const real = inspected(REAL)

test('un prezzo cambiato nel CSV cambia nel gioco senza toccare altro', () => {
  const { failures, catalog } = inspected(changed(set('prodotti', 'sugar', { prezzo: '1.60' })))
  assert.deepEqual(failures, [])
  assert.equal(real.catalog.PRODUCTS.find(({ id }) => id === 'sugar')?.price, 150)
  assert.deepEqual(catalog, { ...real.catalog, PRODUCTS: real.catalog.PRODUCTS.map((product) => (product.id === 'sugar' ? { ...product, price: 160 } : product)) })
})

test('una virgola al posto di un punto ferma tutto con file, riga e colonna', () => {
  const report = inspected(changed(set('prodotti', 'sugar', { costo: '0,70' })))
  assert.equal(report.complete, false)
  const text = explain(report)
  assert.match(text, /^Catalogo: c’è un errore\./)
  assert.match(text, /\n- prodotti\.csv, riga 6, colonna costo: «0,70» non ha due decimali, scritti dopo un punto$/)
})

test('un nome che non c’è ferma tutto prima dei controlli che ci si appoggiano', () => {
  const report = inspected(changed(set('prodotti', 'sugar', { forma: 'shape-sugar-loaf' })))
  assert.equal(report.complete, false)
  assert.match(explain(report), /prodotti\.csv, riga 6, colonna forma: .*shape-sugar-loaf/)
})

test('due id che nei tiri danno lo stesso numero fermano tutto', () => {
  const [one, other] = ['old-peach-snack', 'warm-lemon-paste-keg']
  assert.equal(textId(one), textId(other))
  const report = inspected(changed(set('prodotti', 'rice', { id: one }), set('arredi', '280', { id: other })))
  assert.match(explain(report), /prodotti\.csv, riga \d+, colonna id: «old-peach-snack» e «warm-lemon-paste-keg» nei tiri danno lo stesso numero/)
})

test('un prezzo che si legge anche in CATALOGO.md: lo dice, e la pagina si riscrive da sola', () => {
  const dearer = changed(set('prodotti', 'honey', { prezzo: '7.20' }), set('arredi', '135', { dati: 'colli=12 prezzo-piano=12000' }))
  const text = explain(inspected(dearer))
  assert.match(text, /CATALOGO\.md, riga \d+, colonna Prezzi in euro: c’è «da 2,30 a 6,90», dai file viene «da 2,30 a 7,20»/)
  assert.match(text, /npm run catalog -- --page/)
  const page = pageOf(dearer), [before, after] = [REAL.documents.page, page].map((whole) => whole.split('\n'))
  assert.ok(page.includes('da 2,30 a 7,20') && !page.includes('da 2,30 a 6,90'))
  assert.equal(after.length, before.length)
  assert.equal(after.filter((line, i) => line !== before[i]).length, 3, 'cambiano solo le righe di quei due prezzi: il secondo si legge in due tabelle')
  assert.deepEqual(inspected({ ...dearer, documents: { ...dearer.documents, page } }).failures, [])
})

test('una pagina già giusta non cambia nemmeno di una virgola', () => assert.equal(pageOf(REAL), REAL.documents.page))

test('senza i documenti, come dentro Docker, passano gli altri 48 controlli e lo si dice', () => {
  const { failures, passed, skipped, complete, catalog } = inspect(REAL.files, REAL.paint)
  assert.deepEqual({ failures, passed, skipped, complete }, { failures: [], passed: 48, skipped: 13, complete: true })
  assert.deepEqual(catalog, real.catalog)
})

test('mille errori uguali non riempiono il terminale: se ne leggono 25, e quanti altri sono', () => {
  const sources = changed((texts) => { texts.files.prodotti = texts.files.prodotti.replaceAll(';media;', ';così così;') })
  const text = explain(inspected(sources))
  assert.equal(text.match(/^- /gm)?.length, 25)
  assert.match(text, /\n {2}… e altri \d+$/)
})
