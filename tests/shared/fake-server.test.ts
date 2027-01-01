// Il server finto risponde come dice docs/tecnica/salvataggi.md, 4 e 6: le risposte e i numeri sono riscritti qui a mano.
// I codici delle regole non stanno nei nomi: questo è uno strumento, e `rules:missing` crederebbe costruite quelle dei salvataggi.
import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { setImmediate as breathe } from 'node:timers/promises'
import { gunzipSync } from 'node:zlib'
import { FORMAT } from '@/rules'
import { packSave, type SaveHeader } from '@/shared/saves'
import { createFakeServer, createOtherComputer, VIA_ROMA, type FakeServer } from '@/stand-in/server'

const code = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const GAME = code(900), WINDOW = code(800)
const PICTURE = Uint8Array.of(0xff, 0xd8, 0xff, 1, 2), FILE = Uint8Array.of(0x1f, 0x8b, 5, 6, 7)
type Header = Partial<Omit<SaveHeader, 'picture' | 'file'>>
/** Una busta con il codice `save`: la prima di una partita, se non si dice altro. */
const envelope = (save: number, header: Header = {}, picture: Uint8Array<ArrayBuffer> | null = PICTURE, file = FILE) =>
  packSave({ save: code(save), after: null, base: null, kept: null, game: GAME, window: WINDOW, name: null, summary: VIA_ROMA, ...header }, picture, file)

/** Una richiesta come la manda la pagina di Marta. Un corpo che non è una busta parte come JSON. */
function send(server: FakeServer, line: string, body?: object, init: RequestInit = {}): Promise<Response> {
  const [method, address] = line.split(' ')
  const sent = body && (body instanceof Uint8Array ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body))
  return server.fetch(address, { method, headers: { 'x-player': 'marta' }, body: sent, ...init })
}
async function ask(server: FakeServer, line: string, body?: object): Promise<{ status: number; body: unknown }> {
  const answer = await send(server, line, body)
  return { status: answer.status, body: await answer.json() }
}
const ok = (body: object) => ({ status: 200, body })
const no = (status: number, error: object) => ({ status, body: { error } })
/** Una risposta che non arriva deve far fallire la prova, non farla aspettare per sempre. */
function check(name: string, run: (t: TestContext) => Promise<void> | void): void {
  test(`il server finto: ${name}`, { timeout: 5_000 }, run)
}
/** Il sito parte alle 14:00 del 25 dicembre, e il tempo passa solo quando lo dice la prova. */
function clock(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 11, 25, 14, 0) })
  return async (seconds: number) => {
    for (let i = 0; i < 5; i++) await breathe()
    t.mock.timers.tick(seconds * 1_000)
    for (let i = 0; i < 5; i++) await breathe()
  }
}

check('una copia salvata si vede nell’elenco e si rilegge identica, con la sua immagine', async (t) => {
  const pass = clock(t), server = createFakeServer()
  assert.deepEqual(await ask(server, 'GET /api/saves'), ok({ slots: [null, null, null] }))
  await pass(61)
  assert.deepEqual(await ask(server, 'PUT /api/saves/2', envelope(1, { name: 'Prima del nuovo piano', base: code(7) })), ok({ now: code(1), savedAt: '2026-12-25T14:01:01.000Z' }))
  const shown = { save: code(1), base: code(7), name: 'Prima del nuovo piano', summary: VIA_ROMA, savedAt: '2026-12-25T14:01:01.000Z', picture: true }
  assert.deepEqual(await ask(server, 'GET /api/saves'), ok({ slots: [null, shown, null] }))

  const game = await send(server, 'GET /api/saves/2')
  assert.deepEqual([game.status, game.headers.get('x-save'), game.headers.get('content-type')], [200, code(1), 'application/octet-stream'])
  assert.deepEqual(new Uint8Array(await game.arrayBuffer()), FILE)
  // un <img> non manda intestazioni
  const picture = await server.fetch(`/api/saves/2/picture?save=${code(1)}`)
  assert.deepEqual([picture.status, picture.headers.get('content-type')], [200, 'image/jpeg'])
  assert.deepEqual(new Uint8Array(await picture.arrayBuffer()), PICTURE)
  for (const gone of ['GET /api/saves/1', `GET /api/saves/2/picture?save=${code(2)}`, 'GET /api/saves/4', 'GET /api/altro']) {
    assert.deepEqual(await ask(server, gone), no(404, { code: 'NOT_FOUND' }), gone)
  }
  // senza immagine lo slot lo dice, e chiederla dà «non trovato»
  await ask(server, 'PUT /api/saves/3', envelope(3, {}, null))
  assert.equal(server.site.copyIn(3)?.shown.picture, false)
  assert.equal((await server.fetch(`/api/saves/3/picture?save=${code(3)}`)).status, 404)
})

check('si perde la risposta, e la stessa copia rimandata riceve la stessa conferma', async (t) => {
  const pass = clock(t), server = createFakeServer(), stop = new AbortController()
  server.trouble({ on: 'PUT', lost: 'answer', times: 1 })
  const waiting = send(server, 'PUT /api/saves/1', envelope(1), { signal: stop.signal })
  await pass(60)
  stop.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
  // il sito l'aveva già scritta alle 14:00: rimandata un minuto dopo, la data non cambia
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(1)), ok({ now: code(1), savedAt: '2026-12-25T14:00:00.000Z' }))
  assert.equal(server.site.memory.slots[1].past.length, 1)
})

check('si perde la richiesta, e il sito non l’ha mai vista', async (t) => {
  const pass = clock(t), server = createFakeServer(), stop = new AbortController()
  server.trouble({ on: 'PUT /api/saves/1', lost: 'request', times: 1 })
  const waiting = send(server, 'PUT /api/saves/1', envelope(1), { signal: stop.signal })
  await pass(60)
  stop.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
  assert.equal(server.site.copyIn(1), null)
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(1)), ok({ now: code(1), savedAt: '2026-12-25T14:01:00.000Z' }))
})

check('una richiesta in ritardo arriva lo stesso, e se è vecchia non scrive niente', async (t) => {
  const pass = clock(t), server = createFakeServer()
  await ask(server, 'PUT /api/saves/1', envelope(1))
  /** Manda una copia che ci mette un minuto e mezzo ad arrivare; chi l'ha mandata si stanca dopo un minuto. */
  async function late(save: number, after: number) {
    const stop = new AbortController()
    server.trouble({ on: 'PUT', there: 90_000, times: 1 })
    const waiting = send(server, 'PUT /api/saves/1', envelope(save, { after: code(after) }), { signal: stop.signal })
    await pass(60)
    stop.abort()
    await assert.rejects(waiting, { name: 'AbortError' })
  }
  await late(2, 1)
  assert.equal(server.site.copyIn(1)?.shown.save, code(1), 'è ancora in viaggio')
  await pass(30)
  assert.equal(server.site.copyIn(1)?.shown.save, code(2), 'nessuno la aspetta più, ma è arrivata')
  // chi si è stancato rimanda la stessa copia, poi ne fa un'altra: quella in viaggio arriva per ultima
  await late(3, 2)
  assert.equal((await ask(server, 'PUT /api/saves/1', envelope(3, { after: code(2) }))).status, 200)
  assert.equal((await ask(server, 'PUT /api/saves/1', envelope(4, { after: code(3) }))).status, 200)
  await pass(30)
  assert.equal(server.site.copyIn(1)?.shown.save, code(4))

  // una che arriva in tempo, invece, si fa aspettare quanto chiesto: tre secondi all'andata e due al ritorno
  server.trouble({ there: 3_000, back: 2_000, times: 1 })
  let came = false
  const slow = ask(server, 'GET /api/saves').then((answer) => { came = true; return answer })
  await pass(3)
  await pass(1.9)
  assert.equal(came, false)
  await pass(0.1)
  assert.equal(came, true)
  assert.equal((await slow).status, 200)
})

check('un altro computer ha salvato, e si vedono le due copie', async (t) => {
  clock(t)
  const server = createFakeServer(), other = createOtherComputer(server.site)
  await ask(server, 'PUT /api/saves/1', envelope(1))
  const theirs = other.saves(1, { game: GAME, summary: { ...VIA_ROMA, balance: 1 } })
  const now = { save: theirs, base: null, name: null, summary: { ...VIA_ROMA, balance: 1 }, savedAt: '2026-12-25T14:00:00.000Z', picture: false }
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(2, { after: code(1) })), no(409, { code: 'NEWER_COPY', slot: 1, now, knew: true }))
  // nemmeno una partita nuova prende il suo posto, se chi la manda crede che lo slot sia vuoto; quella il sito non l'ha mai vista
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(3, { game: code(901) })), no(409, { code: 'NEWER_COPY', slot: 1, now, knew: false }))
  assert.equal(server.site.copyIn(1)?.shown.save, theirs)
  // dopo averle viste tutte e due si può scegliere la propria
  assert.equal((await ask(server, 'PUT /api/saves/1', envelope(2, { after: theirs }))).status, 200)
  // la partita dell'altro computer, se non se ne dà una, è un file compresso che si apre
  other.saves(3)
  assert.equal(gunzipSync(server.site.copyIn(3)?.file ?? assert.fail('lo slot 3 è vuoto')).toString(), '{}')
})

check('uno slot eliminato altrove è vuoto ma ricorda; dopo la copia della notte non ricorda più', async () => {
  const server = createFakeServer(), night = server.site.memory
  await ask(server, 'PUT /api/saves/1', envelope(1))
  createOtherComputer(server.site).erases(1)
  const empty = (knew: boolean) => no(409, { code: 'NEWER_COPY', slot: 1, now: null, knew })
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(2, { after: code(1) })), empty(true))
  // una copia di prima, con un codice che lo slot non ha più: riconosce la partita
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(2, { after: code(55) })), empty(true))
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(2, { after: code(55), game: code(901) })), empty(false))
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(1)), ok({ now: null, savedAt: null }), 'quella eliminata non torna')
  // il sito torna a prima che la partita nascesse
  server.site.memory = night
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(2, { after: code(1) })), empty(false))
  assert.equal((await ask(server, 'PUT /api/saves/1', envelope(2))).status, 200)
})

check('si elimina ciò che si è visto, e solo quello', async () => {
  const server = createFakeServer(), line = 'DELETE /api/saves/2'
  await ask(server, 'PUT /api/saves/2', envelope(1))
  const refused = await ask(server, line, { erase: code(10), saw: null, copies: [] })
  assert.deepEqual(refused, no(409, { code: 'NEWER_COPY', slot: 2, now: server.site.copyIn(2)?.shown, knew: false }))
  assert.deepEqual(await ask(server, line, { erase: code(11), saw: code(1), copies: [code(2)] }), ok({ now: null, savedAt: null }))
  // la copia 2, mostrata nella conferma, era ancora in viaggio
  assert.deepEqual(await ask(server, 'PUT /api/saves/2', envelope(2)), ok({ now: null, savedAt: null }))
  assert.equal(server.site.copyIn(2), null)
  // la stessa eliminazione ripetuta è già fatta, anche se intanto lì è arrivata un'altra copia
  await ask(server, 'PUT /api/saves/2', envelope(3))
  assert.deepEqual((await ask(server, line, { erase: code(11), saw: code(1), copies: [code(2)] })).body, { now: code(3), savedAt: server.site.copyIn(2)?.shown.savedAt })

  // un altro computer l'ha appena svuotato: va bene lo stesso, e i codici mostrati non tornano
  createOtherComputer(server.site).erases(2)
  assert.equal((await ask(server, line, { erase: code(12), saw: code(3), copies: [code(4)] })).status, 200)
  assert.deepEqual(await ask(server, 'PUT /api/saves/2', envelope(4)), ok({ now: null, savedAt: null }))
  assert.equal((await ask(server, line, { erase: code(13), saw: code(77), copies: [] })).status, 409, 'un codice mai visto')
})

check('gioca una finestra alla volta, e dopo due minuti di silenzio il posto è libero', async (t) => {
  const pass = clock(t), server = createFakeServer(), other = createOtherComputer(server.site), play = { window: WINDOW }
  server.site.build = 'a1b2c3d'
  assert.deepEqual(await ask(server, 'POST /api/play', play), ok({ build: 'a1b2c3d' }))
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(1)), ok({ now: code(1), savedAt: '2026-12-25T14:00:00.000Z' }))
  await pass(30)
  other.plays()
  const elsewhere = no(409, { code: 'PLAYING_ELSEWHERE', savedAt: '2026-12-25T14:00:00.000Z' })
  assert.deepEqual(await ask(server, 'POST /api/play', play), elsewhere)
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', envelope(2, { after: code(1) })), elsewhere)
  assert.equal((await ask(server, 'PUT /api/saves/2', envelope(3))).status, 200, 'negli slot 2 e 3 scrive anche una finestra fermata')
  assert.deepEqual(await ask(server, 'POST /api/saves/copy', { save: code(4), from: 2, to: 1, saw: { from: code(3), to: code(1) }, window: WINDOW }), elsewhere)
  await pass(120)
  assert.deepEqual(await ask(server, 'POST /api/play', play), elsewhere, 'due minuti giusti non bastano')
  await pass(1)
  assert.equal((await ask(server, 'POST /api/play', play)).status, 200)
  // «Continua qui», e poi chi chiude libera solo il proprio posto
  other.plays()
  assert.equal((await ask(server, 'POST /api/play', { ...play, take: true })).status, 200)
  other.stops()
  assert.equal(server.site.memory.playing?.window, WINDOW)
  assert.deepEqual(await ask(server, 'DELETE /api/play', play), ok({}))
  assert.equal(server.site.memory.playing, null)
})

check('una copia da uno slot all’altro si fa se i due codici visti ci sono ancora', async (t) => {
  const pass = clock(t), server = createFakeServer(), copy = { save: code(5), from: 1, to: 3, saw: { from: code(1), to: null }, window: WINDOW }
  await ask(server, 'PUT /api/saves/1', envelope(1, { base: code(9) }))
  await pass(600)
  // la copia ha la data di adesso, anche se dentro è vecchia
  assert.deepEqual(await ask(server, 'POST /api/saves/copy', copy), ok({ now: code(5), savedAt: '2026-12-25T14:10:00.000Z' }))
  const [source, target] = [server.site.copyIn(1), server.site.copyIn(3)]
  assert.deepEqual([target?.file, target?.picture, target?.shown.summary], [source?.file, source?.picture, source?.shown.summary])
  assert.deepEqual([target?.shown.save, target?.shown.base], [code(5), code(1)])
  // ripetuta è già fatta; con un codice nuovo, invece, uno dei due slot non è più quello visto
  assert.equal((await ask(server, 'POST /api/saves/copy', copy)).status, 200)
  const again = async (saw: object) => (await ask(server, 'POST /api/saves/copy', { ...copy, save: code(6), saw })).body as { error: { code: string; slot: number } }
  assert.deepEqual([(await again({ from: code(1), to: null })).error.slot, (await again({ from: code(2), to: code(5) })).error.slot], [3, 1])
  assert.equal((await ask(server, 'POST /api/saves/copy', { ...copy, save: code(6), from: 2 })).status, 409, 'lo slot 2 è vuoto')

  // la partita dello slot 1 era stata conservata nel 3; il sito torna a prima, e la partita nuova non copre l'unica rimasta
  const fresh = envelope(20, { after: code(1), kept: code(5), game: code(901) })
  server.site.memory = { ...server.site.memory, slots: { ...server.site.memory.slots, 3: createFakeServer().site.memory.slots[3] } }
  assert.deepEqual(await ask(server, 'PUT /api/saves/1', fresh), no(409, { code: 'NEWER_COPY', slot: 1, now: server.site.copyIn(1)?.shown, knew: true }))
  assert.equal((await ask(server, 'POST /api/saves/copy', copy)).status, 200)
  assert.equal((await ask(server, 'PUT /api/saves/1', fresh)).status, 200)
})

check('uno slot ricorda cento codici e venti partite', () => {
  const server = createFakeServer(), other = createOtherComputer(server.site)
  const saves = Array.from({ length: 100 }, (_, i) => other.saves(2, { game: code(1_000 + i) }))
  const { past, games } = server.site.memory.slots[2]
  assert.deepEqual([past.length, past[0], past[99]], [100, saves[99], saves[0]])
  assert.deepEqual([games.length, games[0], games[19]], [20, code(1_099), code(1_080)])
  other.saves(2, { game: code(1_090) })
  assert.equal(server.site.memory.slots[2].past.includes(saves[0]), false)
  assert.deepEqual([server.site.memory.slots[2].games.length, server.site.memory.slots[2].games[19]], [20, code(1_080)], 'una partita che torna non conta due volte')
})

check('dice di no a richiesta, con il numero giusto e i secondi da aspettare', async () => {
  const server = createFakeServer()
  const said = { AUTH_REQUIRED: 401, ACCOUNT_CHANGED: 409, NOT_FOUND: 404, INVALID_INPUT: 400, PAYLOAD_TOO_LARGE: 413, TOO_MANY_REQUESTS: 429, DISK_FULL: 503, BUSY: 503, UNAVAILABLE: 503 } as const
  server.retryAfter = 7
  for (const [refuse, status] of Object.entries(said) as [keyof typeof said, number][]) {
    server.trouble({ refuse, times: 1 })
    const answer = await send(server, 'PUT /api/saves/1', envelope(1))
    assert.deepEqual([answer.status, await answer.json(), answer.headers.get('retry-after')], [status, { error: { code: refuse } }, status === 429 || status === 503 ? '7' : null])
  }
  assert.equal(server.site.copyIn(1), null, 'un no non scrive niente')

  // il disco quasi pieno ferma chi salva e chi copia; leggere, eliminare e giocare si può
  await ask(server, 'PUT /api/saves/1', envelope(1))
  server.site.diskFull = true
  assert.deepEqual(await ask(server, 'PUT /api/saves/2', envelope(2)), no(503, { code: 'DISK_FULL' }))
  assert.deepEqual(await ask(server, 'POST /api/saves/copy', { save: code(3), from: 1, to: 2, saw: { from: code(1), to: null }, window: WINDOW }), no(503, { code: 'DISK_FULL' }))
  for (const [line, body] of [['GET /api/saves'], ['POST /api/play', { window: WINDOW }], ['DELETE /api/saves/1', { erase: code(4), saw: code(1), copies: [] }]] as const) {
    assert.equal((await ask(server, line, body)).status, 200, line)
  }
  server.site.diskFull = false
  assert.equal((await ask(server, 'PUT /api/saves/2', envelope(2))).status, 200)
})

check('di ogni guasto si dice quali richieste tocca e quante volte, e vince l’ultimo chiesto', async () => {
  const server = createFakeServer(), status = async (line: string) => (await send(server, line, line.startsWith('PUT') ? envelope(1) : undefined)).status
  const calm = server.trouble({ refuse: 'BUSY' })
  server.trouble({ on: 'PUT /api/saves/1', refuse: 'TOO_MANY_REQUESTS', times: 2 })
  assert.deepEqual([await status('PUT /api/saves/1'), await status('GET /api/saves'), await status('PUT /api/saves/2')], [429, 503, 503])
  assert.deepEqual([await status('PUT /api/saves/1'), await status('PUT /api/saves/1')], [429, 503])
  calm()
  calm()
  assert.equal(await status('PUT /api/saves/1'), 200)
  const online = server.trouble({ offline: true })
  await assert.rejects(send(server, 'GET /api/saves'), TypeError)
  online()
  assert.equal(await status('GET /api/saves'), 200)
  // con il mini PC spento risponde Cloudflare, e non è JSON
  server.trouble({ down: true, times: 1 })
  const page = await send(server, 'PUT /api/saves/2', envelope(2))
  assert.deepEqual([page.status, page.headers.get('content-type')], [502, 'text/html'])
  await assert.rejects(page.json(), SyntaxError)
  assert.equal(server.site.copyIn(2), null)
  // chi ha già smesso di aspettare non manda niente, e il guasto resta per la richiesta dopo
  server.trouble({ on: 'PUT', refuse: 'BUSY', times: 1 })
  await assert.rejects(send(server, 'PUT /api/saves/2', envelope(2), { signal: AbortSignal.abort() }), { name: 'AbortError' })
  assert.equal(server.site.copyIn(2), null)
  assert.equal(await status('PUT /api/saves/2'), 503)
  // chi ci ripensa nello stesso istante lo sa subito, anche se la risposta non arriverà mai
  const stop = new AbortController()
  server.trouble({ lost: 'answer', times: 1 })
  const waiting = send(server, 'GET /api/saves', undefined, { signal: stop.signal })
  stop.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
})

check('guarda chi è entrato, e per chi è stata aperta la pagina', async () => {
  const server = createFakeServer(), from = (player?: string) => server.fetch('/api/saves', { headers: player ? { 'x-player': player } : {} })
  assert.deepEqual([(await from('marta')).status, (await from('luca')).status, (await from()).status], [200, 409, 400])
  server.player = null
  assert.deepEqual(await ask(server, 'GET /api/saves'), no(401, { code: 'AUTH_REQUIRED' }))
  server.player = 'luca'
  assert.deepEqual(await ask(server, 'GET /api/saves'), no(409, { code: 'ACCOUNT_CHANGED' }))
  assert.match((await from('luca')).headers.get('x-made-by') ?? '', /STAND_IN/)
})

check('rifiuta ciò che rifiuterebbe quello vero', async () => {
  const server = createFakeServer(), put = async (body: Uint8Array) => (await send(server, 'PUT /api/saves/1', body)).status
  server.site.format = 1
  const sized = (bytes: number, start: readonly number[]) => { const file = new Uint8Array(bytes); file.set(start); return file }
  const GZIP = [0x1f, 0x8b], JPEG = [0xff, 0xd8, 0xff], WEBP = [...Buffer.from('RIFF\0\0\0\0WEBP')]
  const wrong: Record<string, Uint8Array> = {
    'non è una busta': Uint8Array.of(1, 2, 3),
    'un formato più alto': envelope(1, { summary: { ...VIA_ROMA, format: FORMAT + 1 } }),
    'un campo in più': envelope(1, { extra: 1 } as Header),
    'un campo in più nel riassunto': envelope(1, { summary: { ...VIA_ROMA, extra: 1 } as SaveHeader['summary'] }),
    'un campo che manca': envelope(1, { kept: undefined }),
    'un codice che non è un codice': envelope(1, { window: 'finestra' }),
    'un nome di 31 lettere': envelope(1, { name: 'a'.repeat(31) }),
    'un nome vuoto': envelope(1, { name: '' }),
    'mezzo centesimo': envelope(1, { summary: { ...VIA_ROMA, balance: 0.5 } }),
    'una partita non compressa': envelope(1, {}, null, Uint8Array.of(0x7b, 0x7d)),
    'un’immagine PNG': envelope(1, {}, Uint8Array.of(0x89, 0x50, 0x4e, 0x47)),
    'un file RIFF che non è WebP': envelope(1, {}, Uint8Array.of(...Buffer.from('RIFF\0\0\0\0WAVE'))),
  }
  for (const [what, body] of Object.entries(wrong)) assert.equal(await put(body), 400, what)
  assert.equal(await put(envelope(1, {}, sized(40_961, JPEG))), 413, 'l’immagine pesa troppo')
  assert.equal(await put(envelope(1, {}, null, sized(3_145_729, GZIP))), 413, 'la partita pesa troppo')
  assert.equal(await put(new Uint8Array(16_384 + 40_960 + 3_145_728 + 1_000)), 413, 'tutta la busta pesa troppo')
  assert.equal(server.site.copyIn(1), null)
  assert.equal(await put(envelope(1, { name: 'a'.repeat(30), summary: { ...VIA_ROMA, balance: -5 } }, sized(40_960, WEBP), sized(3_145_728, GZIP))), 200, 'al limite passa')

  const play = async (body: string) => (await send(server, 'POST /api/play', undefined, { body })).status
  assert.equal(await play(`{"window":"${WINDOW}"}`), 200)
  for (const body of ['', '[]', 'null', '{"window":"x"}', `{"window":"${WINDOW}","take":false}`, `{"window":"${WINDOW}","extra":1}`]) assert.equal(await play(body), 400, body)
})
