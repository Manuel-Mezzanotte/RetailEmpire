// «Costruisci»: l'elenco (SC-73, SC-74), con i pezzi di muro, che servono anche alla barra in basso (decisione 68); e il preventivo di un
// arredo solo, per la sua pagina e per la barra della posa (SO-15, SC-75).
import { FURNITURE, getStructure } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { PageRequest } from '../../shared/pages'
import type { BuildItem, BuildPage, Quote, WallItem, WallQuote } from '../../shared/pages/build'
import { canBuy } from '../growth/open'
import { shortAfter } from '../money/advice'
import { tooPoor } from '../placement/furniture'
import { roomFor } from '../placement/rooms'
import { INNER, OUTER, bestTrade } from '../placement/wall'
import { planOf } from '../plan/plan'
import { waitingFor } from '../plan/waiting'
import type { State } from '../state'
import { lotsFor } from './lots'

/** I pezzi di muro, nell'ordine di CO-127: prima quelli dei muri esterni. */
const PIECES: readonly CatalogId[] = [...OUTER, ...INNER], CELL: CatalogId = 'structure-floor'
/** L'ordine del catalogo è quello dei suoi codici. */
const IN_ORDER: readonly FurnitureModel[] = [...FURNITURE].sort((a, b) => Number(a.code) - Number(b.code))

export function build(state: State, { of }: PageRequest): BuildPage | null {
  const page = 'build', at = state.now
  if (of === undefined) {
    const items = IN_ORDER.filter(({ id }) => canBuy(state, id)).map((model) => itemOf(model, state.money.balance))
    const walls = PIECES.filter((piece) => canBuy(state, piece)).map((piece) => wallItemOf(state, piece)), cell = getStructure(CELL).price
    return { page, at, items, walls, quote: null, wall: null, grow: { cell, can: { grow: tooPoor(cell, state.money.balance) } }, lots: lotsFor(state).length }
  }
  const piece = PIECES.find((id) => id === of)
  if (piece && canBuy(state, piece)) return { page, at, items: [], walls: [], quote: null, wall: wallQuoteOf(state, piece) }
  const model = IN_ORDER.find(({ id }) => id === of)
  return model && canBuy(state, model.id) ? { page, at, items: [], walls: [], quote: quoteOf(state, model), wall: null } : null
}

const itemOf = ({ id, price }: FurnitureModel, balance: Cents): BuildItem => ({ model: id, price, can: { buy: tooPoor(price, balance) } })

/** Con pochi soldi conta anche ciò che torna: basta poterlo mettere al posto di un muro che c'è (SO-14). Se quello che si copre basta, prima del clic lo dice la sagoma (CO-128). */
function wallItemOf(state: State, piece: CatalogId): WallItem {
  const { balance } = state.money, { price } = getStructure(piece)
  return { piece, price, where: OUTER.includes(piece) ? 'outer' : 'inner', can: { buy: tooPoor(price, balance) && tooPoor(price - bestTrade(planOf(state), piece), balance) } }
}
function wallQuoteOf(state: State, piece: CatalogId): WallQuote {
  const { balance } = state.money, item = wallItemOf(state, piece), after = leftAfter(balance, item.price)
  // un muro pieno non è un acquisto: è gratis, e non toglie i soldi a niente
  return { ...item, after, short: after === null || item.price === 0 ? null : shortAfter(state, { goods: [] }, after) }
}
const leftAfter = (balance: Cents, price: Cents): Cents | null => (balance < price ? null : balance - price)

function quoteOf(state: State, model: FurnitureModel): Quote {
  const { balance } = state.money, { id, price } = model, after = leftAfter(balance, price)
  return { ...itemOf(model, balance), after, ...waitingFor(id), goes: goesTo(id), short: after === null ? null : shortAfter(state, { furniture: id }, after) }
}
/** Prima di avere un posto conta il piano terra (CO-45). */
const goesTo = (id: CatalogId): Quote['goes'] => roomFor(id, 0)
