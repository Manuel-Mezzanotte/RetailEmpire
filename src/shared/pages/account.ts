// «Conto» (SC-86): il conto di un giorno, con `of` = il giorno. Senza `of` è quello di oggi. Di un giorno che non c'è stato arriva `null`.
import type { CatalogId, Cents } from '../basics'
import type { GoTo } from '../notices'
import type { PageBase } from '../pages'

export interface AccountPage extends PageBase {
  readonly page: 'account'
  readonly day: number; readonly today: boolean                // il giorno, e se è quello di adesso: allora c'è scritto «finora»
  readonly previous: number | null; readonly next: number | null   // i giorni di ‹ e ›; null se da quella parte non ce n'è un altro
  readonly rows: readonly AccountRow[]                         // le righe di SO-34, tutte e nel loro ordine
  readonly receipts: number                                    // quanti hanno pagato
  readonly without: number                                     // quanti sono usciti senza comprare: tutti quelli di `causes`, più `closing`
  readonly causes: readonly Cause[]                            // perché, dal motivo più frequente
  readonly closing: number                                     // quelli usciti senza niente perché si chiudeva, in una riga a parte (CL-134)
}
/** Ciò che toglie è sotto zero. `goods` è la merce venduta; `margin` è la somma delle prime due righe, `profit` quella di `margin` e delle righe dopo. */
export interface AccountRow { readonly row: 'income' | 'goods' | 'margin' | 'bags' | 'transport' | 'profit'; readonly amount: Cents }
/** Un motivo (CL-98): `missing` è «Prodotto mancante», `price` «Prezzo troppo alto». */
export interface Cause {
  readonly cause: 'missing' | 'price'
  readonly product: CatalogId
  readonly customers: number
  readonly goTo: GoTo                                          // «Portami lì»: il ripiano vuoto o la scheda del prodotto; per un prezzo la sua riga in «Prezzi» (SC-161)
}
