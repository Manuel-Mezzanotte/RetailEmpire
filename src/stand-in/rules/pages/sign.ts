// La scheda dell'insegna (SC-64).
import { DAY, hours } from '../../../catalog'
import type { SignPage } from '../../../shared/pages/sign'
import type { Examples } from './index'

const page = 'sign', at = 2 * DAY + hours(10)

export const sign: Examples<SignPage> = {
  /** Un nome di 24 caratteri, che sono il massimo (PA-19). */
  full: { page, at, name: "Supermercato Dell'Angolo", symbol: 3, main: 24, second: 25, can: { name: null } },
  /** Uno di due, che sono il minimo. */
  empty: { page, at, name: 'Bi', symbol: 0, main: 29, second: 28, can: { name: null } },
}
