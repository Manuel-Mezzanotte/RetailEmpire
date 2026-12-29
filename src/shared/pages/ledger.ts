// «Registro» (SC-89): i movimenti del saldo (SO-29). Con `show` = un reparto ci sono solo i suoi, e di ognuno la sua parte.
import type { CatalogId, Cents, Time } from '../basics'
import type { MoneyKind } from '../money'
import type { PageBase } from '../pages'

export interface LedgerPage extends PageBase {
  readonly page: 'ledger'
  readonly choices: readonly string[]                          // le voci di «Mostra»: i reparti con almeno un movimento e, per i materiali, `supplies`, come in `order`
  readonly rows: readonly LedgerRow[]                          // oggi e i sette giorni prima, dal più recente
  readonly days: readonly LedgerDay[]                          // i giorni ancora prima, dal più recente. Con un reparto scelto è vuoto: di loro resta solo il totale di ogni voce
}
export interface LedgerRow {
  readonly at: Time
  readonly kind: MoneyKind
  readonly thing: CatalogId | null                             // quale arredo, o quale pezzo di muro; null per scontrini e ordini
  readonly order: Ordered | null                               // quanta merce, solo per un ordine; null anche per un ordine di cui la partita salvata non dice i pezzi
  readonly amount: Cents; readonly after: Cents                // sotto zero se si è pagato, e il saldo dopo
}
/** Quanti prodotti diversi, e quanti colli in tutto. Con un reparto scelto, solo i suoi. */
export interface Ordered { readonly products: number; readonly crates: number }
export interface LedgerDay { readonly day: number; readonly totals: readonly { readonly kind: MoneyKind; readonly amount: Cents }[] }
