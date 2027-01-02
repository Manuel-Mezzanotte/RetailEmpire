// Che cosa pensa un cliente (CL-130): un pensiero nasce quando gli succede una cosa, e la scheda ne mostra gli ultimi. I pensieri della fila e
// delle buste nascono alla cassa, quelli della pulizia, delle piante e del parcheggio quando quelle cose ci saranno.
import { CARRIES, THOUGHTS, getProduct } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Thought } from '../../shared/visitors'
import type { ArticleState, Line, State, VisitState } from '../state'
import { carriesAll } from './carries'
import { tookFor } from './wants'

/** Lo stesso pensiero, in una visita, viene una volta sola: per questo si tengono tutti finché è qui. Un passante della fase 1 non ne ha (CL-12). */
export function think(state: State, { party, thoughts }: VisitState, thought: Thought): void {
  if (party && !thoughts.some((one) => isSame(one.thought, thought))) thoughts.push({ at: state.now, thought })
}
const aboutOf = (thought: Thought): CatalogId | null => ('product' in thought ? thought.product : null)
const isSame = (one: Thought, other: Thought): boolean => one.is === other.is && aboutOf(one) === aboutOf(other)

/** Ha appena preso un articolo della lista, o un simile: al terzo che costa il consigliato o meno, i prezzi gli sembrano buoni. 💡 Un acquisto d'impulso non conta, perché non è un articolo. */
export function thinkOfPrices(state: State, visit: VisitState, product: CatalogId): void {
  const isGood = (line: Line): boolean => line.product !== visit.impulse && line.price <= getProduct(line.product).price, good = visit.taken.filter(isGood)
  if (good.length === THOUGHTS.goodPrices && good[good.length - 1].product === product) think(state, visit, { is: 'goodPrices', product })
}
/** Ha lasciato un articolo. Chi non ha trovato nemmeno un ripiano di ciò che cercava l'ha già pensato una volta per tutti; chi ne fa a meno non pensa niente (CL-149). */
export function thinkOfMiss(state: State, visit: VisitState, product: CatalogId, went: ArticleState['went']): void {
  if (went === 'price') think(state, visit, { is: 'tooDear', product })
  if (went === 'missing' && visit.browse === null) think(state, visit, { is: 'notFound', product })
}
/** È entrato, e con ciò che ha per portare la spesa la lista non ci sta tutta (CL-67, CL-68): gli manca ciò che avrebbe scelto (CL-65). */
export function thinkOfRoom(state: State, visit: VisitState): void {
  if (!visit.party || visit.party.entered === null || carriesAll(visit)) return
  think(state, visit, { is: visit.list.reduce((sum, { units }) => sum + units, 0) <= CARRIES.basket ? 'wantsBasket' : 'wantsCart' })
}
/** Ha finito la lista: se di ogni riga ha preso tutti i pezzi lo pensa. Un simile vale come trovato (CL-52); «1 su 8» no, anche se fra i trovati si conta (CL-63). */
export function thinkOfList(state: State, visit: VisitState): void {
  if (visit.taken.length > 0 && visit.list.every(({ product, units }) => tookFor(visit, product) >= units)) think(state, visit, { is: 'foundAll' })
}
