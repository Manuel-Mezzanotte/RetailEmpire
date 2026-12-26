// I numeri degli avvisi: quelli del capitolo 8, e quello della campana.
import type { Time } from '../../shared/basics'
import { hours, minutes } from './time'

/** Per quanti giorni si ritrova un avviso finito. */
export const NOTICE_DAYS = 7                                             // SC-130
/** Se un problema torna entro questo tempo si riapre lo stesso avviso. */
export const SAME_NOTICE: Time = hours(1)                                // SC-125
/** Per quanto un avviso da leggere passa sotto la campana. */
export const FRESH_NOTICE: Time = minutes(5)                             // formati.md, 6
/** Con quante buste, o meno, una cassa avverte. */
export const FEW_BAGS = 50                                               // SC-131
