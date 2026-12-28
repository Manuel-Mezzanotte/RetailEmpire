// L'ordine della lista dei lavori (SC-231), senza React: sono conti.
import type { Id } from '@/shared/basics'

/**
 * La lista con un lavoro spostato al posto `to`, che può stare anche fra due posti o fuori dalla fila. `last`: «Servi», se c'è. Quando aspetta
 * sta per ultimo, e niente gli va oltre (PA-34); se invece è lui quello in corso, gli altri possono solo passargli davanti.
 */
export function movedTo(order: readonly Id[], task: Id, to: number, last: Id | null): readonly Id[] {
  const others = order.filter((id) => id !== task), end = last !== null && last !== task && others.at(-1) === last ? others.length - 1 : others.length
  const at = Math.max(0, Math.min(Math.round(to), end))
  return [...others.slice(0, at), task, ...others.slice(at)]
}

/** Davanti a quale lavoro sta, come lo dice il comando; `null` se è in fondo. */
export const placeOf = (order: readonly Id[], task: Id): Id | null => order[order.indexOf(task) + 1] ?? null
