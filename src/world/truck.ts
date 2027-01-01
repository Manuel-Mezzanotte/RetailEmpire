// Il camion delle consegne (ME-34, AS-101; docs/tecnica/negozio-3d.md, 4.5): un pezzo solo, con le ruote che girano, quelle davanti che
// sterzano, e le due porte dietro che si aprono. Dove sta lo dice `driving.ts`.
import type { InstancedBufferGeometry, Mesh } from 'three'
import { Group, Matrix4, Vector2, Vector4 } from 'three'
import { TRUCK } from '../shared/frame'
import type { Driving } from './driving'
import { SIZE, drivingOf } from './driving'
import { castFrom, copies, meshOf } from './furniture'
import type { Marks } from './marks'
import type { Recipe, Wardrobe } from './materials'
import type { Placed } from './merge'
import { geometryOf, merge } from './merge'
import type { Board, Form, Model, Pack, Shape } from './model'
import type { Palette } from './palette'
import type { Playback } from './playback'

const PIECE = 'truck'
/** Le parti mobili, nell'ordine dei loro numeri: i due assi delle ruote e le due porte (modelli.md, 3.2). */
const PARTS = [1, 2, 3, 4] as const
interface Part { readonly kind: 'roll' | 'turn'; readonly amount?: number; readonly radius?: number; readonly x: number; readonly y: number; readonly z: number }
interface Load { readonly x: number; readonly y: number; readonly z: number; readonly size: readonly [width: number, depth: number, high: number]; readonly back: boolean }
/** Di quanto l'ombra che ha sotto è più grande di lui, in metri: metà da ogni lato. */
const SOFT = 0.5
/** All'apertura, se non c'è, lo si disegna una volta sola qui, sotto terra: la scheda prepara tutto, e alla prima consegna non c'è uno scatto. */
const UNDER = -50, AWAY: Driving = { x: 0, z: 0, turn: 0, rolled: 0, steer: 0, open: 0 }

/** Un asse gira intorno alla sua lunghezza, una porta intorno al suo cardine. Le ruote davanti in più sterzano, ognuna intorno a sé. */
const recipeFor = (pivots: readonly Vector4[], turns: Float32Array, steer: Vector2): Recipe => ({
  name: 'truck', uniforms: { uPivots: { value: pivots }, uTurns: { value: turns }, uSteer: { value: steer } },
  head: `attribute vec2 aRows; uniform vec4 uPivots[${PARTS.length}]; uniform float uTurns[${PARTS.length}]; uniform vec2 uSteer;`,
  start: /* glsl */ `
    float row = aRows.x; int part = int(aData.y + 0.5) - 1;
    vec4 pivot = part < 0 ? vec4(0.0) : uPivots[part]; float angle = part < 0 ? 0.0 : uTurns[part];`,
  normal: /* glsl */ `
    if (pivot.w > 0.5) objectNormal.zy = turned(objectNormal.zy, angle); else objectNormal.xz = turned(objectNormal.xz, angle);
    if (part == 0) objectNormal.xz = turned(objectNormal.xz, uSteer.x);`,
  place: /* glsl */ `
    transformed -= pivot.xyz;
    if (pivot.w > 0.5) transformed.zy = turned(transformed.zy, angle); else transformed.xz = turned(transformed.xz, angle);
    transformed += pivot.xyz;
    if (part == 0) { vec2 pin = vec2(transformed.x < 0.0 ? -uSteer.y : uSteer.y, pivot.z); transformed.xz = turned(transformed.xz - pin, uSteer.x) + pin; }`,
})
/** A che distanza dal mezzo del camion sta il centro di una ruota davanti: lì sterza. */
function wheelAt({ at, data }: Shape): number {
  let inner = Infinity, outer = 0
  for (let i = 0; i < at.length / 3; i++) if (data[i * 4 + 1] === PARTS[0]) { inner = Math.min(inner, Math.abs(at[i * 3])); outer = Math.max(outer, Math.abs(at[i * 3])) }
  return (inner + outer) / 2
}

export class Truck {
  readonly group = new Group()
  /** Com'è adesso; `null` se non c'è. */
  now: Driving | null = null
  /** Com'è fatto, con le porte chiuse: serve a chi lo indica con il mouse. `null` se il modello non è arrivato. */
  readonly model: Pick<Model, 'near' | 'boards'> | null = null
  /** Il piano del cassone: lì stanno i colli ancora a bordo (ME-35). */
  readonly hold: Board | null = null
  /** Come si muovono le sue parti: con questa si disegna anche il suo contorno. */
  readonly recipe: Recipe | null = null
  private readonly forms: { readonly near: Form; readonly far: Form } | null
  private readonly parts: readonly Part[] = []
  private readonly turns = new Float32Array(PARTS.length)
  /** Quanto sterzano le ruote davanti, e dove. */
  private readonly steer = new Vector2()
  private readonly matrix = new Matrix4()
  private readonly near: Mesh | null = null
  private readonly far: Mesh | null = null
  private isNear = true

  constructor(pack: Pack | null, palette: Palette, wardrobe: Wardrobe) {
    this.forms = pack?.pieces.get(PIECE) ?? null
    if (!pack || !this.forms) return
    const { near, far } = this.forms
    this.model = { near, boards: [] }
    const { x, y, z, size: [width, depth, clear], back } = pack.notes.get(`${PIECE}_load_1`) as unknown as Load
    this.hold = { shelf: 1, x, y, z, width, depth, clear, back }
    this.parts = PARTS.map((number) => pack.notes.get(`${PIECE}_pivot_${number}`) as unknown as Part)
    if (near.opaque) this.steer.y = wheelAt(near.opaque)
    const recipe = recipeFor(this.parts.map(({ kind, x, y, z }) => new Vector4(x, y, z, kind === 'roll' ? 1 : 0)), this.turns, this.steer)
    this.recipe = recipe
    const colors = palette.add(pack.zones, ({ start }) => start), material = wardrobe.opaque(recipe)
    const mesh = (form: Form): Mesh | null => {
      const merged = merge(placed(form, colors))
      if (!merged) return null
      const made = meshOf(merged, material)
      made.receiveShadow = true
      this.group.add(made)
      return made
    }
    this.near = mesh(near)
    this.far = mesh(far)
    if (this.far) castFrom(this.far, wardrobe.shadow(recipe), () => !this.isNear)
  }

  /** Un fotogramma. `true`: si è mosso, e le ombre sono da rifare. */
  update({ rows, motion, clock }: Playback, near: boolean): boolean {
    const row = rows.get(TRUCK), before = this.now, now = row === undefined ? null : drivingOf(motion, row, clock.time)
    this.now = now
    this.isNear = near
    this.show(now)
    if (!now || !before) return now !== before
    return now.x !== before.x || now.z !== before.z || now.turn !== before.turn || now.open !== before.open
  }
  private show(now: Driving | null): void {
    const seen = !!now || !this.prepared
    this.prepared = true
    if (this.near) this.near.visible = seen && this.isNear
    if (this.far) { this.far.visible = seen; copies(this.far, this.isNear ? 0 : 1) }
    if (!seen) return
    const { x, z, turn, rolled, steer, open } = now ?? AWAY
    this.steer.x = steer
    this.parts.forEach(({ kind, amount = 0, radius = 1 }, i) => { this.turns[i] = kind === 'roll' ? (rolled / radius) % (Math.PI * 2) : (open * amount * Math.PI) / 180 })
    this.matrix.makeRotationY(turn).setPosition(x, now ? 0 : UNDER, z)
    for (const mesh of [this.near, this.far]) if (mesh) {
      mesh.matrix.copy(this.matrix)
      mesh.matrixWorldNeedsUpdate = true
      mesh.frustumCulled = !!now
    }
  }
  private prepared = false

  /** La sua ombra morbida per terra: da sola se le ombre non ci sono, e se ci sono lo tiene attaccato all'asfalto. */
  mark(marks: Marks, alpha: number): void {
    const { now, forms } = this
    if (now && forms) marks.add({ shape: 'shade', x: now.x, z: now.z, turn: now.turn, width: SIZE.width + SOFT, length: SIZE.length + SOFT, alpha })
  }

  /** Ciò che serve per contornarlo: la sua forma, e dove sta mentre si muove. `null` se non si vede. */
  figure(near: boolean): { readonly same: readonly unknown[]; readonly shape: () => InstancedBufferGeometry | null; readonly matrix: Matrix4 } | null {
    const { now, forms, matrix } = this
    if (!now || !forms) return null
    return { same: [this, near], shape: () => { const merged = merge(placed(near ? forms.near : forms.far, 0)); return merged && geometryOf(merged) }, matrix }
  }

  dispose(): void { for (const mesh of [this.near, this.far]) mesh?.geometry.dispose() }
}
const placed = ({ opaque }: Form, colors: number): Placed[] => (opaque ? [{ shape: opaque, x: 0, y: 0, z: 0, turn: 0, colors, thing: 0 }] : [])
