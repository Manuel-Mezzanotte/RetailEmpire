// Se ciò che si ha in mano può stare lì (docs/tecnica/negozio-3d.md, 6.3; CO-54, CO-80, CO-128). Lo decidono le regole, con la stessa
// funzione che risponderà al clic, sulla copia della pianta: qui si chiede e basta.
import { getFurniture } from '../catalog'
import type { CatalogId, Cents, Edge, Facing, Place } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Reason } from '../shared/reasons'
import type { Held } from '../shared/world'
import { checkPlacement, checkWall, wallWork } from '../rules/placement'
import { besideWall, extentFacing } from './grid'
import type { Hand } from './hand'
import type { EdgeSeen } from './picking'
import type { Playback } from './playback'

/** Il risultato: perché no, e per un pezzo di muro che cosa copre, quanto resta dopo, e tutti i muri a lavoro finito. */
export interface Verdict {
  readonly why: Reason | null
  readonly replaces?: { readonly pieces: readonly CatalogId[]; readonly back: Cents }
  readonly after?: Cents
  readonly edges?: StructureLook['edges']
}

export function judge({ plan, shop: { balance } }: Playback, what: Held, at: Place | Edge): Verdict {
  if ('model' in what && 'facing' in at) return { why: checkPlacement(plan, what, at, balance) }
  if (!('piece' in what) || !('side' in at)) return { why: null }
  const why = checkWall(plan, what, at, balance), work = wallWork(plan, what, at)
  if ('code' in work) return { why }
  // un pezzo largo può coprirne due: prima quello che vale di più
  const pieces = [...work.covers].sort((a, b) => b.back - a.back).map(({ piece }) => piece)
  const replaces = pieces.length > 0 ? { pieces, back: work.back } : undefined, { edges } = work.structure
  // se i soldi non bastano si legge quanti ne mancano: un saldo dopo, che non ci sarà mai, direbbe il contrario
  return why?.code === 'money.short' ? { why, replaces, edges } : { why, replaces, after: balance + work.back - work.price, edges }
}

/** Ha le spalle: è appeso a un muro, oppure ci si affaccia solo da davanti. */
function hasBack(model: CatalogId): boolean {
  const { stands, customers, staff } = getFurniture(model), sides = [customers, staff]
  return stands === 'wall' || (sides.includes('front') && sides.every((side) => side === 'front' || side === 'none'))
}

/**
 * Il posto di un arredo quando si punta un muro (CO-40): nella casella lì davanti, dalla parte da cui si guarda, con le spalle al muro. Dove da
 * quella parte non può stare mai, perché è fuori o in un'altra stanza, dall'altra. *Perché:* di un muro abbassato si vede proprio la faccia di
 * fuori. Chi è largo più di una casella in un angolo si sposta quel tanto che serve a starci.
 */
export function byWall(play: Playback, what: Extract<Held, { model: CatalogId }>, { edge, side }: EdgeSeen, hand: Pick<Hand, 'facingBy'>): { readonly at: Place; readonly against: Facing } {
  const { shop } = play, { width: across, depth } = getFurniture(what.model), extent = { width: across, depth: Math.max(1, depth) }, back = hasBack(what.model)
  const put = (from: 0 | 1): { at: Place; against: Facing } => {
    const { cell, away } = besideWall(edge, from), facing = hand.facingBy(away, back), size = extentFacing(extent, facing), room = shop.roomAt(cell)
    // lungo il muro: la prima casella da cui ci sta tutto nella stessa stanza
    const flat = away % 2 === 0, step = (by: number): Place => ({ ...cell, col: cell.col + (flat ? by : 0), row: cell.row + (flat ? 0 : by), facing })
    const tries = Array.from({ length: flat ? size.width : size.depth }, (_, i) => i), at = step(-Math.max(0, tries.findIndex((before) => tries.every((i) => shop.roomAt(step(i - before)) === room))))
    // il suo posto è l'angolo a nord-ovest: verso nord o verso ovest cresce dalla parte del muro
    return { at: { ...at, col: away === 3 ? at.col - size.width + 1 : at.col, row: away === 0 ? at.row - size.depth + 1 : at.row }, against: away }
  }
  const never = ({ at }: { at: Place }): boolean => { const why = judge(play, what, at).why?.code; return why === 'place.wrongRoom' || why === 'place.notYours' }
  const here = put(side)
  if (!never(here)) return here
  const there = put(side ? 0 : 1)
  return never(there) ? here : there
}
