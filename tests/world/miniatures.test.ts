import assert from 'node:assert/strict'
import test from 'node:test'
import type { Portrait } from '@/shared/world'
import { createAddressBook } from '../../src/world/miniatures'

// una domanda che non riceve mai risposta non deve tenere ferme tutte le prove
const SOON = { timeout: 2_000 }
const HOW = { language: 'it', main: 24, second: 25 } as const
const front = (name: string): Portrait => ({ front: name, symbol: 0, avatar: 0 })

/** Uno studio che disegna quando lo dice la prova, e gli indirizzi che ci sono in questo momento. */
function studio() {
  const waiting: (() => void)[] = [], alive = new Set<string>(), { createObjectURL, revokeObjectURL } = URL
  URL.createObjectURL = (blob: Blob) => { const address = createObjectURL(blob); alive.add(address); return address }
  URL.revokeObjectURL = (address: string) => { alive.delete(address); revokeObjectURL(address) }
  const book = createAddressBook(() => new Promise((ready) => waiting.push(() => ready(new Blob(['x'])))))
  return { book, waiting, alive, drawn: async (which = waiting.length - 1) => { waiting[which](); await new Promise((done) => setTimeout(done)) } }
}

test('formati, 11: la stessa domanda dà lo stesso indirizzo, e si disegna una volta sola', SOON, async () => {
  const { book, waiting, alive, drawn } = studio()
  const both = [book.draw({ model: 'wall-shelf-small' }, HOW), book.draw({ model: 'wall-shelf-small' }, HOW)]
  await drawn()
  const [a, b] = await Promise.all(both)
  assert.equal(a, b)
  assert.equal(waiting.length, 1)
  assert.equal(await book.draw({ model: 'wall-shelf-small' }, HOW), a)
  assert.equal(alive.size, 1)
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

test('formati, 11: scrivendo in fretta tutte le domande finiscono sull’ultima insegna', SOON, async () => {
  const { book, waiting, alive, drawn } = studio()
  const asked = ['M', 'Me', 'Mer'].map((name) => book.draw(front(name), HOW))
  // le risposte arrivano in disordine
  for (const which of [2, 0, 1]) await drawn(which)
  const answers = await Promise.all(asked)
  assert.equal(waiting.length, 3)
  assert.deepEqual([...alive], [answers[2]])
  assert.deepEqual(answers, [answers[2], answers[2], answers[2]])
})

test('formati, 11: cambiando lingua o colore l’immagine si rifà; chiudendo lo studio non ne resta nessuna', SOON, async () => {
  const { book, waiting, alive, drawn } = studio()
  for (const how of [HOW, { ...HOW, language: 'en' as const }, { ...HOW, main: 3 }]) {
    const address = book.draw({ model: 'wall-shelf-small' }, how)
    await drawn()
    await address
  }
  assert.equal(waiting.length, 3)
  assert.equal(alive.size, 1)
  const late = book.draw({ model: 'gondola-small' }, HOW)
  book.close()
  await drawn()
  await late
  assert.equal(alive.size, 0, 'nemmeno quella che si stava ancora disegnando')
})
