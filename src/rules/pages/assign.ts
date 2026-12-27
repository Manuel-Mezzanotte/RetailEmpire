// «Assegna prodotto» (SC-61): che cosa può stare sui ripiani scelti, e perché il resto no. I motivi sono quelli del comando.
import { getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { AssignPage, Suitable, Unfit } from '../../shared/pages/assign'
import { whyNotAssign } from '../commands/shelf-assign'
import { whereIs } from '../goods/count'
import { ifLabelled } from '../goods/incoming'
import { isStorage } from '../goods/storage'
import { canBuy } from '../growth/open'
import { named } from '../plan/names'
import type { FurnitureState, State } from '../state'
import { ALL_GOODS } from './order'
import { HIDDEN } from './parts'

export function assign(state: State, { of, shelves = [] }: PageRequest): AssignPage | null {
  const piece = state.furniture.find(({ id }) => id === of)
  if (piece?.state !== 'ready') return null
  const model = getFurniture(piece.model), chosen = [...new Set(shelves)].filter((shelf) => piece.shelves[shelf - 1]).sort((a, b) => a - b)
  const [label, ...others] = new Set(chosen.map((shelf) => piece.shelves[shelf - 1].label)), waiting = waitingFor(state, piece), neededAt = ifLabelled(state)
  const choices: Suitable[] = [], unfit: Unfit[] = []
  for (const { id: product } of ALL_GOODS) if (canBuy(state, product)) {
    const why = whyNotAssign(state, piece, chosen, product, neededAt)
    if (why === null) choices.push({ product, ...waiting(product), holds: chosen.length * holds(model, getGoods(product)) })
    // le buste in sala stanno solo alle casse, che non si assegnano: di loro qui non si parla, nemmeno in fondo (ME-112)
    else if (why.code !== 'impossible') unfit.push({ product, why })
  }
  return {
    page: 'assign', at: state.now, ...named(piece), shelves: chosen, label: others.length === 0 ? label ?? null : null,
    choices: [...choices.filter(isWaiting), ...choices.filter((one) => !isWaiting(one))], unfit,
    can: { free: label || others.length > 0 ? whyNotAssign(state, piece, chosen, null, neededAt) : HIDDEN },
  }
}

type Waiting = Pick<Suitable, 'waiting' | 'arriving'>
const isWaiting = ({ waiting, arriving }: Waiting): boolean => waiting + arriving > 0
/**
 * I pezzi di un prodotto senza un ripiano in sala; per un modulo, di uno senza un modulo suo: quelli che il negozio ha già, e quelli ancora in
 * viaggio.
 */
function waitingFor(state: State, piece: FurnitureState): (product: CatalogId) => Waiting {
  const isRack = ({ model }: FurnitureState): boolean => isStorage(getFurniture(model)), where = whereIs(state)
  const placed = new Set(state.furniture.filter((other) => isRack(other) === isRack(piece)).flatMap(({ shelves }) => shelves.map(({ label }) => label)))
  return (product) => {
    const { atDock, inStockroom, carried, inTransit } = where(product)
    return placed.has(product) ? { waiting: 0, arriving: 0 } : { waiting: atDock + inStockroom + carried, arriving: inTransit }
  }
}
