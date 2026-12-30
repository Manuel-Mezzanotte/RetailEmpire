import assert from 'node:assert/strict'
import test from 'node:test'
import type { Portrait } from '@/shared/world'
import { createAddressBook } from '../../src/world/miniatures'

// una domanda che non riceve mai risposta non deve tenere ferme tutte le prove
const SOON = { timeout: 2_000 }
const HOW = { language: 'it', main: 24, second: 25 } as const
const front = (name: string): Portrait => ({ front: name, symbol: 0, avatar: 0 })
const nameOf = (what: Portrait): string => ('model' in what ? what.model : 'crate' in what ? what.crate : what.front)

/** Uno studio che disegna quando lo dice la prova, e gli indirizzi che ci sono in questo momento. */
function studio() {
  const drawing: { name: string; done(): void; fail(): void }[] = [], alive = new Set<string>(), read: string[] = []
  const open = (image: Blob): Promise<{ src: string }> => { const src = `blob:${drawing.length} ${alive.size} ${read.length} ${image.size}`; alive.add(src); read.push(src); return Promise.resolve({ src }) }
  URL.revokeObjectURL = (address: string) => { alive.delete(address) }
  const book = createAddressBook((what) => new Promise((ready, fail) => drawing.push({ name: nameOf(what), done: () => ready(new Blob(['x'])), fail: () => fail(new Error('scheda ferma')) })), open)
  const settle = (): Promise<void> => new Promise((done) => setTimeout(done))
  return { book, drawing, alive, settle, drawn: async (which = drawing.length - 1) => { drawing[which].done(); await settle() } }
}

test('formati, 11: la stessa domanda dà lo stesso indirizzo, e si disegna una volta sola', SOON, async () => {
  const { book, drawing, alive, drawn } = studio()
  const both = [book.draw({ model: 'wall-shelf-small' }, HOW), book.draw({ model: 'wall-shelf-small' }, HOW)]
  await drawn()
  const [a, b] = await Promise.all(both)
  assert.equal(a, b)
  assert.equal(await book.draw({ model: 'wall-shelf-small' }, HOW), a)
  assert.equal(drawing.length, 1)
  assert.deepEqual([...alive], [a])
})

test('formati, 11: scrivendo il nome del negozio resta in memoria una sola insegna, e la vecchia si vede finché la nuova non è pronta', SOON, async () => {
  const { book, alive, drawn } = studio()
  const first = book.draw(front('M'), HOW)
  await drawn()
  const old = await first, second = book.draw(front('Me'), HOW)
  assert.ok(alive.has(old), 'la vecchia è stata tolta troppo presto')
  await drawn()
  const fresh = await second
  assert.notEqual(fresh, old)
  assert.deepEqual([...alive], [fresh])
})

test('SC-22: scrivendo in fretta si saltano i nomi di mezzo: mentre una insegna si disegna le altre aspettano, e poi si disegna solo l’ultima', SOON, async () => {
  const { book, drawing, alive, drawn } = studio()
  const asked = ['M', 'Me', 'Mer', 'Merc'].map((name) => book.draw(front(name), HOW))
  assert.deepEqual(drawing.map(({ name }) => name), ['M'])
  await drawn()
  assert.deepEqual(drawing.map(({ name }) => name), ['M', 'Merc'])
  await drawn()
  // chi aspettava un nome a metà riceve l'ultima insegna, e nessuno vede passare quella vecchia
  const answers = await Promise.all(asked)
  assert.deepEqual([...alive], [answers[3]])
  assert.deepEqual(answers, Array(4).fill(answers[3]))
})

test('negozio-3d, 4.6: se ne disegnano due alla volta, e le altre aspettano in fila', SOON, async () => {
  const { book, drawing, drawn } = studio(), models = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door']
  const asked = models.map((model) => book.draw({ model }, HOW))
  assert.deepEqual(drawing.map(({ name }) => name), models.slice(0, 2))
  await drawn(1)
  assert.deepEqual(drawing.map(({ name }) => name), models.slice(0, 3))
  await drawn(0)
  assert.deepEqual(drawing.map(({ name }) => name), models)
  await drawn(2)
  await drawn(3)
  assert.equal(new Set(await Promise.all(asked)).size, models.length)
})

test('formati, 11: il riquadro e l’immagine grande dello stesso arredo restano tutti e due', SOON, async () => {
  const { book, drawing, alive, drawn } = studio(), what = { model: 'wall-shelf-small' }
  const tile = book.draw(what, HOW), large = book.draw(what, { ...HOW, large: true })
  await drawn(0)
  await drawn(1)
  assert.notEqual(await tile, await large)
  assert.equal(alive.size, 2)
  assert.equal(await book.draw(what, HOW), await tile)
  assert.equal(drawing.length, 2)
})

test('formati, 11: una miniatura che non riesce lo dice a chi l’ha chiesta, e richiedendola si riprova', SOON, async () => {
  const { book, drawing, alive, settle, drawn } = studio(), what = { model: 'wall-shelf-small' }
  const first = book.draw(what, HOW)
  drawing[0].fail()
  await assert.rejects(first, /scheda ferma/)
  await settle()
  const again = book.draw(what, HOW)
  await drawn()
  assert.deepEqual([...alive], [await again])
})

test('formati, 11: cambiando lingua o colore l’immagine si rifà; chiudendo lo studio non ne resta nessuna', SOON, async () => {
  const { book, drawing, alive, drawn } = studio()
  // ogni volta cambia una cosa sola
  for (const how of [HOW, { ...HOW, main: 3 }, { ...HOW, main: 3, second: 4 }, { ...HOW, main: 3, second: 4, language: 'en' as const }]) {
    const address = book.draw({ model: 'wall-shelf-small' }, how)
    await drawn()
    await address
  }
  assert.equal(drawing.length, 4)
  assert.equal(alive.size, 1)
  for (const model of ['gondola-small', 'fridge-single-door', 'fridge-double-door']) book.draw({ model }, HOW).catch(assert.fail)
  book.close()
  await drawn(4)
  assert.equal(alive.size, 0, 'nemmeno quella che si stava ancora disegnando')
  assert.equal(drawing.length, 6, 'chi aspettava non si disegna più')
})

test('formati, 11: chiuso lo studio non resta nessuna immagine in memoria, nemmeno quella che si stava disegnando, e a chi la aspettava non si dà un indirizzo già liberato', SOON, async () => {
  const { book, alive, drawn } = studio(), told: string[] = []
  const shelf = book.draw({ model: 'wall-shelf-small' }, HOW)
  await drawn()
  assert.ok(alive.has(await shelf))
  book.draw(front('Merc'), HOW).then((address) => told.push(address), (error: unknown) => told.push(String(error)))
  book.close()
  assert.equal(alive.size, 0)
  await drawn()
  assert.deepEqual([alive.size, told], [0, []])
})

test('formati, 11: se lo studio si chiude mentre disegna, ciò che non riesce non è un errore, e non si disegna altro', SOON, async () => {
  const { book, drawing, settle } = studio(), told: string[] = []
  for (const name of ['wall-shelf-small', 'wall-shelf-large', 'gondola-small']) book.draw({ model: name }, HOW).then(() => told.push(name), (error: unknown) => told.push(String(error)))
  book.close()
  for (const { fail } of drawing) fail()
  await settle()
  assert.deepEqual([told, drawing.length], [[], 2])
})
