// I numeri del capitolo 5, «I soldi».
import type { Cents, PerMille } from '../../shared/basics'

/** Quante parti fa un intero: un'energia del 75% è 750, e una quota di un importo si divide per questo. */
export const WHOLE: PerMille = 1_000                                    // SO-01
/** Un centesimo di tutto, in millesimi. */
export const PERCENT: PerMille = 10

/** Da quanto a quanto può andare un prezzo: almeno tanti centesimi, e al massimo tante volte il consigliato. */
export const PRICE_RANGE: { readonly least: Cents; readonly times: number } = { least: 1, times: 10 }   // SO-04

/** Per quanti giorni il registro si legge riga per riga. Dopo resta il totale di ogni voce. */
export const LEDGER_DAYS = 7                                            // SO-29

/** Quanto costa il trasporto di un ordine: una parte fissa, e una per ogni collo. */
export const TRANSPORT: { readonly order: Cents; readonly crate: Cents } = { order: 150, crate: 50 }   // ME-25

/** Quanti clienti accettano un prezzo: metà arriva fino a `half` millesimi del consigliato; più `steep` è alto, più in fretta gli altri rinunciano. */
export const ACCEPTANCE = { steep: 7, half: 1_170 } as const            // SO-08
