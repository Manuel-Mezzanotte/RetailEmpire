// I pezzi dei muri, per l'elenco di «Costruisci» e per «Cambialo con».
import type { CatalogId } from '../../../shared/basics'

/** Quelli di un muro esterno, nell'ordine di CO-127. */
export const OUTER: readonly CatalogId[] = ['structure-wall', 'structure-wall-with-window', 'structure-wall-with-large-window', 'structure-window', 'structure-door']
/** Anche lei va su un muro esterno, ma è larga tre bordi: nei muri degli esempi non ci sta. */
export const WIDE = 'structure-automatic-door'
/** Quelli che vanno dentro il negozio. */
export const INNER: readonly CatalogId[] = [
  'structure-partition', 'structure-partition-with-window', 'structure-low-wall', 'structure-glass-partition', 'structure-interior-door', 'structure-interior-double-door',
]
