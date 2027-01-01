// Una lettera che nel carattere non c'è il browser la disegna con un altro, senza dire niente. Qui glielo si chiede, una per una.
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { DEPARTMENTS, FURNITURE, PRODUCTS, ROLES, SHAPES, STRUCTURE, TREE_NODES } from '../../src/catalog'
import { format } from '../../src/text/format'
import { withPage } from '../setup/browser'

const ROOT = path.resolve(import.meta.dirname, '../..')
/** Le scritte nelle due lingue senza i commenti, i nomi del catalogo, e i segni che aggiunge `format`: «−1.234,56 €». */
const written = [
  ...globSync('src/text/{it,en}/*.ts', { cwd: ROOT }).map((file) => readFileSync(path.join(ROOT, file), 'utf8').replaceAll(/\/\*[^]*?\*\/|\/\/.*/g, '')),
  ...[DEPARTMENTS, FURNITURE, PRODUCTS, ROLES, SHAPES, STRUCTURE, TREE_NODES].flat().flatMap(({ name }) => [name.it, name.en]),
  ...[format.it, format.en].flatMap(({ money, count }) => [money(-123_456), count(-1_234_567)]),
].join('')

test('AS-39: ogni lettera delle scritte, nelle due lingue, c’è nel carattere del gioco', async () => {
  const letters = [...new Set(written)].filter((letter) => letter.trim() !== '')
  assert.ok(letters.length > 80 && letters.includes('−') && letters.includes('€') && letters.includes('è'), letters.join(''))
  await withPage('/', async (page) => {
    const browser = await page.context().newCDPSession(page)
    await browser.send('DOM.enable')
    await browser.send('CSS.enable')
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((face) => face.load()))
      document.body.innerHTML = '<p id="letter"></p>'
    })
    const { root } = await browser.send('DOM.getDocument')
    const { nodeId } = await browser.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#letter' })
    /** Le lettere che il browser non ha preso da un carattere del sito. */
    async function borrowed(asked: readonly string[], family: string, weight: number): Promise<string[]> {
      const found: string[] = []
      for (const letter of asked) {
        await page.locator('#letter').evaluate((node, [text, style]) => {
          node.textContent = text
          node.style.cssText = style
          node.getBoundingClientRect() // senza una misura il browser non l'ha ancora disegnata, e risponde «nessun carattere»
        }, [letter, `font-family: '${family}', system-ui; font-weight: ${weight}`])
        const { fonts } = await browser.send('CSS.getPlatformFontsForNode', { nodeId })
        if (fonts.length !== 1 || !fonts[0].isCustomFont) found.push(letter)
      }
      return found
    }
    for (const family of ['Archivo', 'Archivo Condensed']) {
      for (const weight of [400, 600]) assert.deepEqual(await borrowed(letters, family, weight), [], `${family} ${weight}`)
    }
    // questa non c'è di sicuro: chiesta così, il browser lo dice
    assert.deepEqual(await borrowed(['a', '店'], 'Archivo', 400), ['店'])
  })
})
