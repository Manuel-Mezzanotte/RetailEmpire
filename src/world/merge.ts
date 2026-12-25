// Le cose ferme fuse in quadri (docs/tecnica/negozio-3d.md, 3 e 4.1): una forma sola per tutto ciò che sta in un pezzo di terreno,
// qualunque sia il numero di tipi diversi.
import { BufferAttribute, InstancedBufferGeometry } from 'three'
import type { Shape } from './model'

/** Una forma da fondere: dove sta, di quanto è girata, che riga ha nella tabella dei colori e in quella delle cose. */
export interface Placed { readonly shape: Shape; readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly colors: number; readonly thing: number }

/** 24 byte a vertice: posto 12, normale 4, zona parte ombra riserva 4, righe delle due tabelle 4. */
export interface Merged {
  readonly at: Float32Array
  readonly normals: Int8Array
  readonly data: Uint8Array
  /** Due numeri a vertice: la riga dei colori e quella della cosa. */
  readonly rows: Uint16Array
  readonly index: Uint16Array | Uint32Array
}

/** Il lato dei quadri, in metri: piccoli da vicino, dove devono essere svelti da rifare; grandi da lontano, dove si vedono tutti. */
export const NEAR_TILE = 8, FAR_TILE = 24

/** Ogni piano ha posto per 64 × 64 quadri, contati da un po' fuori dall'isolato. */
const ACROSS = 64, OUTSIDE = 8
export const TILES_PER_FLOOR = ACROSS * ACROSS
/** Un numero per ogni quadro, piano per piano: due cose con lo stesso numero stanno nella stessa forma. */
export function tileOf(x: number, z: number, floor: number, size: number): number {
  return floor * TILES_PER_FLOOR + (Math.floor(z / size) + OUTSIDE) * ACROSS + Math.floor(x / size) + OUTSIDE
}

export function merge(list: readonly Placed[]): Merged | null {
  let vertices = 0, corners = 0
  for (const { shape } of list) { vertices += shape.at.length / 3; corners += shape.index.length }
  if (!vertices) return null
  const merged: Merged = {
    at: new Float32Array(vertices * 3), normals: new Int8Array(vertices * 4), data: new Uint8Array(vertices * 4), rows: new Uint16Array(vertices * 2),
    index: vertices > 65_535 ? new Uint32Array(corners) : new Uint16Array(corners),
  }
  let first = 0, corner = 0
  for (const { shape, x, y, z, turn, colors, thing } of list) {
    const cos = Math.cos(turn), sin = Math.sin(turn), count = shape.at.length / 3
    const { at, normals, index } = shape
    for (let i = 0; i < count; i++) {
      const to = first + i, px = at[i * 3], pz = at[i * 3 + 2], nx = normals[i * 4], nz = normals[i * 4 + 2]
      merged.at[to * 3] = px * cos + pz * sin + x
      merged.at[to * 3 + 1] = at[i * 3 + 1] + y
      merged.at[to * 3 + 2] = -px * sin + pz * cos + z
      merged.normals[to * 4] = Math.round(nx * cos + nz * sin)
      merged.normals[to * 4 + 1] = normals[i * 4 + 1]
      merged.normals[to * 4 + 2] = Math.round(-nx * sin + nz * cos)
      merged.rows[to * 2] = colors
      merged.rows[to * 2 + 1] = thing
    }
    merged.data.set(shape.data, first * 4)
    for (let i = 0; i < index.length; i++) merged.index[corner + i] = index[i] + first
    first += count
    corner += index.length
  }
  return merged
}

/** Le ante aperte escono dal quadro: di tanto, in metri. */
const DOOR_REACH = 1

/** Una forma fusa, come la vuole la scheda grafica. */
export function geometryOf(merged: Merged): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  geometry.instanceCount = 1
  geometry.setAttribute('position', new BufferAttribute(merged.at, 3))
  geometry.setAttribute('normal', new BufferAttribute(merged.normals, 4, true))
  geometry.setAttribute('aData', new BufferAttribute(merged.data, 4))
  geometry.setAttribute('aRows', new BufferAttribute(merged.rows, 2))
  geometry.setIndex(new BufferAttribute(merged.index, 1))
  geometry.computeBoundingSphere()
  if (geometry.boundingSphere) geometry.boundingSphere.radius += DOOR_REACH
  return geometry
}
