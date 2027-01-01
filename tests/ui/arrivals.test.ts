// La riga che passa sotto la campana quando arriva un avviso grave (capitolo 8, SC-129): quali avvisi dice, per quanto, e quando aspetta.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Notice, NoticeLevel } from '@/shared/notices'
import { createArrivals } from '@/ui/notices/arrivals'

const notice = (id: number, level: NoticeLevel = 'warning', since = id): Notice =>
  ({ id, code: 'stockroom.full', level, about: null, data: { crates: 3 }, since, until: null, read: false, goTo: {} })

/** Una riga da guardare: che cosa dice adesso, e se si vede. Il tempo lo fa passare la prova. */
function start(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const sounds: string[] = [], arrivals = createArrivals({ play: (name) => sounds.push(name) })
  return { ...arrivals, sounds: () => sounds.splice(0), wait: (ms: number) => t.mock.timers.tick(ms), said: () => { const line = arrivals.now(); return line && `${line.is}: ${line.notices.map(({ id }) => id).join(' ')}` } }
}

test('SC-129: un avviso che arriva si legge per cinque secondi veri, e per il primo mezzo secondo non prende clic', (t) => {
  const { hear, show, wait, said } = start(t)
  assert.equal(said(), null)
  hear([notice(1)])
  assert.equal(said(), 'waiting: 1')
  show()
  assert.equal(said(), 'new: 1')
  wait(499)
  assert.equal(said(), 'new: 1')
  wait(1)
  assert.equal(said(), 'ready: 1')
  // la campana lo ripete a ogni giro, per cinque minuti di gioco: non ricomincia
  hear([notice(1)])
  wait(4_499)
  assert.equal(said(), 'ready: 1')
  wait(1)
  assert.equal(said(), null)
  hear([notice(1)])
  assert.equal(said(), null)
})

test('SC-129: finché il puntatore è lì la riga aspetta, e i cinque secondi cominciano quando si vede', (t) => {
  const { hear, show, wait, said } = start(t)
  hear([notice(1)])
  wait(60_000)
  assert.equal(said(), 'waiting: 1')
  // intanto ne arriva un altro: si diranno insieme
  hear([notice(2), notice(1)])
  assert.equal(said(), 'waiting: 2 1')
  show()
  wait(4_999)
  assert.equal(said(), 'ready: 2 1')
  wait(1)
  assert.equal(said(), null)
})

test('SC-129: chi arriva mentre se ne legge uno aspetta la riga dopo, e chi intanto si risolve se ne va', (t) => {
  const { hear, show, wait, said } = start(t)
  hear([notice(1), notice(2)])
  show()
  wait(3_000)
  hear([notice(3, 'urgent'), notice(1), notice(2)])
  assert.equal(said(), 'ready: 1 2')
  hear([notice(3, 'urgent'), notice(2)])
  assert.equal(said(), 'ready: 2')
  wait(2_000)
  assert.equal(said(), 'waiting: 3')
  show()
  wait(1_000)
  hear([])
  assert.equal(said(), null)
  // e i tempi della riga di prima non toccano la prossima
  hear([notice(4)])
  show()
  wait(4_999)
  assert.equal(said(), 'ready: 4')
})

test('SC-126, SC-129: un avviso che torna da leggere, con un’altra ora o più grave, si dice un’altra volta', (t) => {
  const { hear, show, close, said } = start(t)
  hear([notice(1)])
  show()
  // cliccandola la riga ha finito
  close()
  assert.equal(said(), null)
  hear([notice(1, 'urgent')])
  assert.equal(said(), 'waiting: 1')
  show()
  close()
  hear([notice(1, 'urgent', 90_000)])
  assert.equal(said(), 'waiting: 1')
})

test('AS-115: «Urgente» e «Attenzione» suonano appena arrivano, ognuno una volta sola, anche se la riga ne sta dicendo un altro; «Informazione» è muta', (t) => {
  const { hear, show, close, sounds } = start(t)
  hear([notice(1), notice(2, 'info')])
  assert.deepEqual(sounds(), ['warning'])
  show()
  // la campana lo ripete a ogni giro; intanto ne arriva uno più grave, che aspetta la riga dopo
  hear([notice(3, 'urgent'), notice(1), notice(2, 'info')])
  assert.deepEqual(sounds(), ['urgent'])
  close()
  hear([notice(3, 'urgent')])
  assert.deepEqual(sounds(), [])
  // tornato da leggere, è un'altra volta nuovo
  hear([notice(1, 'warning', 90_000)])
  assert.deepEqual(sounds(), ['warning'])
})
