// Che cosa si potrebbe sentire (AS-111, AS-119; docs/tecnica/negozio-3d.md, 7.8): a ogni bip, colpo e scontrino un avviso, che dice dove nasce; e
// cinque volte al secondo da dove si guarda e quanta gente c'è lì. Quanto forte si sente lo decide chi lo riproduce. Conti puri.
import { TRUCK_STOP } from '../catalog'
import { cellNumber, type Id } from '../shared/basics'
import type { Change } from '../shared/frame'
import { TRUCK } from '../shared/frame'
import { nearness, REACH, TRUCK_BRAKES, TRUCK_FADES, type SoundName } from '../shared/sounds'
import type { WorldEvent } from '../shared/world'
import type { Camera } from './camera'
import { journeyOf, LEAVES_AFTER, STOPS_AFTER, type Journey } from './driving'
import { cellAt, onGrid } from './grid'
import type { Playback } from './playback'
import { whereIs } from './things'

/** Un posto del negozio in cui succede qualcosa. */
export interface Source { readonly x: number; readonly z: number; readonly floor: number }

/** Si dicono sempre: due rispondono a un clic, da qualunque altezza; il camion dura tanto, e intanto la telecamera può arrivare lì. Gli altri, da lontano, non partono nemmeno. */
const ANYWHERE: ReadonlySet<SoundName> = new Set<SoundName>(['place', 'denied', 'truckArrive', 'truckLeave'])
/**
 * Il campanello non suona a ogni persona: fra una volta e l'altra passano almeno tanti secondi veri. *Perché venti:* già nel primo negozio entra qualcuno ogni
 * otto o dieci secondi, e più avanti uno al secondo. Così si sente al massimo tre volte al minuto: dice che arriva gente, e non diventa un ritornello (decisione 82).
 */
const BELL = 20
/** Appena il negozio apre si sente l'apertura, che ha già la sua porta: per tanti secondi il campanello aspetta. */
const OPENING = 3
/** Ogni quanti secondi veri si dice da dove si guarda, e quanta gente c'è. */
const EARS = 0.2
/** Dopo un salto del browser si vede tutto insieme ciò che è successo intanto: ciò che è più vecchio di così non si sente. */
const LATE = 1

export class Noises {
  /** Chi è dentro, fra chi cammina: chi ci arriva da fuori fa suonare la porta. */
  private readonly inside = new Set<number>()
  /** Le cose ancora da montare: per accorgersi di quando sono pronte. */
  private readonly parcels = new Set<Id>()
  private bell = 0
  private toEars = 0
  /** Il viaggio del camion che si sta già sentendo. */
  private engine: Journey['way'] | null = null
  /** L'ora che si vedeva nell'ultimo fotogramma. */
  private before = 0

  constructor(private readonly play: Playback, private readonly camera: Camera, private readonly tell: (event: WorldEvent) => void) { this.open() }

  /** Uno stato completo: si riparte da com'è adesso, in silenzio. */
  open(): void {
    const { shop, rows, clock } = this.play
    this.parcels.clear()
    for (const { now } of shop.furniture.values()) if (now.state === 'parcel') this.parcels.add(now.id)
    this.inside.clear()
    for (const row of rows.values()) if (this.isInside(row)) this.inside.add(row)
    this.engine = null
    this.before = clock.time
  }

  /** Un rumore in un posto; senza posto riguarda tutto il negozio. `from`: da che secondo del suono si comincia. Dice se da qui si può sentire. */
  hear(name: SoundName, at: Source | null = null, from = 0): boolean {
    const { view } = this.camera
    if (at && !ANYWHERE.has(name) && (at.floor !== view.floor || !nearness(at, view))) return false
    this.tell({ is: 'sound', name, at: at && { x: at.x, z: at.z }, from })
    return true
  }

  /** Un cambiamento che si vede adesso, già messo nella copia del negozio. */
  changed(change: Change): void {
    const { play } = this, { shop } = play, late = play.clock.time - change.at / 1000 > LATE
    const hear = (name: SoundName, id: Id | undefined): void => { const at = id === undefined ? null : whereIs(play, { furniture: id }); if (!late && at) this.hear(name, at) }
    if (change.is === 'receipt') hear('sale', shop.furniture.get(change.checkout)?.now.id)
    else if (change.is === 'shop' && change.state !== 'closing') {
      if (late) return
      this.hear(change.state === 'open' ? 'shopOpen' : 'shopClose')
      this.bell = Math.max(this.bell, OPENING)
    } else if (change.is === 'furniture' && change.now) {
      const { id, state } = change.now
      if (state === 'parcel') this.parcels.add(id)
      else if (state === 'ready' && this.parcels.delete(id)) hear('ready', id)
    }
  }
  private isInside(row: number): boolean {
    const { motion, shop } = this.play, cell = cellAt(motion.x[row], motion.z[row], motion.floor(row))
    return onGrid(cell) && (shop.structure.rooms[cell.floor]?.[cellNumber({ ...cell, floor: 0 })] ?? 0) > 0
  }

  /** Un fotogramma: quanti secondi sono passati davvero, anche in pausa. */
  tick(seconds: number): void {
    const { play } = this, { motion, rows, shop } = play
    this.bell -= seconds
    for (const [who, row] of rows) {
      if (who === TRUCK) continue
      const inside = this.isInside(row)
      if (inside === this.inside.has(row)) continue
      if (!inside) { this.inside.delete(row); continue }
      this.inside.add(row)
      if (shop.people.get(who)?.person.kind !== 'customer' || this.bell > 0) continue
      // da lontano non si sente, e allora non conta: avvicinandosi suona al primo che entra
      if (this.hear('entranceDoor', { x: motion.x[row], z: motion.z[row], floor: motion.floor(row) })) this.bell = BELL
    }
    this.listenToTruck()
    if ((this.toEars -= seconds) > 0) return
    this.toEars = EARS
    this.listenHere()
  }

  /**
   * Il camion si sente mentre viaggia: quando arriva, in modo che la frenata cada quando si ferma; quando se ne va, mentre si chiudono le porte, in modo
   * che si spenga alla fine della retromarcia. Il suono segue il suo viaggio: dopo una pausa, o aprendo la partita a metà strada, comincia dal punto a
   * cui è arrivato lui.
   */
  private listenToTruck(): void {
    const { rows, motion, clock } = this.play, row = rows.get(TRUCK), journey = row === undefined ? null : journeyOf(motion, row, clock.time), moves = clock.time > this.before
    this.before = clock.time
    if (!journey || clock.still) { this.engine = null; return }
    if (!moves || journey.way === this.engine) return
    const comes = journey.way === 'comes', from = journey.since + (comes ? TRUCK_BRAKES - STOPS_AFTER : TRUCK_FADES - LEAVES_AFTER)
    if (from < 0) return
    this.engine = journey.way
    this.hear(comes ? 'truckArrive' : 'truckLeave', { ...TRUCK_STOP, floor: 0 }, from)
  }

  /** Da dove si guarda, e quanti clienti ci sono lì intorno: di loro si sente il brusio (AS-112). Con quattrocento persone sono quattrocento distanze. */
  private listenHere(): void {
    const { motion, rows, shop } = this.play, { x, z, floor, distance, turn } = this.camera.view
    let people = 0
    for (const [who, row] of rows) {
      const person = shop.people.get(who)?.person
      if (person?.kind === 'customer' && motion.floor(row) === floor && (motion.x[row] - x) ** 2 + (motion.z[row] - z) ** 2 < REACH ** 2) people += 1 + person.companions
    }
    this.tell({ is: 'ears', ears: { x, z, distance, turn, people } })
  }
}
