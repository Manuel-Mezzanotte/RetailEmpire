// Gli orari (PA-57, PA-66): arrivano sempre tutti e sette i giorni, dal lunedì.
import type { Opening } from '../../shared/commands'
import { changeHours } from '../hours/opening'
import { isWeek } from '../hours/week'
import { list, object, whole } from '../saves/shape'
import { rule } from './rule'

export const shopHours = rule<'shop.hours'>({
  parts: { week: list(list(object<Opening>({ from: whole, to: whole }))) },
  check: (_state, { week }) => (isWeek(week) ? null : { code: 'impossible' }),
  run(state, { week }) { changeHours(state, week) },
})
