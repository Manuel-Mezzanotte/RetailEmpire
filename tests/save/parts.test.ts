// I pezzi dei salvataggi, uno per uno: il file, le richieste al sito, la porta della pagina, la memoria del browser.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import { connectSaves, createSavesClient, inPage, type SavesNews } from '@/save/client'
import { files } from '@/save/file'
import { MemoryDisk } from '@/save/memory-disk'
import type { FromSaves, ToSaves } from '@/save/messages'
import { entered, type Bytes, type Row } from '@/save/rows'
import { Shelf } from '@/save/shelf'
import { createSiteLink } from '@/save/site'
import { packSave } from '@/shared/saves'
import { createFakeServer, createOtherComputer, VIA_ROMA } from '@/stand-in/server'
import { go, openedRules, PAGE } from '../runtime/node-rules'
import { Bench, code, copyAt, GAME, mainOf } from './bench'

test('il file di una partita: è gzip, si riapre identico, e se è rovinato si dice', async () => {
  const { bytes } = copyAt(12), file = await files.pack(bytes)
  assert.deepEqual([file[0], file[1]], [0x1f, 0x8b])
  assert.deepEqual(new Uint8Array(gunzipSync(file)), bytes)
  assert.deepEqual(await files.open(file), bytes)
  // un testo che non si comprime, lungo più di un blocco
  const long = new Uint8Array(randomBytes(300_000))
  assert.deepEqual(await files.open(await files.pack(long)), long)
  for (const ruined of [file.slice(0, -9), Uint8Array.of(0x1f, 0x8b, 5, 6, 7), Uint8Array.of(...file.slice(0, 20), 99, ...file.slice(21))]) await assert.rejects(files.open(ruined))
})

test('il file di una partita: se compressa non è più quella di prima, la copia non si fa', async (t) => {
  const { bytes } = copyAt(12)
  for (const wrong of [bytes.slice(0, -1), Uint8Array.of(...bytes.slice(0, -1), 0), Uint8Array.of(...bytes, 0)]) {
    // un compressore che ne sbaglia l'ultimo byte, o ne perde uno, o ne aggiunge uno
    const bad = t.mock.method(globalThis, 'CompressionStream', function broken() {
      return new TransformStream({ transform: () => {}, flush: (out) => out.enqueue(new Uint8Array(gzipSync(wrong))) })
    })
    await assert.rejects(files.pack(bytes), /non è quella di prima/)
    bad.mock.restore()
  }
  assert.deepEqual(await files.open(await files.pack(bytes)), bytes)
})

test('l’impronta di una partita: cambia con la partita e non con la vista, anche se nel testo c’è una parola uguale', async () => {
  const print = await files.print(copyAt(12).bytes)
  assert.equal(await files.print(copyAt(12, { turned: 3 }).bytes), print)
  assert.notEqual(await files.print(copyAt(13).bytes), print)
  const text = (state: string, page: number) => new TextEncoder().encode(`{"state":"${state}","page":{"turned":${page}}}`)
  assert.equal(await files.print(text('a,\\"page\\":1', 1)), await files.print(text('a,\\"page\\":1', 2)))
  assert.notEqual(await files.print(text('a,\\"page\\":1', 1)), await files.print(text('a,\\"page\\":2', 1)))
  // senza la vista conta tutto
  assert.notEqual(await files.print(new TextEncoder().encode('{"a":1}')), await files.print(new TextEncoder().encode('{"a":2}')))
})

test('l’impronta di una partita vera: ciò che è della pagina è in fondo al file, e tutto il resto conta', async () => {
  const { say, only, order } = openedRules()
  const copy = (page = PAGE): Bytes => {
    say({ kind: 'save', n: 1, page })
    return only('saved').bytes
  }
  const first = copy(), print = await files.print(first)
  // se dopo `page` ci fosse altro, un cambiamento lì non si vedrebbe, e quella partita non si salverebbe più
  assert.equal(Object.keys(JSON.parse(new TextDecoder().decode(first)) as object).at(-1), 'page')
  assert.equal(await files.print(copy({ camera: { ...PAGE.camera, turn: 0 } })), print)
  assert.ok(order(go(62, 78)).ok)
  assert.notEqual(await files.print(copy()), print)
})

test('le richieste al sito: dicono per quale account, e ogni risposta ha il suo nome', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const server = createFakeServer(), reports: string[] = [], other = createOtherComputer(server.site), save = other.saves(2)
  const link = (player: string) => createSiteLink(player, server.fetch, (error) => { reports.push(String(error)) })
  const site = link('marta'), stop = new AbortController()
  const header = { save: code(1), after: null, base: null, kept: null, game: GAME, window: code(800), name: null, summary: VIA_ROMA }
  assert.deepEqual(await site.put(1, packSave(header, null, await files.pack(copyAt(1).bytes))), { is: 'yes', answer: { now: code(1), savedAt: '1970-01-01T00:00:00.000Z' } })
  assert.deepEqual(await link('luca').list(stop.signal), { is: 'no', no: { code: 'ACCOUNT_CHANGED' }, wait: null })
  const game = await site.game(1, stop.signal)
  assert.ok(game.is === 'yes')
  assert.deepEqual([game.answer.save, mainOf(await files.open(game.answer.file))], [code(1), 1])
  assert.deepEqual(await site.game(3, stop.signal), { is: 'no', no: { code: 'NOT_FOUND' }, wait: null })
  assert.deepEqual(await site.copy({ save: code(2), from: 1, to: 2, saw: { from: code(1), to: save }, window: code(800) }, stop.signal), { is: 'yes', answer: { now: code(2), savedAt: '1970-01-01T00:00:00.000Z' } })
  server.trouble({ refuse: 'BUSY', times: 1 })
  assert.deepEqual(await site.list(stop.signal), { is: 'no', no: { code: 'BUSY' }, wait: 2 })
  assert.deepEqual(reports, [])
  // la pagina di Cloudflare al posto del sito, e la rete che manca, valgono silenzio
  for (const trouble of [{ down: true }, { offline: true }] as const) {
    server.trouble({ ...trouble, times: 1 })
    assert.deepEqual(await site.list(stop.signal), { is: 'silence' })
  }
  assert.equal(reports.length, 2)
  server.trouble({ lost: 'answer', times: 1 })
  const late = site.list(stop.signal)
  for (let i = 0; i < 20; i++) await new Promise((next) => { setImmediate(next) })
  t.mock.timers.tick(59_999)
  assert.equal(reports.length, 2)
  t.mock.timers.tick(1)
  assert.deepEqual(await late, { is: 'silence' })
  assert.match(reports[2], /60 secondi/)
  // una risposta che non è delle nostre non si può leggere come un no
  let said = ''
  const strange = createSiteLink('marta', () => Promise.resolve(Response.json({ error: { code: 'BOH' } }, { status: 400 })), (error) => { said = String(error) })
  assert.deepEqual(await strange.list(stop.signal), { is: 'silence' })
  assert.match(said, /BOH/)
  // chi si stanca di aspettare non è un guasto
  server.trouble({ lost: 'answer', times: 1 })
  const tired = site.list(stop.signal)
  stop.abort()
  assert.deepEqual([await tired, reports.length], [{ is: 'silence' }, 3])
})

test('la porta della pagina: se il processo muore si legge che la partita non si salva, e chi aspettava lo sa', async () => {
  const news: SavesNews[] = [], sent: ToSaves[] = []
  let broken: (why: string) => void = () => {}, closed = false
  const saves = createSavesClient('marta', (one) => { news.push(one) }, (_hear, fail) => {
    broken = fail
    return { post: (message) => { sent.push(message) }, close: () => { closed = true } }
  }, code(7))
  const looking = saves.look()
  assert.deepEqual(sent, [{ kind: 'start', player: 'marta', window: code(7) }, { kind: 'look', n: 1 }])
  broken('non c’è memoria')
  await assert.rejects(looking, /si sono fermati: non c’è memoria/)
  assert.deepEqual(news, [{ kind: 'state', state: { word: 'unsynced', savedAt: null, failing: true, elsewhere: false, access: 'in', build: null } }])
  await assert.rejects(saves.look(), /si sono fermati/)
  await assert.rejects(saves.send(), /si sono fermati/)
  assert.equal(sent.length, 2, 'non gli si parla più')
  saves.close()
  assert.ok(closed)
})

test('la porta della pagina: una partita pronta quando nessuno aspetta più si richiude', () => {
  const sent: ToSaves[] = []
  let hear: (message: FromSaves) => void = () => {}
  const saves = createSavesClient('marta', () => {}, (listen) => {
    hear = listen
    return { post: (message) => { sent.push(message) }, close: () => {} }
  })
  const stop = new AbortController(), opening = saves.open(1, code(1), null, stop.signal)
  stop.abort(new Error('basta aspettare'))
  hear({ kind: 'reply', n: 1, reply: { is: 'ready', play: 4, saved: null, save: null } })
  assert.deepEqual(sent.slice(2), [{ kind: 'forget', n: 1 }, { kind: 'leave', play: 4 }])
  return assert.rejects(opening, /basta aspettare/)
})

test('la porta della pagina: dentro la pagina, con la fetch del server finto, si salva e si ricarica', async () => {
  const server = createFakeServer(), news: SavesNews[] = [], saves = connectSaves('marta', (one) => { news.push(one) }, inPage(server.fetch))
  await saves.look()
  const opening = await saves.begin(GAME, null)
  assert.ok(opening.is === 'ready')
  assert.equal(await saves.copy(opening.play, copyAt(8)), 'kept')
  for (let i = 0; i < 2_000 && !server.site.copyIn(1); i++) await new Promise((next) => { setImmediate(next) })
  saves.close()
  await assert.rejects(saves.look(), /sono stati chiusi/)
  const again = connectSaves('marta', () => {}, inPage(server.fetch)), view = await again.look()
  const reopened = await again.open(1, view.slots[0]?.save ?? '', null)
  assert.ok(reopened.is === 'ready')
  assert.equal(mainOf(reopened.saved), 8)
  again.close()
})

test('la memoria del browser: ciò che non si è riuscito a togliere si toglie dopo, e non torna', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  bench.server.trouble({ on: 'PUT', there: 2_000, times: 1 })
  await bench.byHand(tab, play, 2, { slot: 2 })
  // il browser si rompe proprio quando arriva la conferma
  tab.broken = true
  await bench.pass(2)
  await bench.saved(tab)
  assert.deepEqual([bench.onSite(2), bench.waiting], [2, [2]])
  tab.broken = false
  const before = bench.asked.length, { slots: [, second] } = await tab.saves.look()
  assert.deepEqual([bench.waiting, second?.savedAt], [[], '2026-12-25T14:00:02.000Z'], 'non aspetta più')
  await bench.pass(60)
  assert.deepEqual(bench.asked.slice(before), ['GET /api/saves'], 'e non riparte')
})

test('la memoria del browser: una copia che un’altra finestra ha già mandato non torna, anche se qui non si riusciva a rileggere', async (t) => {
  const bench = new Bench(t), tab = bench.open(), back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.look()
  await bench.begin(tab, 1)
  tab.close()
  const first = bench.open(), second = bench.open()
  await first.saves.look()
  await second.saves.look()
  await bench.until('i tentativi', () => first.state.word === 'unsynced' && second.state.word === 'unsynced')
  back()
  assert.equal(await first.saves.send(), true)
  await bench.saved(first)
  assert.deepEqual([bench.onSite(1), bench.waiting], [1, []])
  // la seconda credeva ancora di averla: rilegge, e non c'è niente da segnalare
  assert.equal(await second.saves.send(), true)
  await bench.saved(second)
  assert.deepEqual(bench.reports.filter((line) => !/fetch/.test(line)), [])
})

test('la memoria del browser: una riga che qui non si è riusciti a segnare si segna dopo, e non torna se un’altra finestra l’ha tolta', async () => {
  const disk = new MemoryDisk(), { edit } = disk, rows = [1, 2].map((n) => ({ save: code(n), player: 'marta', tried: false }) as Row)
  await disk.edit('marta', () => ({ put: rows, files: [], remove: [] }))
  const shelf = new Shelf({ disk, player: 'marta', within: (_time, work) => work, report: () => {} })
  assert.ok(await shelf.look())
  disk.edit = () => Promise.reject(new Error('il disco del computer è pieno'))
  await shelf.change((all) => all.map((row) => ({ ...row, tried: true })))
  assert.ok(!(await shelf.look()))
  assert.deepEqual([shelf.rows.map(({ tried }) => tried), [...disk.rows.values()].map(({ tried }) => tried)], [[true, true], [false, false]])
  disk.edit = edit
  disk.rows.delete(code(1))
  assert.ok(await shelf.look())
  const left = [{ ...rows[1], tried: true }]
  assert.deepEqual([shelf.rows, [...disk.rows.values()]], [left, left])
})

test('la memoria del browser: per ogni finestra aperta resta l’ultima copia fatta o aperta', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await tab.saves.copy(play, copyAt(2))
  await bench.saved(tab)
  const lasts = async (): Promise<readonly (number | null)[]> => Promise.all([...bench.disk.lasts.values()].map(async ({ file }) => mainOf(await files.open(file))))
  assert.deepEqual(await lasts(), [2])
  const other = bench.open()
  await other.saves.look()
  await bench.reopen(other, 1, true)
  assert.deepEqual(await lasts(), [2, 2])
  tab.close()
  await other.saves.look()
  await other.saves.copy(1, copyAt(5))
  assert.deepEqual([bench.disk.lasts.size, await lasts()], [1, [5]], 'quella della finestra chiusa se n’è andata')
})

test('la memoria finta del browser: o scrive tutto, o niente', async () => {
  const disk = new MemoryDisk(), row = { save: code(1), player: 'marta' } as Row
  await disk.edit('marta', () => ({ put: [row], files: [], remove: [] }))
  await assert.rejects(disk.edit('marta', () => { throw new Error('no') }))
  let seen: readonly Row[] = []
  await disk.edit('luca', (rows) => {
    seen = rows
    return { put: [], files: [], remove: [] }
  })
  assert.deepEqual([[...disk.rows.values()], seen], [[row], []], 'ognuno vede le sue')
})

test('PA-121: di un account che ha copie ma che nessuno ha mai segnato, i 90 giorni si contano da adesso', () => {
  const DAY = 86_400_000, now = 1_000 * DAY, row = { save: code(1), player: 'marta', window: code(2) } as Row
  // così è la memoria di chi giocava prima che si segnassero gli accessi
  const first = entered('luca', now, [], [row], new Set())
  assert.deepEqual(first, { visits: [{ player: 'luca', at: now }, { player: 'marta', at: now }], gone: [] })
  assert.deepEqual(entered('luca', now + 90 * DAY - 1, first.visits, [row], new Set()).gone, [])
  assert.deepEqual(entered('luca', now + 90 * DAY, first.visits, [row], new Set()).gone, ['marta'])
  assert.deepEqual(entered('luca', now + 90 * DAY, first.visits, [row], new Set([row.window])).gone, [], 'la sua scheda è aperta')
  assert.deepEqual(entered('marta', now + 200 * DAY, first.visits, [row], new Set()).gone, ['luca'])
})
