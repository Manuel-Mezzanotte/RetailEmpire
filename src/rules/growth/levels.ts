// L'esperienza e i livelli (capitolo 7).
import { LAST_LEVEL, LEVEL_XP } from '../../catalog'

/** Quanti XP servono per passare al livello dopo; `null` all'ultimo (SV-05). */
export function xpForNext(level: number): number | null {
  const { first, steepUntil, steep, gentle } = LEVEL_XP
  if (level >= LAST_LEVEL) return null
  return first + (Math.min(level, steepUntil) - 1) * steep + Math.max(0, level - steepUntil) * gentle
}
