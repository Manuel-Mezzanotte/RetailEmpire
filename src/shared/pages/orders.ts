// «Ordini inviati» (SC-79): una riga per consegna, dalla prima che arriva.
import type { Id, Time } from '../basics'
import type { Goods, PageBase } from '../pages'

export interface OrdersPage extends PageBase {
  readonly page: 'orders'
  readonly deliveries: readonly Delivery[]
}
export interface Delivery {
  readonly order: Id
  readonly arrives: Time
  readonly left: Time                                          // a minuti interi, per eccesso; 0 se è già arrivata, ma non c'è posto e aspetta sul camion (ME-35)
  readonly goods: readonly Crates[]                            // ciò che deve ancora scendere
}
/** Dei pezzi e i loro colli: uno cominciato conta intero (ME-59). */
export interface Crates extends Goods { readonly crates: number }
