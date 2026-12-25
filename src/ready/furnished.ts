// Un negozio già arredato, prima di aprire: più capitale, e poi gli arredi uno dopo l'altro, montati e riforniti.
import { START_TIME } from '../catalog'
import type { DevCommand } from '../rules'
import { lot, type CatalogId, type Cents, type Facing } from '../shared/basics'
import type { Move } from './replay'

type Goods = readonly [product: CatalogId, units: number]
/** Voce, colonna e riga nel lotto, fronte (0 nord, 1 est, 2 sud, 3 ovest), e che cosa c'è su ogni ripiano. */
export type Furnished = readonly [model: CatalogId, col: number, row: number, facing: Facing, ...goods: readonly Goods[]]

export function furnished(more: Cents, plan: readonly Furnished[]): Move[] {
  const buy = ([model, col, row, facing, ...goods]: Furnished): DevCommand =>
    ({ do: 'dev.furniture', model, place: { ...lot(col, row), facing }, goods: goods.map(([product, units]) => ({ product, units })) })
  return [{ do: 'dev.money', more } as const, ...plan.map(buy)].map((command) => ({ at: START_TIME, command }))
}
