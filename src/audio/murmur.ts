// Il brusio della gente (AS-112): conti puri. Si sente solo guardando da vicino un posto dove ce n'è tanta.
import { fromAbove, type CrowdName } from '../shared/sounds'

/** Con tante persone vicine non si sente ancora niente, e con tante è pieno. */
const NOBODY = 9, CROWDED = 40
/** Quanto cresce in fretta all'inizio: sotto 1, dieci persone si sentono già, pianissimo. */
const RISES = 0.4
/** In quanti secondi ci si abitua a chi arriva e a chi va: tre volte tanto per arrivarci quasi del tutto. */
const SETTLES = 0.8
/** Sotto questo non vale la pena di suonare. */
const FAINT = 0.02

/**
 * Quante persone si sentono, dopo `seconds` secondi con `people` persone vicine. Ci si arriva piano. *Perché:* chi entra e chi esce dal giro è uno alla
 * volta, e intorno a dieci il brusio andrebbe e verrebbe di continuo.
 */
export const feltAfter = (felt: number, people: number, seconds: number): number => felt + (people - felt) * (1 - Math.exp(-seconds / SETTLES))

/** Quanto suona ognuno dei due cicli, da 0 a 1: si passa dal primo al secondo senza che in mezzo si abbassi. */
export function murmurOf(felt: number, distance: number): Readonly<Record<CrowdName, number>> {
  const part = Math.min(1, Math.max(0, (felt - NOBODY) / (CROWDED - NOBODY))), loud = part ** RISES * fromAbove(distance), turn = part * Math.PI / 2
  return loud < FAINT ? { crowdFew: 0, crowdMany: 0 } : { crowdFew: loud * Math.cos(turn), crowdMany: loud * Math.sin(turn) }
}
