// Il livello (SC-29): quanti XP mancano, e da dove arrivano. È la finestrella che scende dalla barra in alto.
import { XP_FROM } from '../../catalog'
import type { LevelPage } from '../../shared/pages/level'
import { xpForNext } from '../growth/levels'
import type { State } from '../state'

export function level(state: State): LevelPage {
  const { level: reached, xp, points } = state.growth, xpNeeded = xpForNext(reached)
  return {
    page: 'level', at: state.now, level: reached, xp, xpNeeded, missing: xpNeeded === null ? null : xpNeeded - xp, points,
    sources: [{ from: 'receipt', xp: XP_FROM.receipt }, { from: 'firstPurchase', xp: XP_FROM.firstPurchase }],
  }
}
