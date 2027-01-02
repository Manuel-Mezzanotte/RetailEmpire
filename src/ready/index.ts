// La porta delle partite pronte (docs/TECNICA.md, 12): ognuna è un inizio e un elenco di mosse, che le regole rifanno in un attimo.
import type { State } from '../rules'
import { everything } from './everything'
import { firstBags } from './first-bags'
import { firstDay } from './first-day'
import { firstDelivery } from './first-delivery'
import { firstFridge } from './first-fridge'
import { firstFurniture } from './first-furniture'
import { firstLine } from './first-line'
import { fullPlan } from './full-plan'
import { neighbourhood } from './neighbourhood'
import { newShelves } from './new-shelves'
import { play, type ReadyGame } from './replay'
import { tenthDay } from './tenth-day'
import { twoCheckouts } from './two-checkouts'

export { replay, type Move, type ReadyGame } from './replay'

export const READY: readonly ReadyGame[] = [firstDay, firstFurniture, firstFridge, firstBags, firstDelivery, firstLine, fullPlan, tenthDay, neighbourhood, newShelves, everything, twoCheckouts]

export function openReady(name: string): State {
  const ready = READY.find((one) => one.name === name)
  if (!ready) throw new Error(`partite pronte: «${name}» non c'è`)
  return play(ready)
}
