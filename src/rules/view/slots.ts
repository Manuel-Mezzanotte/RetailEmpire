// I posti nei messaggi alla vista (docs/tecnica/regole.md, 3). Un id cresce per tutta la partita e non entra in 16 bit: un posto si riusa.
import type { Id, Slot } from '../../shared/basics'

export class Slots {
  private readonly byId = new Map<Id, Slot>()
  /** Di chi è ogni posto; `null` se è libero, o se lo ha lasciato qualcuno in questo messaggio. */
  private readonly owners: (Id | null)[] = []
  /** I posti lasciati da quando è partito l'ultimo messaggio. */
  private left: Slot[] = []

  /** Chi c'è già riceve i posti in ordine di id. */
  constructor(present: readonly { readonly id: Id }[]) { for (const { id } of present) this.take(id) }

  /** Il primo posto libero più basso. Uno appena lasciato non si ridà nello stesso messaggio: i tratti dicono solo il posto. */
  take(id: Id): Slot {
    if (this.byId.has(id)) throw new Error(`vista: ${id} ha già un posto`)
    let slot = 0
    while (slot < this.owners.length && (this.owners[slot] !== null || this.left.includes(slot))) slot++
    this.owners[slot] = id
    this.byId.set(id, slot)
    return slot
  }
  /** Chi se ne va lascia il suo posto. Dal messaggio dopo è di nuovo libero. */
  leave(id: Id): Slot {
    const slot = this.of(id)
    this.byId.delete(id)
    this.owners[slot] = null
    this.left.push(slot)
    return slot
  }
  of(id: Id): Slot {
    const slot = this.byId.get(id)
    if (slot === undefined) throw new Error(`vista: ${id} non ha un posto`)
    return slot
  }
  has(id: Id): boolean { return this.byId.has(id) }
  /** Quanti posti sono occupati. */
  get size(): number { return this.byId.size }
  /** Il messaggio è partito. */
  sent(): void { this.left = [] }
}
