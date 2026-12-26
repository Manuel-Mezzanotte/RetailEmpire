// Dove si vede davvero il corpo di una persona: il conto della scheda grafica rifatto qui, con i numeri che riceve (docs/tecnica/
// negozio-3d.md, 4.4). Non passa da nessuna funzione di `people.ts`: serve a controllarle.
import type { Cast } from '../../src/world/cast'
import type { PeopleModel, Point } from '../../src/world/model'

/** Il corpo e ciò che ha addosso il proprietario: di tutti i vestiti basta uno, la forma è quella. */
const WORN = ['body', 'top_hoodie', 'pants_jeans', 'shoes_low', 'hair_quiff']

export function bodiesOf(cast: Cast, model: PeopleModel) {
  const table = cast.recipe.uniforms.uWho.value as { image: { data: Float32Array } }, { bones, poses, soles } = model, step = bones.length * 12
  const turned = (line: number, bone: number, [x, y, z]: Point): Point => {
    const at = line * step + bone * 12
    return [0, 4, 8].map((k) => poses[at + k] * x + poses[at + k + 1] * y + poses[at + k + 2] * z + poses[at + k + 3]) as unknown as Point
  }
  // in ogni posa, la media di tutti i vertici
  const middles = Array.from({ length: poses.length / step }, () => [0, 0])
  let many = 0
  for (const name of WORN) {
    const wear = model.pieces.get(name)?.far
    if (!wear) throw new Error(`in people.glb manca ${name}`)
    for (let i = 0; i < wear.at.length / 3; i++) {
      const p = [wear.at[i * 3], wear.at[i * 3 + 1], wear.at[i * 3 + 2]] as const, first = wear.bones[i * 4 + 2] / 255
      many++
      middles.forEach((sum, line) => {
        for (const [bone, weight] of [[wear.bones[i * 4], first], [wear.bones[i * 4 + 1], 1 - first]]) {
          if (weight <= 0) continue
          const [x, , z] = turned(line, bone, p)
          sum[0] += weight * x
          sum[1] += weight * z
        }
      })
    }
  }

  /** Un punto detto posa per posa, portato nel negozio come fa la scheda grafica: due pose mescolate, poi altezza, verso e posto. */
  const placed = (row: number, at: (line: number) => Point): Point => {
    const [x, , z, yaw, before, now, weight, , height] = table.image.data.subarray(row * 16, row * 16 + 16), out = [0, 0, 0]
    for (const [line, much] of [[now, weight], [before, 1 - weight]]) {
      const whole = Math.floor(line), part = line - whole
      for (const [one, some] of [[whole, 1 - part], [whole + 1, part]]) if (much * some > 0) at(one).forEach((value, k) => { out[k] += much * some * value * height })
    }
    const cos = Math.cos(yaw), sin = Math.sin(yaw)
    return [x + out[0] * cos + out[2] * sin, out[1], z - out[0] * sin + out[2] * cos]
  }
  return {
    /** Il centro del corpo di chi sta in 0, 0 e guarda a sud, in una riga delle pose. */
    inPose: (line: number): readonly [x: number, z: number] => [middles[line][0] / many, middles[line][1] / many],
    /** Un punto attaccato a un osso, in metri nel negozio. */
    point: (row: number, bone: string, at: Point): Point => placed(row, (line) => turned(line, bones.indexOf(bone), at)),
    /** Il centro del corpo: x e z. */
    middle: (row: number): readonly [x: number, z: number] => { const [x, , z] = placed(row, (line) => [middles[line][0] / many, 0, middles[line][1] / many]); return [x, z] },
    /** Le due suole, senza il passetto con cui `Feet` le tiene ferme. */
    feet: (row: number): readonly Point[] => (['foot_l', 'foot_r'] as const).map((bone, side) => placed(row, (line) => turned(line, bones.indexOf(bone), soles[side]))),
    /** I punti del corpo che stanno più in basso di `height` metri. */
    below(row: number, height: number): readonly Point[] {
      const out: Point[] = []
      for (const name of WORN) {
        const { at, bones: its } = model.pieces.get(name)!.far
        for (let i = 0; i < at.length / 3; i++) {
          const p = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]] as const, first = its[i * 4 + 2] / 255
          const spot = placed(row, (line) => { const a = turned(line, its[i * 4], p), b = turned(line, its[i * 4 + 1], p); return [0, 1, 2].map((k) => a[k] * first + b[k] * (1 - first)) as unknown as Point })
          if (spot[1] < height) out.push(spot)
        }
      }
      return out
    },
    palms: (row: number): readonly Point[] => (['hand_l', 'hand_r'] as const).map((bone, side) => placed(row, (line) => turned(line, bones.indexOf(bone), model.palms[side]))),
  }
}
