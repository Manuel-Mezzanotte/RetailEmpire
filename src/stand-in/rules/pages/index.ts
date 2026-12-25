// Le pagine del tablet nelle regole finte, ognuna con un esempio pieno e uno vuoto. Chi apre un giro aggiunge qui le sue: un file per
// pagina, come in src/shared/pages/. Gli esempi restano per sempre (docs/TECNICA.md, 11).
import { getFurniture } from '../../../catalog'
import type { PageBase, PageRequest } from '../../../shared/pages'
import { MADE_BY, type FakeShop } from '../shop'
import { bar } from './bar'
import { build, quote } from './build'
import { furniture, modules } from './furniture'
import { parcel } from './parcel'

export type Example = 'full' | 'empty'
export interface FakePage<Page extends PageBase = PageBase> extends Readonly<Record<Example, Page>> {
  /** La pagina com'è adesso nel negozio finto. `null` se la cosa di cui parla non c'è più. */
  read(shop: FakeShop, request: PageRequest): Page | null
}

/** Una voce per ogni aspetto che una pagina può avere: `quote` è `build` con in mano un arredo, `modules` è `furniture` di un arredo da deposito. */
export const PAGES = { bar, build, quote, furniture, modules, parcel } as const satisfies Readonly<Record<string, FakePage>>

/** Quale delle voci qui sopra risponde a una domanda. */
function aspectOf(shop: FakeShop, { page, of }: PageRequest): string {
  if (page === 'build') return of === undefined ? 'build' : 'quote'
  if (page !== 'furniture') return page
  const look = shop.byId(of)
  if (!look) return 'furniture'
  return look.state !== 'ready' ? 'parcel' : getFurniture(look.model).category === 'stockroom' ? 'modules' : 'furniture'
}

export function readPage(shop: FakeShop, request: PageRequest, example: Example | null = null): PageBase | null {
  const page: FakePage | undefined = (PAGES as Readonly<Record<string, FakePage>>)[aspectOf(shop, request)]
  if (!page) throw new Error(`${MADE_BY}: la pagina «${request.page}» non c’è ancora, si aggiunge in src/stand-in/rules/pages`)
  return example ? page[example] : page.read(shop, request)
}
