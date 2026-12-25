// La finestrella degli avvisi (SC-124). Senza `show` ci sono quelli da sistemare o da leggere; con `week`, quelli degli ultimi sette giorni.
import type { Notice } from '../notices'
import type { PageBase } from '../pages'

export interface NoticesPage extends PageBase {
  readonly page: 'notices'
  readonly notices: readonly Notice[]                          // i più gravi per primi, poi i più recenti
}
