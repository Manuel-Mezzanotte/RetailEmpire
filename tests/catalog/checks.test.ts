// I controlli di `npm run catalog`: sul catalogo vero non trovano niente, su uno rotto apposta se ne accorgono.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Check } from '../../scripts/rules/catalog/check'
import { CHECKS, run } from '../../scripts/rules/catalog/checks'
import { show } from '../../scripts/rules/catalog/problems'
import { View } from '../../scripts/rules/catalog/view'
import { BROKEN, changed, REAL } from './broken'

const foundBy = (check: Check, { files, paint, documents }: typeof REAL): string[] =>
  (run(check, new View(files, paint, documents)) ?? [{ text: `saltato: ${check.says}` }]).map(show)

test('il catalogo vero passa tutti i 61 controlli', () => {
  const view = new View(REAL.files, REAL.paint, REAL.documents)
  assert.deepEqual(CHECKS.flatMap((check) => (run(check, view) ?? [{ text: `saltato: ${check.says}` }]).map(show)), [])
  assert.equal(CHECKS.length, 61)
})

for (const check of CHECKS) {
  const cases = Object.entries(BROKEN).filter(([start]) => check.says.startsWith(start)).flatMap(([, some]) => some)
  test(`si accorge di ${cases.length === 1 ? 'un errore' : `${cases.length} errori`}: ${check.says.slice(0, 80)}…`, () => {
    assert.ok(cases.length > 0, 'nessun catalogo rotto prova questo controllo')
    for (const [name, ...changes] of cases) {
      const found = foundBy(check, changed(...changes))
      assert.ok(found.length > 0, `«${name}» passa`)
      assert.ok(!found.some((text) => /il controllo si è fermato|^saltato/.test(text)), `«${name}»: ${found.join(' ')}`)
    }
  })
}

test('ogni catalogo rotto è di un controllo che c’è', () => {
  for (const start of Object.keys(BROKEN)) assert.equal(CHECKS.filter((check) => check.says.startsWith(start)).length, 1, start)
  assert.equal(Object.values(BROKEN).flat().length, 218)
})
