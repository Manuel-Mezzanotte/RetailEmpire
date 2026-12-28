// L'ultimo collo di buste (ME-113): quando di buste non ce n'è da nessuna parte se ne può sempre ordinare uno, e allo scarico c'è un posto
// in più per lui. Il posto è una voce in fondo a `dock`, che c'è solo finché serve: gli altri sei non se ne accorgono.
import { PAPER_BAGS, getGoods } from '../../catalog'
import type { OrderLine } from '../../shared/commands'
import type { DeliveryState, Stack, State, Stay } from '../state'
import { lacksBags, whereIs } from './count'
import type { Move } from './move'

/** Un collo di buste e nient'altro, quando non ce n'è più nessuna nemmeno in viaggio: passa sempre, senza soldi e senza posto. */
export const isLastBags = (state: State, lines: readonly OrderLine[]): boolean =>
  lines.length === 1 && lines[0].product === PAPER_BAGS && lines[0].crates === 1 && lacksBags(state)

/** Il numero del posto in più, da 0: viene dopo quelli della pianta. */
const extraSpot = ({ plan }: State): number => plan.crates.length

/**
 * Il collo di buste che scende lo stesso da un camion fermo (ME-35): in negozio di buste non ce n'è più, e per lui non c'è posto. `null` se
 * può aspettare. Quelle ancora per strada non contano: quando arrivano trovano lo stesso scarico pieno.
 */
export function bagsToLand(state: State, { id, goods }: DeliveryState): Move<Stay> | null {
  const aboard = goods.find(({ product }) => product === PAPER_BAGS)
  if (!aboard) return null
  const { atDock, inStockroom, onShelf, carried } = whereIs(state)(PAPER_BAGS)
  if (atDock + inStockroom + onShelf + carried > 0) return null
  const { crate } = getGoods(PAPER_BAGS), left = aboard.units % crate
  // il primo collo che scende è quello già cominciato, come per tutti gli altri
  return { product: PAPER_BAGS, units: left > 0 ? left : crate, from: { at: 'inTransit', delivery: id }, to: { at: 'atDock', crate: extraSpot(state) } }
}

/** Il posto in più nasce quando ci si posa il collo. */
export function openExtra(state: State, crate: number): void {
  if (crate === extraSpot(state) && state.dock.length === crate) state.dock.push(null)
}
/** Sparisce quando il collo è vuoto, e nessuno ha in mano delle buste prese da lì, che ci possono ancora tornare (ME-07). */
export function closeExtra(state: State): void {
  const crate = extraSpot(state)
  if (state.dock[crate] !== null || isHome(state, crate)) return
  state.dock.pop()
}
/** Se qualcuno ha in mano della merce partita da quel posto dello scarico. */
export const isHome = ({ people }: State, crate: number): boolean => people.some(({ goods }) => goods.some(({ home }) => home?.at === 'atDock' && home.crate === crate))

/** Lo scarico come si vede: il settimo posto solo se c'è il collo. */
export const crateLooks = ({ dock, plan: { crates } }: State): readonly (Stack | null)[] => dock.slice(0, dock[crates.length] ? dock.length : crates.length).map((spot) => spot && { ...spot })
