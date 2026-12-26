// Che cosa è aperto: due domande diverse (docs/tecnica/regole.md, 10). Finché non c'è l'albero rispondono così; dalla fase 3 lo dice lui.
import { BUILT_PHASE, FURNITURE, NOT_SOLD_YET, PRODUCTS, STRUCTURE, SUPPLIES } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Entry } from '../../shared/catalog'
import type { State } from '../state'
import { dayOf } from '../time/clock'

const FOR_SALE = new Map<CatalogId, Entry>([...FURNITURE, ...PRODUCTS, ...SUPPLIES, ...STRUCTURE].map((entry) => [entry.id, entry]))

/**
 * Se una voce si può comprare: tutto ciò che è già costruito (SV-21), tranne ciò che c'è nel lotto ma si compra dalla fase dopo.
 * Di una voce che non esiste dice di no. Vuole lo stato anche se per ora non lo guarda: dalla fase 3 l'albero sta lì.
 */
export function canBuy(state: State, id: CatalogId): boolean {
  const entry = FOR_SALE.get(id)
  return entry !== undefined && entry.phase <= BUILT_PHASE && !NOT_SOLD_YET.includes(id)
}

/** Se i clienti chiedono i prodotti di una famiglia, cioè di un nodo: da quando ha avuto un ripiano in sala (CL-38). */
export const isAsked = (state: State, node: CatalogId): boolean => state.growth.families.some((family) => family.node === node)
/** Una famiglia ha avuto un ripiano in sala. Resta aperta anche se poi il ripiano cambia prodotto. */
export function openFamily(state: State, node: CatalogId): void {
  if (!isAsked(state, node)) state.growth.families.push({ node, since: dayOf(state.now) })
}
