// «Assegna prodotto» (SC-61).
import { DAY, getFurniture, getGoods, hours, misfit } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { AssignPage } from '../../../shared/pages/assign'
import { holdsOf } from '../shop'
import type { Examples } from './index'
import { FOR_ORDER } from './order'

const page = 'assign', at = 2 * DAY + hours(10)

/** Che cosa ci può stare e che cosa no. `waiting`: i pezzi di ogni prodotto che aspetta un ripiano; quei prodotti vanno in cima. */
function sorted(id: CatalogId, shelves: readonly number[], waiting: Readonly<Record<CatalogId, number>> = {}): Pick<AssignPage, 'shelves' | 'choices' | 'unfit'> {
  // le buste in sala stanno solo alle casse, che non si assegnano: di loro qui non si parla, nemmeno in fondo (ME-112)
  const model = getFurniture(id), all = FOR_ORDER.map((product) => ({ product, why: misfit(model, getGoods(product)) })).filter(({ why }) => why?.code !== 'impossible')
  const choices = all.filter(({ why }) => why === null).map(({ product }) => ({ product, waiting: waiting[product] ?? 0, holds: shelves.length * holdsOf(model, product) }))
  return {
    shelves, choices: [...choices.filter((one) => one.waiting > 0), ...choices.filter((one) => one.waiting === 0)],
    unfit: all.flatMap(({ product, why }) => (why ? [{ product, why }] : [])),
  }
}

export const assign: Examples<AssignPage> = {
  /** Il ripiano del burro nel frigo di SC-60. Della pasta fresca ce ne sono dodici, e non hanno un ripiano. */
  full: { page, at, id: 9, model: 'fridge-double-door', number: 1, ...sorted('fridge-double-door', [8], { 'fresh-pasta': 12 }), label: 'butter', can: { free: null } },
  /** Uno scaffale appena montato: nessun cartellino, e niente che aspetti. */
  empty: { page, at, id: 71, model: 'wall-shelf-small', number: 2, ...sorted('wall-shelf-small', [1]), label: null, can: { free: { code: 'impossible' } } },
}
