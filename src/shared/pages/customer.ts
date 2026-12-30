// La scheda di un cliente (SC-65), con `of` = il suo id. Nella fase 1 dice solo il suo inventario: ciò che ha preso non si vede da nessuna
// altra parte (AS-89). Uscito dal lotto arriva `null`, e la scheda si chiude.
import type { Cents, Id } from '../basics'
import type { Goods, PageBase } from '../pages'

export interface CustomerPage extends PageBase {
  readonly page: 'customer'
  readonly id: Id
  readonly look: number                                        // com'è vestito (AS-81): il suo ritratto è quello di chi si è cliccato
  readonly goods: readonly TakenGoods[]                        // nell'ordine in cui li ha presi; restano anche dopo che ha pagato
  readonly total: Cents                                        // quanto spende finora: la somma di `cost`
}
/** `cost`: tutti quei pezzi insieme, al prezzo che ha visto quando li ha presi (CL-64). */
export interface TakenGoods extends Goods { readonly cost: Cents }
