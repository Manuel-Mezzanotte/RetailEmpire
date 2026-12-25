// I controlli di `npm run catalog`: sul catalogo vero non trovano niente, su uno rotto apposta se ne accorgono.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import type { Check } from '../../scripts/rules/catalog/check'
import { CHECKS, run } from '../../scripts/rules/catalog/checks'
import { FILE_NAMES, readTable, type FileName, type Files } from '../../scripts/rules/catalog/csv'
import { show, type Problem } from '../../scripts/rules/catalog/problems'
import { readSources } from '../../scripts/rules/catalog/read'
import { View } from '../../scripts/rules/catalog/view'
import { BROKEN, type Change, type Texts } from './broken'

const { files, paint, documents } = readSources(path.resolve(import.meta.dirname, '../..'))
assert.ok(documents, 'per queste prove ci vogliono la guida, i capitoli e CATALOGO.md')

/** Ciò che un controllo trova dopo queste modifiche. */
function foundBy(check: Check, changes: readonly Change[]): readonly Problem[] {
  const texts: Texts = { files: Object.fromEntries(FILE_NAMES.map((file) => [file, files[file].text])) as Record<FileName, string>, page: documents!.page }
  for (const change of changes) change(texts)
  const changed = Object.fromEntries(FILE_NAMES.map((file) => [file, texts.files[file] === files[file].text ? files[file] : readTable(texts.files[file])]))
  return run(check, new View(changed as unknown as Files, paint, { ...documents!, page: texts.page })) ?? []
}

test('il catalogo vero passa tutti i 59 controlli', () => {
  const view = new View(files, paint, documents)
  assert.deepEqual(CHECKS.flatMap((check) => (run(check, view) ?? [{ text: `saltato: ${check.says}` }]).map(show)), [])
  assert.equal(CHECKS.length, 59)
})

for (const check of CHECKS) {
  const cases = Object.entries(BROKEN).filter(([start]) => check.says.startsWith(start)).flatMap(([, some]) => some)
  test(`si accorge di ${cases.length === 1 ? 'un errore' : `${cases.length} errori`}: ${check.says.slice(0, 80)}…`, () => {
    assert.ok(cases.length > 0, 'nessun catalogo rotto prova questo controllo')
    for (const [name, ...changes] of cases) {
      const found = foundBy(check, changes).map(show)
      assert.ok(found.length > 0, `«${name}» passa`)
      assert.ok(!found.some((text) => text.includes('il controllo si è fermato')), `«${name}» ferma il controllo: ${found.join(' ')}`)
    }
  })
}

test('ogni catalogo rotto è di un controllo che c’è', () => {
  for (const start of Object.keys(BROKEN)) assert.equal(CHECKS.filter((check) => check.says.startsWith(start)).length, 1, start)
  assert.equal(Object.values(BROKEN).flat().length, 194)
})
