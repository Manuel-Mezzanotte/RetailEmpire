// Ciò che si vede sopra gli arredi, con le regole vere: le icone di chi ha un problema (AS-103, SC-132) e l'incasso accanto allo schermo della
// cassa (AS-83, AS-102). Si cercano i loro colori nelle fotografie della pagina.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { furnishedShop } from '../rules/crowds'
import { playing, seenAt } from '../ui/real-shop'
import type { Blob } from './pictures'
import { blobsOf, photo, still, stillShop } from './pictures'

/** Il giallo di ciò che manca e l'azzurro di ciò che è da montare; e il vetro scuro delle scritte, com'è sopra un pavimento chiaro. */
const MISSING = [255, 194, 77] as const, NEW = [191, 227, 245] as const, GLASS = [36, 74, 74] as const
/** Dentro il bordo bianco un'icona è di 31 punti. */
const icons = (page: Page, picture: Buffer, color: typeof MISSING | typeof NEW): Promise<Blob[]> => blobsOf(page, picture, color, 12, { width: 28, height: 28 })
const middle = ({ left, top, width, height }: Blob): { x: number; y: number } => ({ x: left + width / 2, y: top + height / 2 })
/** L'icona sta sopra quel punto dell'arredo, il suo più alto. */
function isAbove(icon: { x: number; y: number }, at: { x: number; y: number }, name: string): void {
  assert.ok(Math.abs(icon.x - at.x) < 8 && at.y - icon.y > 20 && at.y - icon.y < 40, `è in ${icon.x}, ${icon.y}; ${name} in ${at.x.toFixed(0)}, ${at.y.toFixed(0)}`)
}
function cameraAt(view: { x: number; z: number; distance: number; turn: number }): Camera {
  const camera = new Camera()
  camera.resize(1280, 720)
  camera.place({ ...view, floor: 0 })
  return camera
}
const address = (game: string, view: object, more = ''): string => `/dev/style?game=${game}&quality=medium&${Object.entries(view).map(([name, value]) => `${name}=${value}`).join('&')}${more}`

test('AS-103: sulla cassa senza buste si vede una scatola vuota, sui pacchi una chiave, e in pausa sono ferme; uno scaffale che aspetta ancora la prima merce non ha niente', async () => {
  // in `first-bags` la cassa è nella casella 57 × 75. Lo scaffale, vuoto, è nella 50 × 68: il suo riso non si è ancora mai venduto
  const view = { x: 54, z: 72, distance: 18, turn: 0 }, camera = cameraAt(view)
  await withPage(address('first-bags', view), async (page) => {
    const picture = await stillShop(page), seen = await icons(page, picture, MISSING)
    assert.deepEqual([seen.length, (await icons(page, picture, NEW)).length], [1, 0])
    isAbove(middle(seen[0]), camera.toScreen(56.5, 1.2, 74.14), 'la cassa')
  })
  await withPage(address('first-furniture', { x: 53, z: 71, distance: 28, turn: 0 }), async (page) => {
    const picture = await stillShop(page)
    assert.deepEqual([(await icons(page, picture, NEW)).length, (await icons(page, picture, MISSING)).length], [3, 0])
  })
})

test('AS-103: anche uno scaffale rimasto vuoto ha la sua icona, sopra di lui; cliccandola si apre la sua scheda; quella sopra la cassa apre la cassa', async () => {
  const { state } = furnishedShop(8, ['wall-shelf-small', 2, 7, 1, ['rice', 0]], ['checkout-compact', 9, 9, 1])
  // il riso c'era, e si è venduto tutto
  state.history.goods.push({ product: 'rice', bought: 25, sold: 25, today: 25, billed: 25 })
  for (const [first, name] of [[true, /Scaffale a parete piccolo/], [false, /Cassa/]] as const) await playing(state, async (page) => {
    const all = await icons(page, await still(page), MISSING)
    assert.equal(all.length, 2)
    isAbove(middle(all[0]), seenAt(page, 2, 7, 2), 'lo scaffale')
    isAbove(middle(all[1]), seenAt(page, 9, 8.64, 1.2), 'la cassa')
    const { x, y } = middle(all[first ? 0 : 1])
    await page.mouse.move(x + 5, y + 5)
    await page.mouse.move(x, y)
    await page.mouse.click(x, y)
    await page.getByRole('heading', { name }).waitFor({ timeout: 10_000 })
  })
})

test('AS-83, AS-102: quando un cliente paga, dal lato dei clienti e di fianco, «+1,40 €» compare e non sta sopra nessuna testa', async () => {
  const orders = encodeURIComponent(JSON.stringify([[0.3, { do: 'owner.work', work: { kind: 'serve', station: 54 } }]]))
  for (const turn of [Math.PI / 2, 0]) {
    const view = { x: 57, z: 73.5, distance: 20, turn }, camera = cameraAt(view)
    await withPage(address('first-line', view, `&do=${orders}`), async (page) => {
      let cards: Blob[] = []
      await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
      await photo(page, 'l’incasso non si vede', async (now) => {
        // anche la cima dei muri è verde scuro, ma è molto più lunga
        cards = (await blobsOf(page, now, GLASS, 22, { width: 50, height: 20 })).filter(({ width, height }) => width < 80 && height < 27)
        return cards.length > 0
      })
      const [{ left, top, width, height }] = cards
      assert.equal(cards.length, 1)
      // chi serve e chi paga: a un metro dal mezzo della cassa, che guarda a est
      for (const x of [55.5, 57.5]) {
        const crown = camera.toScreen(x, 1.7, 74.5), chin = camera.toScreen(x, 1.15, 74.5), half = 0.27 * camera.scale
        assert.ok(crown.x + half <= left || crown.x - half >= left + width || top > chin.y || top + height < crown.y - 0.4 * camera.scale, `il cartoncino va da ${left} a ${left + width}, la testa è in ${crown.x.toFixed(0)}`)
      }
      // è accanto allo schermo della cassa
      const screen = camera.toScreen(56.5, 1.1, 74.14)
      assert.ok(screen.x > left - camera.scale / 2 && screen.x < left + width + camera.scale / 2 && screen.y > top && screen.y - top < 100, `lo schermo è in ${screen.x.toFixed(0)}, ${screen.y.toFixed(0)}`)
    })
  }
})
