// La porta del negozio (docs/tecnica/formati.md, 11), uguale per il mondo vero e per la mappa piatta: il giro dei fotogrammi, il
// mouse, la mano, gli avvisi alla pagina. Chi disegna sta dietro a `Painter`, e legge tutto da `Scene`.
import { getFurniture, getStructure } from '../catalog'
import type { Cell, Edge, Facing, PerMille, Place } from '../shared/basics'
import { COLUMNS, cellFrom } from '../shared/basics'
import type { PaintSpot } from '../shared/commands'
import type { PageState } from '../shared/envelopes'
import type { Change, Frame } from '../shared/frame'
import type { Reply } from '../shared/reasons'
import type { Snapshot } from '../shared/snapshot'
import type { Held, Preview, Thing, World, WorldEvent } from '../shared/world'
import type { Camera } from './camera'
import { NORMAL_DISTANCE } from './camera'
import { FrameRate } from './frame-rate'
import { areaOf, cellAt, edgeKey, edgeLine, landOf, onGrid, standing } from './grid'
import { Hand } from './hand'
import type { Button, Gestures, Spot } from './mouse'
import { listenToMouse } from './mouse'
import { Noises, type Source } from './noises'
import type { Part } from './painting'
import { cellFacing, firstOf, roomIn, tintAt } from './painting'
import type { EdgeSeen } from './picking'
import { byWall, judge } from './placing'
import { Playback } from './playback'
import { inWords, report } from './report'
import type { About } from './things'
import { aboutOf, boxOf, pieceAt, sameAbout, sameThing, whereIs } from './things'

export type Settings = Parameters<World['settings']>[0]
export type Look = Parameters<World['view']>[0]

/** Tutto ciò che serve per disegnare. Chi disegna legge e basta. */
export interface Scene {
  readonly play: Playback
  readonly camera: Camera
  readonly hand: Hand
  /** Ciò che si potrebbe sentire (7.8). */
  readonly noises: Noises
  settings: Settings
  look: Look
  /** Ciò che il mouse indica, e ciò che è scelto (AS-101). */
  over: Thing | null
  selected: Thing | null
  preview: Preview | null
  /** Le regole hanno già detto di sì a ciò che si prova: resta così finché non arriva la cosa vera, ma non è più da scegliere. */
  applied: boolean
  /** Dove si è mandato il proprietario: un cerchietto che dura `MARK` secondi (SC-38). */
  mark: { readonly cell: Cell; left: number } | null
  /** Che cosa dipingerebbe il pennello, o da che cosa prenderebbe il colore il contagocce. */
  brush: PaintSpot | null
  /** I muri stanno su: per i pulsanti «Muri» e «Fuori», o da soli con un pezzo di muro o il pennello in mano, e guardando che cosa si demolirebbe (AS-54, AS-142). */
  readonly wallsUp: boolean
}

/** Chi disegna: il mondo vero, o la mappa piatta. */
export interface Painter {
  readonly camera: Camera
  /** Scarica ciò che serve a disegnare una partita. `progress`: quanto ne è arrivato. */
  load(scene: Scene, progress: (done: PerMille) => void): Promise<void>
  /** Prepara la partita appena scaricata: da qui in poi si disegna. */
  build(scene: Scene): void
  /** Un cambiamento è appena entrato nella copia del negozio. */
  changed(change: Change): void
  /** La finestra, in punti della pagina. */
  resize(width: number, height: number): void
  settings(now: Settings): void
  /** Che cosa c'è sotto un punto dello schermo; sul pavimento, la casella. `null` fuori dal terreno. */
  thingAt(x: number, y: number): Thing | null
  /** La casella in cui mandare il proprietario con un clic destro lì (SC-38); `null` fuori dal terreno. */
  walkAt(x: number, y: number): Cell | null
  /** Il bordo di casella più vicino a un punto dello schermo, e da che lato lo si guarda. */
  edgeAt(x: number, y: number): EdgeSeen | null
  /** Il muro che si vede lì, se se ne vede uno. */
  wallAt(x: number, y: number): EdgeSeen | null
  /**
   * `lived`: quanto ne è passato nel negozio, cioè niente se il gioco è fermo. `true`: qualcosa si muove ancora per conto suo, come un muro che
   * scende, e serve un altro fotogramma.
   */
  draw(seconds: number, lived: number): boolean
  picture(): Promise<Uint8Array<ArrayBuffer> | null>
  close(): void
}

/** Quanto dura il cerchietto di SC-38, in secondi; quanto è largo all'inizio e alla fine, in metri. */
export const MARK = 0.9
const CIRCLE = { from: 1.2, to: 0.4 }
/** Com'è quando gli restano `left` secondi: si stringe sul punto, in fretta all'inizio, e alla fine svanisce (AS-101). */
export function circleAt(left: number): { readonly size: number; readonly alpha: number } {
  const part = left / MARK
  return { size: CIRCLE.to + (CIRCLE.from - CIRCLE.to) * part * part, alpha: Math.min(1, part * 2) }
}
/** Un fotogramma non può valere di più, in secondi: dopo una pausa del browser non si recupera tutto insieme. */
const LONGEST_FRAME = 0.1
const SIXTIETH = 1 / 60
/** Quanto ci si avvicina volando verso una cosa: abbastanza per riconoscerla, senza perdere ciò che ha intorno. */
const FLY_DISTANCE = 16
/**
 * Ciò che si è appena preso non si è ancora visto: un clic non lo posa finché il puntatore non si è spostato di tanti punti, o non sono passati
 * questi millesimi di secondo veri (CO-42). *Perché:* il secondo colpo di un doppio clic su «Compra» cade sul negozio che c'era sotto il tablet.
 */
const UNSEEN = { points: 10, time: 500 }
/** Ogni quanti metri si guarda che cosa c'è sotto il pennello: così un gesto veloce non salta nessuna casella. */
const BRUSH_STEP = 0.4
/** Quanto può tardare ciò che le regole hanno accettato, in secondi: come per una sagoma. */
const LONGEST_WAIT = 3
/** Ciò che si può volere contro un muro: sta sul pavimento di una stanza, o appeso. Sul piazzale i muri non contano. */
const BY_WALLS: readonly string[] = ['floor', 'wall']

/** Il negozio, con in più ciò che serve a chi lo misura (`gauge.ts`). */
export interface Staged extends World {
  /** Tanti fotogrammi uno dietro l'altro, un sessantesimo di secondo l'uno, senza aspettare lo schermo. `each` è chiamata prima di ognuno. */
  run(frames: number, each: (frame: number) => void): void
}

export function createStage(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void, painter: Painter): Staged {
  return new Stage(canvas, tell, painter)
}

class Stage implements Staged, Gestures {
  private readonly camera: Camera
  private readonly hand = new Hand()
  private scene: Scene | null = null
  private now: Settings = { quality: 'medium', language: 'it', calm: false }
  private look: Look = { floor: 0, walls: 'low', from: 'inside', grid: false }
  private pointer: Spot | null = null
  private pointerMoved = false
  /** Dov'è il puntatore nella pagina, anche se non è sul negozio. */
  private mouse = { x: NaN, y: NaN }
  /** Dov'era il puntatore quando si è preso ciò che si ha in mano, e quando. `null`: ormai la sagoma si è vista. */
  private unseen: { readonly x: number; readonly y: number; readonly since: number } | null = null
  /** Un tasto del mouse è giù, e su che cosa sta lavorando. */
  private pressed: 'camera' | 'brush' | null = null
  /** L'ultimo punto toccato dal pennello, e ciò che questo gesto ha già dipinto. */
  private brushAt: { x: number; y: number } | null = null
  private readonly painted = new Set<string>()
  private spots: PaintSpot[] = []
  /** Quanto può ancora aspettare ciò che le regole hanno accettato, in secondi. */
  private keeping = 0
  /** Ciò che si è appena detto alla pagina, per non ripeterlo. */
  private told = { heldAt: '', asked: false }
  /** Ciò che si è detto della cosa sotto il mouse. */
  private about: About = null
  private dirty = true
  private last = 0
  /** Il prossimo fotogramma, già chiesto al browser; 0 finché il negozio non è pronto. */
  private request = 0
  /** Quanti fotogrammi si fanno davvero. `null`: si è già detto che sono pochi, e in questa partita non si ripete (SC-154). */
  private rate: FrameRate | null = new FrameRate()
  private readonly unlisten: () => void
  private readonly watcher: ResizeObserver

  constructor(private readonly canvas: HTMLCanvasElement, private readonly tell: (event: WorldEvent) => void, private readonly painter: Painter) {
    this.camera = painter.camera
    this.unlisten = listenToMouse(canvas, this)
    canvas.ownerDocument.addEventListener('visibilitychange', this.looked)
    this.watcher = new ResizeObserver(() => this.resize())
    this.watcher.observe(canvas)
    this.resize()
  }

  // ------------------------------------------------------------ la partita
  async open(all: Snapshot, camera: PageState['camera'] | null): Promise<void> {
    const first = !this.scene
    if (this.scene) { this.scene.play.open(all); this.scene.noises.open() }
    else {
      const { camera: view, hand } = this
      const up = (): boolean => this.look.walls === 'high' || this.look.from === 'outside' || (!!hand.what && ('piece' in hand.what || ('brush' in hand.what && hand.what.brush === 'walls'))) || (!!this.scene?.preview && 'remove' in this.scene.preview)
      const play = new Playback(all)
      this.scene = {
        play, camera: view, hand, noises: new Noises(play, view, this.tell), settings: this.now, look: this.look,
        over: null, selected: null, preview: null, applied: false, mark: null, brush: null, get wallsUp() { return up() },
      }
    }
    const { scene } = this
    this.told.asked = false
    this.camera.setLot(landOf(all.structure.lots))
    if (camera) this.camera.place(camera)
    else if (first) this.camera.fly(this.wholeShop(scene, 0), true, 0)
    const says = (doing: 'download' | 'prepare', done: PerMille): void => { if (this.scene === scene) this.tell({ is: 'loading', doing, done }) }
    says('download', 0)
    await this.painter.load(scene, (done) => says('download', done))
    // mentre si scaricava, il negozio può essere stato chiuso
    if (this.scene !== scene) return
    says('prepare', 0)
    // se il negozio si vede già, la frase non la legge nessuno
    if (!this.request) await shown()
    if (this.scene !== scene) return
    this.painter.build(scene)
    says('prepare', 1000)
    this.dirty = true
    if (this.request) return
    this.last = performance.now()
    this.request = requestAnimationFrame(this.next)
  }

  frame(f: Frame): void {
    // il blocco torna subito alle regole, anche se il messaggio non serve più
    const { scene } = this
    if (scene && !scene.play.receive(f)) this.resync()
    this.tell({ is: 'spare', segments: f.segments })
  }

  close(): void {
    cancelAnimationFrame(this.request)
    this.unlisten()
    this.canvas.ownerDocument.removeEventListener('visibilitychange', this.looked)
    this.watcher.disconnect()
    this.painter.close()
    this.scene = null
  }

  // ------------------------------------------------------------ come si guarda
  settings(s: Settings): void {
    if (s.quality !== this.now.quality) this.rate?.restart()
    this.now = s
    if (this.scene) this.scene.settings = s
    this.painter.settings(s)
    this.dirty = true
  }
  view(v: Look): void {
    this.look = v
    this.camera.view.floor = v.floor
    this.camera.keepAbove(v.from === 'outside', this.now.calm)
    if (this.scene) this.scene.look = v
    this.dirty = true
  }
  steer(s: Parameters<World['steer']>[0]): void { this.camera.steer(s) }
  covered(by: Parameters<World['covered']>[0]): void {
    const before = this.camera.free.width
    this.camera.covered(by)
    // si è aperta una scheda: ciò che si è scelto non le deve restare sotto
    if (this.camera.free.width < before) this.reveal()
    this.dirty = true
  }
  private reveal(): void {
    const { scene } = this, box = scene?.selected && boxOf(scene.play, scene.selected)
    if (box) this.camera.reveal(box.area, box.top, this.now.calm)
  }

  flyTo(where: Thing | 'all' | 'owner'): void {
    const { scene } = this
    if (!scene) return
    // la prima inquadratura, con l'ingresso verso chi gioca: anche se intanto la si è girata (AS-50)
    if (where === 'all') { this.camera.fly(this.wholeShop(scene, 0), this.now.calm); return }
    const at = whereIs(scene.play, where === 'owner' ? { owner: true } : where)
    if (at) this.camera.flyTo({ ...at, distance: Math.min(this.camera.saved().distance, FLY_DISTANCE) }, this.now.calm)
  }

  // ------------------------------------------------------------ che cosa c'è in mano, che cosa è scelto
  hold(what: Held | null): void {
    // una cosa appena presa guarda verso chi gioca; una che si sposta, dove guardava
    const quarter = Math.round(this.camera.saved().turn / (Math.PI / 2))
    const moving = what && 'model' in what && what.moving !== undefined ? this.scene?.play.shop.furnitureById(what.moving) : null
    this.hand.hold(what, moving ? moving.now.place.facing : ((((2 - quarter) % 4) + 4) % 4) as Facing)
    if (this.scene) this.scene.brush = null
    this.unseen = what && { ...this.mouse, since: performance.now() }
    this.told.heldAt = ''
    this.pointerMoved = true
    this.dirty = true
  }
  turn(): void { if (this.hand.turn()) this.dirty = this.pointerMoved = true }
  select(thing: Thing | null): void {
    if (this.scene) this.scene.selected = thing
    // con la scheda già aperta si passa da una cosa all'altra: vale anche per la nuova
    this.reveal()
    this.dirty = true
  }
  preview(what: Preview | null): void {
    const { scene } = this
    // dopo «Applica» la pagina non prova più niente, ma le tinte vere arrivano un attimo dopo: fino ad allora restano queste
    if (scene && !(scene.applied && !what)) {
      scene.preview = what
      scene.applied = false
    }
    this.dirty = true
  }
  /** Se la mano non aspettava niente, la risposta era per ciò che si prova: «Applica», o «Demolisci». */
  answer(reply: Reply): void {
    const { scene, hand: { asked } } = this
    if (reply.ok && !asked && scene?.preview) {
      scene.applied = true
      this.keeping = LONGEST_WAIT
    }
    this.hand.answer(reply)
    // un muro che cambia non fa rumore; uno che non si può mettere sì
    if (scene && asked && (!reply.ok || 'model' in asked.what)) scene.noises.hear(reply.ok ? 'place' : 'denied', middleOf(asked.what, asked.at))
    this.pointerMoved = true
    this.dirty = true
  }
  /** Un'immagine non ferma mai un salvataggio: se non riesce, si salva senza. */
  async picture(): Promise<Uint8Array<ArrayBuffer> | null> {
    try {
      return await this.painter.picture()
    } catch (error) {
      report(error)
      return null
    }
  }

  // ------------------------------------------------------------ il giro dei fotogrammi
  private readonly next = (now: number): void => {
    if (!this.scene) return
    this.request = requestAnimationFrame(this.next)
    const seconds = Math.min(LONGEST_FRAME, Math.max(0, (now - this.last) / 1000))
    this.last = now
    this.watchRate(now)
    try {
      this.advance(this.scene, seconds)
    } catch (error) {
      cancelAnimationFrame(this.request)
      report(error)
      this.tell({ is: 'broken', message: inWords(error) })
    }
  }

  /** La pagina è sparita, o è tornata davanti: a pagina nascosta il browser non disegna, e il computer non c'entra. */
  private readonly looked = (): void => this.rate?.restart()
  /** Il computer fa fatica: si dice una volta sola. In «Bassa» no, perché più in giù non si va. */
  private watchRate(now: number): void {
    const fps = this.now.quality === 'low' ? null : this.rate?.frame(now) ?? null
    if (fps === null) return
    this.rate = null
    this.tell({ is: 'slow', fps })
  }

  run(frames: number, each: (frame: number) => void): void {
    const { scene } = this
    if (!scene || !this.request) throw new Error('il negozio non è ancora aperto')
    for (let frame = 0; frame < frames; frame++) {
      each(frame)
      this.dirty = true
      this.advance(scene, SIXTIETH)
    }
    // il prossimo fotogramma dello schermo non deve recuperare quelli fatti qui
    this.last = performance.now()
  }

  private advance(scene: Scene, seconds: number): void {
    const { play, hand } = scene
    // A gioco fermo va avanti solo ciò che fa chi gioca: la vista, i muri, il segno per terra. *Perché:* in pausa si ridisegna ogni tanto, per
    // esempio passando sopra un arredo, e a ogni fotogramma la gente farebbe un pezzetto di strada (7.6).
    const still = play.clock.still, lived = still ? 0 : seconds
    play.tick(lived, (change) => {
      hand.arrived(change)
      if (change.is === 'structure' && scene.applied) this.applied(scene)
      if (change.is === 'structure') this.camera.setLot(landOf(change.structure.lots))
      // dove si è cliccato c'era un arredo: il segno va dove il proprietario arriva davvero (SC-38)
      if (change.is === 'path' && scene.mark && change.cells.length) scene.mark = { ...scene.mark, cell: cellFrom(change.cells[change.cells.length - 1]) }
      this.painter.changed(change)
      scene.noises.changed(change)
      // la pianta o il saldo sono cambiati: la sagoma va giudicata di nuovo
      if (change.is === 'furniture' || change.is === 'structure' || change.is === 'balance' || change.is === 'dock') this.pointerMoved = true
      this.dirty = true
    })
    if (play.broken) this.resync()
    // ciò che sparisce da solo va cancellato, e in pausa nessun altro ridisegna
    if (hand.tick(seconds)) this.dirty = true
    if (scene.applied && (this.keeping -= seconds) <= 0) this.applied(scene)
    if (scene.mark && (scene.mark.left -= seconds) <= 0) { scene.mark = null; this.dirty = true }
    const moved = this.camera.tick(seconds)
    scene.noises.tick(seconds)
    if (moved === 'stopped') this.tell({ is: 'camera', camera: this.camera.saved() })
    // con la vista che si muove, un muro che scende o la gente che cammina, sotto il puntatore può arrivare un'altra cosa
    if (this.pointerMoved || this.dirty || moved !== 'still' || !still) this.lookUnder(scene)
    if (!this.dirty && still && moved === 'still' && !scene.mark && !hand.accepted.length) return
    this.dirty = this.painter.draw(seconds, lived)
  }

  /** La cosa vera è arrivata, o ha tardato troppo: ciò che si provava non serve più. */
  private applied(scene: Scene): void {
    scene.preview = null
    scene.applied = false
    this.dirty = true
  }

  /** Che cosa c'è sotto il puntatore: al massimo una volta per fotogramma. */
  private lookUnder(scene: Scene): void {
    const moved = this.pointerMoved
    this.pointerMoved = false
    if (scene.hand.what) this.lookWithHand(scene, moved)
    else {
      const thing = this.pointer && !this.pressed ? lightsUp(this.painter.thingAt(this.pointer.x, this.pointer.y)) : null
      const changed = !sameThing(thing, scene.over), about = aboutOf(scene.play, thing)
      // con il mouse fermo può cambiare ciò che se ne dice, per esempio quanti pezzi restano
      const news = changed || !sameAbout(about, this.about)
      scene.over = thing
      this.about = about
      if (changed) this.dirty = true
      if (this.pointer && (news || (moved && thing))) this.say(this.pointer, { is: 'over', thing, about })
      else if (changed) this.tell({ is: 'over', x: 0, y: 0, thing: null, about: null })
    }
  }

  /** `again`: il posto va giudicato di nuovo, anche se è lo stesso. */
  private lookWithHand(scene: Scene, again: boolean): void {
    const { hand } = scene, { what } = hand
    this.about = null
    if (scene.over) {
      scene.over = null
      this.tell({ is: 'over', x: 0, y: 0, thing: null, about: null })
    }
    if (!what) return
    if ('brush' in what || 'dropper' in what) {
      const { pointer } = this, spot = pointer && ('brush' in what ? this.spotAt(what, pointer.x, pointer.y) : this.dropperAt(pointer.x, pointer.y))
      // lo stesso posto resta lo stesso oggetto: chi disegna guarda solo quello
      if ((spot && spotKey(spot)) !== (scene.brush && spotKey(scene.brush))) {
        scene.brush = spot
        this.dirty = true
      }
      if (this.pressed === 'brush' && 'brush' in what) this.stroke(what)
      return
    }
    // la sagoma sta sempre sotto il puntatore, anche quando a muoversi è la vista: si compra solo dove si vede verde
    const moved = this.aim(scene, what)
    if (!hand.at) {
      if (this.told.heldAt) {
        this.told.heldAt = ''
        this.dirty = true
        this.tell({ is: 'held', x: 0, y: 0, what, at: null, why: null })
      }
      return
    }
    if (moved || again) hand.judged(judge(scene.play, what, hand.at))
    const point = this.ghostPoint(what, hand.at), { why, replaces, after } = hand.verdict
    // si avvisa quando cambia il posto, il motivo, o il punto dello schermo in cui scriverlo
    const now = JSON.stringify([hand.at, why, replaces, after, Math.round(point.x), Math.round(point.y)])
    if (now === this.told.heldAt) return
    this.told.heldAt = now
    this.dirty = true
    this.tell({ is: 'held', x: point.x, y: point.y, what, at: hand.at, why, ...(replaces && { replaces }), ...(after !== undefined && { after }) })
  }

  /** Porta la sagoma dove indica il puntatore. `true` se si è mossa. */
  private aim({ play, hand }: Scene, what: Held): boolean {
    const wall = 'model' in what && this.pointer && BY_WALLS.includes(getFurniture(what.model).stands) ? this.painter.wallAt(this.pointer.x, this.pointer.y) : null
    if (!wall || !('model' in what)) return hand.point(this.targetOf(what))
    const { at, against } = byWall(play, what, wall, hand)
    return hand.point(at, against)
  }
  private targetOf(what: Held): Cell | Edge | null {
    if (!this.pointer) return null
    if ('piece' in what) {
      const near = this.painter.edgeAt(this.pointer.x, this.pointer.y)
      if (!near) return null
      // un pezzo largo più di un bordo si centra sul puntatore
      const shift = Math.floor(((getStructure(what.piece).width ?? 1) - 1) / 2)
      const { edge } = near
      return edge.side === 'north' ? { ...edge, col: edge.col - shift } : { ...edge, row: edge.row - shift }
    }
    const ground = this.camera.ground(this.pointer.x, this.pointer.y)
    const cell = ground && cellAt(ground.x, ground.z, this.look.floor)
    return cell && onGrid(cell) ? cell : null
  }

  /** Il punto dello schermo in cui scrivere il prezzo o il motivo (SC-41): in basso a destra della sagoma, così non copre né lei né la sua freccia. */
  private ghostPoint(what: Held, at: Place | Edge): { x: number; y: number } {
    const points = endsOf(what, at).map(({ x, z }) => this.camera.toScreen(x, 0, z))
    return this.toPage({ x: Math.max(...points.map((point) => point.x)), y: Math.max(...points.map((point) => point.y)) })
  }
  private toPage(at: { x: number; y: number }): { x: number; y: number } {
    const area = this.canvas.getBoundingClientRect()
    return { x: at.x + area.left, y: at.y + area.top }
  }

  // ------------------------------------------------------------ il mouse
  anywhere(x: number, y: number): void { this.mouse = { x, y } }
  hover(at: Spot | null): void {
    this.pointer = at
    this.pointerMoved = true
    if (at && this.unseen && Math.hypot(at.clientX - this.unseen.x, at.clientY - this.unseen.y) >= UNSEEN.points) this.unseen = null
  }
  press(at: Spot, button: Button): void {
    this.hover(at)
    // conta quando si preme, non quando si lascia
    if (this.unseen && at.time - this.unseen.since >= UNSEEN.time) this.unseen = null
    const { what } = this.hand
    if (button === 'left' && what && 'brush' in what) {
      this.pressed = 'brush'
      this.painted.clear()
      this.brushAt = null
      // il primo punto si colora subito: al prossimo fotogramma il mouse può essere già lontano
      this.stroke(what)
      // fuori un pavimento non si dipinge: chi ci prova legge il perché, una volta per clic. Trascinando fin lì, no: si capisce già
      if (what.brush === 'floor' && !this.painted.size && this.camera.ground(at.x, at.y)) this.say(at, { is: 'held', what, at: null, why: { code: 'paint.outdoors' } })
      return
    }
    this.pressed = 'camera'
    if (button === 'left') this.camera.grab(at.x, at.y)
  }
  drag(at: Spot, button: Button, across: number): void {
    this.hover(at)
    if (this.pressed !== 'camera') return
    if (button === 'left') this.camera.drag(at.x, at.y)
    else this.camera.rotate(across)
  }
  drop(at: Spot): void { this.release(at) }
  click(at: Spot, shift: boolean): void {
    this.release(at)
    const { scene, hand } = this
    if (!scene) return
    if (!hand.what) {
      const thing = this.painter.thingAt(at.x, at.y)
      if (thing) this.say(at, { is: 'pick', thing })
      return
    }
    if ('dropper' in hand.what) {
      const part = this.dropperAt(at.x, at.y)
      if (part) this.say(at, { is: 'tint', tint: tintAt(scene.play.shop.structure, part) })
      return
    }
    if ('brush' in hand.what || this.unseen) return
    // il mouse può essersi mosso dall'ultimo fotogramma: si giudica il posto di adesso
    this.lookUnder(scene)
    const ghost = hand.ask()
    // rossa: non si può, e lo si sente (AS-119). Mentre si aspettano le regole un altro clic non dice niente
    if (!ghost && hand.at && !hand.asked) scene.noises.hear('denied', middleOf(hand.what, hand.at))
    if (ghost) this.say(at, { is: 'place', what: ghost.what, at: ghost.at, again: shift })
  }
  rightClick(at: Spot): void {
    this.release(at)
    const { scene } = this
    if (!scene || this.hand.what) return
    const cell = this.painter.walkAt(at.x, at.y)
    if (!cell) return
    scene.mark = { cell, left: MARK }
    this.say(at, { is: 'walkTo', cell })
  }
  wheel(steps: number, at: Spot): void { this.camera.zoom(steps, at.x, at.y) }

  private release(at: Spot): void {
    if (this.pressed === 'brush' && this.hand.what && 'brush' in this.hand.what) {
      this.pointer = at
      this.stroke(this.hand.what)
    }
    this.pressed = null
    this.brushAt = null
    this.camera.release()
    this.hover(at)
  }

  // ------------------------------------------------------------ il pennello
  /** Dipinge tutto ciò che sta fra l'ultimo punto e questo. */
  private stroke(what: Extract<Held, { brush: string }>): void {
    if (!this.pointer) return
    const to = this.pointer, from = this.brushAt ?? to
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (this.camera.scale * BRUSH_STEP)))
    for (let i = this.brushAt ? 1 : 0; i <= steps; i++) {
      const spot = this.spotAt(what, from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
      if (!spot || this.painted.has(spotKey(spot))) continue
      this.painted.add(spotKey(spot))
      this.spots.push(spot)
    }
    this.brushAt = { x: to.x, y: to.y }
    if (!this.spots.length) return
    this.say(to, { is: 'brush', spots: this.spots })
    this.spots = []
  }
  private spotAt(what: Extract<Held, { brush: string }>, x: number, y: number): PaintSpot | null {
    const { scene } = this
    if (!scene) return null
    const { structure } = scene.play.shop
    if (what.brush === 'floor') {
      const ground = this.camera.ground(x, y), cell = ground && cellAt(ground.x, ground.z, this.look.floor)
      if (!cell || !roomIn(structure, cell)) return null
      return what.whole ? { room: firstOf(structure, cell), all: 'floor' } : { floor: cell }
    }
    const near = this.painter.edgeAt(x, y)
    if (!near || !pieceAt(scene.play, near.edge)) return null
    // la stanza di una parete è quella da cui la si vede
    return what.whole ? { room: firstOf(structure, cellFacing(near.edge, near.side)), all: 'walls' } : { wall: near.edge, side: near.side }
  }
  /** La parete o la casella di cui il contagocce prenderebbe il colore: ciò che si vede lì, non ciò che ci sta dietro (CO-116). */
  private dropperAt(x: number, y: number): Part | null {
    const { scene } = this, thing = scene && this.painter.thingAt(x, y)
    if (!thing) return null
    if ('wall' in thing) return { wall: thing.wall, side: thing.side }
    return 'cell' in thing && roomIn(scene.play.shop.structure, thing.cell) ? { floor: thing.cell } : null
  }

  // ------------------------------------------------------------ di suo
  private say(at: { readonly clientX: number; readonly clientY: number }, event: Spoken): void { this.tell({ x: at.clientX, y: at.clientY, ...event }) }
  private wholeShop(scene: Scene, turn: number): ReturnType<Camera['framing']> {
    const { rooms, lots } = scene.play.shop.structure, cells: Cell[] = []
    rooms[0]?.forEach((room, number) => { if (room) cells.push({ col: (number % COLUMNS) + 1, row: Math.floor(number / COLUMNS) + 1, floor: 0 }) })
    const area = areaOf(cells) ?? landOf(lots)
    return this.camera.framing({ minX: area.minX - 1, maxX: area.maxX + 1, minZ: area.minZ - 1, maxZ: area.maxZ + 2 }, turn, 2, NORMAL_DISTANCE * 0.6)
  }
  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas
    this.camera.resize(clientWidth, clientHeight)
    this.painter.resize(clientWidth, clientHeight)
    this.dirty = true
  }
  /** Un messaggio si è perso: si chiede lo stato completo, una volta sola. */
  private resync(): void {
    if (this.told.asked) return
    this.told.asked = true
    this.tell({ is: 'resync' })
  }
}

/**
 * Aspetta che nella pagina si legga ciò che le si è appena detto. *Perché:* mentre si prepara il negozio il browser non disegna altro, e
 * resterebbe scritto «Scarico i modelli». In un fotogramma la pagina cambia la frase, in quello dopo la si vede.
 */
const shown = (): Promise<void> => new Promise((go) => {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(go, 0)))
  // a pagina nascosta i fotogrammi non arrivano, e non c'è nessuno che legge
  setTimeout(go, 200)
})

/** Che cosa si accende passandoci sopra (SC-35): solo ciò che si può scegliere. Il pavimento no; un muro da quando ha la sua scheda (SC-45, giro 4). */
const lightsUp = (thing: Thing | null): Thing | null => (thing && ('cell' in thing || 'wall' in thing) ? null : thing)

/** Un avviso del mouse, a cui manca solo il punto. */
type Spoken = WorldEvent extends infer Event ? (Event extends { readonly x: number } ? Omit<Event, 'x' | 'y'> : never) : never

/** I punti a terra fra cui sta una sagoma: gli angoli di un arredo, i due capi di un pezzo di muro. */
function endsOf(what: Held, at: Place | Edge): { x: number; z: number }[] {
  if ('side' in at) {
    const { x1, z1, x2, z2 } = edgeLine(at, 'piece' in what ? getStructure(what.piece).width ?? 1 : 1)
    return [{ x: x1, z: z1 }, { x: x2, z: z2 }]
  }
  const { x, z, width, depth } = standing(at, 'model' in what ? getFurniture(what.model) : { width: 1, depth: 1 })
  return [-0.5, 0.5].flatMap((right) => [-0.5, 0.5].map((front) => ({ x: x + right * width, z: z + front * depth })))
}
/** Il mezzo di una sagoma: da lì viene il suo rumore. */
function middleOf(what: Held, at: Place | Edge): Source {
  const ends = endsOf(what, at)
  return { x: ends.reduce((sum, { x }) => sum + x, 0) / ends.length, z: ends.reduce((sum, { z }) => sum + z, 0) / ends.length, floor: at.floor }
}
function spotKey(spot: PaintSpot): string {
  if ('floor' in spot) return `floor ${spot.floor.floor} ${spot.floor.col} ${spot.floor.row}`
  if ('wall' in spot) return `wall ${edgeKey(spot.wall)} ${spot.side}`
  return `room ${spot.room.floor} ${spot.room.col} ${spot.room.row} ${spot.all}`
}
