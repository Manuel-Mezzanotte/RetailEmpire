// Il carrello, prima di pagare (SC-78, SC-201). I suoi colli stanno nella domanda, in `cart`: qui torna il conto di ME-28.
import type { CatalogId, Cents, Time } from '../basics'
import type { OrderLine } from '../commands'
import type { Can, PageBase } from '../pages'
import type { Quote } from './build'

export interface CartPage extends PageBase {
  readonly page: 'cart'
  readonly lines: readonly CartLine[]                          // un prodotto per riga, nell'ordine in cui è entrato nel carrello
  readonly crates: number; readonly units: number
  readonly goods: Cents; readonly transport: Cents             // la merce, e il trasporto (ME-25)
  readonly total: Cents                                        // «Paga 34,50 €»: è il `cost` del comando `goods.order`
  readonly after: Cents | null                                 // il saldo dopo; null se i soldi non bastano. Sotto zero solo per l'ultimo collo di buste (ME-113)
  readonly arrivals: readonly Arrival[]                        // una per consegna, dalla prima (ME-26, ME-27)
  readonly stockroom: number; readonly dock: number            // di quelli che ci stanno, quanti colli andranno in magazzino e quanti allo scarico
  readonly smaller: readonly OrderLine[] | null                // se non ci sta tutto, l'ordine più piccolo (ME-32); vuoto se non ci sta nemmeno un collo
  readonly lacking: readonly Lacking[]                         // «Latte fresco: manca un frigo» (ME-24)
  readonly withoutBags: boolean                                // di buste di carta non ce n'è da nessuna parte, nemmeno in quest'ordine: senza non si può aprire (decisione 66)
  readonly short: Quote['short']                               // «non bastano per una cassa» (SO-13)
  readonly can: Can<'pay'>                                     // `impossible` se il carrello è vuoto
}
export interface CartLine extends OrderLine { readonly units: number; readonly cost: Cents }
/** `at` è a minuti interi, come `minute` nella barra: è l'ora che si legge. */
export interface Arrival { readonly at: Time; readonly crates: number }
/** Un prodotto che in sala non saprebbe dove stare, e la categoria dell'arredo che gli serve, come in `arredi.csv`: `refrigeration`. */
export interface Lacking { readonly product: CatalogId; readonly category: string }
