// Quanti pezzi si vedono su ogni ripiano (docs/tecnica/negozio-3d.md, 7.5). Le regole contano un pezzo a gesto finito; la mano lo muove
// prima, quando lo tocca. Sul ripiano si vede il numero delle regole, più o meno ciò che le mani hanno già mosso. Lo stesso per i posti
// dello scarico, il cui arredo è `NONE`. Calcolo puro.
import type { CatalogId, Slot } from '../shared/basics'

/** Ciò che una persona ha già mosso e le regole non hanno ancora contato: con il meno, pezzi presi. */
interface Early { readonly slot: Slot; readonly shelf: number; readonly product: CatalogId; readonly pieces: number }
export interface ShelfNow { readonly product: CatalogId | null; readonly units: number }

export class Stock {
  private readonly early = new Map<Slot, Early>()

  /** `rules`: che cosa dicono le regole di un ripiano. `show`: mostra quel ripiano così; `arrives`: ciò che c'è in più l'ha portato il camion. */
  constructor(private readonly rules: (slot: Slot, shelf: number) => ShelfNow | null, private readonly show: (slot: Slot, shelf: number, now: ShelfNow, arrives: boolean) => void) {}

  /** Quanti pezzi ha mosso in tutto, in questo gesto, la persona `who`. Zero: sta per posarne lì, e un ripiano vuoto prepara i loro posti. */
  move(who: Slot, slot: Slot, shelf: number, product: CatalogId, pieces: number): void {
    const before = this.early.get(who)
    if (before && (before.slot !== slot || before.shelf !== shelf)) this.settle(who)
    else if (before?.pieces === pieces) return
    this.early.set(who, { slot, shelf, product, pieces })
    this.refresh(slot, shelf)
  }
  /** Il numero nuovo è arrivato, o il gesto si è interrotto: ciò che aveva mosso non conta più. */
  settle(who: Slot): void {
    const before = this.early.get(who)
    if (!before) return
    this.early.delete(who)
    this.refresh(before.slot, before.shelf)
  }

  now(slot: Slot, shelf: number): ShelfNow | null {
    const counted = this.rules(slot, shelf)
    if (!counted) return null
    let { product, units } = counted
    for (const early of this.early.values()) {
      if (early.slot !== slot || early.shelf !== shelf) continue
      units += early.pieces
      // il primo pezzo su un ripiano vuoto
      product ??= early.product
    }
    return { product, units: Math.max(0, units) }
  }
  refresh(slot: Slot, shelf: number, arrives = false): void {
    const now = this.now(slot, shelf)
    if (now) this.show(slot, shelf, now, arrives)
  }
}
