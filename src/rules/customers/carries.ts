// Quanto porta chi fa la spesa, e con che cosa (CL-65, CL-67…69). Guarda e basta: chi prende un cestino o un carrello, e chi lo riporta, è in
// lend.ts.
import { CARRIES } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { sumOf } from '../goods/parts'
import type { ArticleState, VisitState } from '../state'

/** Se spinge un carrello: da quando l'ha preso a quando l'ha riportato (CL-70). */
export const hasCart = ({ party, leaving }: VisitState): boolean => party?.carrier === 'cart' && (!leaving || party.errand === 'return')

/** Nel carrello ci sta tutta la spesa. Un passante della fase 1 la porta come allora, in mano e senza un limite (CL-12, CL-61). */
const ALL = Number.MAX_SAFE_INTEGER
const mostFor = ({ party }: VisitState): number => (party === null || party.carrier === 'cart' ? ALL : CARRIES[party.carrier])
/** Se con ciò che ha ci sta tutta la sua lista. */
export const carriesAll = (visit: VisitState): boolean => visit.list.reduce((sum, { units }) => sum + units, 0) <= mostFor(visit)
/** Quanti pezzi ci stanno ancora. */
export const roomIn = (visit: VisitState): number => mostFor(visit) - sumOf(visit.taken)

/**
 * Di ogni articolo quanti pezzi ci stanno, se i posti sono questi: prima gli essenziali, poi gli altri, sempre nell'ordine della lista, e di
 * ognuno quelli che ci stanno (CL-67).
 */
function share(articles: readonly ArticleState[], room: number): ReadonlyMap<CatalogId, number> {
  const shares = new Map<CatalogId, number>(), isFirst = ({ matters }: ArticleState): boolean => matters === 'essential'
  let left = room
  for (const { product, units } of [...articles.filter(isFirst), ...articles.filter((one) => !isFirst(one))]) {
    const fit = Math.min(units, left)
    shares.set(product, fit)
    left -= fit
  }
  return shares
}
/** Quanti pezzi può prendere di ogni articolo che gli resta da cercare. */
export const sharesOf = (visit: VisitState): ReadonlyMap<CatalogId, number> => share(visit.list.filter(({ went }) => went === null), roomIn(visit))
/** Il posto che avanza, tolto ciò che ha ancora in lista: lì può stare un simile, o un acquisto d'impulso (CL-69). */
export const spareRoom = (visit: VisitState): number => roomIn(visit) - [...sharesOf(visit).values()].reduce((sum, units) => sum + units, 0)
/** Quanti pezzi avrebbe portato via, se avesse trovato tutto: ciò che non ci sta non è mai stato una vendita (CL-68). */
export const hopedFor = (visit: VisitState): ReadonlyMap<CatalogId, number> => share(visit.list.filter(({ went }) => went !== 'noRoom'), mostFor(visit))

/** Ciò che non ci sta non lo cerca: non gli è mancato, e non gli importa (CL-68). Si guarda quando ha già in mano ciò con cui fa la spesa. */
export function leaveOut(visit: VisitState): void {
  const shares = sharesOf(visit)
  for (const article of visit.list) if (article.went === null && shares.get(article.product) === 0) article.went = 'noRoom'
}
