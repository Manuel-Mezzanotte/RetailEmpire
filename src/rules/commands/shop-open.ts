// «Apri ora» (PA-62). Anche mentre il negozio chiude (PA-75).
import { openNow, whyNotOpen } from '../hours/opening'
import { rule } from './rule'

export const shopOpen = rule<'shop.open'>({
  parts: {},
  check: (state) => (state.shop.state === 'open' ? { code: 'impossible' } : whyNotOpen(state)),
  run: openNow,
})
