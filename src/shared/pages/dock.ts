// La scheda dello scarico (SC-59). «Aggiungi uno scaffale» apre Costruisci: non si spegne mai, quindi in `can` non c'è.
import type { Can, Goods, PageBase } from '../pages'
import type { Saying } from './saying'
import type { SpaceLeft } from './stockroom'

export interface DockPage extends PageBase {
  readonly page: 'dock'
  readonly says: Saying                                        // 'dock.holding', 'dock.full', 'dock.crates' o 'dock.empty'
  readonly coming: boolean                                     // il proprietario la sta già portando in magazzino (SC-57)
  readonly crates: readonly (DockSpot | null)[]                // i sei posti, nell'ordine di CO-07; null se è libero
  readonly room: SpaceLeft                                     // quanto posto resta in magazzino
  readonly can: Can<'store' | 'move'>                          // «Porta in magazzino»; «Sposta», con lo scarico in mano (CO-37)
}
export interface DockSpot extends Goods { readonly holds: number }   // al massimo i pezzi di un collo (ME-43)
