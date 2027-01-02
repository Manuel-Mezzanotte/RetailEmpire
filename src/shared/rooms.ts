// Come si chiama una stanza (SC-46): la scheda, la barra in basso e la scritta sul pavimento dicono lo stesso nome.
import type { StructureLook } from './frame'

/** Il numero dopo il nome, «Sala 2»: contano le stanze con lo stesso uso, nell'ordine dei loro numeri. `null` se è l'unica. `room` si conta da 1. */
export function roomNumber(uses: StructureLook['uses'], room: number): number | null {
  const alike = (many: readonly string[]): number => many.filter((use) => use === uses[room - 1]).length
  return alike(uses) > 1 ? alike(uses.slice(0, room)) : null
}
