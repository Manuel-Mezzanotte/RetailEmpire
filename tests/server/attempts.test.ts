// Il conto dei tentativi sbagliati, con un orologio che si sposta a mano (PA-08; docs/tecnica/salvataggi.md, 7).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Attempt, createAttempts, networkOf, type Who } from '../../src/server/account/attempts'

const MINUTE = 60_000, HOUR = 60 * MINUTE
/** Un conto nuovo. `wrong` fa un tentativo sbagliato e dice quanto si deve aspettare: 0 se ha potuto provare. */
function counting() {
  const clock = { now: 1_000 }, attempts = createAttempts(() => clock.now)
  const begin = (who: Who): Attempt => {
    const begun = attempts.begin(who)
    if ('wait' in begun) throw new Error(`si deve aspettare ${begun.wait}`)
    return begun
  }
  const wrong = (who: Who): number => { const begun = attempts.begin(who); return 'wait' in begun ? begun.wait : 0 }
  return { clock, begin, wrong, many: (times: number, who: Who) => Array.from({ length: times }, () => wrong(who)).filter(Boolean).length }
}
let addresses = 0
/** Ogni volta da un indirizzo diverso. */
const named = (name: string): Who => ({ name, address: `casa ${addresses++}` })

test('PA-08: dieci di fila, poi un quarto d’ora vero; chi prova mentre aspetta non allunga l’attesa, e dopo si riparte da zero', () => {
  const { clock, wrong, many } = counting()
  assert.equal(many(10, named('marta')), 0)
  assert.equal(wrong(named('marta')), 900)
  assert.equal(wrong(named('luca')), 0)
  clock.now += 10 * MINUTE
  assert.equal(many(20, named('marta')), 20)
  assert.equal(wrong(named('marta')), 300)
  clock.now += 5 * MINUTE - 1
  assert.equal(wrong(named('marta')), 1)
  clock.now += 1
  assert.equal(many(10, named('marta')), 0)
  assert.equal(wrong(named('marta')), 900)
})

test('PA-08: «di fila» finisce con un accesso riuscito, e gli errori di ieri non contano più', () => {
  const { clock, begin, wrong, many } = counting()
  many(9, named('marta'))
  begin(named('marta')).right()
  assert.equal(many(10, named('marta')), 0)
  assert.equal(wrong(named('marta')), 900)

  many(9, named('luca'))
  clock.now += 24 * HOUR
  assert.equal(many(10, named('luca')), 0)
  assert.equal(wrong(named('luca')), 900)
})

test('PA-08: per un indirizzo contano gli errori dell’ultima ora, e un accesso riuscito non cancella gli altri', () => {
  const { clock, begin, wrong } = counting()
  const from = (name: string): Who => ({ name, address: '192.0.2.1' })
  for (let i = 0; i < 25; i++) assert.equal(wrong(from(`a${i}`)), 0)
  clock.now += 30 * MINUTE
  for (let i = 0; i < 24; i++) assert.equal(wrong(from(`b${i}`)), 0)
  // il cinquantesimo è giusto: si toglie solo lui
  begin(from('marta')).right()
  // i primi venticinque hanno più di un'ora
  clock.now += 30 * MINUTE
  for (let i = 0; i < 26; i++) assert.equal(wrong(from(`c${i}`)), 0, String(i))
  assert.equal(wrong(from('marta')), 900)
  assert.equal(wrong({ name: 'marta', address: '192.0.2.2' }), 0)
})

test('PA-08: i tentativi partiti insieme contano da subito', () => {
  const { begin, wrong } = counting()
  const together = Array.from({ length: 10 }, () => begin(named('marta')))
  assert.equal(wrong(named('marta')), 900)
  // se il sito non ha saputo rispondere a uno, è come se non ci fosse stato
  together[3].undo()
  assert.equal(wrong(named('marta')), 0)
  assert.equal(wrong(named('marta')), 900)
})

test('PA-08: un browser in cui si è già entrati conta per conto suo', () => {
  const { wrong, many } = counting()
  many(11, { name: 'marta', address: '192.0.2.1' })
  assert.equal(many(10, { knownBrowser: 'marta casa' }), 0)
  assert.equal(wrong({ knownBrowser: 'marta casa' }), 900)
  assert.equal(wrong({ knownBrowser: 'marta ufficio' }), 0)
})

test('i nomi tenuti a mente sono al massimo diecimila, e chi sta aspettando non si dimentica', () => {
  const { wrong, many } = counting()
  many(10, named('marta'))
  many(9, named('luca'))
  for (let i = 0; i < 10_000; i++) wrong(named(`altro ${i}`))
  assert.equal(wrong(named('marta')), 900)
  assert.equal(many(10, named('luca')), 0, 'il conto di Luca era il più vecchio: si è perso')
})

test('salvataggi, 7: di un indirizzo IPv6 conta la prima metà', () => {
  const same = ['2001:db8:1:2::1', '2001:DB8:1:2:ffff:ffff:ffff:ffff', '2001:0db8:0001:0002::', '2001:db8:1:2:0:0:0:9']
  assert.deepEqual([...new Set(same.map(networkOf))], ['2001:db8:1:2'])
  assert.deepEqual(['2001:db8:1:3::1', '2001:db8::1', '::1', '192.0.2.1', '192.0.2.2', null, ''].map(networkOf), ['2001:db8:1:3', '2001:db8:0:0', '0:0:0:0', '192.0.2.1', '192.0.2.2', 'unknown', 'unknown'])
})
