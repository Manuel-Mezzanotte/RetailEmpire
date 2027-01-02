// Le misure della scena di carico (docs/tecnica/negozio-3d.md, 10): per ogni qualità, e da vicino, dalla distanza normale e da lontano, quanto
// costa un fotogramma. Le legge anche `npm run world:limits`.
import { STEP } from '../../../catalog'
import type { Frame } from '../../../shared/frame'
import index from '../../../../public/models/index.json'
import { Crowd, RealShop, type AnyShop, type Size } from '../../../stand-in/world'
import { siteModels, type Gauge, type ModelSource } from '../../../world'

const QUALITIES = ['high', 'medium', 'low'] as const
type Quality = (typeof QUALITIES)[number]
/** Il centro della sala, visto un po' di lato: distanza dalla telecamera, in metri, e giro. */
const VIEWS = { near: { distance: 13, turn: Math.PI / 9 }, normal: { distance: 28, turn: (Math.PI * 5) / 36 }, far: { distance: 92, turn: Math.PI / 9 } } as const
const MIDDLE = { x: 56, z: 73 }, MIDDLE_OF_CROWD = { x: 61, z: 53 }
/** Tre blocchi da tanti fotogrammi: vale quello di mezzo. Prima se ne buttano via un po', che preparano ciò che da lì si vede per la prima volta. */
const BLOCKS = 3, FRAMES = 100, WARM = 30
/** Quanti clienti devono esserci, e dopo quanti secondi dall'apertura si rinuncia. */
const PEOPLE = 50, PATIENCE = 1800

/**
 * Il ritmo vero: quanti secondi si guarda, e quanto può durare un fotogramma prima di contare come lungo, in millesimi. Il primo secondo non
 * conta: i blocchi hanno tenuto fermo il browser, e l'ora del suo primo fotogramma è ancora quella di prima.
 */
const WATCH = 4, SETTLES = 1, LONG = 20

/** Le scene con la gente finta (docs/tecnica/negozio-3d.md, 9): `full` è quella di `full-plan`, con le regole vere. */
export const SCENES = {
  50: { people: 50, furniture: 40, shapes: 8 }, 100: { people: 100, furniture: 100, shapes: 16 }, 200: { people: 200, furniture: 200, shapes: 24 }, 400: { people: 400, furniture: 300, shapes: 40 },
  worst: { people: 600, furniture: 330, shapes: 40 },
} as const satisfies Readonly<Record<string, Size>>
export type SceneName = keyof typeof SCENES | 'full'

/** Quattro secondi al ritmo dello schermo: quanti fotogrammi al secondo, il più lungo in millesimi, e quanti più lunghi di 20. */
export interface Rhythm { readonly fps: number; readonly longest: number; readonly slow: number }
export interface Row { readonly rhythm: Rhythm | null; readonly quality: Quality; readonly view: keyof typeof VIEWS; readonly ms: number; readonly calls: number; readonly triangles: number; readonly width: number; readonly height: number; readonly memory: number }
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

/**
 * I modelli del sito; al posto di una forma che non c'è ancora, una di quelle che ci sono, con un altro nome: per il disegno conta come un'altra
 * forma, con la sua serie. *Perché:* a fine gioco le forme sono 40 e più, oggi ce n'è la metà.
 */
export function borrowed(): ModelSource {
  const site = siteModels(), had = Object.keys(index.files).filter((key) => key.startsWith('shapes/shape-')), lent = new Map<string, string>()
  return {
    ...site,
    async load(key) {
      if (!key.startsWith('shapes/shape-') || Object.hasOwn(index.files, key)) return site.load(key)
      lent.set(key, lent.get(key) ?? had[lent.size % had.length])
      return site.load(lent.get(key) ?? had[0])
    },
  }
}
/** Le persone sono quelle che si vedono: una parte va dietro a un'altra, come in un negozio vero (AS-82). */
export const crowded = (scene: keyof typeof SCENES): Crowd => new Crowd({ ...SCENES[scene], groups: true })

/** `says`: a chi dire a che punto siamo. `memory`: quanta memoria della scheda è occupata adesso. */
export async function measure(gauge: Gauge, shop: AnyShop, memory: () => number, says: (what: string) => void, crowd: boolean): Promise<Measures> {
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
  /** Al ritmo vero le novità arrivano dieci volte al secondo, come dal processo delle regole; anche queste sono già pronte. */
  const watch = async (): Promise<Rhythm> => {
    const lasts = SETTLES + WATCH, many = Math.ceil(((lasts + 1) * 1000) / STEP), times: number[] = []
    const news = Array.from({ length: many }, () => { shop.advance(shop.now + STEP); return { step: ++step, pace: 1, ...shop.takeFrame() } })
    await new Promise<void>((done) => {
      const beat = (now: number): void => {
        times.push(now)
        const since = now - times[0]
        while (news.length && since >= (many - news.length) * STEP) gauge.world.frame(news.splice(0, 1)[0])
        if (since < lasts * 1000) requestAnimationFrame(beat)
        else done()
      }
      requestAnimationFrame(beat)
    })
    // ciò che resta si consegna adesso: nei messaggi non deve mancare niente
    for (const left of news) gauge.world.frame(left)
    const counted = times.filter((time) => time - times[0] >= SETTLES * 1000), gaps = counted.slice(1).map((time, i) => time - counted[i])
    return { fps: (gaps.length * 1000) / (counted[counted.length - 1] - counted[0]), longest: Math.max(...gaps), slow: gaps.filter((gap) => gap > LONG).length }
  }
  const rows: Row[] = []
  for (const quality of QUALITIES) {
    gauge.world.settings({ quality, language: 'it', calm: false })
    for (const view of Object.keys(VIEWS) as (keyof typeof VIEWS)[]) {
      says(`misuro: ${quality}, ${view}`)
      // così la pagina scrive a che punto siamo
      await new Promise((go) => { requestAnimationFrame(() => setTimeout(go, 0)) })
      gauge.look({ ...(crowd ? MIDDLE_OF_CROWD : MIDDLE), ...VIEWS[view] })
      gauge.block(WARM, ahead(WARM))
      const blocks = Array.from({ length: BLOCKS }, () => gauge.block(FRAMES, ahead(FRAMES))).sort((a, b) => a.ms - b.ms), { width, height } = gauge.screen
      // il giro di ogni unione non lo guarda: durerebbe quaranta secondi in più
      rows.push({ rhythm: crowd ? await watch() : null, quality, view, ms: blocks[BLOCKS >> 1].ms, calls: Math.max(...blocks.map(({ calls }) => calls)), triangles: Math.max(...blocks.map(({ triangles }) => triangles)), width, height, memory: memory() })
    }
  }
  const { usedJSHeapSize: script = 0 } = (performance as { memory?: { usedJSHeapSize: number } }).memory ?? {}
  return { card: gauge.screen.card, browser: navigator.userAgent, window: [window.innerWidth, window.innerHeight], people: shop.snapshot().people.length, script, rows }
}
