// Le regole vere, ma ogni cliente ha un carrello o un cestino: nelle regole arrivano nel giro 1 della fase 2 (CL-65).
import type { Frame, Holding } from '../../src/shared/frame'
import { ACTION, SEGMENT_BYTES } from '../../src/shared/frame'
import type { Snapshot } from '../../src/shared/snapshot'
import type { Order } from '../../src/stand-in/world'
import { RealShop } from '../../src/stand-in/world'

const AHEAD = 16, BEHIND = 32

export class LoadedShop extends RealShop {
  private readonly guests = new Set<number>()
  private readonly went = new Map<number, number>()

  constructor(from: string, private readonly what: 'basket' | 'cart', orders: readonly Order[] = []) { super(from, orders) }

  override snapshot(): Omit<Snapshot, 'step' | 'pace'> {
    const shop = super.snapshot()
    for (const { who, person } of shop.people) if (person.kind === 'customer') this.guests.add(who)
    this.mark(shop.segments, shop.count)
    return { ...shop, people: shop.people.map((one) => (this.guests.has(one.who) ? { ...one, holds: this.holding(one.holds) } : one)) }
  }
  override takeFrame(spare?: ArrayBuffer): Omit<Frame, 'step' | 'pace'> {
    const frame = super.takeFrame(spare), changes = frame.changes.flatMap((change): Frame['changes'] => {
      if (change.is === 'leave') { this.guests.delete(change.who); this.went.delete(change.who) }
      if (change.is === 'enter' && 'person' in change && change.person.kind === 'customer') { this.guests.add(change.who); return [change, { ...change, is: 'hands', holds: this.holding(null) }] }
      return [change.is === 'hands' && this.guests.has(change.who) ? { ...change, holds: this.holding(change.holds) } : change]
    })
    this.mark(frame.segments, frame.count)
    return { ...frame, changes }
  }
  private holding(holds: Holding | null): Holding { return { ...holds, what: this.what, fill: holds?.fill ?? 0 } }
  /** Il carrello sta davanti, e dietro a chi torna indietro. */
  private mark(segments: ArrayBuffer, count: number): void {
    if (this.what === 'basket') return
    const block = new DataView(segments)
    for (let at = 0; at < count * SEGMENT_BYTES; at += SEGMENT_BYTES) {
      const who = block.getUint16(at, true), [fromX, fromZ, toX, toZ] = [8, 12, 16, 20].map((value) => block.getFloat32(at + value, true)), action = block.getUint8(at + 2) % 128
      if (!this.guests.has(who)) continue
      const yaw = Math.atan2(toX - fromX, toZ - fromZ), was = this.went.get(who), walks = action === ACTION.walk && Math.hypot(toX - fromX, toZ - fromZ) > 0.05
      block.setUint8(at + 3, block.getUint8(at + 3) | (walks && was !== undefined && Math.cos(yaw - was) < -0.7 ? BEHIND : AHEAD))
      if (walks) this.went.set(who, yaw)
    }
  }
}
