// Che cosa è già costruito (SV-21). Il catalogo ha le voci di tutte le fasi: questo è l'unico posto che dice quali ci sono davvero. Lo
// guardano gli ordini, «Costruisci», le liste dei clienti, le finestre e i disegni, così si apre tutto insieme e niente è un blocco grigio.
import type { CatalogId } from '../shared/basics'
import type { Entry, Phase } from '../shared/catalog'

/** La fase finita: di lei c'è tutto. Cambia quando si chiude l'ultimo giro della fase dopo. */
const BUILT_PHASE: Phase = 1
/**
 * Della fase dopo, ciò che è già arrivato: un reparto intero, o un arredo. A ogni giro si aggiunge qui ciò che ha il suo modello e la sua
 * confezione; finché un reparto non c'è nessuno lo ordina e nessuno lo cerca.
 */
const ARRIVED: ReadonlySet<CatalogId> = new Set([
  // fase 2, giro 1: le confezioni, le scaffalature, e di che cosa prendere all'ingresso
  'dept-canned-goods', 'dept-breakfast', 'dept-snacks', 'dept-drinks',
  'wall-shelf-tall', 'display-shelf-low', 'gondola-large', 'gondola-low', 'corner-shelf-inner', 'corner-shelf-outer',
  'end-cap', 'pegboard-panel', 'basket-shelf', 'slanted-shelf', 'heavy-duty-shelf', 'split-shelf',
  // fase 2, giro 2: i terreni intorno (CO-14), che il negozio 3D sa già disegnare
  'lot-small', 'lot-medium', 'lot-large', 'lot-extra-large',
  'basket-stand-small', 'rolling-basket-stack', 'cart-row', 'kids-cart-row', 'cart-row-large', 'basket-stand-large',
])

/**
 * Se una voce c'è già nel gioco, con le sue regole, il suo modello e la sua confezione. Non dice se si può comprare: un posto auto c'è, e non
 * si compra ancora (`NOT_SOLD_YET`).
 */
export const isBuilt = ({ id, phase, department }: Pick<Entry, 'id' | 'phase'> & { readonly department?: CatalogId | null }): boolean =>
  phase <= BUILT_PHASE || (phase === BUILT_PHASE + 1 && (ARRIVED.has(id) || ARRIVED.has(department ?? id)))
