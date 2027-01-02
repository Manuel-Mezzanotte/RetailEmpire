// Le forme di ciò che sta sia in una partita sia in una mossa: un posto, un bordo, un prodotto, un lavoro.
import { PORTIONS, PRODUCTS, SUPPLIES } from '../../catalog'
import type { Cell, Edge, Place, Portion } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import { FACINGS } from '../plan/cells'
import type { WorkOf } from '../tasks/job'
import { byKind, list, named, object, oneOf, whole, type Shape } from './shape'

const spot = { col: whole, row: whole, floor: whole }
export const facing = oneOf(...FACINGS)
export const cell = object<Cell>(spot)
export const place = object<Place>({ ...spot, facing })
export const edge = object<Edge>({ ...spot, side: oneOf('north', 'west') })
/** Sala o retro (CO-11). */
export const indoorUse = oneOf('sales', 'back')
export const portion: Shape<Portion> = oneOf(...PORTIONS)
/** Dove c'è un prodotto ci può essere un materiale: viaggia come lui (ME-111). */
export const product = named([...PRODUCTS, ...SUPPLIES])

const shelves = { furniture: whole, shelves: list(whole) }
export const work = byKind<OwnerWork>({
  build: object<WorkOf<'build'>>({ kind: oneOf('build'), furniture: whole }),
  restock: object<WorkOf<'restock'>>({ kind: oneOf('restock'), ...shelves }),
  restockProduct: object<WorkOf<'restockProduct'>>({ kind: oneOf('restockProduct'), product }),
  takeBack: object<WorkOf<'takeBack'>>({ kind: oneOf('takeBack'), ...shelves }),
  putBack: object<WorkOf<'putBack'>>({ kind: oneOf('putBack') }),
  store: object<WorkOf<'store'>>({ kind: oneOf('store') }),
  serve: object<WorkOf<'serve'>>({ kind: oneOf('serve'), station: whole }),
})
