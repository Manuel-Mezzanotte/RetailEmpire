// Le pagine del tablet (docs/tecnica/formati.md, 6): un file per pagina. Guardano la partita e basta.
import type { PageBase, PageRequest } from '../../shared/pages'
import type { State } from '../state'
import { bar } from './bar'
import { build } from './build'
import { furniture } from './furniture'
import { owner } from './owner'

/** Una pagina, o `null` se la cosa di cui parla non c'è più. */
export type Page = (state: State, request: PageRequest) => PageBase | null
/** Le pagine costruite. Di una cosa che ha un id si chiede sempre `furniture`: quale scheda è lo dice la risposta. */
const PAGES: ReadonlyMap<string, Page> = new Map<string, Page>([['bar', bar], ['build', build], ['furniture', furniture], ['owner', owner]])

export function readPage(state: State, request: PageRequest): PageBase | null {
  const page = PAGES.get(request.page)
  if (!page) throw new Error(`pagine: «${request.page}» non c'è`)
  return page(state, request)
}
