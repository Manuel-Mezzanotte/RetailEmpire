import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectRules, createClient, RulesGone, type GameCopy, type OpenWire, type RulesNews } from '../../src/runtime/client'
import type { FromRules, ToRules } from '../../src/shared/envelopes'
import type { PageBase } from '../../src/shared/pages'
import { go, nodeRules, PAGE, pause, SEVEN, START } from './node-rules'

/** Un filo tenuto in mano dalla prova: si vede che cosa manda la pagina e si risponde a mano. */
function handWire() {
  const posted: { message: ToRules; give: Transferable[] }[] = []
  let hear: (message: FromRules) => void = () => {}, broken: (message: string) => void = () => {}, closed = 0
  const openWire: OpenWire = (listen, fail) => {
    hear = listen
    broken = fail
    return { post: (message, give) => { posted.push({ message, give }) }, close: () => { closed++ } }
  }
  const news: RulesNews[] = []
  const client = createClient((one) => { news.push(one) }, openWire)
  return { client, posted, news, answer: (message: FromRules) => hear(message), broken: (message: string) => broken(message), closed: () => closed }
}

test('la pagina e il processo vero, collegati: si apre, si ordina, si salva e si riapre', async () => {
  const node = nodeRules(), news: RulesNews[] = []
  const client = createClient((one) => { news.push(one) }, node.openWire)
  const opened = await client.open({ start: START })
  assert.ok(opened.kind === 'opened')
  assert.deepEqual([opened.snapshot.now, opened.page], [SEVEN, null])
  assert.deepEqual(await client.send(go(2, 3)), { ok: true })
  assert.deepEqual(await client.send({ do: 'owner.go', to: { col: 60, row: 77, floor: 3 } }), { ok: false, why: { code: 'impossible' } })
  await client.send(pause(false))
  node.rules.run(5, 1)
  assert.deepEqual(news.map((one) => one.kind === 'frame' && one.frame.step), [1, 2, 3, 4])
  client.resync()
  assert.equal(news.at(-1)?.kind, 'snapshot')
  const copy = await client.save(PAGE)
  assert.equal(copy.summary.now, SEVEN + 500)
  client.close()

  const again = createClient(() => {}, nodeRules().openWire)
  const reopened = await again.open({ saved: copy.bytes })
  assert.ok(reopened.kind === 'opened')
  assert.deepEqual([reopened.snapshot.now, reopened.page], [SEVEN + 500, PAGE])
  again.close()
})

test('PA-30: una partita appena nata si salva anche se il negozio non si è ancora visto, e riaprendola si guarda da capo', async () => {
  const client = createClient(() => {}, nodeRules().openWire)
  await client.open({ start: START })
  const copy = await client.save(null)
  assert.deepEqual([copy.summary.now, copy.summary.balance], [SEVEN, 150_000])
  const again = createClient(() => {}, nodeRules().openWire), reopened = await again.open({ saved: copy.bytes })
  assert.ok(reopened.kind === 'opened')
  assert.deepEqual([reopened.snapshot.now, reopened.snapshot.shop.name, reopened.page], [SEVEN, 'Da Marta', null])
})

test('chiudendo la pagina la copia va dritta a chi ha l’altro capo del canale, e la pagina non la vede passare', async () => {
  const node = nodeRules(), client = createClient(() => {}, node.openWire), { port1, port2 } = new MessageChannel()
  await client.open({ start: START })
  await client.send(pause(false))
  node.rules.run(5, 1)
  node.take()
  const given = new Promise<GameCopy>((done) => { port2.onmessage = ({ data }: MessageEvent<GameCopy>) => done(data) })
  client.saveTo(port1, PAGE)
  const copy = await given
  port2.close()
  assert.deepEqual(node.take(), [])
  assert.deepEqual([copy.summary.shop, copy.summary.now, copy.summary.build], ['Da Marta', SEVEN + 500, 'prova'])
  const reopened = await createClient(() => {}, nodeRules().openWire).open({ saved: copy.bytes })
  assert.ok(reopened.kind === 'opened')
  assert.deepEqual([reopened.snapshot.now, reopened.page], [SEVEN + 500, PAGE])
})

test('quante volte la partita è cambiata: cresce con un comando accettato e finché il tempo va avanti, e con nient’altro', async () => {
  const node = nodeRules(), client = createClient(() => {}, node.openWire)
  /** Se è cresciuto dall'ultima volta che lo si è guardato. */
  let seen = 0
  const grew = (): boolean => { const before = seen; seen = client.changes(); return seen > before }
  await client.open({ start: START })
  assert.equal(client.changes(), 0, 'appena aperta non è cambiato niente')
  // ciò che guarda e basta, o che non riesce
  const page = client.watch({ page: 'owner' }, () => {})
  client.visible(false)
  client.visible(true)
  client.resync()
  await client.save(PAGE)
  assert.deepEqual(await client.send({ do: 'owner.go', to: { col: 60, row: 77, floor: 3 } }), { ok: false, why: { code: 'impossible' } })
  page.stop()
  assert.equal(grew(), false)
  // un comando in pausa è già lavoro da salvare (PA-89)
  await client.send(go(2, 3))
  assert.equal(grew(), true)
  assert.equal(grew(), false)
  await client.send(pause(false))
  assert.equal(grew(), true)
  for (let times = 0; times < 3; times++) {
    node.rules.run(1, 1)
    assert.equal(grew(), true, 'il tempo va avanti')
  }
  // chiedere una copia non rimette a zero niente: la si confronta con il numero di quando la si è chiesta
  await client.save(PAGE)
  assert.equal(grew(), false)
})

test('anche un salto nel tempo è un cambiamento da salvare', () => {
  const { client, answer } = handWire()
  answer({ kind: 'skipping', now: SEVEN, until: SEVEN + 60_000 })
  assert.equal(client.changes(), 1)
  answer({ kind: 'checkFailed', code: 'ME-02', day: 3 })
  assert.equal(client.changes(), 1)
})

test('ogni risposta va a chi l’ha chiesta, anche se arrivano in disordine', async () => {
  const { client, posted, answer } = handWire()
  const first = client.send(go(2, 3)), second = client.send(pause(false)), copy = client.save(PAGE)
  const numbers = posted.map(({ message }) => ('n' in message ? message.n : null))
  assert.equal(new Set(numbers).size, 3)
  const [a, b, c] = numbers as number[]
  const summary = { shop: 'Da Marta', symbol: 3, main: 24, second: 9, now: SEVEN, balance: 1, level: 1, format: 1, build: 'x' }
  answer({ kind: 'saved', n: c, bytes: new Uint8Array(3), summary })
  answer({ kind: 'reply', n: b, reply: { ok: true } })
  answer({ kind: 'reply', n: a, reply: { ok: false, why: { code: 'walk.noWay' } } })
  assert.deepEqual(await first, { ok: false, why: { code: 'walk.noWay' } })
  assert.deepEqual(await second, { ok: true })
  assert.deepEqual(await copy, { bytes: new Uint8Array(3), summary })
  assert.throws(() => answer({ kind: 'reply', n: a, reply: { ok: true } }), /nessuno aspettava/)
})

test('una pagina del tablet: si apre, cambia domanda, si chiude; ognuna ha la sua chiave', () => {
  const { client, posted, answer } = handWire()
  const shown: (PageBase | null)[] = []
  const shelf = client.watch({ page: 'shelf', of: 7 }, (page) => { shown.push(page) })
  const other = client.watch({ page: 'shelf', of: 8 }, () => assert.fail('non era per lei'))
  const [a, b] = posted.map(({ message }) => (message.kind === 'watch' ? message.key : ''))
  assert.notEqual(a, b)
  answer({ kind: 'page', key: a, page: { page: 'shelf', at: 1 } })
  answer({ kind: 'page', key: a, page: null })
  assert.deepEqual(shown, [{ page: 'shelf', at: 1 }, null])
  shelf.ask({ page: 'shelf', of: 9 })
  assert.deepEqual(posted.at(-1)?.message, { kind: 'watch', key: a, page: { page: 'shelf', of: 9 } })
  shelf.stop()
  assert.deepEqual(posted.at(-1)?.message, { kind: 'unwatch', key: a })
  // una pagina partita prima della chiusura arriva dopo: non è un errore
  answer({ kind: 'page', key: a, page: { page: 'shelf', at: 2 } })
  assert.equal(shown.length, 2)
  const count = posted.length
  shelf.stop()
  shelf.ask({ page: 'shelf', of: 7 })
  assert.equal(posted.length, count, 'chiusa una volta, non chiede più niente')
  other.stop()
})

test('un blocco di tratti torna indietro passando di mano, senza essere copiato', () => {
  const { client, posted } = handWire()
  const block = new ArrayBuffer(4_096)
  client.spare(block)
  assert.deepEqual(posted, [{ message: { kind: 'spare', segments: block }, give: [block] }])
})

test('quando le regole si fermano lo sa la pagina, e chi aspettava una risposta non aspetta per sempre', async () => {
  const { client, posted, answer, news } = handWire()
  const waiting = [client.open({ start: START }), client.send(pause(false)), client.save(PAGE)]
  const stopped = { kind: 'stopped', code: 'SO-29', step: 12, message: 'il saldo non torna', moves: [] } as const
  answer(stopped)
  for (const one of await Promise.allSettled(waiting)) assert.ok(one.status === 'rejected' && one.reason instanceof RulesGone && /il saldo non torna/.test(one.reason.message))
  assert.deepEqual(news, [stopped])
  // da lì in poi non si manda e non si ascolta più niente
  const count = posted.length
  await assert.rejects(client.send(pause(true)), RulesGone)
  await assert.rejects(client.save(PAGE), RulesGone)
  client.visible(true)
  client.watch({ page: 'shop' }, () => assert.fail()).stop()
  answer(stopped)
  assert.deepEqual([posted.length, news.length], [count, 1])
})

test('un conto che non torna a mezzanotte arriva alla pagina, e la partita va avanti', async () => {
  const { client, posted, news, answer } = handWire()
  answer({ kind: 'checkFailed', code: 'ME-02', day: 3 })
  assert.deepEqual(news, [{ kind: 'checkFailed', code: 'ME-02', day: 3 }])
  const reply = client.send(pause(false)), { message } = posted[0]
  assert.ok(message.kind === 'command')
  answer({ kind: 'reply', n: message.n, reply: { ok: true } })
  assert.deepEqual(await reply, { ok: true })
})

test('se il processo si rompe da fuori, per la pagina è come se le regole si fossero fermate', async () => {
  const { client, answer, broken, news } = handWire()
  const opened = client.open({ start: START })
  answer({ kind: 'frame', frame: { step: 41, now: SEVEN, pace: 1, paused: false, segments: new ArrayBuffer(0), count: 0, changes: [] } })
  broken('il file non si scarica')
  await assert.rejects(opened, RulesGone)
  assert.deepEqual(news.at(-1), { kind: 'stopped', code: 'process', step: 41, message: 'il file non si scarica', moves: [] })
})

test('chiudendo la partita si chiude il filo, e chi aspettava lo sa', async () => {
  const { client, closed, news } = handWire()
  const reply = client.send(pause(false))
  client.close()
  await assert.rejects(reply, /la partita è stata chiusa/)
  assert.deepEqual([closed(), news], [1, []], 'non è un guasto: la pagina non deve dire niente')
})

test('PA-46: ci si ferma cambiando scheda, riducendo la finestra o passando a un’altra applicazione', () => {
  // della pagina serve solo ciò che si guarda qui: se è nascosta, se è quella davanti, e i suoi avvisi
  let looked = 0
  const page = Object.assign(new EventTarget(), { hidden: false, focused: true, hasFocus: (): boolean => { looked++; return page.focused } }), around = new EventTarget()
  Object.assign(globalThis, { document: page, window: around })
  try {
    const sent: ToRules[] = []
    const client = connectRules(() => {}, () => ({ post: (message) => { sent.push(message) }, close: () => {} }))
    const said = () => sent.splice(0).map((message) => (message.kind === 'visible' ? message.on : message.kind))
    assert.deepEqual(said(), [true], 'lo dice subito, senza aspettare un cambiamento')
    // un'altra applicazione davanti: la scheda si vede ancora, ma non si sta giocando
    page.focused = false
    around.dispatchEvent(new Event('blur'))
    assert.deepEqual(said(), [false])
    page.focused = true
    around.dispatchEvent(new Event('focus'))
    assert.deepEqual(said(), [true])
    // un'altra scheda, o la finestra ridotta: la pagina è nascosta
    page.hidden = true
    page.dispatchEvent(new Event('visibilitychange'))
    assert.deepEqual(said(), [false])
    page.hidden = false
    page.dispatchEvent(new Event('visibilitychange'))
    assert.deepEqual(said(), [true])
    // chiusa la partita non si ascolta più
    client.close()
    looked = 0
    for (const [where, name] of [[page, 'visibilitychange'], [around, 'focus'], [around, 'blur']] as const) where.dispatchEvent(new Event(name))
    assert.deepEqual([said(), looked], [[], 0])
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'window')
  }
})
