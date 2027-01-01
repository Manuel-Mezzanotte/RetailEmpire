// «Magazzino»: un prodotto per riga (SC-80), oppure gli scaffali del retro con i loro moduli (SC-81). Arrivano insieme.
import type { CatalogId, Named, Size } from '../basics'
import type { PageBase } from '../pages'
import type { ShelfCard } from './furniture'
import type { Stock } from './stock'

export interface StockroomPage extends PageBase {
  readonly page: 'stockroom'
  readonly room: SpaceLeft
  readonly freeModules?: number                                // «6 moduli liberi»: senza un cartellino e vuoti (ME-39). C'è solo se c'è almeno uno scaffale
  // prima ciò che è da riordinare, anche se nel retro non ce n'è; poi ciò che è in magazzino, allo scarico o in viaggio, e ciò che ha un modulo,
  // anche vuoto; i materiali in fondo
  readonly goods: readonly StockroomGoods[]
  readonly racks: readonly Rack[]                              // gli arredi da deposito pronti, dal primo comprato
}
/** Quanto posto resta nei moduli, di quello che c'è in tutto. La merce in viaggio conta come già arrivata (ME-33). */
export interface SpaceLeft { readonly free: Size; readonly space: Size }
export interface StockroomGoods {
  readonly product: CatalogId
  readonly stockroom: number; readonly dock: number; readonly coming: number
  readonly stock?: Stock                                        // minimo, massimo e quanti ne servono
}
export interface Rack extends Named { readonly shelves: readonly ShelfCard[] }
