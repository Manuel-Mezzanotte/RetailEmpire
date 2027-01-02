// Il ritratto di una persona (docs/tecnica/negozio-3d.md, 4.6): la stessa che si vede nel negozio, con i suoi vestiti e il suo viso, dalla vita in
// su e su fondo trasparente. Sono tutte alte uguali e guardate dalla stessa distanza: chi le mette una accanto all'altra dà a ognuna la sua altezza.
import type { Texture, WebGLRenderer } from 'three'
import { PerspectiveCamera, Scene } from 'three'
import { dress, head } from '../shared/dress'
import type { Portrait } from '../shared/world'
import { Acting } from './acting'
import { FACE_LAYERS, drawFaces, faceOf, headOf, outfitOf, stoutOf } from './clothes'
import { Layers } from './layers'
import { Light } from './light'
import { Wardrobe } from './materials'
import type { PeopleModel } from './model'
import { Palette } from './palette'
import { PERSON_COLORS, People } from './people'
import type { Level } from './quality'
import { reflectIn } from './renderer'

/** Quanto è aperto l'occhio, in gradi; di quanto la persona è girata, e di quanto la si guarda dall'alto, in radianti. */
const FIELD = 18, TURN = 0.42, UP = 0.08
/** Quanto è alto ciò che si vede, in metri, e dove comincia: alla vita. Un bambino ha la testa più grande, e gli serve un po' più di posto. */
const TALL = 1.16, WAIST = 0.72
/** Lato di un viso, in punti: più che nel negozio, perché qui è grande. */
const FACE = 512
/** Un solo posto, e un momento di chi sta fermo in cui le braccia sono giù. */
const ROW = 0, MOMENT = 0.2
const PLACE = { x: [0], z: [0], yaw: [TURN] } as const, FEET = { lift: [0, 0], shift: [0, 0, 0, 0] } as const

export class Sitting {
  readonly scene = new Scene()
  readonly eye = new PerspectiveCamera(FIELD, 1, 1, 20)
  private readonly palette = new Palette(PERSON_COLORS)
  private readonly wardrobe: Wardrobe
  private readonly light: Light
  private readonly faces: Layers
  private readonly people: People
  private readonly acting: Acting

  constructor(gl: WebGLRenderer, level: Level, reflections: Texture, model: PeopleModel) {
    this.wardrobe = new Wardrobe(level, this.palette)
    this.light = new Light(level)
    this.faces = new Layers(gl, FACE, FACE_LAYERS + 2)
    drawFaces(this.faces)
    this.people = new People(model, this.wardrobe, this.palette, this.faces, true, FACE_LAYERS)
    this.people.show(true)
    this.acting = new Acting(model.clips)
    this.acting.play(ROW, this.acting.has('idle'), MOMENT, 0)
    this.light.cover({ minX: -0.5, maxX: 0.5, minZ: -0.5, maxZ: 0.5 }, 0.2)
    reflectIn(this.scene, reflections)
    this.scene.add(this.light.group, this.people.group)
  }

  /** Si mette in posa al posto di chi c'era. */
  show({ person, member }: Extract<Portrait, { member: number }>): void {
    const items = dress(person, member), its = headOf(head(person, member)), seen = TALL * (its.head > 1 ? its.head * 0.95 : 1), middle = WAIST + seen / 2, away = seen / 2 / Math.tan((FIELD * Math.PI) / 360)
    this.people.dress(ROW, outfitOf(items), { height: 1, stout: stoutOf(items), face: faceOf(items, 'happy'), ...its })
    this.people.update(PLACE, this.acting, FEET)
    this.eye.position.set(0, middle + Math.sin(UP) * away, Math.cos(UP) * away)
    this.eye.lookAt(0, middle, 0)
    this.eye.updateMatrixWorld()
  }
  dispose(): void { for (const thing of [this.people, this.light, this.faces, this.wardrobe, this.palette]) thing.dispose() }
}
