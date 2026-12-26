// La scheda di un arredo. Finché non è pronto è quella del pacco: quale delle due sia lo dice `page` (docs/tecnica/formati.md, 6).
import { PAPER_BAGS, getFurniture, getGoods, holds } from '../../catalog'
import type { PageRequest } from '../../shared/pages'
import type { FurniturePage, ShelfCard, ThingPage } from '../../shared/pages/furniture'
import type { ParcelPage } from '../../shared/pages/parcel'
import type { Saying } from '../../shared/pages/saying'
import { whyNotMove } from '../commands/furniture-move'
import { resaleOf, whyNotSell } from '../commands/furniture-sell'
import { whyNotAssign } from '../commands/shelf-assign'
import { onDisplay } from '../goods/count'
import { isStorage } from '../goods/storage'
import { ownerOf } from '../people/owner'
import { leftToBuild } from '../plan/building'
import { holdsBags } from '../plan/kinds'
import type { FurnitureState, ShelfState, State } from '../state'
import { whyNotWork } from '../tasks/jobs'
import { isBringing } from '../tasks/restock'
import { HIDDEN, wholeMinutes } from './parts'

export function furniture(state: State, { of }: PageRequest): ThingPage | null {
  const piece = state.furniture.find(({ id }) => id === of)
  if (!piece) return null
  return piece.state === 'ready' ? readyPage(state, piece) : parcelPage(state, piece)
}

/** Ciò che le due schede hanno uguale. */
const common = (state: State, piece: FurnitureState) =>
  ({ at: state.now, id: piece.id, model: piece.model, number: piece.number, paid: piece.paid, resale: resaleOf(piece) })
const cans = (state: State, piece: FurnitureState) => ({ move: whyNotMove(state, piece), sell: whyNotSell(state, piece) })

function parcelPage(state: State, piece: FurnitureState): ParcelPage {
  const says: Saying = piece.wake !== null
    ? { code: 'parcel.onTheWay', left: wholeMinutes(piece.wake - state.now) }      // CO-57
    : { code: 'parcel.toBuild', left: wholeMinutes(leftToBuild(state, piece)) }
  const build = { kind: 'build', furniture: piece.id } as const
  const coming = state.tasks.some(({ work }) => work.kind === 'build' && work.furniture === piece.id)
  // se ci sta già andando, al posto del pulsante c'è la riga che lo dice (SC-57)
  return { page: 'parcel', ...common(state, piece), says, coming, can: { build: coming ? HIDDEN : whyNotWork(state, ownerOf(state), build), ...cans(state, piece) } }
}

function readyPage(state: State, piece: FurnitureState): FurniturePage {
  const shelves = shelfCards(state, piece), says = isStorage(getFurniture(piece.model)) ? aboutModules(shelves) : aboutShelves(shelves)
  const coming = piece.shelves.some(({ label }) => label !== null && isBringing(state, label, piece.id))      // SC-57
  return { page: 'furniture', ...common(state, piece), says, coming, shelves, can: cans(state, piece) }
}

/** I ripiani di un arredo pronto, o i suoi moduli: nella sua scheda, e in «Magazzino» (SC-81). */
export function shelfCards(state: State, piece: FurnitureState): readonly ShelfCard[] {
  const model = getFurniture(piece.model), displayed = onDisplay(state), stockroom = isStorage(model), checkout = holdsBags(piece.model)
  /** Di un prodotto conta tutta la sala (SQ-156); di buste una cassa conta solo le sue (ME-112). */
  const isMissing = ({ label, units }: ShelfState): boolean => !stockroom && label !== null && (checkout ? units === 0 : !displayed.has(label))
  return piece.shelves.map((shelf, index) => {
    // il prodotto di un ripiano vuoto è quello del cartellino
    const number = index + 1, { label, units } = shelf, product = shelf.product ?? label
    return {
      product, label, units, holds: product === null ? 0 : holds(model, getGoods(product)), missing: isMissing(shelf),
      can: {
        restock: whyNotWork(state, ownerOf(state), { kind: 'restock', furniture: piece.id, shelves: [number] }),
        // che cosa ci può stare, e perché il resto no, lo dice la pagina che si apre (SC-61). A una cassa non si dà un prodotto (ME-112)
        assign: checkout ? HIDDEN : null,
        free: label === null ? HIDDEN : whyNotAssign(state, piece, [number], null),
        takeBack: whyNotWork(state, ownerOf(state), { kind: 'takeBack', furniture: piece.id, shelves: [number] }),
      },
    }
  })
}

/** SC-56: una frase sola, e comincia dal problema. */
function aboutShelves(shelves: readonly ShelfCard[]): Saying {
  const missing = shelves.find((shelf) => shelf.missing)?.label
  if (missing) return missing === PAPER_BAGS ? { code: 'bags.missing' } : { code: 'product.missing', product: missing }
  return { code: shelves.length > 0 && shelves.every(({ label }) => label === null) ? 'shelves.free' : 'nothing.missing' }
}
const aboutModules = (shelves: readonly ShelfCard[]): Saying =>
  ({ code: shelves.some(({ product, units, holds: most }) => product === null || units < most) ? 'modules.room' : 'modules.full' })
