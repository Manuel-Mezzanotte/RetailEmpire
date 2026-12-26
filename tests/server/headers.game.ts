// Le intestazioni come arrivano dal sito costruito: qui c'è anche src/proxy.ts, che senza Next non gira. Queste prove si rifanno
// contro l'immagine (docs/TECNICA.md, 13), quindi niente pagine di sviluppo. Le regole per esteso sono in security-headers.test.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import type { ModelIndex } from '../../src/shared/models'
import { withPage } from '../setup/browser'

const models = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../public/models/index.json'), 'utf8')) as ModelIndex
const [[name, { hash }]] = Object.entries(models.files)
const MODEL = `/models/${hash}/${name}.glb`

const ask = (address: string) => {
  assert.ok(process.env.GAME_URL, 'il gioco non è acceso: npm run test:game')
  return fetch(process.env.GAME_URL + address)
}
const scriptRule = (response: Response) => /script-src ([^;]*)/.exec(response.headers.get('content-security-policy') ?? '')?.[1] ?? ''

test('TECNICA 7: ogni pagina esce con un codice nuovo, lo stesso che portano i suoi script', async () => {
  const seen = new Set<string>()
  // anche un indirizzo che non esiste è una pagina
  for (const address of ['/', '/', '/nonesiste', '/apix']) {
    const response = await ask(address), rule = scriptRule(response)
    const code = /^'self' 'nonce-([A-Za-z0-9+/=]+)' 'strict-dynamic'$/.exec(rule)?.[1]
    assert.ok(code, `${address}: «${rule}»`)
    const scripts = (await response.text()).match(/<script\b[^>]*>/g) ?? []
    assert.ok(scripts.length > 0, address)
    for (const script of scripts) assert.ok(script.includes(`nonce="${code}"`), `${address}: ${script}`)
    seen.add(code)
  }
  assert.equal(seen.size, 4, 'due pagine hanno lo stesso codice')
})

test('TECNICA 7: le intestazioni comuni ci sono dappertutto, e nessuna risposta dà un cookie', async () => {
  for (const address of ['/', '/nonesiste', '/api/health', MODEL, '/fonts/Archivo-Regular.woff2']) {
    const { headers } = await ask(address)
    assert.equal(headers.get('x-frame-options'), 'DENY', address)
    assert.equal(headers.get('x-content-type-options'), 'nosniff', address)
    assert.equal(headers.get('cross-origin-embedder-policy'), null, address)
    assert.equal(headers.get('x-powered-by'), null, address)
    assert.equal(headers.get('set-cookie'), null, address)
  }
  for (const address of ['/api/health', MODEL]) assert.match((await ask(address)).headers.get('content-security-policy') ?? '', /^default-src 'none'; frame-ancestors 'none';/, address)
})

test('TECNICA 14: sul sito vero il browser tiene per sempre un modello, e mai la risposta «non trovato»', async () => {
  assert.equal((await ask(MODEL)).headers.get('cache-control'), 'public, max-age=31536000, immutable')
  const old = await ask(`/models/00000000/${name}.glb`)
  assert.deepEqual([old.status, old.headers.get('cache-control')], [404, 'no-store'])
})

test('TECNICA 7: uno script finito nella pagina per sbaglio non parte', async () => {
  const hidden = '<script>window.ran = "script"</script><img src="/nonesiste.png" onerror="window.ran = \'onerror\'">'
  await withPage('/', async (page) => {
    // com'è un nome del negozio scritto apposta, se un giorno finisse nella pagina senza essere ripulito
    await page.route('**/', async (route) => {
      const response = await route.fetch(), html = await response.text()
      assert.ok(html.includes('</body>'))
      await route.fulfill({ response, body: html.replace('</body>', `${hidden}</body>`) })
    })
    await page.reload()
    assert.equal(await page.locator('body > img').count(), 1, 'la pagina non porta ciò che ci si è nascosto: la prova non prova niente')
    assert.equal(await page.evaluate(() => (window as unknown as { ran?: string }).ran), undefined)
    // e i suoi script invece partono: la pagina è viva
    assert.equal(await page.evaluate(() => '__next_f' in window), true)
  }, /Content Security Policy|404/)
})

test('TECNICA 7: un altro sito non può mettere il gioco dentro una sua pagina', async () => {
  await withPage('/', async (page) => {
    const address = page.url()
    await page.goto('about:blank')
    await page.setContent(`<iframe src="${address}"></iframe>`)
    const inside = page.frames().find((frame) => frame !== page.mainFrame())
    await inside?.waitForLoadState()
    assert.notEqual(inside?.url(), address)
    assert.equal(await inside?.locator('h1', { hasText: 'Retail' }).count(), 0)
  }, /X-Frame-Options|frame-ancestors|refused to connect/i)
})
