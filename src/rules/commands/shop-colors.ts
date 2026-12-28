// I due colori aziendali (SC-64): cambiano subito, e senza spendere, insegna, fasce, arredi e divise che li usano ancora (AS-23).
import type { Tint } from '../../shared/basics'
import { COMPANY_TINTS } from '../../shared/tints'
import { whole } from '../saves/shape'
import { tell } from '../view/news'
import { rule } from './rule'

/** Uno dei sei della guida (PA-21). */
const isCompany = (tint: Tint): boolean => COMPANY_TINTS.some((one) => one === tint)

export const shopColors = rule<'shop.colors'>({
  parts: { main: whole, second: whole },
  // sempre diversi fra loro (PA-21): quello già preso in una riga è spento nell'altra (SC-190)
  check: (_, { main, second }) => (isCompany(main) && isCompany(second) && main !== second ? null : { code: 'impossible' }),
  run(state, { main, second }) {
    Object.assign(state.shop, { main, second })
    tell(state, { is: 'colors', at: state.now, main, second })
  },
})
