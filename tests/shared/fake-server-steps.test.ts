// L'ordine dei passi di docs/tecnica/salvataggi.md, 4, nel server finto: i casi che fake-server.test.ts non prova. Chi scrive i
// salvataggi si fida di lui: se qui un passo cambia posto, il gioco lo scopre solo con il sito vero.
// Come lì, i codici delle regole non stanno nei nomi: questo è uno strumento.
import assert from 'node:assert/strict'
import test from 'node:test'
import { packSave, type SaveHeader } from '@/shared/saves'
import { createFakeServer, createOtherComputer, VIA_ROMA, type FakeServer } from '@/stand-in/server'

const code = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const GAME = code(900), WINDOW = code(800), FILE = Uint8Array.of(0x1f, 0x8b, 5, 6, 7)

async function ask(server: FakeServer, line: string, body: object): Promise<{ status: number; body: unknown }> {
  const [method, address] = line.split(' ')
  const sent = body instanceof Uint8Array ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body)
  const answer = await server.fetch(address, { method, headers: { 'x-player': 'marta' }, body: sent })
  return { status: answer.status, body: await answer.json() }
}
const put = (server: FakeServer, slot: number, save: number, header: Partial<SaveHeader> = {}) =>
  ask(server, `PUT /api/saves/${slot}`, packSave({ save: code(save), after: null, base: null, kept: null, game: GAME, window: WINDOW, name: null, summary: VIA_ROMA, ...header }, null, FILE))

test('il server finto: una copia già arrivata lo è anche se intanto si gioca altrove, e non parla dell’altra finestra', async () => {
  const server = createFakeServer(), other = createOtherComputer(server.site)
  const first = await put(server, 1, 1)
  assert.equal(first.status, 200)
  // la conferma si è persa; prima che la copia riparta qualcuno ha premuto «Continua qui» su un altro computer
  other.plays()
  assert.deepEqual(await put(server, 1, 1), first)
  assert.equal((await put(server, 1, 2, { after: code(1) })).status, 409, 'una copia nuova invece no')
})

test('il server finto: a disco pieno chi ha perso la conferma la riceve, e tutto il resto aspetta', async () => {
  const server = createFakeServer(), copy = { save: code(2), from: 1, to: 3, saw: { from: code(1), to: null }, window: WINDOW }
  const [first, copied] = [await put(server, 1, 1), await ask(server, 'POST /api/saves/copy', copy)]
  assert.deepEqual([first.status, copied.status], [200, 200])
  server.site.diskFull = true
  assert.deepEqual([await put(server, 1, 1), await ask(server, 'POST /api/saves/copy', copy)], [first, copied])
  // anche se intanto gioca un'altra finestra: prima si dice che non c'è posto
  createOtherComputer(server.site).plays()
  const full = { status: 503, body: { error: { code: 'DISK_FULL' } } }
  assert.deepEqual([await put(server, 1, 3, { after: code(1) }), await ask(server, 'POST /api/saves/copy', { ...copy, save: code(4) })], [full, full])
})

test('il server finto: con lo slot 1 vuoto non c’è niente da proteggere, e la partita conservata non si cerca', async () => {
  const server = createFakeServer()
  // il sito è tornato a prima di tutto: non conosce né la copia conservata né la partita di prima
  assert.equal((await put(server, 1, 1, { kept: code(55) })).status, 200)
  assert.equal(server.site.copyIn(1)?.shown.save, code(1))
})

test('il server finto: lo slot in cui si è copiata una partita la riconosce, anche dopo averla persa', async () => {
  const server = createFakeServer()
  await put(server, 1, 1)
  assert.equal((await ask(server, 'POST /api/saves/copy', { save: code(2), from: 1, to: 3, saw: { from: code(1), to: null }, window: WINDOW })).status, 200)
  createOtherComputer(server.site).erases(3)
  // un codice che lo slot 3 non ha mai visto: di quella copia riconosce solo la partita
  assert.deepEqual(await put(server, 3, 4, { after: code(77) }), { status: 409, body: { error: { code: 'NEWER_COPY', slot: 3, now: null, knew: true } } })
  assert.deepEqual(await put(server, 3, 4, { after: code(77), game: code(901) }), { status: 409, body: { error: { code: 'NEWER_COPY', slot: 3, now: null, knew: false } } })
})
