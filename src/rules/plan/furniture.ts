// Gli arredi nella pianta: come nascono, come arrivano (docs/tecnica/regole.md, 7).
import { PAPER_BAGS, getFurniture } from '../../catalog'
import type { CatalogId, Cents, Place } from '../../shared/basics'
import { beside } from '../beside'
import { newId, type FurnitureState, type State } from '../state'
import { setWake } from '../time/wakes'
import { furnitureLook } from '../view/looks'
import { tell } from '../view/news'
import { planChanged } from '../walk/plan-changed'
import { holdsBags } from './kinds'
import { nextNumber } from './names'
import { waitingFor } from './waiting'

export interface NewFurniture { readonly model: CatalogId; readonly place: Place; readonly paid: Cents; readonly state: FurnitureState['state'] }
/** Un arredo nuovo nella pianta. Se lì ci può stare lo ha già detto chi lo mette. Una sagoma sa già quando arriverà il suo pacco (CO-56). */
export function addFurniture(state: State, { model, place, paid, state: stage }: NewFurniture): FurnitureState {
  const { furniture: slots } = beside(state)      // prima di metterlo in elenco: i posti di chi c'è già si danno in ordine di id
  // il ripiano di una cassa nasce già assegnato, e resta così (ME-112)
  const { shelves } = getFurniture(model), label = holdsBags(model) ? PAPER_BAGS : null
  const furniture: FurnitureState = {
    id: newId(state), model, number: nextNumber(state.furniture, model), place: plain(place), paid, state: stage, built: 0,
    shelves: Array.from({ length: shelves }, () => ({ label, product: null, units: 0 })), wake: null, order: 0,
  }
  state.furniture.push(furniture)
  slots.take(furniture.id)
  if (stage === 'ghost') setWake(state, 'furniture', furniture, state.now + waitingFor(model).delivery)
  changed(state, furniture)
  return furniture
}
/** Un posto arriva da un comando: nella partita entra solo ciò che è suo. */
const plain = ({ col, row, floor, facing }: Place): Place => ({ col, row, floor, facing })

/** Arriva il pacco, a qualunque ora, nel posto scelto (CO-55, CO-58). Da adesso lì non si cammina più. */
export function arrive(state: State, furniture: FurnitureState): void {
  furniture.state = 'parcel'
  changed(state, furniture)
  beside(state).watchNow = true
}

/** Va in un altro posto, da subito, con tutto ciò che ha: la merce, i cartellini, il tempo che manca se è in viaggio (CO-60, 64, 65, 66). */
export function moveFurniture(state: State, furniture: FurnitureState, place: Place): void {
  furniture.place = plain(place)
  changed(state, furniture)
}

/** Se ne va. Ciò che teneva è già stato portato via, e un pacco non aspetta più niente: quello in viaggio non si vende (CO-74). */
export function removeFurniture(state: State, furniture: FurnitureState): void {
  state.furniture.splice(state.furniture.indexOf(furniture), 1)
  planChanged(state)
  tell(state, { is: 'furniture', at: state.now, slot: beside(state).furniture.leave(furniture.id), now: null })
}

/** Un arredo occupa altre caselle, o le occupa in un altro modo: si dice alla pianta e alla vista. */
function changed(state: State, furniture: FurnitureState): void {
  planChanged(state)
  tell(state, { is: 'furniture', at: state.now, slot: beside(state).furniture.of(furniture.id), now: furnitureLook(furniture) })
}
