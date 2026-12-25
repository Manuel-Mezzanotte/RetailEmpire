// Le pagine del tablet (docs/tecnica/formati.md, 6): un file per pagina. Guardano la partita e basta.
import type { PageBase, PageRequest } from '../../shared/pages'
import type { State } from '../state'

/** Una pagina, o `null` se la cosa di cui parla non c'è più. */
export type Page = (state: State, request: PageRequest) => PageBase | null
/** Le pagine costruite. La prima, quella della barra, arriva con il giro 1. */
const PAGES = new Map<string, Page>()

export function readPage(state: State, request: PageRequest): PageBase | null {
  const page = PAGES.get(request.page)
  if (!page) throw new Error(`pagine: «${request.page}» non c'è`)
  return page(state, request)
}
