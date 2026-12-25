// «Magazzino»: un prodotto per riga (SC-80), oppure gli scaffali del retro con i loro moduli (SC-81). Arrivano insieme.
import type { CatalogId, Named, Size } from '../basics'
import type { PageBase } from '../pages'
import type { ShelfCard } from './furniture'

export interface StockroomPage extends PageBase {
  readonly page: 'stockroom'
  readonly room: SpaceLeft
  readonly goods: readonly StockroomGoods[]                    // ciò che è in magazzino, allo scarico o in viaggio, e ciò che ha un modulo, anche vuoto; i materiali in fondo
  readonly racks: readonly Rack[]                              // gli arredi da deposito pronti, dal primo comprato
}
/** Quanto posto resta nei moduli, di quello che c'è in tutto. La merce in viaggio conta come già arrivata (ME-33). */
export interface SpaceLeft { readonly free: Size; readonly space: Size }
export interface StockroomGoods { readonly product: CatalogId; readonly stockroom: number; readonly dock: number; readonly coming: number }
export interface Rack extends Named { readonly shelves: readonly ShelfCard[] }
