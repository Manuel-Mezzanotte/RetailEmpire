// La copia della pianta che tiene la vista (docs/tecnica/regole.md, 7): nasce dallo stato completo e segue i messaggi. Si ricava come
// quella delle regole, dalle stesse cose, e quindi dà le stesse risposte.
import type { Id, Slot } from '../../shared/basics'
import type { Change, StructureLook } from '../../shared/frame'
import type { Snapshot } from '../../shared/snapshot'
import { buildPlan, type Placed, type Plan } from '../plan/plan'

/** In più sa chi sta in ogni posto dei messaggi: un arredo venduto si dice solo con il suo posto. */
export interface PlanCopy extends Plan { readonly slots: Map<Slot, Id> }

const byId = (a: Placed, b: Placed): number => a.id - b.id

export const planFrom = ({ structure, furniture }: Pick<Snapshot, 'structure' | 'furniture'>): PlanCopy => ({
  ...buildPlan(structure, furniture.map(({ now }) => now).sort(byId)),
  slots: new Map(furniture.map(({ slot, now }) => [slot, now.id])),
})

/** Un cambiamento alla volta: contano solo quelli della struttura e degli arredi. */
export function applyToPlan(plan: PlanCopy, change: Change): void {
  if (change.is === 'structure') return renew(plan, change.structure, plan.furniture)
  if (change.is !== 'furniture') return
  // un posto lasciato libero può essere già di un altro
  const { slot, now } = change, id = plan.slots.get(slot)
  if (now) plan.slots.set(slot, now.id)
  const before = plan.furniture.find((piece) => piece.id === id)
  if (now && before && sameSpot(before, now)) return
  renew(plan, plan.structure, [...plan.furniture.filter((piece) => piece !== before), ...(now ? [now] : [])].sort(byId))
}
const renew = (plan: PlanCopy, structure: StructureLook, furniture: readonly Placed[]): void => { Object.assign(plan, buildPlan(structure, furniture)) }

/** Un pacco che si sta montando arriva più volte, e la pianta resta quella. */
const sameSpot = (a: Placed, b: Placed): boolean =>
  a.id === b.id && a.state === b.state && a.place.col === b.place.col && a.place.row === b.place.row && a.place.floor === b.place.floor && a.place.facing === b.place.facing
