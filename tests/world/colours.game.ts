// Cambiare i colori aziendali, come si vede (docs/progetto/9-aspetto.md, AS-23). Il negozio è quello finto di `/dev/style`, in pausa, con la
// facciata dipinta a mano; gli ordini di `do` arrivano a negozio aperto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Command } from '../../src/shared/commands'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { colorsAt, stillShop } from './pictures'

const VIEW = { x: 55, z: 74, distance: 21, turn: 0.35 }, camera = new Camera()
camera.resize(1280, 720)
camera.place(VIEW)
const at = (x: number, y: number, z: number): [number, number] => { const on = camera.toScreen(x, y, z); return [Math.round(on.x), Math.round(on.y)] }
const address = (...orders: readonly Command[]): string =>
  `/dev/style?quality=medium&walls=high&${Object.entries(VIEW).map(([name, value]) => `${name}=${value}`).join('&')}&do=${encodeURIComponent(JSON.stringify(orders.map((order) => [0, order])))}`

test('AS-23: cambiando i colori aziendali cambiano subito insegna, fascia e arredi; la facciata dipinta a mano resta com’è', () => {
  const paint: Command = { do: 'paint', spots: [{ room: { col: 1, row: 1, floor: 0 }, all: 'walls' }], tint: 9 }
  return withPage(address(paint), async (page) => {
    // il tondo dell'insegna, la fascia ai piedi della facciata, quella in cima agli scaffali a parete; la striscia dell'insegna; la facciata
    const points = [at(55.86, 2.99, 77.27), at(52.5, 0.3, 77.17), at(49.45, 2.2, 70.5), at(57.5, 2.45, 77.27), at(52.5, 1.6, 77.17)]
    const strongest = async (): Promise<string[]> => (await colorsAt(page, await stillShop(page), points)).map((color) => ['rosso', 'verde', 'blu'][color.indexOf(Math.max(...color))])
    assert.deepEqual(await strongest(), ['verde', 'verde', 'verde', 'rosso', 'rosso'], 'verde e arancio, sulla facciata pesca')
    await page.goto(address(paint, { do: 'shop.colors', main: 27, second: 26 }))
    assert.deepEqual(await strongest(), ['rosso', 'rosso', 'rosso', 'blu', 'rosso'], 'lampone e blu, sulla facciata pesca')
  })
})
