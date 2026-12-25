// Il sito nel browser vero: la prima pagina, i caratteri, i modelli.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { GAME_NAME } from '../../src/shared/brand'
import type { ModelIndex } from '../../src/shared/models'
import { withPage } from '../setup/browser'

const models = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../public/models/index.json'), 'utf8')) as ModelIndex

test('la prima pagina si apre con il nome del gioco, e senza un errore', async () => {
  await withPage('/', async (page) => {
    assert.equal(await page.title(), GAME_NAME)
    assert.equal(await page.locator('h1').innerText(), GAME_NAME)
  })
})

test('AS-39: il carattere è Archivo, e arriva dal sito', async () => {
  await withPage('/', async (page) => {
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => `${font.family.replaceAll('"', '')} ${font.weight}`)
    })
    assert.ok(loaded.includes('Archivo Condensed 600'), JSON.stringify(loaded))
    assert.match(await page.locator('h1').evaluate((title) => getComputedStyle(title).fontFamily), /^"?Archivo Condensed/)
  })
})

test('TECNICA 14: il browser riceve ogni modello compresso, e lo apre da sé', async () => {
  const wanted = Object.entries(models.files).map(([name, { hash, bytes }]) => ({ url: `/models/${hash}/${name}.glb`, hash, bytes }))
  assert.ok(wanted.length > 0)
  await withPage('/', async (page) => {
    const got = await page.evaluate(
      (urls) =>
        Promise.all(
          urls.map(async (url) => {
            const response = await fetch(url)
            const body = await response.arrayBuffer()
            const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', body))
            return { url, encoding: response.headers.get('content-encoding'), bytes: body.byteLength, hash: [...digest.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, '0')).join('') }
          }),
        ),
      wanted.map(({ url }) => url),
    )
    assert.deepEqual(got, wanted.map(({ url, hash, bytes }) => ({ url, encoding: 'br', bytes, hash })))
  })
})

test('TECNICA 14: con un’impronta vecchia il browser legge «non trovato», e non un modello diverso', async () => {
  const [name] = Object.keys(models.files)
  await withPage(
    '/',
    async (page) => {
      assert.deepEqual(await page.evaluate(async (url) => { const response = await fetch(url); return [response.status, (await response.arrayBuffer()).byteLength] }, `/models/00000000/${name}.glb`), [404, 0])
    },
    /404/,
  )
})
