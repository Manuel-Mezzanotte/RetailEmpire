// Che cosa si legge di una copia salvata, e quale si perde aprendone un'altra (PA-87, PA-97). Senza React.
import type { Room, ShownCopy, SlotsView } from '@/save/client'
import type { SlotNumber } from '@/shared/saves'

export const copyIn = (view: SlotsView | null, slot: SlotNumber): ShownCopy | null => view?.slots[slot - 1] ?? null

/** Ciò che si dice di una copia: il negozio, il momento, il saldo, e il nome se l'ha scritto il giocatore. */
export const factsOf = ({ name, summary: { shop, now, balance } }: ShownCopy) => ({ name: name ?? '', shop, now, balance })

/** Un momento vero, nell'ora di questo computer. I mesi si contano da zero. */
export function realMoment(at: string): { readonly year: number; readonly month: number; readonly day: number; readonly minutes: number } {
  const here = new Date(at)
  return { year: here.getFullYear(), month: here.getMonth(), day: here.getDate(), minutes: here.getHours() * 60 + here.getMinutes() }
}

/**
 * La partita dello slot 1, se un'altra che si apre la farebbe perdere; null se non si perde niente. `coming`: la copia dello slot 2 o 3 che si
 * apre, null per una partita nuova. Una partita già conservata nella copia che si apre non si perde (PA-97).
 */
export function lostBy(view: SlotsView | null, coming: ShownCopy | null): ShownCopy | null {
  const there = copyIn(view, 1)
  return there && there.save !== coming?.base && there.save !== coming?.save ? there : null
}
/** Se una risposta già data vale ancora: negli slot c'è ciò che si era letto. */
export const stillHolds = (view: SlotsView | null, { saw, keepIn }: Room): boolean =>
  copyIn(view, 1)?.save === saw && (!keepIn || (copyIn(view, keepIn.slot)?.save ?? null) === keepIn.saw)
