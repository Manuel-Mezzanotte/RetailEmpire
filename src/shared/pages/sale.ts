// «Vendi» (SC-62): la domanda che prende il posto della scheda, con `of` = l'arredo. Le cifre restano vere mentre la si legge (SC-07).
import type { CatalogId, Cents, Id } from '../basics'
import type { Can, PageBase } from '../pages'

export interface SalePage extends PageBase {
  readonly page: 'sale'
  readonly id: Id; readonly model: CatalogId; readonly number: number
  readonly value: Cents                                        // «Vendi per 45 €»: è il `value` del comando `furniture.sell`
  readonly percent: number                                     // 30 (CO-70); 50 per ciò che sta sul piazzale (CO-35); 0 se c'era dall'inizio, e non torna niente
  readonly goods: readonly SaleGoods[]                         // dove va la merce che contiene (CO-72); vuoto se non ne ha
  readonly withoutShelf: readonly CatalogId[]                  // i prodotti che restano senza nemmeno un ripiano, o un modulo (CO-71)
  readonly last: 'checkout' | 'shelf' | null                   // dopo non c'è più una cassa pronta, o un arredo pronto che espone (CO-75)
  readonly can: Can<'sell'>                                    // se non c'è posto per tutto è `sell.noRoom`, e `goods` ha solo ciò che ci sta
}
export interface SaleGoods { readonly product: CatalogId; readonly stockroom: number; readonly dock: number }
