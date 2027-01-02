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
    // il titolo è l'insegna: il nome lo dice la sua descrizione
    await page.getByRole('heading', { level: 1, name: GAME_NAME, exact: true }).waitFor()
  })
})

test('AS-39: un carattere solo, con la versione stretta, che arriva dal sito; le sue cifre sono tutte larghe uguali', async () => {
  await withPage('/', async (page) => {
    const seen = await page.evaluate(async () => {
      const faces = [...document.fonts], button = document.createElement('button')
      await Promise.all(faces.map((face) => face.load()))
      document.body.append(button)
      return {
        faces: faces.map(({ family, weight }) => {
          // quante larghezze diverse hanno le dieci cifre in un pulsante di questa pagina, e quante ne avrebbero da sole
          const [inThePage, byThemselves] = ['', 'font-variant-numeric: normal'].map((digits) => {
            button.style.cssText = `position:absolute; padding:0; font-size:100px; font-family:${family}; font-weight:${weight}; ${digits}`
            return new Set([...'0123456789'].map((digit) => {
              button.textContent = digit.repeat(10)
              return button.getBoundingClientRect().width
            })).size
          })
          return { name: `${family.replaceAll('"', '')} ${weight}`, inThePage, byThemselves }
        }),
        page: getComputedStyle(document.body).fontFamily,
        from: [...new Set(performance.getEntriesByType('resource').map(({ name }) => new URL(name).origin))],
        site: location.origin,
      }
    })
    assert.deepEqual(seen.faces.map(({ name }) => name).sort(), ['Archivo 400', 'Archivo 600', 'Archivo Condensed 400', 'Archivo Condensed 600'])
    assert.match(seen.page, /^"?Archivo"?,/)
    assert.deepEqual(seen.from, [seen.site], 'qualcosa arriva da un altro sito')
    for (const { name, inThePage, byThemselves } of seen.faces) {
      assert.equal(inThePage, 1, `${name}: un numero che cambia balla`)
      // da sole sono diverse: la misura vede davvero la differenza
      assert.ok(byThemselves > 1, name)
    }
  })
})

test('TECNICA 14: il browser riceve ogni modello compresso, e lo apre da sé', async () => {
  const { hash: print, bytes: weight } = models.packs, wanted = Object.entries(models.files).map(([name, { hash, bytes }]) => ({ url: `/models/${hash}/${name}.glb`, hash, bytes }))
  assert.ok(wanted.length > 0)
  // anche i fogli stampati sulle confezioni
  wanted.push({ url: `/models/${print}/packs.json`, hash: print, bytes: weight })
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
