// La scheda di un pezzo di muro (SC-59, SC-45).
import { BUILDING_RESALE, DAY, WHOLE, getStructure, hours } from '../../../catalog'
import { lot } from '../../../shared/basics'
import type { WallPage } from '../../../shared/pages/wall'
import type { Examples } from './index'

const page = 'wall', at = 2 * DAY + hours(10)

export const wall: Examples<WallPage> = {
  /** Una vetrata comprata a 150 €, sulla facciata: ne torna l’80%, 120 € (SC-45). */
  full: {
    page, at, piece: 'structure-window', edge: { ...lot(4, 12), side: 'north' }, width: 1, door: null, sides: ['sales', 'outside'], back: Math.round((getStructure('structure-window').price * BUILDING_RESALE) / WHOLE),
    can: { change: null, move: null, remove: null },
  },
  /** L'ingresso che c'era dall'inizio, e che è l'unico: non torna niente, e non si può togliere (CO-32). */
  empty: {
    page, at, piece: 'structure-door', edge: { ...lot(11, 12), side: 'north' }, width: 2, door: 'entrance', sides: ['sales', 'outside'], back: 0,
    can: { change: null, move: null, remove: { code: 'wall.lastEntrance' } },
  },
}
