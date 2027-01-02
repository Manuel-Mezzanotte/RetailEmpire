// I muri nella pianta: come cambiano, e che cosa si paga (CO-35, CO-128). Se si può lo ha già detto chi li cambia (`placement/wall.ts`).
import { getStructure } from '../../catalog'
import type { Edge } from '../../shared/basics'
import { pay } from '../money/pay'
import type { WallWork } from '../placement'
import type { PieceState, State } from '../state'
import { tell } from '../view/news'
import { planChanged } from '../walk/plan-changed'
import { edgeNumber } from './cells'
import { oneTintFor } from './paint'
import { structureOf } from './structure'

/** Il pezzo nuovo: dove, quale, e quanto si è pagato. Uno spostato resta com'era, e a toglierlo rende la stessa metà. */
type NewPiece = Pick<PieceState, 'edge' | 'piece' | 'paid'>

/** Il lavoro si fa subito, tutto insieme. Ciò che torna entra per primo, un pezzo per volta (CO-128); poi si paga. */
export function changeWalls(state: State, { covers, price, edges }: WallWork, made: NewPiece | null): void {
  for (const { piece, back } of covers) if (back > 0) pay(state, { kind: 'resale', amount: back, about: piece })
  if (made && price > 0) pay(state, { kind: 'works', amount: 0 - price, about: made.piece })

  const { plan } = state, before = new Map(plan.pieces.map((old) => [edgeNumber(old.edge), old]))
  plan.pieces = edges.map(({ edge, piece }): PieceState => {
    if (made && edgeNumber(edge) === edgeNumber(made.edge)) return { ...made, edge: plain(made.edge) }
    const old = before.get(edgeNumber(edge))
    // un muro che si è richiuso da solo non è costato niente (CO-35)
    return old?.piece === piece ? old : { edge: plain(edge), piece, paid: 0 }
  }).sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge))
  if (made) oneTintFor(state, made.edge, getStructure(made.piece).width ?? 1)
  structureChanged(state)
}
/** L'edificio o i terreni sono cambiati: la pianta si rifà, chi è di troppo si sposta (CO-50), e la vista li riceve interi. */
export function structureChanged(state: State): void {
  planChanged(state)
  tell(state, { is: 'structure', at: state.now, structure: structureOf(state) })
}
/** Un bordo arriva da un comando: nella partita entra solo ciò che è suo. */
const plain = ({ col, row, floor, side }: Edge): Edge => ({ col, row, floor, side })
