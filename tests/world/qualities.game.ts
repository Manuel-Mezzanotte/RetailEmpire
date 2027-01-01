// Bassa, Media e Alta nel negozio disegnato (capitolo 9, AS-135 e AS-136). I numeri stanno in qualities.test.ts: qui si guarda.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { open, withShopPage } from '../ui/shop-page'
import { colorsAt, still } from './pictures'

test('AS-135: una partita nuova si apre in Media: su uno schermo fitto il negozio ha un punto e mezzo per ogni punto della pagina', () =>
  withShopPage('/dev/ui/shop?rules=real&world=real&game=new', async (page) => {
    const device = await page.context().newCDPSession(page)
    await device.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 2, mobile: false })
    await open(page)
    // Alta ne avrebbe due, e Bassa uno
    assert.deepEqual(await page.evaluate(() => [devicePixelRatio, ...[...document.querySelectorAll('canvas')].filter((one) => one.clientWidth === innerWidth).map((one) => one.width / one.clientWidth)]), [2, 1.5])
  }))

/**
 * I riquadri di sedici punti in cui due fotografie mostrano cose diverse. Quanto è chiaro conta solo se cambia molto: un'ombra e un riflesso non sono
 * un'altra cosa, un cappello rosso o un cartello che non c'è sì.
 */
const strangers = (page: Page, one: Buffer, other: Buffer): Promise<number[][]> => page.evaluate(async (pictures) => {
  // un punto ogni otto, e i colori in media
  const SIDE = 8, wide = innerWidth / SIDE, high = innerHeight / SIDE
  const [a, b] = await Promise.all(pictures.map(async (picture) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(image.width, image.height).getContext('2d')
    pen?.drawImage(image, 0, 0)
    const data = pen?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray(), out = new Float32Array(wide * high * 3)
    for (let y = 0; y < innerHeight; y++) for (let x = 0; x < innerWidth; x++) for (const c of [0, 1, 2]) out[(Math.floor(y / SIDE) * wide + Math.floor(x / SIDE)) * 3 + c] += data[(y * innerWidth + x) * 4 + c] / (SIDE * SIDE)
    return out
  }))
  const differs = Array.from({ length: wide * high }, (_, i) => {
    const was = [0, 1, 2].map((c) => a[i * 3 + c]), now = [0, 1, 2].map((c) => b[i * 3 + c]), lighter = (now[0] + now[1] + now[2] + 30) / (was[0] + was[1] + was[2] + 30)
    return lighter > 1.6 || lighter < 1 / 1.6 || was.some((part, c) => Math.abs(part * lighter - now[c]) > 25)
  })
  const found = []
  for (let y = 0; y < high - 1; y++) for (let x = 0; x < wide - 1; x++) if ([0, 1, wide, wide + 1].every((next) => differs[y * wide + x + next])) found.push([x * SIDE, y * SIDE])
  return found
}, [one, other].map((picture) => picture.toString('base64')))
/** Quanti punti d'inchiostro ci sono in ognuno di questi riquadri: quelli chiari meno di due terzi della carta, che può essere in ombra. */
async function inkIn(page: Page, picture: Buffer, boxes: readonly (readonly [left: number, top: number, wide: number, high: number])[]): Promise<number[]> {
  const counts: number[] = []
  for (const [left, top, wide, high] of boxes) {
    const lights = (await colorsAt(page, picture, Array.from({ length: wide * high }, (_, i) => [left + (i % wide), top + Math.floor(i / wide)]))).map((color) => Math.max(...color)), paper = Math.max(...lights)
    counts.push(lights.filter((light) => light < (paper * 2) / 3).length)
  }
  return counts
}
/** La stessa vista in Alta, Media e Bassa; `look` le guarda insieme. */
async function inAll(view: string, look: (page: Page, pictures: readonly Buffer[]) => Promise<void>): Promise<void> {
  const pictures: Buffer[] = []
  for (const quality of ['high', 'medium', 'low']) await withPage(`/dev/style?${view}&still&quality=${quality}`, async (page) => {
    await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
    pictures.push(await still(page))
    if (pictures.length === 3) await look(page, pictures)
  })
}

test('AS-136: in Alta, in Media e in Bassa si vedono le stesse persone, la stessa merce, le stesse icone e le stesse scritte', async () => {
  // due casse, gente, scaffali e frigoriferi; poi i pacchi del primo giorno, con la chiave da montare e «Arriva tra 2 minuti»
  for (const view of ['from=20&x=56&z=72&distance=12&turn=0.3', 'game=first-furniture&x=57&z=73&distance=12.5&turn=0.3']) await inAll(view, async (page, [high, medium, low]) => {
    assert.deepEqual([await strangers(page, high, medium), await strangers(page, high, low)], [[], []], view)
  })
})

test('AS-136: i cartellini si leggono uguali nelle tre qualità, anche quello accanto al pittogramma', () =>
  inAll('game=full-plan&x=56&z=67&distance=4&turn=0', async (page, pictures) => {
    // «1,60 €» due volte, «1,10 €», «3,10 €» del burro finito e, piccolo, quello del ripiano più basso
    const boxes = [[381, 286, 78, 24], [398, 406, 73, 24], [836, 148, 84, 25], [822, 287, 78, 24], [412, 512, 68, 19]] as const, [rich, ...others] = await Promise.all(pictures.map((picture) => inkIn(page, picture, boxes)))
    assert.ok(rich.every((dark) => dark > 100), `inchiostro: ${rich.join(' ')}`)
    for (const other of others) other.forEach((dark, i) => assert.ok(Math.abs(dark - rich[i]) < rich[i] * 0.3, `cartellino ${i + 1}: ${dark} punti scuri invece di ${rich[i]}`))
  }))

test('AS-136: in Bassa il pavimento si scurisce accanto a una cassa, a uno scaffale e ai piedi di chi aspetta: niente sembra galleggiare', () =>
  withPage('/dev/style?from=20&x=56&z=72&distance=12&turn=0.3&still&quality=low', async (page) => {
    await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
    // sotto il bancone della cassa 1, davanti alla gondola in fondo, accanto a una scarpa: vicino, e a poche decine di centimetri
    const spots = [[560, 634], [560, 670], [420, 243], [420, 270], [752, 628], [790, 628]] as const, lights = (await colorsAt(page, await still(page), spots)).map((color) => color.reduce((sum, part) => sum + part, 0) / 3)
    for (const at of [0, 2, 4]) assert.ok(lights[at + 1] - lights[at] > 20, `a ${spots[at].join(', ')} ${lights[at]}, poco più in là ${lights[at + 1]}`)
  }))
