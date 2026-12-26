// Le porte delle copie di lavoro e il loro .env (docs/TECNICA.md, 17). Il codice è in scripts/app/copies.ts.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { COPIES, copyName, copySettings, fillEnv, otherFolder, otherValues } from '../../scripts/app/copies'

const ROOT = path.resolve(import.meta.dirname, '../..')
const EXAMPLE = readFileSync(path.join(ROOT, '.env.example'), 'utf8')
const value = (env: string, name: string) => new RegExp(`^${name}=(.*)$`, 'm').exec(env)?.[1]

test('TECNICA 17: le porte sono quelle della tabella, e nessuna si ripete', () => {
  const rows = [...readFileSync(path.join(ROOT, 'docs/TECNICA.md'), 'utf8').matchAll(/^\| (Cartella principale|`([\w-]+)`[^|]*) \| (3\d{3}) \| (3\d{3}) \| (55\d{3}) \|$/gm)]
  const written = Object.fromEntries(rows.map((row) => [row[2] ?? 'main', { dev: Number(row[3]), start: Number(row[4]), database: Number(row[5]) }]))
  assert.deepEqual(COPIES, written)
  const ports = Object.values(COPIES).flatMap(({ dev, start, database }) => [dev, start, database])
  assert.equal(ports.length, 36)
  assert.equal(new Set(ports).size, 36)
})

test('TECNICA 17: la copia si riconosce dalla cartella, e una senza porte si ferma', () => {
  assert.equal(copyName('/Users/x/RetailEmpire/.worktrees/rules'), 'rules')
  assert.equal(copyName('/Users/x/RetailEmpire'), 'main')
  assert.equal(copyName('/Users/x/RetailEmpire/.worktrees/test-a'), 'test-a')
  assert.equal(copyName('/tmp/rules'), 'main')
  assert.equal(copySettings('rules').DATABASE_URL, 'postgresql://retail_empire:retail_empire@127.0.0.1:55440/retail_empire')
  assert.throws(() => copySettings('altra'), /«altra» non ha le sue porte/)
  assert.throws(() => copySettings('toString'), /non ha le sue porte/)
})

test('TECNICA 17: il .env nasce con le porte della sua copia e un segreto a caso', () => {
  const { text, added } = fillEnv(EXAMPLE, null, copySettings('merge'), 'segreto-a-caso')
  assert.deepEqual(
    ['COMPOSE_PROJECT_NAME', 'DEV_PORT', 'START_PORT', 'DATABASE_PORT', 'BETTER_AUTH_URL', 'BETTER_AUTH_SECRET', 'COOKIE_PREFIX'].map((name) => value(text, name)),
    ['retail-empire-merge', '3060', '3061', '55444', 'http://localhost:3060', 'segreto-a-caso', 'retail-empire-merge'],
  )
  assert.equal(added.length, 9)
  // di ogni valore che cambia da una copia all'altra c'è l'esempio, e gli esempi sono quelli della cartella principale
  for (const [name, wanted] of Object.entries(copySettings('main'))) assert.equal(value(EXAMPLE, name), wanted, name)
})

test('TECNICA 17: rifare npm run setup aggiunge ciò che manca e non tocca il resto', () => {
  const mine = 'DEV_PORT=9999\nBETTER_AUTH_SECRET=il-mio\n# una nota mia\nALTRO=1'
  const { text, added } = fillEnv(EXAMPLE, mine, copySettings('rules'), 'nuovo')
  assert.ok(text.startsWith(`${mine}\n`))
  assert.equal(value(text, 'START_PORT'), '3021')
  assert.deepEqual(added, ['COMPOSE_PROJECT_NAME', 'START_PORT', 'DATABASE_PORT', 'DATABASE_URL', 'TEST_DATABASE_URL', 'BETTER_AUTH_URL', 'COOKIE_PREFIX'])
  assert.ok(!text.includes('nuovo'))
  assert.deepEqual(fillEnv(EXAMPLE, text, copySettings('rules'), 'nuovo'), { text, added: [] })
})

test('TECNICA 17: un .env copiato a mano ha le porte di un’altra copia, e npm run setup lo dice', () => {
  const settings = copySettings('rules')
  assert.deepEqual(otherValues(EXAMPLE, settings), Object.keys(settings))
  assert.deepEqual(otherValues(fillEnv(EXAMPLE, null, settings, 'segreto').text, settings), [])
  // ciò che manca lo aggiunge fillEnv, e non è di un'altra
  assert.deepEqual(otherValues('DEV_PORT=9999\nSTART_PORT="3021"\nALTRO=1', settings), ['DEV_PORT'])
})

test('TECNICA 17: un database già di un’altra cartella si riconosce da dove Docker l’ha acceso', () => {
  const folder = () => mkdtempSync(path.join(tmpdir(), 'retail-empire-copies-')), here = folder(), other = folder(), link = path.join(other, 'link')
  symlinkSync(here, link)
  assert.equal(otherFolder([], here), undefined)
  assert.equal(otherFolder([here, link], here), undefined, 'la stessa cartella, scritta in due modi')
  assert.equal(otherFolder([path.join(other, 'spostata')], here), undefined, 'una cartella che non c’è più')
  assert.equal(otherFolder([here, other], here), other)
})
