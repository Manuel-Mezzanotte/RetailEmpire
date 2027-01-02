// Che cosa è rimasto acceso in una pagina: serve a provare che chi chiude una schermata spegne tutto.
import type { Page } from 'playwright-core'

/**
 * Prima che la pagina parta, si mette fra lei e il browser e conta. È un testo e non una funzione: tsx, a una funzione con un nome,
 * aggiunge una cosa sua che nella pagina non c'è.
 */
const COUNT = `(() => {
  const now = { frames: 0, timers: new Set(), listeners: new Map(), watchers: new Set(), contexts: [] }
  window.__runs = () => ({
    timers: now.timers.size,
    listeners: [...now.listeners.values()].reduce((sum, set) => sum + set.size, 0),
    watchers: now.watchers.size,
    graphics: now.contexts.filter((context) => !context.isContextLost()).length,
    canvases: document.querySelectorAll('canvas').length,
  })
  window.__opened = () => now.contexts.length
  window.__shown = () => now.contexts.filter((context) => !context.isContextLost() && context.canvas.isConnected).length
  window.__frames = () => now.frames

  const frame = window.requestAnimationFrame
  window.requestAnimationFrame = (run) => { now.frames++; return frame.call(window, run) }
  const start = window.setInterval, stop = window.clearInterval
  window.setInterval = (...all) => { const id = start.apply(window, all); now.timers.add(id); return id }
  window.clearInterval = (id) => { now.timers.delete(id); stop.call(window, id) }

  // ascoltare due volte la stessa cosa con la stessa funzione vale una volta sola
  const key = (type, how) => type + (typeof how === 'object' && how ? !!how.capture : !!how)
  for (const target of [window, document]) {
    const add = target.addEventListener, remove = target.removeEventListener, name = target === window ? 'window ' : 'document '
    target.addEventListener = function (type, run, how) {
      const at = name + key(type, how)
      if (run && !(typeof how === 'object' && how?.once)) now.listeners.set(at, (now.listeners.get(at) ?? new Set()).add(run))
      return add.call(target, type, run, how)
    }
    target.removeEventListener = function (type, run, how) { now.listeners.get(name + key(type, how))?.delete(run); return remove.call(target, type, run, how) }
  }

  const Watcher = window.ResizeObserver
  window.ResizeObserver = class extends Watcher {
    observe(...all) { now.watchers.add(this); return super.observe(...all) }
    disconnect() { now.watchers.delete(this); return super.disconnect() }
  }

  const context = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (...all) {
    const got = context.apply(this, all)
    if (got && String(all[0]).startsWith('webgl') && !now.contexts.includes(got)) now.contexts.push(got)
    return got
  }
})()`

export interface Runs {
  /** Orologi che si ripetono, ascolti su finestra e documento, misure tenute d'occhio. */
  readonly timers: number; readonly listeners: number; readonly watchers: number
  /** Schede grafiche ancora in mano, e tele nella pagina. */
  readonly graphics: number; readonly canvases: number
  /** Processi accesi. */
  readonly workers: number
  /** Se si continua a chiedere fotogrammi. */
  readonly drawing: boolean
}

declare const window: { __runs(): Omit<Runs, 'workers' | 'drawing'>; __frames(): number; __opened(): number; __shown(): number }

/** Ricarica la pagina con il conto dentro. */
export async function startCounting(page: Page): Promise<void> {
  await page.addInitScript(COUNT)
  await page.reload()
}
/** Che cosa è acceso adesso. */
export async function whatRuns(page: Page): Promise<Runs> {
  // l'ultimo fotogramma chiesto prima di chiudere può arrivare ancora: da qui in poi non se ne devono chiedere altri
  await page.waitForTimeout(100)
  const before = await page.evaluate(() => window.__frames())
  await page.waitForTimeout(300)
  const after = await page.evaluate(() => window.__frames())
  return { ...(await page.evaluate(() => window.__runs())), workers: page.workers().length, drawing: after > before }
}
/** Le schede grafiche: quante se ne sono prese in tutto, quante sono ancora in mano, e quante di queste disegnano una tela della pagina. */
export const graphicsCards = (page: Page): Promise<{ taken: number; held: number; shown: number }> =>
  page.evaluate(() => ({ taken: window.__opened(), held: window.__runs().graphics, shown: window.__shown() }))
