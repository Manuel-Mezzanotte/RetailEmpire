// Gli arredi (docs/tecnica/negozio-3d.md, 4.1): fusi in quadri, con una tabella che dice di ognuno se si vede e di quanto sono aperte le
// ante. Posare, spostare o vendere rifà solo i quadri toccati; aprire un'anta scrive un numero.
import { Group, Mesh } from 'three'
import type { InstancedBufferGeometry, Material } from 'three'
import { getFurniture } from '../catalog'
import type { Edge, Slot, Tint } from '../shared/basics'
import type { FurnitureLook, StructureLook } from '../shared/frame'
import type { Zone } from '../shared/models'
import { TINTS } from '../shared/tints'
import { tightened } from './fitting'
import type { Extent, Standing } from './grid'
import { ahead, standing, toGround } from './grid'
import { isPavement } from './ground'
import type { Marks } from './marks'
import type { Recipe, Wardrobe } from './materials'
import type { Merged, Placed } from './merge'
import { FAR_TILE, NEAR_TILE, TILES_PER_FLOOR, geometryOf, merge, tileOf } from './merge'
import type { Form, Model } from './model'
import type { Library } from './models'
import type { Palette } from './palette'
import { ThingTable } from './palette'
import type { Here, Tight } from './walls'
import { LOOSE, WallMap } from './walls'

/** Un arredo com'è adesso nei quadri, o in attesa di entrarci. */
export interface Kept {
  look: FurnitureLook
  readonly at: Standing
  /** Com'è fatto, già stretto fra i muri che ha intorno. */
  readonly model: Model
  readonly tight: Tight
  /** Il modello da cui viene: se nella libreria adesso ce n'è un altro, questa è ancora la scatola di chi gioca senza rete. */
  readonly from: Model
  /** Le sue righe nella tabella dei colori e in quella degli arredi. */
  readonly colors: number
  readonly thing: number
  readonly tiles: { readonly near: number; readonly far: number }
  /** Lo si ha in mano: al suo posto non si vede. */
  hidden: boolean
}
export type StandingFurniture = Pick<Kept, 'look' | 'at' | 'model'>
type Detail = 'near' | 'far'
const DETAILS: readonly Detail[] = ['near', 'far']
interface Tile { readonly opaque: Mesh | null; readonly glass: Mesh | null }

/** I due colori del negozio. */
export interface Company { readonly main: string; readonly second: string }
export const companyOf = ({ main, second }: { readonly main: Tint; readonly second: Tint }): Company => ({ main: TINTS[main].color, second: TINTS[second].color })

/** Il colore vero di una zona: quello dipinto a mano, quello del negozio, oppure quello con cui il modello è nato. */
export function colorOf({ name, start }: Zone, company: Company, look?: Pick<FurnitureLook, 'paint'>): string {
  const painted = look?.paint?.[name]
  if (painted) return TINTS[painted.color].color
  return start === 'main' ? company.main : start === 'second' ? company.second : start
}

/** Un vertice dei quadri è già al suo posto: resta da nascondere l'arredo, o da muovere l'anta a cui appartiene. */
function recipeFor(things: ThingTable): Recipe {
  return {
    name: 'tiles', uniforms: { uThings: { value: things.texture } },
    head: 'attribute vec2 aRows; uniform highp sampler2D uThings;',
    start: /* glsl */ `
      float row = aRows.x; int thing = int(aRows.y + 0.5), part = int(aData.y + 0.5);
      vec4 move = part > 0 ? texelFetch(uThings, ivec2(part, thing), 0) : vec4(0.0);`,
    normal: 'if (part > 0 && move.w < 0.5) objectNormal.xz = turned(objectNormal.xz, move.z);',
    place: /* glsl */ `
      if (part > 0) {
        if (move.w < 0.5) transformed.xz = move.xy + turned(transformed.xz - move.xy, move.z);
        else if (move.w < 1.5) transformed.xz += move.xy;
        else transformed.y += move.z;
      }
      if (texelFetch(uThings, ivec2(0, thing), 0).x < 0.5) transformed = vec3(0.0, -500.0, 0.0);`,
  }
}

export class Furniture {
  readonly group = new Group()
  private readonly things = new ThingTable()
  /** Come un arredo si mette al suo posto: serve anche a chi lo disegna fuori dai quadri. */
  readonly recipe = recipeFor(this.things)
  /** La riga di tutto ciò che non ha ante e non si nasconde mai: le strisce del piazzale, i marciapiedi. */
  readonly plain = this.things.add({ x: 0, z: 0, turn: 0, width: 1, depth: 1 }, [])
  private readonly kept = new Map<Slot, Kept>()
  /** Che cosa sta in ogni quadro, che cosa c'è disegnato, che cosa è da rifare. */
  private readonly inside: Readonly<Record<Detail, Map<number, Set<Kept>>>> = { near: new Map(), far: new Map() }
  private readonly tiles: Readonly<Record<Detail, Map<number, Tile>>> = { near: new Map(), far: new Map() }
  private readonly stale: Readonly<Record<Detail, Set<number>>> = { near: new Set(), far: new Set() }
  private readonly opaque: Material
  private readonly glass: Material
  private readonly shadow: Material
  /** I colori di ciò che sta piatto per terra: una riga per modello, non una per pezzo. */
  private readonly flat = new Map<string, number>()
  private near = true
  /** Ciò che è pagato e non è ancora pronto: resta fuori dai quadri, e lo disegna `parcels.ts` (6.4). */
  readonly waiting = new Map<Slot, Kept>()
  private walls = new WallMap({ edges: [], rooms: [], uses: [] })
  /** I modelli già stretti: ogni modello ha i suoi, uno per come lo stringono i muri. */
  private readonly narrowed = new WeakMap<Model, Map<string, Model>>()

  constructor(private readonly library: Library, private readonly palette: Palette, wardrobe: Wardrobe, private readonly company: () => Company) {
    this.opaque = wardrobe.opaque(this.recipe)
    this.glass = wardrobe.glass(this.recipe)
    this.shadow = wardrobe.shadow(this.recipe)
  }

  /** Mette un arredo com'è adesso; `null`, lo toglie. Se il suo modello deve ancora arrivare non fa niente: lo si rimette quando arriva. */
  put(slot: Slot, look: FurnitureLook | null): void {
    const before = this.kept.get(slot), tight = look && this.tightAt(look), waits = !!look && look.state !== 'ready'
    if (before && look && samePlace(before.look, look) && sameTight(before.tight, tight) && this.waiting.has(slot) === waits && before.from === this.library.furniture(look.model)) {
      // è cambiato altro: i ripiani, la coda, il colore, quanto è montato
      const painted = before.look.paint !== look.paint
      before.look = look
      if (painted) this.palette.paint(before.colors, before.model.zones, (zone) => colorOf(zone, this.company(), look))
      return
    }
    if (before) this.take(slot, before)
    const fits = look && this.fitted(look)
    if (!look || !fits) return
    const { at, model } = fits, flat = isFlat(look.model), { floor } = look.place
    const kept: Kept = {
      look, ...fits,
      colors: flat && !look.paint ? this.flatRow(look.model, model) : this.palette.add(model.zones, (zone) => colorOf(zone, this.company(), look)),
      thing: flat ? this.plain : this.things.add(at, model.doors),
      tiles: { near: tileOf(at.x, at.z, floor, NEAR_TILE), far: tileOf(at.x, at.z, floor, FAR_TILE) }, hidden: false,
    }
    this.kept.set(slot, kept)
    if (waits) { this.waiting.set(slot, kept); return }
    // il marciapiede lo disegna il terreno: qui resta solo per chi ci clicca, o ce l'ha in mano
    if (isPavement(look.model)) return
    for (const detail of DETAILS) {
      const tile = kept.tiles[detail], here = this.inside[detail].get(tile)
      if (here) here.add(kept)
      else this.inside[detail].set(tile, new Set([kept]))
      this.stale[detail].add(tile)
    }
  }
  /** Com'è fatto un arredo in quel posto, stretto fra i muri che ha intorno, e dove sta. `null` finché il suo modello non è arrivato. */
  fitted({ model: id, place }: Pick<FurnitureLook, 'model' | 'place'>): Pick<Kept, 'at' | 'model' | 'tight' | 'from'> | null {
    const from = this.library.furniture(id)
    if (!from) return null
    const extent = getFurniture(id), tight = this.tightAt({ model: id, place }), at = standing(place, extent), front = ahead(place.facing)
    if (extent.depth) return { at, model: this.fit(from, extent, tight), tight, from }
    // una cosa appesa non si stringe: viene avanti con il muro
    return { at: { ...at, x: at.x + front.x * (tight.back ?? 0), z: at.z + front.z * (tight.back ?? 0) }, model: from, tight, from }
  }
  /** Il muro di un bordo; `null` se lì non ce n'è uno. */
  wallAt(edge: Edge): Here | null { return this.walls.at(edge) }
  private tightAt({ model, place }: Pick<FurnitureLook, 'model' | 'place'>): Tight { return isFlat(model) ? LOOSE : this.walls.around(place, getFurniture(model)) }
  private fit(model: Model, extent: Extent, tight: Tight): Model {
    const all = this.narrowed.get(model) ?? new Map<string, Model>(), key = `${tight.left} ${tight.right} ${tight.back}`, made = all.get(key) ?? tightened(model, extent, tight)
    this.narrowed.set(model, all.set(key, made))
    return made
  }
  /** I muri sono cambiati. Dà gli arredi da rimettere al loro posto: quelli che adesso stanno più stretti, o più larghi. */
  between(structure: StructureLook): Slot[] {
    this.walls = new WallMap(structure)
    return [...this.kept].flatMap(([slot, { look, tight }]) => (sameTight(tight, this.tightAt(look)) ? [] : [slot]))
  }
  private take(slot: Slot, kept: Kept): void {
    this.kept.delete(slot)
    if (!this.waiting.delete(slot)) for (const detail of DETAILS) {
      this.inside[detail].get(kept.tiles[detail])?.delete(kept)
      this.stale[detail].add(kept.tiles[detail])
    }
    if (kept.thing !== this.plain) this.things.remove(kept.thing)
    if (this.flat.get(kept.look.model) !== kept.colors) this.palette.remove(kept.colors)
  }
  private flatRow(id: string, model: Model): number {
    const row = this.flat.get(id) ?? this.palette.add(model.zones, (zone) => colorOf(zone, this.company()))
    this.flat.set(id, row)
    return row
  }

  /** I colori del negozio sono cambiati: si riscrive solo la tabella (AS-23). */
  repaint(): void {
    for (const { look, model, colors } of this.kept.values()) this.palette.paint(colors, model.zones, (zone) => colorOf(zone, this.company(), look))
  }

  /** Dove sta un arredo e com'è fatto, per chi ci mette sopra la merce o ci fa passare il mouse. */
  get(slot: Slot): Readonly<Kept> | null { return this.kept.get(slot) ?? null }
  get all(): ReadonlyMap<Slot, StandingFurniture> { return this.kept }

  /** Apre una parte mobile, da 0 a 1. */
  open(slot: Slot, part: number, much: number): void {
    const kept = this.kept.get(slot)
    if (kept) this.things.open(kept.thing, part, kept.at, kept.model.doors[part - 1], much)
  }
  /** Di uno che non è ancora pronto: fin dove è già montato, in metri, e quanto si vede la sagoma sopra, da 0 a 1. */
  grow({ thing }: Kept, height: number, sketch: number): void { this.things.grow(thing, height, sketch) }
  hide(slot: Slot, hidden: boolean): void {
    const kept = this.kept.get(slot)
    if (!kept || kept.thing === this.plain) return
    kept.hidden = hidden
    this.things.show(kept.thing, !hidden)
  }

  /** L'ombra morbida ai piedi di ciò che sta in piedi, anche ancora chiuso nelle scatole, dove le ombre vere non ci sono: senza, sembrerebbe sospeso (AS-136). Un muro la ferma. */
  mark(marks: Marks, floor: number, alpha: number): void {
    for (const { look, at, tight, hidden } of this.kept.values()) {
      const { stands, width, depth } = getFurniture(look.model)
      if (!ON_GROUND.has(stands) || hidden || look.place.floor !== floor || look.state === 'ghost') continue
      const [left, right, back] = [tight.left, tight.right, tight.back].map((wall) => (wall === null ? SOFT : 0))
      marks.add({ shape: 'shade', ...toGround(at, (right - left) / 2, (SOFT - back) / 2), turn: at.turn, width: width + left + right, length: depth + back + SOFT, alpha })
    }
  }

  /** Rifà i quadri cambiati, e mostra i modelli da vicino o da lontano. `true`: le ombre sono da rifare. */
  update(near: boolean, floor: number): boolean {
    const changed = this.stale.far.size > 0
    this.near = near
    for (const detail of DETAILS) {
      for (const tile of this.stale[detail]) this.build(detail, tile)
      this.stale[detail].clear()
      for (const [number, { opaque, glass }] of this.tiles[detail]) {
        const here = Math.floor(number / TILES_PER_FLOOR) === floor, used = near === (detail === 'near')
        // la forma da lontano fa ombra sempre: quando si vedono i modelli da vicino, si disegna solo nella mappa delle ombre
        if (opaque) { opaque.visible = here && (used || detail === 'far'); copies(opaque, used ? 1 : 0) }
        if (glass) glass.visible = here && used
      }
    }
    return changed
  }

  private build(detail: Detail, number: number): void {
    const before = this.tiles[detail].get(number)
    for (const mesh of [before?.opaque, before?.glass]) if (mesh) { this.group.remove(mesh); mesh.geometry.dispose() }
    const here = this.inside[detail].get(number)
    if (!here?.size) {
      this.tiles[detail].delete(number)
      this.inside[detail].delete(number)
      return
    }
    const part = (kind: keyof Form): Merged | null => {
      const list: Placed[] = []
      for (const { at, model, colors, thing } of here) {
        const shape = model[detail][kind]
        if (shape) list.push({ shape, x: at.x, y: 0, z: at.z, turn: at.turn, colors, thing })
      }
      return merge(list)
    }
    const opaque = part('opaque'), glass = part('glass')
    const tile: Tile = { opaque: opaque && meshOf(opaque, this.opaque), glass: glass && meshOf(glass, this.glass) }
    if (tile.opaque) {
      tile.opaque.receiveShadow = true
      if (detail === 'far') castFrom(tile.opaque, this.shadow, () => !this.near)
      this.group.add(tile.opaque)
    }
    if (tile.glass) {
      tile.glass.renderOrder = GLASS_LAST
      this.group.add(tile.glass)
    }
    this.tiles[detail].set(number, tile)
  }

  dispose(): void {
    for (const detail of DETAILS) for (const { opaque, glass } of this.tiles[detail].values()) { opaque?.geometry.dispose(); glass?.geometry.dispose() }
    this.things.dispose()
  }
}

/** Di quanto l'ombra morbida di un arredo esce da sotto, in metri. */
const SOFT = 0.25
/** Chi tocca terra: ciò che è appeso, posato su un altro arredo o piatto un'ombra ai suoi piedi non ce l'ha. */
const ON_GROUND: ReadonlySet<string> = new Set(['floor', 'passage', 'outdoor'])

/** I vetri si disegnano dopo tutto ciò che è opaco. */
export const GLASS_LAST = 10

const sameTight = (a: Tight, b: Tight | null): boolean => a.left === b?.left && a.right === b.right && a.back === b.back
const samePlace = (a: FurnitureLook, b: FurnitureLook): boolean => a.id === b.id && a.model === b.model
  && a.place.col === b.place.col && a.place.row === b.place.row && a.place.floor === b.place.floor && a.place.facing === b.place.facing

/** Ciò che sta piatto sul piazzale: posti auto, corsie, marciapiedi. Ci si cammina sopra, e non fa ombra. */
export const isFlat = (id: string): boolean => getFurniture(id).stands === 'yard'

/** Una forma fusa, pronta da disegnare. */
export function meshOf(merged: Merged, material: Material): Mesh {
  const mesh = new Mesh(geometryOf(merged), material)
  mesh.matrixAutoUpdate = false
  return mesh
}
/** Quante copie se ne disegnano: 0, nessuna. */
export function copies(mesh: Mesh, count: number): void { (mesh.geometry as InstancedBufferGeometry).instanceCount = count }
/** Fa ombra anche quando nella vista non si disegna: `seen` dice se si vede. */
export function castFrom(mesh: Mesh, shadow: Material, seen: () => boolean): void {
  mesh.castShadow = true
  mesh.customDepthMaterial = shadow
  mesh.onBeforeShadow = () => copies(mesh, 1)
  mesh.onAfterShadow = () => copies(mesh, seen() ? 1 : 0)
}
