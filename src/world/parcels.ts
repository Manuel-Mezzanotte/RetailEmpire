// Dall'ordine all'arredo pronto (docs/tecnica/negozio-3d.md, 6.4; CO-55, AS-101): la sagoma di ciò che è in viaggio, le scatole di ciò che è
// arrivato, l'arredo che cresce dal basso mentre qualcuno lo monta. Quando è pronto passa ai quadri di `furniture.ts`.
import { BufferGeometry, Color, DoubleSide, Group, Mesh } from 'three'
import type { Material } from 'three'
import { WHOLE, getFurniture } from '../catalog'
import type { CatalogId, Edge, Slot, Time } from '../shared/basics'
import type { FurnitureLook } from '../shared/frame'
import { ACTION } from '../shared/frame'
import { ease } from './camera'
import type { Furniture, Kept, StandingFurniture } from './furniture'
import { GLASS_LAST } from './furniture'
import { Ghosts, LOOKS } from './ghosts'
import { cellsOf } from './grid'
import type { Recipe, Wardrobe } from './materials'
import type { Placed } from './merge'
import { geometryOf, merge } from './merge'
import type { Form, Model } from './model'
import type { Palette } from './palette'
import type { Playback } from './playback'
import { SERIES, Series } from './series'
import type { Here } from './walls'

/** La scatola di un pacco, uguale per tutti (modelli.md, 7), e quanto è larga, in metri. */
export const PARCEL = 'shapes/parcel'
const WIDE = 0.9
/** Fra una scatola e un muro resta sempre un filo d'aria, in metri. Un corriere non le posa mai dritte: di quanto sono storte, in radianti. */
const AIR = 0.02, CROOKED = 0.045
/** In quanti secondi le scatole compaiono o si chiudono, e la sagoma svanisce o torna. */
const CHANGE = 0.3
/** In quanto l'arredo raggiunge l'altezza che gli spetta, in secondi: le regole parlano a scatti, e qui non si vede. */
const SMOOTH = 0.12
/** Le ombre che si rifanno solo ogni tanto aspettano che sia cresciuto di tanto, in metri. */
const SHADOW_STEP = 0.05
/** Un filo più su dell'arredo: quando è finito non resta tagliata la faccia più alta. */
const ABOVE = 0.01

/** Appesi o appoggiati su altro: una scatola lì starebbe a mezz'aria. Restano una sagoma finché qualcuno non li monta. */
const inBoxes = (model: CatalogId): boolean => !['wall', 'ceiling', 'onTop'].includes(getFurniture(model).stands)

/** Quanto è chiaro il taglio, dove si guarda dentro ciò che è montato a metà. */
const CUT = 0.82
const numbers = (list: readonly number[]): string => list.map((value) => value.toFixed(4)).join(', ')
/** L'arredo tagliato a un'altezza: sotto è vero, sopra è una sagoma. L'altezza sta nella tabella degli arredi, quindi crescere costa un numero. */
function recipesFrom(standing: Recipe): { readonly solid: Recipe; readonly glass: Recipe; readonly shadow: Recipe; readonly sketch: Recipe } {
  const { color, mix, alpha } = LOOKS.coming, grown = 'vec4 grown = texelFetch(uThings, ivec2(0, thing), 0);', passes = 'varying float vOver;'
  const place = `${standing.place}\n${grown} vOver = transformed.y - grown.y;`
  return {
    solid: { ...standing, name: 'growing', passes, place, last: `if (vOver > 0.0) discard;\nif (!gl_FrontFacing) outgoingLight = vPaint * ${CUT};` },
    glass: { ...standing, name: 'growing glass', passes, place, last: 'if (vOver > 0.0) discard;' },
    // ciò che manca si schiaccia sul taglio e lo chiude: fa ombra come un arredo basso
    shadow: { ...standing, name: 'growing', place: `${standing.place}\n${grown} transformed.y = min(transformed.y, grown.y);` },
    sketch: {
      ...standing, name: 'sketch', passes: `${passes} varying float vSeen;`, place: `${place} vSeen = grown.z * ${alpha.toFixed(4)};`,
      last: `if (vOver < 0.0) discard;\noutgoingLight = mix(outgoingLight, vec3(${numbers(new Color(color).toArray())}), ${mix.toFixed(4)}); diffuseColor.a = vSeen;`,
    },
  }
}

/** Dove sta una scatola: il centro, di quanto è girata, e quanto è larga e profonda rispetto a una intera. */
interface Spot { readonly x: number; readonly z: number; readonly turn: number; readonly wide: number }
/** Una scatola in mezzo a ogni casella. Accanto a un muro che entra nella casella si scosta, e se non ci sta si stringe. */
export function boxSpots({ model, place }: Pick<FurnitureLook, 'model' | 'place'>, wallAt: (edge: Edge) => Here | null): Spot[] {
  return cellsOf(place, getFurniture(model)).map((cell) => {
    const { col, row } = cell, into = (edge: Edge, mine: 0 | 1): number => wallAt(edge)?.into[mine] ?? 0
    const west = into({ ...cell, side: 'west' }, 1), east = into({ ...cell, col: col + 1, side: 'west' }, 0)
    const north = into({ ...cell, side: 'north' }, 1), south = into({ ...cell, row: row + 1, side: 'north' }, 0)
    // sempre uguale per la stessa casella, e mai uguale a quella accanto
    const turn = (((col * 3 + row * 7) % 5) / 2 - 1) * CROOKED, across = WIDE * (Math.cos(turn) + Math.abs(Math.sin(turn)))
    return { x: col - 1 + (west + 1 - east) / 2, z: row - 1 + (north + 1 - south) / 2, turn, wide: Math.min(1, (1 - west - east - AIR) / across, (1 - north - south - AIR) / across) }
  })
}

const highest = ({ near: { opaque } }: Model): number => { let top = 0; for (let i = 1; opaque && i < opaque.at.length; i += 3) top = Math.max(top, opaque.at[i]); return top }

/** Un arredo che non è ancora pronto, com'è disegnato adesso. */
interface Piece {
  kept: Kept
  look: FurnitureLook
  hidden: boolean
  spots: readonly Spot[]
  /** Quanto è cresciuto e quanto deve esserlo, da 0 a 1. */
  grown: number
  goal: number
  /** Quanto si vedono le scatole e la sagoma, da 0 a 1. */
  boxes: number
  sketch: number
  /** Se la sagoma, e ciò che è già montato, sono nelle forme disegnate. */
  sketched: boolean
  solid: boolean
  /** L'altezza che aveva quando si sono rifatte le ombre. */
  shaded: number
}
/** Un arredo che qualcuno sta montando, e quanto manca. */
export interface UnderWay extends StandingFurniture { readonly left: Time }

export class Parcels {
  readonly group = new Group()
  /** Ciò che qualcuno sta montando in questo istante (AS-101). */
  readonly underWay: UnderWay[] = []
  private readonly pieces = new Map<Slot, Piece>()
  private readonly sketches: Ghosts
  private readonly solid: Mesh
  private readonly glass: Mesh
  private readonly boxes: Series
  private readonly cardboard: number
  private readonly boxHigh: number
  /** Chi sta montando: dal posto dell'arredo alla sua riga nel movimento. */
  private readonly builders = new Map<Slot, number>()
  private floor = 0

  constructor(wardrobe: Wardrobe, palette: Palette, private readonly furniture: Furniture, private readonly box: Model) {
    const recipes = recipesFrom(furniture.recipe), opaque = wardrobe.opaque(recipes.solid)
    // dove manca la parte di sopra si guarda dentro: anche le facce interne si disegnano
    opaque.side = DoubleSide
    this.sketches = new Ghosts(wardrobe, false, recipes.sketch)
    this.solid = this.empty(opaque)
    this.solid.receiveShadow = this.solid.castShadow = true
    this.solid.customDepthMaterial = wardrobe.shadow(recipes.shadow)
    this.glass = this.empty(wardrobe.glass(recipes.glass))
    this.glass.renderOrder = GLASS_LAST
    this.cardboard = palette.add(box.zones, ({ start }) => start)
    this.boxHigh = highest(box)
    this.boxes = new Series(this.group, box.near, box.far, wardrobe.opaque(SERIES), wardrobe.shadow(SERIES))
    this.group.add(this.sketches.group, this.solid, this.glass)
  }
  /** Le scatole che si vedono al posto di un arredo, per chi lo punta con il mouse (6.2); `null` se si vede la sua forma. */
  boxesOf(slot: Slot): { readonly model: Model; readonly spots: readonly Spot[] } | null {
    const piece = this.pieces.get(slot)
    return piece && piece.boxes > 0.5 ? { model: this.box, spots: piece.spots } : null
  }

  /** Quanto sono alte le scatole di un arredo ancora chiuso, in metri; `undefined` se si vede la sua forma. */
  highOf(slot: Slot): number | undefined { return this.boxesOf(slot) ? this.boxHigh : undefined }

  private empty(material: Material): Mesh {
    const mesh = new Mesh(new BufferGeometry(), material)
    mesh.matrixAutoUpdate = mesh.visible = false
    return mesh
  }

  /** Un fotogramma, dopo quello degli arredi. `true`: è cambiato ciò che fa ombra. Con `calm` niente si muove: tutto cambia subito (AS-107). */
  update({ motion, rows, clock }: Pick<Playback, 'motion' | 'rows' | 'clock'>, { floor, near, seconds, calm }: { floor: number; near: boolean; seconds: number; calm: boolean }): boolean {
    const { pieces, builders, underWay, furniture: { waiting } } = this
    underWay.length = 0
    if (!waiting.size && !pieces.size) return false
    builders.clear()
    for (const row of rows.values()) if (motion.action(row) === ACTION.build) builders.set(motion.furniture(row), row)

    // `forms`: ciò che è fuso è da rifondere; `boxes`: le scatole sono da rimettere
    let forms = floor !== this.floor, boxes = forms, shadows = false
    this.floor = floor
    for (const slot of pieces.keys()) if (!waiting.has(slot)) { pieces.delete(slot); forms = boxes = true }
    const step = calm ? 1 : seconds / CHANGE, closer = calm ? 1 : 1 - Math.exp(-seconds / SMOOTH)
    for (const [slot, kept] of waiting) {
      const { look } = kept, row = builders.get(slot), parcel = look.state === 'parcel', built = (look.built ?? 0) / WHOLE
      let piece = pieces.get(slot)
      const fresh = piece?.look.id !== look.id
      if (!piece || fresh) pieces.set(slot, piece = { kept, look, hidden: false, spots: [], grown: 0, goal: built, boxes: 0, sketch: 0, sketched: false, solid: false, shaded: 0 })
      if (fresh || piece.kept !== kept) {
        piece.spots = inBoxes(look.model) ? boxSpots(look, (edge) => this.furniture.wallAt(edge)) : []
        forms = boxes = true
      }
      // Chi monta parte da `built` e arriva a intero alla fine del suo tratto. Quando smette, le regole dicono quanto ha fatto un attimo dopo:
      // fino ad allora l'arredo resta com'è.
      if (row !== undefined) piece.goal = built + (1 - built) * motion.part(row, clock.time)
      else if (look !== piece.look) piece.goal = built
      if (row !== undefined && look.place.floor === floor) underWay.push({ look, at: kept.at, model: kept.model, left: (motion.end(row) - clock.time) * 1000 })
      if (kept.hidden !== piece.hidden) boxes = true
      Object.assign(piece, { kept, look, hidden: kept.hidden })

      const closed = parcel && piece.spots.length > 0 && row === undefined && piece.goal === 0, before = piece.boxes
      piece.boxes = fresh ? Number(closed) : towards(before, closed, step)
      piece.sketch = fresh ? Number(!closed) : towards(piece.sketch, !closed, step)
      piece.grown = fresh || Math.abs(piece.goal - piece.grown) < 1e-4 ? piece.goal : piece.grown + (piece.goal - piece.grown) * closer
      if (piece.boxes !== before) boxes = true
      if (piece.sketched !== piece.sketch > 0 || piece.solid !== piece.grown > 0) forms = true
      const height = piece.grown * (getFurniture(look.model).height / 1000 + ABOVE)
      if (Math.abs(height - piece.shaded) > SHADOW_STEP) { piece.shaded = height; shadows = true }
      this.furniture.grow(kept, height, ease(piece.sketch))
    }
    if (forms) this.fuse()
    if (boxes) this.fill()
    this.boxes.show(near)
    return forms || boxes || shadows
  }

  /** Le forme fuse: chi si vede come sagoma e chi è già montato in parte. */
  private fuse(): void {
    const here = [...this.pieces.values()].filter(({ look }) => look.place.floor === this.floor)
    for (const piece of this.pieces.values()) { piece.sketched = piece.sketch > 0; piece.solid = piece.grown > 0 }
    this.sketches.show(here.filter(({ sketched }) => sketched).map(({ kept: { at: { x, z, turn }, model, colors, thing } }) => ({ form: model.near, x, z, turn, colors, look: 'coming', thing })))
    const part = (mesh: Mesh, kind: keyof Form): void => {
      const list = here.flatMap(({ solid, kept: { at: { x, z, turn }, model, colors, thing } }): Placed[] => {
        const shape = model.near[kind]
        return solid && shape ? [{ shape, x, y: 0, z, turn, colors, thing }] : []
      }), merged = merge(list)
      mesh.geometry.dispose()
      mesh.geometry = merged ? geometryOf(merged) : new BufferGeometry()
      mesh.visible = !!merged
    }
    part(this.solid, 'opaque')
    part(this.glass, 'glass')
  }
  private fill(): void {
    this.boxes.clear()
    for (const { look, hidden, spots, boxes } of this.pieces.values()) {
      if (boxes > 0 && !hidden && look.place.floor === this.floor) for (const { x, z, turn, wide } of spots) this.boxes.add({ x, y: 0, z, turn, width: wide, height: ease(boxes), depth: wide, colors: this.cardboard, label: 0 })
    }
    this.boxes.done()
  }

  dispose(): void {
    this.sketches.dispose()
    this.solid.geometry.dispose()
    this.glass.geometry.dispose()
    this.boxes.dispose()
  }
}

/** Un passo da 0 verso 1, o indietro. */
const towards = (now: number, up: boolean, step: number): number => (up ? Math.min(1, now + step) : Math.max(0, now - step))
