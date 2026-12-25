// «Costruisci» (SC-73, SC-74). Senza `of` arriva l'elenco; con `of`, che è una voce del catalogo, solo il suo preventivo: serve alla sua
// pagina (SC-75) e, mentre la si ha in mano, alla barra della posa (SC-40, SC-42).
import type { CatalogId, Cents, Time } from '../basics'
import type { Can, PageBase } from '../pages'
import type { Reasons } from '../reasons'

export interface BuildPage extends PageBase {
  readonly page: 'build'
  readonly items: readonly BuildItem[]                         // ciò che è aperto, nell'ordine del catalogo; con `of` è vuoto
  readonly quote: Quote | null                                 // solo con `of`
}
export interface BuildItem { readonly model: CatalogId; readonly price: Cents; readonly can: Can<'buy'> }
/** Il preventivo (SO-15). */
export interface Quote extends BuildItem {
  readonly after: Cents | null                                 // il saldo dopo averne comprato uno; null se i soldi non bastano
  readonly afterTwo: Cents | null                              // …e dopo due: con Maiusc ne resta in mano un altro (CO-42)
  readonly delivery: Time; readonly building: Time             // «Arriva tra 1 ora, poi 15 minuti di montaggio»; tutti e due 0 se è pronto appena pagato (CO-20)
  readonly goes: Exclude<Reasons['place.wrongRoom']['needs'], 'dockClear'>   // dove va (CO-45), con la stessa frase del rifiuto: «Va in sala»
  readonly short: 'checkout' | 'goods' | null                  // per che cosa dopo non basterebbero i soldi: la prima riga che vale di SO-13
}
