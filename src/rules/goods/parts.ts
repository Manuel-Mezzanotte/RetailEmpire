// Dei pezzi divisi fra più posti: contarli, dividerli, riunirli.
import type { Part, Stay } from '../state'
import { keyOf } from './stay'

export const sumOf = (parts: readonly { readonly units: number }[]): number => parts.reduce((sum, { units }) => sum + units, 0)

type Pile = { readonly place: Stay; units: number }

/**
 * Divide dei pezzi fra dei posti, nell'ordine: ognuno si riempie del tutto prima di passare a quello dopo (ME-57). `places` dice quanti
 * pezzi al massimo ne prende ognuno; lo stesso posto può tornare più avanti con un numero più grande.
 */
export function share(units: number, places: readonly Part[]): readonly Part[] {
  const taken = new Map<string, Pile>()
  let left = units
  for (const { place, units: most } of places) {
    const before = taken.get(keyOf(place)), some = Math.min(left, most - (before?.units ?? 0))
    if (some <= 0) continue
    if (before) before.units += some
    else taken.set(keyOf(place), { place, units: some })
    left -= some
  }
  return [...taken.values()]
}

/** Una voce sola per ogni posto, al turno della sua prima. */
export function merged(parts: readonly Part[]): readonly Part[] {
  const all = new Map<string, Pile>()
  for (const { place, units } of parts) {
    const same = all.get(keyOf(place))
    if (same) same.units += units
    else all.set(keyOf(place), { place, units })
  }
  return [...all.values()]
}
