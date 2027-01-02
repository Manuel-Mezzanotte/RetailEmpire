// La scheda di un prodotto (SC-84), con `of` = il suo codice.
import type { CatalogId, Named, Time } from '../basics'
import type { Can, PageBase } from '../pages'
import type { PriceTag } from './prices'
import type { Reserve, Stock } from './stock'

export interface ProductPage extends PageBase {
  readonly page: 'product'
  readonly product: CatalogId
  // dov'è la merce, nell'ordine di ME-09
  readonly coming: readonly Coming[]                           // in viaggio, una voce per consegna, dalla prima
  readonly dock: number; readonly stockroom: number; readonly displayed: number
  readonly soldToday: number | null                            // null per un materiale, che non si vende
  readonly soldInWeek: number | null                           // negli ultimi sette giorni finiti, senza oggi; all'inizio in quelli che ci sono. null come sopra
  readonly carried: number; readonly withCustomers: number     // si leggono solo se ce ne sono (ME-10)
  readonly stock?: Stock                                        // «Scorta»: minimo e massimo si cambiano qui, con `stock.limits`
  readonly reserve: Reserve                                    // c'è sempre, anche senza «Scorta»
  readonly shelves: readonly ProductShelf[]                    // i suoi ripiani in sala, e per le buste le casse; se non ce n'è nessuno, «Non ha un ripiano in sala»
  readonly price: PriceTag | null                              // null per un materiale
  // «Ordina»: non c'è se il prodotto si compra più avanti e questa è la merce rimasta (decisione 83). «Rifornisci tutti» (ME-53): senza un ripiano non c'è
  readonly can: Can<'order' | 'restock'>
}
export interface Coming { readonly units: number; readonly arrives: Time }
export interface ProductShelf {
  readonly furniture: Named; readonly shelf: number            // il ripiano da 1; un clic apre il suo arredo, già lì
  readonly units: number; readonly holds: number
  readonly assigned: boolean                                   // no: il cartellino è di un altro, o è stato tolto. I pezzi si vendono, ma non se ne portano altri (ME-49, ME-50)
}
