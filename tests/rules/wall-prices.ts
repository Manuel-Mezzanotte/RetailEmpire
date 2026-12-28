// Quanto costa ogni pezzo di muro della fase 1, riscritto a mano da CO-38, e quanto ne torna togliendolo (CO-35). Le prove dei muri prendono le
// cifre da qui: quando cambia un prezzo si cambia qui, e nei totali di chi li somma.
import type { CatalogId, Cents } from '../../src/shared/basics'

export const DOOR = 'structure-door', GLASS = 'structure-window', SMALL = 'structure-wall-with-window', LARGE = 'structure-wall-with-large-window', WALL = 'structure-wall'
export const COST: Readonly<Record<CatalogId, Cents>> = { [WALL]: 0, [SMALL]: 8_000, [LARGE]: 20_000, [GLASS]: 15_000, [DOOR]: 40_000 }
/** L'80% di ciò che si è pagato, al centesimo più vicino. */
export const backOf = (paid: Cents): Cents => Math.round((paid * 8) / 10)
export const BACK: Readonly<Record<CatalogId, Cents>> = { [WALL]: 0, [SMALL]: backOf(COST[SMALL]), [LARGE]: backOf(COST[LARGE]), [GLASS]: backOf(COST[GLASS]), [DOOR]: backOf(COST[DOOR]) }
