// La prima riga di una scheda: che cosa succede adesso (SC-56). È una sola, e comincia dal problema. Le frasi sono in
// src/text/it/cards.ts, una per codice; i codici si aggiungono insieme alle schede che li usano.
import type { CatalogId, Time } from '../basics'

/** Ogni codice con i suoi dati. `left`: quanto manca, a minuti interi per eccesso, così la pagina cambia una volta al minuto. */
export interface Sayings {
  // un arredo pagato ma non ancora pronto (CO-55)
  'parcel.onTheWay': { readonly left: Time }                   // «Arriva tra 02.00» (CO-57)
  'parcel.toBuild': { readonly left: Time }                    // «Da montare: 15 minuti.»
  // un arredo che espone
  'product.missing': { readonly product: CatalogId }           // «Burro: nessun pezzo in sala.»: il primo ripiano con un prodotto finito (SQ-156)
  'shelves.free': Readonly<Record<never, never>>               // nessun ripiano ha un prodotto
  'nothing.missing': Readonly<Record<never, never>>            // «Non manca niente.»
  // un arredo da deposito: la merce che arriva ci sta ancora, o no (ME-36)
  'modules.room': Readonly<Record<never, never>>
  'modules.full': Readonly<Record<never, never>>
}
export type SayingCode = keyof Sayings
export type Saying = { readonly [C in SayingCode]: { readonly code: C } & Sayings[C] }[SayingCode]
