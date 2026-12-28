// Dove serve spazio (docs/progetto/2-costruire.md, CO-47; docs/tecnica/negozio-3d.md, 6.3): le caselle da lasciare libere davanti a ciò che si
// ha in mano. Quali sono lo dicono le regole; qui si dipingono a terra, chiare se vanno bene e rosse se no.
import { getFurniture } from '../catalog'
import type { KeptCell } from '../rules/placement'
import { spaceFor } from '../rules/placement'
import { cellNumber, type Place } from '../shared/basics'
import type { Held } from '../shared/world'
import { cellsOf } from './grid'
import type { Hand } from './hand'
import type { Marks } from './marks'
import type { Playback } from './playback'

/** Quanto è larga una casella dipinta, in metri: fra due si vede il pavimento, così si contano. */
const WIDE = 0.9

/**
 * Le caselle dipinte per un arredo in mano: le sue, e se il posto non va per colpa di un altro anche quella che gli toglierebbe. Con due casse
 * vicine il nome nella frase non basta.
 */
function cellsFor(plan: Playback['plan'], what: Extract<Held, { model: string }>, at: Place, { why }: Hand['verdict']): readonly KeptCell[] {
  const own = spaceFor(plan, what, at)
  if (why?.code !== 'place.noFront' && why?.code !== 'place.linesMeet') return own
  const other = plan.furniture.find(({ id }) => id === why.furniture.id && id !== what.moving)
  if (!other) return own
  // due casse con davanti la stessa casella: è di tutte e due, e lì le file si incontrerebbero (CL-91)
  const wanted = why.code === 'place.noFront' ? cellsOf(at, getFurniture(what.model)) : own.map(({ cell }) => cell), numbers = new Set(wanted.map(cellNumber))
  const lost = spaceFor(plan, { model: other.model, moving: other.id }, other.place).filter(({ cell }) => numbers.has(cellNumber(cell))).map(({ cell }) => ({ cell, free: false })), red = new Set(lost.map(({ cell }) => cellNumber(cell)))
  return [...own.filter(({ cell }) => !red.has(cellNumber(cell))), ...lost]
}

export class Room {
  private cells: readonly KeptCell[] = []
  /** Il giudizio per cui sono queste: ce n'è uno nuovo ogni volta che la sagoma si muove, o che sotto cambia qualcosa. */
  private judged: Hand['verdict'] | null = null

  mark(marks: Marks, { what, at, verdict, asked }: Hand, plan: Playback['plan']): void {
    if (verdict !== this.judged) {
      this.judged = verdict
      this.cells = what && 'model' in what && at && 'facing' in at ? cellsFor(plan, what, at, verdict) : []
    }
    // il puntatore è uscito dal negozio; oppure si è cliccato, e non servono più anche se le regole non hanno ancora risposto
    if (!at || asked) return
    for (const { cell: { col, row }, free } of this.cells) marks.add({ shape: 'room', x: col - 0.5, z: row - 0.5, width: WIDE, length: WIDE, alpha: 1, tint: free ? 'yes' : 'no' })
  }
}
