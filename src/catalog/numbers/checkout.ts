// I numeri della cassa: la fila (CL-91; docs/tecnica/regole.md, 9) e lo scontrino (CL-86, CL-159).
import type { Time } from '../../shared/basics'
import { minutes } from './time'

/** Quante caselle dritte ha ogni fila, dopo quella di chi paga, prima che le file si allunghino a turno. */
export const LINE_STRAIGHT = 4
/** Quante ne può avere in tutto, con quella di chi paga. Chi arriva dopo aspetta dov'è. */
export const LINE_LONGEST = 22
/** A meno di tante caselle da una porta, contate in righe più colonne, si allunga solo se non c'è altro posto. */
export const LINE_FROM_DOOR = 4
/** Se la fila è più lunga delle sue caselle ci si entra da quando mancano tanti passi all'ultima. */
export const LINE_JOINS_FROM = 3

/** Quanto ci mette chi serve a passare la spesa: `each` a pezzo, ma almeno `least` in tutto. */
export const SCAN: { readonly each: Time; readonly least: Time } = { each: minutes(0.25), least: minutes(1.2) }   // CL-86
/** Quanto ci mette il cliente a pagare. */
export const PAYING: Time = minutes(1)                                  // CL-86
/** Quanti pezzi stanno in una busta. */
export const BAG_HOLDS = 10                                             // CL-159
