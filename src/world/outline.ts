// Il contorno di ciò che il mouse indica e di ciò che è scelto (docs/tecnica/negozio-3d.md, 6.3; AS-101): una riga chiara con un filo scuro
// fuori, spessa uguale a qualunque distanza. Prima si segna dove sta la cosa; poi la si ridisegna spostata di poco in ogni direzione, e se ne
// tiene solo ciò che esce dal segno. *Perché non gonfiarla:* agli spigoli vivi di uno scaffale la riga resterebbe aperta.
import { AlwaysStencilFunc, BufferGeometry, Group, Mesh, NotEqualStencilFunc, ReplaceStencilOp, ShaderMaterial, Vector2, Vector3 } from 'three'
import type { InstancedBufferGeometry, IUniform, Matrix4 } from 'three'
import { getFurniture } from '../catalog'
import type { Thing } from '../shared/world'
import type { Cast } from './cast'
import type { Furniture } from './furniture'
import type { Goods } from './goods'
import type { Recipe } from './materials'
import { TURNED } from './materials'
import type { Placed } from './merge'
import { geometryOf, merge } from './merge'
import type { Shape } from './model'
import { bytesOf } from './palette'
import type { Parcels } from './parcels'
import type { Playback } from './playback'
import type { ShopSign } from './shop-sign'
import { shapeOf } from './shaper'
import { sameThing } from './things'
import type { Truck } from './truck'

/** Quanto è spessa la riga chiara, in punti della pagina, su ciò che si indica e su ciò che è scelto; e il filo scuro che ha fuori. */
export const WIDE = { over: 1.5, selected: 3 } as const, RIM = 1
type Rank = keyof typeof WIDE
const LIGHT = '#ffffff', DARK = '#103536'

/** In quante direzioni si sposta la cosa per farne la riga. */
const WAYS = 8
export interface Shift { readonly x: number; readonly y: number; readonly dark: boolean }
/** Di quanto si sposta ogni copia, in punti della pagina. Le chiare vengono per prime: a quelle scure resta solo ciò che sta fuori. */
export function shiftsFor(wide: number): Shift[] {
  const ring = (far: number, dark: boolean): Shift[] => Array.from({ length: WAYS }, (_, i) => ({ x: Math.cos((i * 2 * Math.PI) / WAYS) * far, y: Math.sin((i * 2 * Math.PI) / WAYS) * far, dark }))
  // una cosa più sottile della riga, senza l'anello di mezzo, lascerebbe un vuoto
  return [...(wide > 2 ? ring(wide / 2, false) : []), ...ring(wide, false), ...ring(wide + RIM, true)]
}
/** Al massimo tante copie. */
const MOST = 3 * WAYS

/**
 * La riga si disegna un filo più avanti della cosa, tre volte il suo spessore: per terra, davanti alla base, il pavimento la coprirebbe. Chi
 * sta davvero davanti la copre lo stesso.
 */
const AHEAD = 3
const color = (name: string): string => `vec3(${bytesOf(name).map((value) => (value / 255).toFixed(4)).join(', ')})`

/** La cosa com'è, o le sue copie spostate, dalla ricetta di chi la disegna: così segue le ante che si aprono, chi cammina e le porte del camion. */
function shaderFor(recipe: Recipe, line: boolean): { vertexShader: string; fragmentShader: string } {
  return {
    vertexShader: /* glsl */ `
      attribute vec4 aData;
      ${TURNED}
      ${recipe.head}
      uniform vec2 uSize; uniform vec3 uShifts[${MOST}]; varying float vDark;
      void main() {
        ${recipe.start}
        vec3 transformed = position;
        ${recipe.place}
        vec4 seen = modelViewMatrix * vec4(transformed, 1.0);
        gl_Position = projectionMatrix * seen;
        vDark = 0.0;
        ${line ? /* glsl */ `
        vec3 shift = uShifts[gl_InstanceID];
        vDark = shift.z;
        gl_Position.xy += shift.xy * 2.0 / uSize * gl_Position.w;
        float point = 2.0 * gl_Position.w / (projectionMatrix[1][1] * uSize.y), closer = seen.z + length(shift.xy) * point * ${AHEAD.toFixed(1)};
        gl_Position.z = (projectionMatrix[2][2] * closer + projectionMatrix[3][2]) / -closer * gl_Position.w;` : ''}
      }`,
    // i colori sono già quelli dello schermo: niente luce, e niente correzioni
    fragmentShader: `varying float vDark; void main() { gl_FragColor = vec4(vDark > 0.5 ? ${color(DARK)} : ${color(LIGHT)}, 1.0); }`,
  }
}

/** Dopo i vetri e le sagome, prima delle scritte. */
const ORDER = 30

/** Una riga: il segno e le sue copie, che hanno la stessa forma. `bit`: ognuna segna nel suo, così due righe non si cancellano a vicenda. */
class Line {
  private readonly mark: Mesh
  private readonly copies: Mesh
  constructor(group: Group, recipe: Recipe, size: IUniform<Vector2>, wide: number, bit: number, order: number) {
    const shifts = shiftsFor(wide), uniforms = { ...recipe.uniforms, uSize: size, uShifts: { value: Array.from({ length: MOST }, (_, i) => new Vector3(shifts[i]?.x ?? 0, shifts[i]?.y ?? 0, Number(shifts[i]?.dark ?? false))) } }
    const mesh = (line: boolean, count: number): Mesh => {
      const made = new Mesh(new BufferGeometry(), new ShaderMaterial({
        ...shaderFor(recipe, line), uniforms, transparent: true, depthWrite: false, depthTest: line, colorWrite: line,
        stencilWrite: true, stencilRef: bit, stencilFuncMask: bit, stencilWriteMask: bit, stencilFunc: line ? NotEqualStencilFunc : AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
      }))
      made.matrixAutoUpdate = made.visible = made.frustumCulled = false
      made.renderOrder = order + Number(line)
      made.onBeforeRender = () => { (made.geometry as InstancedBufferGeometry).instanceCount = count }
      group.add(made)
      return made
    }
    this.mark = mesh(false, 1)
    this.copies = mesh(true, shifts.length)
  }
  show(geometry: InstancedBufferGeometry | null): void {
    this.mark.geometry.dispose()
    this.mark.geometry = this.copies.geometry = geometry ?? new BufferGeometry()
    this.mark.visible = this.copies.visible = !!geometry
  }
  /** Dove sta ciò che si muove tutto intero, come il camion. */
  follow(matrix: Matrix4): void {
    for (const mesh of [this.mark, this.copies]) {
      mesh.matrix.copy(matrix)
      mesh.matrixWorldNeedsUpdate = true
    }
  }
  dispose(): void {
    this.mark.geometry.dispose()
    for (const { material } of [this.mark, this.copies]) (material as ShaderMaterial).dispose()
  }
}

/** Le cose da contornare che si muovono in modo diverso: ognuna ha la ricetta di chi la disegna. */
const KINDS = ['things', 'people', 'truck'] as const
type Kind = (typeof KINDS)[number]
/** Una cosa da contornare. `same`: finché sono gli stessi oggetti la sua forma non cambia. `matrix`: dove sta, se si muove tutta intera. */
export interface Subject { readonly kind: Kind; readonly same: readonly unknown[]; readonly shape: () => InstancedBufferGeometry | null; readonly matrix?: Matrix4 }
export interface Around {
  readonly play: Playback; readonly furniture: Furniture; readonly parcels: Pick<Parcels, 'boxesOf'>; readonly goods: Pick<Goods, 'shownOn' | 'volumesOn'>; readonly cast: Pick<Cast, 'figure'> | null; readonly truck: Pick<Truck, 'figure'>
  readonly front: { readonly sign: Pick<ShopSign, 'shape' | 'spots'> }
}

/** Un rettangolo per terra, largo e profondo così. */
const carpet = (width: number, depth: number): Shape => shapeOf([{ at: [0, 0, 0], size: [width, 0.01, depth], zone: 0, skip: ['bottom', 'left', 'right', 'front', 'back'] }])
/** La stessa forma, stretta in pianta; o più piccola in tutto. */
const narrower = (shape: Shape, wide: number, tall = 1): Shape => ({ ...shape, at: shape.at.map((value, i) => value * (i % 3 === 1 ? tall : wide)) })

/** Com'è fatta la cosa da contornare, adesso. `null` se non si vede: non c'è più, o sta su un altro piano. */
export function subjectOf(thing: Thing, { play, furniture, parcels, goods, cast, truck, front: { sign } }: Around, floor: number, near: boolean): Subject | null {
  const { shop, motion, rows } = play
  const person = (who: number | undefined): Subject | null => {
    const row = who === undefined ? undefined : rows.get(who), figure = row === undefined || motion.floor(row) !== floor ? null : cast?.figure(row, near)
    return figure ? { kind: 'people', ...figure } : null
  }
  const things = (same: readonly unknown[], list: () => readonly Placed[]): Subject => ({ kind: 'things', same, shape: () => { const merged = merge(list()); return merged && geometryOf(merged) } })
  const { plain } = furniture

  if ('person' in thing) return person(shop.personById(thing.person)?.who)
  if ('owner' in thing) return person(shop.owner()?.who)
  if ('truck' in thing) {
    const figure = floor === 0 ? truck.figure(near) : null
    return figure && { kind: 'truck', ...figure }
  }
  if ('dock' in thing) {
    const { dockCells } = shop, cell = carpet(1, 1)
    return things([dockCells, floor], () => dockCells.filter((one) => one.floor === floor).map(({ col, row }) => ({ shape: cell, x: col - 0.5, y: 0, z: row - 0.5, turn: 0, colors: 0, thing: plain })))
  }
  // tutte le insegne sono la stessa cosa: si cambiano insieme
  if ('sign' in thing) {
    const { shape, spots } = sign, seen = spots.filter(({ size }) => size > 0)
    return shape && seen.length ? things([shape, spots], () => seen.map(({ x, y, z, turn, size }) => ({ shape: size === 1 ? shape : narrower(shape, size, size), x, y, z, turn, colors: 0, thing: plain }))) : null
  }
  if (!('furniture' in thing)) return null
  const slot = shop.furnitureById(thing.furniture)?.slot, kept = slot === undefined ? null : furniture.get(slot)
  if (slot === undefined || !kept || kept.look.place.floor !== floor) return null
  const { at, model, look } = kept
  // ciò che è dipinto per terra ha il contorno del posto che occupa: di un parcheggio, non di ogni striscia
  if (getFurniture(look.model).stands === 'yard') return things([kept], () => [{ shape: carpet(at.width, at.depth), x: at.x, y: 0, z: at.z, turn: 0, colors: 0, thing: plain }])
  const boxes = parcels.boxesOf(slot)
  if (boxes) return things([boxes.spots], () => boxes.spots.flatMap(({ x, z, turn, wide }) => (boxes.model.near.opaque ? [{ shape: narrower(boxes.model.near.opaque, wide), x, y: 0, z, turn, colors: 0, thing: plain }] : [])))
  const { opaque, glass } = near ? model.near : model.far, open = !model.near.glass && look.state === 'ready'
  // anche la merce fa parte di ciò che si vede: senza, la riga le passerebbe davanti. Dietro un vetro non sporge mai
  return things([kept, near, open ? goods.shownOn(slot, look.shelves.length) : ''], () => [opaque, glass, open ? shapeOf(goods.volumesOn(slot, model)) : null].flatMap((shape) => (shape ? [{ shape, x: at.x, y: 0, z: at.z, turn: at.turn, colors: 0, thing: kept.thing }] : [])))
}

/** La stessa cosa, su qualunque ripiano. */
const together = (a: Thing | null, b: Thing | null): boolean => sameThing(a, b) || (!!a && !!b && 'furniture' in a && 'furniture' in b && a.furniture === b.furniture)
const RANKS: readonly Rank[] = ['over', 'selected']

export class Outline {
  readonly group = new Group()
  private readonly size = { value: new Vector2(1, 1) }
  private readonly lines: Readonly<Record<Rank, Readonly<Partial<Record<Kind, Line>>>>>
  private readonly drawn: Record<Rank, Subject | null> = { over: null, selected: null }

  /** Come si mettono al loro posto una persona e il camion: `null` se il loro file non c'è. */
  constructor(things: Recipe, people: Recipe | null, truck: Recipe | null) {
    const of = (rank: Rank, bit: number, order: number): Readonly<Partial<Record<Kind, Line>>> => {
      const line = (recipe: Recipe): Line => new Line(this.group, recipe, this.size, WIDE[rank], bit, order)
      return { things: line(things), ...(people && { people: line(people) }), ...(truck && { truck: line(truck) }) }
    }
    // il primo bit lo usano le sagome (`materials.ts`)
    this.lines = { over: of('over', 2, ORDER), selected: of('selected', 4, ORDER + 2) }
  }

  /** Un fotogramma. Ciò che è scelto resta contornato anche se il mouse ci torna sopra: più spesso, e una volta sola. */
  update({ over, selected }: { readonly over: Thing | null; readonly selected: Thing | null }, around: Around, view: { readonly floor: number; readonly near: boolean; readonly width: number; readonly height: number }): void {
    this.size.value.set(view.width, view.height)
    const things: Readonly<Record<Rank, Thing | null>> = { over: together(over, selected) ? null : over, selected }
    for (const rank of RANKS) {
      const thing = things[rank], now = thing && subjectOf(thing, around, view.floor, view.near), before = this.drawn[rank]
      if (now?.matrix) this.lines[rank][now.kind]?.follow(now.matrix)
      if (now?.kind === before?.kind && now?.same.length === before?.same.length && (now?.same.every((one, i) => one === before?.same[i]) ?? true)) continue
      this.drawn[rank] = now
      for (const kind of KINDS) this.lines[rank][kind]?.show(now?.kind === kind ? now.shape() : null)
    }
  }

  dispose(): void { for (const rank of RANKS) for (const line of Object.values(this.lines[rank])) line.dispose() }
}
