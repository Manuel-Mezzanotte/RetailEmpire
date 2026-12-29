// Le copie: come nascono, come partono, e che cosa si legge intanto (docs/tecnica/salvataggi.md, 4 e 5).
// I codici delle regole non stanno nei nomi: questo è il motore, e una regola è costruita quando c'è anche la sua pagina.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Bench, copyAt, mainOf, PICTURE } from './bench'

test('i salvataggi: una copia è al sicuro appena è nel browser, e parte da sola senza far aspettare', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.server.trouble({ on: 'PUT', there: 5_000 })
  await tab.saves.look()
  await bench.begin(tab, 1)
  assert.deepEqual([bench.waiting, bench.inSlots, tab.state.word], [[1], [null, null, null], 'waiting'])
  await bench.pass(5)
  await bench.saved(tab)
  assert.deepEqual([bench.waiting, bench.inSlots], [[], [1, null, null]])
  assert.deepEqual(tab.state, { word: 'saved', savedAt: '2026-12-25T14:00:05.000Z', failing: false, elsewhere: false, access: 'in', build: 'stand-in' })
})

test('PA-102, PA-103: senza rete la copia aspetta, riprova ogni 30 secondi, e «Salvato» si legge solo quando è arrivata', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const back = bench.server.trouble({ on: 'PUT', offline: true }), play = await bench.begin(tab, 1)
  await bench.until('«Da sincronizzare»', () => tab.state.word === 'unsynced')
  assert.equal(tab.state.failing, false, 'nel browser è al sicuro: non serve tenere aperta la pagina')
  const tries = (): number => bench.asked.filter((line) => line === 'PUT /api/saves/1').length
  assert.equal(tries(), 1)
  await bench.pass(29)
  assert.equal(tries(), 1)
  await bench.pass(1)
  assert.equal(tries(), 2)
  // intanto si gioca: la copia nuova prende il posto di quella che aspetta, e parte lei
  await tab.saves.copy(play, copyAt(3))
  assert.deepEqual(bench.waiting, [3])
  await bench.until('il tentativo della copia nuova', () => tries() === 3)
  back()
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.waiting, bench.inSlots], [[], [3, null, null]])
  // «Da sincronizzare» non lampeggia a ogni tentativo
  assert.deepEqual(tab.words, ['saved', 'waiting', 'unsynced', 'saved'])
})

test('i salvataggi: con «Riprova» ciò che aspetta parte subito, e si sa se è arrivato tutto', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  assert.equal(await tab.saves.send(), true, 'non aspettava niente')
  const back = bench.server.trouble({ on: 'PUT', down: true })
  await bench.begin(tab, 1)
  await bench.until('«Da sincronizzare»', () => tab.state.word === 'unsynced')
  // un altro no si sa subito: non si aspetta il tentativo dopo
  assert.deepEqual([await tab.saves.send(), bench.onSite(1), bench.waiting], [false, null, [1]])
  back()
  assert.deepEqual([await tab.saves.send(), bench.onSite(1), tab.state.word], [true, 1, 'saved'])
})

test('i salvataggi: chi vuole sapere se è arrivato tutto aspetta anche la copia fatta a mano; se si stanca, le copie arrivano lo stesso', async (t) => {
  const bench = new Bench(t), tab = bench.open(), stop = new AbortController()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  bench.server.trouble({ on: 'PUT', there: 4_000 })
  assert.equal(await bench.byHand(tab, play, 2, { slot: 2 }), 'kept')
  await tab.saves.copy(play, copyAt(3))
  let heard: unknown = null
  tab.saves.send().then((all) => { heard = all }, (error: unknown) => { heard = error })
  const tired = assert.rejects(tab.saves.send(stop.signal), /stanco/)
  await bench.pass(4)
  assert.deepEqual([bench.inSlots, heard], [[1, 2, null], null])
  stop.abort(new Error('stanco'))
  await tired
  await bench.pass(4)
  assert.deepEqual([bench.inSlots, heard], [[3, 2, null], true])
})

test('i salvataggi: se il sito dice fra quanto riprovare, si aspetta quello', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.retryAfter = 7
  bench.server.trouble({ on: 'PUT', refuse: 'TOO_MANY_REQUESTS', times: 1 })
  await bench.begin(tab, 1)
  await bench.pass(6)
  assert.deepEqual([bench.onSite(1), tab.state.word], [null, 'unsynced'])
  await bench.pass(1)
  await bench.saved(tab)
  assert.equal(bench.onSite(1), 1)
})

test('i salvataggi: se si perde la risposta la copia riparte con lo stesso codice, e il sito non la scrive due volte', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.trouble({ on: 'PUT', lost: 'answer', times: 1 })
  await bench.begin(tab, 1)
  await bench.until('la copia sul sito', () => bench.onSite(1) === 1)
  await bench.pass(59)
  assert.equal(tab.state.word, 'waiting')
  await bench.pass(1)
  assert.equal(tab.state.word, 'unsynced')
  await bench.pass(30)
  await bench.saved(tab)
  // la data è quella della prima volta
  assert.deepEqual([bench.waiting, tab.state.savedAt], [[], '2026-12-25T14:00:00.000Z'])
})

test('i salvataggi: se una copia era arrivata senza dirlo, quella che ne ha preso il posto la segue senza domande', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.trouble({ on: 'PUT', lost: 'answer', times: 1 })
  const play = await bench.begin(tab, 1)
  await bench.until('la copia sul sito', () => bench.onSite(1) === 1)
  await tab.saves.copy(play, copyAt(2))
  await bench.pass(60)
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.waiting, bench.inSlots, tab.view.asking], [[], [2, null, null], []])
})

test('i salvataggi: se non è cambiato niente non nasce una copia, nemmeno girando la vista', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  const before = bench.asked.length
  assert.equal(await tab.saves.copy(play, copyAt(1, { turned: 3 })), 'kept')
  await bench.pass(60)
  assert.equal(bench.asked.length, before)
  assert.equal(await tab.saves.copy(play, copyAt(2, { turned: 3 })), 'kept')
  await bench.saved(tab)
  assert.equal(bench.onSite(1), 2)
})

test('i salvataggi: a disco pieno si chiede di tenere aperta la pagina, e quando torna lo spazio la copia parte da sola', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.site.diskFull = true
  await bench.begin(tab, 1)
  await bench.until('l’avviso', () => tab.state.failing)
  assert.equal(tab.state.word, 'unsynced')
  bench.server.site.diskFull = false
  await bench.pass(2)
  await bench.saved(tab)
  assert.deepEqual([tab.state.failing, bench.onSite(1)], [false, 1])
})

test('i salvataggi: una copia che il sito non può prendere per un difetto nostro si segnala e non si riprova', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.trouble({ on: 'PUT', refuse: 'INVALID_INPUT', times: 1 })
  const play = await bench.begin(tab, 1)
  await bench.until('l’avviso', () => tab.state.failing)
  assert.deepEqual([tab.state.word, bench.reports.length], ['unsynced', 1])
  const before = bench.asked.length
  await bench.pass(120)
  assert.equal(bench.asked.length, before)
  assert.deepEqual(bench.waiting, [1], 'resta nel browser')
  // la copia dopo è un'altra, e ci prova di nuovo
  await tab.saves.copy(play, copyAt(2))
  await bench.saved(tab)
  assert.deepEqual([tab.state.failing, bench.waiting, bench.onSite(1)], [false, [], 2])
})

test('i salvataggi: una copia che non si riesce a preparare si dice, e finché non ne riesce un’altra resta l’avviso', async (t) => {
  const bench = new Bench(t), tab = bench.open(), { pack } = bench.files
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  bench.files.pack = () => Promise.reject(new Error('la partita compressa non è quella di prima'))
  await assert.rejects(tab.saves.copy(play, copyAt(2)), /non è quella di prima/)
  assert.deepEqual(tab.state, { word: 'unsynced', savedAt: '2026-12-25T14:00:00.000Z', failing: true, elsewhere: false, access: 'in', build: 'stand-in' })
  assert.deepEqual([bench.onSite(1), bench.waiting], [1, []], 'quella buona resta')
  bench.files.pack = pack
  await tab.saves.copy(play, copyAt(3))
  await bench.saved(tab)
  assert.deepEqual([tab.state.failing, bench.onSite(1)], [false, 3])
})

test('i salvataggi: se il browser non scrive la copia parte lo stesso, e l’avviso compare solo se manca anche il sito', async (t) => {
  const bench = new Bench(t), tab = bench.open(), { edit } = bench.disk
  await tab.saves.look()
  let tries = 0
  bench.disk.edit = () => {
    tries += 1
    return Promise.reject(new Error('il disco del computer è pieno'))
  }
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  assert.deepEqual([bench.onSite(1), tab.state.failing, bench.waiting], [1, false, []])
  tries = 0
  const back = bench.server.trouble({ offline: true })
  await tab.saves.copy(play, copyAt(2))
  await bench.until('l’avviso', () => tab.state.failing)
  assert.equal(tries, 2, 'ci prova due volte, e basta')
  // il browser torna a scrivere: ciò che teneva solo la pagina va al suo posto con la copia dopo
  bench.disk.edit = edit
  await tab.saves.copy(play, copyAt(3))
  assert.deepEqual([bench.waiting, tab.state.failing], [[3], false])
  back()
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.waiting, bench.onSite(1)], [[], 3])
})

test('i salvataggi: un browser che non risponde si aspetta 5 secondi, due volte', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  bench.disk.edit = () => new Promise(() => {})
  let kept = ''
  const copy = tab.saves.copy(play, copyAt(2)).then((how) => { kept = how })
  await bench.pass(5)
  await bench.pass(4)
  assert.equal(kept, '')
  await bench.pass(1)
  await copy
  assert.equal(kept, 'kept')
  await bench.saved(tab)
  assert.equal(bench.onSite(1), 2)
})

test('i salvataggi: a mano si salva in uno slot con il suo nome e la sua immagine, e lo slot 1 va avanti per conto suo', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  assert.equal(await tab.saves.copy(play, copyAt(5, { picture: PICTURE }), { slot: 2, name: 'Prima del nuovo piano', saw: null }), 'kept')
  await bench.saved(tab)
  const [first, second, third] = tab.view.slots
  assert.deepEqual([first?.name, second?.name, second?.summary.main, second?.picture, third], [null, 'Prima del nuovo piano', 5, true, null])
  assert.equal(second?.base, first?.save, 'dice da quale copia dello slot 1 viene')
  assert.deepEqual(await tab.saves.picture(2, second?.save ?? ''), PICTURE)
  await tab.saves.copy(play, copyAt(6))
  await bench.saved(tab)
  assert.deepEqual(bench.inSlots, [6, 5, null])
  assert.equal(tab.view.last, 1)
})

test('i salvataggi: un’immagine che il sito non prenderebbe non ferma la copia, che parte senza', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1), heavy = (weight: number): typeof PICTURE => { const picture = new Uint8Array(weight); picture.set(PICTURE); return picture }
  // 40 kB ci stanno; un byte di più, o un PNG, no
  const cases: [picture: typeof PICTURE, taken: boolean][] = [[heavy(40_960), true], [heavy(40_961), false], [Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 1), false]]
  for (const [i, [picture, taken]] of cases.entries()) {
    assert.equal(await tab.saves.copy(play, copyAt(i + 2, { picture })), 'kept')
    await bench.saved(tab)
    assert.deepEqual([bench.onSite(1), tab.view.slots[0]?.picture], [i + 2, taken])
  }
  assert.deepEqual(bench.reports, [40_961, 5].map((weight) => `Error: salvataggi: il sito non prenderebbe questa immagine, di ${weight} byte`))
})

test('i salvataggi: chiudendo la pagina la copia arriva dritta dalle regole; finché non arriva non fa aspettare nessuno', async (t) => {
  const bench = new Bench(t), tab = bench.open(), never = new MessageChannel(), { port1, port2 } = new MessageChannel()
  await tab.saves.look()
  const play = await bench.begin(tab, 1), lost = tab.saves.copyFrom(play, never.port2, null), last = tab.saves.copyFrom(play, port2, PICTURE)
  // il giocatore è rimasto sulla pagina, e le copie di sempre vanno avanti
  assert.equal(await tab.saves.copy(play, copyAt(2)), 'kept')
  await bench.saved(tab)
  assert.equal(bench.onSite(1), 2)
  const { bytes, summary } = copyAt(3)
  port1.postMessage({ bytes, summary }, [bytes.buffer])
  assert.equal(await last, 'kept')
  assert.deepEqual([tab.view.slots[0]?.summary.main, tab.view.slots[0]?.savedAt], [3, null], 'è al sicuro qui prima di partire')
  await bench.saved(tab)
  assert.deepEqual([bench.onSite(1), tab.view.slots[0]?.picture], [3, true])
  // le regole si sono fermate prima di fare l'altra: chi l'aspettava lo sa quando i salvataggi si chiudono
  tab.close()
  await assert.rejects(lost, /sono stati chiusi/)
  never.port1.close()
})

test('i salvataggi: una copia arrivata dritta dalle regole aspetta quella di prima, che si sta ancora comprimendo', async (t) => {
  const bench = new Bench(t), tab = bench.open(), { pack } = bench.files, { port1, port2 } = new MessageChannel()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  let done: () => void = () => {}
  const slow = new Promise<void>((next) => { done = next })
  bench.files.pack = async (text) => {
    if (mainOf(text) === 2) await slow
    return pack(text)
  }
  const before = tab.saves.copy(play, copyAt(2)), last = tab.saves.copyFrom(play, port2, null), { bytes, summary } = copyAt(3)
  port1.postMessage({ bytes, summary }, [bytes.buffer])
  await bench.breathe()
  done()
  assert.deepEqual(await Promise.all([before, last]), ['kept', 'kept'])
  await bench.saved(tab)
  assert.deepEqual([tab.view.slots[0]?.summary.main, bench.onSite(1)], [3, 3])
})

test('i salvataggi: a mano si sostituisce solo la copia che la conferma ha mostrato', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(2)
  await tab.saves.look()
  const play = await bench.begin(tab, 1), seen = tab.view.slots[1]?.save ?? null
  // mentre la conferma è aperta un altro computer salva lì, e la pagina rilegge gli slot
  bench.other.saves(2)
  await tab.saves.look()
  assert.equal(await bench.byHand(tab, play, 2, { slot: 2, saw: seen }), 'changed')
  await bench.pass(60)
  assert.deepEqual([bench.waiting, bench.onSite(2)], [[], 24], 'non è partito niente')
  assert.equal(await bench.byHand(tab, play, 2, { slot: 2 }), 'kept')
  await bench.saved(tab)
  assert.equal(bench.onSite(2), 2)
})

test('i salvataggi: salvando a mano dove una copia aspetta ancora si sostituisce quella, e il sito ne riceve una sola', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(3)
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  const back = bench.server.trouble({ on: 'PUT', offline: true })
  await bench.byHand(tab, play, 2, { slot: 3 })
  assert.deepEqual([tab.view.slots[2]?.summary.main, tab.view.slots[2]?.savedAt], [2, null], 'si vede quella che aspetta')
  await bench.byHand(tab, play, 4, { slot: 3 })
  assert.deepEqual(bench.waiting, [4])
  back()
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, tab.view.asking], [[1, null, 4], []])
})

test('i salvataggi: «Continua» riapre ciò che è stato salvato per ultimo, anche se aspetta tutto', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.trouble({ on: 'PUT', offline: true })
  const play = await bench.begin(tab, 1)
  await bench.pass(1)
  await bench.byHand(tab, play, 2, { slot: 3 })
  assert.equal(tab.view.last, 3)
  await bench.pass(1)
  await tab.saves.copy(play, copyAt(3))
  assert.deepEqual([tab.view.last, bench.waiting], [1, [2, 3]])
})

test('i salvataggi: una partita chiusa non fa più copie, e le sue partono lo stesso', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  bench.server.trouble({ on: 'PUT', there: 3_000, times: 1 })
  const play = await bench.begin(tab, 1)
  tab.saves.leave(play)
  assert.equal(await tab.saves.copy(play, copyAt(2)), 'left')
  await bench.pass(3)
  await bench.saved(tab)
  assert.deepEqual([bench.waiting, bench.inSlots], [[], [1, null, null]])
})

test('i salvataggi: ciò che arriva al sito si riapre identico, byte per byte', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  await bench.begin(tab, 41)
  await bench.saved(tab)
  const again = bench.open()
  await again.saves.look()
  const opening = await again.saves.open(1, again.view.slots[0]?.save ?? '', null, undefined, true)
  assert.ok(opening.is === 'ready' && opening.saved)
  assert.deepEqual(opening.saved, copyAt(41).bytes)
  assert.equal(mainOf(opening.saved), 41)
})
