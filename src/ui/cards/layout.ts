// Dove stanno i ripiani di un arredo (SC-60), e che cosa si può fare su quelli scelti. Senza React: sono conti.
import { getFurniture } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { FurnitureModel } from '@/shared/catalog'
import type { ShelfCard } from '@/shared/pages/furniture'
import type { Reason } from '@/shared/reasons'

/** Un arredo da deposito: i suoi ripiani si chiamano moduli (SC-187). */
export const isRack = (model: CatalogId): boolean => getFurniture(model).category === 'stockroom'

/** Una cassa: il suo ripiano è solo per le buste di carta (ME-112). */
export const isCheckout = (model: CatalogId): boolean => getFurniture(model).category === 'checkouts'

/** Un lato di un arredo: le sue colonne da sinistra a destra, guardandolo, e in ognuna i numeri dei ripiani dall'alto in basso (CA-11). */
export type Side = readonly (readonly number[])[]

/**
 * I lati da cui si prende: uno, o due se chi rifornisce va davanti e dietro, e allora la prima metà dei ripiani è davanti. Su ogni lato c'è una
 * colonna per casella, se i ripiani si dividono in parti uguali; se no stanno uno sopra l'altro (docs/tecnica/modelli.md, 3.2).
 */
export function sidesOf({ shelves, width, staff }: FurnitureModel): readonly Side[] {
  const sides = staff === 'both' ? 2 : 1, each = shelves / sides, columns = each % width === 0 ? width : 1, rows = each / columns
  return Array.from({ length: sides }, (_, side) => Array.from({ length: columns }, (_, column) => Array.from({ length: rows }, (_, row) => side * each + column * rows + row + 1)))
}

/** Se quella colonna è una porta: tutti i suoi ripiani stanno dietro un'anta che gira. */
export const isDoor = ({ data }: FurnitureModel, column: readonly number[]): boolean => column.every((shelf) => data.swingDoors?.includes(shelf))

/** Se sono gli stessi ripiani. */
export const same = (one: readonly number[], other: readonly number[]): boolean => one.length === other.length && one.every((shelf) => other.includes(shelf))

/**
 * I ripiani già scelti quando se ne clicca uno nel negozio: lui solo. Se però il suo prodotto è finito in tutta la sala, tutti quelli di quel
 * prodotto: chi clicca la scatola vuota lo rifornisce con un clic in più (SC-E2). Un clic sulla scatola arriva uguale a uno sul ripiano.
 */
export function chosenBy(shelf: number, shelves: readonly ShelfCard[]): readonly number[] {
  const { label, missing } = shelves[shelf - 1]
  return missing ? shelves.flatMap((one, index) => (one.missing && one.label === label ? [index + 1] : [])) : [shelf]
}

/** Il posto di un ripiano, per dirlo a parole: la riga dall'alto, se ce n'è più di una, e da che parte sta, se ce n'è più di una. */
export interface Spot { readonly row: number | null; readonly side: 'left' | 'right' | 'front' | 'back' | null; readonly door: number | null }
export function spotOf(model: FurnitureModel, shelf: number): Spot {
  const sides = sidesOf(model), side = sides.findIndex((columns) => columns.some((column) => column.includes(shelf))), columns = sides[side], at = columns.findIndex((column) => column.includes(shelf))
  return {
    row: columns[at].length > 1 ? columns[at].indexOf(shelf) + 1 : null,
    side: sides.length > 1 ? (side === 0 ? 'front' : 'back') : columns.length === 2 ? (at === 0 ? 'left' : 'right') : null,
    door: columns.length > 2 ? at + 1 : null,
  }
}

/** I motivi che valgono solo se valgono per tutti: «È già tutto pieno» con accanto un ripiano vuoto non sarebbe vero. */
const LAST: readonly Reason['code'][] = ['restock.full', 'takeBack.nothing', 'impossible']
/**
 * Perché un pulsante è spento, con più ripiani scelti: basta che vada bene uno per accenderlo (docs/tecnica/formati.md, 6). Se no si legge
 * il primo motivo che si può sistemare, e i pezzi senza un posto si sommano.
 */
export function together(shelves: readonly ShelfCard[], button: keyof ShelfCard['can']): Reason | null {
  const reasons = shelves.map(({ can }) => can[button])
  if (reasons.includes(null)) return null
  const why = reasons.filter((reason) => reason !== null), worst = why.toSorted((a, b) => LAST.indexOf(a.code) - LAST.indexOf(b.code))[0] ?? { code: 'impossible' }
  return worst.code === 'takeBack.noRoom' ? { ...worst, units: why.reduce((sum, one) => sum + (one.code === 'takeBack.noRoom' ? one.units : 0), 0) } : worst
}
