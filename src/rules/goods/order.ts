// Il conto di un ordine prima di pagarlo (ME-28, ME-30…32): quanto costa, se ci sta, dove andrà, e qual è quello più piccolo che ci sta.
import { PAPER_BAGS, getGoods } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { OrderLine } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import { canBuy } from '../growth/open'
import { tooPoor } from '../placement/furniture'
import type { Line, State } from '../state'
import { inOrder, loadsOf, shipmentsOf } from './arrivals'
import { cratesOf, lacksBags } from './count'
import { isLastBags } from './last-bags'
import type { Move } from './move'
import { boardOf, settle } from './stow'
import { transportFor } from './transport'

export const cratesIn = (lines: readonly OrderLine[]): number => lines.reduce((sum, { crates }) => sum + crates, 0)

/** Se è un ordine: dei colli interi, di prodotti che si possono comprare, ognuno in una riga sola (ME-23, ME-24). */
export const isOrder = (state: State, lines: readonly OrderLine[]): boolean =>
  lines.length > 0 && lines.every(({ product, crates }) => crates >= 1 && canBuy(state, product)) && new Set(lines.map(({ product }) => product)).size === lines.length

export const costOf = ({ product, crates }: OrderLine): Cents => crates * getGoods(product).crate * getGoods(product).cost
/** Un ordine a pezzi, a quanto costa l'uno: così si scrive nel registro. */
export const piecesOf = (lines: readonly OrderLine[]): readonly Line[] => lines.map(({ product, crates }) => {
  const { crate, cost } = getGoods(product)
  return { product, units: crates * crate, price: cost }
})
/** Quanto si paga (ME-25): la merce, il trasporto, e tutto insieme. Un carrello vuoto non paga niente. */
export function billOf(lines: readonly OrderLine[]): { readonly goods: Cents; readonly transport: Cents; readonly total: Cents } {
  const goods = lines.reduce((sum, line) => sum + costOf(line), 0), transport = lines.length > 0 ? transportFor(cratesIn(lines)) : 0
  return { goods, transport, total: goods + transport }
}

export interface OrderPlan {
  /** Ciò che ci sta: tutto, o l'ordine più piccolo di ME-32. */
  readonly fits: readonly OrderLine[]
  /** Quanti colli non trovano posto. */
  readonly over: number
  /** Di quelli che ci stanno, quanti andranno in magazzino e quanti allo scarico. */
  readonly stockroom: number; readonly dock: number
}

/** Dove andrà un ordine, tutto o in parte. */
export function planOrder(state: State, lines: readonly OrderLine[]): OrderPlan {
  const tryOut = trialsOf(state), whole = tryOut(lines)
  if (whole !== null) return { fits: lines, over: 0, stockroom: cratesIn(lines) - whole, dock: whole }
  // quanti colli di ogni riga si tengono: si provano sempre nell'ordine del carrello, perché è così che poi scendono dal camion
  const kept = lines.map(() => 0)
  const fitsWith = (its: number, crates: number): boolean => tryOut(linesWith(lines, kept.map((some, index) => (index === its ? crates : some)))) !== null
  // finché di buste non ce n'è da nessuna parte, un loro collo si tiene sempre (ME-32): senza, il negozio non apre (PA-127). Se non ha
  // posto non ce l'ha nemmeno insieme ad altro, e allora resta da solo: così passa lo stesso (ME-113)
  const bags = lacksBags(state) ? lines.findIndex(({ product }) => product === PAPER_BAGS) : -1
  if (bags >= 0) kept[bags] = 1
  // poi ogni riga, dalla prima, tiene tutti i colli che trovano posto insieme agli altri già tenuti
  lines.forEach(({ crates }, index) => {
    // `some` ci stanno, `many` no: a metà fra i due, finché non sono vicini
    let some = kept[index], many = crates + 1
    while (many - some > 1) {
      const middle = Math.floor((some + many) / 2)
      if (fitsWith(index, middle)) some = middle
      else many = middle
    }
    kept[index] = some
  })
  // il collo che non ha posto va nel settimo, che è allo scarico
  const fits = linesWith(lines, kept), dock = tryOut(fits) ?? cratesIn(fits)
  return { fits, over: cratesIn(lines) - cratesIn(fits), stockroom: cratesIn(fits) - dock, dock }
}
const linesWith = (lines: readonly OrderLine[], kept: readonly number[]): readonly OrderLine[] => lines.flatMap((line, index) => (kept[index] > 0 ? [{ ...line, crates: kept[index] }] : []))

/**
 * Prova degli ordini, uno dopo l'altro. Fa finta che la merce in viaggio e quella dell'ordine arrivino, ognuna al suo minuto (ME-31), e
 * dice quanti colli dell'ordine finirebbero allo scarico; `null` se un pezzo resta senza posto. Vale anche per quelli già in viaggio: un
 * ordine che arriva prima di loro non glielo può togliere. Ciò che era già fermo sul camion non conta contro di lui.
 */
function trialsOf(state: State): (lines: readonly OrderLine[]) => number | null {
  const coming = inOrder(state).map((delivery) => ({ arrives: delivery.arrives, loads: loadsOf(delivery), mine: false, stuck: 0 })), empty = boardOf(state)
  for (const delivery of coming) delivery.stuck = settle(empty, delivery.loads).left
  return (lines) => {
    const board = boardOf(state), mine = shipmentsOf(state.now, lines).map((shipment) => ({ ...shipment, mine: true, stuck: 0 }))
    let dock = 0
    // nello stesso minuto passa prima ciò che è già in viaggio: è di un ordine più vecchio (ME-36)
    for (const shipment of [...coming, ...mine].sort((a, b) => a.arrives - b.arrives)) {
      const { moves, left } = settle(board, shipment.loads)
      if (left > shipment.stuck) return null
      if (shipment.mine) dock += cratesAtDock(moves)
    }
    return dock
  }
}

/** Quanti colli di ciò che arriva restano allo scarico. Uno diviso fra i due posti conta qui (ME-41): in magazzino vanno gli altri. */
export function cratesAtDock(moves: readonly Move[]): number {
  const units = new Map<CatalogId, number>()
  for (const { product, units: some, to } of moves) if (to.at === 'atDock') units.set(product, (units.get(product) ?? 0) + some)
  return cratesOf([...units].map(([product, some]) => ({ product, units: some })))
}

/** Perché non si può pagare: prima il posto, poi i soldi (ME-102). L'ultimo collo di buste si paga anche andando sotto zero (SO-14). */
export function whyNotPay(state: State, { fits, over }: OrderPlan, total: Cents): Reason | null {
  if (over > 0) return { code: 'order.noRoom', crates: over, fits: cratesIn(fits) }
  return isLastBags(state, fits) ? null : tooPoor(total, state.money.balance)
}
