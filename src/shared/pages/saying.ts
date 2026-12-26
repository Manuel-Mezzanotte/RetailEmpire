// La prima riga di una scheda: che cosa succede adesso (SC-56). È una sola, e comincia dal problema. Le frasi sono in
// src/text/it/cards.ts, una per codice; i codici si aggiungono insieme alle schede che li usano (docs/tecnica/formati.md, 6).
import type { CatalogId, Named, Time } from '../basics'

/** Un codice che non ha dati. */
type NoData = Readonly<Record<never, never>>

/** Ogni codice con i suoi dati. `left`: quanto manca, a minuti interi per eccesso, così la pagina cambia una volta al minuto. */
export interface Sayings {
  // un arredo pagato ma non ancora pronto (CO-55)
  readonly 'parcel.onTheWay': { readonly left: Time }          // «Arriva tra 2 ore» (CO-57)
  readonly 'parcel.toBuild': { readonly left: Time }           // «Da montare: 15 minuti.»
  // un arredo che espone
  readonly 'product.missing': { readonly product: CatalogId }  // «Burro: nessun pezzo in sala.»: il primo ripiano con un prodotto finito (SQ-156)
  readonly 'bags.missing': NoData                              // una cassa senza buste, anche se quella accanto le ha (ME-112)
  readonly 'shelves.free': NoData                              // nessun ripiano ha un cartellino
  readonly 'nothing.missing': NoData                           // «Non manca niente.»
  // un arredo da deposito: la merce che arriva ci sta ancora, o no (ME-36)
  readonly 'modules.room': NoData
  readonly 'modules.full': NoData
  // il proprietario, cioè chi gioca: fermo, in cammino dove si è cliccato, o al lavoro. I lavori hanno i nomi di `OwnerWork`
  readonly 'owner.idle': NoData
  readonly 'owner.going': NoData
  readonly 'owner.build': { readonly furniture: Named }        // «Stai montando: Scaffale a parete piccolo 2.»
  readonly 'owner.restock': { readonly product: CatalogId }    // il prodotto di questo viaggio
  readonly 'owner.takeBack': { readonly product: CatalogId }
  readonly 'owner.putBack': { readonly product: CatalogId }
  readonly 'owner.store': { readonly product: CatalogId }
  // lo scarico: il primo che vale
  readonly 'dock.holding': { readonly crates: number }         // i colli rimasti sul camion (ME-35)
  readonly 'dock.full': NoData
  readonly 'dock.crates': { readonly crates: number }
  readonly 'dock.empty': NoData
  // il camion
  readonly 'truck.brings': { readonly crates: number }
  readonly 'truck.holding': { readonly crates: number }
}
export type SayingCode = keyof Sayings
export type Saying = { readonly [C in SayingCode]: { readonly code: C } & Sayings[C] }[SayingCode]
