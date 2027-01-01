// Che cosa è aperto: due domande diverse (docs/tecnica/regole.md, 10). Finché non c'è l'albero rispondono così; dalla fase 3 lo dice lui.
import { BUILT_PHASE, FURNITURE, NOT_SOLD_YET, PRODUCTS, STRUCTURE, SUPPLIES } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Entry } from '../../shared/catalog'
import { everyStack, whereIs } from '../goods/count'
import type { State } from '../state'
import { dayOf } from '../time/clock'

const FOR_SALE = new Map<CatalogId, Entry>([...FURNITURE, ...PRODUCTS, ...SUPPLIES, ...STRUCTURE].map((entry) => [entry.id, entry]))

/**
 * Se una voce si può comprare: tutto ciò che è già costruito (SV-21), tranne ciò che si compra dalla fase dopo.
 * Di una voce che non esiste dice di no. Vuole lo stato anche se per ora non lo guarda: dalla fase 3 l'albero sta lì.
 */
export const canBuy = (state: State, id: CatalogId): boolean => isBuilt(id) && !NOT_SOLD_YET.includes(id)
/** Se una voce è già costruita, anche se si compra più avanti. */
export const isBuilt = (id: CatalogId): boolean => (FOR_SALE.get(id)?.phase ?? Infinity) <= BUILT_PHASE

/**
 * La merce rimasta di quando si comprava: una partita già cominciata può averne in magazzino, sul ripiano o in viaggio. Fino all'ultimo pezzo
 * si assegna e si vende come il resto; ordinarne altra no, finché non è aperta (decisione 83).
 */
export function leftovers(state: State): ReadonlySet<CatalogId> {
  const left = new Set<CatalogId>()
  for (const { product } of everyStack(state)) if (!canBuy(state, product)) left.add(product)
  return left
}
/**
 * Se della merce rimasta è finito anche l'ultimo pezzo: non se ne ordina altra, e quelli che un cliente ha in mano o sta prendendo sono già
 * suoi. Da adesso nessuno la cerca più, nemmeno chi l'aveva nella lista (CL-39). Di ciò che si ordina dice sempre di no.
 */
export function isOver(state: State, product: CatalogId): boolean {
  if (canBuy(state, product)) return false
  const { inTransit, atDock, inStockroom, onShelf, carried } = whereIs(state)(product)
  const picked = state.people.reduce((sum, { gesture }) => (gesture?.kind === 'pick' && gesture.product === product ? sum + gesture.units : sum), 0)
  return inTransit + atDock + inStockroom + onShelf + carried <= picked
}

/** Se i clienti chiedono i prodotti di una famiglia, cioè di un nodo: da quando ha avuto un ripiano in sala (CL-38). */
export const isAsked = (state: State, node: CatalogId): boolean => state.growth.families.some((family) => family.node === node)
/** Una famiglia ha avuto un ripiano in sala. Resta aperta anche se poi il ripiano cambia prodotto. */
export function openFamily(state: State, node: CatalogId): void {
  if (!isAsked(state, node)) state.growth.families.push({ node, since: dayOf(state.now) })
}
