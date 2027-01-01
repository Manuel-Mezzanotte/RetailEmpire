// Una pagina finta, per provare la porta del negozio senza browser: la tela, i fotogrammi e il mouse li comanda la prova.
import type { Cell, Edge } from '@/shared/basics'
import type { Snapshot } from '@/shared/snapshot'
import type { Thing, WorldEvent } from '@/shared/world'
import { Camera } from '../../src/world/camera'
import { cellAt, cellsOf, edgeNear, onGrid } from '../../src/world/grid'
import type { Painter, Scene } from '../../src/world/stage'
import { createStage } from '../../src/world/stage'
import { getFurniture } from '@/catalog'

const WIDTH = 1200, HEIGHT = 800
/** La tela non comincia nell'angolo della pagina: così si vede se qualcuno confonde i due punti di partenza. */
const LEFT = 40, TOP = 30

type Listener = (event: Record<string, unknown>) => void
interface Pointer { x: number; y: number; button: number }

/** Chi disegna: di solito guarda dritto in giù, come la mappa piatta, e conta quante volte glielo chiedono. */
class TestPainter implements Painter {
  constructor(readonly camera: Camera) {}
  scene: Scene | null = null
  drawn = 0
  closed = false
  /** Quando arrivano i modelli: di solito subito. */
  models: Promise<void> = Promise.resolve()
  async load(_: Scene, progress: (done: number) => void): Promise<void> {
    await this.models
    progress(1000)
  }
  build(scene: Scene): void { this.scene = scene }
  changed(): void { /* niente da rifare */ }
  resize(): void { /* la tela è finta */ }
  settings(): void { /* idem */ }
  thingAt(x: number, y: number): Thing | null {
    const ground = this.camera.ground(x, y)
    if (!ground || !this.scene) return null
    const cell = cellAt(ground.x, ground.z, 0)
    for (const { now } of this.scene.play.shop.furniture.values()) {
      if (cellsOf(now.place, getFurniture(now.model)).some(({ col, row }) => col === cell.col && row === cell.row)) return { furniture: now.id }
    }
    return { cell }
  }
  walkAt(x: number, y: number): Cell | null {
    const ground = this.camera.ground(x, y), cell = ground && cellAt(ground.x, ground.z, 0)
    return cell && onGrid(cell) ? cell : null
  }
  edgeAt(x: number, y: number): { edge: Edge; side: 0 | 1 } | null {
    const ground = this.camera.ground(x, y)
    return ground && edgeNear(ground.x, ground.z, 0)
  }
  /** Il muro sotto il puntatore: guardando dritto in giù non se ne vede nessuno, e lo decide la prova. */
  wall: { edge: Edge; side: 0 | 1 } | null = null
  wallAt(): { edge: Edge; side: 0 | 1 } | null { return this.wall }
  /** Ciò che si vedeva l'ultima volta che ha disegnato, e quanto tempo è passato fin qui nel negozio, in secondi. */
  seen = { mark: false, ghosts: 0 }
  lived = 0
  draw(_: number, lived: number): boolean {
    this.drawn++
    this.lived += lived
    this.seen = { mark: !!this.scene?.mark, ghosts: this.scene?.hand.accepted.length ?? 0 }
    return false
  }
  picture(): Promise<null> { return Promise.resolve(null) }
  close(): void { this.closed = true }
}

export function openPage(camera = new Camera(() => 0)) {
  const listeners = new Map<string, Listener>(), everywhere = new Map<string, Listener>()
  const listening = (to: Map<string, Listener>) => ({
    addEventListener: (name: string, listener: Listener) => { to.set(name, listener) },
    removeEventListener: (name: string) => { to.delete(name) },
  })
  const canvas = {
    clientWidth: WIDTH, clientHeight: HEIGHT, style: {}, dataset: {}, ownerDocument: listening(everywhere), ...listening(listeners),
    getBoundingClientRect: () => ({ left: LEFT, top: TOP, width: WIDTH, height: HEIGHT }),
    setPointerCapture: () => {},
  }
  let waiting: ((now: number) => void) | null = null, now = 0, watched: (() => void) | null = null
  Object.assign(globalThis, {
    ResizeObserver: class { constructor(private readonly resized: () => void) {} observe(): void { watched = this.resized } disconnect(): void { watched = null } },
    requestAnimationFrame: (next: (now: number) => void) => { waiting = next; return 1 },
    cancelAnimationFrame: () => { waiting = null },
  })
  // l'orologio della pagina va avanti solo con i fotogrammi: è lo stesso degli eventi del mouse
  performance.now = () => now
  const events: WorldEvent[] = [], painter = new TestPainter(camera)
  const world = createStage(canvas as unknown as HTMLCanvasElement, (event) => events.push(event), painter)

  const mouse: Pointer = { x: 0, y: 0, button: 0 }
  /** `beside`: il mouse non è sul negozio, e la tela non sente niente. */
  const fire = (name: string, more: Record<string, unknown> = {}, beside = false): void => {
    const event = { clientX: mouse.x + LEFT, clientY: mouse.y + TOP, button: mouse.button, pointerId: 1, timeStamp: now, ctrlKey: false, shiftKey: false, preventDefault: () => {}, ...more }
    everywhere.get(name)?.(event)
    if (!beside) listeners.get(name)?.(event)
  }
  const page = {
    world, events, painter,
    /** Che cosa sta ancora ascoltando: i gesti del mouse, la misura della tela, il prossimo fotogramma. */
    get awake(): string[] { return [...listeners.keys(), ...everywhere.keys(), ...(watched ? ['resize'] : []), ...(waiting ? ['frame'] : [])] },
    async open(all: Snapshot): Promise<void> {
      // chi apre una partita ha appena premuto un pulsante: il mouse nella pagina c'è già
      fire('pointermove', {}, true)
      const opening = world.open(all, null)
      let over = false
      const end = (): void => { over = true }
      opening.then(end, end)
      // chi apre aspetta che la pagina disegni: intanto i fotogrammi vanno avanti
      while (!over) {
        if (waiting) page.frames()
        await new Promise((wake) => setImmediate(wake))
      }
      await opening
    },
    /** Passano `count` fotogrammi, sessanta al secondo. */
    frames(count = 1, each?: (frame: number) => void): void {
      for (let i = 0; i < count; i++) {
        each?.(i)
        now += 1000 / 60
        const next = waiting
        waiting = null
        next?.(now)
      }
    },
    /** La finestra cambia misura. */
    resize(width: number, height: number): void { Object.assign(canvas, { clientWidth: width, clientHeight: height }); watched?.() },
    /** Il browser si blocca, o la pagina resta nascosta. */
    freeze(seconds: number): void { now += seconds * 1000 },
    /** La pagina sparisce, o torna davanti. */
    look(): void { fire('visibilitychange', {}, true) },
    /** Il mouse va su un punto del pavimento, in metri. */
    pointAt(x: number, z: number): void {
      Object.assign(mouse, painter.camera.toScreen(x, 0, z))
      fire('pointermove')
    },
    down(button = 0, more = {}): void { mouse.button = button; fire('pointerdown', more) },
    move(x: number, y: number): void { mouse.x += x; mouse.y += y; fire('pointermove') },
    /** Il mouse sta sopra il tablet, proprio dove dietro c'è quel punto del pavimento. */
    overTablet(x: number, z: number): void {
      Object.assign(mouse, painter.camera.toScreen(x, 0, z))
      fire('pointermove', {}, true)
    },
    /** Il mouse esce dal negozio, per esempio su una barra. */
    leave(): void { fire('pointerleave') },
    up(more = {}): void { fire('pointerup', more) },
    click(more = {}): void { page.down(0, more); page.up(more) },
    rightClick(): void { page.down(2); page.up() },
    wheel(more: Record<string, unknown>): void { fire('wheel', { deltaY: 0, deltaMode: 0, ...more }) },
    /** Gli avvisi di un tipo, in ordine. */
    told<Is extends WorldEvent['is']>(is: Is): Extract<WorldEvent, { is: Is }>[] {
      return events.filter((event) => event.is === is) as Extract<WorldEvent, { is: Is }>[]
    },
  }
  return page
}
