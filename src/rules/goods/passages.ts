// I passaggi permessi della merce: la tabella di ME-03, riga per riga. Uno che qui non c'è è un difetto del programma.

/** I posti della merce (ME-01), più i due capi: da dove nasce un pezzo e dove finisce. «A terra» arriva con la fase 2. */
export type PlaceKind = 'supplier' | 'inTransit' | 'atDock' | 'inStockroom' | 'carried' | 'onShelf' | 'withCustomer' | 'sold'

const PASSAGES: Readonly<Record<PlaceKind, readonly PlaceKind[]>> = {
  supplier: ['inTransit'],                                  // si paga l'ordine
  inTransit: ['inStockroom', 'atDock'],                     // arriva la consegna
  atDock: ['carried', 'inStockroom', 'atDock'],             // qualcuno lo prende; oppure si vende l'arredo che lo contiene (CO-72)
  inStockroom: ['carried', 'inStockroom', 'atDock'],        // come sopra
  carried: ['onShelf', 'inStockroom', 'atDock'],            // qualcuno lo sistema
  onShelf: ['carried', 'withCustomer', 'inStockroom', 'atDock'],   // si riporta indietro; un cliente lo prende; si vende l'arredo
  withCustomer: ['sold'],                                   // il cliente paga
  sold: [],
}
export const allowed = (from: PlaceKind, to: PlaceKind): boolean => PASSAGES[from].includes(to)
