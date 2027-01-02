// I modelli dal sito al negozio, con un sito finto: quando si riprova, quando no, e che cosa resta del file (docs/TECNICA.md, 8 e 14).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import type { ModelIndex } from '../../src/shared/models'
import type { PackSheets } from '../../src/shared/symbols/pack-sheets'
import type { Model, ModelSource, PeopleModel } from '../../src/world/model'
import { Fetching } from '../../src/world/fetching'
import { Furniture } from '../../src/world/furniture'
import { Wardrobe } from '../../src/world/materials'
import { Library, readModel, siteModels } from '../../src/world/models'
import { bytesOf, fromNetwork } from '../../src/world/network'
import { Palette } from '../../src/world/palette'
import { plainFurniture } from '../../src/world/plain'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { furniture } from './shop'

const KEY = 'furniture/001'
const list = { blender: '', products: {}, packs: { hash: 'cafe5678' }, files: { [KEY]: { hash: 'abcd1234' } } } as unknown as ModelIndex
const turns = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve() }
/** Come `turns`, ma lascia passare anche i pezzi di una risposta. */
const settle = async (): Promise<void> => { for (let i = 0; i < 5; i++) await new Promise((wake) => setImmediate(wake)) }

/** Il sito risponde in quest'ordine, poi sempre come l'ultima volta. `down`: la rete non c'è. `silent`: non risponde mai. */
function site(context: TestContext, ...answers: readonly (number | 'down' | 'silent')[]): string[] {
  const asked: string[] = []
  context.mock.method(globalThis, 'fetch', (address: string, { signal }: { signal: AbortSignal }) => {
    const answer = answers[Math.min(asked.push(address), answers.length) - 1]
    if (answer === 'silent') return new Promise((_, fail) => { signal.addEventListener('abort', () => fail(signal.reason as Error)) })
    return answer === 'down' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(new Response(null, { status: answer }))
  })
  return asked
}
/** Che cosa ne esce, dopo aver aspettato quanto serve. */
async function outcome(context: TestContext, asking: Promise<unknown>): Promise<unknown> {
  let end: unknown = 'aspetta ancora'
  asking.then((model) => { end = model }, (error: unknown) => { end = String(error) })
  for (let i = 0; i < 100; i++) { await turns(); context.mock.timers.tick(200) }
  await turns()
  return end
}

test('TECNICA, 14: il modello si chiede con la sua impronta, e se il sito non ce l’ha più non si insiste', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 404)
  assert.equal(await outcome(context, siteModels(list).load(KEY)), null)
  assert.deepEqual(asked, ['/models/abcd1234/furniture/001.glb'])
})

test('SC-25: se il sito inciampa si prova tre volte, poi ci si ferma: una scatola si mette solo al posto di un modello che non c’è', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  // mentre il sito si aggiorna la strada verso il mini PC risponde così
  for (const status of [500, 502, 503, 530]) {
    const asked = site(context, status, status, status, 404), source = siteModels(list)
    assert.match(String(await outcome(context, source.load(KEY))), new RegExp(`il sito ha risposto ${status} a /models/abcd1234/furniture/001.glb`))
    assert.equal(asked.length, 3)
    // «Riprova» lo chiede di nuovo
    assert.equal(await outcome(context, source.load(KEY)), null)
    assert.equal(asked.length, 4)
  }
  // se si riprende prima, nessuno se ne accorge
  const asked = site(context, 503, 502, 404)
  assert.equal(await outcome(context, siteModels(list).load(KEY)), null)
  assert.equal(asked.length, 3)
})

/** Una risposta che arriva un pezzo alla volta, quando lo dice la prova. */
function slowAnswer(): { readonly answer: Response; readonly send: (piece: number) => void; readonly end: () => void } {
  let pipe: ReadableStreamDefaultController<Uint8Array> | undefined
  const answer = new Response(new ReadableStream<Uint8Array>({ start(control) { pipe = control } }))
  return { answer, send: (piece) => pipe?.enqueue(Uint8Array.of(piece)), end: () => pipe?.close() }
}

test('SC-25: se dalla rete non arriva niente per dieci secondi si smette di aspettare, senza insistere, e la domanda si chiude davvero (SC-12)', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 'silent', 'silent', 404), other = { ...list, files: { ...list.files, 'furniture/002': { hash: 'ef567890' } } } as unknown as ModelIndex, source = siteModels(other)
  const ends = [KEY, 'furniture/002'].map((key) => source.load(key).then(() => 'arrivato', (error: unknown) => String(error))), over: string[] = []
  for (const end of ends) end.then((how) => over.push(how)).catch(assert.fail)
  await turns()
  context.mock.timers.tick(9_999)
  await turns()
  assert.deepEqual([asked.length, over], [2, []])
  context.mock.timers.tick(1)
  await turns()
  assert.deepEqual(over, ['Error: dalla rete non arriva più niente', 'Error: dalla rete non arriva più niente'])
  // la risposta di prima non arriva più a nessuno: a chi riprova serve il suo posto
  const { mock: { calls } } = globalThis.fetch as unknown as { mock: { calls: { arguments: [string, { signal: AbortSignal }] }[] } }
  assert.ok(calls.every(({ arguments: [, { signal }] }) => signal.aborted))
  context.mock.timers.tick(60_000)
  await turns()
  assert.equal(asked.length, 2)
  assert.equal(await outcome(context, source.load(KEY)), null)
})

test('SC-25: finché arriva qualcosa si aspetta, anche se la rete è lentissima; e vale per tutti quelli che aspettano', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const slow = slowAnswer(), late = slowAnswer(), order = [slow, late]
  context.mock.method(globalThis, 'fetch', () => Promise.resolve(order.shift()?.answer))
  const files = [0, 1].map(() => fromNetwork(async (signal) => [...new Uint8Array(await bytesOf(await fetch('/x', { signal })))])), end: unknown[] = []
  files.forEach((file, i) => { file.then((all) => { end[i] = all }, (error: unknown) => { end[i] = String(error) }) })
  const pass = async (seconds: number): Promise<void> => { await settle(); context.mock.timers.tick(seconds * 1000); await settle() }
  await settle()
  // un pezzo ogni nove secondi, per più di un minuto: il secondo file intanto è in coda
  for (let i = 0; i < 8; i++) { slow.send(i); await pass(9) }
  assert.deepEqual(end, [])
  slow.end()
  await settle()
  assert.deepEqual(end, [[0, 1, 2, 3, 4, 5, 6, 7]])
  // da quando arriva l'ultima cosa si ricomincia a contare
  await pass(9.9)
  assert.equal(end.length, 1)
  await pass(0.2)
  assert.deepEqual(end[1], 'Error: dalla rete non arriva più niente')
})

test('TECNICA, 8: caduta la rete, un modello si può chiedere di nuovo (PA-102)', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 'down', 'down', 'down', 404), source = siteModels(list)
  assert.match(String(await outcome(context, source.load(KEY))), /Failed to fetch/)
  assert.equal(asked.length, 3)
  assert.equal(await outcome(context, source.load(KEY)), null)
  assert.equal(asked.length, 4)
})

test('TECNICA, 14: un file che non è in index.json non si chiede nemmeno, e lo stesso file si chiede una volta sola', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 404), source = siteModels(list)
  assert.equal(await outcome(context, source.load('furniture/999')), null)
  assert.equal(await outcome(context, source.load('toString')), null)
  assert.deepEqual(asked, [])
  await outcome(context, Promise.all([source.load(KEY), source.load(KEY)]))
  assert.equal(asked.length, 1)
})

test('formati, 11: il caricamento conta i file uno per uno, fino all’ultimo', async () => {
  const model: Model = plainFurniture('wall-shelf-small'), told: string[] = []
  const library = new Library({ load: () => Promise.resolve(model), pack: () => Promise.resolve(null), people: () => Promise.resolve({} as PeopleModel), sheets: () => Promise.resolve({ parts: {}, packs: {} }) }, () => {})
  const ask = () => library.want({ furniture: ['wall-shelf-small', 'gondola-small', 'wall-shelf-small'], shapes: ['shapes/shape-box'], sheets: true, building: true, people: true }, (count, of) => told.push(`${count}/${of}`))
  await ask()
  // due arredi diversi, una forma, i fogli delle confezioni, i muri e le persone
  assert.deepEqual(told, ['1/6', '2/6', '3/6', '4/6', '5/6', '6/6'])
  // ciò che c'è già non si aspetta un'altra volta
  await ask()
  assert.equal(told.length, 6)
})

const SHEETS: PackSheets = { parts: {}, packs: { flour: { size: [100, 200], second: '#222222', steps: [['fill', 'main', 'M0 0H1V1Z']] } } }

test('TECNICA, 14: i fogli delle confezioni si chiedono come un modello, con la loro impronta, e il negozio li aspetta', async (context) => {
  const { answer, send, end } = slowAnswer(), asked: string[] = [], file = new TextEncoder().encode(JSON.stringify(SHEETS))
  context.mock.method(globalThis, 'fetch', (address: string) => { asked.push(address); return Promise.resolve(answer) })
  const library = new Library(siteModels(list), () => {}), told: string[] = []
  let ready = false
  const wanted = library.want({ sheets: true }, (count, of) => told.push(`${count}/${of}`)).then(() => { ready = true })
  for (const byte of file.subarray(0, -1)) send(byte)
  await settle()
  assert.deepEqual([ready, told, library.sheets.packs], [false, [], {}], 'il negozio si apre senza le stampe')
  for (const byte of file.subarray(-1)) send(byte)
  end()
  await wanted
  assert.deepEqual([asked, told, library.sheets], [['/models/cafe5678/packs.json'], ['1/1'], SHEETS])
})

test('SC-25: se i fogli non arrivano ci si ferma e si può riprovare; se il sito non li ha più si dice, e le confezioni hanno l’etichetta semplice', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 502, 'down', 502, 404), missing: string[] = [], library = new Library(siteModels(list), (what) => missing.push(what))
  assert.match(String(await outcome(context, library.want({ sheets: true }))), /il sito ha risposto 502 a \/models\/cafe5678\/packs\.json/)
  assert.deepEqual([asked.length, missing], [3, []])
  assert.equal(await outcome(context, library.want({ sheets: true })), undefined)
  assert.deepEqual([asked.length, missing, library.sheets], [4, ['packs'], { parts: {}, packs: {} }])
})

/** Lo stesso file con un'asse che si serve da dietro, come in una gondola: cambia solo la parte scritta in JSON. */
function servedFromBehind(file: Uint8Array): ArrayBuffer {
  const from = 20, length = new DataView(file.buffer, file.byteOffset).getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(file.subarray(from, from + length))) as { nodes: { name: string; extras?: Record<string, unknown> }[] }
  for (const node of json.nodes) if (node.name.startsWith('board_')) node.extras = { ...node.extras, back: true }
  const text = new TextEncoder().encode(JSON.stringify(json)), padded = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(0x20)
  padded.set(text)
  const rest = file.subarray(from + length), made = new Uint8Array(from + padded.length + rest.length)
  made.set(file.subarray(0, from)); made.set(padded, from); made.set(rest, from + padded.length)
  const head = new DataView(made.buffer)
  head.setUint32(8, made.length, true); head.setUint32(12, padded.length, true)
  return made.buffer
}

test('negozio-3d, 4.1: del file si leggono anche le ombre cotte, e quali cartellini stanno dietro', async () => {
  const file = readFileSync(path.resolve(import.meta.dirname, `../../public/models/${KEY}.glb`)), shelf = await diskModels().load(KEY), shades = new Set<number>()
  assert.ok(shelf?.near.opaque)
  for (let i = 2; i < shelf.near.opaque.data.length; i += 4) shades.add(shelf.near.opaque.data[i])
  assert.ok(shades.size > 20, 'un’ombra cotta sola in tutto lo scaffale')
  const both = [shelf, await readModel(servedFromBehind(file))].map(({ prices }) => prices.map(({ back }) => back))
  assert.deepEqual(both, [[false], [true]])
})

test('TECNICA, 8: quando il modello arriva davvero, prende il posto della scatola grigia', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  context.mock.method(console, 'error', () => {})
  const real = await diskModels().load(KEY), look = furniture(7, 'wall-shelf-small', 1, [6, 6, 0])
  let down = true
  const source: ModelSource = { load: () => (down ? Promise.reject(new Error('rete caduta')) : Promise.resolve(real)), pack: () => Promise.resolve(null), people: () => Promise.resolve(null), sheets: () => Promise.resolve(null) }
  const library = new Library(source, () => {}), palette = new Palette(), drawn = new Furniture(library, palette, new Wardrobe(LEVELS.low, palette), () => ({ main: '#00836b', second: '#f08019' }))
  // come fa `drawing.ts`: appena c'è qualcosa di meglio, l'arredo si rimette
  const fetching = new Fetching(library, () => drawn.put(1, look)), corners = (): number | undefined => drawn.get(1)?.model.near.opaque?.at.length
  fetching.want('wall-shelf-small')
  await turns()
  const box = corners(), whole = real?.near.opaque?.at.length
  assert.ok(box && whole && box !== whole, 'senza rete non si vede la scatola')
  down = false
  context.mock.timers.tick(20_000)
  await turns()
  assert.equal(corners(), whole)
})
