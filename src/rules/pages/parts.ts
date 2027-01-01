// Ciò che le pagine hanno in comune.
import { MINUTE } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { Crates } from '../../shared/pages/orders'
import { cratesFor } from '../goods/count'
import type { Stack } from '../state'

/** Un pulsante che non c'è (SC-54). Anche uno che apre qualcosa di un giro dopo: compare con lei (SC-15). */
export const HIDDEN = { code: 'impossible' } as const

/** Un minuto cominciato conta intero: così la scheda cambia una volta al minuto. */
export const wholeMinutes = (time: Time): Time => Math.ceil(time / MINUTE) * MINUTE

/** Dei pezzi, con i loro colli. */
export const inCrates = (goods: readonly Stack[]): Crates[] => goods.map(({ product, units }) => ({ product, units, crates: cratesFor(product, units) }))
