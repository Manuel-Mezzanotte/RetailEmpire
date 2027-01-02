// La scheda di una cassa pronta (SC-59). Si chiede come `furniture`, con lo stesso id; finché è una sagoma o un pacco arriva `parcel`.
import type { CatalogId, Cents, Id, Time } from '../basics'
import type { PersonLook } from '../frame'
import type { Can, PageBase } from '../pages'
import type { ShelfCard } from './furniture'
import type { Saying } from './saying'

export interface CheckoutPage extends PageBase {
  readonly page: 'checkout'
  readonly id: Id; readonly model: CatalogId; readonly number: number   // «Cassa compatta 1»
  readonly says: Saying                                        // il primo che vale: 'bags.missing', 'checkout.unserved', 'nothing.missing'
  readonly coming: boolean                                     // SC-57: il proprietario ci sta già portando le buste
  readonly shelves: readonly ShelfCard[]                       // il ripiano delle buste: «Buste: 340 su 500» (ME-112). Ha acceso solo `restock`
  readonly serves: 'here' | 'going' | null                     // il proprietario: serve qui, ci sta andando; null se non serve nessuno
  readonly waiting: number                                     // quanti in fila, compreso chi paga: lo stesso numero di «Cassa 1 · 3 in fila» (SC-35)
  readonly line: readonly number[]                             // chi sono, dal primo: il `look` di ognuno, per disegnare la fila
  readonly people?: readonly PersonLook[]                      // gli stessi, nello stesso ordine, come li ha il negozio 3D: per disegnare le persone vere. Manca finché le regole non lo danno
  readonly waited: Time | null                                 // da quanto aspetta il primo che non sta ancora pagando, a minuti interi, almeno uno; null se non aspetta nessuno
  readonly receipts: number                                    // gli scontrini di oggi di questa cassa
  readonly paid: Cents; readonly resale: Cents
  readonly can: Can<'serve' | 'move' | 'sell'>                 // serve: `impossible` se serve già qui o ci sta andando (SC-57)
}
