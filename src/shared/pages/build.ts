// «Costruisci» (SC-73, SC-74). Senza `of` arriva l'elenco; con `of`, che è una voce del catalogo, solo il suo preventivo: serve alla sua
// pagina (SC-75) e, mentre la si ha in mano, alla barra della posa (SC-40, SC-42).
import type { CatalogId, Cents, Time } from '../basics'
import type { Can, PageBase } from '../pages'
import type { Reasons } from '../reasons'

export interface BuildPage extends PageBase {
  readonly page: 'build'
  readonly items: readonly BuildItem[]                         // ciò che è aperto, nell'ordine del catalogo; con `of` è vuoto
  readonly walls: readonly WallItem[]                          // «Strutture»: i pezzi di muro, nell'ordine di CO-127; con `of` è vuoto
  readonly quote: Quote | null                                 // solo con `of`, se è un arredo
  readonly wall: WallQuote | null                              // solo con `of`, se è un pezzo di muro
  readonly grow?: GrowItem                                     // «Ingrandisci» (SC-195); con `of` non c'è
  readonly lots?: number                                       // «Terreni» (SC-47): quanti non sono ancora del giocatore; con `of` non c'è
}
/** «Ingrandisci»: «Da 25 € a casella». Quanto costa una porzione, e che cosa torna, lo dice la sagoma (CO-23). */
export interface GrowItem { readonly cell: Cents; readonly can: Can<'grow'> }
export interface BuildItem { readonly model: CatalogId; readonly price: Cents; readonly can: Can<'buy'> }
/**
 * Un pezzo di muro (CO-127): è la stessa voce nel riquadro del tablet e nella barra in basso, mentre si costruisce (decisione 68). Il nome
 * lo dà `nameOf(piece)`, quanto è largo `getStructure(piece).width`.
 */
export interface WallItem {
  readonly piece: CatalogId; readonly price: Cents
  readonly where: 'outer' | 'inner'                            // va su un muro esterno, o dentro (CO-127)
  /** Quanto manca se i soldi non bastano nemmeno per la differenza più piccola, cioè al posto del muro che rende di più (SO-14). Su quello che si copre davvero lo dice la sagoma (SC-44). */
  readonly can: Can<'buy'>
}
/** Quello che si ha in mano: i numeri della barra finché la sagoma non è su un muro. Lì li dà lei, con ciò che torna: `held.replaces`, `held.after`. */
export interface WallQuote extends WallItem {
  readonly after: Cents | null                                 // il saldo dopo il prossimo clic, se non tornasse niente; null se i soldi non bastano
  readonly short: Quote['short']                               // per che cosa dopo non basterebbero, con quel saldo (SO-13)
}
/** Il preventivo (SO-15). */
export interface Quote extends BuildItem {
  readonly after: Cents | null                                 // il saldo dopo il prossimo clic, cioè dopo un acquisto solo, anche con Maiusc (CO-42); null se i soldi non bastano
  readonly delivery: Time; readonly building: Time             // «Arriva tra 1 ora, poi 15 minuti di montaggio»; tutti e due 0 se è pronto appena pagato (CO-20)
  readonly goes: Exclude<Reasons['place.wrongRoom']['needs'], 'dockClear'>   // dove va (CO-45), con la stessa frase del rifiuto: «Va in sala»
  readonly short: 'checkout' | 'goods' | 'bags' | null         // per che cosa dopo non basterebbero i soldi: la prima riga che vale di SO-13
}
