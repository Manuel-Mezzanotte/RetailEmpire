// Un negozio vero con dentro le persone che si vogliono guardare, ognuna al suo posto: per far vedere i modelli nuovi con la luce e la
// telecamera del gioco, prima che le regole li usino. Il tempo va avanti, ma nessuno cambia quello che fa.
import type { Time } from '../../shared/basics'
import type { Reply } from '../../shared/reasons'
import { ACTION, NONE, NO_SHELF, SEGMENT_BYTES, writeSegment, type Frame, type Holding } from '../../shared/frame'
import type { Snapshot } from '../../shared/snapshot'
import type { Profile } from '../../shared/visitors'
import type { AnyShop } from './real-shop'

/** Una persona ferma a `x` e `z`, in metri, che guarda verso `turn`, in gradi: 0 verso chi guarda da sud, poi verso est. Con `walks` cammina da quella parte. */
export interface Posed {
  readonly profile?: Profile; readonly woman?: boolean; readonly look: number
  readonly x: number; readonly z: number; readonly turn: number
  readonly walks?: boolean
  readonly holds?: 'basket' | 'cart' | 'bag'; readonly fill?: Holding['fill']
}
/** Quanto dura il passo di chi cammina, in secondi, e a quanti metri al secondo va. */
const LASTS = 600, PACE = 1.1

export class PosedShop implements AnyShop {
  paused = false
  hasNews = false
  private readonly whole: Omit<Snapshot, 'step' | 'pace'>
  now: Time

  /** `shop`: il negozio da cui prendere muri, arredi e merce. */
  constructor(shop: Snapshot, people: readonly Posed[]) {
    const block = new ArrayBuffer(people.length * SEGMENT_BYTES), view = new DataView(block)
    people.forEach(({ x, z, turn, walks }, who) => {
      const a = (turn * Math.PI) / 180, far = walks ? PACE * LASTS : 1, start = walks ? -1 : 0
      const [fromX, fromZ] = [x - Math.sin(a) * PACE * -start, z - Math.cos(a) * PACE * -start]
      writeSegment(view, who, {
        who, action: walks ? ACTION.walk : ACTION.idle, atOnce: true, floor: 0, cart: null, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0,
        fromX, fromZ, toX: fromX + Math.sin(a) * far, toZ: fromZ + Math.cos(a) * far, start, end: start + LASTS,
      })
    })
    this.now = shop.now
    this.whole = {
      ...shop, paused: false, path: new Uint16Array(), segments: block, count: people.length,
      people: people.map(({ profile, woman, look, holds, fill = 0 }, who) => ({ who, person: { id: 200_000 + who, kind: 'customer', look, profile, woman, wardrobe: 2, companions: 0 }, holds: holds ? { what: holds, fill } : null, face: 'happy', hurry: false })),
    }
  }
  advance(until: Time): void { this.now = until }
  takeFrame(): Omit<Frame, 'step' | 'pace'> { return { now: this.now, paused: this.paused, segments: new ArrayBuffer(0), count: 0, changes: [] } }
  snapshot(): Omit<Snapshot, 'step' | 'pace'> { return { ...this.whole, now: this.now } }
  apply(command: { do: string; on?: boolean }): Reply {
    if (command.do !== 'time.pause') throw new Error('le persone in posa non prendono ordini')
    this.paused = command.on === true
    this.hasNews = true
    return { ok: true }
  }
}
