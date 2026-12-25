import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readSettings } from '../../src/server/account/settings'

const GOOD = { BETTER_AUTH_SECRET: 'x'.repeat(32), BETTER_AUTH_URL: 'https://gioco.example.com', COOKIE_PREFIX: 'gioco-prova' }

test('salvataggi, 7: il sito non parte senza un segreto lungo, il suo indirizzo e il nome dei cookie', () => {
  assert.deepEqual(readSettings(GOOD), { secret: GOOD.BETTER_AUTH_SECRET, origin: 'https://gioco.example.com', https: true, cookies: '__Host-gioco-prova' })
  assert.deepEqual(readSettings({ ...GOOD, BETTER_AUTH_URL: 'http://localhost:3011/' }), { secret: GOOD.BETTER_AUTH_SECRET, origin: 'http://localhost:3011', https: false, cookies: 'gioco-prova' })
  for (const secret of [undefined, '', 'x'.repeat(31), 'replace_with_random_auth_secret_now']) assert.throws(() => readSettings({ ...GOOD, BETTER_AUTH_SECRET: secret }), /^Error: BETTER_AUTH_SECRET/)
  for (const prefix of [undefined, '', 'Gioco', 'gioco prova', '9gioco', 'a=b;']) assert.throws(() => readSettings({ ...GOOD, COOKIE_PREFIX: prefix }), /^Error: COOKIE_PREFIX/)
  // senza HTTPS la password viaggerebbe in chiaro
  for (const url of [undefined, '', 'gioco.example.com', 'http://gioco.example.com', 'http://localhost.example.com', 'https://gioco.example.com/menu', 'https://a:b@gioco.example.com', 'ftp://localhost']) {
    assert.throws(() => readSettings({ ...GOOD, BETTER_AUTH_URL: url }), /^Error: BETTER_AUTH_URL/, url)
  }
})

test('salvataggi, 7: se le impostazioni non vanno, l’errore non le mostra', () => {
  for (const broken of [{ BETTER_AUTH_SECRET: 'segreto corto' }, { COOKIE_PREFIX: 'Nome Strano' }, { BETTER_AUTH_URL: 'https://utente:parola@gioco.example.com' }]) {
    assert.throws(() => readSettings({ ...GOOD, ...broken }), (error: Error) => !/segreto corto|Nome Strano|parola/.test(error.message))
  }
})
