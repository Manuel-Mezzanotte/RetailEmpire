// «Ordina» (SC-77). L'elenco arriva intero: i reparti a sinistra e la ricerca li fa la pagina. Il carrello lo tiene lei, e lo manda a `cart`.
import type { CatalogId, Cents } from '../basics'
import type { PageBase } from '../pages'
import type { Stock } from './stock'

export interface OrderPage extends PageBase {
  readonly page: 'order'
  readonly items: readonly OrderItem[]                         // ciò che si può ordinare, reparto dopo reparto; i materiali in fondo
  readonly sent: number                                        // «Ordini inviati 1»: quante righe ha `orders`
}
export interface OrderItem {
  readonly product: CatalogId
  readonly group: string                                       // la voce a sinistra: il reparto, o `supplies` per i materiali del negozio
  readonly crate: number; readonly cost: Cents                 // i pezzi di un collo, e quanto costa il collo intero
  readonly have: number; readonly coming: number               // «ne hai 12 +20»: quelli che il negozio ha già, ovunque siano, e quelli in viaggio
  readonly stock?: Stock                                        // quanti colli servono (ME-71), e se non ha un modulo (SC-224)
}
