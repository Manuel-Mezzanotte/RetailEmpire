// I numeri del capitolo 5, «I soldi».
import type { Cents, PerMille } from '../../shared/basics'
import type { NewGame } from '../../shared/envelopes'
import type { BornProfile } from './neighbourhood'

/** Quante parti fa un intero: un'energia del 75% è 750, e una quota di un importo si divide per questo. */
export const WHOLE: PerMille = 1_000                                    // SO-01
/** Un centesimo di tutto, in millesimi. */
export const PERCENT: PerMille = 10

/** Da quanto a quanto può andare un prezzo: almeno tanti centesimi, e al massimo tante volte il consigliato. */
export const PRICE_RANGE: { readonly least: Cents; readonly times: number } = { least: 1, times: 10 }   // SO-04

/** Per quanti giorni il registro si legge riga per riga. Dopo resta il totale di ogni voce. */
export const LEDGER_DAYS = 7                                            // SO-29
/** Per quanti giorni finiti si sa che cosa si è venduto ogni giorno, prodotto per prodotto. Dopo si sa di ogni settimana. */
export const SALES_DAYS = 56                                            // SO-77
/** Per quanti giorni finiti restano i numeri ora per ora. */
export const HOURS_KEPT = 28                                            // SO-77

/** Quanto costa il trasporto di un ordine: una parte fissa, e una per ogni collo. */
export const TRANSPORT: { readonly order: Cents; readonly crate: Cents } = { order: 150, crate: 50 }   // ME-25

/** Quanti clienti accettano un prezzo: metà arriva fino a `half` millesimi del consigliato; più `steep` è alto, più in fretta gli altri rinunciano. */
export const ACCEPTANCE = { steep: 7, half: 1_170 } as const            // SO-08
/** Di quanti millesimi si sposta quella metà, secondo quanto importa l'articolo… */
export const MATTERS_SHIFT = { essential: 400, normal: 0, optional: -100 } as const   // SO-08
/** … e secondo chi è. */
export const PROFILE_SHIFT: Readonly<Record<BornProfile, PerMille>> = { student: -80, senior: -30, worker: 0, family: 0, techFan: 30, visitor: 50, wealthy: 150 }   // SO-09
/** Che cosa moltiplica la difficoltà, e per quanto: la pazienza, le spese fisse, e tutto ciò che un cliente accetta di pagare per un pezzo. */
export const DIFFICULTIES: Readonly<Record<NewGame['difficulty'], { readonly patience: PerMille; readonly bills: PerMille; readonly prices: PerMille }>> = {   // PA-25
  easy: { patience: 1_300, bills: 750, prices: 1_100 }, normal: { patience: 1_000, bills: 1_000, prices: 1_000 }, hard: { patience: 750, bills: 1_250, prices: 900 },
}
