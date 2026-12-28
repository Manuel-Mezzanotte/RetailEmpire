// Che genere di arredo è, per le regole che ne guardano uno solo.
import { getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { isStorage } from '../goods/storage'

/** Una cassa con cassiere. Quelle automatiche arrivano con la fase 3. */
export const isCheckout = (model: CatalogId): boolean => getFurniture(model).stationOf === 'role-cashier'
/** Una cassa dietro cui lavora qualcuno: con il cassiere, o la postazione di chi segue quelle automatiche. Dietro le automatiche non c'è nessuno (CL-161). */
export const hasStaffBehind = (model: CatalogId): boolean => holdsBags(model) && getFurniture(model).stationOf !== null
/** Una cassa qualunque, con il cassiere o automatica: il suo ripiano è delle sue buste di carta, e di nient'altro (ME-112). */
export const holdsBags = (model: CatalogId): boolean => getFurniture(model).category === 'checkouts'
/** Un arredo che espone merce da vendere: ha dei ripiani, e non sono di una cassa né del retro. */
export const isDisplay = (model: CatalogId): boolean => getFurniture(model).shelves > 0 && !holdsBags(model) && !isStorage(getFurniture(model))
/** Ciò che sta in modo «piazzale» (CO-44): posti auto, corsie, marciapiede. */
export const isYard = (model: CatalogId): boolean => getFurniture(model).stands === 'yard'
