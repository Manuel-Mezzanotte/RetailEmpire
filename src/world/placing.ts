// Se ciò che si ha in mano può stare lì (docs/tecnica/negozio-3d.md, 6.3; CO-54, CO-80, CO-128). Lo decidono le regole, con la stessa
// funzione che risponderà al clic, sulla copia della pianta: qui si chiede e basta.
import type { Cents, Edge, Place } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Reason } from '../shared/reasons'
import type { Held } from '../shared/world'
import { checkPlacement, checkWall, wallWork } from '../rules/placement'
import type { Playback } from './playback'

/** Il risultato: perché no, e per un pezzo di muro che cosa copre, quanto resta dopo, e tutti i muri a lavoro finito. */
export interface Verdict {
  readonly why: Reason | null
  readonly replaces?: { readonly piece: string; readonly back: Cents }
  readonly after?: Cents
  readonly edges?: StructureLook['edges']
}

export function judge({ plan, shop: { balance } }: Playback, what: Held, at: Place | Edge): Verdict {
  if ('model' in what && 'facing' in at) return { why: checkPlacement(plan, what, at, balance) }
  if (!('piece' in what) || !('side' in at)) return { why: null }
  const why = checkWall(plan, what, at, balance), work = wallWork(plan, what, at)
  if ('code' in work) return { why }
  // un pezzo largo può coprirne due: si nomina quello che vale di più
  const [first] = [...work.covers].sort((a, b) => b.back - a.back)
  return { why, replaces: first && { piece: first.piece, back: work.back }, after: balance + work.back - work.price, edges: work.edges }
}
