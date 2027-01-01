// Che cosa si fa con la risposta del sito: le righe della tabella di docs/tecnica/salvataggi.md, 4, una per una. E le finestre dello
// stesso browser, che vedono le stesse copie.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { MemoryDisk } from '@/save/memory-disk'
import type { PlainRefusal } from '@/shared/saves'
import { Bench, code, copyAt, type Tab } from './bench'

const OTHER = code(901)
/** Una finestra dove si gioca al minuto 1, già salvata nello slot 1. */
async function playing(t: TestContext): Promise<{ readonly bench: Bench; readonly tab: Tab; readonly play: number }> {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  return { bench, tab, play }
}
const asks = (bench: Bench, tab: Tab): Promise<void> => bench.until('una domanda', () => tab.view.asking.length === 1)

test('PA-121: slot vuoto, e quella partita il sito non l’ha mai vista: la copia parte da sola', async (t) => {
  const bench = new Bench(t), night = bench.server.site.memory, tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 1)
  await bench.saved(tab)
  // il mini PC torna alla copia della notte, quando la partita non era ancora nata
  bench.server.site.memory = night
  await tab.saves.copy(play, copyAt(2))
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.asking], [[2, null, null], [], []])
})

test('PA-121: slot eliminato da un altro computer: si chiede, e «Rimettila lì» la rimanda', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.other.erases(1)
  await tab.saves.copy(play, copyAt(2))
  await asks(bench, tab)
  const [{ slot, copy, there }] = tab.view.asking
  assert.deepEqual([slot, copy.summary.main, there, tab.state.word, bench.inSlots], [1, 2, null, 'unsynced', [null, null, null]])
  // finché non si sceglie non riprova da sola
  const before = bench.asked.length
  await bench.pass(120)
  assert.equal(bench.asked.length, before)
  assert.equal(await tab.saves.choose(copy.save, null, 'back'), 'done')
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.asking], [[2, null, null], [], []])
})

test('PA-121: slot eliminato: lasciandola perdere se ne va, e non torna', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.other.erases(1)
  await tab.saves.copy(play, copyAt(2))
  await asks(bench, tab)
  assert.equal(await tab.saves.choose(tab.view.asking[0].copy.save, null, 'drop'), 'done')
  tab.saves.leave(play)
  await bench.pass(120)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.slots[0], tab.view.last], [[null, null, null], [], null, null])
})

test('PA-108, PA-109: nello slot c’è la copia di un altro computer: si vedono tutte e due, e niente si perde finché non si sceglie', async (t) => {
  const { bench, tab, play } = await playing(t)
  await bench.byHand(tab, play, 1, { slot: 3, name: 'Piano A' })
  await bench.saved(tab)
  const other = bench.other.saves(1)
  await tab.saves.copy(play, copyAt(2))
  await asks(bench, tab)
  const [{ slot, copy, there, lost }] = tab.view.asking
  assert.deepEqual([slot, copy.summary.main, there?.save, there?.summary.shop], [1, 2, other, 'Via Roma'])
  assert.deepEqual([lost[2], lost[3]?.name], [null, 'Piano A'], 'accanto a ogni scelta si legge quale copia si perde')
  // conservandola nello slot 3 si perde solo quella copia, e solo se è ancora lei
  assert.equal(await tab.saves.choose(copy.save, other, { keepIn: { slot: 3, saw: code(1) } }), 'changed')
  assert.equal(await tab.saves.choose(copy.save, code(1), 'drop'), 'changed', 'sul sito c’è un’altra copia da quella mostrata')
  assert.deepEqual(bench.waiting, [2])
  assert.equal(await tab.saves.choose(copy.save, other, { keepIn: { slot: 3, saw: lost[3]?.save ?? null } }), 'done')
  await bench.until('la copia conservata', () => bench.waiting.length === 0)
  assert.deepEqual([bench.inSlots, tab.view.asking, tab.view.slots[2]?.base], [[24, null, 2], [], copy.save])
})

test('PA-108: rileggendo gli slot si riprova, e se intanto la domanda è passata non si chiede più', async (t) => {
  const { bench, tab, play } = await playing(t), before = bench.server.site.memory, other = bench.other.saves(1)
  await tab.saves.copy(play, copyAt(2))
  await asks(bench, tab)
  assert.equal(tab.view.asking[0].there?.save, other)
  bench.server.site.memory = before
  await tab.saves.look()
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.asking], [[2, null, null], [], []])
})

test('PA-108: chi preferisce la copia del sito toglie solo la sua', async (t) => {
  const { bench, tab, play } = await playing(t), other = bench.other.saves(1)
  await tab.saves.copy(play, copyAt(2))
  await asks(bench, tab)
  assert.equal(await tab.saves.choose(tab.view.asking[0].copy.save, other, 'drop'), 'done')
  assert.deepEqual([bench.waiting, bench.inSlots, tab.view.slots[0]?.save], [[], [24, null, null], other])
})

test('le risposte del sito: una copia già arrivata non aspetta più, anche se intanto lì ce n’è un’altra', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.trouble({ on: 'PUT', lost: 'answer', times: 1 })
  await tab.saves.copy(play, copyAt(2))
  await bench.until('la copia sul sito', () => bench.onSite(1) === 2)
  const mine = tab.view.slots[0]?.save, other = bench.other.saves(1)
  await bench.pass(60)
  await bench.pass(30)
  await bench.until('la risposta', () => bench.waiting.length === 0)
  assert.notEqual(tab.view.slots[0]?.save, mine, 'nello slot la sua non c’è più')
  await tab.saves.look()
  assert.deepEqual([bench.inSlots, tab.view.slots[0]?.save, tab.view.asking], [[24, null, null], other, []])
  // la copia dopo non può prendere il posto di quella dell'altro: si chiede
  await tab.saves.copy(play, copyAt(3))
  await asks(bench, tab)
  assert.deepEqual([bench.onSite(1), tab.view.asking[0].there?.save], [24, other])
})

test('le risposte del sito: se la partita conservata è andata persa con la copia della notte, l’unica rimasta non si copre', async (t) => {
  const { bench, tab, play } = await playing(t), night = bench.server.site.memory
  tab.saves.leave(play)
  const saw = tab.view.slots[0]?.save ?? '', opening = await tab.saves.begin(OTHER, { saw, keepIn: { slot: 2, saw: null } })
  assert.ok(opening.is === 'ready')
  bench.server.site.memory = night
  await tab.saves.copy(opening.play, copyAt(0, { game: OTHER }))
  await asks(bench, tab)
  assert.deepEqual([bench.inSlots, tab.view.asking[0].there?.save, bench.waiting], [[1, null, null], saw, [0]])
})

test('le risposte del sito: appena una copia della partita nuova è arrivata, dov’era conservata quella di prima non conta più', async (t) => {
  const bench = new Bench(t), empty = bench.server.site.memory, tab = bench.open()
  await tab.saves.look()
  tab.saves.leave(await bench.begin(tab, 1))
  await bench.saved(tab)
  const opening = await tab.saves.begin(OTHER, { saw: tab.view.slots[0]?.save ?? '', keepIn: { slot: 2, saw: null } })
  assert.ok(opening.is === 'ready')
  // il sito torna a una notte in cui era tutto vuoto. La prima copia della partita nuova la seconda volta arriva, ma la risposta si perde
  bench.server.site.memory = empty
  bench.server.trouble({ on: 'PUT', lost: 'answer', times: 1 })
  bench.server.trouble({ on: 'PUT', times: 1 })
  await tab.saves.copy(opening.play, copyAt(3, { game: OTHER }))
  await bench.until('la copia sul sito', () => bench.onSite(1) === 3)
  await tab.saves.copy(opening.play, copyAt(4, { game: OTHER }))
  await bench.pass(60)
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.asking], [[4, null, null], [], []])
})

test('le risposte del sito: una copia che ha già trovato una delle sue la segue, anche se poi ne nasce un’altra ancora', async (t) => {
  const bench = new Bench(t), empty = bench.server.site.memory, tab = bench.open()
  await tab.saves.look()
  tab.saves.leave(await bench.begin(tab, 1))
  await bench.saved(tab)
  const opening = await tab.saves.begin(OTHER, { saw: tab.view.slots[0]?.save ?? '', keepIn: { slot: 2, saw: null } })
  assert.ok(opening.is === 'ready')
  // come qui sopra, ma la seconda copia trova la prima e poi si perde anche lei: la terza eredita ciò che la seconda ha saputo
  bench.server.site.memory = empty
  bench.server.trouble({ on: 'PUT', lost: 'answer', times: 1 })
  bench.server.trouble({ on: 'PUT', times: 1 })
  await tab.saves.copy(opening.play, copyAt(3, { game: OTHER }))
  await bench.until('la copia sul sito', () => bench.onSite(1) === 3)
  await tab.saves.copy(opening.play, copyAt(4, { game: OTHER }))
  bench.server.trouble({ on: 'PUT', lost: 'request', times: 1 })
  bench.server.trouble({ on: 'PUT', times: 1 })
  await bench.pass(60)
  await bench.pass(30)
  await tab.saves.copy(opening.play, copyAt(5, { game: OTHER }))
  await bench.pass(60)
  await bench.pass(30)
  await bench.saved(tab)
  assert.deepEqual([bench.inSlots, bench.waiting, tab.view.asking], [[5, null, null], [], []])
})

for (const no of ['AUTH_REQUIRED', 'ACCOUNT_CHANGED', 'BUSY', 'UNAVAILABLE'] as const) {
  test(`le risposte del sito: con ${no} la copia aspetta e riprova`, async (t) => {
    const { bench, tab, play } = await playing(t)
    if (no === 'AUTH_REQUIRED') bench.server.player = null
    else if (no === 'ACCOUNT_CHANGED') bench.server.player = 'luca'
    else bench.server.trouble({ on: 'PUT', refuse: no satisfies PlainRefusal, times: 1 })
    await tab.saves.copy(play, copyAt(2))
    await bench.until('«Da sincronizzare»', () => tab.state.word === 'unsynced')
    assert.deepEqual([bench.waiting, bench.onSite(1), tab.state.failing, tab.view.asking], [[2], 1, false, []])
    bench.server.player = 'marta'
    await bench.pass(30)
    await bench.saved(tab)
    assert.deepEqual([bench.waiting, bench.onSite(1)], [[], 2])
  })
}

test('PA-120: le copie di una scheda aperta restano a lei, e quando si chiude le manda l’altra', async (t) => {
  const { bench, tab, play } = await playing(t), back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  const other = bench.open()
  await other.saves.look()
  assert.deepEqual([other.view.slots[0]?.summary.main, other.state.word], [1, 'saved'], 'l’altra vede quella del sito')
  back()
  assert.equal(await other.saves.send(), true, 'di suo non ha niente da mandare')
  await bench.breathe()
  assert.deepEqual([bench.onSite(1), bench.waiting], [1, [2]])
  tab.close()
  await other.saves.look()
  assert.equal(other.view.slots[0]?.summary.main, 2)
  await bench.saved(other)
  assert.deepEqual([bench.onSite(1), bench.waiting], [2, []])
})

test('due finestre dello stesso browser: una copia rimasta la prende la prima che la apre, e all’altra si dice che si sta giocando lì (PA-106)', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  tab.close()
  const first = bench.open(), second = bench.open()
  await Promise.all([first.saves.look(), second.saves.look()])
  const save = first.view.slots[0]?.save ?? ''
  assert.equal(second.view.slots[0]?.save, save)
  const [one, two] = await Promise.all([first.saves.open(1, save, null), second.saves.open(1, save, null)])
  assert.deepEqual([one.is, two.is].sort(), ['elsewhere', 'ready'])
})

test('due finestre dello stesso browser: ognuna tiene la sua copia dello stesso slot, e nessuna copre l’altra', async (t) => {
  const { bench, tab, play } = await playing(t), other = bench.open()
  await other.saves.look()
  // senza la regola della finestra: il sito non dice a nessuna delle due che gioca anche l'altra
  bench.server.trouble({ on: 'POST /api/play', offline: true })
  bench.server.site.leave(tab.code)
  const there = await bench.reopen(other, 1, true), back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  await bench.pass(1)
  await other.saves.copy(there, copyAt(3))
  await bench.until('i due tentativi', () => tab.state.word === 'unsynced' && other.state.word === 'unsynced')
  assert.deepEqual(bench.waiting, [2, 3])
  back()
  assert.equal(await tab.saves.send(), true)
  await bench.saved(tab)
  assert.equal(await other.saves.send(), false, 'lì c’è altro: sceglie il giocatore')
  await asks(bench, other)
  assert.deepEqual([bench.inSlots, bench.waiting, other.view.asking[0].there?.summary.main], [[2, null, null], [3], 2])
})

test('PA-102: ciò che una finestra chiusa aveva salvato a mano aspetta il menu, e intanto la partita di adesso è salvata', async (t) => {
  const { bench, tab, play } = await playing(t), back = bench.server.trouble({ on: 'PUT', offline: true })
  await bench.byHand(tab, play, 2, { slot: 3 })
  tab.close()
  const again = bench.open()
  await again.saves.look()
  const now = await bench.reopen(again, 1)
  back()
  await again.saves.copy(now, copyAt(4))
  await bench.saved(again)
  await bench.pass(60)
  assert.deepEqual([bench.inSlots, bench.waiting], [[4, null, null], [2]])
  again.saves.leave(now)
  await bench.saved(again)
  assert.deepEqual([bench.inSlots, bench.waiting], [[4, null, 2], []])
})

test('due finestre dello stesso browser: chi apre un altro slot prende il posto della copia rimasta, se ha detto di sì', async (t) => {
  const { bench, tab, play } = await playing(t)
  await bench.byHand(tab, play, 1, { slot: 2 })
  await bench.saved(tab)
  const back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  tab.close()
  const again = bench.open()
  await again.saves.look()
  const saw = again.view.slots[0]?.save ?? '', opening = await again.saves.open(2, again.view.slots[1]?.save ?? '', { saw, keepIn: null })
  assert.ok(opening.is === 'ready')
  assert.deepEqual(bench.waiting, [2])
  back()
  await again.saves.copy(opening.play, copyAt(7))
  await bench.saved(again)
  assert.deepEqual([bench.inSlots, bench.waiting], [[7, 1, null], []])
})

test('due browser: le copie di uno l’altro non le vede', async (t) => {
  const { bench, tab, play } = await playing(t), back = bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  const other = bench.open(new MemoryDisk())
  await other.saves.look()
  assert.equal(other.view.slots[0]?.summary.main, 1)
  back()
})

test('PA-120: prima del menu le copie rimaste partono una alla volta, dalla più vecchia, e si sa quali mancano ancora', async (t) => {
  const { bench, tab, play } = await playing(t), back = bench.server.trouble({ on: 'PUT', offline: true })
  await bench.byHand(tab, play, 2, { slot: 3 })
  await bench.pass(1)
  await tab.saves.copy(play, copyAt(3))
  await bench.pass(1)
  await bench.byHand(tab, play, 4, { slot: 2 })
  // prima di chiudersi prova a mandarla, e la rete non c'è
  await bench.breathe()
  tab.close()
  back()
  // ognuna ci mette due secondi: mentre ne viaggia una le altre non partono
  bench.server.trouble({ on: 'PUT', there: 1_000, back: 1_000 })
  const again = bench.open(), before = bench.asked.length, left = (): readonly number[] => again.view.waiting.map(({ summary }) => summary.main)
  await again.saves.look()
  const all = again.saves.send(), seen: unknown[] = []
  await bench.breathe()
  for (let i = 0; i < 4; i++) {
    seen.push([left(), bench.asked.slice(before + 1)])
    await bench.pass(1)
    await bench.pass(1)
  }
  const [first, second, third] = ['PUT /api/saves/3', 'PUT /api/saves/1', 'PUT /api/saves/2']
  assert.deepEqual(seen, [[[2, 3, 4], [first]], [[3, 4], [first, second]], [[4], [first, second, third]], [[], [first, second, third]]])
  assert.deepEqual([await all, bench.inSlots], [true, [3, 4, 2]])
})

test('PA-121: le copie di un account che non rientra per 90 giorni si tolgono quando ne entra un altro; un giorno prima no, e mai le sue', async (t) => {
  const { bench, tab, play } = await playing(t), days = (many: number): Promise<void> => bench.pass(many * 86_400)
  /** Uno entra, guarda che cosa c'è e se ne va. Restituisce quante copie ha trovato. */
  const comes = async (player: string): Promise<number> => {
    bench.server.player = player
    const visit = bench.open(bench.disk, player), { waiting } = await visit.saves.look()
    await bench.breathe()
    visit.close()
    return waiting.length
  }
  bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  tab.close()
  await days(89)
  assert.deepEqual([await comes('luca'), bench.waiting], [0, [2]], 'luca non la vede, e resta lì')
  // chi torna dopo cento giorni la ritrova: nessun altro è entrato intanto
  await days(11)
  assert.equal(await comes('marta'), 1)
  await days(90)
  assert.deepEqual([await comes('luca'), bench.waiting, bench.disk.files.size], [0, [], 0])
  assert.equal(await comes('marta'), 0)
})

test('PA-121: un accesso che il sito non riconosce non toglie niente, e nemmeno una scheda ancora aperta perde le sue copie', async (t) => {
  const { bench, tab, play } = await playing(t)
  bench.server.trouble({ on: 'PUT', offline: true })
  await tab.saves.copy(play, copyAt(2))
  const visit = { player: 'marta', at: Date.now() - 100 * 86_400_000 }
  bench.disk.visits.set('marta', visit)
  bench.server.player = 'luca'
  const other = bench.open(bench.disk, 'luca')
  await other.saves.look()
  await bench.breathe()
  assert.deepEqual(bench.waiting, [2], 'la scheda di marta è aperta')
  tab.close()
  // luca è uscito: la sua pagina non lo sa ancora
  bench.server.player = null
  await other.saves.look().catch(() => {})
  await bench.breathe()
  assert.deepEqual(bench.waiting, [2], 'il sito non ha riconosciuto nessuno')
  bench.server.player = 'luca'
  await other.saves.look()
  await bench.breathe()
  assert.deepEqual(bench.waiting, [])
})
