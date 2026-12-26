// Da una persona ai suoi vestiti (docs/tecnica/modelli.md, 8.3). Che cosa c'è nel guardaroba lo scelgono i Modelli: qui si guarda solo che sia
// scritto giusto, e che ognuno abbia sempre i suoi.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { dress, tall, type Wardrobe } from '@/shared/dress'
import type { PersonLook } from '@/shared/frame'
import file from '@/shared/wardrobe.json'

const wardrobe = file as unknown as Wardrobe
/** Ciò che ogni persona della fase 1 ha addosso, nell'ordine del file. */
const PARTS = ['skin', 'face', 'hair', 'top', 'pants', 'shoes']
const person = (kind: PersonLook['kind'], look: number): PersonLook => ({ id: 1, kind, look, wardrobe: 1, companions: 0 })
const wears = (kind: PersonLook['kind'], look: number, member?: number): string => dress(person(kind, look), member).map(({ id }) => id).join()

test('modelli, 8.3: la stessa persona ha gli stessi vestiti e la stessa altezza in due esecuzioni', () => {
  const everyone = `import { dress, tall } from './src/shared/dress.ts'
    const people = [0, 1].map((look) => ({ kind: 'owner', look })).concat(Array.from({ length: 200 }, (_, look) => ({ kind: 'customer', look })))
    console.log(JSON.stringify(people.map((person) => [dress(person), dress(person, 1), tall(person), tall(person, 1)])))`
  const [first, second] = [1, 2].map(() => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', everyone], { encoding: 'utf8' })
    assert.equal(status, 0, stderr)
    return stdout
  })
  assert.equal((JSON.parse(first) as unknown[]).length, 202)
  assert.equal(first, second)
})

test('modelli, 8.3: nella fase 1 i clienti prendono a turno venti vestiti completi, e due di fila non sono mai uguali', () => {
  const day = Array.from({ length: 90 }, (_, look) => wears('customer', look))
  assert.equal(new Set(day).size, 20)
  day.forEach((one, i) => { if (i > 0) assert.notEqual(one, day[i - 1], `il cliente ${i} è uguale a quello di prima`) })
  assert.equal(day[25], day[5])
  // chi sta insieme non è vestito uguale
  assert.equal(new Set([0, 1, 2, 3].map((member) => wears('customer', 7, member))).size, 4)
  for (const look of [0, 7, 4_294_967_295]) assert.equal(tall(person('customer', look)), 1_000)
})

test('modelli, 8.3: ognuno dei due avatar ha i suoi vestiti, e nessun cliente ha una cosa fatta solo per loro', () => {
  assert.notEqual(wears('owner', 0), wears('owner', 1))
  const theirs = wardrobe.items.filter((item) => item.for?.includes('owner')).map(({ id }) => id)
  assert.ok(theirs.length > 0)
  for (let look = 0; look < 20; look++) assert.deepEqual(wears('customer', look).split(',').filter((id) => theirs.includes(id)), [])
  assert.throws(() => dress(person('owner', 2)), /owner-2/)
})

test('modelli, 8.3: il guardaroba è scritto giusto: ogni voce ha il suo codice, e ogni vestito ha un pezzo per ogni parte', () => {
  const { edition, items, never, share, outfits } = wardrobe, known = new Map(items.map((item) => [item.id, item]))
  assert.equal(known.size, items.length, 'due voci hanno lo stesso codice')
  for (const { id, part, shape, colors, since } of items) {
    assert.match(id, new RegExp(`^${part}-\\d\\d$`))
    assert.match(shape, /^[a-z][a-z_]*$/, id)
    for (const color of colors) assert.match(color, /^#[0-9a-f]{6}$/, id)
    assert.ok(Number.isInteger(since) && since >= 1 && since <= edition, `${id}: since è ${since}`)
  }
  assert.deepEqual(share, { hat: 125, glasses: 250 })
  assert.deepEqual(Object.keys(outfits), ['owner-0', 'owner-1', ...Array.from({ length: 20 }, (_, i) => `customer-${i}`)])
  for (const [name, ids] of Object.entries(outfits)) {
    const pieces = ids.map((id) => known.get(id) ?? assert.fail(`${name}: «${id}» non è nel guardaroba`)), shapes = pieces.map(({ shape }) => shape)
    const parts = pieces.map(({ part }) => part)
    assert.deepEqual(PARTS.filter((part) => parts.filter((one) => one === part).length !== 1), [], name)
    assert.deepEqual(never.filter(({ shapes: [one, other] }) => shapes.includes(one) && shapes.includes(other)), [], name)
  }
})
