// I soldi che servono sia alle regole sia alla pagina (docs/progetto/5-soldi.md).
import type { Cents } from './basics'

/** Le voci del registro (SO-17). Una fase nuova aggiunge le sue; quelle già usate non cambiano nome, perché stanno nei salvataggi. */
export type MoneyKind =
  | 'sale'        // un cliente paga
  | 'goods'       // un ordine di merce, con il suo trasporto
  | 'furniture'   // un arredo
  | 'works'       // un lavoro sull'edificio o sul piazzale
  | 'land'        // un terreno
  | 'resale'      // ciò che torna vendendo un arredo, o togliendo un pezzo di edificio o di piazzale

/**
 * Il margine di un pezzo (SO-02), sotto zero se si vende in perdita. È una funzione sola per le regole e per la pagina, che lo mostra
 * mentre si scrive un prezzo (SC-82): quel prezzo vale solo con Invio (SC-188), quindi le regole non lo sanno ancora.
 */
export function margin(price: Cents, cost: Cents): Cents {
  return price - cost
}
