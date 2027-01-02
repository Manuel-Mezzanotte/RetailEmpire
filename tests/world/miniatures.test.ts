import assert from 'node:assert/strict'
import test from 'node:test'
import type { Portrait } from '@/shared/world'
import { createAddressBook } from '../../src/world/miniatures'

// una domanda che non riceve mai risposta non deve tenere ferme tutte le prove
const SOON = { timeout: 2_000 }
const HOW = { language: 'it', main: 24, second: 25 } as const
const front = (name: string): Portrait => ({ front: name, symbol: 0, avatar: 0 })
const nameOf = (what: Portrait): string => ('model' in what ? what.model : 'crate' in what ? what.crate : 'person' in what ? `persona ${what.person.look}` : what.front)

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

test('negozio-3d, 4.6: ciò che qualcuno guarda passa davanti a ciò che si prepara per dopo; a parità, prima chi ha chiesto prima', SOON, async () => {
  const { book, drawing, drawn } = studio(), ask = (model: string, ahead?: true): void => { book.draw({ model }, { ...HOW, ahead }).catch(assert.fail) }
  for (const model of ['rice', 'salt', 'flour', 'sugar', 'eggs']) ask(model, true)
  ask('wall-shelf-small')
  ask('gondola-small')
  // lo zucchero si stava già preparando, e adesso qualcuno lo guarda: l'aveva chiesto prima degli scaffali
  ask('sugar')
  for (let i = 0; i < 7; i++) await drawn(i)
  assert.deepEqual(drawing.map(({ name }) => name), ['rice', 'salt', 'sugar', 'wall-shelf-small', 'gondola-small', 'flour', 'eggs'])
})

test('negozio-3d, 4.6: una domanda ritirata lascia il posto, e non si disegna; se la aspetta anche un altro si disegna lo stesso', SOON, async () => {
  const { book, drawing, settle, drawn } = studio(), told: string[] = [], away = new AbortController(), names = (): string[] => drawing.map(({ name }) => name)
  const ask = (model: string, signal?: AbortSignal): void => { book.draw({ model }, { ...HOW, signal }).then(() => told.push(model), assert.fail) }
  for (const model of ['rice', 'salt', 'flour', 'sugar', 'eggs']) ask(model, away.signal)
  ask('sugar')
  away.abort()
  ask('butter', away.signal)
  ask('cream')
  for (let i = 0; i < 4; i++) await drawn(i)
  // riso e sale erano già cominciati: si finiscono, e chi li richiede li trova pronti
  assert.deepEqual(names(), ['rice', 'salt', 'sugar', 'cream'])
  ask('rice')
  await settle()
  assert.equal(drawing.length, 4)
  // chi ci ripensa la richiede come se fosse la prima volta
  ask('flour')
  await drawn(4)
  assert.deepEqual([names().slice(4), told.at(-1)], [['flour'], 'flour'])
})

test('negozio-3d, 4.6: cambiati i colori mentre una cosa si disegna, se nessuno la vuole più non si ridisegna', SOON, async () => {
  const { book, drawing, alive, drawn } = studio(), what = { model: 'wall-shelf-small' }
  for (const how of [HOW, { ...HOW, main: 3 }]) {
    const away = new AbortController()
    book.draw(what, { ...how, signal: away.signal }).catch(assert.fail)
    away.abort()
  }
  await drawn()
  assert.deepEqual([drawing.length, alive.size], [1, 0], 'quella con i colori di prima non la vede nessuno')
  const again = book.draw(what, { ...HOW, main: 3 })
  await drawn()
  assert.deepEqual([...alive], [await again])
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

test('formati, 11: due persone vestite uguali hanno lo stesso ritratto, qualunque siano i colori del negozio; dei vecchi se ne tengono sessanta', SOON, async () => {
  const { book, drawing, alive, settle } = studio(), someone = (id: number, look: number, member = 0): Portrait => ({ person: { id, kind: 'customer', look, wardrobe: 2, profile: 'family', companions: 2 }, member })
  const draw = async (what: Portrait, main: typeof HOW['main'] | 3 = HOW.main): Promise<string> => { const asked = book.draw(what, { ...HOW, main }), before = drawing.length; await settle(); for (const { done } of drawing.slice(before - 1)) done(); return asked }
  const first = await draw(someone(1, 7))
  assert.equal(await draw(someone(2, 7)), first)
  assert.equal(await draw(someone(1, 7), 3), first)
  assert.notEqual(await draw(someone(1, 7, 2)), first, 'suo figlio è un altro')
  for (let look = 100; look < 160; look++) await draw(someone(look, look))
  assert.equal(alive.size, 60)
  assert.ok(!alive.has(first), 'il più vecchio si libera')
})
