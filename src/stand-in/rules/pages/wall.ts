// La scheda di un pezzo di muro (SC-59, SC-45).
import { BUILDING_RESALE, DAY, WHOLE, getStructure, hours } from '../../../catalog'
import { lot, type CatalogId, type Cents } from '../../../shared/basics'
import type { WallPage, WallSwap } from '../../../shared/pages/wall'
import type { Reason } from '../../../shared/reasons'
import type { Examples } from './index'
import { INNER, OUTER } from './walls'

const page = 'wall', at = 2 * DAY + hours(10), GLASS_BACK = Math.round((getStructure('structure-window').price * BUILDING_RESALE) / WHOLE)
/** «Cambialo con»: tutti gli altri dello stesso muro, esterno o interno. */
const swapsOf = (now: CatalogId, back: Cents, can: Reason | null, pieces = OUTER): WallSwap[] => pieces.filter((piece) => piece !== now).map((piece) => ({ piece, price: getStructure(piece).price, back, can }))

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

/** Lo stesso, di un pezzo che sta dentro (CO-127). */
export const innerWall: Examples<WallPage> = {
  /** Un divisorio fra sala e retro, che c'era dall'inizio: a toglierlo diventano una stanza sola, e prima si sceglie quale. Retro no, ci sono delle casse. */
  full: {
    page, at, piece: 'structure-partition', edge: { ...lot(14, 2), side: 'west' }, width: 1, door: null, sides: ['sales', 'back'], back: 0,
    // un ingresso a due ante qui non ci sta: il bordo dopo è una porta
    swaps: swapsOf('structure-partition', 0, null, INNER).filter(({ piece }) => piece !== 'structure-interior-double-door'),
    can: { change: null, move: null, remove: null }, joins: { sales: null, back: { code: 'room.cannotHold', use: 'back', furniture: { id: 14, model: 'checkout-compact', number: 1 } } },
  },
  /** Un muretto in mezzo alla sala, comprato a 40 €: ne tornano 32, e non si unisce niente. */
  empty: {
    page, at, piece: 'structure-low-wall', edge: { ...lot(6, 6), side: 'north' }, width: 1, door: null, sides: ['sales', 'sales'], back: 3_200,
    swaps: swapsOf('structure-low-wall', 3_200, null, INNER), can: { change: null, move: null, remove: null },
  },
}
