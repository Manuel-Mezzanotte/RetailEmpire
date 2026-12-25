// Le intestazioni di sicurezza (docs/TECNICA.md, 7). Se ne sparisce una il gioco funziona lo stesso, e non se ne accorge nessuno:
// i valori sono riscritti qui a mano. Come arrivano al browser lo guarda headers.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contentSecurityPolicy, createNonce, headerRules } from '../../src/server/security-headers'

const NONCE = 'b7KiVnYxLVDL/YWzZoPGGA=='
/** Una regola divisa: `script-src 'self' blob:` è { 'script-src': ["'self'", 'blob:'] }. */
const split = (policy: string) =>
  Object.fromEntries(policy.split(';').map((rule) => rule.trim().split(/\s+/)).map(([name, ...values]) => [name, values]))
const headersOf = (source: string, devPages = false) =>
  Object.fromEntries(headerRules({ devPages }).filter((rule) => rule.source === source).flatMap(({ headers }) => headers.map(({ key, value }) => [key.toLowerCase(), value])))

test('TECNICA 7: nella pagina entra solo ciò che viene dal sito, e uno script parte solo con il codice della pagina', () => {
  assert.deepEqual(split(contentSecurityPolicy(false, NONCE)), {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${NONCE}'`, "'strict-dynamic'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  })
})

test('solo in sviluppo la pagina può usare `eval` e un WebSocket: servono a Next per ricaricarla', () => {
  const online = split(contentSecurityPolicy(false, NONCE)), development = split(contentSecurityPolicy(true, NONCE))
  const added = Object.entries(development).flatMap(([name, values]) => values.filter((value) => !online[name].includes(value)).map((value) => `${name} ${value}`))
  assert.deepEqual(added, ["script-src 'unsafe-eval'", 'connect-src ws:'])
  assert.deepEqual(Object.keys(development), Object.keys(online))
})

test('un codice con dentro altro non arriva nella regola: ne aggiungerebbe una', () => {
  for (const wrong of ['', 'corto', `${NONCE}' 'unsafe-inline`, `${NONCE}; script-src *`, `${NONCE}\n`, ` ${NONCE}`, `${NONCE}=`, 'più-lungo-di-sedici-lettere']) {
    assert.throws(() => contentSecurityPolicy(false, wrong), JSON.stringify(wrong))
  }
})

test('ogni pagina ha un codice nuovo, di 16 byte a caso', () => {
  const made = Array.from({ length: 1_000 }, createNonce)
  assert.equal(new Set(made).size, 1_000)
  for (const nonce of made) {
    assert.equal(Buffer.from(nonce, 'base64').length, 16)
    contentSecurityPolicy(false, nonce)
  }
})

test('TECNICA 7: ogni risposta ha le intestazioni comuni, e il gioco non si mette dentro la pagina di un altro sito', () => {
  assert.deepEqual(headersOf('/:path*'), {
    'x-frame-options': 'DENY',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    'strict-transport-security': 'max-age=31536000',
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-resource-policy': 'same-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'x-robots-tag': 'noindex, nofollow',
  })
})

test('da un indirizzo di dati o di modelli non parte niente: lì la regola chiude tutto', () => {
  for (const source of ['/api/:path*', '/models/:path*']) {
    assert.deepEqual(split(headersOf(source)['content-security-policy']), {
      'default-src': ["'none'"], 'frame-ancestors': ["'none'"], 'base-uri': ["'none'"], 'form-action': ["'none'"],
    }, source)
  }
  // la regola delle pagine cambia a ogni richiesta e la mette src/proxy.ts: qui due regole varrebbero insieme
  assert.equal(headersOf('/:path*')['content-security-policy'], undefined)
})

test('TECNICA 12: gli orologi precisi li ha solo la scena di carico, e solo dove ci sono le pagine di sviluppo', () => {
  const precise = (devPages: boolean) =>
    headerRules({ devPages }).filter(({ headers }) => headers.some(({ key }) => key === 'Cross-Origin-Embedder-Policy')).map(({ source }) => source)
  assert.deepEqual(precise(false), [])
  assert.deepEqual(precise(true), ['/dev/load-test', '/_next/static/:path*'])
})
