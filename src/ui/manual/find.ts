// Che cosa si vede del manuale: gli argomenti, le domande di uno, ciò che trova la ricerca (SC-157, SC-09). Senza React.
import type { ManualEntry } from '@/text'
import { isSearch, sounds } from '../tablet/search'

/** Gli argomenti a sinistra, nell'ordine delle voci: uno c'è quando ha almeno una voce (SC-159). `first`: la sua prima voce, che si apre cliccandolo. */
export function sectionsOf(entries: readonly ManualEntry[]): readonly { readonly name: string; readonly first: string }[] {
  return entries.filter(({ section }, at) => entries.findIndex((one) => one.section === section) === at).map(({ section, id }) => ({ name: section, first: id }))
}

/** Le domande fra cui si sceglie: quelle dell'argomento della voce aperta, o, cercando, quelle in cui c'è quella parola: nella domanda, nell'argomento o in una riga. */
export function listed(entries: readonly ManualEntry[], open: ManualEntry, search: string): readonly ManualEntry[] {
  if (!isSearch(search)) return entries.filter(({ section }) => section === open.section)
  return entries.filter(({ question, section, lines }) => sounds(search, question, section) || lines.some(({ text, where = '' }) => sounds(search, text, where)))
}
