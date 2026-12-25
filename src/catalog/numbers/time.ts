// Il tempo delle regole (docs/tecnica/regole.md, 2). Solo numeri interi: sommando diecimila volte 0,1 non si ottiene 1.000.
import type { Time } from '../../shared/basics'

/** Un minuto di gioco, che è un secondo vero. */
export const MINUTE: Time = 1_000
export const HOUR: Time = 60 * MINUTE
export const DAY: Time = 24 * HOUR
/** Un passo delle regole: un decimo di secondo vero. */
export const STEP: Time = 100

/** Una durata si arrotonda una volta sola, quando nasce: minutes(1.5) è 1 500. */
export const minutes = (n: number): Time => Math.round(n * MINUTE)
export const hours = (n: number): Time => Math.round(n * HOUR)
export const days = (n: number): Time => Math.round(n * DAY)
