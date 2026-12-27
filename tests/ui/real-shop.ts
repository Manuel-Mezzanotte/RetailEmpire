// Il gioco vero, per chi ci gioca da una prova: regole vere e negozio 3D vero. Si clicca una casella dove la si vede, e in ogni momento si può
// leggere la partita che c'è sotto, com'è nel processo delle regole: così ciò che si legge sullo schermo si confronta con ciò che c'è davvero.
import assert from 'node:assert/strict'
import type { Page } from 'playwright-core'
import { pack, unpack, type SavedGame, type State } from '../../src/rules'
import { lot } from '../../src/shared/basics'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { process } from './entry/entry-page'
import { open } from './shop-page'

/** Il negozio di partenza, che la prima inquadratura prende tutto (AS-53): dalla casella 2, 2 alla 20, 11, con un metro d'aria e due davanti. */
const SHOP = { minX: 48, maxX: 69, minZ: 66, maxZ: 79 }
/** Quanto coprono le due barre, e la distanza più vicina di quell'inquadratura. */
const BARS = { top: 44, bottom: 56, left: 0, right: 0 }, NEAREST = 16.8

/** Dove si vede un punto del negozio, nella prima inquadratura, che è quella del tasto 0. Le caselle si contano dal lotto; `up`: a che altezza, in metri. */
export function seenAt(page: Page, col: number, row: number, up = 0): { x: number; y: number } {
  const camera = new Camera(), { width, height } = page.viewportSize() ?? assert.fail('la pagina non ha una misura')
  camera.resize(width, height)
  camera.covered(BARS)
  camera.place(camera.framing(SHOP, 0, 2, NEAREST))
  const cell = lot(col, row)
  return camera.toScreen(cell.col - 0.5, up, cell.row - 0.5)
}

/** La partita com'è adesso nel processo delle regole, come se la si salvasse e riaprisse in questo momento. */
export async function gameNow(page: Page): Promise<State> { return unpack(await savedNow(page)) }
export async function savedNow(page: Page): Promise<SavedGame> {
  const text = await (await process(page, 'rules')).evaluate(() => new Promise<string>((done) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }: MessageEvent<{ bytes: Uint8Array<ArrayBuffer> }>) => { port1.close(); done(new TextDecoder().decode(data.bytes)) }
    self.dispatchEvent(new MessageEvent('message', { data: { kind: 'saveTo', to: port2, page: null } }))
  }))
  return JSON.parse(text) as SavedGame
}

/**
 * Il negozio vero in `/dev/ui/shop`, già aperto e fermo: su una partita pronta, o su una qualunque fatta dalla prova, che arriva al processo delle
 * regole come il salvataggio di uno slot.
 */
export const playing = (game: string | State, run: (page: Page) => Promise<void>): Promise<void> =>
  withPage(`/dev/ui/shop?rules=real&world=real${typeof game === 'string' ? `&game=${game}` : ''}`, async (page) => {
    if (typeof game !== 'string') await page.evaluate((text) => {
      const send = Worker.prototype.postMessage as (this: Worker, message: unknown, give?: unknown) => void
      Worker.prototype.postMessage = function (this: Worker, message: { readonly kind?: string }, give?: unknown) {
        if (message.kind !== 'open') return send.call(this, message, give)
        send.call(this, { kind: 'open', start: null, saved: new TextEncoder().encode(text) })
      }
    }, JSON.stringify({ ...pack(game), page: null }))
    await open(page)
    await run(page)
  })
