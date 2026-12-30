// La scheda di un cliente (SC-65), con `of` = il suo id: nella fase 1, solo il suo inventario. `null` quando è uscito dal lotto.
import type { PageRequest } from '../../shared/pages'
import type { CustomerPage } from '../../shared/pages/customer'
import { findById, type State } from '../state'

export function customer(state: State, { of }: PageRequest): CustomerPage | null {
  const person = typeof of === 'number' ? findById(state.people, of) : undefined
  if (!person?.visit) return null
  const goods = person.visit.taken.map(({ product, units, price }) => ({ product, units, cost: units * price }))
  return { page: 'customer', at: state.now, id: person.id, look: person.look, goods, total: goods.reduce((sum, { cost }) => sum + cost, 0) }
}
