// Dove sta la merce di un arredo: in magazzino o esposta.
import type { FurnitureModel } from '../../shared/catalog'

/** Un arredo da deposito: i clienti non lo usano mai. La sua merce è in magazzino, quella degli altri è esposta. */
export const isStorage = (model: FurnitureModel): boolean => model.keeps !== null && model.customers === 'none'
