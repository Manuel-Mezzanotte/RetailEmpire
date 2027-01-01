// La scheda del camion (SC-59): che cosa consegna. Se il camion se n'è andato arriva `null`, e la scheda si chiude.
import type { PageBase } from '../pages'
import type { Crates } from './orders'
import type { Saying } from './saying'

export interface TruckPage extends PageBase {
  readonly page: 'truck'
  readonly says: Saying                                        // 'truck.brings', o 'truck.holding' se qualcosa è rimasto a bordo
  readonly goods: readonly TruckGoods[]
}
/** `aboard`: quanti pezzi non sono scesi, perché non c'è posto (ME-35). Finché non scarica è 0. */
export interface TruckGoods extends Crates { readonly aboard: number }
