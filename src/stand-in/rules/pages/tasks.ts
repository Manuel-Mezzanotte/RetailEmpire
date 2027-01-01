// La lista dei lavori (SC-231).
import { DAY, hours } from '../../../catalog'
import type { TasksPage } from '../../../shared/pages/tasks'
import { subjectOf } from '../task-list'
import type { FakePage } from './index'

const page = 'tasks', at = 2 * DAY + hours(10)

export const tasks: FakePage<TasksPage> = {
  /** Sta montando uno scaffale; aspettano un frigorifero da montare, un prodotto da portare in sala, lo scarico da svuotare e la cassa, che sta sempre in fondo. */
  full: {
    page, at,
    tasks: [
      { id: 1_101, work: 'build', on: { id: 1_044, model: 'wall-shelf-small', number: 2 } },
      { id: 1_102, work: 'build', on: { id: 1_042, model: 'fridge-double-door', number: 1 } },
      { id: 1_105, work: 'restockProduct', on: { product: 'spaghetti' } },
      { id: 1_103, work: 'store', on: { product: 'rice' } },
      { id: 1_104, work: 'serve', on: { id: 1_007, model: 'checkout-compact', number: 1 } },
    ],
  },
  /** Non sta facendo niente. */
  empty: { page, at, tasks: [] },
  read: (shop) => ({ page, at: shop.now, tasks: shop.list.map((one) => ({ id: one.id, work: one.job.kind, on: subjectOf(shop, one) })) }),
}
