// La scheda del camion (SC-59): che cosa consegna, e che cosa è rimasto a bordo. Quando se n'è andato non c'è più.
import type { TruckPage } from '../../shared/pages/truck'
import { cratesOf } from '../goods/count'
import { cargoOf, cratesAboard, isAboard } from '../goods/truck'
import type { State } from '../state'
import { inCrates } from './parts'

export function truck(state: State): TruckPage | null {
  const cargo = cargoOf(state)
  if (!cargo) return null
  const held = cratesAboard(state), left = state.deliveries.filter(isAboard).flatMap(({ goods }) => goods)
  return {
    page: 'truck', at: state.now, says: held > 0 ? { code: 'truck.holding', crates: held } : { code: 'truck.brings', crates: cratesOf(cargo) },
    goods: inCrates(cargo).map((one) => ({ ...one, aboard: left.filter(({ product }) => product === one.product).reduce((sum, { units }) => sum + units, 0) })),
  }
}
