// La scheda di un pezzo di muro (SC-59, SC-45). Si chiede con `of`, uno qualunque dei suoi bordi; `null` se lì non c'è più niente.
import type { CatalogId, Cents, Edge } from '../basics'
import type { IndoorUse } from '../commands'
import type { StructureLook } from '../frame'
import type { Can, PageBase } from '../pages'
import type { Reason } from '../reasons'

export interface WallPage extends PageBase {
  readonly page: 'wall'
  readonly piece: CatalogId                                    // che pezzo è: il nome lo dà il catalogo
  readonly edge: Edge                                          // il bordo in cui comincia: `wall.move` e `wall.remove` lo vogliono così, e anche `{ remove }` prima di «Demolisci»
  readonly width: number                                       // quanto è largo, in caselle
  readonly door: 'entrance' | 'loading' | null                 // «Ingresso o portone» è uno dei due: dà sulla sala, o su un retro (CO-127)
  readonly sides: readonly [Beyond, Beyond]                    // che cosa c'è ai due lati; prima quello a nord o a ovest, come `side` di una parete
  readonly back: Cents                                         // quanto torna demolendolo, cioè il `value` di `wall.remove`: l'80% di quanto è costato (CO-35). 0: «Non torna niente: c'era già.»
  readonly swaps: readonly WallSwap[]                          // «Cambialo con»: gli altri pezzi che lì ci stanno, nell'ordine di CO-127; vuoto se questo non si cambia
  readonly can: Can<'change' | 'move' | 'remove'>              // cambiarlo, «Sposta», «Demolisci». «Dipingi» c'è sempre
  readonly joins?: Can<IndoorUse>                              // solo se demolendolo una sala e un retro diventano una stanza sola: prima si sceglie quale (CO-27), ed è il `becomes` di `wall.remove`. Ognuna delle due con ciò che la spegne (CO-28)
}
/** Un pezzo con cui si cambia questo, con un clic (SC-59): `price` e `back` sono il `cost` e il `value` di `wall.put` su `edge`. */
export interface WallSwap {
  readonly piece: CatalogId
  readonly price: Cents                                        // quanto costa il pezzo nuovo (CO-38); il muro pieno è gratis
  readonly back: Cents                                         // quanto torna di ciò che copre: è già tolto da quanto serve avere (CO-128)
  readonly can: Reason | null                                  // i soldi, l'unico ingresso, qualcosa di appeso: ciò che spegne la sua tessera
}
/** Una stanza, dal suo uso, o l'aperto. Lo scarico è all'aperto, ma si dice. */
export type Beyond = StructureLook['uses'][number] | 'outside'
