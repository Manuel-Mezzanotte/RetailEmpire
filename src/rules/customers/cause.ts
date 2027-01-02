// Perché un cliente esce senza comprare (CL-55, CL-97…99): la causa, quanto valeva la sua lista, e com'era il negozio quando se n'è accorto.
import { whereIs } from '../goods/count'
import { mostFor } from '../money/accept'
import { gaveUp } from '../money/days'
import { priceOf } from '../money/prices'
import { named } from '../plan/names'
import { getById, type ArticleState, type Missing, type Moment, type State, type VisitState } from '../state'
import { ownerSays } from '../tasks/says'
import { hopedFor } from './carries'

/** Fra gli articoli già cercati, quello che conta: il più in alto che mancava o che costava troppo; se no il più in alto di cui ha fatto a meno (CL-97, CL-149). */
export const worstOf = ({ list }: VisitState): ArticleState | undefined =>
  list.find(({ went }) => went === 'missing' || went === 'price') ?? list.find(({ went }) => went === 'without')

/**
 * Si è appena accorto di un articolo che non prenderà. Se è quello che conta, si fotografa il negozio (CL-99). *Perché adesso, e non quando
 * esce:* intanto può camminare fino a un altro ripiano, e questo lo riempiono.
 */
export function noteMiss(state: State, visit: VisitState, miss: Missing): void {
  if (worstOf(visit)?.product === miss.product) visit.moment = momentOf(state, visit, miss)
}
function momentOf(state: State, visit: VisitState, { product, went, price, place }: Missing): Moment {
  if (went !== 'missing') return { at: state.now, price: price ?? priceOf(state, product), most: mostFor(state, visit, product) }
  const { inStockroom, atDock } = whereIs(state)(product)
  const shelf = place && { furniture: named(getById(state.furniture, place.furniture, 'il ripiano vuoto')), shelf: place.shelf }
  return { at: state.now, shelf, inStockroom, atDock, owner: ownerSays(state) }
}

/** Ha guardato tutta la lista e non ha niente: si conta una volta sola, sotto la sua causa. Chi ha fatto a meno di tutto è uscito per il prezzo (CL-149). */
export function giveUp(state: State, visit: VisitState): void {
  const { list, moment } = visit, worst = worstOf(visit)
  if (!worst) return
  // tutta la lista, ai prezzi di adesso: è incasso mancato, non guadagno (CL-55). Ciò che non avrebbe potuto portare non conta (CL-68)
  const { product, went } = worst, hoped = hopedFor(visit), lost = list.reduce((sum, article) => sum + (hoped.get(article.product) ?? 0) * priceOf(state, article.product), 0)
  if (went === 'missing') gaveUp(state, { cause: 'missing', product, lost, moment: moment && 'owner' in moment ? moment : null })
  else gaveUp(state, { cause: 'price', product, lost, moment: moment && 'most' in moment ? moment : null })
}
