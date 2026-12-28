// Che cosa si vede del manuale: gli argomenti, le domande di uno, ciò che trova la ricerca (SC-157, SC-09). Senza React.
import type { ManualEntry } from '@/text'
import { isSearch, sounds } from '../tablet/search'

/** L'unica voce con dieci righe (SC-175): da qui si comincia, ed è la prima che si apre (SC-157). */
export const FIRST_STEPS = 'first-steps'
const NOWHERE = -1

/** Gli argomenti a sinistra, nell'ordine delle voci: uno c'è quando ha almeno una voce (SC-159). `first`: la sua prima voce, che si apre cliccandolo. */
export function sectionsOf(entries: readonly ManualEntry[]): readonly { readonly name: string; readonly first: string }[] {
  return entries.filter(({ section }, at) => entries.findIndex((one) => one.section === section) === at).map(({ section, id }) => ({ name: section, first: id }))
}

/**
 * Le domande fra cui si sceglie: quelle dell'argomento della voce aperta, o, cercando, quelle in cui c'è quella parola. Prima chi ce l'ha nella
 * domanda o nell'argomento, poi chi ce l'ha in una riga. «Primi passi» nomina un po' tutto: viene sempre per ultima (SC-09).
 */
export function listed(entries: readonly ManualEntry[], open: ManualEntry, search: string): readonly ManualEntry[] {
  if (!isSearch(search)) return entries.filter(({ section }) => section === open.section)
  const rank = ({ id, question, section, lines }: ManualEntry): number => {
    const asks = sounds(search, question, section)
    if (!asks && !lines.some(({ text, where = '' }) => sounds(search, text, where))) return NOWHERE
    return id === FIRST_STEPS ? 2 : asks ? 0 : 1
  }
  return [0, 1, 2].flatMap((wanted) => entries.filter((entry) => rank(entry) === wanted))
}
