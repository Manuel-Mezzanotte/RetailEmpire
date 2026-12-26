// L'esperienza e i livelli (capitolo 7).
import { LAST_LEVEL, LEVEL_POINTS, LEVEL_XP, XP_FROM } from '../../catalog'
import type { State } from '../state'

/** Quanti XP servono per passare al livello dopo; `null` all'ultimo (SV-05). */
export function xpForNext(level: number): number | null {
  const { first, steepUntil, steep, gentle } = LEVEL_XP
  if (level >= LAST_LEVEL) return null
  return first + (Math.min(level, steepUntil) - 1) * steep + Math.max(0, level - steepUntil) * gentle
}
/** I punti sviluppo che si ricevono arrivando a un livello: un premio solo, il più alto (SV-06). */
export const pointsFor = (level: number): number => LEVEL_POINTS.find(({ every }) => level % every === 0)!.points

/** È successa una cosa che dà esperienza (SV-01). Quella in più passa al livello dopo, e se si salgono due livelli arrivano due premi (SV-08). */
export function earn({ growth }: State, from: keyof typeof XP_FROM): void {
  growth.xp += XP_FROM[from]
  for (let needed = xpForNext(growth.level); needed !== null && growth.xp >= needed; needed = xpForNext(growth.level)) {
    growth.xp -= needed
    growth.level++
    growth.points += pointsFor(growth.level)
  }
}
