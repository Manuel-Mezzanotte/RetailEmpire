// Il logo nella pagina del gioco (capitolo 9, AS-131 e AS-134): accanto al nome prima di giocare, e nella scheda del browser.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { GAME_NAME } from '../../../src/shared/brand'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { button, signUp } from './entry-page'

/** Il logo e il nome, dove sono adesso. La riga del nome si misura anche senza il logo: deve restare alta uguale. */
const seen = (page: Page) => page.locator('h1').evaluate(async (title: HTMLElement) => {
  const logo = title.querySelector('img')
  if (!logo) return null
  await logo.decode()
  const words = document.createRange()
  words.setStartAfter(logo)
  words.setEndAfter(title.lastChild ?? logo)
  const [mark, name, room, next] = [logo, words, title, title.nextElementSibling ?? title].map((thing) => thing.getBoundingClientRect().toJSON() as DOMRect)
  const found = { text: title.innerText, natural: logo.naturalWidth, alt: logo.alt, mark, name, room, next, fits: document.documentElement.scrollWidth <= innerWidth }
  logo.style.display = 'none'
  const bare = title.getBoundingClientRect().height
  logo.style.display = ''
  return { ...found, bare }
})

async function check(page: Page, where: string): Promise<void> {
  const it = await seen(page) ?? assert.fail(`${where}: accanto al nome non c’è il logo`)
  assert.deepEqual([it.text, it.natural, it.alt], [GAME_NAME, 256, ''], where)
  assert.ok(it.mark.right < it.name.left, `${where}: il logo non sta prima del nome`)
  assert.equal(it.room.height, it.bare, `${where}: il logo allarga la riga del nome`)
  assert.ok(it.name.right <= it.room.right && it.fits, `${where}: il nome esce dal suo posto`)
  assert.ok(it.mark.top >= 0 && it.mark.bottom < it.next.top, `${where}: il logo tocca il bordo o ciò che c’è sotto`)
  assert.ok(it.mark.height > it.room.height, `${where}: il logo è più basso del nome`)
}

test('AS-134, AS-131: nell’accesso e nel menu il logo sta accanto al nome, che resta una scritta vera, in ogni finestra', async () => {
  await withPage('/', async (page) => {
    await button(page, 'Registrati').waitFor()
    // la più piccola, quella delle prove, una stretta e alta, dove il nome è grande e il posto è poco, e quella di uno schermo intero
    for (const [width, height] of [[1152, 620], [1280, 720], [1152, 1080], [1920, 1080]]) {
      await page.setViewportSize({ width, height })
      await check(page, `accesso, ${width} × ${height}`)
    }
    await signUp(page, somebody())
    await check(page, 'menu')
  })
})

test('AS-134: la scheda del browser e il telefono hanno la loro icona', async () => {
  await withPage('/', async (page) => {
    const icons = await page.evaluate(() => Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]')].map(async ({ rel, href }) => {
      const answer = await fetch(href)
      return [rel, new URL(href).pathname, answer.status, answer.headers.get('Content-Type')]
    })))
    assert.deepEqual(icons, [['icon', '/favicon.ico', 200, 'image/x-icon'], ['apple-touch-icon', '/apple-icon.png', 200, 'image/png']])
  })
})
