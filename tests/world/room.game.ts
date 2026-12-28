// Le caselle da lasciare libere, come si vedono (docs/progetto/2-costruire.md, CO-47; docs/tecnica/negozio-3d.md, 6.3). Il negozio è quello finto
// di `/dev/style`, in pausa: la sala va da x 49 a 61 e da z 67 a 77, e a sinistra ci sono due scaffali con la schiena verso chi guarda.
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { colorsAt, photo, stillShop } from './pictures'

const VIEW = { x: 55, z: 73, distance: 16, turn: 0.3 }, camera = new Camera()
camera.resize(1280, 720)
camera.place(VIEW)
/** Il punto della pagina in cui cade un punto del pavimento. */
const onPage = (x: number, z: number): [number, number] => { const at = camera.toScreen(x, 0, z); return [Math.round(at.x), Math.round(at.y)] }
const address = (hold: string): string => `/dev/style?quality=medium&hold=${hold}&${Object.entries(VIEW).map(([name, value]) => `${name}=${value}`).join('&')}`
/** Quanto più verde, e quanto più rosso, è diventato un punto fra due fotografie. */
async function turned(page: Page, before: Buffer, after: Buffer, x: number, z: number): Promise<{ readonly green: number; readonly red: number }> {
  const [[[r, g, b]], [[r2, g2, b2]]] = await Promise.all([before, after].map((picture) => colorsAt(page, picture, [onPage(x, z)])))
  return { green: g2 - (r2 + b2) / 2 - (g - (r + b) / 2), red: r2 - (g2 + b2) / 2 - (r - (g + b) / 2) }
}

test('AS-101: con una cassa in mano le due caselle che le servono si schiariscono a terra, e quella di là dal muro è rossa', () =>
  withPage(address('checkout-compact'), async (page) => {
    const empty = await stillShop(page)
    // un angolo di ogni casella, lontano dalla freccia
    await page.mouse.move(...onPage(59.5, 71.5))
    await photo(page, 'una casella chiara davanti e una dietro', async (now) => {
      const [front, back, beside] = await Promise.all([[59.2, 72.8], [59.2, 70.3], [58.2, 71.5]].map(([x, z]) => turned(page, empty, now, x, z)))
      return front.green > 8 && back.green > 8 && Math.abs(beside.green) < 4
    })
    // contro la facciata, con il fronte verso il muro
    await page.mouse.move(...onPage(55.5, 76.5))
    await photo(page, 'rossa fuori dal muro', async (now) => (await turned(page, empty, now, 55.2, 77.85)).red > 60)
  }))

test('AS-101: una casella occupata si vede rossa anche attraverso ciò che la occupa', () =>
  withPage(address('gondola-small'), async (page) => {
    const empty = await stillShop(page)
    await page.keyboard.press('KeyR')
    await page.mouse.move(...onPage(52.5, 72.5))
    await photo(page, 'rossa davanti allo scaffale', async (now) => (await turned(page, empty, now, 51.5, 73.5)).red > 40)
  }))
