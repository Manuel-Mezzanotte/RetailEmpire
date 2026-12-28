// Ciò che si ha in mano, disegnato (docs/tecnica/negozio-3d.md, 6.3): la sagoma nel posto che si sta indicando e quelle che le regole hanno
// appena accettato, finché non arriva la cosa vera. Sotto un arredo, il rettangolo che occupa e la freccia del fronte (AS-101).
import { getFurniture, getStructure } from '../catalog'
import type { CatalogId, Edge, Place } from '../shared/basics'
import type { Held } from '../shared/world'
import type { Building } from './building'
import type { Company, Furniture } from './furniture'
import { colorOf } from './furniture'
import type { Figure, GhostLook } from './ghosts'
import { Ghosts } from './ghosts'
import { edgeKey, edgesOf, standing } from './grid'
import type { Marks } from './marks'
import type { Wardrobe } from './materials'
import type { Palette } from './palette'
import type { Scene } from './stage'
import { pieceAt } from './things'

/** La freccia del fronte: quanto è larga, quanto è lunga e quanto sta staccata dall'arredo, in metri. */
const ARROW = { width: 0.42, length: 0.5, away: 0.1 }

/** Una cosa in un posto, verde o rossa. */
interface Shown { readonly what: Held; readonly at: Place | Edge; readonly look: GhostLook }

export class InHand {
  private readonly ghosts: Ghosts
  get group(): Ghosts['group'] { return this.ghosts.group }
  /** Ciò che è disegnato adesso, in una riga: vuota se è da rifare. */
  private drawn: string | null = null
  private shown: readonly Shown[] = []
  /** Le righe dei colori prese per queste sagome. */
  private rows: number[] = []
  /** I muri sono disegnati con un buco sotto la sagoma. */
  private opened = false

  /** `need`: serve un modello che forse non è ancora arrivato. */
  constructor(wardrobe: Wardrobe, private readonly palette: Palette, private readonly furniture: Furniture, private readonly building: Building, private readonly company: () => Company, private readonly need: (model: CatalogId) => void) {
    this.ghosts = new Ghosts(wardrobe, true)
  }

  /** Sotto la sagoma è cambiato qualcosa, un muro o un colore: si rifà. */
  again(): void { this.drawn = null }

  /** `structure`: l'edificio come lo si vede, anche con le tinte che si provano. `true` se sono cambiati i muri: le ombre sono da rifare. */
  update({ play, hand, preview }: Scene, floor: number, structure = play.shop.structure): boolean {
    const { what, at, verdict } = hand, { shop } = play, going = preview && 'remove' in preview ? pieceAt(play, preview.remove) : null
    if (what && 'model' in what) this.need(what.model)
    const shown: Shown[] = hand.accepted.map(({ ghost }) => ({ ...ghost, look: 'yes' }))
    if (what && at) shown.push({ what, at, look: verdict.why ? 'no' : 'yes' })
    // «Demolisci»: il pezzo che se ne andrebbe, tutto intero, è rosso (SC-45)
    if (going) shown.push({ what: { piece: going.piece }, at: going.edge, look: 'no' })
    const now = JSON.stringify([shown, floor])
    if (now === this.drawn) return false
    this.drawn = now
    this.shown = shown

    // dove si sta mettendo un pezzo di muro, quello di prima sparisce: due facce nello stesso posto non si possono vedere insieme
    const walls = shown.flatMap(({ what: held, at: edge, look }) => ('piece' in held && 'side' in edge ? [{ piece: held.piece, edge, look }] : [])), reopen = walls.length > 0 || this.opened
    if (reopen) {
      this.building.show(verdict.edges ? { ...structure, edges: verdict.edges } : structure, floor, new Set(walls.flatMap(({ piece, edge }) => edgesOf(edge, getStructure(piece).width).map(edgeKey))))
      this.opened = walls.length > 0
    }

    for (const row of this.rows.splice(0)) this.palette.remove(row)
    const figures: (Figure | null)[] = walls.map(({ piece, edge, look }) => this.building.ghost(edge, piece, look))
    for (const { what: held, at: place, look } of shown) {
      if (!('model' in held) || !('facing' in place)) continue
      const fits = this.furniture.fitted({ model: held.model, place })
      if (!fits) { this.drawn = null; continue }
      const its = held.moving === undefined ? undefined : shop.furnitureById(held.moving)?.now, { x, z, turn } = fits.at
      const colors = this.palette.add(fits.model.zones, (zone) => colorOf(zone, this.company(), its))
      this.rows.push(colors)
      figures.push({ form: fits.model.near, x, z, turn, colors, look })
    }
    this.ghosts.show(figures.filter((figure) => figure !== null))
    return reopen
  }

  /** Il rettangolo che un arredo occupa, e la freccia davanti al suo fronte. */
  mark(marks: Marks): void {
    for (const { what, at, look } of this.shown) {
      if (!('model' in what) || !('facing' in at) || look === 'coming') continue
      const { x, z, turn, width, depth } = standing(at, getFurniture(what.model))
      marks.add({ shape: 'spot', x, z, width, length: depth, alpha: 1, tint: look })
      const front = (at.facing % 2 ? width : depth) / 2 + ARROW.away + ARROW.length / 2
      marks.add({ shape: 'arrow', x: x + Math.sin(turn) * front, z: z + Math.cos(turn) * front, turn, width: ARROW.width, length: ARROW.length, alpha: 1, tint: look })
    }
  }
  dispose(): void { this.ghosts.dispose() }
}
