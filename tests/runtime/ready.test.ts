import assert from 'node:assert/strict'
import { test } from 'node:test'
import { check, createGame, fingerprint } from '../../src/rules'
import { openReady, READY, replay } from '../../src/ready'
import { go, START } from './node-rules'

test('ogni partita pronta si rifà fino in fondo, con i conti che tornano, e viene sempre uguale', () => {
  assert.equal(new Set(READY.map(({ name }) => name)).size, READY.length, 'due hanno lo stesso nome')
  for (const { name } of READY) {
    assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'il nome va nell’indirizzo della pagina')
    const state = openReady(name)
    assert.deepEqual(check(state), [], name)
    assert.equal(fingerprint(openReady(name)), fingerprint(state), name)
  }
  assert.throws(() => openReady('che-non-c-e'), /non c'è/)
})

test('la partita pronta «first-day» è il primo minuto di PA-28: giorno 1, 07:00, negozio vuoto', () => {
  const { now, people, furniture, orders, history } = openReady('first-day')
  assert.equal(now, 420_000)
  assert.equal(people.length, 1)
  assert.deepEqual([...new Set(furniture.map(({ model }) => model))], ['sidewalk', 'parking-space'], 'solo ciò che è del lotto')
  assert.deepEqual([orders.length, history.goods.length], [0, 0])
})

test('una mossa che non si può più fare dice quale, invece di dare un’altra partita', () => {
  const moves = [{ at: 421_000, command: go(5, 5) }, { at: 422_000, command: { do: 'owner.go', to: { col: 60, row: 77, floor: 3 } } as const }]
  assert.throws(() => replay(createGame(START), moves), /la mossa 2, «owner\.go» a 422000, non si può più fare/)
})
