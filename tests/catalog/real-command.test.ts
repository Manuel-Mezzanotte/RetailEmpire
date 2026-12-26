// `npm run catalog` vero, in una copia del progetto fatta apposta: quando scrive, quando no, e come finisce.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '../..')

test('TECNICA 4: con un errore il comando finisce male e il catalogo di prima resta; se non è cambiato niente non lo riscrive', () => {
  const copy = mkdtempSync(path.join(tmpdir(), 'retail-empire-catalog-'))
  for (const part of ['docs/catalogo', 'scripts/rules', 'src/shared', 'src/catalog', 'package.json']) cpSync(path.join(ROOT, part), path.join(copy, part), { recursive: true })
  const made = path.join(copy, 'src/catalog/generated/catalog.ts'), prices = path.join(copy, 'docs/catalogo/prodotti.csv'), good = readFileSync(prices, 'utf8')
  const run = () => {
    const tsx = pathToFileURL(path.join(ROOT, 'node_modules/tsx/dist/loader.mjs')).href
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', tsx, 'scripts/rules/catalog.ts'], { cwd: copy, encoding: 'utf8' })
    return { status, says: stdout + stderr }
  }

  const first = run()
  assert.equal(first.status, 0, first.says)
  assert.ok(existsSync(made))
  // chi guarda i file mentre si lavora non deve ripartire per niente
  const before = readFileSync(made, 'utf8'), long = new Date('2020-01-01T00:00:00Z')
  utimesSync(made, long, long)
  assert.match(run().says, /uguale a prima/)
  assert.equal(statSync(made).mtime.getTime(), long.getTime())

  assert.ok(good.includes(';1.50;'), 'il prezzo da rovinare non c’è più')
  writeFileSync(prices, good.replace(';1.50;', ';1,50;'))
  const wrong = run()
  assert.equal(wrong.status, 1, wrong.says)
  assert.match(wrong.says, /prodotti\.csv, riga \d+, colonna \w+: «1,50» non ha due decimali/)
  assert.equal(readFileSync(made, 'utf8'), before)

  writeFileSync(prices, good.replace(';1.50;', ';1.60;'))
  const dearer = run()
  assert.equal(dearer.status, 0, dearer.says)
  assert.match(dearer.says, /nuovo/)
  assert.notEqual(readFileSync(made, 'utf8'), before)
})
