// La scheda di un pezzo di muro (SC-59, SC-45). Si chiede con `of`, uno qualunque dei suoi bordi; `null` se lì non c'è più niente.
import type { CatalogId, Cents, Edge } from '../basics'
import type { StructureLook } from '../frame'
import type { Can, PageBase } from '../pages'

export interface WallPage extends PageBase {
  readonly page: 'wall'
  readonly piece: CatalogId                                    // che pezzo è: il nome lo dà il catalogo
  readonly edge: Edge                                          // il bordo in cui comincia: `wall.move` e `wall.remove` lo vogliono così, e anche `{ remove }` prima di «Demolisci»
  readonly width: number                                       // quanto è largo, in caselle
  readonly door: 'entrance' | 'loading' | null                 // «Ingresso o portone» è uno dei due: dà sulla sala, o su un retro (CO-127)
  readonly sides: readonly [Beyond, Beyond]                    // che cosa c'è ai due lati; prima quello a nord o a ovest, come `side` di una parete
  readonly back: Cents                                         // quanto torna demolendolo, cioè il `value` di `wall.remove`: l'80% di quanto è costato (CO-35). 0: «Non torna niente: c'era già.»
  readonly can: Can<'change' | 'move' | 'remove'>              // «Cambia pezzo», «Sposta», «Demolisci». «Dipingi» c'è sempre
}
/** Una stanza, dal suo uso, o l'aperto. Lo scarico è all'aperto, ma si dice. */
export type Beyond = StructureLook['uses'][number] | 'outside'
