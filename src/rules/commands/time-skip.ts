// Il salto alla prossima apertura (PA-76…78, PA-85). La mossa dice solo di sì: il tempo lo porta avanti chi fa andare le regole.
import { SKIPS } from '../../catalog'
import { landingOf, startSkip, whyNotSkip } from '../hours/skip'
import { oneOf } from '../saves/shape'
import { rule } from './rule'

export const timeSkip = rule<'time.skip'>({
  parts: { before: oneOf(...SKIPS) },
  check(state, { before }) {
    const to = landingOf(state, before)
    return whyNotSkip(state) ?? (to === null || to <= state.now ? { code: 'skip.passed' } : null)
  },
  run(state, { before }) {
    const to = landingOf(state, before)
    if (to !== null) startSkip(state, to)
  },
})
