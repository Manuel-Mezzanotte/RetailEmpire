// La barra in alto (SC-29): una pagina sempre aperta.
import { MINUTE } from '../../catalog'
import type { BarPage } from '../../shared/pages/bar'
import { beside } from '../beside'
import { xpForNext } from '../growth/levels'
import type { State } from '../state'
import { dayOf, yearOf } from '../time/clock'

export function bar(state: State): BarPage {
  const { now, shop, money, growth: { level, xp, points } } = state, day = dayOf(now)
  return {
    page: 'bar', at: now, minute: now - (now % MINUTE), day, year: yearOf(day),
    paused: beside(state).paused, state: shop.state, balance: money.balance, level, xp, xpNeeded: xpForNext(level), points,
    // gli avvisi li riempie src/rules/notices, quando c'è
    bell: { unread: 0, worst: null, fresh: [] },
  }
}
