// La barra in alto (SC-29): una pagina sempre aperta.
import { MINUTE, START_TIME } from '../../catalog'
import type { BarPage } from '../../shared/pages/bar'
import { beside } from '../beside'
import { toReorder } from '../goods/reorder'
import { xpForNext } from '../growth/levels'
import { bellOf } from '../notices/shown'
import { ownerOf } from '../people/owner'
import type { State } from '../state'
import { dayOf, yearOf } from '../time/clock'

export function bar(state: State): BarPage {
  const { now, shop, money, growth: { level, xp, points } } = state, day = dayOf(now), short = toReorder(state).length
  return {
    page: 'bar', at: now, minute: now - (now % MINUTE), day, year: yearOf(day),
    paused: beside(state).paused, ...(now === START_TIME ? { isNew: true } : {}), state: shop.state, balance: money.balance, level, xp, xpNeeded: xpForNext(level), points,
    // `possible.ts` controlla che sia uno dei due
    avatar: ownerOf(state).look as BarPage['avatar'], bell: bellOf(state), ...(short > 0 && { toReorder: short }),
  }
}
