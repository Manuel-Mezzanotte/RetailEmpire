import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGame, FORMAT, fingerprint, unpack, type State } from '../../src/rules'
import { replay } from '../../src/ready'
import type { GameFile } from '../../src/runtime/process'
import type { ToRules } from '../../src/shared/envelopes'
import type { PageBase, PageRequest } from '../../src/shared/pages'
import { go, nodeRules, openedRules, PAGE, pause, SEVEN, START } from './node-rules'

const newGame: ToRules = { kind: 'open', saved: null, start: START }
const reopen = (saved: Uint8Array<ArrayBuffer>): ToRules => ({ kind: 'open', saved, start: null })
const text = (value: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(value)
const fileOf = (bytes: Uint8Array): GameFile => JSON.parse(new TextDecoder().decode(bytes)) as GameFile

test('PA-48: una partita nuova si apre in pausa, con lo stato completo', () => {
  const { rules, say, take } = nodeRules()
  say(newGame)
  const [message, ...others] = take()
  assert.equal(others.length, 0)
  assert.ok(message.kind === 'opened')
  const { snapshot, page } = message
  assert.deepEqual([snapshot.step, snapshot.now, snapshot.pace, snapshot.paused, snapshot.shop.name, page], [0, SEVEN, 1, true, 'Da Marta', null])
  assert.equal(rules.running, false)
})

test('PA-44: in pausa un ordine vale e si vede subito; il lavoro comincia quando il tempo riparte', () => {
  const { rules, say, take, state } = openedRules()
  say({ kind: 'command', n: 7, command: go(2, 3) })
  const [reply, message, ...others] = take()
  assert.equal(others.length, 0)
  assert.deepEqual(reply, { kind: 'reply', n: 7, reply: { ok: true } })
  assert.ok(message.kind === 'frame')
  const { step, now, paused, count, changes } = message.frame
  assert.deepEqual([step, now, paused, count], [1, SEVEN, true, 0])
  assert.deepEqual(changes.map((change) => [change.is, change.is === 'path' && change.cells.length]), [['path', 17]])
  assert.equal(rules.running, false)
  assert.equal(state.now, SEVEN)
})

test('PA-43: tolta la pausa il tempo scorre, e a ogni giro parte un messaggio solo, anche se i passi sono cinque', () => {
  const { rules, order, only, state } = openedRules()
  order(go(2, 3))
  order(pause(false))
  assert.equal(rules.running, true)
  rules.run(1, 1)
  const { frame } = only('frame')
  assert.deepEqual([frame.now, frame.pace, frame.paused, frame.count], [SEVEN + 100, 1, false, 1])
  rules.run(5, 0.6)
  const later = only('frame').frame
  assert.deepEqual([later.step, later.now, later.pace, later.count], [frame.step + 1, SEVEN + 600, 0.6, 1])
  order(pause(true))
  assert.equal(rules.running, false)
  assert.equal(state.now, SEVEN + 600)
})

test('PA-46: cambiando scheda il negozio si ferma, e al ritorno riprende dallo stesso istante', () => {
  const { rules, order, say, only, take, state } = openedRules()
  order(pause(false))
  rules.run(1, 1)
  take()
  say({ kind: 'visible', on: false })
  assert.equal(rules.running, false)
  assert.equal(only('frame').frame.paused, true, 'anche la vista deve fermarsi')
  say({ kind: 'visible', on: false })
  assert.deepEqual(take(), [], 'detto due volte non è una novità')
  say({ kind: 'resync' })
  assert.equal(only('snapshot').snapshot.paused, true, 'lo dice anche lo stato completo')
  say({ kind: 'visible', on: true })
  assert.equal(rules.running, true)
  assert.equal(only('frame').frame.paused, false)
  assert.equal(state.now, SEVEN + 100)
})

test('PA-46: se la pagina non si guarda già quando la partita si apre, il tempo aspetta', () => {
  const { rules, say, only, order } = nodeRules()
  say({ kind: 'visible', on: false })
  say(newGame)
  assert.equal(only('opened').snapshot.paused, true)
  order(pause(false))
  assert.equal(rules.running, false)
  say({ kind: 'visible', on: true })
  assert.equal(rules.running, true)
})

test('PA-47: chi era in pausa prima di cambiare scheda, al ritorno è ancora in pausa', () => {
  const { rules, say, take } = openedRules()
  say({ kind: 'visible', on: false })
  say({ kind: 'visible', on: true })
  assert.equal(rules.running, false)
  assert.deepEqual(take().map((message) => message.kind === 'frame' && message.frame.paused), [true, true])
})

test('dopo un «resync» i messaggi continuano dall’ultimo numero, e nessuna novità si dice due volte', () => {
  const { rules, order, say, only } = openedRules()
  order(pause(false))
  say({ kind: 'command', n: 1, command: go(2, 3) })
  // il messaggio con la strada è andato perso: la vista chiede tutto
  only('frame')
  rules.run(1, 1)
  const lost = only('frame').frame.step
  say({ kind: 'resync' })
  const { snapshot } = only('snapshot')
  assert.deepEqual([snapshot.step, snapshot.now, snapshot.count, snapshot.path.length, snapshot.paused], [lost, SEVEN + 100, 1, 16, false])
  rules.run(1, 1)
  const { frame } = only('frame')
  assert.deepEqual([frame.step, frame.count, frame.changes], [lost + 1, 0, []])
})

test('ciò che si salva si riapre uguale e continua come se non si fosse mai chiuso (PA-94)', () => {
  const { rules, order, say, only, state } = openedRules()
  order(pause(false))
  order(go(2, 3))
  rules.run(5, 1)
  say({ kind: 'save', n: 3, page: PAGE })
  const { n, bytes, summary } = only('saved')
  assert.equal(n, 3)
  assert.deepEqual(summary, { shop: 'Da Marta', symbol: 3, main: 24, second: 9, now: SEVEN + 500, balance: 150_000, level: 1, format: FORMAT, build: 'prova' })
  const { format, build, game, page } = fileOf(bytes)
  assert.deepEqual({ format, build, game, page }, { format: FORMAT, build: 'prova', game: 'prova-1', page: PAGE })

  const again = nodeRules()
  again.say(reopen(bytes))
  const opened = again.only('opened')
  assert.deepEqual([opened.page, opened.snapshot.now, opened.snapshot.paused, opened.snapshot.path.length], [PAGE, SEVEN + 500, true, 15])
  again.order(pause(false))
  for (let i = 0; i < 100; i++) { rules.run(1, 1); again.rules.run(1, 1) }
  again.say({ kind: 'save', n: 1, page: PAGE })
  assert.equal(fingerprint(unpack(fileOf(again.only('saved').bytes))), fingerprint(state))
})

test('una partita che non si apre resta com’è, dice perché, e dopo se ne può aprire un’altra (PA-119)', () => {
  const saved = openedRules()
  saved.say({ kind: 'save', n: 1, page: PAGE })
  const { bytes: whole } = saved.only('saved')
  const good = new TextDecoder().decode(whole)
  // un byte rovinato nel nome del negozio: il testo si leggerebbe ancora, ma non è più quello
  const spoiled = whole.slice()
  spoiled[good.indexOf('Da Marta')] = 255
  assert.ok(good.includes(`"format":${FORMAT},`) && good.includes('"balance":150000,'))
  for (const [why, bytes] of [
    ['broken', text('{ non è un file')], ['broken', new Uint8Array([255, 254, 123])], ['broken', text('null')], ['broken', text('{}')], ['broken', text(good.slice(0, 200))], ['broken', spoiled],
    ['broken', text(good.replace('"balance":150000,', '"balance":150001,'))], ['newer', text(good.replace(`"format":${FORMAT},`, `"format":${FORMAT + 1},`))],
  ] as const) {
    const { rules, say, only, errors } = nodeRules()
    say(reopen(bytes))
    assert.deepEqual(only('cannotOpen'), { kind: 'cannotOpen', why })
    assert.equal(errors.length, 1, 'il motivo vero resta scritto')
    say(newGame)
    assert.equal(only('opened').snapshot.shop.name, 'Da Marta')
    assert.equal(rules.running, false)
  }
})

test('PA-42: se le regole si fermano, il salvataggio e le mosse fatte da lì rifanno la stessa partita', () => {
  const { rules, order, say, only, take, state, errors } = openedRules()
  order(pause(false))
  order(go(5, 5))
  rules.run(4, 1)
  say({ kind: 'save', n: 1, page: PAGE })
  const { bytes } = only('saved')
  rules.run(3, 1)
  order(go(2, 3))
  assert.equal(order({ do: 'owner.go', to: { col: 60, row: 77, floor: 3 } }).ok, false, 'il quarto piano non c’è: un ordine rifiutato non è una mossa')
  rules.run(5, 1)
  rules.run(1, 1)
  order(go(11, 2))
  order(pause(true))
  take()
  // una busta che non doveva arrivare: basta a fermarle
  say(newGame)
  const [stopped, ...others] = take()
  assert.ok(stopped.kind === 'stopped' && others.length === 0)
  assert.equal(stopped.code, 'open')
  assert.match(stopped.message, /una partita è già aperta/)
  assert.deepEqual(stopped.moves, [
    { at: SEVEN + 700, command: go(2, 3) }, { at: SEVEN + 1_300, command: go(11, 2) }, { at: SEVEN + 1_300, command: pause(true) },
  ])
  assert.equal(errors.length, 1)
  assert.equal(fingerprint(replay(unpack(fileOf(bytes)), stopped.moves)), fingerprint(state))
})

test('dopo un errore le regole non dicono e non salvano più niente', () => {
  const { rules, order, say, take } = openedRules()
  order(pause(false))
  say(newGame)
  assert.equal(take().at(-1)?.kind, 'stopped')
  assert.equal(rules.running, false)
  rules.run(1, 1)
  for (const message of [
    { kind: 'command', n: 9, command: go(2, 3) }, { kind: 'save', n: 10, page: PAGE }, { kind: 'resync' }, { kind: 'visible', on: false }, { kind: 'watch', key: 'a', page: { page: 'shop' } },
  ] as const) say(message)
  assert.deepEqual(take(), [])
})

test('salvataggi, 2: una partita che poi non si riaprirebbe non si manda, nemmeno chiudendo la pagina: le regole si fermano, con le mosse fatte da lì', () => {
  for (const kind of ['save', 'saveTo'] as const) {
    const { rules, state, order, take, only } = openedRules({ check: null }), sent: unknown[] = []
    order(go(2, 3))
    take()
    Object.assign(state.people[0], { look: 2 })                     // un avatar che non c'è: gli altri conti tornano tutti (PA-23)
    rules.hear({ kind, n: 1, page: PAGE, to: { postMessage: (copy) => { sent.push(copy) } } })
    const { code, message, moves } = only('stopped')
    assert.deepEqual([code, moves, sent], [kind, [{ at: SEVEN, command: go(2, 3) }], []])
    assert.match(message, /PA-23/)
  }
})

test('in sviluppo i controlli girano a ogni minuto di gioco, e quello che non torna ferma le regole con il suo codice', () => {
  const { rules, order, only, take, state, errors } = openedRules()
  order(pause(false))
  rules.run(5, 1)
  state.money.balance += 1
  take()
  rules.run(4, 1)
  assert.deepEqual(take().map(({ kind }) => kind), ['frame'], 'il minuto non è ancora finito')
  rules.run(1, 1)
  const { code, message, step } = only('stopped')
  assert.deepEqual([code, step], ['SO-29', 3])
  assert.match(message, /^SO-29: il saldo è 150001, i movimenti fanno 150000/)
  assert.equal(errors.length, 1)

  const online = openedRules({ check: null })
  online.order(pause(false))
  online.state.money.balance += 1
  for (let i = 0; i < 20; i++) online.rules.run(1, 1)
  assert.equal(online.rules.running, true)
})

test('online i conti della merce e dei soldi si rifanno a mezzanotte: se non tornano la partita va avanti, e arrivano il codice e il giorno chiuso', () => {
  const { rules, order, take, state } = openedRules({ check: null })
  order(pause(false))
  /** Fino a tre passi prima di una mezzanotte, poi in un giro solo la si passa: che cosa arriva in quel giro, e nel seguente. */
  const night = (day: number): unknown[] => {
    while (state.now < day * 1_440_000 - 300) rules.run(3, 1)
    assert.ok(take().every(({ kind }) => kind === 'frame'), `prima della mezzanotte del giorno ${day}`)
    rules.run(5, 1)
    rules.run(5, 1)
    return take().filter(({ kind }) => kind !== 'frame')
  }
  assert.deepEqual(night(1), [], 'se tornano non c’è niente da dire')
  state.money.balance += 1
  assert.deepEqual(night(2), [{ kind: 'checkFailed', code: 'SO-29', day: 2 }])
  // due prodotti che non tornano sono un codice solo: al sito non serve sapere quali
  state.history.goods.push({ product: 'penne', bought: 1, sold: 0, today: 0, billed: 0 }, { product: 'rice', bought: 0, sold: 1, today: 1, billed: 1 })
  assert.deepEqual(night(3), [{ kind: 'checkFailed', code: 'ME-02', day: 3 }, { kind: 'checkFailed', code: 'SO-29', day: 3 }])
  assert.equal(rules.running, true)
})

test('una busta prima di aprire la partita è un errore, tranne quelle che possono arrivare in anticipo', () => {
  const early = nodeRules()
  for (const message of [{ kind: 'visible', on: true }, { kind: 'watch', key: 'a', page: { page: 'shop' } }, { kind: 'spare', segments: new ArrayBuffer(4_096) }] as const) early.say(message)
  assert.deepEqual([early.take(), early.errors], [[], []])
  const { say, only } = nodeRules()
  say({ kind: 'command', n: 1, command: go(2, 3) })
  assert.match(only('stopped').message, /prima si apre una partita/)
})

test('il codice di uno stop dice che cosa si stava facendo, mai il nome della classe dell’errore: va nelle segnalazioni del sito', () => {
  const inTime = openedRules({ check: () => { throw new RangeError('la griglia è finita') } })
  inTime.order(pause(false))
  inTime.take()
  inTime.rules.run(10, 1)
  const { code, message } = inTime.only('stopped')
  assert.deepEqual([code, message], ['time', 'la griglia è finita'])

  const byCommand = nodeRules()
  byCommand.say({ kind: 'command', n: 1, command: go(2, 3) })
  assert.equal(byCommand.only('stopped').code, 'command')
  const bySave = nodeRules()
  bySave.say({ kind: 'save', n: 1, page: PAGE })
  assert.equal(bySave.only('stopped').code, 'save')
})

// ------------------------------------------------------------ le pagine del tablet

/** Una pagina di prova: il saldo, e di chi si chiede. */
const money = (state: State, { page, show }: PageRequest): PageBase | null => (page === 'money' ? { page, at: state.now, balance: state.money.balance, show } as PageBase : null)

test('una pagina arriva subito, poi solo quando cambia: l’ora da sola non è una novità', () => {
  const { rules, order, say, take, state } = openedRules({ readPage: money, check: null })
  say({ kind: 'watch', key: 'a', page: { page: 'money' } })
  assert.deepEqual(take(), [{ kind: 'page', key: 'a', page: { page: 'money', at: SEVEN, balance: 150_000, show: undefined } }])
  order(pause(false))
  const pages = () => take().filter(({ kind }) => kind === 'page')
  for (let i = 0; i < 20; i++) rules.run(1, 1)
  assert.deepEqual(pages(), [])
  state.money.balance = 140_000
  for (let i = 0; i < 3; i++) rules.run(1, 1)
  assert.deepEqual(pages(), [{ kind: 'page', key: 'a', page: { page: 'money', at: SEVEN + 2_100, balance: 140_000, show: undefined } }])
  // la domanda cambia: la risposta torna subito, e poi segue quella nuova
  say({ kind: 'watch', key: 'a', page: { page: 'money', show: 'oggi' } })
  assert.deepEqual(pages().length, 1)
  say({ kind: 'unwatch', key: 'a' })
  state.money.balance = 130_000
  for (let i = 0; i < 10; i++) rules.run(1, 1)
  assert.deepEqual(pages(), [])
})

test('una pagina che cambia sempre arriva quattro volte al secondo e non di più; dopo un comando arriva subito', () => {
  const { rules, order, say, take } = openedRules({ readPage: (state, { page }) => ({ page, at: 0, now: state.now }) as PageBase })
  say({ kind: 'watch', key: 'a', page: { page: 'clock' } })
  order(pause(false))
  const pages = () => take().filter(({ kind }) => kind === 'page').length
  take()
  for (let i = 0; i < 100; i++) rules.run(1, 1)
  const often = pages()
  assert.ok(often > 30 && often <= 40, `in dieci secondi ${often} volte`)
  rules.run(1, 1)
  take()
  say({ kind: 'command', n: 1, command: go(2, 3) })
  assert.equal(pages(), 1)
})

test('una cosa che non c’è più dà una pagina vuota; una pagina che si rompe si chiude da sola, e il negozio va avanti', () => {
  let broken = true
  const { rules, order, say, take, errors } = openedRules({
    readPage(state, { page, of }) {
      if (page === 'rotta' && broken) throw new Error('non si legge')
      return of === 7 ? null : { page, at: state.now }
    },
  })
  say({ kind: 'watch', key: 'a', page: { page: 'shelf', of: 7 } })
  assert.deepEqual(take(), [{ kind: 'page', key: 'a', page: null }])
  say({ kind: 'watch', key: 'b', page: { page: 'rotta' } })
  assert.deepEqual(take(), [{ kind: 'page', key: 'b', page: null }])
  order(pause(false))
  for (let i = 0; i < 20; i++) rules.run(1, 1)
  assert.equal(rules.running, true)
  assert.equal(errors.length, 1, 'l’errore si scrive una volta, non a ogni giro')
  // con «Riprova» si rifà la domanda
  broken = false
  take()
  say({ kind: 'watch', key: 'b', page: { page: 'rotta' } })
  assert.deepEqual(take(), [{ kind: 'page', key: 'b', page: { page: 'rotta', at: SEVEN + 2_000 } }])
})

// ------------------------------------------------------------ i blocchi dei tratti, e le partite pronte

test('un blocco di tratti tornato indietro si riempie di nuovo; uno troppo piccolo si butta', () => {
  const { rules, order, say, only } = openedRules()
  order(pause(false))
  order(go(2, 3))
  const marked = (bytes: number): ArrayBuffer => { const block = new ArrayBuffer(bytes); new Uint8Array(block).fill(255); return block }
  say({ kind: 'spare', segments: marked(4_096) })
  rules.run(1, 1)
  const first = only('frame').frame
  // il tratto nuovo, e dietro ciò che c'era nel blocco
  assert.deepEqual([first.count, first.segments.byteLength, new Uint8Array(first.segments).at(-1)], [1, 4_096, 255])
  rules.run(5, 1)
  assert.equal(new Uint8Array(only('frame').frame.segments).at(-1), 0, 'senza blocchi da parte se ne fa uno nuovo')
  say({ kind: 'spare', segments: marked(32) })
  rules.run(5, 1)
  assert.equal(only('frame').frame.segments.byteLength, 4_096)
})

test('le partite pronte si aprono solo nel processo delle pagine di sviluppo', () => {
  const { say, only } = nodeRules()
  say({ kind: 'open', saved: null, start: null, ready: 'first-day' })
  assert.match(only('stopped').message, /solo nelle pagine di sviluppo/)
  const state = createGame({ ...START, shop: 'Pronta' })
  const node = nodeRules()
  node.rules.openReady = () => state
  node.say({ kind: 'open', saved: null, start: null, ready: 'first-day' })
  assert.equal(node.only('opened').snapshot.shop.name, 'Pronta')
})
