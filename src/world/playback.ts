// Dai messaggi delle regole a ciò che si vede adesso (docs/tecnica/negozio-3d.md, 7): mette insieme l'orologio della vista, la copia
// del negozio e il movimento. Calcolo puro. Lo usano il mondo vero e la mappa piatta, così un messaggio si legge in un modo solo.
import { cellFrom, cellNumber, type Cell, type Slot } from '../shared/basics'
import type { Change, Frame } from '../shared/frame'
import { ACTION, TRUCK, readSegment } from '../shared/frame'
import type { PlanCopy } from '../rules/placement'
import { applyToPlan, planFrom } from '../rules/placement'
import type { Snapshot } from '../shared/snapshot'
import { ViewClock } from './clock'
import { landOf } from './grid'
import { Motion } from './motion'
import { ShopCopy } from './shop-copy'

const SECOND = 1000
/** Chi arriva cresce, e chi se ne va si rimpicciolisce, in un quarto di secondo (docs/tecnica/negozio-3d.md, 7.6). */
export const APPEARS = 0.25
/**
 * Quanti metri oltre l'ultima riga del lotto, sul marciapiede, parte chi arriva e finisce chi se ne va (7.6). Chi se ne va ne fa mezzo in più:
 * la vista è un attimo indietro, e così comincia a rimpicciolirsi quando è già fuori.
 */
const OUTSIDE = { comes: 1, goes: 1.5 }

/** Un cambiamento che aspetta il suo istante. `row`: di chi parla, deciso quando è arrivato, perché poi il posto può passare a un altro. */
interface Waiting { readonly change: Change; readonly row: number }

export class Playback {
  readonly clock = new ViewClock()
  readonly motion = new Motion()
  shop: ShopCopy
  /** La pianta come la leggono le regole: dice se ciò che si ha in mano può stare lì (docs/tecnica/negozio-3d.md, 6.3). */
  plan: PlanCopy
  /** Di ogni persona in vista, e del camion, la sua riga in `motion`. */
  readonly rows = new Map<Slot, number>()
  /** L'ultimo passo ricevuto. */
  step: number
  /** Un messaggio si è perso: fino al prossimo stato completo non se ne applicano altri. */
  broken = false
  /** Quante caselle della strada il proprietario ha già passato, contando quella in cui sta entrando: le regole la mandano solo quando cambia (AS-88). */
  passed = 0

  /** Di chi è adesso ogni posto, contando anche chi è appena arrivato e non si vede ancora. */
  private readonly owners = new Map<Slot, number>()
  private waiting: Waiting[] = []
  /** Di chi se n'è appena andato: la riga resta sua finché non è sparito del tutto. */
  private readonly parting = new Map<number, number>()
  /** Chi entra con il messaggio che si sta leggendo, finché non si trova il suo primo tratto a piedi. */
  private readonly arriving = new Set<number>()

  constructor(all: Snapshot) {
    this.shop = new ShopCopy(all)
    this.plan = planFrom(all)
    this.step = all.step
    this.open(all)
  }

  /** Uno stato completo: all'apertura, dopo un salto o quando un messaggio si è perso. */
  open(all: Snapshot): void {
    this.shop = new ShopCopy(all)
    this.plan = planFrom(all)
    this.step = all.step
    this.broken = false
    this.waiting = []
    this.passed = 0
    for (const row of this.owners.values()) this.motion.remove(row)
    for (const row of this.rows.values()) this.motion.remove(row)
    for (const row of this.parting.keys()) this.motion.remove(row)
    this.parting.clear()
    this.owners.clear()
    this.rows.clear()
    this.clock.start(all.now, all.pace, all.paused)
    for (const { who } of all.people) {
      const row = this.motion.add()
      this.owners.set(who, row)
      this.rows.set(who, row)
    }
    this.readSegments(all.segments, all.count)
  }

  /** Un messaggio. `false`: ne manca uno, e serve lo stato completo. Il blocco dei tratti si può restituire subito. */
  receive(frame: Frame): boolean {
    if (this.broken) return false
    if (frame.step !== this.step + 1) { this.broken = true; return false }
    this.step = frame.step
    this.clock.message(frame.now, frame.pace, frame.paused)
    // prima chi entra: i tratti di questo messaggio parlano già dei nuovi
    const arrived = frame.changes.map((change): Waiting => ({ change, row: this.rowOf(change) }))
    this.waiting.push(...arrived)
    this.waiting.sort((a, b) => a.change.at - b.change.at)   // a pari istante resta l'ordine di arrivo
    this.readSegments(frame.segments, frame.count)
    this.arriving.clear()
    // per ultimo chi esce: nello stesso messaggio può avere ancora un tratto, quindi il posto è suo fino in fondo
    for (const { change, row } of arrived) if (change.is === 'leave' && this.owners.get(change.who) === row) this.owners.delete(change.who)
    return true
  }

  /** Un fotogramma più avanti. Chiama `shown` per ogni cambiamento che si vede adesso, dopo averlo messo nella copia. */
  tick(seconds: number, shown?: (change: Change) => void): void {
    this.clock.tick(seconds)
    let done = 0
    while (done < this.waiting.length && this.waiting[done].change.at / SECOND <= this.clock.time) {
      const { change, row } = this.waiting[done++]
      if (change.is === 'enter') this.rows.set(change.who, row)
      if (!this.shop.apply(change)) this.broken = true
      applyToPlan(this.plan, change)
      if (change.is === 'path') this.passed = 0
      if (change.is === 'leave') {
        if (row >= 0) this.parting.set(row, this.clock.time + Math.max(APPEARS, this.goesOut(row)))
        if (this.rows.get(change.who) === row) this.rows.delete(change.who)
      }
      shown?.(change)
    }
    if (done) this.waiting.splice(0, done)
    for (const [row, until] of this.parting) if (this.clock.time >= until) { this.motion.remove(row); this.parting.delete(row) }
    this.motion.update(this.clock.time, seconds)
    this.follow()
  }

  /** Quando non si vede più chi se n'è appena andato. */
  goneAt(row: number): number { return this.parting.get(row) ?? this.clock.time }

  /** L'ultima riga del lotto, dove le regole fanno comparire e sparire chi va a piedi; e il marciapiede lì davanti. */
  private get edge(): number { return landOf(this.shop.structure.lots).maxZ - 0.5 }
  /** Un passo ancora, fino al marciapiede: quanto dura. 0 se è sparito altrove. */
  private goesOut(row: number): number {
    const { motion, edge } = this
    return motion.restZ(row) === edge ? motion.goesOnTo(row, motion.restX(row), edge + OUTSIDE.goes, this.clock.time) : 0
  }

  /** Le caselle della strada che gli restano dopo quella in cui sta entrando, che è l'arrivo del suo tratto: si disegna da lui a lì, e poi queste. */
  get ahead(): readonly Cell[] { return Array.from(this.shop.path.subarray(this.passed), cellFrom) }

  private follow(): void {
    const { path } = this.shop
    if (this.passed >= path.length) return
    const row = this.rows.get(this.shop.owner()?.who ?? -1)
    if (row === undefined) return
    const col = Math.floor(this.motion.restX(row)) + 1, line = Math.floor(this.motion.restZ(row)) + 1
    // la più avanti fra quelle in cui può essere: dopo un salto del browser ne ha passate tante insieme
    this.passed = Math.max(this.passed, path.lastIndexOf(cellNumber({ col, row: line, floor: this.motion.floor(row) })) + 1)
  }

  private rowOf(change: Change): number {
    if (change.is === 'enter') {
      const row = this.motion.add()
      this.owners.set(change.who, row)
      this.arriving.add(row)
      return row
    }
    if (change.is !== 'leave' && change.is !== 'hands' && change.is !== 'mood') return -1
    return this.owners.get(change.who) ?? -1
  }

  /** Valgono i primi `count` tratti: il resto del blocco è avanzo di un messaggio vecchio. */
  private readSegments(block: ArrayBuffer, count: number): void {
    const view = new DataView(block)
    for (let i = 0; i < count; i++) {
      const segment = readSegment(view, i)
      let row = this.owners.get(segment.who)
      if (row === undefined) {
        // il camion non ha un `enter`: compare con il suo primo tratto
        if (segment.who !== TRUCK) { this.broken = true; continue }
        row = this.motion.add()
        this.owners.set(TRUCK, row)
        this.rows.set(TRUCK, row)
      }
      this.motion.push(row, segment, this.clock.rules, this.clock.time, this.clock.paused)
      if (segment.action === ACTION.walk && this.arriving.delete(row) && segment.fromZ === this.edge) this.motion.comesFrom(row, segment.fromX, this.edge + OUTSIDE.comes)
    }
  }
}
