// «Costruisci»: l'elenco (SC-73, SC-74), e il preventivo di un arredo solo, per la sua pagina e per la barra della posa (SO-15, SC-75).
import { FURNITURE } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { PageRequest } from '../../shared/pages'
import type { BuildItem, BuildPage, Quote } from '../../shared/pages/build'
import { canBuy } from '../growth/open'
import { shortAfter } from '../money/advice'
import { tooPoor } from '../placement/furniture'
import { roomFor } from '../placement/rooms'
import { waitingFor } from '../plan/waiting'
import type { State } from '../state'

/** L'ordine del catalogo è quello dei suoi codici. */
const IN_ORDER: readonly FurnitureModel[] = [...FURNITURE].sort((a, b) => Number(a.code) - Number(b.code))

export function build(state: State, { of }: PageRequest): BuildPage | null {
  const page = 'build', at = state.now
  if (of === undefined) return { page, at, quote: null, items: IN_ORDER.filter(({ id }) => canBuy(state, id)).map((model) => itemOf(model, state.money.balance)) }
  const model = IN_ORDER.find(({ id }) => id === of)
  return model && canBuy(state, model.id) ? { page, at, items: [], quote: quoteOf(state, model) } : null
}

const itemOf = ({ id, price }: FurnitureModel, balance: Cents): BuildItem => ({ model: id, price, can: { buy: tooPoor(price, balance) } })

function quoteOf(state: State, model: FurnitureModel): Quote {
  const { balance } = state.money, { id, price } = model
  const afterOf = (count: number): Cents | null => (balance < count * price ? null : balance - count * price)
  const after = afterOf(1)
  return { ...itemOf(model, balance), after, afterTwo: afterOf(2), ...waitingFor(id), goes: goesTo(id), short: after === null ? null : shortAfter(state, { furniture: id }, after) }
}
/** Prima di avere un posto conta il piano terra (CO-45). */
const goesTo = (id: CatalogId): Quote['goes'] => roomFor(id, 0)
