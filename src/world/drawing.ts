// Il negozio in 3D: mette insieme i pezzi e segue la copia del negozio (docs/tecnica/negozio-3d.md, 3). Il resto della porta — mouse,
// mano, avvisi — è di `stage.ts`, uguale per la mappa piatta.
import { EXTRA_CRATE, getFurniture } from '../catalog'
import type { Change } from '../shared/frame'
import { NONE } from '../shared/frame'
import type { CatalogId, Cell, Edge, Slot } from '../shared/basics'
import type { Thing, WorldEvent } from '../shared/world'
import type { Head } from './above'
import { headOf } from './above'
import { Brushwork } from './brushwork'
import { Building, buildingIn } from './building'
import { Camera } from './camera'
import { Cargo } from './cargo'
import { Cast } from './cast'
import { Fetching } from './fetching'
import type { StandingFurniture } from './furniture'
import { Furniture, companyOf } from './furniture'
import { Goods, inShop } from './goods'
import type { Area } from './grid'
import { cellsOf, edgeNear, landOf, landsOf } from './grid'
import { Ground, isPavement } from './ground'
import { IconCards } from './icon-cards'
import { BODY, Icons } from './icons'
import { InHand } from './in-hand'
import { loadFonts } from './labels'
import { Light } from './light'
import { Marks, dashes } from './marks'
import { Wardrobe } from './materials'
import type { ModelSource } from './model'
import { Library } from './models'
import { fromNetwork } from './network'
import { Palette } from './palette'
import { PARCEL, Parcels } from './parcels'
import type { EdgeSeen, Gaze, Standing } from './picking'
import { wallUnder } from './picking'
import { cellUnder, thingUnder } from './pointing'
import { Outline } from './outline'
import { Prints, SHAPES_SOLD } from './prints'
import type { Level } from './quality'
import { LEVELS, seesNear } from './quality'
import { Renderer } from './renderer'
import { Roof } from './roof'
import { Room } from './room'
import { ShopFront } from './shop-front'
import { ShopSign } from './shop-sign'
import { StatePlate } from './state-plate'
import { Signs, countdowns, minutesLeft } from './signs'
import { slotPicture } from './slot-picture'
import type { Painter, Scene, Settings } from './stage'
import { circleAt } from './stage'
import { Stock } from './stock'
import { Surroundings } from './surroundings'
import { Tags, sayings } from './tags'
import { Takings } from './takings'
import { Truck } from './truck'

/** Tutto ciò che dipende dalla qualità: se la si cambia, si rifà da capo dalla copia del negozio. */
interface Things {
  readonly level: Level; readonly wardrobe: Wardrobe; readonly palette: Palette
  readonly light: Light; readonly around: Surroundings; readonly ground: Ground; readonly building: Building; readonly roof: Roof; readonly front: ShopFront; readonly furniture: Furniture; readonly parcels: Parcels
  readonly prints: Prints; readonly goods: Goods; readonly stock: Stock; readonly tags: Tags; readonly truck: Truck; readonly cargo: Cargo; readonly marks: Marks; readonly brushwork: Brushwork; readonly inHand: InHand; readonly signs: Signs; readonly icons: IconCards; readonly outline: Outline
  /** `null` finché il file delle persone non c'è. */
  readonly cast: Cast | null
}

/** La strada del proprietario: trattini lunghi e distanti così, in metri; e l'anello ai suoi piedi. */
const DASH = 0.28, GAP = 0.22, DASH_WIDE = 0.13, RING = 0.92
/** La macchia sotto una persona: quanto è larga e quanto è scura, con e senza la sua ombra vera. Sotto un arredo c'è solo se le ombre vere mancano. */
const BLOB = 0.78, BLOB_DARK = { withShadow: 0.28, alone: 0.5 }, TRUCK_DARK = { withShadow: 0.35, alone: 0.6 }, FURNITURE_DARK = 0.6
/** Da che distanza, in metri, dietro i vetri di un edificio chiuso si vede la merce semplice: è quella della qualità bassa (8). */
const BEHIND_GLASS = 14

export class Drawing implements Painter {
  readonly camera = new Camera()
  private readonly renderer: Renderer
  private readonly library: Library
  private now: Settings = { quality: 'medium', language: 'it', calm: false }
  private scene: Scene | null = null
  private things: Things | null = null
  private near = true
  /** Gli incassi che stanno salendo dalle casse. */
  private readonly takings = new Takings()
  /** Le icone sopra gli arredi con un problema. */
  private readonly icons = new Icons()

  constructor(canvas: HTMLCanvasElement, private readonly tell: (event: WorldEvent) => void, models: ModelSource) {
    this.renderer = new Renderer(canvas, this.camera, LEVELS[this.now.quality], (event) => {
      // la scheda è ripartita, magari a gioco fermo: etichette, visi, ombre e materiali li rifacciamo noi
      if (event.is === 'back' && this.scene) this.build(this.scene)
      tell(event)
    })
    this.library = new Library(models, (model) => tell({ is: 'missing', model }))
    this.fetching = new Fetching(this.library, (id) => this.arrived(id))
  }

  async load({ play }: Scene, progress: (done: number) => void): Promise<void> {
    const models = [...play.shop.furniture.values()].map(({ now }) => now.model)
    await Promise.all([fromNetwork(loadFonts), this.library.want({ furniture: models, shapes: [...SHAPES_SOLD, PARCEL], sheets: true, building: true, sign: true, outdoor: true, vehicles: true, people: true }, (count, of) => progress(Math.round((count / of) * 1000)))])
  }

  /** Anche quando cambia la qualità, o riparte la scheda grafica: si rifà tutto dalla copia del negozio. */
  build(scene: Scene): void {
    this.dispose()
    this.takings.clear()
    this.icons.clear()
    this.scene = scene
    this.now = scene.settings
    const level = LEVELS[this.now.quality], palette = new Palette(), wardrobe = new Wardrobe(level, palette), { library, renderer } = this, { shop } = scene.play
    renderer.setLevel(level)
    const company = (): ReturnType<typeof companyOf> => companyOf(shop), shapeOf = (key: string): ReturnType<Library['shape']> => library.shape(key)
    const furniture = new Furniture(library, palette, wardrobe, company), prints = new Prints(renderer.gl, level, shapeOf, library.sheets)
    const goods = new Goods(shapeOf, palette, wardrobe, prints, (product, crate) => inShop(prints.look(product), product, crate, company()), level.always)
    const stock = new Stock((slot, shelf) => shop.shelf(slot, shelf), (slot, shelf, { product, units }, arrives) => {
      const kept = furniture.get(slot)
      if (slot === NONE) goods.lay(shelf, shop.dockCells[shelf - 1], { product, units }, arrives)
      if (kept) goods.put(slot, shelf, kept.at, kept.model, product, units, getFurniture(kept.look.model), arrives)
      tags.shelf(slot, shelf)
    }), tags = new Tags(renderer.gl, wardrobe, prints, furniture, company, sayings(shop, stock, () => this.now.language))
    const buildingColors = (): ReturnType<typeof buildingIn> => buildingIn(company()), building = new Building(library.building, palette, wardrobe, buildingColors), around = new Surroundings(library.outdoor, palette, wardrobe)
    const cast = library.people && new Cast(renderer.gl, level, library.people, scene.play, furniture, goods, stock, (name, at) => scene.noises.hear(name, at)), truck = new Truck(library.vehicles, palette, wardrobe)
    const roof = new Roof(palette, wardrobe, buildingColors), things: Things = {
      level, palette, wardrobe, light: new Light(level), around, ground: new Ground(level, { texture: around.shade, area: around.shaded }), building, roof, front: new ShopFront(new ShopSign(library.sign, palette, wardrobe), new StatePlate(library.sign, palette, wardrobe)), furniture, parcels: new Parcels(wardrobe, palette, furniture, shapeOf(PARCEL)), prints, goods, stock, tags, truck, cargo: new Cargo(goods, shop.cargo), marks: new Marks(), brushwork: new Brushwork(), signs: new Signs(renderer.gl), icons: new IconCards(renderer.gl),
      inHand: new InHand(wardrobe, palette, furniture, building, company, (model) => this.fetching.want(model)),
      cast, outline: new Outline(furniture.recipe, cast?.recipe ?? null, truck.recipe),
    }
    this.things = things
    for (const part of partsOf(things)) renderer.scene.add(part)
    prints.draw(this.now.language)
    things.light.cover(landOf(shop.structure.lots))
    this.lands = landsOf(shop.structure.lots)
    around.bought(this.lands)
    this.showFloor(scene, things)
    furniture.between(shop.structure)
    for (const slot of shop.furniture.keys()) this.put(scene, things, slot)
    this.fillDock(scene, things)
    // i muri nascono già alti quanto devono: si muovono solo quando gira la vista
    building.update(this.camera.view.turn, scene.wallsUp, Infinity)
    roof.update(scene.look.from === 'outside', Infinity)
    around.update(this.camera.eye(), this.camera.view, this.lands, this.near, Infinity)
    // si preparano anche gli shader di ciò che adesso non si vede, come le sagome, e il primo fotogramma manda tutto alla scheda: chi gioca non
    // deve vederlo a scatti
    renderer.warm()
    this.draw(0)
  }
  private showFloor({ play, preview }: Scene, { ground, building, roof, front, light, tags, inHand, brushwork }: Things): void {
    this.pave(play, ground, brushwork.look(play.shop.structure, preview))
    building.show(brushwork.look(play.shop.structure, preview), this.camera.view.floor)
    roof.show(play.shop.structure, this.camera.view.floor)
    front.show(play.shop, companyOf(play.shop), this.camera.view.floor)
    front.say(play.shop, this.now.language)
    inHand.again()
    tags.again()
    this.floor = this.camera.view.floor
    light.stale = true
  }
  private floor = 0
  /** I terreni comprati: niente di ciò che sta intorno li copre. */
  private lands: readonly Area[] = []
  private pave({ shop }: Scene['play'], ground: Ground, look = shop.structure): void {
    ground.show({ ...look, dockCells: shop.dockCells }, this.camera.view.floor, [...shop.furniture.values()].flatMap(({ now }) => (isPavement(now.model) ? [now.place] : [])))
  }
  /** Un arredo com'è adesso, con la merce che ha sopra. */
  private put({ play }: Scene, { furniture, goods, stock, tags }: Things, slot: Slot): void {
    const now = play.shop.furniture.get(slot)?.now ?? null, before = furniture.get(slot)
    furniture.put(slot, now)
    tags.again()
    if (before && furniture.get(slot)?.at !== before.at) goods.remove(slot)
    now?.shelves.forEach((_, i) => stock.refresh(slot, i + 1))
  }
  private fillDock({ play, preview }: Scene, { stock, goods, ground, brushwork }: Things, arrives = false): void {
    const { shop, shop: { dockCells } } = play
    // il settimo posto se ne va con il suo collo, e con lui il segno per terra (ME-113)
    if (dockCells.length !== this.berths) this.pave(play, ground, brushwork.look(shop.structure, preview))
    if (dockCells.length < this.berths) goods.lay(this.berths, EXTRA_CRATE, null)
    this.berths = dockCells.length
    dockCells.forEach((_, i) => { stock.refresh(NONE, i + 1, arrives) })
  }
  /** Quanti posti ha adesso lo scarico. */
  private berths = 0

  changed(change: Change): void {
    const { scene, things } = this
    if (!scene || !things) return
    if (change.is === 'furniture') {
      const { slot, now } = change, before = things.furniture.get(slot)?.look
      if (now) this.fetching.want(now.model)
      this.put(scene, things, slot)
      if ([before, now].some((look) => look && isPavement(look.model))) this.pave(scene.play, things.ground, things.brushwork.look(scene.play.shop.structure, scene.preview))
      // ciò che nessuno ha portato con le sue mani arriva dal camion (AS-101)
    } else if (change.is === 'shelf') things.stock.refresh(change.furniture, change.shelf, change.by === undefined)
    else if (change.is === 'dock') this.fillDock(scene, things, change.by === undefined)
    else if (change.is === 'cargo') things.cargo.told(change.crates)
    // il pannello si allarga con il nome (AS-45): con lui si spostano la targhetta e l'ombra
    else if (change.is === 'name') things.front.show(scene.play.shop, companyOf(scene.play.shop), this.camera.view.floor)
    else if (change.is === 'colors') {
      things.furniture.repaint()
      things.goods.repaint()
      this.showFloor(scene, things)
    } else if (change.is === 'price') things.tags.again()
    else if (change.is === 'shop') things.front.say(scene.play.shop, this.now.language)
    else if (change.is === 'receipt') this.takings.add(change.checkout, change.total)
    else if (change.is === 'structure') {
      things.light.cover(landOf(change.structure.lots))
      this.lands = landsOf(change.structure.lots)
      things.around.bought(this.lands)
      this.showFloor(scene, things)
      for (const slot of things.furniture.between(change.structure)) this.put(scene, things, slot)
      this.fillDock(scene, things)
    }
    things.cast?.changed(change)
  }
  /** Di un modello mai visto adesso c'è la forma: si mettono al loro posto gli arredi che la aspettavano. */
  private readonly fetching: Fetching
  private arrived(id: CatalogId): void {
    const { scene, things } = this
    if (!scene || !things) return
    for (const { slot, now } of scene.play.shop.furniture.values()) if (now.model === id) this.put(scene, things, slot)
    things.inHand.again()
    // a gioco fermo non ridisegnerebbe nessuno
    this.draw(0)
  }

  resize(width: number, height: number): void {
    this.size = { width, height }
    this.renderer.resize(width, height)
  }
  private size = { width: 1, height: 1 }
  settings(now: Settings): void {
    const before = this.now
    this.now = now
    if (!this.scene || !this.things) return
    if (now.quality !== before.quality) this.build(this.scene)
    else if (now.language !== before.language) {
      this.things.prints.draw(now.language)
      this.things.tags.again()
      this.things.front.say(this.scene.play.shop, now.language)
    }
  }

  draw(seconds: number, lived = seconds): boolean {
    const { scene, things } = this
    if (!scene || !things) return false
    const { level, light, around, ground, furniture, parcels, building, front, goods, tags, truck, cargo, cast, inHand, brushwork, roof } = things, { view } = this.camera
    this.near = seesNear(level, view.distance, this.near)
    if (view.floor !== this.floor) this.showFloor(scene, things)
    cast?.update(lived, this.near)
    if (brushwork.update(scene, (edge) => furniture.wallAt(edge), (side) => building.highAt(side))) {
      this.pave(scene.play, ground, brushwork.look(scene.play.shop.structure, scene.preview))
      building.show(brushwork.look(scene.play.shop.structure, scene.preview), view.floor)
      inHand.again()
    }
    if (inHand.update(scene, view.floor, brushwork.look(scene.play.shop.structure, scene.preview))) light.stale = true
    if (furniture.update(this.near, view.floor)) light.stale = true
    if (parcels.update(scene.play, { floor: view.floor, near: this.near, seconds: lived, calm: this.now.calm })) light.stale = true
    if (truck.update(scene.play, this.near)) light.moved(truck.now?.x ?? 0, truck.now?.z ?? 0)
    cargo.update(truck)
    // a edificio chiuso la merce si vede solo dai vetri: da un po' lontano basta quella semplice. Appena si riapre è già quella di sempre
    const shut = roof.seen === 1 && scene.look.from === 'outside'
    if (goods.update(this.near && !(shut && view.distance > BEHIND_GLASS), lived, this.now.calm)) light.stale = true
    tags.update(view.floor)
    const hiding = around.update(this.camera.eye(), view, this.lands, this.near, seconds), moving = this.shut(scene, things, seconds) || hiding
    if (front.update((side) => building.highAt(side))) light.stale = true
    if (building.pass(scene.play.motion, view.floor, lived)) light.stale = true
    ground.showGrid(scene.look.grid || (!!scene.hand.what && 'model' in scene.hand.what))
    things.outline.update(scene, { play: scene.play, furniture, parcels, goods, cast, truck, front }, { floor: view.floor, near: this.near, ...this.size })
    this.mark(scene, things)
    const shifting = this.above(scene, things, seconds)
    this.renderer.draw(light.wantsShadow())
    return moving || shifting
  }

  /**
   * I muri e il tetto (AS-54, AS-56). Per chiudere salgono prima i muri e poi arriva il tetto, per aprire il contrario: così fra i due non si
   * vede mai un vuoto. Con «riduci movimento» succede tutto in questo fotogramma. `true`: qualcosa si muove ancora.
   */
  private shut({ look: { from }, wallsUp }: Scene, { building, roof }: Things, seconds: number): boolean {
    const closed = from === 'outside', time = this.now.calm && roof.seen !== Number(closed) ? Infinity : seconds, going = !closed && roof.update(false, time)
    const walls = building.update(this.camera.view.turn, wallsUp || roof.seen > 0, time)
    return (closed && building.isWhole && roof.update(true, time)) || walls || going
  }

  /** I segni per terra: ciò che sta sotto la sagoma in mano, le macchie, l'anello e la strada del proprietario, il punto in cui lo si è mandato. */
  private readonly room = new Room()
  private mark({ play, mark, hand }: Scene, { marks, cast, truck, furniture, level, inHand }: Things): void {
    const { motion, shop } = play
    marks.clear()
    if (!level.shadow) furniture.mark(marks, this.camera.view.floor, FURNITURE_DARK)
    truck.mark(marks, level.shadow ? TRUCK_DARK.withShadow : TRUCK_DARK.alone)
    inHand.mark(marks)
    this.room.mark(marks, hand, play.plan)
    for (const { size, x, z } of cast?.standing ?? []) marks.add({ shape: 'blob', x, z, width: BLOB * size, length: BLOB * size, alpha: level.always ? BLOB_DARK.withShadow : BLOB_DARK.alone })
    const owner = play.rows.get(shop.owner()?.who ?? -1)
    if (owner !== undefined) {
      const [x, z] = cast?.groundOf(owner) ?? [motion.x[owner], motion.z[owner]]
      if (play.ahead.length) {
        const road = [{ x, z }, { x: motion.restX(owner), z: motion.restZ(owner) }, ...play.ahead.map(({ col, row }) => ({ x: col - 0.5, z: row - 0.5 }))]
        for (const dash of dashes(road, DASH, GAP)) if (Math.hypot(dash.x - x, dash.z - z) > RING / 2 + 0.05) marks.add({ ...dash, shape: 'dash', width: DASH_WIDE, length: DASH, alpha: 1 })
      }
      marks.add({ shape: 'ring', x, z, width: RING, length: RING, alpha: 1 })
    }
    if (mark) {
      const { size, alpha } = circleAt(mark.left)
      marks.add({ shape: 'circle', x: mark.cell.col - 0.5, z: mark.cell.row - 0.5, width: size, length: size, alpha })
    }
    marks.done()
  }

  /**
   * Ciò che sta sopra gli arredi: le icone, e le scritte. Se due scritte si coprono si legge quella di ciò che si sta montando, poi quella di chi
   * arriva prima, poi l'incasso. `true`: qualcosa sta comparendo, o si sta scostando.
   */
  private above({ play, settings: { language, calm } }: Scene, { signs, icons, furniture, parcels, cast, roof }: Things, seconds: number): boolean {
    const { camera: { scale, view: { distance } }, floor } = this, { motion } = play
    const toScreen = (x: number, y: number, z: number): { x: number; y: number } => this.camera.toScreen(x, y, z), standing = (slot: Slot): StandingFurniture | null => furniture.get(slot)
    const heads: Head[] = (cast?.standing ?? []).filter(({ row }) => motion.still(row) && motion.floor(row) === floor).map((one) => headOf(one, toScreen, scale))
    // sopra ciò che qualcuno sta montando c'è già il tempo che manca
    const busy = new Set(parcels.underWay.map(({ look: { id } }) => play.shop.furnitureById(id)?.slot ?? NONE))
    const changing = this.icons.update(play.shop.furniture, standing, seconds, { floor, calm, toScreen, scale, heads, busy, high: (slot) => parcels.highOf(slot) })
    const taken = this.icons.placed.map(({ left, top, y }) => ({ left, right: left + BODY, top, bottom: y }))
    const rising = this.takings.update(seconds)
    // con l'edificio chiuso ciò che sta sopra gli arredi si vedrebbe attraverso il tetto
    if (roof.seen) {
      icons.show([])
      signs.show([], [])
      return changing || rising
    }
    icons.show(this.icons.placed)
    signs.show([
      ...minutesLeft(parcels.underWay, language, toScreen), ...countdowns(furniture.waiting.values(), floor, play.clock.time * 1000, language, toScreen),
      ...this.takings.signs(standing, { floor, distance, language, calm, toScreen, scale, heads: [...heads, ...taken.map(({ left, right, top, bottom }) => ({ x: (left + right) / 2, half: (right - left) / 2, top, bottom }))] }),
    ], taken)
    return changing || rising
  }

  /** Quanto è costato l'ultimo fotogramma, ombre comprese; su che scheda, e quanti punti ha la tela. Per la scena di carico (10). */
  get cost(): { calls: number; triangles: number } { return { calls: this.renderer.gl.info.render.calls, triangles: this.renderer.gl.info.render.triangles } }
  get screen(): { readonly card: string; readonly width: number; readonly height: number } { return { card: this.renderer.card, width: this.renderer.picture.width, height: this.renderer.picture.height } }
  /** Aspetta che la scheda grafica abbia finito tutto ciò che le si è chiesto. */
  wait(): void { this.renderer.wait() }

  /** Lo sguardo che passa da un punto dello schermo, fino al pavimento. */
  private gazeAt(x: number, y: number): Gaze | null {
    const ground = this.camera.ground(x, y)
    return ground && { eye: this.camera.eye(), ground }
  }
  /** L'icona che si vede lì: a edificio chiuso, nessuna. */
  private iconAt(x: number, y: number): ReturnType<Icons['at']> { return this.things?.roof.seen ? null : this.icons.at(x, y) }
  thingAt(x: number, y: number): Thing | null {
    const icon = this.iconAt(x, y)
    if (icon) return icon
    const gaze = this.gazeAt(x, y), { scene, things } = this
    return gaze && scene && things && thingUnder(gaze, this.camera.view.floor, { play: scene.play, ...things })
  }
  walkAt(x: number, y: number): Cell | null {
    const { scene, things } = this, icon = this.iconAt(x, y), marked = icon && scene?.play.shop.furnitureById(icon.furniture)?.now
    // chi clicca un'icona intende il suo arredo, non ciò che ha dietro
    if (marked) return cellsOf(marked.place, getFurniture(marked.model))[0] ?? null
    const gaze = this.gazeAt(x, y)
    return gaze && scene && things && cellUnder(gaze, this.camera.view.floor, { play: scene.play, ...things })
  }
  /** Prima i muri, che si vedono in piedi, e poi il pavimento (6.2). */
  edgeAt(x: number, y: number): EdgeSeen | null {
    const gaze = this.gazeAt(x, y)
    return gaze && (this.wallAt(x, y) ?? edgeNear(gaze.ground.x, gaze.ground.z, this.camera.view.floor))
  }
  wallAt(x: number, y: number): EdgeSeen | null {
    const gaze = this.gazeAt(x, y), { things, camera: { view: { floor } } } = this
    if (!gaze || !things) return null
    const wallAt = (edge: Edge): Standing | null => { const wall = things.furniture.wallAt(edge); return wall && { into: wall.into, high: things.building.highAt(wall.side) } }
    return wallUnder(gaze, floor, wallAt)
  }

  async picture(): Promise<Uint8Array<ArrayBuffer> | null> {
    // con la scheda grafica ferma si fotograferebbe una tela vuota
    if (!this.things || this.renderer.stopped) return null
    this.draw(0)
    return slotPicture(this.renderer.picture)
  }

  private dispose(): void {
    const { things } = this
    if (!things) return
    for (const part of partsOf(things)) this.renderer.scene.remove(part)
    const { cast, light, around, ground, building, roof, front, furniture, parcels, goods, tags, truck, prints, marks, brushwork, inHand, signs, icons, outline, wardrobe, palette } = things
    for (const thing of [outline, cast, light, around, ground, building, roof, front, furniture, parcels, goods, tags, truck, prints, marks, brushwork, inHand, signs, icons, wardrobe, palette]) thing?.dispose()
    this.things = null
  }
  close(): void {
    this.dispose()
    this.fetching.close()
    this.scene = null
    this.renderer.dispose()
  }
}

const partsOf = ({ light, around, ground, building, roof, front, furniture, parcels, goods, tags, truck, marks, brushwork, inHand, signs, icons, outline, cast }: Things) => [light.group, around.group, ground.mesh, building.group, roof.group, front.group, furniture.group, parcels.group, goods.group, tags.mesh, truck.group, marks.mesh, brushwork.mesh, inHand.group, signs.mesh, icons.mesh, outline.group, ...(cast ? [cast.group] : [])]
