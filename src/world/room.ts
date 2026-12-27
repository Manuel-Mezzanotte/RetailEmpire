// Dove serve spazio (docs/progetto/2-costruire.md, CO-47; docs/tecnica/negozio-3d.md, 6.3): le caselle da lasciare libere davanti a ciò che si
// ha in mano. Quali sono lo dicono le regole; qui si dipingono a terra, chiare se vanno bene e rosse se no.
import type { KeptCell } from '../rules/placement'
import { spaceFor } from '../rules/placement'
import type { Hand } from './hand'
import type { Marks } from './marks'
import type { Playback } from './playback'

/** Quanto è larga una casella dipinta, in metri: fra due si vede il pavimento, così si contano. */
const WIDE = 0.9

export class Room {
  private cells: readonly KeptCell[] = []
  /** Il giudizio per cui sono queste: ce n'è uno nuovo ogni volta che la sagoma si muove, o che sotto cambia qualcosa. */
  private judged: Hand['verdict'] | null = null

  mark(marks: Marks, { what, at, verdict, asked }: Hand, plan: Playback['plan']): void {
    if (verdict !== this.judged) {
      this.judged = verdict
      this.cells = what && 'model' in what && at && 'facing' in at ? spaceFor(plan, what, at) : []
    }
    // il puntatore è uscito dal negozio; oppure si è cliccato, e non servono più anche se le regole non hanno ancora risposto
    if (!at || asked) return
    for (const { cell: { col, row }, free } of this.cells) marks.add({ shape: 'room', x: col - 0.5, z: row - 0.5, width: WIDE, length: WIDE, alpha: 1, tint: free ? 'yes' : 'no' })
  }
}
