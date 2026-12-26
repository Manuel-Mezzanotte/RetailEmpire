// Le sagome (docs/tecnica/negozio-3d.md, 6.3 e 6.4): il modello vero, verde o rosso mentre si sceglie il posto, tenue quando è pagato e
// ancora in viaggio. Quante sono non conta: stanno tutte in una forma sola, disegnata due volte.
import { BufferGeometry, Color, Group, Mesh } from 'three'
import type { Recipe, Wardrobe } from './materials'
import { geometryOf, merge } from './merge'
import type { Form } from './model'

/** Il verde e il rosso della posa (AS-28), e il grigio azzurro di ciò che è in viaggio. */
export const GHOST_COLORS = { yes: '#2fb463', no: '#f0453a', coming: '#7f9fb4' }
/** Quanto si vede la parte di una sagoma nascosta da altro. */
const HIDDEN = 0.3
/** Quanto si mescola la tinta con i colori veri, e quanto si vede in tutto. In viaggio l'arredo è un disegno, come su un progetto. */
export const LOOKS = {
  yes: { color: GHOST_COLORS.yes, mix: 0.72, alpha: 0.62 },
  no: { color: GHOST_COLORS.no, mix: 0.72, alpha: 0.62 },
  coming: { color: GHOST_COLORS.coming, mix: 0.6, alpha: 0.55 },
} as const
export type GhostLook = keyof typeof LOOKS
const NAMES = Object.keys(LOOKS) as readonly GhostLook[]

/** Una sagoma: la forma, vetri compresi, il posto, e la riga dei suoi colori veri. `thing`: la sua riga nella tabella degli arredi, per chi la legge. */
export interface Figure { readonly form: Form; readonly x: number; readonly z: number; readonly turn: number; readonly colors: number; readonly look: GhostLook; readonly thing?: number }

const numbers = (list: readonly number[]): string => list.map((value) => value.toFixed(4)).join(', ')
const RECIPE: Recipe = {
  name: 'ghost', uniforms: {}, passes: 'varying vec4 vTint; varying float vSeen;',
  head: `attribute vec2 aRows;
    const vec4 TINTS[${NAMES.length}] = vec4[](${NAMES.map((name) => `vec4(${numbers([...new Color(LOOKS[name].color).toArray(), LOOKS[name].mix])})`).join(', ')});
    const float SEEN[${NAMES.length}] = float[](${numbers(NAMES.map((name) => LOOKS[name].alpha))});`,
  start: 'float row = aRows.x; int look = int(aRows.y + 0.5); vTint = TINTS[look]; vSeen = SEEN[look];',
  normal: '', place: '',
  last: 'outgoingLight = mix(outgoingLight, vTint.rgb, vTint.a); diffuseColor.a = vSeen;',
}

/** La stessa sagoma, tutta di un colore: per la parte che ha davanti qualcos'altro. */
const BEHIND: Recipe = { ...RECIPE, name: 'ghost behind', last: `outgoingLight = vTint.rgb; diffuseColor.a = ${HIDDEN};` }

/** Dopo il pavimento, i segni e i vetri: attraverso una sagoma si vede tutto ciò che ha dietro. */
const ORDER = 20

export class Ghosts {
  readonly group = new Group()
  /** Ci sono dall'inizio, anche senza niente da mostrare: così i loro shader si preparano mentre si carica, e non al primo acquisto. */
  private readonly meshes: readonly Mesh[]

  /** `through`: si vede anche la parte nascosta. Serve a chi sceglie il posto: una sagoma rossa può finire tutta dentro ciò che c'è già. */
  constructor(wardrobe: Wardrobe, through: boolean, recipe: Recipe = RECIPE) {
    const { depth, color } = wardrobe.ghost(recipe)
    // la parte nascosta va per prima: poi la sagoma ha la sua profondità, e nasconderebbe sé stessa
    this.meshes = [...(through ? [wardrobe.behind(BEHIND)] : []), depth, color].map((material, i) => {
      const mesh = new Mesh(new BufferGeometry(), material)
      mesh.matrixAutoUpdate = mesh.visible = false
      mesh.renderOrder = ORDER + i
      return mesh
    })
    this.group.add(...this.meshes)
  }

  /** Le sagome di adesso, al posto di quelle di prima. */
  show(figures: readonly Figure[]): void {
    const merged = merge(figures.flatMap(({ form, x, z, turn, colors, look, thing = NAMES.indexOf(look) }) => [form.opaque, form.glass].flatMap((shape) => (shape ? [{ shape, x, y: 0, z, turn, colors, thing }] : []))))
    const geometry = merged ? geometryOf(merged) : new BufferGeometry()
    this.meshes[0].geometry.dispose()
    for (const mesh of this.meshes) { mesh.geometry = geometry; mesh.visible = !!merged }
  }
  dispose(): void { this.meshes[0].geometry.dispose() }
}
