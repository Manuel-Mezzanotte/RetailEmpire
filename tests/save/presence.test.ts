// Una finestra alla volta (PA-105…107), eliminare uno slot e l'account (PA-98, PA-12), l'accesso che finisce (PA-122, PA-125): il motore vero
// dei salvataggi con il sito finto. Che non si perda mai niente lo guardano le storie a caso (stories.random.ts).
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { gzipSync } from 'node:zlib'
import { MemoryDisk } from '@/save/memory-disk'
import { VIA_ROMA } from '@/stand-in/server'
import { Bench, code, copyAt, mainOf, PICTURE, START } from './bench'

/** Una copia dell'altro computer, a quel minuto, che qui si può riaprire. */
const at = (main: number) => ({ summary: { ...VIA_ROMA, main }, file: new Uint8Array(gzipSync(copyAt(main).bytes)) })
const savedAt = (seconds: number): string => new Date(START + seconds * 1_000).toISOString()
/** Marta sta giocando in una finestra, e la sua copia al minuto 1 è sul sito. */
async function playing(context: TestContext) {
  const bench = new Bench(context), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab)
  await bench.saved(tab)
  return { bench, tab, play }
}
const plays = (bench: Bench): number => bench.signals.filter((line) => line === 'POST /api/play').length

test('PA-105: chi gioca manda un segnale ogni trenta secondi, e quando chiude la partita il posto è libero', async (t) => {
  const { bench, tab, play } = await playing(t), window = () => bench.server.site.memory.playing?.window ?? null
  assert.deepEqual([plays(bench), window()], [1, tab.code])
  for (let i = 0; i < 6; i++) {
    await bench.pass(30)
    await bench.until('il segnale', () => plays(bench) === i + 2)
    await bench.breathe()
  }
  tab.saves.leave(play)
  await bench.until('il posto è libero', () => window() === null)
  await bench.pass(120)
  assert.equal(plays(bench), 7, 'dal menu non parte nessun segnale')
})

test('PA-106: se si sta giocando altrove non si apre niente, e si legge quando si è salvato; «Continua qui» riparte dall’ultima copia del sito', async (t) => {
  const { bench, tab, play } = await playing(t), other = bench.open(new MemoryDisk())
  await other.saves.look()
  const seen = other.view.slots[0]?.save ?? ''
  assert.deepEqual(await other.saves.open(1, seen, null), { is: 'elsewhere', savedAt: savedAt(0) })
  assert.deepEqual(await other.saves.begin(code(901), null), { is: 'elsewhere', savedAt: savedAt(0) })
  // intanto di là si salva ancora: si riparte da quella, non da quella che si vedeva
  await bench.pass(20)
  await tab.saves.copy(play, copyAt(2))
  await bench.saved(tab)
  const opening = await other.saves.open(1, seen, null, undefined, true)
  assert.ok(opening.is === 'ready')
  assert.deepEqual([mainOf(opening.saved), opening.save, other.state.savedAt], [2, bench.server.site.copyIn(1)?.shown.save, savedAt(20)])
})

test('PA-106: senza la rete si apre lo stesso la copia di questo browser, e il posto si chiede appena torna', async (t) => {
  // la finestra di prima se n'è andata senza riuscire a dirlo: non deve sembrare che si giochi ancora là
  const { bench, tab, play } = await playing(t), back = bench.server.trouble({ offline: true })
  await tab.saves.copy(play, copyAt(2))
  tab.close()
  const next = bench.open()
  await next.saves.look()
  const opening = await next.saves.open(1, next.view.slots[0]?.save ?? '', null)
  assert.ok(opening.is === 'ready' && mainOf(opening.saved) === 2)
  back()
  await bench.pass(30)
  await bench.saved(next)
  assert.deepEqual([bench.onSite(1), bench.server.site.memory.playing?.window, next.state.elsewhere], [2, next.code, false])
})

test('PA-105, PA-120: ciò che ha lasciato una finestra morta parte dal menu, anche se per il sito sembra che stia ancora giocando', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.trouble({ on: 'PUT', offline: true, times: 1 })
  bench.server.trouble({ on: 'DELETE /api/play', offline: true, times: 1 })
  await tab.saves.copy(play, copyAt(2))
  await bench.until('il tentativo', () => tab.state.word === 'unsynced')
  tab.close()
  await bench.breathe()
  assert.equal(bench.server.site.memory.playing?.window, tab.code)
  const next = bench.open()
  await next.saves.look()
  await bench.saved(next)
  await bench.until('la copia sul sito', () => bench.waiting.length === 0)
  assert.equal(bench.onSite(1), 2)
  // se invece gioca davvero un altro computer, aspetta
  bench.other.plays()
  assert.ok((await next.saves.open(1, next.view.slots[0]?.save ?? '', null)).is === 'elsewhere')
})

test('PA-106, PA-120: dal menu una copia non parte perché si gioca su un altro computer: lo si sa, e non è il sito che non risponde', async (t) => {
  const { bench, tab, play } = await playing(t), back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  await bench.until('il tentativo', () => tab.state.word === 'unsynced')
  tab.close()
  bench.other.plays()
  const next = bench.open()
  await next.saves.look()
  assert.deepEqual([await next.saves.send(), next.state.elsewhere], [false, false])
  back()
  assert.deepEqual([await next.saves.send(), next.state.elsewhere], [false, true])
})

test('PA-107: entro trenta secondi la prima finestra sa che la partita è altrove, e da lì nello slot 1 non parte più niente', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.other.plays()
  bench.other.saves(1, at(9))
  await bench.pass(29)
  assert.equal(tab.state.elsewhere, false)
  await bench.pass(1)
  await bench.until('la partita è altrove', () => tab.state.elsewhere)
  const all = () => bench.asked.length + bench.signals.length, before = all()
  await tab.saves.copy(play, copyAt(2))
  await bench.pass(120)
  assert.deepEqual([all(), bench.waiting, bench.onSite(1), tab.view.asking, tab.state.word], [before, [2], 9, [], 'unsynced'])
})

test('PA-107: se prova a salvare lo sa subito; fra due schede dello stesso browser, appena l’altra prende il posto', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.other.plays()
  await tab.saves.copy(play, copyAt(2))
  await bench.until('la partita è altrove', () => tab.state.elsewhere)

  const second = bench.open()
  await second.saves.look()
  assert.ok((await second.saves.open(1, second.view.slots[0]?.save ?? '', null, undefined, true)).is === 'ready')
  const third = bench.open()
  await third.saves.look()
  assert.ok((await third.saves.open(1, third.view.slots[0]?.save ?? '', null, undefined, true)).is === 'ready')
  await bench.until('la seconda lo sa', () => second.state.elsewhere)
  assert.equal(third.state.elsewhere, false)
})

test('PA-107: «Riprendila qui» riparte dalla copia del sito, e toglie dal browser solo l’ultima di quella partita', async (t) => {
  const { bench, tab, play } = await playing(t)
  await bench.byHand(tab, play, 1, { slot: 2, name: 'Prima' })
  await bench.saved(tab)
  const back = bench.server.trouble({ on: 'PUT', offline: true })
  await bench.byHand(tab, play, 1, { slot: 3 })
  await tab.saves.copy(play, copyAt(2))
  bench.other.saves(1, at(9))
  bench.other.plays()
  await bench.pass(30)
  await bench.until('la partita è altrove', () => tab.state.elsewhere)
  assert.deepEqual(bench.waiting, [1, 2])
  // il sito non risponde: non si toglie niente
  const online = bench.server.trouble({ offline: true })
  await assert.rejects(tab.saves.resume(play), /il sito non/)
  assert.deepEqual([tab.state.elsewhere, bench.waiting], [true, [1, 2]])
  online()
  const opening = await tab.saves.resume(play)
  assert.ok(opening.is === 'ready')
  tab.saves.leave(play)
  assert.deepEqual([mainOf(opening.saved), tab.state.elsewhere, bench.waiting], [9, false, [1]])
  back()
  await tab.saves.copy(opening.play, copyAt(10))
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.asking], [[10, 1, 1], [], []])
})

test('PA-107: se sul sito lo slot 1 è vuoto «Riprendila qui» non toglie niente, e dal menu la copia si ritrova', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.other.plays()
  bench.other.erases(1)
  await tab.saves.copy(play, copyAt(2))
  await bench.until('la partita è altrove', () => tab.state.elsewhere)
  assert.equal((await tab.saves.resume(play)).is, 'changed')
  tab.saves.leave(play)
  bench.other.stops()
  await bench.pass(30)
  assert.deepEqual([bench.waiting, tab.view.asking.map(({ copy, there }) => [copy.summary.main, there])], [[2], [[2, null]]])
})

test('PA-107: «Conserva questa copia» la mette in un altro slot, e nello slot 1 non resta niente da mandare', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.other.plays()
  bench.other.saves(1, at(9))
  bench.other.saves(2, at(5))
  await tab.saves.copy(play, copyAt(2))
  await bench.until('la partita è altrove', () => tab.state.elsewhere)
  await tab.saves.look()
  // nello slot 2 c'è altro da ciò che si è visto: non cambia niente
  assert.equal(await tab.saves.copy(play, copyAt(2), { slot: 2, name: null, saw: null, moves: true }), 'changed')
  assert.deepEqual(bench.waiting, [2])
  assert.equal(await tab.saves.copy(play, copyAt(2), { slot: 3, name: null, saw: null, moves: true }), 'kept')
  tab.saves.leave(play)
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting], [[9, 5, 2], []])
})

test('PA-98: si elimina dal sito e da questo browser ciò che si è visto, anche di un’altra scheda, e solo quello', async (t) => {
  const { bench, tab, play } = await playing(t)
  for (const slot of [2, 3] as const) await bench.byHand(tab, play, slot, { slot, name: null })
  await bench.saved(tab)
  bench.server.trouble({ on: 'PUT', offline: true })
  for (const slot of [2, 3] as const) await bench.byHand(tab, play, slot + 10, { slot, name: null })
  const other = bench.open()
  await other.saves.look()
  const see = () => ({ slot: 2 as const, saw: other.view.onSite[1]?.save ?? null, copies: other.view.here.flatMap(({ slot, copy }) => (slot === 2 ? copy.save : [])) }), seen = see()
  assert.equal(seen.copies.length, 1)
  // intanto sul sito ne arriva una nuova: la conferma si rifà, e non si è tolto niente
  bench.other.saves(2, at(7))
  assert.equal(await other.saves.erase(seen), 'changed')
  assert.deepEqual([bench.inSlots, bench.waiting, other.view.onSite[1]?.summary.main], [[1, 7, 3], [12, 13], 7])
  // la risposta si perde: si richiede, e non si elimina due volte
  bench.server.trouble({ on: 'DELETE', lost: 'answer', times: 1 })
  const erased = other.saves.erase(see())
  await bench.pass(60)
  await bench.pass(5)
  assert.equal(await erased, 'done')
  assert.deepEqual([bench.inSlots, bench.waiting, other.view.slots[1]], [[1, null, 3], [13], null])
})

test('PA-98: lo slot 1 eliminato mentre ci si gioca resta vuoto fino al prossimo salvataggio, che lo ricrea senza domande', async (t) => {
  const { bench, tab, play } = await playing(t)
  assert.equal(await tab.saves.erase({ slot: 1, saw: tab.view.onSite[0]?.save ?? null, copies: [] }), 'done')
  await bench.pass(60)
  assert.deepEqual(bench.inSlots, [null, null, null])
  // anche se la partita non è andata avanti
  await tab.saves.copy(play, copyAt(1))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[1, null, null], []])
})

test('PA-98: se il sito non risponde non si toglie niente nemmeno dal browser', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.trouble({ offline: true })
  await tab.saves.copy(play, copyAt(2))
  const erasing = assert.rejects(tab.saves.erase({ slot: 1, saw: tab.view.onSite[0]?.save ?? null, copies: tab.view.here.map(({ copy }) => copy.save) }), /il sito non/)
  for (let i = 0; i < 20; i++) await bench.pass(5)
  await erasing
  assert.deepEqual([bench.waiting, bench.onSite(1)], [[2], 1])
})

test('PA-12, PA-121: eliminato l’account, in questo browser non resta niente di suo; degli altri sì', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2, { picture: PICTURE }))
  const [[save, row]] = bench.disk.rows, file = bench.disk.files.get(save)
  assert.ok(file)
  bench.disk.rows.set(code(50), { ...row, save: code(50), player: 'luca', at: row.at + 1, summary: { ...row.summary, main: 5 } })
  bench.disk.files.set(code(50), { ...file, save: code(50) })
  // una copia che proprio adesso si sta comprimendo non torna dopo
  const { pack } = bench.files, ready = Promise.withResolvers<void>()
  bench.files.pack = async (text) => { await ready.promise; return pack(text) }
  const late = tab.saves.copy(play, copyAt(3))
  await bench.breathe()
  const wiped = tab.saves.wipe()
  await bench.breathe()
  ready.resolve()
  assert.equal(await wiped, 'done')
  await late
  await bench.breathe()
  assert.deepEqual([bench.waiting, bench.disk.files.size], [[5], 1])
  // la partita che era aperta non salva più
  assert.equal(await tab.saves.copy(play, copyAt(4)), 'left')
  await bench.pass(60)
  assert.deepEqual(bench.waiting, [5])
})

test('PA-122, PA-125: se l’accesso finisce lo si sa entro trenta secondi; la copia aspetta, e parte appena rientra lo stesso account', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.player = null
  await bench.pass(30)
  await bench.until('l’accesso è finito', () => tab.state.access === 'over')
  await tab.saves.copy(play, copyAt(2))
  bench.server.player = 'luca'
  await bench.pass(30)
  await bench.until('è entrato un altro', () => tab.state.access === 'another')
  assert.deepEqual([tab.state.access, bench.waiting, bench.onSite(1), tab.state.word], ['another', [2], 1, 'unsynced'])
  // quando il sito non ce la fa non dice chi è dentro
  const back = bench.server.trouble({ refuse: 'UNAVAILABLE' })
  await bench.pass(30)
  assert.equal(tab.state.access, 'another')
  back()
  bench.server.player = 'marta'
  tab.saves.wake()
  await bench.saved(tab)
  assert.deepEqual([tab.state.access, bench.onSite(1), bench.waiting, bench.server.site.memory.playing?.window], ['in', 2, [], tab.code])
})

test('SC-128: a chi gioca il sito dice quale versione del gioco sta servendo, e quando cambia', async (t) => {
  const { bench, tab } = await playing(t)
  assert.equal(tab.state.build, bench.server.site.build)
  bench.server.site.build = 'nuova'
  await bench.pass(30)
  await bench.until('la versione nuova', () => tab.state.build === 'nuova')
})
