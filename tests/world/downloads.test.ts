// I modelli dal sito al negozio, con un sito finto: quando si riprova, quando no, e che cosa resta del file (docs/TECNICA.md, 8 e 14).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import type { ModelIndex } from '../../src/shared/models'
import type { Model, ModelSource, PeopleModel } from '../../src/world/model'
import { Fetching } from '../../src/world/fetching'
import { Furniture } from '../../src/world/furniture'
import { Wardrobe } from '../../src/world/materials'
import { Library, readModel, siteModels } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { plainFurniture } from '../../src/world/plain'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { furniture } from './shop'

const KEY = 'furniture/001'
const list = { blender: '', products: {}, files: { [KEY]: { hash: 'abcd1234' } } } as unknown as ModelIndex
const turns = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve() }

/** Il sito risponde in quest'ordine, poi sempre come l'ultima volta. `down`: la rete non c'è. */
function site(context: TestContext, ...answers: readonly (number | 'down')[]): string[] {
  const asked: string[] = []
  context.mock.method(globalThis, 'fetch', (address: string) => {
    const answer = answers[Math.min(asked.push(address), answers.length) - 1]
    return answer === 'down' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(new Response(null, { status: answer }))
  })
  return asked
}
/** Che cosa ne esce, dopo aver aspettato quanto serve. */
async function outcome(context: TestContext, asking: Promise<unknown>): Promise<unknown> {
  let end: unknown = 'aspetta ancora'
  asking.then((model) => { end = model }, (error: unknown) => { end = String(error) })
  for (let i = 0; i < 10; i++) { await turns(); context.mock.timers.tick(5_000) }
  await turns()
  return end
}

test('TECNICA, 14: il modello si chiede con la sua impronta, e se il sito non ce l’ha più non si insiste', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 404)
  assert.equal(await outcome(context, siteModels(list).load(KEY)), null)
  assert.deepEqual(asked, ['/models/abcd1234/furniture/001.glb'])
})

test('TECNICA, 8: se il sito inciampa si prova tre volte, poi si fa senza', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const asked = site(context, 503)
  assert.equal(await outcome(context, siteModels(list).load(KEY)), null)
  assert.equal(asked.length, 3)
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
  const library = new Library({ load: () => Promise.resolve(model), pack: () => Promise.resolve(null), people: () => Promise.resolve({} as PeopleModel) }, () => {})
  const ask = () => library.want({ furniture: ['wall-shelf-small', 'gondola-small', 'wall-shelf-small'], shapes: ['shapes/shape-box'], sheets: true, building: true, people: true }, (count, of) => told.push(`${count}/${of}`))
  await ask()
  // due arredi diversi, una forma, i fogli delle confezioni, i muri e le persone
  assert.deepEqual(told, ['1/6', '2/6', '3/6', '4/6', '5/6', '6/6'])
  // ciò che c'è già non si aspetta un'altra volta
  await ask()
  assert.equal(told.length, 6)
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
  const source: ModelSource = { load: () => (down ? Promise.reject(new Error('rete caduta')) : Promise.resolve(real)), pack: () => Promise.resolve(null), people: () => Promise.resolve(null) }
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
