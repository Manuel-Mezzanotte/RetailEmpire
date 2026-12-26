// Tutti i controlli del catalogo, nell'ordine dell'elenco in fondo a docs/CATALOGO.md, e come si fanno girare.
import type { Check } from './check'
import { format } from './checks/format'
import { furniture } from './checks/furniture'
import { page } from './checks/page'
import { phases } from './checks/phases'
import { capacity, products, supplies } from './checks/products'
import { roles, structure } from './checks/structure'
import { tree } from './checks/tree'
import type { Problem } from './problems'
import type { View } from './view'

export const CHECKS: readonly Check[] = [...format, ...furniture, ...capacity, ...products, ...supplies, ...roles, ...structure, ...tree, ...phases, ...page]

/** Ciò che un controllo trova. `null` se non può girare, perché i documenti non ci sono. */
export function run(check: Check, view: View): readonly Problem[] | null {
  try {
    if ('find' in check) return [...check.find(view)]
    return view.documents ? [...check.compare(view, view.documents, CHECKS)] : null
  } catch (error) {
    // capita se una voce che un controllo dà per certa non c'è più: è un problema del catalogo, e si dice come gli altri
    return [{ text: `il controllo si è fermato: ${error instanceof Error ? error.message : String(error)}` }]
  }
}
