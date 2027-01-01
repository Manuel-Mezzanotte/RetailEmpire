// Che cosa si vede negli slot, e che cosa succede aprendone uno o cominciando una partita (docs/tecnica/salvataggi.md, 4 e 5).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { VIA_ROMA } from '@/stand-in/server'
import { Bench, code, copyAt, GAME, mainOf, PICTURE } from './bench'

/** Una copia fatta su un altro computer, che si può anche aprire. */
const file = (main: number, game = GAME) => ({ game, summary: { ...VIA_ROMA, main }, file: new Uint8Array(gzipSync(copyAt(main, { game }).bytes)) })
const OTHER = code(901)

test('i salvataggi: gli slot si leggono dal sito, e «Continua» riapre l’ultima copia secondo la sua data', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  assert.deepEqual([tab.view.known, tab.view.last], [false, null])
  assert.deepEqual(await tab.saves.look(), { slots: [null, null, null], last: null, known: true, waiting: [], asking: [], onSite: [null, null, null], here: [] })
  bench.other.saves(1, file(10))
  await bench.pass(60)
  const second = bench.other.saves(2, { ...file(5), name: 'Prima del nuovo piano', picture: PICTURE })
  await bench.pass(60)
  const view = await tab.saves.look()
  // lo slot 2 è di un minuto fa, anche se dentro la partita è più indietro
  assert.deepEqual([view.slots.map((copy) => copy?.summary.main ?? null), view.last], [[10, 5, null], 2])
  assert.deepEqual(view.slots[1], { save: second, base: null, name: 'Prima del nuovo piano', summary: { ...VIA_ROMA, main: 5 }, savedAt: '2026-12-25T14:01:00.000Z', picture: true })
  assert.deepEqual(await tab.saves.picture(2, second), PICTURE)
  assert.equal(await tab.saves.picture(2, code(1)), null, 'quella copia lì non c’è')
})

test('PA-120, PA-15: una copia che aspetta nel browser sta davanti a quella del sito, ed è lei che «Continua» riapre', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  const back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  tab.close()
  // un altro computer salva dopo: la data del sito è più nuova, ma questa il sito non l'ha ancora vista
  await bench.pass(600)
  bench.other.saves(3, file(50))
  const again = bench.open(), view = await again.saves.look()
  assert.deepEqual([view.slots.map((copy) => copy?.summary.main ?? null), view.slots[0]?.savedAt, view.last], [[2, null, 50], null, 1])
  const opening = await again.saves.open(1, view.slots[0]?.save ?? '', null)
  assert.ok(opening.is === 'ready')
  assert.equal(mainOf(opening.saved), 2)
  back()
  await bench.pass(30)
  await bench.saved(again)
  assert.deepEqual([bench.waiting, bench.inSlots], [[], [2, null, 50]])
})

test('i salvataggi: se il sito non risponde si legge un errore, a meno che non ci sia qualcosa in questo browser', async (t) => {
  const bench = new Bench(t), tab = bench.open(), back = bench.server.trouble({ offline: true })
  await assert.rejects(tab.saves.look(), /il sito non risponde/)
  back()
  await tab.saves.look()
  bench.server.trouble({ offline: true })
  assert.equal((await tab.saves.look()).known, true, 'ciò che si sapeva già resta')
  // una finestra nuova non sa niente del sito, ma la copia che aspetta la può riaprire
  bench.server.trouble({ on: 'GET' })
  await bench.begin(tab, 1)
  tab.close()
  bench.server.trouble({ on: 'GET', offline: true })
  const again = bench.open(), view = await again.saves.look()
  assert.deepEqual([view.known, view.slots[0]?.summary.main, view.last], [false, 1, 1])
  await bench.reopen(again, 1)
})

test('i salvataggi: caricando lo slot 1 si va avanti dalla sua ultima copia, senza rifarla', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(1, file(10))
  await tab.saves.look()
  const play = await bench.reopen(tab, 1)
  assert.deepEqual([tab.state.word, tab.state.savedAt], ['saved', '2026-12-25T14:00:00.000Z'])
  const before = bench.asked.length
  await tab.saves.copy(play, copyAt(10))
  await bench.breathe()
  assert.equal(bench.asked.length, before, 'non è cambiato niente')
  await tab.saves.copy(play, copyAt(11))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[11, null, null], []])
})

test('SC-31: riaprendo una partita andata avanti senza la rete si sa quando il sito l’ha confermata l’ultima volta', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab)
  await tab.saves.copy(play, copyAt(1))
  await bench.saved(tab)
  const confirmed = tab.state.savedAt
  assert.ok(confirmed)
  await bench.pass(60)
  bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  tab.close()
  const again = bench.open()
  await again.saves.look()
  await bench.reopen(again, 1)
  await bench.breathe()
  assert.deepEqual(again.state, { word: 'unsynced', savedAt: confirmed, failing: false, elsewhere: false, access: 'in', build: 'stand-in' })
  // intanto un altro computer ci ha salvato altro: quella non è l'ultima copia di questa partita
  again.close()
  bench.other.saves(1, file(90))
  const third = bench.open()
  await third.saves.look()
  await bench.reopen(third, 1)
  assert.equal(third.state.savedAt, null)
})

test('i salvataggi: caricando lo slot 2 si gioca nello slot 1, e l’originale resta com’è', async (t) => {
  const bench = new Bench(t), tab = bench.open(), original = bench.other.saves(2, file(5))
  await tab.saves.look()
  const play = await bench.reopen(tab, 2)
  assert.deepEqual([tab.state.word, tab.state.savedAt], ['waiting', null], 'finché non è anche nello slot 1 non è salvata')
  // la prima copia si fa anche se non è cambiato niente
  await tab.saves.copy(play, copyAt(5))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.slots[1]?.save], [[5, 5, null], original])
  await tab.saves.copy(play, copyAt(6))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[6, 5, null], []])
})

test('i salvataggi: caricando lo slot 2 non si chiede niente solo se lo slot 1 è vuoto o ha ancora la copia da cui viene', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const first = await bench.begin(tab, 1)
  await bench.saved(tab)
  await bench.byHand(tab, first, 1, { slot: 2 })
  await bench.saved(tab)
  tab.saves.leave(first)
  // nello slot 1 c'è ancora la copia fatta subito prima: non si perde niente
  const second = await bench.reopen(tab, 2)
  await tab.saves.copy(second, copyAt(1))
  await tab.saves.copy(second, copyAt(9))
  await bench.saved(tab)
  tab.saves.leave(second)
  // adesso no: è andata avanti
  const save = tab.view.slots[1]?.save ?? '', there = tab.view.slots[0]?.save ?? ''
  const refused = await tab.saves.open(2, save, null)
  assert.ok(refused.is === 'changed')
  assert.equal(refused.view.slots[0]?.save, there)
  assert.deepEqual(bench.inSlots, [9, 1, null], 'non è cambiato niente')
  const opening = await tab.saves.open(2, save, { saw: there, keepIn: null })
  assert.ok(opening.is === 'ready')
  assert.equal(bench.onSite(1), 9, 'si perde solo quando arriva la prima copia')
  await tab.saves.copy(opening.play, copyAt(1))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[1, 1, null], []])
})

test('i salvataggi: se dopo la domanda nello slot 1 arriva un’altra copia, la domanda si rifà', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(1, file(10))
  await tab.saves.look()
  const saw = tab.view.slots[0]?.save ?? '', newer = bench.other.saves(1, file(11))
  const opening = await tab.saves.begin(OTHER, { saw, keepIn: null })
  assert.ok(opening.is === 'changed')
  assert.equal(opening.view.slots[0]?.save, newer)
  assert.equal((await tab.saves.begin(OTHER, { saw: newer, keepIn: null })).is, 'ready')
})

test('i salvataggi: una copia che si sta ancora facendo si finisce prima di aprire un’altra partita, ed è lei che si perderebbe', async (t) => {
  const bench = new Bench(t), tab = bench.open(), { pack } = bench.files
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  let done = (): void => {}
  const slow = new Promise<void>((next) => { done = next })
  bench.files.pack = async (text) => {
    await slow
    return pack(text)
  }
  const saw = tab.view.slots[0]?.save ?? '', copying = tab.saves.copy(play, copyAt(5)), opening = tab.saves.begin(OTHER, { saw, keepIn: null })
  await bench.breathe()
  done()
  assert.equal(await copying, 'kept')
  const answer = await opening
  assert.ok(answer.is === 'changed')
  assert.equal(answer.view.slots[0]?.summary.main, 5)
})

test('i salvataggi: una partita si conserva prima di essere sostituita, e nell’altro slot si perde solo la copia mostrata', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(1, file(10))
  bench.other.saves(3, file(30))
  await tab.saves.look()
  const saw = tab.view.slots[0]?.save ?? '', lost = tab.view.slots[2]?.save ?? ''
  assert.equal((await tab.saves.begin(OTHER, { saw, keepIn: { slot: 3, saw: null } })).is, 'changed', 'lo slot 3 non è vuoto, e non è stato detto')
  assert.deepEqual(bench.inSlots, [10, null, 30])
  const opening = await tab.saves.begin(OTHER, { saw, keepIn: { slot: 3, saw: lost } })
  assert.ok(opening.is === 'ready')
  assert.deepEqual(bench.inSlots, [10, null, 10], 'è già al sicuro, e lo slot 1 non è ancora cambiato')
  assert.equal(tab.view.slots[2]?.base, saw)
  await tab.saves.copy(opening.play, copyAt(0, { game: OTHER }))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[0, null, 10], []])
})

test('i salvataggi: se il sito non risponde la partita non si conserva, e non cambia niente', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(1, file(10))
  await tab.saves.look()
  const saw = tab.view.slots[0]?.save ?? '', back = bench.server.trouble({ on: 'POST', offline: true })
  let how = ''
  tab.saves.begin(OTHER, { saw, keepIn: { slot: 2, saw: null } }).then(({ is }) => { how = is }, assert.fail)
  // ci prova sei volte, una ogni tre secondi
  for (let i = 0; i < 6; i++) await bench.pass(3)
  assert.equal(how, 'notKept')
  assert.deepEqual([bench.inSlots, bench.asked.filter((line) => line.startsWith('POST')).length], [[10, null, null], 6])
  back()
  bench.server.site.diskFull = true
  assert.equal((await tab.saves.begin(OTHER, { saw, keepIn: { slot: 2, saw: null } })).is, 'notKept', 'a disco pieno lo dice subito')
})

for (const slot of [1, 2] as const) {
  test(`i salvataggi: se mentre si conserva un altro computer salva nello slot ${slot}, la domanda si rifà`, async (t) => {
    const bench = new Bench(t), tab = bench.open()
    bench.other.saves(1, file(10))
    await tab.saves.look()
    bench.server.trouble({ on: 'POST', there: 2_000, times: 1 })
    const opening = tab.saves.begin(OTHER, { saw: tab.view.slots[0]?.save ?? '', keepIn: { slot: 2, saw: null } })
    await bench.breathe()
    const newer = bench.other.saves(slot, file(11))
    await bench.pass(2)
    const answer = await opening
    assert.ok(answer.is === 'changed')
    assert.equal(answer.view.slots[slot - 1]?.save, newer)
  })
}

test('i salvataggi: se la risposta della copia fra slot si perde, si richiede con lo stesso codice', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(1, file(10))
  await tab.saves.look()
  bench.server.trouble({ on: 'POST', down: true, times: 1 })
  let how = ''
  tab.saves.begin(OTHER, { saw: tab.view.slots[0]?.save ?? '', keepIn: { slot: 2, saw: null } }).then(({ is }) => { how = is }, assert.fail)
  await bench.pass(3)
  await bench.until('la partita conservata', () => how === 'ready')
  assert.deepEqual(bench.inSlots, [10, 10, null])
})

test('i salvataggi: per conservare una partita che aspetta ancora nel browser, prima la si fa arrivare', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const back = bench.server.trouble({ on: 'PUT', offline: true }), play = await bench.begin(tab, 1)
  await tab.saves.copy(play, copyAt(2))
  await bench.until('«Da sincronizzare»', () => tab.state.word === 'unsynced')
  tab.saves.leave(play)
  const saw = tab.view.slots[0]?.save ?? '', room = { saw, keepIn: { slot: 2 as const, saw: null } }
  assert.equal((await tab.saves.begin(OTHER, room)).is, 'notKept')
  assert.deepEqual([bench.waiting, bench.inSlots], [[2], [null, null, null]])
  back()
  const opening = await tab.saves.begin(OTHER, room)
  assert.ok(opening.is === 'ready')
  assert.deepEqual([bench.waiting, bench.inSlots], [[], [2, 2, null]])
  await tab.saves.copy(opening.play, copyAt(0, { game: OTHER }))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[0, 2, null], []])
})

test('i salvataggi: una copia tolta o cambiata da un altro computer non si apre, e gli slot si rileggono', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(2, file(5))
  bench.other.saves(3, file(6))
  await tab.saves.look()
  const [, second, third] = tab.view.slots
  bench.other.erases(2)
  bench.other.saves(3, file(7))
  const gone = await tab.saves.open(2, second?.save ?? '', null), other = await tab.saves.open(3, third?.save ?? '', null)
  assert.ok(gone.is === 'changed' && other.is === 'changed')
  assert.deepEqual(gone.view.slots.map((copy) => copy?.summary.main ?? null), [null, null, 7])
  assert.deepEqual(tab.view.slots.map((copy) => copy?.summary.main ?? null), [null, null, 7])
})

test('i salvataggi: una copia rovinata non si apre e resta com’è, e gli altri slot funzionano', async (t) => {
  const bench = new Bench(t), tab = bench.open(), ruined = Uint8Array.of(0x1f, 0x8b, 5, 6, 7)
  bench.other.saves(2, { ...file(5), file: ruined })
  bench.other.saves(3, file(6))
  await tab.saves.look()
  assert.deepEqual(await tab.saves.open(2, tab.view.slots[1]?.save ?? '', null), { is: 'broken' })
  assert.equal(bench.reports.length, 1)
  assert.deepEqual(bench.server.site.copyIn(2)?.file, ruined)
  await bench.reopen(tab, 3)
})

test('i salvataggi: chi smette di aspettare non riceve più niente, e la partita aperta per lui si richiude da sola', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(1, file(10))
  await tab.saves.look()
  bench.server.trouble({ on: 'GET /api/saves/1', there: 9_000 })
  const stop = new AbortController(), opening = tab.saves.open(1, tab.view.slots[0]?.save ?? '', null, stop.signal)
  await bench.pass(1)
  stop.abort(new Error('basta aspettare'))
  await assert.rejects(opening, /basta aspettare/)
  await bench.pass(9)
  // nessuna partita è rimasta aperta: ciò che si copia nel numero che avrebbe avuto non c'è
  assert.equal(await tab.saves.copy(1, copyAt(11)), 'left')
  assert.deepEqual([bench.onSite(1), bench.reports], [10, []])
})
