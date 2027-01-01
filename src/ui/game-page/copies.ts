// Che cosa si legge di una copia salvata, e quale si perde aprendone un'altra (PA-87, PA-97). Senza React.
import type { Erasing, Room, ShownCopy, SlotsView } from '@/save/client'
import type { SlotNumber } from '@/shared/saves'

export const copyIn = (view: SlotsView | null, slot: SlotNumber): ShownCopy | null => view?.slots[slot - 1] ?? null

/** Quando è stata salvata una copia; una che il sito non ha ancora, quando è nata in questo browser. */
export const madeAt = (view: SlotsView | null, { save, savedAt }: ShownCopy): string | null => savedAt ?? view?.here.find(({ copy }) => copy.save === save)?.madeAt ?? null

/** Tutto ciò che si perde eliminando uno slot (PA-98): prima le copie che aspettano in questo browser, dalla più nuova, poi quella del sito. */
export function allIn(view: SlotsView | null, slot: SlotNumber): readonly ShownCopy[] {
  const here = view?.here.filter((one) => one.slot === slot).map(({ copy }) => copy).toReversed() ?? [], there = view?.onSite[slot - 1]
  return there && here.every(({ save }) => save !== there.save) ? [...here, there] : here
}
/** Come si dice al sito che cosa si è visto prima di eliminarlo: ciò che è arrivato dopo resta. */
export const seenIn = (view: SlotsView | null, slot: SlotNumber): Erasing =>
  ({ slot, saw: view?.onSite[slot - 1]?.save ?? null, copies: view?.here.filter((one) => one.slot === slot).map(({ copy }) => copy.save) ?? [] })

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
