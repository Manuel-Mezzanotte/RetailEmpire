import type { FurnitureModel, ProductModel } from '@/shared/catalog'

/** Quanti pezzi di un prodotto stanno su un ripiano. */
export const holds = ({ space }: FurnitureModel, { size }: ProductModel): number => Math.floor(space / size)
