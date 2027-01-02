// Persone, merce e arredi come li vede la vista (docs/tecnica/formati.md, 4).
import { CARRIES, PILES, SHOWN_GOODS, WHOLE } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { FurnitureLook, Holding, PersonLook } from '../../shared/frame'
import { whoIs } from '../../shared/names'
import type { Snapshot } from '../../shared/snapshot'
import { isCheckout, isYard } from '../plan/kinds'
import { waitingFor } from '../plan/waiting'
import { boxesOf } from '../goods/hands'
import { hasCart } from '../customers/carries'
import { homeOf } from '../customers/neighbourhood'
import { sumOf } from '../goods/parts'
import type { FurnitureState, PersonState, ShelfState, State, VisitState } from '../state'

/**
 * Chi è, per vestirlo (AS-82, AS-84). Di un gruppo si dice il profilo con cui è nato, anche se poi è diventato abituale, e se chi fa la spesa è una
 * donna, d'accordo con il suo nome. Di un passante della fase 1 non si sa: non è di nessun gruppo (CL-12).
 */
export function personLook({ seed }: State, { id, kind, look, wardrobe, visit }: PersonState): PersonLook {
  const person = { id, kind, look, wardrobe }
  if (!visit?.party) return { ...person, companions: 0 }
  return { ...person, profile: homeOf(visit.group).profile, woman: whoIs(seed, visit.group).woman, travel: visit.party.travel, companions: visit.party.people - 1 }
}

/**
 * Che cosa ha con sé. Chi lavora porta uno o due colli, dal primo che poserà (AS-89); un cliente la sua spesa, pezzo per pezzo: in mano, o in un
 * cestino o un carrello anche vuoti (CL-65). Chi ha pagato ha la busta (AS-90): i pezzi sono già usciti dal conto, ma lì dentro ci sono ancora.
 * Con il carrello sta lì, finché non l'ha riportato (CL-70).
 */
export function holdingOf(state: State, person: PersonState): Holding | null {
  const { kind, goods, visit } = person
  if (kind !== 'customer') return goods.length === 0 ? null : { what: 'crate', products: boxesOf(state, person).map(({ product }) => product), fill: 0 }
  // un cliente delle prove non ha una visita
  if (!visit) return goods.length === 0 ? null : { what: 'units', products: piecesOf(goods), fill: 0 }
  const { leaving, party } = visit, has = leaving ? visit.taken : goods, products = piecesOf(has)
  if (hasCart(visit)) return { what: 'cart', products, fill: pileOf(has, PILES.cart), ...(leaving && has.length > 0 ? { paid: true } : {}) }
  if (leaving) return has.length === 0 ? null : { what: 'bag', products, fill: pileOf(has, CARRIES.basket) }
  if (party?.carrier === 'basket') return { what: 'basket', products, fill: pileOf(has, CARRIES.basket) }
  return has.length === 0 ? null : { what: 'units', products, fill: 0 }
}
/** Quanto è alto il mucchio (formati.md, 4): vuoto, un terzo, due terzi, pieno. `full`: con quanti pezzi è pieno. */
const pileOf = (goods: readonly { readonly units: number }[], full: number): Holding['fill'] => Math.min(PILES.heights, Math.ceil((sumOf(goods) * PILES.heights) / full)) as Holding['fill']
/** Uno per pezzo, fino a quanti se ne mostrano. */
function piecesOf(goods: PersonState['goods'] | VisitState['taken']): CatalogId[] {
  const pieces: CatalogId[] = []
  for (const { product, units } of goods) for (let piece = 0; piece < units && pieces.length < SHOWN_GOODS; piece++) pieces.push(product)
  return pieces
}

/** La faccia (AS-87): sorride chi ha trovato tutto, è scontento chi va via senza niente. Chi ne fa a meno non è deluso (CL-149), e nemmeno chi non può portare altro (CL-68). */
export function faceOf({ visit }: PersonState): Snapshot['people'][number]['face'] {
  if (!visit) return 'calm'
  if (visit.taken.length === 0) return visit.leaving ? 'upset' : 'calm'
  return visit.list.every(({ went }) => went === 'taken' || went === 'similar' || went === 'without' || went === 'noRoom') ? 'happy' : 'calm'
}

/** Un ripiano. Vuoto, si vede il prodotto del cartellino; con dei pezzi, il loro, e il cartellino solo se è già di un altro (ME-50) o se è stato tolto (ME-49). */
export function shelfLook({ label, product, units }: ShelfState): { product: CatalogId | null; units: number; label?: CatalogId | null } {
  if (units === 0) return { product: label, units }
  return label === product ? { product, units } : { product, units, label }
}

/**
 * Una sagoma dice anche quando arriva: il conto alla rovescia lo fa la vista (CO-57). Un pacco dice quanto era già montato quando
 * qualcuno ha cominciato, o si è fermato: mentre lo si monta la vista lo fa crescere da sola, fino alla fine del gesto.
 */
export const furnitureLook = ({ id, model, number, place, state, paid, built, shelves, wake }: FurnitureState, line = 0): FurnitureLook => ({
  id, model, number, place, state,
  ...(state === 'ghost' && wake !== null ? { arrives: wake } : {}),
  ...(state === 'parcel' ? { built: Math.min(WHOLE, Math.floor((built * WHOLE) / waitingFor(model).building)) } : {}),
  // con qualcuno in fila non si sposta (CO-68): quando si dice che è cambiata, in fila non c'è mai nessuno
  ...(isCheckout(model) ? { line } : {}),
  ...(paid > 0 && isYard(model) ? { paid } : {}),
  shelves: shelves.map(shelfLook),
})
