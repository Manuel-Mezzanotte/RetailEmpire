// Gli avvisi come li leggono la campana e la sua finestrella (SC-124, SC-127): quanto sono gravi, dove porta un clic, in che ordine stanno.
import { FRESH_NOTICE, MINUTE, PAPER_BAGS } from '../../catalog'
import { cellFrom, type CatalogId, type Cell, type Id } from '../../shared/basics'
import type { GoTo, Notice, NoticeLevel } from '../../shared/notices'
import type { Bell } from '../../shared/pages/bar'
import type { CauseTotal, NoOrderState, NoticeState, RemedyState, State } from '../state'
import { isOpen, levelOf, nextStep } from './notices'
import { displaysOf } from './troubles'

const LEVELS: readonly NoticeLevel[] = ['urgent', 'warning', 'info']

/** Quelli da sistemare o da leggere; con `week` anche quelli finiti negli ultimi sette giorni. I più gravi per primi, poi i più recenti (SC-124). */
export const noticesOf = (state: State, week = false): readonly Notice[] => state.notices.filter((notice) => week || isOpen(notice))
  .map((notice) => shown(state, notice))
  .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || b.since - a.since || b.id - a.id)
const shown = (state: State, notice: NoticeState): Notice => ({ ...notice, level: levelOf(notice), data: dataOf(notice), goTo: wayTo(state, notice) })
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
    case 'checkout.bags': return notice.data.then === 'serve' ? toPiece(state, notice.data.other.id) : whereToGet(state, notice.data.then, PAPER_BAGS) ?? toPiece(state, notice.about)
    case 'product.missing': return whereToGet(state, notice.data.then, notice.about) ?? toMissing(state, notice.about)
    case 'shop.nothingToSell': {
      const [first] = displaysOf(state)
      return first ? { furniture: first.id } : { page: { page: 'build' } }
    }
    case 'stockroom.full': case 'truck.holding': return toDock(state)
    case 'checkout.unserved': case 'parcel.arrived': case 'furniture.ready': return toPiece(state, notice.about)
    case 'delivery.arrived': return { page: { page: 'stockroom' } }
    case 'day.closed': return { page: { page: 'account', of: notice.data.day } }
    // alle «Rinunce» quando ci sarà quella pagina: intanto al prodotto che cercavano di più, da cui si ordina (SC-210)
    case 'customers.foundNothing': return toGoods(notice.data.product)
  }
}
/** Se della merce non c'è da occuparsi dove manca: è da ordinare, o aspetta che allo scarico si faccia posto. */
function whereToGet(state: State, then: (RemedyState | NoOrderState)['then'], product: CatalogId): GoTo | null {
  if (then === 'order' || then === 'tooPoor') return toGoods(product)
  return then === 'aboard' || then === 'makeRoom' ? toDock(state) : null
}
/** La sua scheda, dove c'è «Ordina» (SC-160). */
export const toGoods = (product: CatalogId): GoTo => ({ page: { page: 'product', of: product } })
/** Dove manca: il suo ripiano in sala, o la sua scheda se non ne ha uno. */
const toMissing = (state: State, product: CatalogId): GoTo => toShelf(state, product) ?? toGoods(product)
/** Il «Portami lì» di una causa (CL-98): per ciò che mancava dove porta anche il suo avviso; per un prezzo a «Prezzi», già su quel prodotto (SC-161). */
export const toCause = (state: State, { cause, product }: Pick<CauseTotal, 'cause' | 'product'>): GoTo => (cause === 'missing' ? toMissing(state, product) : { page: { page: 'prices', of: product } })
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
