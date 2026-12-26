// Gli avvisi come li leggono la campana e la sua finestrella (SC-124, SC-127): quanto sono gravi, dove porta un clic, in che ordine stanno.
import { FRESH_NOTICE, MINUTE, PAPER_BAGS } from '../../catalog'
import { cellFrom, type CatalogId, type Cell, type Id } from '../../shared/basics'
import type { GoTo, Notice, NoticeLevel } from '../../shared/notices'
import type { Bell } from '../../shared/pages/bar'
import type { NoticeCode, NoticeState, RemedyState, State } from '../state'
import { isOpen, nextStep } from './notices'
import { displaysOf } from './troubles'

const LEVELS: readonly NoticeLevel[] = ['urgent', 'warning', 'info']
const LEVEL: { readonly [Code in NoticeCode]: NoticeLevel } = {
  'checkout.unserved': 'warning', 'checkout.bags': 'warning', 'shop.nothingToSell': 'warning', 'product.missing': 'warning', 'stockroom.full': 'warning', 'truck.holding': 'warning',
  'parcel.arrived': 'info', 'furniture.ready': 'info', 'delivery.arrived': 'info', 'day.closed': 'info',
}

/** Quelli da sistemare o da leggere; con `week` anche quelli finiti negli ultimi sette giorni. I più gravi per primi, poi i più recenti (SC-124). */
export const noticesOf = (state: State, week = false): readonly Notice[] => state.notices.filter((notice) => week || isOpen(notice))
  .map((notice) => shown(state, notice))
  .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || b.since - a.since || b.id - a.id)
const shown = (state: State, notice: NoticeState): Notice => ({ ...notice, level: LEVEL[notice.code], data: dataOf(notice), goTo: wayTo(state, notice) })
function dataOf(notice: NoticeState): Notice['data'] {
  const then = notice.code === 'furniture.ready' ? nextStep(notice.data.furniture.model) : undefined
  return then ? { ...notice.data, then } : notice.data
}

/** La campana. I cinque minuti si contano dall'inizio di quello che si legge: così la barra cambia una volta sola, insieme all'ora. */
export function bellOf(state: State): Bell {
  const open = noticesOf(state), unread = open.filter(({ read }) => !read), minute = state.now - (state.now % MINUTE)
  return {
    unread: unread.length, worst: open.length > 0 ? open[0].level : null,
    fresh: unread.filter(({ level, since }) => level !== 'info' && since + FRESH_NOTICE > minute),
  }
}

/** Dove porta un clic. Uno finito può non portare più da nessuna parte, se l'arredo non c'è più. */
function wayTo(state: State, notice: NoticeState): GoTo {
  switch (notice.code) {
    case 'checkout.bags': return whereToGet(state, notice.data, PAPER_BAGS) ?? toPiece(state, notice.about)
    case 'product.missing': return whereToGet(state, notice.data, notice.about) ?? toMissing(state, notice.about)
    case 'shop.nothingToSell': {
      const [first] = displaysOf(state)
      return first ? { furniture: first.id } : { page: { page: 'build' } }
    }
    case 'stockroom.full': case 'truck.holding': return toDock(state)
    case 'checkout.unserved': case 'parcel.arrived': case 'furniture.ready': return toPiece(state, notice.about)
    case 'delivery.arrived': return { page: { page: 'stockroom' } }
    case 'day.closed': return { page: { page: 'account', of: notice.data.day } }
  }
}
/** Se della merce non c'è da occuparsi dove manca: è da ordinare, o aspetta sul camion che allo scarico si faccia posto. */
const whereToGet = (state: State, { then }: RemedyState, product: CatalogId): GoTo | null => (then === 'order' ? toGoods(product) : then === 'aboard' ? toDock(state) : null)
/** La sua scheda, dove c'è «Ordina» (SC-160). */
export const toGoods = (product: CatalogId): GoTo => ({ page: { page: 'product', of: product } })
/** Dove manca: il suo ripiano in sala, o la sua scheda se non ne ha uno. È anche il «Portami lì» del conto di un giorno (CL-98). */
export const toMissing = (state: State, product: CatalogId): GoTo => toShelf(state, product) ?? toGoods(product)
const toDock = ({ plan }: State): GoTo => ({ cell: middleOf(plan.crates), page: { page: 'dock' } })
const toPiece = ({ furniture }: State, id: Id): GoTo => (furniture.some((piece) => piece.id === id) ? { furniture: id } : {})
/** Il primo arredo in sala con un ripiano di quel prodotto; `null` se intanto non ce n'è più uno. */
function toShelf(state: State, product: CatalogId): GoTo | null {
  const piece = displaysOf(state).find(({ shelves }) => shelves.some(({ label }) => label === product))
  return piece ? { furniture: piece.id } : null
}
function middleOf(cells: readonly number[]): Cell {
  const all = cells.map(cellFrom), middle = (pick: (cell: Cell) => number): number => Math.floor(all.reduce((sum, cell) => sum + pick(cell), 0) / all.length)
  return { col: middle(({ col }) => col), row: middle(({ row }) => row), floor: all[0].floor }
}
