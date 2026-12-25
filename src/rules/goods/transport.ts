// Quanto costa il trasporto (ME-25).
import { TRANSPORT } from '../../catalog'
import type { Cents } from '../../shared/basics'

/** Di un ordine con tanti colli. */
export const transportFor = (crates: number): Cents => TRANSPORT.order + crates * TRANSPORT.crate
