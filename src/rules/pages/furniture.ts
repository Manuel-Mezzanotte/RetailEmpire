// La scheda di un arredo. Finché non è pronto è quella del pacco: quale delle due sia lo dice `page` (docs/tecnica/formati.md, 6).
import { MINUTE, PAPER_BAGS, getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId, Time } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { PageRequest } from '../../shared/pages'
import type { FurniturePage, ShelfCard, ThingPage } from '../../shared/pages/furniture'
import type { ParcelPage } from '../../shared/pages/parcel'
import type { Saying } from '../../shared/pages/saying'
import { whyNotMove } from '../commands/furniture-move'
import { resaleOf, whyNotSell } from '../commands/furniture-sell'
import { onDisplay } from '../goods/count'
import { isStorage } from '../goods/storage'
import { holdsBags } from '../plan/kinds'
import { waitingFor } from '../plan/waiting'
import type { FurnitureState, ShelfState, State } from '../state'

export function furniture(state: State, { of }: PageRequest): ThingPage | null {
  const piece = state.furniture.find(({ id }) => id === of)
  if (!piece) return null
  return piece.state === 'ready' ? readyPage(state, piece) : parcelPage(state, piece)
}

/** Ciò che le due schede hanno uguale. Chi se ne sta occupando (SC-57) si saprà con i lavori del proprietario, nel giro 2. */
const common = (state: State, piece: FurnitureState) =>
  ({ at: state.now, id: piece.id, model: piece.model, number: piece.number, coming: false, paid: piece.paid, resale: resaleOf(piece) })
const cans = (state: State, piece: FurnitureState) => ({ move: whyNotMove(state, piece), sell: whyNotSell(state, piece) })
/** Un pulsante che non c'è (SC-54). Anche uno che apre qualcosa di un giro dopo: compare con lei (SC-15). */
const HIDDEN = { code: 'impossible' } as const

/** Un minuto cominciato conta intero: così la scheda cambia una volta al minuto. */
const wholeMinutes = (time: Time): Time => Math.ceil(time / MINUTE) * MINUTE

function parcelPage(state: State, piece: FurnitureState): ParcelPage {
  const says: Saying = piece.wake !== null
    ? { code: 'parcel.onTheWay', left: wholeMinutes(piece.wake - state.now) }      // CO-57
    : { code: 'parcel.toBuild', left: wholeMinutes(waitingFor(piece.model).building) }
  return { page: 'parcel', ...common(state, piece), says, can: { build: HIDDEN, ...cans(state, piece) } }
}

function readyPage(state: State, piece: FurnitureState): FurniturePage {
  const model = getFurniture(piece.model), displayed = onDisplay(state), stockroom = isStorage(model), checkout = holdsBags(piece.model)
  /** Di un prodotto conta tutta la sala (SQ-156); di buste una cassa conta solo le sue (ME-112). */
  const isMissing = ({ label, units }: ShelfState): boolean => !stockroom && label !== null && (checkout ? units === 0 : !displayed.has(label))
  const shelves = piece.shelves.map((shelf) => cardOf(model, shelf, isMissing(shelf)))
  return { page: 'furniture', ...common(state, piece), says: stockroom ? aboutModules(shelves) : aboutShelves(shelves), shelves, can: cans(state, piece) }
}

/** Il prodotto di un ripiano vuoto è quello del cartellino. I suoi pulsanti arrivano con la merce, nel giro 2. */
function cardOf(model: FurnitureModel, { label, product: held, units }: ShelfState, missing: boolean): ShelfCard {
  const product: CatalogId | null = held ?? label
  return {
    product, label, units, holds: product === null ? 0 : holds(model, getGoods(product)), missing,
    can: { restock: HIDDEN, assign: HIDDEN, free: HIDDEN, takeBack: HIDDEN },
  }
}

/** SC-56: una frase sola, e comincia dal problema. */
function aboutShelves(shelves: readonly ShelfCard[]): Saying {
  const missing = shelves.find((shelf) => shelf.missing)?.label
  if (missing) return missing === PAPER_BAGS ? { code: 'bags.missing' } : { code: 'product.missing', product: missing }
  return { code: shelves.length > 0 && shelves.every(({ label }) => label === null) ? 'shelves.free' : 'nothing.missing' }
}
const aboutModules = (shelves: readonly ShelfCard[]): Saying =>
  ({ code: shelves.some(({ product, units, holds: most }) => product === null || units < most) ? 'modules.room' : 'modules.full' })
