// I pezzi come si vedono. Per le regole passano di mano alla fine del gesto (ME-04), ma nel negozio chi sistema un ripiano li posa una presa
// dopo l'altra (docs/tecnica/negozio-3d.md, 7.5), e chi lo svuota li toglie allo stesso modo: le schede li contano come si vedono. Solo le
// schede: ciò che si può fare, e perché no, lo dicono i pezzi delle regole.
import type { CatalogId, Id } from '../../shared/basics'
import { pickedFrom } from '../goods/reserved'
import { contentsOf } from '../goods/stay'
import type { Carried, FurnitureState, Part, PersonState, State, Stay } from '../state'
import { isHandling } from '../tasks/trips'

/** Dei pezzi già passati fra una persona e un ripiano della sala: con il meno, dal ripiano alle mani. */
interface Passed { readonly who: Id; readonly furniture: Id; readonly shelf: number; readonly product: CatalogId; readonly units: number }

/**
 * Lo stato con i ripiani della sala, e le mani di chi ci lavora, come si vedono in questo istante. Serve a contare e basta: è una copia, e non
 * si dà a chi decide. Se nessuno sta posando o togliendo niente è lo stato com'è. I colli del retro no: si muovono interi, in una volta.
 */
export function asSeen(state: State): State {
  const passed = state.people.flatMap((person) => passedBy(state, person))
  if (passed.length === 0) return state
  return {
    ...state,
    furniture: state.furniture.map((piece) => passed.filter(({ furniture }) => furniture === piece.id).reduce(onShelf, piece)),
    people: state.people.map((person) => passed.filter(({ who }) => who === person.id).reduce(inHands, person)),
  }
}

/** Ciò che ha già posato, o tolto, nel gesto che sta facendo: la parte che corrisponde al tempo passato, a pezzi interi. */
function passedBy(state: State, { id, gesture, since, wake }: PersonState): readonly Passed[] {
  if (!gesture || !isHandling(gesture) || wake === null || wake <= since) return []
  const puts = gesture.kind === 'put'
  const parts = gesture.parts.flatMap(({ place, units }) => (place.at === 'onShelf' ? [{ place, units: puts ? units : Math.min(units, stillThere(state, place)) }] : []))
  let left = Math.floor((sumOf(parts) * (state.now - since)) / (wake - since))
  return parts.flatMap(({ place, units }) => {
    const some = Math.min(units, left)
    left -= some
    return some > 0 ? [{ who: id, furniture: place.furniture, shelf: place.shelf, product: gesture.product, units: puts ? some : 0 - some }] : []
  })
}
const sumOf = (parts: readonly Pick<Part, 'units'>[]): number => parts.reduce((sum, { units }) => sum + units, 0)
/** Di un ripiano che si svuota, ciò che i clienti non hanno preso, né stanno prendendo (ME-51). */
const stillThere = (state: State, place: Stay): number => Math.max(0, (contentsOf(state, place)?.units ?? 0) - pickedFrom(state, place))

const onShelf = (piece: FurnitureState, { shelf: number, product, units: more }: Passed): FurnitureState => ({
  ...piece, shelves: piece.shelves.map((shelf, index) => {
    const units = shelf.units + more
    return index + 1 === number ? { ...shelf, product: units > 0 ? product : null, units } : shelf
  }),
})
function inHands(person: PersonState, { product, units }: Passed): PersonState {
  if (units < 0) return { ...person, goods: [...person.goods, { product, units: 0 - units, home: null }] }
  let left = units
  return { ...person, goods: person.goods.flatMap((stack): readonly Carried[] => {
    const some = stack.product === product ? Math.min(stack.units, left) : 0
    left -= some
    return some < stack.units ? [{ ...stack, units: stack.units - some }] : []
  }) }
}
