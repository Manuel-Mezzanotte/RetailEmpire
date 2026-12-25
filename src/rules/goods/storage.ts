// Dove sta la merce di un arredo, in magazzino o esposta, e in che ordine si riempiono i suoi moduli.
import type { FurnitureModel } from '../../shared/catalog'

/** Un arredo da deposito: i clienti non lo usano mai. La sua merce è in magazzino, quella degli altri è esposta. */
export const isStorage = (model: FurnitureModel): boolean => model.keeps !== null && model.customers === 'none'

/**
 * I numeri dei moduli, da quello che si riempie per primo: il più in basso e, alla stessa altezza, il più a sinistra (ME-40). I numeri vanno
 * dall'alto in basso, poi la colonna accanto (CA-11). C'è una colonna per casella se i moduli si dividono in parti uguali, altrimenti
 * stanno tutti uno sopra l'altro (docs/tecnica/modelli.md, 3.2).
 */
export function fillOrder({ shelves, width }: FurnitureModel): readonly number[] {
  const columns = shelves % width === 0 ? width : 1, high = shelves / columns
  return Array.from({ length: shelves }, (_, turn) => (turn % columns) * high + high - Math.floor(turn / columns))
}
