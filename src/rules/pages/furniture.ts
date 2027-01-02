// La scheda di un arredo. Finché non è pronto è quella del pacco, e una cassa pronta ha la sua: quale sia lo dice `page` (docs/tecnica/formati.md, 6).
import { PAPER_BAGS, getFurniture, getGoods, holds } from '../../catalog'
import type { PageRequest } from '../../shared/pages'
import type { FurniturePage, ShelfCard, ThingPage } from '../../shared/pages/furniture'
import type { ParcelPage } from '../../shared/pages/parcel'
import type { Saying } from '../../shared/pages/saying'
import { whyNotMove } from '../commands/furniture-move'
import { resaleOf, whyNotSell } from '../commands/furniture-sell'
import { whyNotAssign } from '../commands/shelf-assign'
import { onDisplay } from '../goods/count'
import { ifLabelled } from '../goods/incoming'
import { isStorage } from '../goods/storage'
import { ownerOf } from '../people/owner'
import { leftToBuild } from '../plan/building'
import { holdsBags, isCheckout } from '../plan/kinds'
import { getById, type FurnitureState, type ShelfState, type State } from '../state'
import { isBringing } from '../tasks/restock'
import { underway } from '../tasks/list'
import { whyNotGive } from '../tasks/tasks'
import { checkoutPage } from './checkout'
import { HIDDEN, wholeMinutes } from './parts'
import { asSeen } from './seen'

export function furniture(state: State, { of }: PageRequest): ThingPage | null {
  const piece = state.furniture.find(({ id }) => id === of)
  if (!piece) return null
  if (piece.state !== 'ready') return parcelPage(state, piece)
  return isCheckout(piece.model) ? checkoutPage(state, piece) : readyPage(state, piece)
}

/** Ciò che le schede hanno uguale. */
export const common = (state: State, piece: FurnitureState) =>
  ({ at: state.now, id: piece.id, model: piece.model, number: piece.number, paid: piece.paid, resale: resaleOf(piece) })
export const cans = (state: State, piece: FurnitureState) => ({ move: whyNotMove(state, piece), sell: whyNotSell(state, piece) })
/** Di uno pronto c'è anche «Sostituisci». */
export const readyCans = (state: State, piece: FurnitureState) => ({ ...cans(state, piece), replace: HIDDEN })

/** Il proprietario sta già portando qualcosa lì (SC-57). */
export const isComing = (state: State, piece: FurnitureState): boolean => piece.shelves.some(({ label }) => label !== null && isBringing(state, label, piece.id))

function parcelPage(state: State, piece: FurnitureState): ParcelPage {
  const says: Saying = piece.wake !== null
    ? { code: 'parcel.onTheWay', left: wholeMinutes(piece.wake - state.now) }      // CO-57
    : { code: 'parcel.toBuild', left: wholeMinutes(leftToBuild(state, piece)) }
  const build = { kind: 'build', furniture: piece.id } as const
  const coming = underway(state).some(({ work }) => work.kind === 'build' && work.furniture === piece.id)
  // se ci sta già andando, al posto del pulsante c'è la riga che lo dice (SC-57)
  return { page: 'parcel', ...common(state, piece), says, coming, can: { build: coming ? HIDDEN : whyNotGive(state, ownerOf(state), build), ...cans(state, piece) } }
}

function readyPage(state: State, piece: FurnitureState): FurniturePage {
  const shelves = shelfCards(state, piece), says = isStorage(getFurniture(piece.model)) ? aboutModules(shelves) : aboutShelves(shelves)
  return { page: 'furniture', ...common(state, piece), says, coming: isComing(state, piece), shelves, can: readyCans(state, piece) }
}

/**
 * I ripiani di un arredo pronto, o i suoi moduli: nella sua scheda, e in «Magazzino» (SC-81), che chiede tutti gli arredi con un `neededAt`
 * solo. I pezzi sono quelli che si vedono: mentre qualcuno sistema un ripiano arrivano uno dopo l'altro.
 */
export function shelfCards(state: State, piece: FurnitureState, neededAt = ifLabelled(state)): readonly ShelfCard[] {
  const seen = asSeen(state), model = getFurniture(piece.model), displayed = onDisplay(seen), stockroom = isStorage(model), checkout = holdsBags(piece.model)
  /** Di un prodotto conta tutta la sala (SQ-156); di buste una cassa conta solo le sue (ME-112). */
  const isMissing = ({ label, units }: ShelfState): boolean => !stockroom && label !== null && (checkout ? units === 0 : !displayed.has(label))
  return getById(seen.furniture, piece.id, 'l’arredo').shelves.map((shelf, index) => {
    // il prodotto di un ripiano vuoto è quello del cartellino
    const number = index + 1, { label, units } = shelf, product = shelf.product ?? label
    return {
      product, label, units, holds: product === null ? 0 : holds(model, getGoods(product)), missing: isMissing(shelf),
      can: {
        restock: whyNotGive(state, ownerOf(state), { kind: 'restock', furniture: piece.id, shelves: [number] }),
        // che cosa ci può stare, e perché il resto no, lo dice la pagina che si apre (SC-61). A una cassa non si dà un prodotto (ME-112)
        assign: checkout ? HIDDEN : null,
        free: label === null ? HIDDEN : whyNotAssign(state, piece, [number], null, neededAt),
        takeBack: whyNotGive(state, ownerOf(state), { kind: 'takeBack', furniture: piece.id, shelves: [number] }),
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
