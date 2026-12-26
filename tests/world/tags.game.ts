// Le cifre sul cartello delle casse, come si vedono dalla telecamera (docs/tecnica/negozio-3d.md, 4.3). Il negozio è quello finto di
// `/dev/style`: le sue due casse sono nelle caselle 57 × 75 e 57 × 73 e guardano a est.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { stillShop } from './pictures'

/** La finestra di `withPage`. */
const SIZE = { width: 1280, height: 720 }
/** Il cubo di una cassa che guarda a est: 36,5 centimetri verso il fronte e 37,5 verso nord, a 109 da terra. Il suo lato è di 21,5. */
const SIDE = 0.1075, middle = (z: number) => ({ x: 56.865, y: 1.092, z: z - 0.375 })
const CELLS = 24

/**
 * La faccia del cubo che guarda a est, raddrizzata in una griglia di punti: `true` dove è scura come la cifra. Le righe vanno dall'alto in
 * basso e le colonne da sinistra a destra, come le vede chi sta davanti alla cassa.
 */
async function face(page: Page, picture: Buffer, view: Parameters<Camera['place']>[0], at: ReturnType<typeof middle>): Promise<boolean[][]> {
  const camera = new Camera()
  camera.resize(SIZE.width, SIZE.height)
  camera.place(view)
  const points = Array.from({ length: CELLS * CELLS }, (_, i) => {
    const across = ((i % CELLS) + 0.5) / CELLS - 0.5, down = (Math.floor(i / CELLS) + 0.5) / CELLS - 0.5
    // chi guarda la faccia da est ha il nord a destra
    const { x, y } = camera.toScreen(at.x + SIDE, at.y - down * SIDE * 1.8, at.z - across * SIDE * 1.8)
    return [Math.round(x), Math.round(y)]
  })
  const dark = await page.evaluate(async ({ image, points }) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
    pen?.drawImage(bitmap, 0, 0)
    const data = pen?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? new Uint8ClampedArray()
    return points.map(([x, y]) => data[(y * bitmap.width + x) * 4] < 130)
  }, { image: picture.toString('base64'), points })
  return Array.from({ length: CELLS }, (_, row) => dark.slice(row * CELLS, (row + 1) * CELLS))
}
/** La cifra in una faccia: quanti punti ha sopra e sotto la metà, e a quale colonna sta il mezzo di ognuna delle due parti. */
function digit(dark: readonly (readonly boolean[])[]): { above: number; below: number; aboveAt: number; belowAt: number } {
  const half = (from: number, to: number): [number, number] => {
    let count = 0, sum = 0
    for (let row = from; row < to; row++) for (let col = 0; col < CELLS; col++) if (dark[row][col]) { count++; sum += col }
    return [count, sum / count]
  }
  const [above, aboveAt] = half(0, CELLS / 2), [below, belowAt] = half(CELLS / 2, CELLS)
  return { above, below, aboveAt, belowAt }
}

test('CO-123: sul cartello di ogni cassa si legge il suo numero, dritto e non allo specchio', async () => {
  for (const [number, z] of [[1, 74.5], [2, 72.5]] as const) {
    const at = middle(z), view = { x: at.x, z: at.z, distance: 4, turn: Math.PI / 2 }
    await withPage(`/dev/style?quality=medium&${Object.entries(view).map(([name, value]) => `${name}=${value}`).join('&')}`, async (page) => {
      const dark = await face(page, await stillShop(page), view, at), { above, below, aboveAt, belowAt } = digit(dark), seen = `\n${dark.map((row) => row.map((one) => (one ? '#' : '.')).join('')).join('\n')}`
      assert.ok(above + below > 60 && above + below < 280, `sulla cassa ${number} non si legge una cifra: ${seen}`)
      // l'1 ha il baffo in alto a sinistra e la base in basso; il 2 in alto finisce a destra, e in basso torna a sinistra
      if (number === 1) assert.ok(aboveAt < belowAt - 0.4 && above < below, `la cassa 1 si legge male: ${aboveAt} ${belowAt} ${seen}`)
      else assert.ok(aboveAt > belowAt + 0.4, `la cassa 2 si legge male: ${aboveAt} ${belowAt} ${seen}`)
    })
  }
})
