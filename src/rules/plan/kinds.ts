// Che genere di arredo è, per le regole che ne guardano uno solo.
import { getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'

/** Una cassa con cassiere. Quelle automatiche arrivano con la fase 3. */
export const isCheckout = (model: CatalogId): boolean => getFurniture(model).stationOf === 'role-cashier'
/** Una cassa qualunque, con il cassiere o automatica: il suo ripiano è delle sue buste di carta, e di nient'altro (ME-112). */
export const holdsBags = (model: CatalogId): boolean => getFurniture(model).category === 'checkouts'
/** Ciò che sta in modo «piazzale» (CO-44): posti auto, corsie, marciapiede. */
export const isYard = (model: CatalogId): boolean => getFurniture(model).stands === 'yard'
