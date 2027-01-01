// «Prezzi» (SC-82). Le buste di carta non ci sono: il cliente non le paga (decisione 66).
import type { CatalogId, Cents } from '../basics'
import type { PageBase } from '../pages'

export interface PricesPage extends PageBase {
  readonly page: 'prices'
  readonly items: readonly PriceItem[]                         // un prodotto per riga, reparto dopo reparto
}
/** Di un pezzo: quanto costa, quanto si consiglia di chiedere e quanto si chiede (SO-02). Il margine lo dà `margin(price, cost)`, da ../money. */
export interface PriceTag { readonly cost: Cents; readonly advised: Cents; readonly price: Cents }
export interface PriceItem extends PriceTag { readonly product: CatalogId; readonly group: string }   // `group`: il reparto, come in `order`
