// Che cosa vuole un cliente davanti a un ripiano, e se lo prende: quanti pezzi, fino a quanto pagherebbe, e quanti soldi gli restano (CL-50…52,
// CL-56, CL-149, SO-06…10). Guarda e basta.
import { MATTERS_SHIFT, PROFILE_SHIFT, getProduct } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import { accepts, mostFor, type Taste } from '../money/accept'
import { priceOf } from '../money/prices'
import type { ArticleState, Missing, State, VisitState } from '../state'
import { sharesOf, spareRoom } from './carries'
import { homeOf } from './neighbourhood'

/** `like`: l'articolo che decide quanto accetta. Di un simile è quello che cercava, e il suo massimo è la stessa parte del consigliato (CL-52). */
export interface Want { readonly product: CatalogId; readonly units: number; readonly matters: ArticleState['matters']; readonly like: CatalogId }

/**
 * Quel prodotto, se lo sta cercando: un articolo della lista, uno simile al posto di quello che mancava, o l'acquisto d'impulso. 💡 Di un simile
 * prende i pezzi che gli servivano, o quelli che ci stanno; d'impulso se ne prende uno, e conta come un facoltativo.
 */
export function wantOf(visit: VisitState, product: CatalogId): Want | null {
  const { list, swap, impulse } = visit, article = list.find((one) => one.product === product)
  if (article) return article.went === null ? { product, units: sharesOf(visit).get(product)!, matters: article.matters, like: product } : null
  if (product === impulse) return isBought(visit, product) ? null : { product, units: 1, matters: 'optional', like: product }
  const instead = list.find((one) => one.product === swap)
  return instead && isSimilar(product, instead.product) ? { product, units: Math.min(instead.units, spareRoom(visit)), matters: instead.matters, like: instead.product } : null
}
/** Quanti pezzi ha preso per un articolo della lista: i suoi, o quelli del simile che ha preso al suo posto (CL-52). */
export const tookFor = ({ taken, swaps }: VisitState, article: CatalogId): number => {
  const product = swaps.find((swap) => swap.product === article)?.instead ?? article
  return taken.reduce((sum, line) => sum + (line.product === product ? line.units : 0), 0)
}
export const isBought = ({ taken }: VisitState, product: CatalogId): boolean => taken.some((line) => line.product === product)
/** Il catalogo dice quali prodotti si sostituiscono a vicenda (CA-28). */
export function isSimilar(product: CatalogId, other: CatalogId): boolean {
  const { similar } = getProduct(product).data
  return product !== other && similar !== undefined && similar === getProduct(other).data.similar
}

/** Come guarda un prezzo (SO-08, SO-09). Un passante della fase 1 no: per lui vale ancora la riga «Normale». */
const tasteOf = ({ group, party }: VisitState, { matters, like }: Want): Taste | null =>
  (party ? { shift: MATTERS_SHIFT[matters] + PROFILE_SHIFT[homeOf(group).profile], like } : null)

/** Quanto può spendere per questo: ciò che ha con sé, meno la spesa fatta e gli altri essenziali che gli mancano, ai prezzi di adesso (CL-50). */
function moneyFor(state: State, visit: VisitState, { like }: Want): Cents {
  const { party, list, taken } = visit, shares = sharesOf(visit)
  if (!party) return Number.MAX_SAFE_INTEGER
  const kept = list.reduce((sum, { product, matters, went }) => sum + (matters === 'essential' && went === null && product !== like ? shares.get(product)! * priceOf(state, product) : 0), 0)
  return party.budget - kept - taken.reduce((sum, { units, price }) => sum + units * price, 0)
}

/** Fino a quanto pagherebbe un pezzo: quanto lo vuole o, se è meno, quanto può (CL-98). */
export const limitOf = (state: State, visit: VisitState, want: Want): Cents =>
  Math.max(0, Math.min(mostFor(state, visit, want.product, tasteOf(visit, want)), Math.floor(moneyFor(state, visit, want) / want.units)))

/** Com'è, a quel prezzo: lo prende, costa troppo (CL-50, CL-51), o ne avrebbe fatto a meno anche al prezzo consigliato (CL-149). */
export function verdictOf(state: State, visit: VisitState, want: Want, price: Cents): 'takes' | Exclude<Missing['went'], 'missing'> {
  const { product } = want, likes = (asked: Cents): boolean => accepts(state, visit, product, asked, tasteOf(visit, want))
  if (!likes(price)) return likes(getProduct(product).price) ? 'price' : 'without'
  return price * want.units > moneyFor(state, visit, want) ? 'price' : 'takes'
}
