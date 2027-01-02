// Dopo troppi errori il sito dice i secondi e la pagina scrive i minuti (PA-08). Nel gioco costruito si vede solo il primo messaggio, con i
// quindici minuti ancora interi: qui ci sono tutti gli altri.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entry } from '../../../src/text'
import { signIn } from '../../../src/ui/entry/requests'

test('PA-08: i minuti da aspettare si arrotondano sempre in su: chi torna quando dice la frase trova la porta aperta', async (t) => {
  let seconds = 0
  t.mock.method(globalThis, 'fetch', () => Promise.resolve(Response.json({ error: { code: 'TOO_MANY_REQUESTS' } }, { status: 429, headers: { 'retry-after': String(seconds) } })))
  const read = async (left: number): Promise<string[]> => {
    seconds = left
    const answer = await signIn({ who: 'marta', password: 'sbagliata' })(new AbortController().signal)
    assert.ok('refused' in answer && answer.refused !== 'wrong')
    const { refused } = answer
    return (['it', 'en'] as const).map((language) => entry[language].account.refusals.tooManyAttempts(refused).replace('\u00a0', ' '))
  }
  assert.deepEqual(await read(900), ['Troppi tentativi. Riprova tra 15 minuti.', 'Too many attempts. Try again in 15 minutes.'])
  assert.deepEqual(await read(841), ['Troppi tentativi. Riprova tra 15 minuti.', 'Too many attempts. Try again in 15 minutes.'])
  assert.deepEqual(await read(840), ['Troppi tentativi. Riprova tra 14 minuti.', 'Too many attempts. Try again in 14 minutes.'])
  assert.deepEqual(await read(61), ['Troppi tentativi. Riprova tra 2 minuti.', 'Too many attempts. Try again in 2 minutes.'])
  assert.deepEqual(await read(60), ['Troppi tentativi. Riprova tra 1 minuto.', 'Too many attempts. Try again in 1 minute.'])
  assert.deepEqual(await read(1), ['Troppi tentativi. Riprova tra 1 minuto.', 'Too many attempts. Try again in 1 minute.'])
})
