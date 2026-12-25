// Quanto si aspetta un arredo appena pagato: la consegna e il montaggio (CO-20, CO-55, CO-56).
import { DELIVERY_TIMES, getFurniture, minutes } from '../../catalog'
import type { CatalogId, Cents, Time } from '../../shared/basics'

export interface Waiting { readonly delivery: Time; readonly building: Time }

/** Dal prezzo pagato (CO-56). */
export function deliveryOf(paid: Cents): Time {
  const row = DELIVERY_TIMES.find(({ from }) => paid >= from)
  if (!row) throw new RangeError(`consegne: nessuna riga per ${paid} centesimi`)
  return row.time
}

/** Tutti e due 0 se nel catalogo non ha minuti di montaggio: allora è pronto appena pagato, e non passa da nessuna consegna (CO-20). */
export function waitingFor(model: CatalogId): Waiting {
  const { price, buildMinutes } = getFurniture(model)
  return buildMinutes === 0 ? { delivery: 0, building: 0 } : { delivery: deliveryOf(price), building: minutes(buildMinutes) }
}
