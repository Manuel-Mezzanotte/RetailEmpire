// La scheda di un arredo pagato ma non ancora pronto (CO-55): prima la sagoma in viaggio, poi il pacco da montare. Si chiede come
// `furniture`, con lo stesso id.
import type { CatalogId, Cents, Id } from '../basics'
import type { Can, PageBase } from '../pages'
import type { Saying } from './saying'

export interface ParcelPage extends PageBase {
  readonly page: 'parcel'
  readonly id: Id; readonly model: CatalogId; readonly number: number
  readonly says: Saying                                        // 'parcel.onTheWay', poi 'parcel.toBuild'
  readonly coming: boolean                                     // il proprietario ci sta andando, o lo sta già montando (SC-57)
  readonly paid: Cents; readonly resale: Cents
  readonly can: Can<'build' | 'move' | 'sell'>
}
