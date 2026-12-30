// Gli esempi del capitolo 1 sulle copie salvate, con i momenti e i saldi dei documenti riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import type { FreshCopy } from '@/save/client'
import { MemoryDisk } from '@/save/memory-disk'
import { VIA_ROMA } from '@/stand-in/server'
import { saves } from '@/text'
import { copyIn, factsOf, lostBy } from '@/ui/game-page/copies'
import { Bench, copyAt, mainOf } from './bench'

/** Una partita al giorno `day`, all'ora detta, con quel saldo. Nel banco si riconosce dal minuto del giorno. */
function moment(day: number, hour: number, minute: number, euros = 30_120): FreshCopy {
  const main = hour * 60 + minute
  return { ...copyAt(main), summary: { ...VIA_ROMA, main, now: (day - 1) * 1_440_000 + main * 1_000, balance: euros * 100 } }
}
/** La stessa, fatta su un altro computer: si può anche aprire. */
const elsewhere = ({ summary, bytes }: FreshCopy, name: string | null = null) => ({ summary, name, file: new Uint8Array(gzipSync(bytes)) })
/** Come si legge, con gli spazi normali. */
const plain = (text: string): string => text.replaceAll(/[\u00a0\u202f]/g, ' ')

test('PA-E5: tolto lo slot 1, «Continua» apre il più recente degli altri due, che non cambiano; una copia a mano si riapre senza domande anche se il computer si spegne', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  bench.other.saves(3, elsewhere(moment(12, 7, 30, 6_850), 'Apertura dei freschi'))
  await bench.pass(60)
  bench.other.saves(2, elsewhere(moment(28, 18, 0, 52_130), 'Prima del nuovo piano'))
  await bench.pass(60)
  bench.other.saves(1, elsewhere(moment(34, 11, 24, 36_480)))
  const before = await tab.saves.look()
  assert.equal(before.last, 1)
  bench.other.erases(1)
  const view = await tab.saves.look()
  assert.deepEqual([view.last, view.slots[0], view.slots[1], view.slots[2]], [2, null, before.slots[1], before.slots[2]])
  assert.deepEqual(view.slots.slice(1).map((copy) => copy && [copy.name, copy.summary.balance]), [['Prima del nuovo piano', 52_130_00], ['Apertura dei freschi', 6_850_00]])

  // si va avanti da lì, si salva a mano nello slot 2, e un attimo dopo il computer si spegne
  const play = await bench.reopen(tab, 2)
  await tab.saves.copy(play, moment(28, 18, 0, 52_130))
  await bench.saved(tab)
  await bench.pass(1)
  bench.server.trouble({ on: 'PUT', offline: true })
  assert.equal(await tab.saves.copy(play, moment(28, 19, 0, 52_000), { slot: 2, name: 'La sera', saw: tab.view.slots[1]!.save }), 'kept')
  tab.close()
  const again = bench.open(), { last, asking } = await again.saves.look()
  assert.deepEqual([last, asking], [2, []])
})

test('PA-E10: un’ora senza rete: la copia delle 19:00 resta in questo browser, e altrove c’è quella delle 17:59; se là si è salvato, si sceglie', async (t) => {
  const bench = new Bench(t), tab = bench.open()
  await tab.saves.look()
  const play = await bench.begin(tab, 17 * 60)
  await tab.saves.copy(play, moment(34, 17, 59))
  await bench.saved(tab)
  const back = bench.server.trouble({ offline: true })
  await tab.saves.copy(play, moment(34, 19, 0))
  await bench.until('«Da sincronizzare»', () => tab.state.word === 'unsynced')
  tab.saves.leave(play)                                 // «Esci lo stesso»
  tab.close()
  await bench.pass(24 * 3_600)
  // il giorno dopo il sito non risponde ancora: «Continua» riapre quella delle 19:00
  const next = bench.open(), view = await next.saves.look()
  assert.deepEqual([view.last, view.slots[0]?.summary.main], [1, 19 * 60])
  next.close()
  await bench.breathe()                                 // la richiesta che era partita finisce senza rete anche lei
  back()
  // da un altro computer si trova quella delle 17:59, e lì si gioca e si salva
  const far = bench.open(new MemoryDisk())
  assert.equal((await far.saves.look()).slots[0]?.summary.main, 17 * 60 + 59)
  const there = await bench.reopen(far, 1)
  await far.saves.copy(there, moment(34, 18, 30))
  await bench.saved(far)
  far.saves.leave(there)
  far.close()
  await bench.pass(200)
  // tornando al primo si vedono tutte e due; quella delle 19:00 si conserva nello slot 2
  const home = bench.open()
  await home.saves.look()
  await bench.until('la domanda', () => home.view.asking.length > 0)
  const [{ copy, there: site }] = home.view.asking
  assert.deepEqual([copy.summary.main, site?.summary.main], [19 * 60, 18 * 60 + 30])
  assert.equal(await home.saves.choose(copy.save, site!.save, { keepIn: { slot: 2, saw: null } }), 'done')
  await bench.until('la copia conservata', () => bench.waiting.length === 0)
  assert.deepEqual(bench.inSlots, [18 * 60 + 30, 19 * 60, null])
  // caricandola si chiede che cosa fare di quella dello slot 1
  assert.equal(lostBy(home.view, copyIn(home.view, 2))?.save, site!.save)
  assert.equal((await home.saves.open(2, home.view.slots[1]!.save, null)).is, 'changed')
})

test('PA-E11, SC-E10: si salva alle 11:22 nello slot 2, si prova fino alle 15:00 e si torna indietro con una domanda sola; lo slot 2 resta com’era', async (t) => {
  const bench = new Bench(t), tab = bench.open(), { words, buttons } = saves.it.room
  await tab.saves.look()
  const play = await bench.begin(tab, 11 * 60)
  assert.equal(await tab.saves.copy(play, moment(34, 11, 22, 36_200), { slot: 2, name: null, saw: null }), 'kept')
  await tab.saves.copy(play, moment(34, 15, 0, 30_120))
  await bench.saved(tab)
  // va avanti solo lo slot 1
  assert.deepEqual(bench.inSlots, [15 * 60, 11 * 60 + 22, null])
  const wanted = copyIn(tab.view, 2)!, lost = lostBy(tab.view, wanted)!
  assert.equal(plain(`${words.back(wanted.summary)} ${words.lost(factsOf(lost))}`), 'Torni al giorno 34, sabato 11:22. Si perde Via Roma, giorno 34, sabato 15:00, 30.120 €.')
  assert.equal(plain(buttons.goBack(wanted.summary)), 'Torna al giorno 34, 11:22')
  assert.equal((await tab.saves.open(2, wanted.save, null)).is, 'changed', 'senza la risposta non si apre')
  assert.deepEqual(bench.inSlots, [15 * 60, 11 * 60 + 22, null], '«Annulla»: non è cambiato niente')

  tab.saves.leave(play)
  const opening = await tab.saves.open(2, wanted.save, { saw: lost.save, keepIn: null })
  assert.ok(opening.is === 'ready')
  assert.equal(mainOf(opening.saved), 11 * 60 + 22)
  // la prima copia nasce subito: anche chiudendo adesso il browser «Continua» riapre quella delle 11:22
  await tab.saves.copy(opening.play, moment(34, 11, 22, 36_200))
  tab.close()
  const again = bench.open(), view = await again.saves.look()
  assert.deepEqual([view.last, view.slots[0]?.summary.main, view.slots[0]?.summary.balance, view.asking], [1, 11 * 60 + 22, 36_200_00, []])
  assert.equal(view.slots[1]?.save, wanted.save)
})
