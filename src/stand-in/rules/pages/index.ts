// Le pagine del tablet nelle regole finte: un file per pagina, come in src/shared/pages/, ognuno con un esempio pieno e uno vuoto.
// Chi apre un giro aggiunge qui le pagine di quel giro. Gli esempi restano per sempre (docs/TECNICA.md, 11).
import type { PageBase, PageRequest } from '../../../shared/pages'
import { MADE_BY, type FakeShop } from '../shop'
import { furniture } from './furniture'

export type Example = 'full' | 'empty'
export interface FakePage<Page extends PageBase = PageBase> extends Readonly<Record<Example, Page>> {
  /** La pagina com'è adesso nel negozio finto. `null` se la cosa di cui parla non c'è più. */
  read(shop: FakeShop, request: PageRequest): Page | null
}

/** Con il nome che ha in `PageRequest`. */
export const PAGES = { furniture } as const satisfies Readonly<Record<string, FakePage>>

export function readPage(shop: FakeShop, request: PageRequest, example: Example | null = null): PageBase | null {
  const page: FakePage | undefined = (PAGES as Readonly<Record<string, FakePage>>)[request.page]
  if (!page) throw new Error(`${MADE_BY}: la pagina «${request.page}» non c’è ancora, si aggiunge in src/stand-in/rules/pages`)
  return example ? page[example] : page.read(shop, request)
}
