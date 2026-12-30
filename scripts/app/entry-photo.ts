// `npm run entry:photo`: rifà lo sfondo delle pagine che vengono prima di giocare (SC-21), fotografando dal gioco un negozio di prova.
// Serve rifarlo solo se cambia come si vede il negozio. `-- --at http://localhost:3050` usa un sito già acceso, con le pagine di sviluppo.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium, type Page } from 'playwright-core'
import { READY, replay } from '../../src/ready'
import { advance, apply, createGame, pack } from '../../src/rules'
import { ROOT, main } from './commands'
import { withSite } from './site'

/** Il negozio è a destra e a sinistra c'è solo prato: lì stanno il nome del gioco e i pulsanti. */
const CAMERA = { x: 49.545, z: 72.078, floor: 0, distance: 24.736, turn: 0.29155 }
const MINUTE = 1000
/** Da quanto è aperto quando lo si fotografa: dentro c'è già gente. */
const OPEN_FOR = 22 * MINUTE
const WIDE = 1440, HIGH = 900
/** La foto, e la stessa molto piccola e sfocata, per le pagine che la coprono quasi tutta: sfocarla nel browser costerebbe a ogni disegno. */
const FILES = [{ name: 'shop', wide: WIDE * 2, blur: 0, quality: 0.76 }, { name: 'shop-soft', wide: 480, blur: 2.4, quality: 0.8 }] as const

const full = READY.find(({ name }) => name === 'full-plan')
if (!full) throw new Error('partite pronte: «full-plan» non c\'è')
const game = createGame({ ...full.start, main: 24, second: 25, avatar: 0 })
replay(game, full.moves)
if (!apply(game, { do: 'shop.open' }).ok) throw new Error('il negozio di prova non si apre')
advance(game, game.now + OPEN_FOR)
const saved = JSON.stringify({ ...pack(game), page: { camera: CAMERA } })

/** La tela sola, senza niente dell'interfaccia sopra. */
async function photograph(page: Page): Promise<string> {
  await page.evaluate((text) => {
    const send = Worker.prototype.postMessage as (this: Worker, message: unknown, give?: unknown) => void
    // la partita arriva al processo delle regole come il salvataggio di uno slot
    Worker.prototype.postMessage = function (this: Worker, message: { readonly kind?: string } | null, give?: unknown) {
      if (message?.kind !== 'open') return send.call(this, message, give)
      send.call(this, { kind: 'open', start: null, saved: new TextEncoder().encode(text) })
    }
  }, saved)
  await page.getByRole('button', { name: 'Apri il negozio', exact: true }).click()
  await page.getByTestId('status').getByText('aperta', { exact: true }).waitFor({ timeout: 60_000 })
  await page.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
  // le confezioni e le etichette arrivano dopo i muri
  await page.waitForTimeout(6_000)
  return (await page.screenshot()).toString('base64')
}

/** Il browser sa già scrivere un WebP: non serve un programma in più. */
const shrink = (page: Page, photo: string, { wide, blur, quality }: (typeof FILES)[number]): Promise<string> =>
  page.evaluate(async ({ photo, wide, blur, quality }) => {
    const whole = await createImageBitmap(await (await fetch(`data:image/png;base64,${photo}`)).blob())
    const canvas = new OffscreenCanvas(wide, Math.round((wide * whole.height) / whole.width)), pen = canvas.getContext('2d')
    if (!pen) throw new Error('niente tela')
    pen.imageSmoothingQuality = 'high'
    // sfocando, i bordi si schiariscono: si disegna un poco più grande e quella parte resta fuori
    const out = blur * 3
    pen.filter = blur ? `blur(${blur}px)` : 'none'
    pen.drawImage(whole, -out, -out, canvas.width + out * 2, canvas.height + out * 2)
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality })).arrayBuffer())
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
  }, { photo, wide, blur, quality })

async function run(url: string): Promise<void> {
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], handleSIGINT: false, handleSIGTERM: false })
  try {
    const page = await (await browser.newContext({ baseURL: url, viewport: { width: WIDE, height: HIGH }, deviceScaleFactor: 2, locale: 'it-IT' })).newPage()
    await page.goto('/dev/ui/shop?rules=real&world=high')
    const photo = await photograph(page), folder = path.join(ROOT, 'public/entry')
    mkdirSync(folder, { recursive: true })
    // le pagine del gioco non leggono immagini scritte dentro un indirizzo: qui si passa da una vuota
    await page.goto('about:blank')
    for (const file of FILES) {
      const bytes = Buffer.from(await shrink(page, photo, file), 'base64')
      writeFileSync(path.join(folder, `${file.name}.webp`), bytes)
      console.log(`${file.name}.webp: ${Math.round(bytes.length / 1024)} KB`)
    }
  } finally {
    await browser.close()
  }
}

const at = process.argv.indexOf('--at')
await main(() => (at < 0 ? withSite({ devPages: true }, run) : run(process.argv[at + 1] ?? '')))
