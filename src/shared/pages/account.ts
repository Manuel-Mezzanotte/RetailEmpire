// «Conto» (SC-86): il conto di un giorno, con `of` = il giorno. Senza `of` è quello di oggi. Di un giorno che non c'è stato arriva `null`.
import type { CatalogId, Cents, Named, Time } from '../basics'
import type { GoTo } from '../notices'
import type { PageBase } from '../pages'
import type { OwnerSaying } from './saying'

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
export type Cause = CauseCount & CauseMoment & {
  readonly goTo: GoTo                                          // «Portami lì»: il ripiano vuoto o la scheda del prodotto; per un prezzo la sua riga in «Prezzi» (SC-161)
}
interface CauseCount {
  readonly product: CatalogId
  readonly customers: number
  readonly lost: Cents | null                                  // quanto valevano le loro liste, tutte insieme (CL-55); null se qualcuno è uscito prima che si contasse
}
/** La fotografia dell'ultimo che se n'è andato per quel motivo (CL-99). `null` dopo sette giorni, e in una partita di prima che si facesse. */
export type CauseMoment =
  | { readonly cause: 'missing'; readonly moment: ShelfMoment | null }
  | { readonly cause: 'price'; readonly moment: PriceMoment | null }
/** Com'era il negozio quando si è accorto che il prodotto mancava. */
export interface ShelfMoment {
  readonly at: Time
  readonly shelf: { readonly furniture: Named; readonly shelf: number } | null   // il ripiano che ha guardato; null se in sala non ne aveva uno
  readonly inStockroom: number; readonly atDock: number        // i pezzi con cui si poteva riempire
  readonly owner: OwnerSaying                                  // che cosa stava facendo il proprietario: nella fase 1 è l'unico che riempie
}
/** A quanto l'ha visto, e fino a quanto avrebbe pagato. */
export interface PriceMoment { readonly at: Time; readonly price: Cents; readonly most: Cents }
