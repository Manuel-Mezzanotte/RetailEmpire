// Perché un cliente esce senza comprare (CL-55, CL-97…99): la causa, quanto valeva la sua lista, e com'era il negozio quando se n'è accorto.
import { whereIs } from '../goods/count'
import { gaveUp } from '../money/days'
import { priceOf } from '../money/prices'
import { named } from '../plan/names'
import type { Cents } from '../../shared/basics'
import { getById, type ArticleState, type LackState, type Missing, type Moment, type OnShelf, type State, type VisitState } from '../state'
import { ownerSays } from '../tasks/says'
import { hopedFor } from './carries'
import { walksOutOver } from './similar'

/**
 * Fra gli articoli già cercati, quello che conta: l'essenziale per cui ha lasciato tutto (CL-53); se no il più in alto che mancava o che
 * costava troppo; se no il più in alto di cui ha fatto a meno (CL-97, CL-149).
 */
export const worstOf = (state: State, visit: VisitState): ArticleState | undefined => walksOutOver(state, visit) ?? worstIn(visit)
const worstIn = ({ list }: VisitState): ArticleState | undefined =>
  list.find(({ went }) => went === 'missing' || went === 'price') ?? list.find(({ went }) => went === 'without')

/**
 * Si è appena accorto di un articolo che non prenderà. Se è quello che conta, si fotografa il negozio (CL-99). *Perché adesso, e non quando
 * esce:* intanto può camminare fino a un altro ripiano, e questo lo riempiono.
 */
export function noteMiss(state: State, visit: VisitState, miss: Missing, limit: Cents): void {
  if (worstOf(state, visit)?.product === miss.product) visit.moment = momentOf(state, miss, limit)
}
/** `limit`: fino a quanto l'avrebbe pagato. */
function momentOf(state: State, { product, went, price, place }: Missing, limit: Cents): Moment {
  if (went !== 'missing') return { at: state.now, price: price ?? priceOf(state, product), most: limit }
  const { inStockroom, atDock } = whereIs(state)(product)
  return { at: state.now, shelf: shelfAt(state, place), inStockroom, atDock, owner: ownerSays(state) }
}
const shelfAt = (state: State, place: OnShelf | null): LackState['shelf'] =>
  place && { furniture: named(getById(state.furniture, place.furniture, 'il ripiano')), shelf: place.shelf }

/** Dei pezzi che non porta via, con il ripiano e l'ora (CL-54, CL-63). Di un passante della fase 1 non si sono mai contati. */
export function noteLack(state: State, visit: VisitState, { product, units, price, place }: Omit<LackState, 'at' | 'shelf'> & { readonly place: OnShelf | null }): void {
  if (visit.party) visit.lacked.push({ product, units, price, at: state.now, shelf: shelfAt(state, place) })
}

/** Ha guardato tutta la lista e non ha niente: si conta una volta sola, sotto la sua causa. Chi ha fatto a meno di tutto è uscito per il prezzo (CL-149). */
export function giveUp(state: State, visit: VisitState): void {
  const { list, moment } = visit, worst = worstOf(state, visit)
  if (!worst) return
  // tutta la lista, ai prezzi di adesso: è incasso mancato, non guadagno (CL-55). Ciò che non avrebbe potuto portare non conta (CL-68)
  const { product, went } = worst, hoped = hopedFor(visit), lost = list.reduce((sum, article) => sum + (hoped.get(article.product) ?? 0) * priceOf(state, article.product), 0)
  if (went === 'missing') gaveUp(state, { cause: 'missing', product, lost, moment: moment && 'owner' in moment ? moment : null })
  else gaveUp(state, { cause: 'price', product, lost, moment: moment && 'most' in moment ? moment : null })
}
