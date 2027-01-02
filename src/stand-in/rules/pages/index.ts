// Le pagine del tablet nelle regole finte, ognuna con un esempio pieno e uno vuoto. Chi apre un giro aggiunge qui le sue: un file per
// pagina, come in src/shared/pages/. Gli esempi restano per sempre (docs/TECNICA.md, 11).
import { getFurniture } from '../../../catalog'
import type { Edge } from '../../../shared/basics'
import type { PageBase, PageRequest } from '../../../shared/pages'
import { MADE_BY, type FakeShop } from '../shop'
import { account } from './account'
import { assign } from './assign'
import { bar } from './bar'
import { build, everyPiece, isWall, quote, wallQuote } from './build'
import { cart } from './cart'
import { checkout } from './checkout'
import { customer } from './customer'
import { dock } from './dock'
import { furniture, modules } from './furniture'
import { ledger } from './ledger'
import { level } from './level'
import { lots } from './lots'
import { notices } from './notices'
import { opening } from './opening'
import { everyProduct, order } from './order'
import { orders } from './orders'
import { owner } from './owner'
import { parcel } from './parcel'
import { prices } from './prices'
import { product } from './product'
import { replace } from './replace'
import { room, rooms } from './rooms'
import { sale } from './sale'
import { sign } from './sign'
import { skipped } from './skipped'
import { stockroom } from './stockroom'
import { tasks } from './tasks'
import { truck } from './truck'
import { innerWall, wall } from './wall'
import { INNER } from './walls'

export type Example = 'full' | 'empty'
/**
 * Che cosa si può far dire alle pagine, invece del negozio com'è. `later`: in «Costruisci» e in «Ordina» c'è tutto il catalogo, come alla
 * fine; `broken`: pagine con dentro cose senza nome, tranne la barra, che fermano chi prova a mostrarle (SC-193).
 */
export type Show = Example | 'later' | 'broken'
export type Examples<Page extends PageBase = PageBase> = Readonly<Record<Example, Page>>
export interface FakePage<Page extends PageBase = PageBase> extends Examples<Page> {
  /** La pagina com'è adesso nel negozio finto. `null` se la cosa di cui parla non c'è più. */
  read(shop: FakeShop, request: PageRequest): Page | null
}

/** Una voce per ogni aspetto che una pagina può avere: `quote` è `build` con in mano un arredo, `wallQuote` con in mano un pezzo di muro; `modules` e `checkout` sono `furniture` di un arredo da deposito e di una cassa; `innerWall`, fra gli esempi, è `wall` di un pezzo che sta dentro. */
export const PAGES = {
  bar, build, quote, wallQuote, furniture, modules, checkout, parcel, order, cart, orders, stockroom, product, assign, sale, notices, dock, truck, owner, customer, opening, skipped, tasks, lots, rooms, room, replace,
} as const satisfies Readonly<Record<string, FakePage>>
/** Quelle che hanno solo gli esempi, e rispondono sempre con quello pieno: non seguono il negozio finto. Quando una impara a farlo, con `read`, passa in `PAGES`. */
export const EXAMPLES = { prices, account, ledger, level, wall, innerWall, sign } as const satisfies Readonly<Record<string, Examples>>

/** Quale delle voci qui sopra risponde a una domanda. */
function aspectOf(shop: FakeShop, { page, of }: PageRequest): string {
  if (page === 'build') return of === undefined ? 'build' : isWall(of) ? 'wallQuote' : 'quote'
  if (page === 'wall') return typeof of === 'object' && INNER.includes(pieceAt(shop, of) ?? '') ? 'innerWall' : 'wall'
  if (page !== 'furniture') return page
  const look = shop.byId(of)?.look
  if (!look) return 'furniture'
  if (look.state !== 'ready') return 'parcel'
  const { category } = getFurniture(look.model)
  return category === 'stockroom' ? 'modules' : category === 'checkouts' ? 'checkout' : 'furniture'
}

/** Che pezzo di muro comincia lì. */
const pieceAt = ({ structure: { edges } }: FakeShop, { col, row, floor, side }: Edge): string | undefined =>
  edges.find(({ edge }) => edge.col === col && edge.row === row && edge.floor === floor && edge.side === side)?.piece

export function readPage(shop: FakeShop, request: PageRequest, show: Show | null = null): PageBase | null {
  const aspect = aspectOf(shop, request), page: FakePage | undefined = (PAGES as Readonly<Record<string, FakePage>>)[aspect]
  const examples: Examples | undefined = page ?? (EXAMPLES as Readonly<Record<string, Examples>>)[aspect]
  if (examples && (show === 'full' || show === 'empty')) return examples[show]
  if (show === 'broken' && aspect !== 'bar') return { page: request.page, at: shop.now, items: [{}] } as PageBase
  if (show === 'later' && aspect === 'build') return everyPiece(shop)
  if (show === 'later' && aspect === 'order') return everyProduct(shop)
  if (!page && examples) return examples.full
  if (!page) throw new Error(`${MADE_BY}: la pagina «${request.page}» non c’è ancora, si aggiunge in src/stand-in/rules/pages`)
  return page.read(shop, request)
}
