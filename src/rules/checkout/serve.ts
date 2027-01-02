// «Servi» (PA-33…35, CL-86, CL-92, CL-159, CL-160): si va dietro la cassa e ci si resta, un cliente dopo l'altro, finché non arriva un
// altro incarico. Uno scontrino è un gesto solo di chi serve: passa i pezzi, il cliente paga, e tutto cambia insieme alla fine.
import { BAG_HOLDS, PAPER_BAGS, PAYING, SCAN } from '../../catalog'
import type { Id, Time } from '../../shared/basics'
import { beside } from '../beside'
import { hasBought } from '../customers/memory'
import { basketOf, goHome, visitOf } from '../customers/visit'
import { moveUnits } from '../goods/move'
import { sumOf } from '../goods/parts'
import { earn } from '../growth/levels'
import { pay } from '../money/pay'
import { bagsIn } from '../notices/troubles'
import { cellsToUse, facingTo } from '../plan/access'
import { isCheckout } from '../plan/kinds'
import { named } from '../plan/names'
import { planOf } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import { findById, getById, type FurnitureState, type InLine, type PersonState, type Scanning, type State } from '../state'
import { job } from '../tasks/job'
import { tell } from '../view/news'
import { walkersOf } from '../walk/walk'
import { isInPlace, isServed, leaveLine } from './line'

export const serve = job<'serve'>({
  check(state, person, { station }) {
    const piece = findById(state.furniture, station)
    if (!piece) return { code: 'gone' }
    if (!isCheckout(piece.model)) return { code: 'impossible' }
    if (piece.state !== 'ready') return { code: 'notReady', furniture: named(piece) }
    return cellFor(state, person, piece) === null ? { code: 'walk.noWay' } : null
  },
  toFill: () => [],
  carrying: null,
  /** Senza clienti o senza buste resta lì e aspetta (CL-160). Quando il negozio ha chiuso e si è svuotato lo toglie `endServing` (PA-34). */
  next(state, person, { station }) {
    const piece = findById(state.furniture, station)
    if (piece?.state !== 'ready') return null
    const cell = cellFor(state, person, piece)
    if (cell === null) return null
    if (cell !== person.cell) return { go: cell }
    const facing = facingTo(piece, cell), customer = nextToPay(state, piece)
    return customer ? { gesture: { kind: 'scan', checkout: station, customer: customer.id }, facing, lasts: scanningOf(customer) + PAYING } : { wait: facing }
  },
  own: ({ station }) => ({ kind: 'serve', station }),
})

/** Il suo posto, dietro la cassa; `null` se non ci si arriva. */
function cellFor(state: State, person: PersonState, piece: FurnitureState): number | null {
  const plan = planOf(state), walkers = walkersOf(person)
  return arrivalFrom(roadsTo(plan, cellsToUse(plan, piece, walkers), walkers), person.cell, person.heading)
}
/** Il primo della fila, se è già davanti alla cassa. Senza una busta non comincia nessuno (CL-160). */
function nextToPay(state: State, piece: FurnitureState): PersonState | null {
  const first = state.lines.find(({ checkout }) => checkout === piece.id)?.people[0], person = first && findById(state.people, first.who)
  return person && bagsIn(piece) > 0 && isInPlace(state, person) ? person : null
}

/** Quanto ci vuole a passare la sua spesa: un tanto a pezzo, ma mai meno di un minimo (CL-86). Poi paga. */
export const scanningOf = (customer: PersonState): Time => Math.max(SCAN.least, SCAN.each * sumOf(basketOf(customer)))
/** Il primo della fila a cui non stanno ancora passando la spesa. */
export const nextAt = (state: State, checkout: Id): InLine | undefined =>
  state.lines.find((line) => line.checkout === checkout)?.people.find(({ who }) => !state.people.some(({ gesture }) => gesture?.kind === 'scan' && gesture.customer === who))
/** C'è chi aspetta, e nessuno serve lì o ci sta andando. Senza buste non conta: anche con qualcuno al suo posto non servirebbe nessuno (CL-160). */
export const isUnserved = (state: State, piece: FurnitureState): boolean =>
  piece.state === 'ready' && isCheckout(piece.model) && bagsIn(piece) > 0 && !isServed(state, piece) && nextAt(state, piece.id) !== undefined
/** Chi sta passando la sua spesa; `undefined` se non tocca ancora a lui. */
export const cashierOf = (state: State, { id }: PersonState): PersonState | undefined => state.people.find(({ gesture }) => gesture?.kind === 'scan' && gesture.customer === id)

/**
 * Il cliente ha pagato (CL-92): in un momento solo la merce esce con le buste della cassa, i soldi entrano, arriva l'esperienza, e lui se ne
 * va. Una busta ogni dieci pezzi; se ne restano meno bastano quelle (CL-159).
 */
export function closeReceipt(state: State, cashier: PersonState, { checkout, customer: id }: Scanning): void {
  const customer = getById(state.people, id, 'il cliente'), piece = getById(state.furniture, checkout, 'la cassa'), lines = basketOf(customer)
  const bags = Math.min(Math.ceil(sumOf(lines) / BAG_HOLDS), bagsIn(piece))
  for (const { product, units } of lines) moveUnits(state, { product, units, from: { at: 'withCustomer', person: id }, to: { at: 'sold' } })
  if (bags > 0) moveUnits(state, { product: PAPER_BAGS, units: bags, from: { at: 'onShelf', furniture: checkout, shelf: 1 }, to: { at: 'sold' }, by: cashier.id })
  pay(state, { kind: 'sale', about: checkout, lines, bags })
  earn(state, 'receipt')
  tell(state, { is: 'receipt', at: state.now, checkout: beside(state).furniture.of(checkout), total: totalOf(state) })
  const { group, party } = visitOf(customer)
  if (party) {
    party.paid = state.now
    // il ricordo si scrive quando esce: se non ha ancora speso niente, questo è il suo primo acquisto. Un passante della fase 1 non è di un gruppo
    if (!hasBought(state, group)) earn(state, 'firstPurchase')
  }
  cashier.gesture = null
  customer.gesture = null
  leaveLine(state, customer)
  goHome(state, customer)
}
const totalOf = ({ money: { rows } }: State): number => rows[rows.length - 1].amount

/** Gli scontrini di oggi di una cassa (SC-59). */
export const receiptsOf = ({ money: { rows, days } }: State, checkout: Id): number =>
  rows.filter(({ day, kind, about }) => kind === 'sale' && about === checkout && day === days[days.length - 1].day).length
