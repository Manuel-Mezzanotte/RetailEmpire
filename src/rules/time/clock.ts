// Che giorno è (PA-49, PA-50).
import { DAY } from '../../catalog'
import type { Time } from '../../shared/basics'

/** Il giorno di un istante. Il primo è l'1, e le 24:00 sono già il giorno dopo. */
export const dayOf = (at: Time): number => Math.floor(at / DAY) + 1
/** Le 00:00 di un giorno. */
export const startOf = (day: number): Time => (day - 1) * DAY
