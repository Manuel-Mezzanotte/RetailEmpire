// Un .glb rovinato non ferma il controllo degli altri, e si sa qual è (docs/tecnica/modelli.md, 3).
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { openFolder } from '../../scripts/models/folder'

const cup = readFileSync(path.join(ROOT, 'public/models/shapes/shape-cup.glb'))
/** Una cartella di modelli con questi file. */
function folder(files: Readonly<Record<string, Buffer | string>>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'retail-empire-folder-'))
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
    writeFileSync(path.join(root, name), body)
  }
  return root
}

test('un .glb vuoto, tagliato o di un altro tipo dice il suo nome e che cos’ha, e gli altri si aprono lo stesso', () => {
  const damaged = Buffer.from(cup)
  damaged.fill(120, 20, 60)                                                                   // la prima parte, quella con i nomi, non si legge più
  const { models, broken } = openFolder(folder({
    'shapes/good.glb': cup, 'shapes/empty.glb': '', 'shapes/cut.glb': cup.subarray(0, 900), 'shapes/stub.glb': cup.subarray(0, 10), 'shapes/longer.glb': Buffer.concat([cup, Buffer.alloc(4)]),
    'furniture/001.glb': 'una pagina di errore, non un modello', 'people.glb': damaged, 'style-2/try.glb': '', 'index.json': '{ "files": {} }',
  }))
  assert.deepEqual([...models.keys()], ['shapes/good'])
  assert.deepEqual([...broken.keys()], ['furniture/001', 'people', 'shapes/cut', 'shapes/empty', 'shapes/longer', 'shapes/stub'])
  const says = (name: string): string => broken.get(name) ?? ''
  assert.equal(says('shapes/empty'), 'non si legge: è vuoto')
  assert.equal(says('furniture/001'), 'non si legge: non è un .glb')
  assert.match(says('shapes/cut'), new RegExp(`è lungo 900 byte invece di ${cup.length}: è tagliato`))
  assert.match(says('shapes/longer'), new RegExp(`è lungo ${cup.length + 4} byte invece di ${cup.length}`))
  assert.match(says('shapes/stub'), /è lungo 10 byte invece di almeno 20/)
  assert.match(says('people'), /^non si legge: /)
})

test('senza cartella non c’è niente da controllare; un index.json rovinato si dice, e i modelli si aprono', () => {
  assert.equal(openFolder(path.join(tmpdir(), 'retail-empire-non-esiste')).models.size, 0)
  const { models, broken, index } = openFolder(folder({ 'shapes/good.glb': cup, 'index.json': '{ "files": {' }))
  assert.equal(models.size, 1)
  assert.deepEqual([...broken.keys()], ['index.json'])
  assert.deepEqual(index.files, {})
})
