// La telecamera (docs/tecnica/negozio-3d.md, 6.1; AS-50…59): dove guarda, quanto è lontana, come risponde a mouse, tasti e voli.
// Calcolo puro: il disegno le chiede dove mettersi. La mappa piatta usa la stessa, con lo sguardo dritto in giù.
import type { PageState } from '../shared/envelopes'
import type { Area } from './grid'

/**
 * Da dove si guarda. `x` e `z`: il punto del pavimento al centro della parte libera dello schermo. `distance`: quanto è lontana la
 * telecamera da quel punto. `turn`: da che parte sta, in radianti: 0 a sud, un quarto di giro a est.
 */
export type View = PageState['camera']
interface Pose { x: number; z: number; distance: number; turn: number }

/** L'angolo di campo, dall'alto al basso dello schermo, in gradi: stretto, così il negozio sembra un modellino e i muri restano dritti. */
export const FIELD_OF_VIEW = 30
/** Quanto ci si può avvicinare, in metri. Quanto ci si può allontanare dipende dal lotto. */
export const NEAREST = 4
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

/** Da dove parte uno sguardo e verso dove va. */
export interface Ray { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }

export class Camera {
  /** La vista che si disegna adesso. */
  readonly view = { x: 60, z: 76, floor: 0, distance: NORMAL_DISTANCE, turn: 0 }
  /** La vista a cui si sta arrivando: la cambiano subito il mouse e i tasti. */
  private readonly wanted = { x: 60, z: 76, distance: NORMAL_DISTANCE, turn: 0 }
  private readonly keys = { right: 0, ahead: 0, turn: 0, closer: 0 }
  private flight: { fromX: number; fromZ: number; fromDistance: number; toX: number; toZ: number; toDistance: number; floor: number; done: number } | null = null
  /** Il punto del pavimento preso con il mouse: trascinando resta sotto il puntatore. */
  private held: { x: number; z: number } | null = null
  private lot: Area = { minX: 0, maxX: 120, minZ: 0, maxZ: 84 }
  private width = 1
  private height = 1
  private hidden = { top: 0, right: 0, bottom: 0, left: 0 }
  private moving = false

  /** `tilt`: quanto si inclina a una certa distanza. La mappa piatta guarda sempre dritto in giù. */
  constructor(private readonly tilt: (distance: number) => number = tiltAt) {}

  // ------------------------------------------------------------ lo schermo
  /** Quanto è grande la finestra, in punti della pagina. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.keepInside()
  }
  /** Quanto coprono barre e scheda: ciò che si guarda sta al centro della parte libera. */
  covered(by: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number }): void {
    this.hidden = { top: by.top, right: by.right, bottom: by.bottom, left: by.left }
    this.keepInside()
  }
  /** Il centro della parte libera dello schermo. */
  get centerX(): number { return this.hidden.left + this.freeWidth / 2 }
  get centerY(): number { return this.hidden.top + this.freeHeight / 2 }
  private get freeWidth(): number { return Math.max(1, this.width - this.hidden.left - this.hidden.right) }
  private get freeHeight(): number { return Math.max(1, this.height - this.hidden.top - this.hidden.bottom) }

  // ------------------------------------------------------------ dove si può andare
  /** Il lotto: il punto guardato non ne esce di più di dieci metri, e ci si allontana finché si vede tutto. */
  setLot(lot: Area): void {
    this.lot = lot
    this.keepInside()
  }

  /** La distanza da cui si vede tutto il lotto. */
  get farthest(): number { return Math.max(NEAREST, this.framing(this.lot, this.wanted.turn).distance) }

  /** Da dove guardare per avere un'area intera nella parte libera dello schermo, con ciò che ci sta sopra fino a `top` metri. */
  framing(area: Area, turn: number, top = 0): { x: number; z: number; distance: number } {
    const shot: Pose = { x: (area.minX + area.maxX) / 2, z: (area.minZ + area.maxZ) / 2, distance: 40, turn }
    // ogni giro corregge distanza e centro; dopo una decina non cambia più niente
    for (let i = 0; i < 12; i++) {
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
      for (let corner = 0; corner < 8; corner++) {
        const at = this.lens(shot, corner & 1 ? area.maxX : area.minX, corner & 4 ? top : 0, corner & 2 ? area.maxZ : area.minZ)
        minU = Math.min(minU, at.u); maxU = Math.max(maxU, at.u); minV = Math.min(minV, at.v); maxV = Math.max(maxV, at.v)
      }
      // `u` e `v` valgono 1 a mezza altezza della finestra
      const needed = Math.max((maxU - minU) * this.height / this.freeWidth, (maxV - minV) * this.height / this.freeHeight) / 2 / FILL
      const middle = this.groundFrom(shot, (minU + maxU) / 2, (minV + maxV) / 2)
      if (middle) { shot.x = middle.x; shot.z = middle.z }
      shot.distance *= needed
    }
    return { x: shot.x, z: shot.z, distance: shot.distance }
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
    if (!this.held || !under) return
    this.wanted.x += this.held.x - under.x
    this.wanted.z += this.held.z - under.z
    this.keepInside()
  }
  release(): void { this.held = null }

  /** Il tasto destro trascinato gira la vista intorno al punto guardato. `across`: di quanti punti si è mosso il mouse. */
  rotate(across: number): void {
    this.flight = null
    this.wanted.turn -= (across / this.height) * ROUND * TURNS_PER_HEIGHT
  }

  /** La rotella: positiva allontana. Il punto sotto il puntatore resta dov'è. */
  zoom(steps: number, x: number, y: number): void {
    this.flight = null
    const before = this.groundUnder(this.wanted, x, y)
    this.wanted.distance = this.within(this.wanted.distance * WHEEL_STEP ** -steps)
    const after = this.groundUnder(this.wanted, x, y)
    if (before && after) { this.wanted.x += before.x - after.x; this.wanted.z += before.z - after.z }
    this.keepInside()
  }

  /** I tasti tenuti premuti, da −1 a 1. */
  steer(keys: { readonly right: number; readonly ahead: number; readonly turn: number; readonly closer: number }): void {
    this.keys.right = keys.right; this.keys.ahead = keys.ahead; this.keys.turn = keys.turn; this.keys.closer = keys.closer
    if (this.steering) this.flight = null
  }
  private get steering(): boolean { return !!(this.keys.right || this.keys.ahead || this.keys.turn || this.keys.closer) }

  /** Il volo verso una cosa (AS-58). Con «riduci movimento» diventa un salto (AS-107). */
  flyTo(to: { readonly x: number; readonly z: number; readonly distance?: number; readonly floor?: number }, calm: boolean): void {
    const floor = to.floor ?? this.view.floor
    this.held = null
    this.wanted.x = to.x; this.wanted.z = to.z
    if (to.distance !== undefined) this.wanted.distance = to.distance
    this.keepInside()
    if (calm) {
      this.flight = null
      this.view.floor = floor
      this.arrive()
      this.moving = true
      return
    }
    this.flight = {
      fromX: this.view.x, fromZ: this.view.z, fromDistance: this.view.distance,
      toX: this.wanted.x, toZ: this.wanted.z, toDistance: this.wanted.distance, floor, done: 0,
    }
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

  /** Un punto del negozio visto da `view`: `u` verso destra e `v` verso l'alto, 1 a mezza altezza della finestra. */
  private lens(view: Readonly<Pose>, x: number, y: number, z: number): { u: number; v: number } {
    const tilt = this.tilt(view.distance)
    const sinTilt = Math.sin(tilt), cosTilt = Math.cos(tilt), sinTurn = Math.sin(view.turn), cosTurn = Math.cos(view.turn)
    const dx = x - view.x - view.distance * sinTilt * sinTurn, dy = y - view.distance * cosTilt, dz = z - view.z - view.distance * sinTilt * cosTurn
    const depth = Math.max(0.01, -dx * sinTilt * sinTurn - dy * cosTilt - dz * sinTilt * cosTurn)
    return {
      u: (dx * cosTurn - dz * sinTurn) / (depth * HALF_FIELD),
      v: (-dx * sinTurn * cosTilt + dy * sinTilt - dz * cosTurn * cosTilt) / (depth * HALF_FIELD),
    }
  }

  // ------------------------------------------------------------ di suo
  private within(distance: number): number { return Math.min(this.farthest, Math.max(NEAREST, distance)) }
  private keepInside(): void {
    this.wanted.x = Math.min(this.lot.maxX + OUTSIDE, Math.max(this.lot.minX - OUTSIDE, this.wanted.x))
    this.wanted.z = Math.min(this.lot.maxZ + OUTSIDE, Math.max(this.lot.minZ - OUTSIDE, this.wanted.z))
    this.wanted.distance = this.within(this.wanted.distance)
  }
  private arrive(): void {
    this.view.x = this.wanted.x; this.view.z = this.wanted.z; this.view.distance = this.wanted.distance; this.view.turn = this.wanted.turn
  }

  private steerFor(seconds: number): void {
    const { right, ahead, turn, closer } = this.keys, sin = Math.sin(this.wanted.turn), cos = Math.cos(this.wanted.turn)
    const way = STEER_PAN * this.wanted.distance * seconds
    this.wanted.x += (right * cos - ahead * sin) * way
    this.wanted.z += (-right * sin - ahead * cos) * way
    this.wanted.turn += turn * STEER_TURN * seconds
    this.wanted.distance = this.within(this.wanted.distance * Math.exp(-closer * STEER_ZOOM * seconds))
    this.keepInside()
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
    if (flight.done >= 1) this.flight = null
  }
}
