// La scheda di un arredo (SC-60).
import type { CatalogId, Cents, Id, Time } from '../basics'
import type { Can, PageBase } from '../pages'

export interface FurniturePage extends PageBase {
  readonly page: 'furniture'
  readonly id: Id; readonly model: CatalogId; readonly number: number               // «Frigorifero a due porte 1»
  readonly says: { readonly code: string; readonly product?: CatalogId; readonly at?: Time }   // «Burro: nessun pezzo in sala»
  readonly coming: boolean                                                          // SC-57: «Ci stai già portando la merce.»
  readonly shelves: readonly {
    readonly product: CatalogId | null; readonly units: number; readonly holds: number; readonly missing: boolean
    readonly can: Can<'restock' | 'assign' | 'takeBack'>
  }[]
  readonly paid: Cents; readonly resale: Cents
  readonly can: Can<'move' | 'sell'>
}
