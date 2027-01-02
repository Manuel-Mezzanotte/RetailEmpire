// «Terreni» (SC-47): quelli intorno che non sono ancora del giocatore. È la pagina della barra in basso mentre si guardano dall'alto; quali
// mostrare, e quali hanno il lucchetto, la pagina lo dice al negozio 3D con `preview({ lots })`.
import type { CatalogId, Cents } from '../basics'
import type { Can, PageBase } from '../pages'

export interface LotsPage extends PageBase {
  readonly page: 'lots'
  readonly lots: readonly LotItem[]                            // nell'ordine di LOTS; vuoto se sono tutti suoi
}
export interface LotItem {
  readonly lot: number                                         // il suo numero, da 1 a 7: è quello di `lot.buy`, di `StructureLook.lots` e di `{ lot }`
  readonly model: CatalogId                                    // 'lot-medium': il nome lo dà il catalogo, «Terreno medio»
  readonly width: number; readonly depth: number               // «24 × 30», in caselle
  readonly cells: number                                       // «720 caselle»
  readonly price: Cents                                        // è il `cost` di `lot.buy`
  readonly after: Cents | null                                 // il saldo dopo; null se i soldi non bastano
  readonly open: boolean                                       // tocca con un lato un terreno del giocatore (CO-15). Se no ha il lucchetto, anche nel negozio 3D
  readonly can: Can<'buy'>                                     // perché no: `lot.apart`, poi i soldi
}
