// «Chiudi ora» (PA-62). Chi è dentro finisce: gli ingressi si chiudono, chi ha preso qualcosa paga, gli altri escono (PA-68…70).
import { closeNow } from '../hours/opening'
import { rule } from './rule'

export const shopClose = rule<'shop.close'>({
  parts: {},
  check: (state) => (state.shop.state === 'open' ? null : { code: 'impossible' }),
  run: closeNow,
})
