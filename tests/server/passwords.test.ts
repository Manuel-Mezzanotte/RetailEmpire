// Come si conserva una password, e quante se ne calcolano insieme (docs/tecnica/salvataggi.md, 7). I numeri sono riscritti a mano.
import assert from 'node:assert/strict'
import { scryptSync } from 'node:crypto'
import { test } from 'node:test'
import { setImmediate as breathe } from 'node:timers/promises'
import { createPasswords, createQueue } from '../../src/server/account/passwords'

const { hash, verify } = createPasswords()

test('salvataggi, 7: di una password si conserva il risultato di scrypt con N = 2¹⁵, r = 8 e p = 3, e i numeri accanto', async () => {
  const [first, second] = await Promise.all([hash('tre pesci rossi'), hash('tre pesci rossi')])
  const [, ln, r, p, salt, key] = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([\w-]{22})\$([\w-]{43})$/.exec(first) ?? []
  assert.deepEqual([ln, r, p], ['15', '8', '3'])
  const again = scryptSync('tre pesci rossi', Buffer.from(salt, 'base64url'), 32, { N: 32_768, r: 8, p: 3, maxmem: 2 ** 26 })
  assert.equal(key, again.toString('base64url'))
  assert.notEqual(first, second, 'due password uguali non devono riconoscersi')
})

test('PA-04: la password si confronta per intero, spazi e maiuscole compresi', async () => {
  const stored = await hash(' Tre pesci  rossi💥 ')
  assert.equal(await verify({ hash: stored, password: ' Tre pesci  rossi💥 ' }), true)
  for (const password of ['Tre pesci  rossi💥', ' tre pesci  rossi💥 ', ' Tre pesci rossi💥 ', '']) assert.equal(await verify({ hash: stored, password }), false, password)
})

test('una lettera accentata è la stessa, anche se un’altra tastiera la scrive in due pezzi', async () => {
  assert.notEqual('perché', 'perche\u0301')
  assert.equal(await verify({ hash: await hash('perché'), password: 'perche\u0301' }), true)
})

test('una password conservata con altri numeri si legge ancora, e un testo che non si conosce ferma tutto', async () => {
  const salt = Buffer.from('sale delle prove'), key = scryptSync('vecchia', salt, 32, { N: 1_024, r: 8, p: 1 })
  assert.equal(await verify({ hash: `$scrypt$ln=10,r=8,p=1$${salt.toString('base64url')}$${key.toString('base64url')}`, password: 'vecchia' }), true)
  for (const hash of ['', 'vecchia', '$scrypt$ln=10,r=8,p=1$abc', '$argon2id$v=19$m=19456,t=2,p=1$abc$def']) await assert.rejects(verify({ hash, password: 'vecchia' }), /in un modo che non si conosce/, hash)
})

test('salvataggi, 7: al massimo quattro calcoli insieme; gli altri aspettano in fila, e se la fila è piena si dice subito di no', async () => {
  const inTurn = createQueue(4, 3), started: number[] = [], finish: (() => void)[] = []
  const work = (n: number) => inTurn(() => { started.push(n); return new Promise<number>((resolve, reject) => finish.push(() => (n === 2 ? reject(new Error('rotto')) : resolve(n)))) })
  const works = [1, 2, 3, 4, 5, 6, 7].map(work), ends = Promise.allSettled(works)
  await breathe()
  assert.deepEqual(started, [1, 2, 3, 4])
  await assert.rejects(work(8), { refusal: { code: 'BUSY' }, retryAfter: 2 })
  // chi finisce, anche male, lascia il posto al primo della fila
  finish[1]()
  await breathe()
  assert.deepEqual(started, [1, 2, 3, 4, 5])
  finish[0]()
  finish[2]()
  await breathe()
  assert.deepEqual(started, [1, 2, 3, 4, 5, 6, 7])
  for (const end of finish.splice(3)) end()
  assert.deepEqual((await ends).map((end) => (end.status === 'fulfilled' ? end.value : 'rotto')), [1, 'rotto', 3, 4, 5, 6, 7])
  // finiti tutti, i posti sono di nuovo quattro
  const after = [11, 12, 13, 14, 15].map(work)
  await breathe()
  assert.deepEqual(started.slice(7), [11, 12, 13, 14])
  while (finish.length > 0) { finish.shift()?.(); await breathe() }
  assert.deepEqual(await Promise.all(after), [11, 12, 13, 14, 15])
})
