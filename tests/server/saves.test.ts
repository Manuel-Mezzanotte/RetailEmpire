// I tre slot sul sito vero, con il database vero. Le risposte sono riscritte qui a mano (docs/tecnica/salvataggi.md, 3, 4, 7, 9 e 10). Che il
// sito finto risponda allo stesso modo lo guarda same-answers.test.ts, con centinaia di domande a caso.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { FORMAT } from '../../src/server/saves/shapes'
import { ask, code, envelope, FILE, GAME, no, ok, PICTURE, type RealSite, sent, VIA_ROMA, WINDOW, withSite } from './real-site'

/** Una pagina aperta: chi è, e come chiede. */
async function open(site: RealSite) {
  const visitor = await site.newcomer(), send = site.fetchOf(visitor), id = visitor.player?.id ?? assert.fail('non è entrato')
  return { visitor, send, id, ask: (line: string, body?: object, extra?: Readonly<Record<string, string>>) => ask(send, id, line, body, extra) }
}
const at = (time: string) => `2026-12-25T${time}.000Z`

test('salvataggi, 4: una copia salvata si vede nell’elenco e si rilegge identica, con la sua immagine', async () => {
  await withSite('save', async (site) => {
    const marta = await open(site), file = new Uint8Array(gzipSync(randomBytes(2_000_000)))
    assert.deepEqual(await marta.ask('GET /api/saves'), ok({ slots: [null, null, null] }))
    site.clock.now += 61_000
    assert.deepEqual(await marta.ask('PUT /api/saves/2', envelope(1, { name: 'Prima del nuovo piano', base: code(7) }, PICTURE, file)), ok({ now: code(1), savedAt: at('14:01:01') }))
    const shown = { save: code(1), base: code(7), name: 'Prima del nuovo piano', summary: VIA_ROMA, savedAt: at('14:01:01'), picture: true }
    assert.deepEqual(await marta.ask('GET /api/saves'), ok({ slots: [null, shown, null] }))

    const game = await marta.send('/api/saves/2', { headers: { 'x-player': marta.id } })
    assert.deepEqual([game.status, game.headers.get('x-save'), game.headers.get('content-type'), game.headers.get('cache-control')], [200, code(1), 'application/octet-stream', 'private, no-store'])
    assert.deepEqual(new Uint8Array(await game.arrayBuffer()), file)
    // un <img> non manda intestazioni
    const picture = await marta.send(`/api/saves/2/picture?save=${code(1)}`)
    assert.deepEqual([picture.status, picture.headers.get('content-type'), picture.headers.get('cache-control')], [200, 'image/jpeg', 'private, no-store'])
    assert.deepEqual(new Uint8Array(await picture.arrayBuffer()), PICTURE)

    // la copia dopo prende il suo posto, e di quella di prima resta solo il codice
    site.clock.now += 120_000
    assert.deepEqual(await marta.ask('PUT /api/saves/2', envelope(2, { after: code(1) }, null)), ok({ now: code(2), savedAt: at('14:03:01') }))
    const row = await site.db.slot.findUniqueOrThrow({ where: { userId_number: { userId: marta.id, number: 2 } } })
    assert.deepEqual([row.past, row.games, row.revision, row.format, row.picture, row.name], [[code(2), code(1)], [GAME], 2, 1, null, null])
    for (const gone of ['GET /api/saves/1', `GET /api/saves/2/picture?save=${code(1)}`, `GET /api/saves/2/picture?save=${code(2)}`, 'GET /api/saves/4', 'GET /api/saves/02', 'PUT /api/saves/0']) {
      assert.deepEqual(await marta.ask(gone, gone.startsWith('PUT') ? envelope(3) : undefined), no(404, { code: 'NOT_FOUND' }), gone)
    }
  })
})

test('salvataggi, 4 e 7: ogni indirizzo guarda chi è dentro, da dove parte la richiesta e per chi è aperta la pagina', async () => {
  await withSite('who', async (site) => {
    const marta = await open(site), luca = await open(site), copy = { save: code(5), from: 1, to: 3, saw: { from: code(1), to: null }, window: WINDOW }
    await marta.ask('PUT /api/saves/1', envelope(1))
    const lines: readonly (readonly [string, object?])[] = [['GET /api/saves'], ['GET /api/saves/1'], ['PUT /api/saves/1', envelope(2, { after: code(1) })], ['POST /api/saves/copy', copy],
      ['DELETE /api/saves/1', { erase: code(6), saw: code(1), copies: [] }], ['POST /api/play', { window: WINDOW, take: true }], ['DELETE /api/play', { window: WINDOW }]]
    for (const [line, body] of lines) {
      // Luca è dentro, ma dice di essere Marta; e senza dirlo la pagina ha un difetto
      assert.deepEqual(await luca.ask(line, body, { 'x-player': marta.id }), no(409, { code: 'ACCOUNT_CHANGED' }), line)
      const [method, address] = line.split(' ')
      assert.equal((await marta.send(address, { method, body: sent(body) })).status, 400, line)
      if (method !== 'GET') assert.deepEqual(await marta.ask(line, body, { origin: 'https://un-altro-sito.example' }), no(403, { code: 'FOREIGN_ORIGIN' }), line)
    }
    // con il suo nome vede solo i suoi slot, che sono vuoti
    assert.deepEqual(await luca.ask('GET /api/saves'), ok({ slots: [null, null, null] }))
    assert.deepEqual(await luca.ask('GET /api/saves/1'), no(404, { code: 'NOT_FOUND' }))
    assert.equal((await luca.send(`/api/saves/1/picture?save=${code(1)}`)).status, 404)
    assert.equal((await luca.send(`/api/saves/1/picture?save=${code(1)}`, { headers: { 'x-player': marta.id } })).status, 409)
    assert.equal((await luca.ask('POST /api/saves/copy', copy)).status, 409, 'lo slot 1 di Luca è vuoto')
    assert.equal(await site.db.slot.count(), 1)

    luca.visitor.cookies.clear()
    for (const [line, body] of [...lines, [`GET /api/saves/1/picture?save=${code(1)}`]] as typeof lines) assert.deepEqual(await luca.ask(line, body), no(401, { code: 'AUTH_REQUIRED' }), line)
    // un account eliminato mentre la richiesta era in viaggio
    await site.db.user.delete({ where: { id: marta.id } })
    assert.deepEqual(await marta.ask('PUT /api/saves/1', envelope(2)), no(401, { code: 'AUTH_REQUIRED' }))
  })
})

test('salvataggi, 4: di dieci copie arrivate insieme, tutte al posto della stessa, ne passa una', async () => {
  await withSite('together', async (site) => {
    const marta = await open(site)
    await marta.ask('PUT /api/saves/1', envelope(1))
    const answers: number[] = []
    // due per volta: di più il sito non ne prende dallo stesso account
    for (let i = 0; i < 5; i++) {
      const pair = [2, 3].map((n) => marta.ask('PUT /api/saves/1', envelope(10 * i + n, { after: code(1) })))
      for (const { status } of await Promise.all(pair)) answers.push(status)
    }
    assert.deepEqual([answers.filter((status) => status === 200).length, answers.filter((status) => status === 409).length], [1, 9])
    const { past, revision } = await site.db.slot.findFirstOrThrow()
    assert.deepEqual([past.length, revision], [2, 2])
  })
})

test('salvataggi, 3: quando arriva un formato più nuovo l’originale si mette da parte, uno per slot; uno più alto del suo il sito non lo prende', async () => {
  await withSite('format', async (site) => {
    const marta = await open(site), old = { ...VIA_ROMA, format: 0 }, kept = () => site.db.keptSave.findMany()
    assert.deepEqual(await marta.ask('PUT /api/saves/1', envelope(1, { summary: { ...VIA_ROMA, format: FORMAT + 1 } })), no(400, { code: 'INVALID_INPUT' }))
    await marta.ask('PUT /api/saves/1', envelope(1, { summary: old, base: code(7) }))
    await marta.ask('PUT /api/saves/1', envelope(2, { summary: old, after: code(1) }))
    assert.deepEqual(await kept(), [], 'con lo stesso formato non si tiene niente')
    site.clock.now += 60_000
    const converted = Uint8Array.of(...FILE, 9)
    assert.equal((await marta.ask('PUT /api/saves/1', envelope(3, { after: code(2) }, PICTURE, converted))).status, 200)
    assert.deepEqual(await kept(), [{ userId: marta.id, number: 1, base: null, name: null, format: 0, summary: old, file: FILE, keptAt: new Date(at('14:01:00')) }])
    // da qui in poi il formato è quello nuovo, e l'originale non si tocca più
    await marta.ask('PUT /api/saves/1', envelope(4, { after: code(3) }))
    assert.equal((await kept())[0].format, 0)
    // anche copiando uno slot su uno che ha un formato più vecchio
    await marta.ask('PUT /api/saves/2', envelope(5, { summary: old, name: 'Vecchia' }))
    assert.equal((await marta.ask('POST /api/saves/copy', { save: code(6), from: 1, to: 2, saw: { from: code(4), to: code(5) }, window: WINDOW })).status, 200)
    assert.deepEqual((await kept()).map(({ number, name }) => [number, name]).sort(), [[1, null], [2, 'Vecchia']])
  })
})

test('salvataggi, 7: un account scrive al massimo 15 MB al minuto, e contano anche le copie fra slot', async () => {
  await withSite('much', async (site) => {
    const marta = await open(site), luca = await open(site), big = new Uint8Array(3_145_728)
    big.set(FILE)
    assert.equal((await marta.ask('PUT /api/saves/1', envelope(1, {}, null, big))).status, 200)
    let to: string | null = null
    for (let n = 2; n <= 5; n++) {
      assert.equal((await marta.ask('POST /api/saves/copy', { save: code(n), from: 1, to: 2, saw: { from: code(1), to }, window: WINDOW })).status, 200)
      to = code(n)
    }
    site.clock.now += 20_000
    const refused = await marta.send('/api/saves/copy', { method: 'POST', headers: { 'x-player': marta.id }, body: JSON.stringify({ save: code(6), from: 1, to: 2, saw: { from: code(1), to }, window: WINDOW }) })
    assert.deepEqual([refused.status, await refused.json(), refused.headers.get('retry-after')], [429, { error: { code: 'TOO_MANY_REQUESTS' } }, '40'])
    // una copia già arrivata si conferma lo stesso, e gli altri non c'entrano
    assert.equal((await marta.ask('PUT /api/saves/1', envelope(1, {}, null, big))).status, 200)
    assert.equal((await luca.ask('PUT /api/saves/1', envelope(1))).status, 200)
    site.clock.now += 40_000
    assert.equal((await marta.ask('PUT /api/saves/1', envelope(7, { after: code(1) }))).status, 200)
  })
})

test('salvataggi, 10: una lettera che il database non sa scrivere non ferma una partita', async () => {
  await withSite('letters', async (site) => {
    const marta = await open(site), strange = 'Caff\0è \ud83d'
    assert.equal((await marta.ask('PUT /api/saves/2', envelope(1, { name: strange, summary: { ...VIA_ROMA, shop: strange } }))).status, 200)
    const { body } = await marta.ask('GET /api/saves') as { body: { slots: { name: string; summary: { shop: string } }[] } }
    assert.deepEqual([body.slots[1].name, body.slots[1].summary.shop], ['Caff\ufffdè \ufffd', 'Caff\ufffdè \ufffd'])
  })
})

test('salvataggi, 9: di una copia che il database non prende si scrive il peso, e niente di ciò che c’è dentro', async (t) => {
  await withSite('broken', async (site) => {
    const marta = await open(site), lines: string[] = [], body = envelope(1, { name: 'Segreto' })
    await site.db.$executeRaw`DROP TABLE "Slot"`
    t.mock.method(console, 'error', (line: string) => { lines.push(line) })
    const answer = await marta.send('/api/saves/1', { method: 'PUT', headers: { 'x-player': marta.id, 'content-length': String(body.length) }, body })
    assert.deepEqual([answer.status, await answer.json(), answer.headers.get('retry-after')], [503, { error: { code: 'UNAVAILABLE' } }, '5'])
    assert.equal(lines.length, 1)
    const { at: when, ms, ...rest } = JSON.parse(lines[0]) as Record<string, unknown>
    assert.deepEqual([typeof when, typeof ms, rest], ['string', 'number', { request: 'PUT /api/saves/1', error: 'P2010', bytes: body.length }])
  })
})
