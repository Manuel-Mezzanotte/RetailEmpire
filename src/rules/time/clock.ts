// Il calendario (PA-49…52): che giorno è, di che settimana, di che stagione, di che anno. Il numero del giorno non ricomincia mai.
import { DAY, SEASONS, SEASON_DAYS, WEEK_DAYS, YEAR_DAYS } from '../../catalog'
import type { Time } from '../../shared/basics'

/** Il giorno di un istante. Il primo è l'1, e le 24:00 sono già il giorno dopo (PA-50). */
export const dayOf = (at: Time): number => Math.floor(at / DAY) + 1
/** Le 00:00 di un giorno. */
export const startOf = (day: number): Time => (day - 1) * DAY

/** Il giorno della settimana, contato da lunedì, che è 0: il giorno 1 è lunedì (PA-49). */
export const weekdayOf = (day: number): number => (day - 1) % WEEK_DAYS
/** La stagione: quattro all'anno, sempre lunghe uguali (PA-51). */
export const seasonOf = (day: number): (typeof SEASONS)[number] => SEASONS[Math.floor(((day - 1) % YEAR_DAYS) / SEASON_DAYS)]
/** L'anno, da 1: il giorno 57 è il primo dell'anno 2 (PA-52). */
export const yearOf = (day: number): number => Math.floor((day - 1) / YEAR_DAYS) + 1
