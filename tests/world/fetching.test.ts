// I modelli che servono a partita aperta: arrivano da soli, e se la rete manca si gioca lo stesso (docs/TECNICA.md, 14).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import type { CatalogId } from '../../src/shared/basics'
import { Fetching } from '../../src/world/fetching'
import type { Model, ModelSource } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { plainFurniture } from '../../src/world/plain'

/** Un sito finto: `broken` quante volte cade prima di rispondere. */
function site(broken: number) {
  const model: Model = { ...plainFurniture('fridge-double-door') }, asked: string[] = []
  const load = (key: string): Promise<Model> => { asked.push(key); return asked.length <= broken ? Promise.reject(new Error('rete caduta')) : Promise.resolve(model) }
  const source: ModelSource = { load, pack: () => Promise.resolve(null), people: () => Promise.resolve(null), sheets: () => Promise.resolve(null) }
  return { model, asked, source }
}
const turns = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve() }
/** Gli errori che si vedrebbero nella console. */
function errors(context: TestContext): () => string[] {
  const { mock } = context.mock.method(console, 'error', () => {})
  return () => mock.calls.map(({ arguments: [error] }) => String(error))
}

test('TECNICA, 14: un modello mai visto si scarica una volta sola, e quando arriva lo si dice', async () => {
  const { model, asked, source } = site(0), library = new Library(source, () => {}), arrived: CatalogId[] = [], fetching = new Fetching(library, (id) => arrived.push(id))
  fetching.want('fridge-double-door')
  fetching.want('fridge-double-door')
  assert.equal(library.furniture('fridge-double-door'), null)
  await turns()
  assert.deepEqual([asked, arrived], [['furniture/017'], ['fridge-double-door']])
  assert.equal(library.furniture('fridge-double-door'), model)
  // c'è già: non si chiede più niente
  fetching.want('fridge-double-door')
  await turns()
  assert.deepEqual([asked.length, arrived.length], [1, 1])
})

test('PA-102: senza rete l’arredo si vede lo stesso, come una scatola, e ogni venti secondi si riprova finché il modello arriva', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const told = errors(context), { model, asked, source } = site(2), library = new Library(source, () => {}), arrived: (Model | null)[] = []
  const fetching = new Fetching(library, (id) => arrived.push(library.furniture(id)))
  fetching.want('fridge-double-door')
  await turns()
  assert.equal(asked.length, 1)
  assert.equal(arrived.length, 1)
  assert.ok(arrived[0] && arrived[0] !== model, 'intanto c’è una forma semplice')
  // mentre si aspetta non si chiede altro
  fetching.want('fridge-double-door')
  context.mock.timers.tick(19_999)
  await turns()
  assert.equal(asked.length, 1)
  context.mock.timers.tick(1)
  await turns()
  assert.equal(asked.length, 2)
  context.mock.timers.tick(20_000)
  await turns()
  assert.equal(asked.length, 3)
  assert.equal(arrived.at(-1), model)
  assert.equal(library.furniture('fridge-double-door'), model)
  assert.deepEqual(told(), ['Error: rete caduta', 'Error: rete caduta'], 'l’errore si dice sempre')
})

test('TECNICA, 14: chiusa la partita non si riprova più', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  errors(context)
  const { asked, source } = site(9), fetching = new Fetching(new Library(source, () => {}), () => {})
  fetching.want('fridge-double-door')
  await turns()
  fetching.close()
  context.mock.timers.tick(60_000)
  await turns()
  assert.equal(asked.length, 1)
})

test('TECNICA, 14: chiusa mentre un modello sta arrivando, se la rete cade non si riprova', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  errors(context)
  const { asked, source } = site(9), fetching = new Fetching(new Library(source, () => {}), () => {})
  fetching.want('fridge-double-door')
  fetching.close()
  await turns()
  context.mock.timers.tick(60_000)
  await turns()
  assert.equal(asked.length, 1)
})
