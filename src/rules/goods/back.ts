// Dove torna la merce che si riporta nel retro (ME-51), e quanta non ci starebbe. Guarda e basta.
import type { Part, PersonState, Stack, State } from '../state'
import { boardAfterArrivals } from './incoming'
import { sumOf } from './parts'
import { settle } from './stow'

/** In magazzino, poi allo scarico, nel posto che resta contando la merce in viaggio come già arrivata (ME-33). */
export const toBack = (state: State, person: PersonState, { product, units }: Stack): readonly Part[] =>
  settle(boardAfterArrivals(state, person.id), [{ product, units, from: { at: 'carried', person: person.id } }]).moves.map(({ to, units: some }) => ({ place: to, units: some }))
/** Quanti di quei pezzi non troverebbero posto. */
export const homeless = (state: State, person: PersonState, goods: Stack | null): number => (goods ? goods.units - sumOf(toBack(state, person, goods)) : 0)
