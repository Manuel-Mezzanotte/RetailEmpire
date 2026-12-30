// Il logo nella pagina del gioco (capitolo 9, AS-134): l'insegna prima di giocare, e l'icona nella scheda del browser.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { GAME_NAME } from '../../../src/shared/brand'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { button, signUp } from './entry-page'

/** L'insegna, il vassoio e i pulsanti stanno tutti nella finestra, e l'insegna non copre ciò che ha sotto. */
async function check(page: Page, where: string): Promise<void> {
  const it = await page.locator('h1 img').evaluate(async (sign: HTMLImageElement) => {
    await sign.decode()
    const tray = sign.closest('section') ?? sign, things = [sign, tray, sign.closest('h1')?.nextElementSibling ?? tray, [...tray.querySelectorAll('button')].at(-1) ?? tray]
    const [box, around, under, last] = things.map((thing) => thing.getBoundingClientRect().toJSON() as DOMRect)
    return { alt: sign.alt, wide: sign.naturalWidth, sign: box, tray: around, under, last, room: [innerWidth, innerHeight] }
  })
  assert.deepEqual([it.alt, it.wide], [GAME_NAME, 1000], where)
  assert.ok(it.sign.top >= 0 && it.sign.top < it.tray.top && it.sign.bottom <= it.under.top + 1, `${where}: l’insegna è fuori posto ${JSON.stringify(it)}`)
  assert.ok(it.last.bottom < it.tray.bottom && it.tray.bottom < it.room[1] && it.tray.right < it.room[0], `${where}: il vassoio non ci sta ${JSON.stringify(it)}`)
}

test('AS-134, SC-169: nella registrazione, nell’accesso e nel menu c’è l’insegna, che si restringe con la finestra', async () => {
  await withPage('/', async (page) => {
    const everywhere = async (where: string): Promise<void> => {
      for (const [width, height] of [[1152, 620], [1280, 720], [1440, 900], [1920, 1080]]) {
        await page.setViewportSize({ width, height })
        await check(page, `${where}, ${width} × ${height}`)
      }
    }
    await button(page, 'Registrati').waitFor()
    await everywhere('prima pagina')
    await signUp(page, somebody())
    await everywhere('menu')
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
