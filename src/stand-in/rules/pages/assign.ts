// «Assegna prodotto» (SC-61).
import { DAY, getFurniture, getGoods, hours, misfit } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { AssignPage, Suitable } from '../../../shared/pages/assign'
import type { Reason } from '../../../shared/reasons'
import { whyNotAssign } from '../commands'
import { OWNER, holdsOf, isRack, labelOf, type FakeShop, type Piece } from '../shop'
import { everywhere } from '../stores'
import type { FakePage } from './index'
import { FOR_ORDER } from './order'

const page = 'assign', at = 2 * DAY + hours(10)

type Waiting = Pick<Suitable, 'waiting' | 'arriving'>
const NOTHING: Waiting = { waiting: 0, arriving: 0 }
interface About { readonly why?: (product: CatalogId) => Reason | null; readonly waiting?: (product: CatalogId) => Waiting }
/** Che cosa ci può stare e che cosa no. `waiting`: i pezzi di un prodotto che aspetta un ripiano, anche in arrivo; quei prodotti vanno in cima. */
function sorted(id: CatalogId, shelves: readonly number[], { why = (product) => misfit(getFurniture(id), getGoods(product)), waiting = () => NOTHING }: About = {}): Pick<AssignPage, 'shelves' | 'choices' | 'unfit'> {
  // le buste in sala stanno solo alle casse, che non si assegnano: di loro qui non si parla, nemmeno in fondo (ME-112)
  const all = FOR_ORDER.map((product) => ({ product, why: why(product) })).filter((one) => one.why?.code !== 'impossible')
  const choices = all.filter((one) => one.why === null).map(({ product }) => ({ product, ...waiting(product), holds: shelves.length * holdsOf(getFurniture(id), product) }))
  const isWaiting = (one: Waiting): boolean => one.waiting + one.arriving > 0
  return {
    shelves, choices: [...choices.filter(isWaiting), ...choices.filter((one) => !isWaiting(one))],
    unfit: all.flatMap((one) => (one.why ? [{ product: one.product, why: one.why }] : [])),
  }
}
/** I pezzi di un prodotto senza un ripiano; per un modulo, senza un modulo suo: quelli che il negozio ha già, e quelli in arrivo. */
function waitingFor(shop: FakeShop, { look }: Piece): (product: CatalogId) => Waiting {
  const where = everywhere(shop), modules = [...shop.pieces.values()].filter((other) => isRack(other.look.model)).flatMap((other) => other.look.shelves)
  const placed = new Set(isRack(look.model) ? modules.map(labelOf) : shop.shelves(OWNER).map(({ label }) => label))
  return (product) => {
    const { dock, stockroom, carried, coming } = where(product)
    return placed.has(product) ? NOTHING : { waiting: dock + stockroom + carried, arriving: coming }
  }
}

const WITHOUT_SHELF: Readonly<Record<CatalogId, Waiting>> = { ricotta: { waiting: 0, arriving: 12 }, 'fresh-pasta': { waiting: 12, arriving: 12 } }

export const assign: FakePage<AssignPage> = {
  /** Il ripiano del burro nel frigo di SC-60. Della pasta fresca ce ne sono dodici, altri dodici arrivano, e non hanno un ripiano; la ricotta è solo in arrivo. */
  full: {
    page, at, id: 9, model: 'fridge-double-door', number: 1, ...sorted('fridge-double-door', [8], { waiting: (product) => WITHOUT_SHELF[product] ?? NOTHING }), label: 'butter', can: { free: null },
  },
  /** Uno scaffale appena montato: nessun cartellino, e niente che aspetti. */
  empty: { page, at, id: 71, model: 'wall-shelf-small', number: 2, ...sorted('wall-shelf-small', [1]), label: null, can: { free: { code: 'impossible' } } },

  read(shop, { of, shelves = [] }) {
    const piece = shop.byId(of)
    if (piece?.look.state !== 'ready') return null
    const { id, model, number } = piece.look, chosen = shelves.filter((shelf) => piece.look.shelves[shelf - 1]), labels = [...new Set(chosen.map((shelf) => labelOf(piece.look.shelves[shelf - 1])))]
    return {
      page, at: shop.now, id, model, number, ...sorted(model, chosen, { why: (product) => whyNotAssign(shop, piece, chosen, product), waiting: waitingFor(shop, piece) }),
      label: labels.length === 1 ? labels[0] : null, can: { free: labels.some((label) => label !== null) ? whyNotAssign(shop, piece, chosen, null) : { code: 'impossible' } },
    }
  },
}
