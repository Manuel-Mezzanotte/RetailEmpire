// La scheda di un pezzo di muro (SC-59, SC-45).
import { BUILDING_RESALE, DAY, WHOLE, getStructure, hours } from '../../../catalog'
import { lot, type CatalogId, type Cents } from '../../../shared/basics'
import type { WallPage, WallSwap } from '../../../shared/pages/wall'
import type { Reason } from '../../../shared/reasons'
import type { Examples } from './index'

const page = 'wall', at = 2 * DAY + hours(10), GLASS_BACK = Math.round((getStructure('structure-window').price * BUILDING_RESALE) / WHOLE)
/** I pezzi dei muri esterni nella fase 1, nell'ordine di CO-127. */
const PIECES = ['structure-wall', 'structure-wall-with-window', 'structure-wall-with-large-window', 'structure-window', 'structure-door']
/** «Cambialo con»: tutti gli altri. */
const swapsOf = (now: CatalogId, back: Cents, can: Reason | null): WallSwap[] => PIECES.filter((piece) => piece !== now).map((piece) => ({ piece, price: getStructure(piece).price, back, can }))

export const wall: Examples<WallPage> = {
  /** Una vetrata comprata a 150 €, sulla facciata: ne torna l’80%, 120 € (SC-45). */
  full: {
    page, at, piece: 'structure-window', edge: { ...lot(4, 12), side: 'north' }, width: 1, door: null, sides: ['sales', 'outside'], back: GLASS_BACK,
    swaps: swapsOf('structure-window', GLASS_BACK, null),
    can: { change: null, move: null, remove: null },
  },
  /** L'ingresso che c'era dall'inizio, e che è l'unico: non torna niente, e non si può togliere (CO-32). */
  empty: {
    page, at, piece: 'structure-door', edge: { ...lot(11, 12), side: 'north' }, width: 2, door: 'entrance', sides: ['sales', 'outside'], back: 0,
    swaps: swapsOf('structure-door', 0, { code: 'wall.lastEntrance' }),
    can: { change: null, move: null, remove: { code: 'wall.lastEntrance' } },
  },
}
