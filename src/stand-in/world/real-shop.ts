// Una partita pronta con le regole vere, nella pagina stessa e senza il loro processo (docs/TECNICA.md, 12): per guardare un gesto con i
// tempi che ha davvero. Gli ordini si danno prima, ognuno dopo tanti secondi: così due volte si vede la stessa cosa.
import { openReady } from '../../ready'
import { advance, apply, snapshot, takeFrame, type State } from '../../rules'
import type { Time } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { Frame } from '../../shared/frame'
import type { Reply } from '../../shared/reasons'
import type { Snapshot } from '../../shared/snapshot'

const SECOND = 1000
export type Order = readonly [after: number, command: Command]

/** Ciò che serve di un negozio per farlo vedere: lo sono quello finto e questo. */
export interface AnyShop {
  readonly now: Time
  paused: boolean
  /** In pausa c'è qualcosa di nuovo da dire. */
  readonly hasNews: boolean
  advance(until: Time): void
  takeFrame(spare?: ArrayBuffer): Omit<Frame, 'step' | 'pace'>
  snapshot(): Omit<Snapshot, 'step' | 'pace'>
  apply(command: Command): Reply
}

export class RealShop implements AnyShop {
  hasNews = false
  private readonly state: State
  private readonly orders: Order[]
  private readonly opened: Time
  private stopped = true

  /** `from`: il nome di una partita pronta, o una partita già cominciata. */
  constructor(from: string | State, orders: readonly Order[] = []) {
    this.state = typeof from === 'string' ? openReady(from) : from
    this.orders = [...orders].sort(([a], [b]) => a - b)
    this.opened = this.state.now
  }
  get now(): Time { return this.state.now }
  get paused(): boolean { return this.stopped }
  set paused(on: boolean) { this.apply({ do: 'time.pause', on }) }

  advance(until: Time): void {
    for (let next = this.orders.at(0); next && this.opened + next[0] * SECOND <= until; next = this.orders.at(0)) {
      this.orders.shift()
      const [after, command] = next, reply = this.apply(command)
      if (!reply.ok) throw new Error(`l’ordine dopo ${after} secondi, «${command.do}», non si può fare: ${JSON.stringify(reply.why)}`)
    }
    advance(this.state, until)
  }
  apply(command: Command): Reply {
    const reply = apply(this.state, command)
    if (reply.ok && command.do === 'time.pause') this.stopped = command.on
    this.hasNews = true
    return reply
  }
  takeFrame(spare?: ArrayBuffer): Omit<Frame, 'step' | 'pace'> {
    this.hasNews = false
    return takeFrame(this.state, spare)
  }
  snapshot(): Omit<Snapshot, 'step' | 'pace'> { return snapshot(this.state) }
}

/** Una partita pronta così com'è appena si apre, ferma: ciò che serve a chi guarda un negozio e non lo fa andare avanti. */
export const stillShop = (from: string): Snapshot => ({ step: 0, pace: 1, ...new RealShop(from).snapshot() })
