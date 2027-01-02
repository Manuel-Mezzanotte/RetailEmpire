// Tante copie della stessa forma in una chiamata sola: la merce, i colli, ciò che si porta in mano (docs/tecnica/negozio-3d.md, 4.2).
// Ogni copia ha un posto, tre misure, la riga dei suoi colori e lo strato della sua etichetta.
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh } from 'three'
import type { Group, Material } from 'three'
import type { Form, Shape } from './model'
import type { Recipe } from './materials'

export const SERIES: Recipe = {
  name: 'series', uniforms: {},
  // chi pende prima si gira come sta sulla sua asse, poi si inclina con lei, poi si gira con l'arredo
  head: `attribute vec4 aSpot; attribute vec4 aSize; attribute vec2 aLean; attribute float aRow; attribute vec2 aLabel;
vec3 stood(vec3 p) {
  if (aLean.x == 0.0) return vec3(turned(p.xz, aSpot.w), p.y).xzy;
  p.xz = turned(p.xz, aSpot.w - aLean.y);
  float c = cos(aLean.x), s = sin(aLean.x);
  p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
  p.xz = turned(p.xz, aLean.y);
  return p;
}`,
  start: 'float row = aRow;',
  normal: 'objectNormal = stood(normalize(objectNormal / aSize.xyz));',
  place: 'transformed = stood(transformed * aSize.xyz) + aSpot.xyz;',
  label: 'vec3(aLabel, aSize.w)',
}

/** Una copia: dove sta il centro della base, di quanto è girata, quanto è grande nelle tre misure, colori ed etichetta. */
export interface Copy {
  readonly x: number; readonly y: number; readonly z: number; readonly turn: number
  readonly width: number; readonly height: number; readonly depth: number
  readonly colors: number; readonly label: number
  /** Di quanto pende in avanti, e verso dove, in radianti: la merce su un'asse inclinata. */
  readonly lean?: number; readonly toward?: number
}

const START = 64

/** Una forma e tutte le sue copie. Da vicino e da lontano la forma cambia, le copie no. */
export class Series {
  private readonly near: Mesh
  private readonly far: Mesh
  private spots = new InstancedBufferAttribute(new Float32Array(START * 4), 4)
  private sizes = new InstancedBufferAttribute(new Float32Array(START * 4), 4)
  private leans = new InstancedBufferAttribute(new Float32Array(START * 2), 2)
  private rows = new InstancedBufferAttribute(new Uint16Array(START), 1)
  private count = 0

  /** `shadow`: come fa ombra; `null`, non ne fa. */
  constructor(private readonly group: Group, near: Form, far: Form, material: Material, shadow: Material | null) {
    const mesh = (shape: Shape | null): Mesh => {
      const made = new Mesh(formOf(shape), material)
      made.matrixAutoUpdate = false
      // le copie sono sparse per il negozio: il centro della forma non dice dove sono
      made.frustumCulled = false
      made.castShadow = !!shadow
      made.receiveShadow = true
      if (shadow) made.customDepthMaterial = shadow
      group.add(made)
      return made
    }
    this.near = mesh(near.opaque)
    this.far = mesh(far.opaque)
    this.share()
  }

  /** Si ricomincia da capo: dopo `clear` si aggiungono le copie una a una, e `done` le manda alla scheda. */
  clear(): void { this.count = 0 }
  add({ x, y, z, turn, width, height, depth, colors, label, lean = 0, toward = 0 }: Copy): void {
    if (this.count === this.rows.count) this.grow()
    const i = this.count++
    this.spots.setXYZW(i, x, y, z, turn)
    this.sizes.setXYZW(i, width, height, depth, label)
    this.leans.setXY(i, lean, toward)
    this.rows.setX(i, colors)
  }
  done(): void {
    for (const attribute of [this.spots, this.sizes, this.leans, this.rows]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, this.count * attribute.itemSize)
      attribute.needsUpdate = true
    }
    for (const { geometry } of [this.near, this.far]) (geometry as InstancedBufferGeometry).instanceCount = this.count
  }
  /** Quante copie ha adesso. */
  get size(): number { return this.count }
  /** Scrive in tre elenchi, dal posto `from`, la scatola di ogni copia: lo stesso posto, la stessa pendenza, e le tre misure se la forma è grande `box`. */
  boxes({ spots, sizes, leans }: Readonly<Record<'spots' | 'sizes' | 'leans', Float32Array>>, from: number, [width, depth, height]: readonly [number, number, number]): void {
    const { array } = this.sizes
    spots.set((this.spots.array as Float32Array).subarray(0, this.count * 4), from * 4)
    leans.set((this.leans.array as Float32Array).subarray(0, this.count * 2), from * 2)
    for (let i = 0, at = from * 4; i < this.count * 4; i += 4, at += 4) {
      sizes[at] = array[i] * width
      sizes[at + 1] = array[i + 1] * height
      sizes[at + 2] = array[i + 2] * depth
    }
  }
  show(near: boolean): void {
    this.near.visible = near && this.count > 0
    this.far.visible = !near && this.count > 0
  }

  private grow(): void {
    const bigger = (old: InstancedBufferAttribute, next: Float32Array | Uint16Array): InstancedBufferAttribute => { next.set(old.array); return new InstancedBufferAttribute(next, old.itemSize) }
    const size = this.rows.count * 2
    this.spots = bigger(this.spots, new Float32Array(size * 4))
    this.sizes = bigger(this.sizes, new Float32Array(size * 4))
    this.leans = bigger(this.leans, new Float32Array(size * 2))
    this.rows = bigger(this.rows, new Uint16Array(size))
    this.share()
  }
  private share(): void {
    for (const attribute of [this.spots, this.sizes, this.leans, this.rows]) attribute.setUsage(DynamicDrawUsage)
    for (const { geometry } of [this.near, this.far]) {
      // un attributo più grande è un attributo nuovo: quello vecchio va liberato con la forma
      geometry.dispose()
      geometry.setAttribute('aSpot', this.spots)
      geometry.setAttribute('aSize', this.sizes)
      geometry.setAttribute('aLean', this.leans)
      geometry.setAttribute('aRow', this.rows)
    }
  }
  dispose(): void {
    for (const mesh of [this.near, this.far]) { this.group.remove(mesh); mesh.geometry.dispose() }
  }
}

/** Una forma, come la vuole la scheda grafica, ancora senza copie. */
export function formOf(shape: Shape | null): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  geometry.instanceCount = 0
  if (!shape) return geometry
  geometry.setAttribute('position', new BufferAttribute(shape.at, 3))
  geometry.setAttribute('normal', new BufferAttribute(shape.normals, 4, true))
  geometry.setAttribute('aData', new BufferAttribute(shape.data, 4))
  geometry.setAttribute('aLabel', new BufferAttribute(shape.label ?? new Float32Array((shape.at.length / 3) * 2), 2))
  geometry.setIndex(new BufferAttribute(shape.index, 1))
  return geometry
}
