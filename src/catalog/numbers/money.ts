// I numeri del capitolo 5, «I soldi».
import type { PerMille } from '../../shared/basics'

/** Quante parti fa un intero: un'energia del 75% è 750, e una quota di un importo si divide per questo. */
export const WHOLE: PerMille = 1_000                                    // SO-01

/** Per quanti giorni il registro si legge riga per riga. Dopo resta il totale di ogni voce. */
export const LEDGER_DAYS = 7                                            // SO-29
