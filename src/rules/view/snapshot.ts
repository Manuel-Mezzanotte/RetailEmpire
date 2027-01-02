// Lo stato completo per la vista (docs/tecnica/formati.md, 5): quando si apre una partita, dopo un salto, e quando lei lo chiede.
import { PRODUCTS } from '../../catalog'
import type { Snapshot } from '../../shared/snapshot'
import { beside } from '../beside'
import { peopleAt } from '../checkout/line'
import { crateLooks } from '../goods/last-bags'
import { aboard } from '../goods/truck'
import { isBuilt } from '../growth/open'
import { priceOf } from '../money/prices'
import { NO_ICON, iconsOf } from '../notices/icons'
import { ownerOf } from '../people/owner'
import { structureOf } from '../plan/structure'
import type { State } from '../state'
import { roadLeft } from '../walk/walk'
import { faceOf, furnitureLook, holdingOf, personLook } from './looks'
import { writeTracts } from './news'
import { tractOf, truckTracts } from './tracts'

/** Tutto, com'è adesso. Guarda e basta: le novità che aspettano `takeFrame` restano lì. */
export function snapshot(state: State): Omit<Snapshot, 'step' | 'pace'> {
  const { shop, now } = state
  const side = beside(state), { paused, people, furniture } = side
  // quelle che la vista conosce già: se sono cambiate adesso, glielo dice il prossimo messaggio
  const icons = (side.icons ??= iconsOf(state))
  const tracts = [...state.people.map((person) => tractOf(state, person)), ...truckTracts(state)]
  return {
    now, paused,
    shop: { name: shop.name, symbol: shop.symbol, main: shop.main, second: shop.second, sign: shop.sign, state: shop.state },
    balance: state.money.balance,
    structure: structureOf(state),
    furniture: state.furniture.map((piece) => ({ slot: furniture.of(piece.id), now: furnitureLook(piece, peopleAt(state, piece.id)), ...(icons.get(piece.id) ?? NO_ICON) })),
    prices: Object.fromEntries(PRODUCTS.filter(({ id }) => isBuilt(id)).map(({ id }) => [id, priceOf(state, id)])),
    dock: crateLooks(state),
    cargo: aboard(state),
    people: state.people.map((person) => ({ who: people.of(person.id), person: personLook(state, person), holds: holdingOf(state, person), face: faceOf(person), hurry: false })),
    vehicles: [], ground: [],                                    // non ancora
    segments: writeTracts(tracts, now), count: tracts.length,
    path: Uint16Array.from(roadLeft(state, ownerOf(state))),
  }
}
