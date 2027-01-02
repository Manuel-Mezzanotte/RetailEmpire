// Che cosa succede a mezzanotte, in ordine (docs/tecnica/regole.md, 2). È una sveglia sola, che fa queste cose una dopo l'altra: se le
// utenze si pagassero dopo aver chiuso il conto, finirebbero nel giorno sbagliato. Qui ci sono solo quelle già costruite: 3, 6 e 7.
import { newDay } from '../customers/arrivals'
import { keepHours } from '../customers/by-hour'
import { forgetVisits } from '../customers/memory'
import { closeAccount } from '../money/days'
import { turnPage } from '../money/sales'
import { dayClosed } from '../notices/events'
import { forgetOld } from '../notices/notices'
import type { State } from '../state'
import { dayOf, startOf } from './clock'
import { setWake } from './wakes'

export function midnight(state: State): void {
  dayClosed(state, closeAccount(state))
  forgetOld(state)
  keepHours(state)
  forgetVisits(state)
  for (const count of state.history.goods) count.today = 0
  turnPage(state)
  waitForMidnight(state)
  newDay(state)
}
/** Mette la sveglia della mezzanotte che viene. */
export const waitForMidnight = (state: State): void => setWake(state, 'midnight', state.midnight, startOf(dayOf(state.now) + 1))
