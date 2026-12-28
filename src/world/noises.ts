// Che cosa si potrebbe sentire (AS-111, AS-119; docs/tecnica/negozio-3d.md, 7.8): a ogni passo, contatto, anta e scontrino un avviso, che dice
// quanto è vicino al centro di ciò che si guarda e da che parte. Se si sente, e quanto forte, lo decide chi lo riproduce. Conti puri.
import { cellNumber, type Id } from '../shared/basics'
import type { Change, StructureLook } from '../shared/frame'
import { ACTION, TRUCK } from '../shared/frame'
import type { SoundName } from '../shared/sounds'
import type { WorldEvent } from '../shared/world'
import type { Camera } from './camera'
import { NORMAL_DISTANCE } from './camera'
import { cellAt, edgeKey, edgeLine, onGrid } from './grid'
import type { Playback } from './playback'
import { whereIs } from './things'

/** Un posto del negozio in cui succede qualcosa. */
export interface Source { readonly x: number; readonly z: number; readonly floor: number }

/** Si sentono solo da vicino, e solo se si stanno guardando. Da più su, o da un altro punto, non partono nemmeno: con la folla sarebbero centinaia al secondo. */
const CLOSE: ReadonlySet<SoundName> = new Set<SoundName>(['steps', 'shelf', 'crate', 'coolerDoor', 'scanner', 'build'])
/** A che punto del passo tocca terra un piede, e poi l'altro (`walk` in `motions.json`). E a quanti metri al secondo si sta camminando. */
const FEET = [0.08, 0.58], WALKS = 0.3
/**
 * Si sentono camminare solo le due persone più vicine al centro, e solo se si guarda da meno di tanti metri. *Perché:* in un negozio pieno quattrocento
 * persone fanno più di mille passi al secondo, e darebbero fastidio; lì c'è già il brusio (AS-112, decisione 82).
 */
const HEARD_WALKING = 2
export const STEPS_WITHIN = 16
/**
 * Il campanello non suona a ogni persona: fra una volta e l'altra passano almeno tanti secondi veri. *Perché venti:* già nel primo negozio entra qualcuno ogni
 * otto o dieci secondi, e più avanti uno al secondo. Così si sente al massimo tre volte al minuto: dice che arriva gente, e non diventa un ritornello (decisione 82).
 */
const BELL = 20
/** Ogni quanti secondi veri si dice da dove si guarda, e quanti clienti si vedono; e si sceglie chi si sente camminare. */
const EARS = 0.5
/** Dopo un salto del browser si vede tutto insieme ciò che è successo intanto: ciò che è più vecchio di così non si sente. */
const LATE = 1

export class Noises {
  private readonly steps = new Map<number, number>()
  /** Chi si sente camminare adesso. */
  private walkers: readonly number[] = []
  /** Chi è dentro, fra chi cammina: chi ci arriva da fuori fa suonare la porta. */
  private readonly inside = new Set<number>()
  /** Le cose ancora da montare, e i pezzi di muro: per accorgersi di ciò che cambia. */
  private readonly parcels = new Set<Id>()
  private walls: StructureLook['edges'] = []
  private bell = 0
  private toEars = 0
  /** Il camion è fermo allo scarico; `null` se non c'è. */
  private parked: boolean | null = null

  constructor(private readonly play: Playback, private readonly camera: Camera, private readonly tell: (event: WorldEvent) => void) { this.open() }

  /** Uno stato completo: si riparte da com'è adesso, in silenzio. */
  open(): void {
    const { shop, rows } = this.play
    this.parcels.clear()
    for (const { now } of shop.furniture.values()) if (now.state === 'parcel') this.parcels.add(now.id)
    this.walls = shop.structure.edges
    this.inside.clear()
    this.steps.clear()
    for (const row of rows.values()) if (this.isInside(row)) this.inside.add(row)
    this.parked = this.isParked()
  }

  /** Un rumore in un posto; senza posto riguarda tutto il negozio, e si sente come se fosse in mezzo. */
  hear(name: SoundName, at: Source | null = null): void {
    if (!at) { this.tell({ is: 'sound', name, near: 1000, side: 0 }); return }
    const { across, down } = this.seen(at), near = at.floor === this.camera.view.floor ? Math.round(1000 * Math.max(0, 1 - Math.hypot(across, down))) : 0
    if (CLOSE.has(name) && (!near || this.camera.view.distance >= NORMAL_DISTANCE)) return
    this.tell({ is: 'sound', name, near, side: Math.max(-1, Math.min(1, across)) })
  }
  /** Dove cade un posto nella parte libera dello schermo: 0 in mezzo, 1 sul bordo a destra o in basso, −1 su quello opposto. */
  private seen({ x, z }: Source): { readonly across: number; readonly down: number } {
    const { middleX, middleY, width, height } = this.camera.free, at = this.camera.toScreen(x, 1, z)
    return { across: (at.x - middleX) / (width / 2), down: (at.y - middleY) / (height / 2) }
  }

  /** Un cambiamento che si vede adesso, già messo nella copia del negozio. */
  changed(change: Change): void {
    const { play } = this, { shop } = play, late = play.clock.time - change.at / 1000 > LATE, hear = (name: SoundName, at?: Source | null): void => { if (!late && at !== undefined) this.hear(name, at) }
    const at = (id: Id | undefined): Source | undefined => (id === undefined ? undefined : whereIs(play, { furniture: id }) ?? undefined)
    if (change.is === 'receipt') hear('sale', at(shop.furniture.get(change.checkout)?.now.id))
    else if (change.is === 'shop' && change.state !== 'closing') hear(change.state === 'open' ? 'shopOpen' : 'shopClose', null)
    else if (change.is === 'furniture' && change.now) {
      const { id, state } = change.now
      if (state === 'parcel') this.parcels.add(id)
      else if (state === 'ready' && this.parcels.delete(id)) hear('ready', at(id))
    } else if (change.is === 'structure') {
      // dipingere non fa rumore: conta il pezzo che non c'era, o quello che non c'è più
      const { edges } = change.structure, edge = (added(edges, this.walls) ?? added(this.walls, edges))?.edge
      this.walls = edges
      if (edge) { const { x1, z1, x2, z2 } = edgeLine(edge); hear('construction', { x: (x1 + x2) / 2, z: (z1 + z2) / 2, floor: edge.floor }) }
    }
  }
  private isParked(): boolean | null {
    const { rows, motion } = this.play, row = rows.get(TRUCK)
    return row === undefined ? null : motion.action(row) !== ACTION.drive
  }
  private isInside(row: number): boolean {
    const { motion, shop } = this.play, cell = cellAt(motion.x[row], motion.z[row], motion.floor(row))
    return onGrid(cell) && (shop.structure.rooms[cell.floor]?.[cellNumber({ ...cell, floor: 0 })] ?? 0) > 0
  }

  /** Un fotogramma: quanti secondi sono passati davvero, anche in pausa. */
  tick(seconds: number): void {
    const { play, camera } = this, { motion, rows, shop } = play, { view } = camera
    this.bell -= seconds
    for (const [who, row] of rows) {
      if (who === TRUCK) continue
      const now = motion.step[row], before = this.steps.get(row) ?? now
      this.steps.set(row, now)
      if (motion.speed[row] > WALKS && this.walkers.includes(row) && FEET.some((foot) => passes(foot, before, now))) this.hear('steps', { x: motion.x[row], z: motion.z[row], floor: motion.floor(row) })
      const inside = this.isInside(row)
      if (inside === this.inside.has(row)) continue
      if (!inside) { this.inside.delete(row); continue }
      this.inside.add(row)
      if (shop.people.get(who)?.person.kind === 'owner' || this.bell > 0) continue
      this.bell = BELL
      this.hear('entranceDoor', { x: motion.x[row], z: motion.z[row], floor: motion.floor(row) })
    }
    // si ferma e apre le porte; le chiude e riparte
    const before = this.parked, truck = whereIs(play, { truck: true })
    this.parked = this.isParked()
    if (truck && before !== null && before !== this.parked) this.hear('truck', truck)
    if ((this.toEars -= seconds) > 0) return
    this.toEars = EARS
    let customers = 0
    const walking: { readonly row: number; readonly far: number }[] = []
    for (const [who, row] of rows) {
      if (who === TRUCK || motion.floor(row) !== view.floor) continue
      const { across, down } = this.seen({ x: motion.x[row], z: motion.z[row], floor: view.floor })
      if (shop.people.get(who)?.person.kind === 'customer' && Math.abs(across) <= 1 && Math.abs(down) <= 1) customers++
      if (view.distance < STEPS_WITHIN && motion.speed[row] > WALKS) walking.push({ row, far: Math.hypot(across, down) })
    }
    this.walkers = walking.toSorted((a, b) => a.far - b.far).slice(0, HEARD_WALKING).map(({ row }) => row)
    this.tell({ is: 'ears', distance: view.distance, customers })
  }
}

/** Il primo pezzo di muro che c'è in `now` e non c'era in `before`. */
function added(now: StructureLook['edges'], before: StructureLook['edges']): StructureLook['edges'][number] | undefined {
  const known = new Set(before.map(({ edge, piece }) => `${edgeKey(edge)} ${piece}`))
  return now.find(({ edge, piece }) => !known.has(`${edgeKey(edge)} ${piece}`))
}
/** Un piede ha toccato terra: il passo, che va da 0 a 1 e ricomincia, è passato di lì. In un fotogramma non se ne fa mai mezzo. */
const passes = (foot: number, before: number, now: number): boolean => foot <= now && (foot > before || now < before)
