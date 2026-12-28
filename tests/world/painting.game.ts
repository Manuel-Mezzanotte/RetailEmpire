// Dipingere, come si vede (docs/progetto/2-costruire.md, CO-115 e CO-119; docs/tecnica/negozio-3d.md, 6.3). Il negozio è quello finto di
// `/dev/style`, in pausa: la facciata corre da x 49 a 61 a z 77, con la porta da 58 a 60 e l'insegna sopra.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { colorsAt, photo, stillShop } from './pictures'

const VIEW = { x: 55, z: 74, distance: 21, turn: 0.35 }, camera = new Camera()
camera.resize(1280, 720)
camera.place(VIEW)
/** Il punto della pagina in cui cade un punto del negozio; la facciata ha la faccia di fuori a z 77,16. */
const onPage = (x: number, z: number, y = 0): [number, number] => { const at = camera.toScreen(x, y, z); return [Math.round(at.x), Math.round(at.y)] }
const facade = (x: number, y: number): [number, number] => onPage(x, 77.17, y)
const address = (more: string): string => `/dev/style?quality=medium&${more}&${Object.entries(VIEW).map(([name, value]) => `${name}=${value}`).join('&')}`
/** Di quanto è cambiato il colore di un punto, fra due fotografie: la differenza più grande fra rosso, verde e blu. */
async function moved(page: Page, before: Buffer, after: Buffer, points: readonly (readonly [number, number])[]): Promise<number[]> {
  const [one, two] = await Promise.all([before, after].map((picture) => colorsAt(page, picture, points)))
  return one.map((color, i) => Math.max(...color.map((value, channel) => Math.abs(value - two[i][channel]))))
}

test('CO-115, CO-119: la parete cambia tinta mentre si trascina, e solo lì; dopo «Applica» la riga se ne va e la tinta resta', () =>
  withPage(address('brush=walls&tint=21'), async (page) => {
    const empty = await stillShop(page), painted = [facade(51.5, 1.6), facade(53.5, 1.6)], beside = facade(56.5, 1.6), line = facade(50.05, 1.6)
    await page.mouse.move(...facade(50.5, 1.8))
    await page.mouse.down()
    await page.mouse.move(...facade(54.5, 1.8), { steps: 10 })
    await page.mouse.up()
    // il puntatore va via: resta ciò che si prova
    await page.mouse.move(...onPage(55.5, 72))
    const trying = await photo(page, 'cinque metri di facciata blu', async (now) => {
      const [one, two, other] = await moved(page, empty, now, [...painted, beside])
      return one > 90 && two > 90 && other < 4
    })
    await page.keyboard.press('Enter')
    await photo(page, 'la tinta resta, la riga no', async (now) => {
      const [one, edge] = await moved(page, trying, now, [painted[0], line])
      return one < 4 && edge > 60
    })
  }))

test('AS-43, CO-119: l’insegna copre la riga di ciò che sta sotto il pennello', () =>
  withPage(address('brush=walls&tint=8'), async (page) => {
    const empty = await stillShop(page)
    // tutto il pannello, dal suo bordo in basso a quello in alto: è alto come il muro, e sta 26 cm più avanti
    const panel = Array.from({ length: 60 }, (_, i) => onPage(56.05 + (i % 6) * 0.17, 77.265, 2.45 + Math.floor(i / 6) * 0.08))
    await page.mouse.move(...facade(56.5, 1.6))
    const now = await photo(page, 'il pezzo sotto il pennello si schiarisce', async (after) => (await moved(page, empty, after, [facade(56.02, 1.2)]))[0] > 10)
    assert.ok(Math.max(...await moved(page, empty, now, panel)) < 4, 'la riga passa davanti all’insegna')
  }))

test('CO-115: «tutta la stanza» da fuori accende tutto l’esterno, anche il muro del retro verso lo scarico; la sala no', () =>
  withPage(address('brush=walls&whole&tint=8'), async (page) => {
    // il muro del retro guarda a sud: la sua faccia di fuori è a z 72,16
    const empty = await stillShop(page), back = onPage(66.5, 72.17, 1.6), inside = onPage(59.5, 67, 2.4)
    await page.mouse.move(...facade(52.5, 1.6))
    await photo(page, 'anche il muro del retro', async (now) => {
      const [front, side, hall] = await moved(page, empty, now, [facade(56.5, 0.3), back, inside])
      return front > 10 && side > 5 && hall < 4
    })
  }))
