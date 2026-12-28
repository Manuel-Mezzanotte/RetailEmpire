// Le misure della scena di carico (docs/tecnica/negozio-3d.md, 10): per ogni qualità, e da vicino, dalla distanza normale e da lontano, quanto
// costa un fotogramma. Le legge anche `npm run world:limits`.
import { STEP } from '../../../catalog'
import type { Frame } from '../../../shared/frame'
import { RealShop } from '../../../stand-in/world'
import type { Gauge } from '../../../world'

const QUALITIES = ['high', 'medium', 'low'] as const
type Quality = (typeof QUALITIES)[number]
/** Il centro della sala, visto un po' di lato: distanza dalla telecamera, in metri, e giro. */
const VIEWS = { near: { x: 56, z: 73, distance: 13, turn: Math.PI / 9 }, normal: { x: 56, z: 73, distance: 28, turn: (Math.PI * 5) / 36 }, far: { x: 56, z: 73, distance: 92, turn: Math.PI / 9 } } as const
/** Tre blocchi da tanti fotogrammi: vale quello di mezzo. Prima se ne buttano via un po', che preparano ciò che da lì si vede per la prima volta. */
const BLOCKS = 3, FRAMES = 100, WARM = 30
/** Quanti clienti devono esserci, e dopo quanti secondi dall'apertura si rinuncia. */
const PEOPLE = 50, PATIENCE = 1800

export interface Row { readonly quality: Quality; readonly view: keyof typeof VIEWS; readonly ms: number; readonly calls: number; readonly triangles: number; readonly width: number; readonly height: number; readonly memory: number }
export interface Measures { readonly card: string; readonly browser: string; readonly window: readonly [width: number, height: number]; readonly people: number; readonly script: number; readonly rows: readonly Row[] }

/** `full-plan` con le regole vere, portato avanti fino a quando dentro ci sono abbastanza clienti. */
export function fullShop(): RealShop {
  const shop = new RealShop('full-plan', [[0, { do: 'shop.open' }]]), opened = shop.now
  shop.paused = false
  // si guarda ogni dieci secondi: contarli costa più che andare avanti
  while (shop.snapshot().people.length < PEOPLE) {
    if (shop.now - opened > PATIENCE * 1000) throw new Error(`dopo ${PATIENCE} secondi i clienti non sono ancora ${PEOPLE}`)
    for (const until = shop.now + 10_000; shop.now < until;) shop.advance(shop.now + STEP)
    shop.takeFrame()
  }
  return shop
}

/** `says`: a chi dire a che punto siamo. `memory`: quanta memoria della scheda è occupata adesso. */
export async function measure(gauge: Gauge, shop: RealShop, memory: () => number, says: (what: string) => void): Promise<Measures> {
  let step = 0, left = 0
  /** Le novità dei prossimi fotogrammi, preparate prima: nel gioco le regole hanno un processo loro, e il loro tempo qui non si conta. */
  const ahead = (frames: number): ((frame: number) => void) => {
    const news = new Map<number, Frame>()
    for (let frame = 0; frame < frames; frame++) for (left += 1000 / 60; left >= STEP; left -= STEP) {
      shop.advance(shop.now + STEP)
      news.set(frame, { step: ++step, pace: 1, ...shop.takeFrame() })
    }
    return (frame) => { const now = news.get(frame); if (now) gauge.world.frame(now) }
  }
  const rows: Row[] = []
  for (const quality of QUALITIES) {
    gauge.world.settings({ quality, language: 'it', calm: false })
    for (const view of Object.keys(VIEWS) as (keyof typeof VIEWS)[]) {
      says(`misuro: ${quality}, ${view}`)
      // così la pagina scrive a che punto siamo
      await new Promise((go) => { requestAnimationFrame(() => setTimeout(go, 0)) })
      gauge.look(VIEWS[view])
      gauge.block(WARM, ahead(WARM))
      const blocks = Array.from({ length: BLOCKS }, () => gauge.block(FRAMES, ahead(FRAMES))).sort((a, b) => a.ms - b.ms), { width, height } = gauge.screen
      rows.push({ quality, view, ms: blocks[BLOCKS >> 1].ms, calls: Math.max(...blocks.map(({ calls }) => calls)), triangles: Math.max(...blocks.map(({ triangles }) => triangles)), width, height, memory: memory() })
    }
  }
  const { usedJSHeapSize: script = 0 } = (performance as { memory?: { usedJSHeapSize: number } }).memory ?? {}
  return { card: gauge.screen.card, browser: navigator.userAgent, window: [window.innerWidth, window.innerHeight], people: shop.snapshot().people.length, script, rows }
}
