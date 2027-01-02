// Le pagine del tablet (docs/tecnica/formati.md, 6). Ogni pagina ha il suo file in `pages/`: i tipi di un giro si scrivono alla sua apertura.
import type { CatalogId, Edge, Id, Time } from './basics'
import type { OrderLine } from './commands'
import type { Reason } from './reasons'

export interface PageRequest {
  readonly page: string
  readonly of?: Id | CatalogId | Edge      // di quale cosa si parla: il suo id, una voce del catalogo, il bordo per un pezzo di muro, il giorno per un conto, il numero di una stanza
  readonly model?: CatalogId               // l'arredo nuovo, quando `of` è quello da sostituire: lo vuole `replace` (CO-78)
  readonly show?: string                   // ciò che si è scelto in «Mostra» (SC-89), o la parte di una pagina che si vuole
  readonly shelves?: readonly number[]     // i ripiani scelti in una scheda, da 1: li vuole `assign`
  readonly cart?: readonly OrderLine[]     // i colli del carrello, nell'ordine in cui sono stati aggiunti (ME-32)
  readonly name?: string                   // il nome del negozio che si sta scrivendo: lo vuole `sign` (PA-19)
}
export interface PageBase { readonly page: string; readonly at: Time }
/** Per ogni pulsante il motivo per cui è spento, o `null` se si può. */
export type Can<Button extends string> = Readonly<Record<Button, Reason | null>>
/** Dei pezzi di un prodotto. Come in tutte le pagine, `product` può essere anche un materiale del negozio: le buste di carta (decisione 66). */
export interface Goods { readonly product: CatalogId; readonly units: number }
