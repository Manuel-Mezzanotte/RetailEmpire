// Il contatore della scena di carico (docs/tecnica/negozio-3d.md, 9 e 10): lo stesso negozio e lo stesso disegno del gioco, fatti andare senza
// aspettare lo schermo.
import type { WorldEvent } from '../shared/world'
import { Drawing } from './drawing'
import type { ModelSource } from './model'
import { siteModels } from './models'
import type { Staged } from './stage'
import { createStage } from './stage'

/** Quanto costa un fotogramma. Il tempo è quello medio del blocco; chiamate e triangoli sono quelli del fotogramma più pesante. */
export interface Block { readonly ms: number; readonly calls: number; readonly triangles: number }

export class Gauge {
  readonly world: Staged
  private readonly drawing: Drawing

  constructor(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void, { models = siteModels() }: { readonly models?: ModelSource } = {}) {
    this.drawing = new Drawing(canvas, tell, models)
    this.world = createStage(canvas, tell, this.drawing)
  }
  get screen(): Drawing['screen'] { return this.drawing.screen }
  /** Mette la vista lì, subito. */
  look(view: Parameters<Drawing['camera']['place']>[0]): void { this.drawing.camera.place(view) }

  /** Disegna `frames` fotogrammi e aspetta che la scheda li finisca. `each` è chiamata prima di ognuno: arrivano le novità dalle regole. */
  block(frames: number, each: (frame: number) => void): Block {
    let calls = 0, triangles = 0
    const count = (): void => { const { cost } = this.drawing; calls = Math.max(calls, cost.calls); triangles = Math.max(triangles, cost.triangles) }
    this.drawing.wait()
    const since = performance.now()
    this.world.run(frames, (frame) => { if (frame) count(); each(frame) })
    this.drawing.wait()
    const ms = (performance.now() - since) / frames
    count()
    return { ms, calls, triangles }
  }
}
