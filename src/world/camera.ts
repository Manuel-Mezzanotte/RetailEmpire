// La telecamera (docs/tecnica/negozio-3d.md, 6.1; AS-50…59): dove guarda, quanto è lontana, come risponde a mouse, tasti e voli.
// Calcolo puro: il disegno le chiede dove mettersi. La mappa piatta usa la stessa, con lo sguardo dritto in giù.
import type { PageState } from '../shared/envelopes'
import type { Area } from './grid'

/**
 * Da dove si guarda. `x` e `z`: il punto del pavimento in mezzo alla finestra, anche se una scheda ne copre un pezzo. `distance`: quanto è
 * lontana la telecamera da quel punto. `turn`: da che parte sta, in radianti: 0 a sud, un quarto di giro a est.
 */
export type View = PageState['camera']
interface Pose { x: number; z: number; distance: number; turn: number }
interface Spot { readonly x: number; readonly z: number }

/** L'angolo di campo, dall'alto al basso dello schermo, in gradi: stretto, così il negozio sembra un modellino e i muri restano dritti. */
export const FIELD_OF_VIEW = 30
/** Quanto ci si può avvicinare, in metri. Quanto ci si può allontanare dipende dal lotto. */
export const NEAREST = 4
/** E a edificio chiuso (AS-56): da qui l'occhio sta più di un metro sopra il tetto. Più da vicino ci entrerebbe, e si vedrebbe dentro. */
export const NEAREST_OUTSIDE = 7
/** La distanza normale (AS-51). */
export const NORMAL_DISTANCE = 28
/** Di quanto il punto guardato può uscire dal lotto, in metri (AS-53). */
const OUTSIDE = 10
/** Quanta strada verso la vista voluta si fa in un sessantesimo di secondo: 0,12 come in AI Giants. */
const DAMPING = 0.12
/** Un volo verso un avviso, in secondi (AS-58). */
const FLIGHT = 0.8
/** Quanto si avvicina uno scatto di rotella: 0,95 alla 1,1, come in AI Giants. */
const WHEEL_STEP = 0.95 ** 1.1
/** Quanti giri si fanno trascinando per tutta l'altezza dello schermo. */
const TURNS_PER_HEIGHT = 0.6
/** I tasti: metri al secondo per ogni metro di distanza, radianti al secondo, di quanto ci si avvicina in un secondo. */
const STEER_PAN = 0.6, STEER_TURN = 1.6, STEER_ZOOM = 1.2
/** Quanto dello schermo libero riempie ciò che si inquadra. */
const FILL = 0.94
/** Quanta aria resta fra la cosa scelta e la scheda, quando la vista scivola per non lasciarla sotto: in punti. */
const AIR = 16

const HALF_FIELD = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
const ROUND = Math.PI * 2

/** Più è lontana, più guarda dall'alto (AS-52): gradi dalla verticale a certe distanze. In mezzo si va piano da uno all'altro. */
const TILTS: readonly (readonly [distance: number, degrees: number])[] = [[4, 52], [13, 48], [28, 42], [92, 36]]

export function tiltAt(distance: number): number {
  const [first] = TILTS, last = TILTS[TILTS.length - 1]
  if (distance <= first[0]) return (first[1] * Math.PI) / 180
  for (let i = 1; i < TILTS.length; i++) {
    const [near, high] = TILTS[i - 1], [far, low] = TILTS[i]
    if (distance > far) continue
    const part = Math.log(distance / near) / Math.log(far / near)
    return ((high + (low - high) * part) * Math.PI) / 180
  }
  return (last[1] * Math.PI) / 180
}

/** Parte piano e arriva piano: da 0 a 1. */
export function ease(part: number): number {
  const t = Math.min(1, Math.max(0, part))
  return t * t * (3 - 2 * t)
}

const between = (least: number, value: number, most: number): number => Math.max(least, Math.min(value, most))

/** Da dove parte uno sguardo e verso dove va. */
export interface Ray { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }

export class Camera {
  /** La vista che si disegna adesso. */
  readonly view = { x: 60, z: 76, floor: 0, distance: NORMAL_DISTANCE, turn: 0 }
  /** La vista a cui si sta arrivando: la cambiano subito il mouse e i tasti. */
  private readonly wanted = { x: 60, z: 76, distance: NORMAL_DISTANCE, turn: 0 }
  private readonly keys = { right: 0, ahead: 0, turn: 0, closer: 0 }
  /** `thing`: la cosa a cui si vola. Se intanto si apre una scheda, il volo finisce un po' più in là. */
  private flight: { fromX: number; fromZ: number; fromDistance: number; fromTurn: number; toX: number; toZ: number; toDistance: number; toTurn: number; floor: number; done: number; thing: Spot | null } | null = null
  /** Il punto del pavimento preso con il mouse: trascinando resta sotto il puntatore. */
  private held: { x: number; z: number } | null = null
  private lot: Area = { minX: 0, maxX: 120, minZ: 0, maxZ: 84 }
  private width = 1
  private height = 1
  private hidden = { top: 0, right: 0, bottom: 0, left: 0 }
  private moving = false
  private nearest = NEAREST

  /** `tilt`: quanto si inclina a una certa distanza. La mappa piatta guarda sempre dritto in giù. */
  constructor(private readonly tilt: (distance: number) => number = tiltAt) {}

  // ------------------------------------------------------------ lo schermo
  /** Quanto è grande la finestra, in punti della pagina. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.keepInside()
  }
  /**
   * Quanto coprono barre e scheda. Aprire e chiudere una scheda non sposta la vista, nemmeno di un punto (AS-59): ciò che si è appena
   * cliccato resta sotto il puntatore. Lo usano solo le inquadrature, i voli e `reveal`.
   */
  covered(by: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number }): void {
    this.hidden = { top: by.top, right: by.right, bottom: by.bottom, left: by.left }
    if (this.flight?.thing) this.redirect(this.flight, this.facing(this.flight.thing, this.flight.toDistance))
  }
  /** Il punto dello schermo in cui cade ciò che si guarda: sempre il mezzo della finestra. */
  get centerX(): number { return this.width / 2 }
  get centerY(): number { return this.height / 2 }
  /** La parte dello schermo che barre e scheda lasciano libera, in punti; e il suo mezzo. */
  get free(): { left: number; top: number; width: number; height: number; middleX: number; middleY: number } {
    const { left, top, right, bottom } = this.hidden, width = Math.max(1, this.width - left - right), height = Math.max(1, this.height - top - bottom)
    return { left, top, width, height, middleX: left + width / 2, middleY: top + height / 2 }
  }

  // ------------------------------------------------------------ dove si può andare
  /** Il lotto: il punto guardato non ne esce di più di dieci metri, e ci si allontana finché si vede tutto. */
  setLot(lot: Area): void { this.lot = lot }
  /** Con l'edificio chiuso la vista resta sopra il tetto: chi era più vicino si allontana quanto basta. */
  keepAbove(on: boolean, calm: boolean): void {
    this.nearest = on ? NEAREST_OUTSIDE : NEAREST
    if (this.wanted.distance >= this.nearest) return
    this.flight = null
    this.wanted.distance = this.nearest
    if (calm) this.jump()
  }

  /** La distanza da cui si vede tutto il lotto. */
  get farthest(): number { return Math.max(this.nearest, this.framing(this.lot, this.wanted.turn).distance) }

  /** Da dove guardare per avere un'area intera nella parte libera dello schermo, con ciò che ci sta sopra fino a `top` metri; mai più da vicino di `nearest`. */
  framing(area: Area, turn: number, top = 0, nearest = 0): Pose {
    const shot: Pose = { x: (area.minX + area.maxX) / 2, z: (area.minZ + area.maxZ) / 2, distance: 40, turn }, { width, height, middleX, middleY } = this.free
    // ogni giro corregge distanza e centro; dopo una decina non cambia più niente
    for (let i = 0; i < 12; i++) {
      const { minU, maxU, minV, maxV } = this.outline(shot, area, top)
      // `u` e `v` valgono 1 a mezza altezza della finestra
      const needed = Math.max((maxU - minU) * this.height / width, (maxV - minV) * this.height / height) / 2 / FILL
      // il mezzo di ciò che si inquadra va in mezzo alla parte libera
      const is = this.groundFrom(shot, (minU + maxU) / 2, (minV + maxV) / 2), goal = this.groundUnder(shot, middleX, middleY)
      if (is && goal) { shot.x += is.x - goal.x; shot.z += is.z - goal.z }
      shot.distance = Math.max(nearest, shot.distance * needed)
    }
    return shot
  }
  /** Da dove guardare per avere un punto del pavimento in mezzo alla parte libera dello schermo. */
  private facing({ x, z }: Spot, distance: number): Pose {
    const { turn } = this.wanted, { middleX, middleY } = this.free, seen = this.groundUnder({ x, z, distance, turn }, middleX, middleY)
    return { x: x + (seen ? x - seen.x : 0), z: z + (seen ? z - seen.z : 0), distance, turn }
  }
  /** Fin dove arriva sullo schermo una scatola posata a terra, vista da `view`; e quanto sono lontani i suoi spigoli più a sinistra e più a destra. */
  private outline(view: Readonly<Pose>, area: Area, top: number): { minU: number; maxU: number; minV: number; maxV: number; minDepth: number; maxDepth: number } {
    const all = { minU: Infinity, maxU: -Infinity, minV: Infinity, maxV: -Infinity, minDepth: 0, maxDepth: 0 }
    for (let corner = 0; corner < 8; corner++) {
      const { u, v, depth } = this.lens(view, corner & 1 ? area.maxX : area.minX, corner & 4 ? top : 0, corner & 2 ? area.maxZ : area.minZ)
      if (u < all.minU) { all.minU = u; all.minDepth = depth }
      if (u > all.maxU) { all.maxU = u; all.maxDepth = depth }
      all.minV = Math.min(all.minV, v)
      all.maxV = Math.max(all.maxV, v)
    }
    return all
  }

  // ------------------------------------------------------------ comandi
  /** Va lì subito, senza viaggio. */
  place(view: Readonly<Pose> & { readonly floor?: number }): void {
    this.flight = null
    this.held = null
    this.wanted.x = view.x; this.wanted.z = view.z; this.wanted.distance = view.distance; this.wanted.turn = view.turn
    this.keepInside()
    this.view.floor = view.floor ?? this.view.floor
    this.arrive()
  }

  /** Il tasto sinistro prende il pavimento: da qui `drag` lo sposta. */
  grab(x: number, y: number): void {
    this.flight = null
    this.held = this.groundUnder(this.wanted, x, y)
  }
  drag(x: number, y: number): void {
    const under = this.held && this.groundUnder(this.wanted, x, y)
    if (this.held && under) this.move(this.held.x - under.x, this.held.z - under.z)
  }
  release(): void { this.held = null }

  /** Il tasto destro trascinato gira la vista intorno a ciò che sta in mezzo alla parte libera. `across`: di quanti punti si è mosso il mouse. */
  rotate(across: number): void {
    this.flight = null
    this.turnBy(-(across / this.height) * ROUND * TURNS_PER_HEIGHT)
  }
  private turnBy(angle: number): void {
    const { middleX, middleY } = this.free
    this.keeping(middleX, middleY, () => { this.wanted.turn += angle })
  }

  /** La rotella: positiva allontana. Il punto sotto il puntatore resta dov'è. */
  zoom(steps: number, x: number, y: number): void {
    this.flight = null
    this.keeping(x, y, () => { this.wanted.distance = this.within(this.wanted.distance * WHEEL_STEP ** -steps) })
  }

  /** I tasti tenuti premuti, da −1 a 1. */
  steer(keys: { readonly right: number; readonly ahead: number; readonly turn: number; readonly closer: number }): void {
    this.keys.right = keys.right; this.keys.ahead = keys.ahead; this.keys.turn = keys.turn; this.keys.closer = keys.closer
    if (this.steering) this.flight = null
  }
  private get steering(): boolean { return !!(this.keys.right || this.keys.ahead || this.keys.turn || this.keys.closer) }

  /** Il volo verso una cosa (AS-58): arriva in mezzo alla parte libera dello schermo. Con «riduci movimento» diventa un salto (AS-107). */
  flyTo(thing: Spot & { readonly distance?: number; readonly floor?: number }, calm: boolean): void {
    const { lot: { minX, maxX, minZ, maxZ }, wanted } = this
    const spot = { x: between(minX - OUTSIDE, thing.x, maxX + OUTSIDE), z: between(minZ - OUTSIDE, thing.z, maxZ + OUTSIDE) }
    this.fly(this.facing(spot, this.within(thing.distance ?? wanted.distance)), calm, thing.floor)
    if (this.flight) this.flight.thing = spot
  }
  /** Il volo fino a una vista già scelta con `framing`, come quella che prende tutto il negozio. Se deve girare, gira dalla parte più corta. */
  fly(to: Omit<Pose, 'turn'> & Partial<Pick<Pose, 'turn'>>, calm: boolean, floor = this.view.floor): void {
    const { turn = this.wanted.turn } = to, nearest = turn + ROUND * Math.round((this.view.turn - turn) / ROUND)
    this.held = null
    this.wanted.x = to.x; this.wanted.z = to.z; this.wanted.distance = to.distance; this.wanted.turn = nearest
    if (calm) {
      this.view.floor = floor
      this.jump()
      return
    }
    this.flight = {
      fromX: this.view.x, fromZ: this.view.z, fromDistance: this.view.distance, fromTurn: this.view.turn,
      toX: to.x, toZ: to.z, toDistance: to.distance, toTurn: nearest, floor, done: 0, thing: null,
    }
  }
  /** Un volo in corso cambia arrivo: ci va nello stesso momento, senza scatti. */
  private redirect(flight: NonNullable<Camera['flight']>, to: Pose): void {
    const part = ease(flight.done), { view, wanted } = this
    wanted.x = flight.toX = to.x
    wanted.z = flight.toZ = to.z
    flight.fromX = (view.x - to.x * part) / (1 - part)
    flight.fromZ = (view.z - to.z * part) / (1 - part)
  }

  /**
   * La cosa appena scelta non deve restare sotto la scheda: la vista scivola di lato quanto basta a vederla, e non di più (AS-59). Se la
   * scheda non la copre, non si muove niente. `top`: quanto è alta, in metri. Un volo in corso va avanti, e si scivola alla fine.
   */
  reveal(area: Area, top: number, calm: boolean): void {
    const { left, width, middleX } = this.free, first = left + AIR, last = left + width - AIR, half = this.height / 2, { turn } = this.wanted
    const box = (): { from: number; to: number; fromDepth: number; toDepth: number } => {
      const { minU, maxU, minDepth, maxDepth } = this.outline(this.wanted, area, top)
      return { from: this.centerX + minU * half, to: this.centerX + maxU * half, fromDepth: minDepth, toDepth: maxDepth }
    }
    const { from, to } = box(), right = this.hidden.right > 0 && to > last
    if (!right && !(this.hidden.left > 0 && from < first)) return
    // spostandosi cambia un po' di profilo, e il suo bordo può diventare un altro spigolo: un secondo giro lo rimette al posto giusto
    for (let i = 0; i < 2; i++) {
      const now = box(), tight = now.to - now.from > last - first
      // più larga dello spazio che resta: sta in mezzo
      const way = tight ? middleX - (now.from + now.to) / 2 : right ? last - now.to : first - now.from
      const depth = tight ? 2 / (1 / now.fromDepth + 1 / now.toDepth) : right ? now.toDepth : now.fromDepth
      const metres = (way / half) * HALF_FIELD * depth
      this.move(-metres * Math.cos(turn), metres * Math.sin(turn))
    }
    if (calm) this.jump()
  }

  /** Un fotogramma. `moving`: la vista è cambiata; `stopped`: si è appena fermata, ed è il momento di salvarla. */
  tick(seconds: number): 'moving' | 'stopped' | 'still' {
    if (this.steering) this.steerFor(seconds)
    if (this.flight) this.flyFor(seconds)
    else {
      const near = 1 - (1 - DAMPING) ** (seconds * 60)
      this.view.x += (this.wanted.x - this.view.x) * near
      this.view.z += (this.wanted.z - this.view.z) * near
      this.view.distance += (this.wanted.distance - this.view.distance) * near
      this.view.turn += (this.wanted.turn - this.view.turn) * near
    }
    // mezzo millimetro visto da un metro: meno di così non si nota
    const small = this.view.distance * 0.0005
    const there = !this.flight && !this.steering && !this.held
      && Math.abs(this.wanted.x - this.view.x) < small && Math.abs(this.wanted.z - this.view.z) < small
      && Math.abs(this.wanted.distance - this.view.distance) < small && Math.abs(this.wanted.turn - this.view.turn) < 0.0005
    if (!there) { this.moving = true; return 'moving' }
    if (!this.moving) return 'still'
    this.arrive()
    this.moving = false
    return 'stopped'
  }

  /** Ciò che si salva con la partita (AS-59): l'angolo resta fra −π e π. */
  saved(): View {
    const turn = this.wanted.turn - ROUND * Math.round(this.wanted.turn / ROUND)
    return { x: this.wanted.x, z: this.wanted.z, floor: this.flight?.floor ?? this.view.floor, distance: this.wanted.distance, turn }
  }

  // ------------------------------------------------------------ dallo schermo al pavimento e ritorno
  /** Il punto del pavimento sotto un punto dello schermo; `null` se lì si vede il cielo. */
  ground(x: number, y: number): { x: number; z: number } | null { return this.groundUnder(this.view, x, y) }

  /** Dove si vede un punto del negozio, in punti dello schermo. */
  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const at = this.lens(this.view, x, y, z)
    return { x: this.centerX + (at.u * this.height) / 2, y: this.centerY - (at.v * this.height) / 2 }
  }

  /** Quanti punti dello schermo è lungo un metro, dove si guarda. */
  get scale(): number { return this.height / (2 * HALF_FIELD * this.view.distance) }

  /** Dove sta la telecamera. */
  eye(): { x: number; y: number; z: number } {
    const { x, z, distance, turn } = this.view, tilt = this.tilt(distance)
    return { x: x + distance * Math.sin(tilt) * Math.sin(turn), y: distance * Math.cos(tilt), z: z + distance * Math.sin(tilt) * Math.cos(turn) }
  }

  /** Lo sguardo che passa da un punto dello schermo, scritto in `out`. */
  ray(x: number, y: number, out: Ray): Ray {
    return this.rayFrom(this.view, (x - this.centerX) / (this.height / 2), (this.centerY - y) / (this.height / 2), out)
  }

  private rayFrom(view: Readonly<Pose>, u: number, v: number, out: Ray): Ray {
    const tilt = this.tilt(view.distance)
    const sinTilt = Math.sin(tilt), cosTilt = Math.cos(tilt), sinTurn = Math.sin(view.turn), cosTurn = Math.cos(view.turn)
    const right = u * HALF_FIELD, up = v * HALF_FIELD
    out.ox = view.x + view.distance * sinTilt * sinTurn
    out.oy = view.distance * cosTilt
    out.oz = view.z + view.distance * sinTilt * cosTurn
    // avanti, più un po' a destra, più un po' in su: le tre direzioni della telecamera
    out.dx = -sinTilt * sinTurn + right * cosTurn - up * sinTurn * cosTilt
    out.dy = -cosTilt + up * sinTilt
    out.dz = -sinTilt * cosTurn - right * sinTurn - up * cosTurn * cosTilt
    return out
  }

  private readonly look: Ray = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 }
  private groundFrom(view: Readonly<Pose>, u: number, v: number): { x: number; z: number } | null {
    const ray = this.rayFrom(view, u, v, this.look)
    if (ray.dy >= 0) return null
    const way = -ray.oy / ray.dy
    return { x: ray.ox + ray.dx * way, z: ray.oz + ray.dz * way }
  }
  private groundUnder(view: Readonly<Pose>, x: number, y: number): { x: number; z: number } | null {
    return this.groundFrom(view, (x - this.centerX) / (this.height / 2), (this.centerY - y) / (this.height / 2))
  }

  /** Un punto del negozio visto da `view`: `u` verso destra e `v` verso l'alto, 1 a mezza altezza della finestra; e quanto è lontano, in metri. */
  private lens(view: Readonly<Pose>, x: number, y: number, z: number): { u: number; v: number; depth: number } {
    const tilt = this.tilt(view.distance)
    const sinTilt = Math.sin(tilt), cosTilt = Math.cos(tilt), sinTurn = Math.sin(view.turn), cosTurn = Math.cos(view.turn)
    const dx = x - view.x - view.distance * sinTilt * sinTurn, dy = y - view.distance * cosTilt, dz = z - view.z - view.distance * sinTilt * cosTurn
    const depth = Math.max(0.01, -dx * sinTilt * sinTurn - dy * cosTilt - dz * sinTilt * cosTurn)
    return {
      depth, u: (dx * cosTurn - dz * sinTurn) / (depth * HALF_FIELD),
      v: (-dx * sinTurn * cosTilt + dy * sinTilt - dz * cosTurn * cosTilt) / (depth * HALF_FIELD),
    }
  }

  // ------------------------------------------------------------ di suo
  /** Chi è già più lontano, perché ha chiuso la scheda che lo faceva allontanare di più, ci resta: la vista non si avvicina da sola. */
  private within(distance: number): number { return between(this.nearest, distance, Math.max(this.farthest, this.wanted.distance)) }
  /** Sposta ciò che si guarda, al massimo dieci metri fuori dal lotto; chi è già più in là ci resta. */
  private move(x: number, z: number): void {
    const { wanted, lot: { minX, maxX, minZ, maxZ } } = this
    wanted.x = between(Math.min(wanted.x, minX - OUTSIDE), wanted.x + x, Math.max(wanted.x, maxX + OUTSIDE))
    wanted.z = between(Math.min(wanted.z, minZ - OUTSIDE), wanted.z + z, Math.max(wanted.z, maxZ + OUTSIDE))
  }
  /** Cambia la vista tenendo fermo il pavimento che sta sotto un punto dello schermo. */
  private keeping(x: number, y: number, change: () => void): void {
    const before = this.groundUnder(this.wanted, x, y)
    change()
    const after = this.groundUnder(this.wanted, x, y)
    if (before && after) this.move(before.x - after.x, before.z - after.z)
  }
  private keepInside(): void {
    const { wanted, lot: { minX, maxX, minZ, maxZ } } = this
    wanted.x = between(minX - OUTSIDE, wanted.x, maxX + OUTSIDE)
    wanted.z = between(minZ - OUTSIDE, wanted.z, maxZ + OUTSIDE)
    wanted.distance = between(this.nearest, wanted.distance, this.farthest)
  }
  /** Al posto di un movimento, per chi lo vuole ridotto (AS-107): si è già arrivati, e lo si dice al prossimo fotogramma. */
  private jump(): void {
    this.flight = null
    this.arrive()
    this.moving = true
  }
  private arrive(): void {
    this.view.x = this.wanted.x; this.view.z = this.wanted.z; this.view.distance = this.wanted.distance; this.view.turn = this.wanted.turn
  }

  private steerFor(seconds: number): void {
    const { right, ahead, turn, closer } = this.keys, sin = Math.sin(this.wanted.turn), cos = Math.cos(this.wanted.turn)
    const way = STEER_PAN * this.wanted.distance * seconds, { middleX, middleY } = this.free
    this.move((right * cos - ahead * sin) * way, (-right * sin - ahead * cos) * way)
    if (turn) this.turnBy(turn * STEER_TURN * seconds)
    if (closer) this.keeping(middleX, middleY, () => { this.wanted.distance = this.within(this.wanted.distance * Math.exp(-closer * STEER_ZOOM * seconds)) })
  }

  private flyFor(seconds: number): void {
    const flight = this.flight
    if (!flight) return
    flight.done += seconds / FLIGHT
    const part = ease(flight.done)
    // il piano cambia a metà strada
    if (flight.done >= 0.5) this.view.floor = flight.floor
    this.view.x = flight.fromX + (flight.toX - flight.fromX) * part
    this.view.z = flight.fromZ + (flight.toZ - flight.fromZ) * part
    this.view.distance = flight.fromDistance + (flight.toDistance - flight.fromDistance) * part
    this.view.turn = flight.fromTurn + (flight.toTurn - flight.fromTurn) * part
    if (flight.done >= 1) this.flight = null
  }
}
