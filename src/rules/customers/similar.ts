// Un prodotto simile al posto di quello che manca o costa troppo (CL-52, CL-69), e chi senza un essenziale lascia tutto (CL-53).
import { PRODUCTS } from '../../catalog'
import type { ArticleState, PersonState, State, VisitState } from '../state'
import { spareRoom } from './carries'
import { characterOf } from './neighbourhood'
import { nearestTo, stockedWith, type Offer } from './spots'
import { isBought, isSimilar } from './wants'

/** Il simile esposto più vicino, se è disposto e se ci sta. 💡 Uno che è già nella sua lista, o che ha già preso, non sostituisce niente. */
export function similarFor(state: State, person: PersonState, { product }: ArticleState): Offer | null {
  const visit = person.visit!
  if (!visit.party || spareRoom(visit) < 1 || !characterOf(state.seed, visit.group).takesSimilar) return null
  const others = PRODUCTS.filter(({ id }) => isSimilar(id, product) && id !== visit.impulse && !isBought(visit, id) && !visit.list.some((one) => one.product === id))
  return nearestTo(person, state, others.flatMap(({ id }) => stockedWith(state, id)))
}

/** L'essenziale per cui lascia tutto, se non transige e non ha trovato un simile; finché lo sta cercando no. Di un passante della fase 1 non c'è (CL-12). */
export const walksOutOver = (state: State, { group, party, list, swap }: VisitState): ArticleState | undefined =>
  (party && swap === null && characterOf(state.seed, group).leavesAll ? list.find(({ matters, went }) => matters === 'essential' && (went === 'missing' || went === 'price')) : undefined)
