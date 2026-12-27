// «Dipingi», disegnato (docs/tecnica/negozio-3d.md, 6.3; CO-115, CO-119): l'edificio con le tinte che si stanno provando, una riga intorno a ciò
// che cambierà, e una intorno a ciò che il pennello o il contagocce ha sotto adesso.
import { paintWith, partKey, partsOf } from '../rules/placement'
import type { Edge } from '../shared/basics'
import type { PaintSpot } from '../shared/commands'
import type { StructureLook } from '../shared/frame'
import type { Preview } from '../shared/world'
import { Contour, contourOf } from './contour'
import type { Scene } from './stage'
import type { Here, SideNumber } from './walls'

/** Sotto il pennello una parte ancora da dipingere è anche un po' più chiara; una già dipinta no, o la sua tinta sembrerebbe un'altra. */
const UNDER = 0.28

export class Brushwork {
  private readonly contour = new Contour()
  get mesh(): Contour['mesh'] { return this.contour.mesh }
  /** Da che cosa viene ciò che è disegnato adesso: se non cambia, non si rifà niente. */
  private from: { readonly structure: StructureLook | null; readonly preview: Preview | null; readonly kept: boolean; readonly brush: PaintSpot | null } = { structure: null, preview: null, kept: false, brush: null }
  private painted: StructureLook | null = null

  /** L'edificio con le tinte che si stanno provando; senza, quello vero. */
  look(structure: StructureLook, preview: Preview | null): StructureLook {
    if (structure === this.from.structure && preview === this.from.preview && this.painted) return this.painted
    return preview && 'spots' in preview ? paintWith(structure, preview.spots, preview.tint).structure : structure
  }

  /** `true` se le tinte sono cambiate: pavimenti e muri sono da rifare. */
  update({ play, preview, applied, brush }: Scene, wallAt: (edge: Edge) => Here | null, highAt: (side: SideNumber) => number): boolean {
    const { structure } = play.shop, before = this.from, tints = structure !== before.structure || preview !== before.preview
    if (this.mesh.visible) this.contour.update(highAt)
    if (!tints && applied === before.kept && brush === before.brush) return false
    if (tints) this.painted = this.look(structure, preview)
    this.from = { structure, preview, kept: applied, brush }
    // appena si preme «Applica» la riga se ne va: le tinte restano finché non arrivano quelle vere
    const trying = preview && 'spots' in preview && !applied ? partsOf(structure, preview.spots) : [], under = brush ? partsOf(structure, [brush]) : []
    const done = new Set(trying.map(partKey)), fill = under.every((part) => done.has(partKey(part))) ? 0 : UNDER
    this.contour.show([{ patches: contourOf(trying, wallAt), fill: 0 }, { patches: contourOf(under, wallAt, true), fill }])
    this.contour.update(highAt)
    return tints && preview !== before.preview
  }
  dispose(): void { this.contour.dispose() }
}
