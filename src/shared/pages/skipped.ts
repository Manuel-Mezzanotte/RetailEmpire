// Il riepilogo di un salto (SC-137, PA-83): l'ultimo da quando si è aperta la partita. Prima di allora arriva `null`.
import type { Named, Time } from '../basics'
import type { Notice } from '../notices'
import type { PageBase } from '../pages'
import type { Crates } from './orders'

export interface SkippedPage extends PageBase {
  readonly page: 'skipped'
  readonly from: Time; readonly to: Time                       // da quando a quando
  readonly goods: readonly Crates[]                            // la merce arrivata, un prodotto per riga
  readonly parcels: readonly Named[]                           // gli arredi arrivati
  readonly built: readonly Named[]                             // quelli montati nel frattempo
  readonly notices: readonly Notice[]                          // gli avvisi nati nel frattempo, nell'ordine della loro finestrella (SC-124); `delivery.arrived` no, perché conta solo l'ultima consegna
}
