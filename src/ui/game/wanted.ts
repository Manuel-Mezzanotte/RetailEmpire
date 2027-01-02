'use client'

// Ciò che si è appena scelto con un comando si vede subito, e la pagina lo riporta un attimo dopo la risposta. Chi smette di mostrarlo già
// alla risposta fa tornare per un istante ciò che c'era prima.
import { useState } from 'react'

/** La scelta, e se le regole l'hanno già presa. */
export interface Wanted<Value> { readonly value: Value; readonly taken: boolean }

/** Dopo la risposta a `mine`: presa resta, rifiutata se ne va. Se intanto si è scelto altro, quello non si tocca. */
export const answered = <Value>(last: Wanted<Value> | null, mine: Wanted<Value>, done: boolean): Wanted<Value> | null => (last !== mine ? last : done ? { ...mine, taken: true } : null)
/** La scelta finché serve: presa dalle regole e riportata dalla pagina, da lì in poi vale quella della pagina. */
export const stillWanted = <Value>(wanted: Wanted<Value> | null, now: Value, same: (one: Value, other: Value) => boolean): Wanted<Value> | null => (wanted?.taken && same(wanted.value, now) ? null : wanted)

/**
 * `now`: ciò che dice la pagina. Dà ciò che si legge, e `want`, che segna una scelta nuova e restituisce ciò che va detto alla risposta del
 * comando: `controls.give(…, want(next))`.
 */
export function useWanted<Value>(now: Value, same: (one: Value, other: Value) => boolean): readonly [shown: Value, want: (next: Value) => (done: boolean) => void] {
  const [last, setLast] = useState<Wanted<Value> | null>(null), wanted = stillWanted(last, now, same)
  if (wanted !== last) setLast(wanted)
  return [wanted ? wanted.value : now, (value) => {
    const mine: Wanted<Value> = { value, taken: false }
    setLast(mine)
    return (done) => setLast((other) => answered(other, mine, done))
  }]
}
