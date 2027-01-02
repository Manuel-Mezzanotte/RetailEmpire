// Il livello (SC-29): la finestrella che scende dalla barra in alto. Dalla fase 3 al suo posto si apre Sviluppo.
import type { PageBase } from '../pages'

export interface LevelPage extends PageBase {
  readonly page: 'level'
  readonly level: number
  readonly xp: number; readonly xpNeeded: number | null        // come nella barra: contati da questo livello; null all'ultimo (SV-05)
  readonly missing: number | null                              // quanti ne mancano al prossimo; null all'ultimo
  readonly points: number                                      // i punti sviluppo messi da parte
  readonly sources: readonly XpSource[]                        // da dove arrivano (SV-01). Una fase nuova aggiunge le sue
}
/** `receipt`: un cliente paga uno scontrino. `firstPurchase`: un gruppo fa il suo primo acquisto (SV-03). */
export interface XpSource { readonly from: 'receipt' | 'firstPurchase'; readonly xp: number }
