// «Sostituisci» (SC-49, CO-78). Con `of`, l'arredo che se ne va, arriva con che cosa si può cambiare; con in più `model`, il preventivo del nuovo:
// serve alla sua pagina e, mentre la sagoma è già al posto del vecchio, alla barra della posa.
import type { CatalogId, Cents, Id } from '../basics'
import type { Can, PageBase } from '../pages'
import type { BuildItem, Quote } from './build'
import type { SaleGoods } from './sale'

export interface ReplacePage extends PageBase {
  readonly page: 'replace'
  readonly id: Id; readonly model: CatalogId; readonly number: number   // «Al posto di: Frigorifero a una porta 1»
  readonly back: Cents                                         // quanto torna del vecchio, ed entra per primo: è il `value` di `furniture.replace`
  readonly goods: readonly SaleGoods[]                         // dove va la merce che contiene (CO-72), come in `sale`
  readonly items: readonly BuildItem[]                         // gli altri della sua categoria, nell'ordine del catalogo. In `can.buy` quanto manca conta già ciò che torna (SO-14)
  readonly quote: ReplaceQuote | null                          // solo con `model`
  readonly can: Can<'replace'>                                 // perché questo arredo adesso non si cambia con niente (CO-80)
}
export interface ReplaceQuote extends Pick<Quote, 'model' | 'price' | 'after' | 'delivery' | 'building' | 'can'> {
  readonly pays: Cents                                         // quanto si paga davvero: il prezzo meno ciò che torna. Sotto zero se ne avanzano
  readonly without: readonly CatalogId[]                       // i prodotti del vecchio che nel nuovo non trovano un ripiano (CO-79)
}
