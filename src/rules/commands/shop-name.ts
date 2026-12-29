// Il nome del negozio (PA-26, SC-64): si cambia gratis e quando si vuole, e va su tutte le insegne. Simbolo e avatar no.
import type { Reason } from '../../shared/reasons'
import { MOST_SIGNS, shopNameProblem, tidyShopName } from '../../shared/shop-name'
import { text } from '../saves/shape'
import { tell } from '../view/news'
import { rule } from './rule'

/** Perché un nome appena scritto non va bene (PA-19), dopo averlo messo a posto come lo metterebbe `run`. La stessa domanda la fa la pagina `sign`. */
export function whyNotName(typed: string): Reason | null {
  const problem = shopNameProblem(tidyShopName(typed))
  if (problem === null) return null
  return typeof problem === 'object' ? { code: 'name.notOnSign', signs: problem.strange.slice(0, MOST_SIGNS) } : { code: 'name.malformed', is: problem }
}

export const shopName = rule<'shop.name'>({
  parts: { name: text },
  check: (_, { name }) => whyNotName(name),
  run(state, { name }) {
    state.shop.name = tidyShopName(name)
    tell(state, { is: 'name', at: state.now, name: state.shop.name })
  },
})
