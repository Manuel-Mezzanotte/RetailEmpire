// L'ombra della merce (docs/tecnica/negozio-3d.md, 5.3): una scatola sola, ripetuta per ogni confezione e ogni collo con le misure di ognuno.
// Così una forma di merce in più costa una chiamata, la sua, e non due.
import type { Group, Material } from 'three'
import { DynamicDrawUsage, InstancedBufferAttribute, Mesh } from 'three'
import { copies } from './furniture'
import type { Series } from './series'
import { formOf } from './series'
import { shapeOf } from './shaper'

/** Grande un metro in tutte e tre le misure, con il centro della base nell'origine: come nasce ogni confezione. */
const BOX = shapeOf([{ at: [0, 0, 0], size: [1, 1, 1], zone: 0 }])
/** Quanto posto in più si dà a una serie: finché ci sta, quando cambia si riscrive solo il suo tratto. */
const SPARE = 1.25, LEAST = 16

/** Il tratto di una serie: dove comincia, quante scatole ci stanno, quante ne ha adesso. `box`: quanto è grande la sua forma, in metri. */
interface Stretch { from: number; room: number; used: number; readonly box: readonly [width: number, depth: number, height: number] }

export class Shade {
  private readonly mesh: Mesh
  private readonly stretches = new Map<Series, Stretch>()
  private spots = new InstancedBufferAttribute(new Float32Array(0), 4)
  private sizes = new InstancedBufferAttribute(new Float32Array(0), 4)
  private leans = new InstancedBufferAttribute(new Float32Array(0), 2)
  /** Quante scatole in tutto, contando i posti liberi: quelle sono grandi zero. */
  private total = 0

  /** `material` non si vede mai: chi non ne ha uno, per three.js non fa ombra. */
  constructor(private readonly group: Group, material: Material, shadow: Material) {
    this.mesh = new Mesh(formOf(BOX), material)
    this.mesh.name = 'shade'
    this.mesh.matrixAutoUpdate = this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.customDepthMaterial = shadow
    // nella vista non ce n'è nessuna, quindi lì non costa una chiamata
    this.mesh.onBeforeShadow = () => copies(this.mesh, this.total)
    this.mesh.onAfterShadow = () => copies(this.mesh, 0)
    group.add(this.mesh)
  }

  /** Le copie di questa serie fanno ombra da adesso. */
  add(series: Series, box: Stretch['box']): void { this.stretches.set(series, { from: 0, room: 0, used: 0, box }) }
  /** Le copie di questa serie sono cambiate. */
  follow(series: Series): void {
    const stretch = this.stretches.get(series)
    if (!stretch) return
    if (series.size > stretch.room) { this.spread(); return }
    this.write(series, stretch)
  }

  /** Una serie non sta più nel suo tratto: si danno i posti da capo. */
  private spread(): void {
    this.total = 0
    for (const [series, stretch] of this.stretches) {
      if (series.size > stretch.room) stretch.room = Math.ceil(series.size * SPARE) + LEAST
      Object.assign(stretch, { from: this.total, used: 0 })
      this.total += stretch.room
    }
    const { geometry } = this.mesh
    // un attributo più grande è un attributo nuovo: quello vecchio va liberato con la forma
    geometry.dispose()
    this.spots = new InstancedBufferAttribute(new Float32Array(this.total * 4), 4).setUsage(DynamicDrawUsage)
    this.sizes = new InstancedBufferAttribute(new Float32Array(this.total * 4), 4).setUsage(DynamicDrawUsage)
    this.leans = new InstancedBufferAttribute(new Float32Array(this.total * 2), 2).setUsage(DynamicDrawUsage)
    geometry.setAttribute('aSpot', this.spots)
    geometry.setAttribute('aSize', this.sizes)
    geometry.setAttribute('aLean', this.leans)
    for (const [series, stretch] of this.stretches) this.write(series, stretch)
  }
  private write(series: Series, stretch: Stretch): void {
    const { from, used, box } = stretch, size = series.size, most = Math.max(used, size)
    if (!most) return
    series.boxes({ spots: this.spots.array as Float32Array, sizes: this.sizes.array as Float32Array, leans: this.leans.array as Float32Array }, from, box)
    this.sizes.array.fill(0, (from + size) * 4, (from + most) * 4)
    stretch.used = size
    for (const attribute of [this.spots, this.sizes, this.leans]) {
      attribute.addUpdateRange(from * attribute.itemSize, most * attribute.itemSize)
      attribute.needsUpdate = true
    }
  }

  dispose(): void { this.group.remove(this.mesh); this.mesh.geometry.dispose() }
}
