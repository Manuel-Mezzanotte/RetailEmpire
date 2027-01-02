// Il livello (SC-29).
import { DAY, hours, minutes } from '../../../catalog'
import type { LevelPage, XpSource } from '../../../shared/pages/level'
import type { Examples } from './index'

const page = 'level'
/** Nella fase 1 l'esperienza arriva solo dagli scontrini (SV-01). */
const sources: readonly XpSource[] = [{ from: 'receipt', xp: 2 }, { from: 'firstPurchase', xp: 3 }]

export const level: Examples<LevelPage> = {
  /** Il livello 12 di SV-E1, che è quello della barra. */
  full: { page, at: 33 * DAY + hours(11) + minutes(24), level: 12, xp: 1_450, xpNeeded: 2_000, missing: 550, points: 4, sources },
  empty: { page, at: hours(7), level: 1, xp: 0, xpNeeded: 130, missing: 130, points: 0, sources },
}
