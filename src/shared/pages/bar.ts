// La barra in alto (SC-29): una pagina sempre aperta. Soldi impegnati e stelle si aggiungono con la fase 2.
import type { Cents, Time } from '../basics'
import type { Notice, NoticeLevel } from '../notices'
import type { PageBase } from '../pages'

export interface BarPage extends PageBase {
  readonly page: 'bar'
  // «Sabato 11:24 · giorno 34»: `minute` è l'inizio del minuto che si legge. Cambia una volta al secondo, e con lui torna la pagina
  readonly minute: Time; readonly day: number; readonly year: number
  readonly paused: boolean                                     // l'ha chiesta il giocatore (PA-43)
  readonly isNew?: true                                        // il tempo non è mai partito: si legge «Premi Spazio per cominciare» (SC-30)
  readonly state: 'open' | 'closing' | 'closed'
  readonly balance: Cents
  readonly level: number
  readonly xp: number; readonly xpNeeded: number | null        // «1.450 / 2.000 XP», contati da questo livello; null all'ultimo (SV-05)
  readonly points: number                                      // i punti sviluppo da spendere
  readonly avatar: 0 | 1                                       // chi si è scelto all'inizio (PA-23), e non cambia: è la foto sul pulsante di un lavoro che si fa di persona
  readonly toReorder?: number                                  // quanti prodotti sono «Da riordinare»: il numero sul pulsante «Prodotti» (SC-33). C'è solo se ce n'è almeno uno
  readonly bell: Bell
}
/** La campana. */
export interface Bell {
  readonly unread: number                                      // quanti avvisi sono da leggere
  readonly worst: NoticeLevel | null                           // il più grave ancora da sistemare, letto o no; null se non ce n'è
  readonly fresh: readonly Notice[]                            // `urgent` e `warning` nati, o tornati da leggere, negli ultimi 5 minuti: la riga sotto la campana (SC-129)
}
