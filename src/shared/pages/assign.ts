// «Assegna prodotto» (SC-61): prende il posto della scheda. `of` è l'arredo, `shelves` i ripiani scelti: gli stessi del comando `shelf.assign`.
import type { CatalogId, Id } from '../basics'
import type { Can, PageBase } from '../pages'
import type { Reason } from '../reasons'

export interface AssignPage extends PageBase {
  readonly page: 'assign'
  readonly id: Id; readonly model: CatalogId; readonly number: number
  readonly shelves: readonly number[]                          // i ripiani di cui si parla, da 1
  readonly label: CatalogId | null                             // il cartellino di adesso, se lo hanno uguale tutti
  readonly choices: readonly Suitable[]                        // ciò che ci può stare, sempre nell'ordine del catalogo: un clic vale subito, e l'elenco non si muove
  readonly unfit: readonly Unfit[]                             // «Non adatti qui», ognuno con il suo motivo (ME-102)
  readonly can: Can<'free'>                                    // «Nessun prodotto»: non c'è se nessuno dei ripiani scelti ha un cartellino
}
export interface Suitable {
  readonly product: CatalogId
  readonly waiting: number                                     // i pezzi che il negozio ha già di un prodotto senza un ripiano, o senza un modulo; 0 se non è così
  readonly arriving: number                                    // allo stesso modo, quelli ancora in viaggio: anche se aspettano sul camion (ME-35)
  readonly holds: number                                       // quanti ce ne stanno, in tutti i ripiani scelti insieme
}
export interface Unfit { readonly product: CatalogId; readonly why: Reason }
