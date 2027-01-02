// La scheda di un arredo pronto (SC-60). Finché è in viaggio o da montare al suo posto arriva `parcel`; per una cassa, `checkout`.
import type { CatalogId, Cents, Id } from '../basics'
import type { Can, PageBase } from '../pages'
import type { CheckoutPage } from './checkout'
import type { ParcelPage } from './parcel'
import type { Saying } from './saying'

/** La risposta quando si chiede `furniture`: quale scheda è lo dice `page`, e cambia da sola quando il pacco è montato. */
export type ThingPage = FurniturePage | CheckoutPage | ParcelPage

export interface FurniturePage extends PageBase {
  readonly page: 'furniture'
  readonly id: Id; readonly model: CatalogId; readonly number: number   // «Frigorifero a due porte 1»
  readonly says: Saying                                        // «Burro: finito in sala.»
  readonly coming: boolean                                     // SC-57: «Ci stai già portando la merce.»
  readonly shelves: readonly ShelfCard[]                       // nell'ordine del catalogo: il ripiano 1 è il primo
  readonly paid: Cents; readonly resale: Cents
  readonly can: Can<'move' | 'sell' | 'replace'>               // replace: «Sostituisci» (SC-49), la pagina `replace`
}
/** Un ripiano, o un modulo di un arredo da deposito. */
export interface ShelfCard {
  readonly product: CatalogId | null                           // quello dei pezzi che ci sono; se è vuoto, quello del cartellino
  readonly label: CatalogId | null                             // il cartellino, cioè a chi è assegnato: può essere già un altro prodotto (ME-50); null se è libero, anche con dei pezzi sopra (ME-39, ME-49)
  readonly units: number; readonly holds: number               // «14/20»: quanti ce ne sono e quanti ce ne stanno
  readonly missing: boolean                                    // il «!»: il prodotto del cartellino non ha più un pezzo su nessuno dei suoi ripiani (SQ-156); una cassa guarda solo le sue buste (ME-112)
  readonly can: Can<'restock' | 'assign' | 'free' | 'takeBack'>   // parlano del cartellino; free: toglierlo (SC-59, SC-61)
}
