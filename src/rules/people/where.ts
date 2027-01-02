// Dove sono i clienti: una stanza cambia uso solo se dentro non ce n'è nessuno (CO-28).
import type { State } from '../state'

export const customerCells = ({ people }: Pick<State, 'people'>): readonly number[] => people.flatMap(({ kind, cell }) => (kind === 'customer' ? [cell] : []))
