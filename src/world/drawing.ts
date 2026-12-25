// Il negozio in 3D: mette insieme i pezzi e segue la copia del negozio (docs/tecnica/negozio-3d.md, 3). Il resto della porta — mouse,
// mano, avvisi — è di `stage.ts`, uguale per la mappa piatta.
import type { Change } from '../shared/frame'
import type { Edge } from '../shared/basics'
import type { Thing, WorldEvent } from '../shared/world'
import { Camera } from './camera'
import { Furniture, companyOf } from './furniture'
import { cellAt, edgeNear, fromGround, landOf, onGrid } from './grid'
import { Ground } from './ground'
import { Light } from './light'
import { Wardrobe } from './materials'
import type { ModelSource } from './model'
import { Library } from './models'
import { Palette } from './palette'
import type { Level } from './quality'
import { LEVELS, seesNear } from './quality'
import { Renderer } from './renderer'
import type { Painter, Scene, Settings } from './stage'

/** Tutto ciò che dipende dalla qualità: se la si cambia, si rifà da capo dalla copia del negozio. */
interface Things { readonly level: Level; readonly wardrobe: Wardrobe; readonly palette: Palette; readonly light: Light; readonly ground: Ground; readonly furniture: Furniture }

export class Drawing implements Painter {
  readonly camera = new Camera()
  private readonly renderer: Renderer
  private readonly library: Library
  private quality: Settings['quality'] = 'medium'
  private scene: Scene | null = null
  private things: Things | null = null
  private near = true

  constructor(canvas: HTMLCanvasElement, tell: (event: WorldEvent) => void, models: ModelSource) {
    this.renderer = new Renderer(canvas, this.camera, LEVELS[this.quality], tell)
    this.library = new Library(models, (model) => tell({ is: 'missing', model }))
  }

  async open(scene: Scene, progress: (doing: 'download' | 'prepare', done: number) => void): Promise<void> {
    this.scene = scene
    this.quality = scene.settings.quality
    progress('download', 0)
    await this.library.want([...scene.play.shop.furniture.values()].map(({ now }) => now.model), [], (count, of) => progress('download', Math.round((count / of) * 1000)))
    progress('prepare', 0)
    this.build(scene)
    // il primo fotogramma prepara gli shader e manda tutto alla scheda: chi gioca non deve vederlo a scatti
    this.draw()
    progress('prepare', 1000)
  }

  private build(scene: Scene): void {
    this.dispose()
    const level = LEVELS[this.quality], palette = new Palette(), wardrobe = new Wardrobe(level, palette), { shop } = scene.play
    this.renderer.setLevel(level)
    const things: Things = {
      level, palette, wardrobe, light: new Light(level), ground: new Ground(level),
      furniture: new Furniture(this.library, palette, wardrobe, () => companyOf(shop)),
    }
    this.things = things
    this.renderer.scene.add(things.light.group, things.ground.mesh, things.furniture.group)
    things.light.cover(landOf(shop.structure.lots))
    things.ground.show(shop.structure, this.camera.view.floor)
    for (const { slot, now } of shop.furniture.values()) things.furniture.put(slot, now)
  }

  changed(change: Change): void {
    const { scene, things } = this
    if (!scene || !things) return
    const { shop } = scene.play
    if (change.is === 'furniture') {
      if (change.now && !this.library.furniture(change.now.model)) this.fetch(change.now.model)
      things.furniture.put(change.slot, change.now)
    } else if (change.is === 'shelf') things.furniture.put(change.furniture, shop.furniture.get(change.furniture)?.now ?? null)
    else if (change.is === 'colors') things.furniture.repaint()
    else if (change.is === 'structure') {
      things.light.cover(landOf(change.structure.lots))
      things.ground.show(change.structure, this.camera.view.floor)
    }
  }
  /** Un modello mai visto: quando arriva si mettono al loro posto gli arredi che lo aspettano. */
  private fetch(id: string): void {
    this.library.want([id]).then(() => {
      const { scene, things } = this
      if (scene && things) for (const { slot, now } of scene.play.shop.furniture.values()) if (now.model === id) things.furniture.put(slot, now)
    }, (error: unknown) => { throw error })
  }

  resize(width: number, height: number): void { this.renderer.resize(width, height) }
  settings(now: Settings): void {
    if (now.quality === this.quality) return
    this.quality = now.quality
    if (this.scene) this.build(this.scene)
  }

  draw(): void {
    const { scene, things } = this
    if (!scene || !things) return
    const { level, light, ground, furniture } = things
    this.near = seesNear(level, this.camera.view.distance, this.near)
    if (furniture.update(this.near, this.camera.view.floor)) light.stale = true
    ground.showGrid(scene.look.grid || (!!scene.hand.what && 'model' in scene.hand.what))
    this.renderer.draw(light.wantsShadow())
  }
  /** Quanto è costato l'ultimo fotogramma, per le prove di carico. */
  get cost(): { calls: number; triangles: number } { return { calls: this.renderer.gl.info.render.calls, triangles: this.renderer.gl.info.render.triangles } }

  thingAt(x: number, y: number): Thing | null {
    const ground = this.camera.ground(x, y), { scene, things } = this
    if (!ground || !scene || !things) return null
    for (const { look, at } of things.furniture.all.values()) {
      const local = fromGround(at, ground.x, ground.z)
      if (Math.abs(local.x) < at.width / 2 && Math.abs(local.z) < at.depth / 2) return { furniture: look.id }
    }
    const cell = cellAt(ground.x, ground.z, this.camera.view.floor)
    return onGrid(cell) ? { cell } : null
  }
  edgeAt(x: number, y: number): { readonly edge: Edge; readonly side: 0 | 1 } | null {
    const ground = this.camera.ground(x, y)
    return ground && edgeNear(ground.x, ground.z, this.camera.view.floor)
  }

  async picture(): Promise<Uint8Array<ArrayBuffer> | null> {
    this.draw()
    const picture = await new Promise<Blob | null>((done) => this.renderer.picture.toBlob(done, 'image/webp', 0.6))
    return picture && new Uint8Array(await picture.arrayBuffer())
  }

  private dispose(): void {
    if (!this.things) return
    const { light, ground, furniture, wardrobe, palette } = this.things
    this.renderer.scene.remove(light.group, ground.mesh, furniture.group)
    for (const thing of [light, ground, furniture, wardrobe, palette]) thing.dispose()
    this.things = null
  }
  close(): void {
    this.dispose()
    this.scene = null
    this.renderer.dispose()
  }
}
