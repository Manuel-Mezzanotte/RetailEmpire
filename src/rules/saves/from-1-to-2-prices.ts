// Dal formato 1 al 2, la parte dei prezzi scelti dal giocatore (SO-05): prima non si potevano cambiare, quindi non ce n'è nessuno.
import type { Plain } from './plain'

export const withPrices = (old: Plain): Plain => ({ ...old, money: { ...(old.money as Plain), prices: [] } })
