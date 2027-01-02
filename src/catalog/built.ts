// Che cosa è già costruito (SV-21). Il catalogo ha le voci di tutte le fasi: questo è l'unico posto che dice quali ci sono davvero. Lo
// guardano gli ordini, «Costruisci», le liste dei clienti, le finestre e i disegni, così si apre tutto insieme e niente è un blocco grigio.
import type { CatalogId } from '../shared/basics'
import type { Entry, Phase } from '../shared/catalog'

/** La fase finita: di lei c'è tutto. Cambia quando si chiude l'ultimo giro della fase dopo. */
const BUILT_PHASE: Phase = 1

/**
 * Se una voce c'è già nel gioco, con le sue regole, il suo modello e la sua confezione. Non dice se si può comprare: un posto auto c'è, e non
 * si compra ancora (`NOT_SOLD_YET`).
 */
export const isBuilt = ({ phase }: Pick<Entry, 'id' | 'phase'> & { readonly department?: CatalogId | null }): boolean => phase <= BUILT_PHASE
