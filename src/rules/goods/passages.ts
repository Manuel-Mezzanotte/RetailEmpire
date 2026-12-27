// I passaggi permessi della merce: la tabella di ME-03, riga per riga. Uno che qui non c'è è un difetto del programma.
import { PAPER_BAGS } from '../../catalog'
import type { CatalogId } from '../../shared/basics'

/** I posti della merce (ME-01), più i due capi: da dove nasce un pezzo e dove finisce. «A terra» arriva con la fase 2. */
export type PlaceKind = 'supplier' | 'inTransit' | 'atDock' | 'inStockroom' | 'carried' | 'onShelf' | 'withCustomer' | 'sold'

const PASSAGES: Readonly<Record<PlaceKind, readonly PlaceKind[]>> = {
  supplier: ['inTransit'],                                  // si paga l'ordine
  inTransit: ['inStockroom', 'atDock'],                     // arriva la consegna
  atDock: ['carried', 'inStockroom', 'atDock'],             // qualcuno lo prende; oppure si vende l'arredo che lo contiene (CO-72)
  inStockroom: ['carried', 'inStockroom', 'atDock'],        // come sopra
  carried: ['onShelf', 'inStockroom', 'atDock'],            // qualcuno lo sistema
  onShelf: ['carried', 'withCustomer', 'sold', 'inStockroom', 'atDock'],   // si riporta indietro; un cliente lo prende; una busta si dà con la spesa; si vende l'arredo
  withCustomer: ['sold'],                                   // il cliente paga
  sold: [],
}
/** Da un ripiano escono da sé solo le buste (CL-159): un prodotto lo prende un cliente. */
export const allowed = (from: PlaceKind, to: PlaceKind, product: CatalogId): boolean => PASSAGES[from].includes(to) && (from !== 'onShelf' || to !== 'sold' || product === PAPER_BAGS)
