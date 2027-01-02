// «Stanze» (SC-46): l'elenco, e la scheda di una. Nel negozio 3D si vedono con `preview({ rooms: true })`.
import type { Can, PageBase } from '../pages'
import type { StructureLook } from '../frame'

export interface RoomsPage extends PageBase {
  readonly page: 'rooms'
  readonly rooms: readonly RoomItem[]                          // nell'ordine dei loro numeri, scarico compreso
}
export interface RoomItem {
  readonly room: number                                        // il suo numero in `StructureLook.rooms`, da 1: è quello di `room.use`, di `building.grow` e di `{ room }`. Se le stanze cambiano può cambiare
  readonly use: StructureLook['uses'][number]
  readonly number: number | null                               // «Sala 2»: conta le stanze con lo stesso uso. null se è l'unica: «Sala». Lo dà `roomNumber`, di src/shared/rooms.ts, anche al negozio 3D
  readonly cells: number
}
/** Si chiede con `of`, il suo numero; `null` se non c'è più. */
export interface RoomPage extends PageBase, RoomItem {
  readonly page: 'room'
  readonly can: Can<'change'>                                  // perché non può diventare l'altro uso (CO-28): spegne il tasto che non è quello di adesso. Lo scarico non ne ha uno: `impossible`
}
