// La sosta sullo stile (docs/tecnica/negozio-3d.md, 3; AS-11…14): due scene affiancate nella stessa tela, una telecamera sola e la stessa
// luce. A sinistra arredi e colori di una strada, a destra dell'altra; le persone sono le stesse. Si toglie dopo la scelta di Manuel.
import { Camera as Eye, Color, NeutralToneMapping, PCFShadowMap, PMREMGenerator, Scene, WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getFurniture, getProduct } from '../catalog'
import type { CatalogId, Facing, Slot } from '../shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../shared/basics'
import type { FurnitureLook, Segment, StructureLook } from '../shared/frame'
import { ACTION, NONE, NO_SHELF } from '../shared/frame'
import type { ModelIndex } from '../shared/models'
import type { Motion as Entry } from '../shared/motions'
import faces from '../shared/symbols/faces.json'
import shop from '../shared/symbols/shop.json'
import { Acting, doorAt, gesturePoint, motionOf, movementFor } from './acting'
import { Building } from './building'
import { Camera } from './camera'
import { Feet } from './feet'
import { Furniture } from './furniture'
import type { Loose } from './goods'
import { Goods, crateFor, shapeKey, sizeInHand, sizeOf } from './goods'
import { landOf } from './grid'
import { GROUND_COLORS, Ground } from './ground'
import type { Label } from './labels'
import { drawLabel, labelSize, loadFonts } from './labels'
import { Layers } from './layers'
import { Light } from './light'
import { Wardrobe } from './materials'
import type { Model, ModelSource } from './model'
import { Library, siteModels } from './models'
import { Motion } from './motion'
import { listenToMouse } from './mouse'
import { Palette } from './palette'
import type { Outfit } from './people'
import { People } from './people'
import type { Quality } from './quality'
import { LEVELS, densityFor, seesNear } from './quality'
import { lookThrough } from './renderer'
import type { Settings } from './stage'

type Language = Settings['language']

/** `style.json`, uno per strada (docs/tecnica/modelli.md, 11). */
export interface StyleColors {
  readonly shop: Readonly<Record<'main' | 'second' | 'wall' | 'outside' | 'band' | 'trim' | 'frame' | 'floor' | 'joint' | 'ground', string>>
  readonly goods: Readonly<Record<CatalogId, { readonly main: string; readonly second: string }>>
}
/** Finché il file di una strada manca. */
export const USUAL_COLORS: StyleColors = {
  shop: { main: '#008577', second: '#ff9433', wall: '#fff5e0', outside: '#f4f5f2', band: 'main', trim: 'second', frame: '#fbfaf6', floor: '#cbd3d3', joint: '#b7c1c2', ground: '#5b6467' },
  goods: { spaghetti: { main: '#1f58b5', second: '#f5c518' }, 'fresh-milk': { main: '#1f58b5', second: '#bfe3f2' }, yogurt: { main: '#f08bb0', second: '#cf2e2b' } },
}
export interface StyleSide { readonly models: ModelSource; readonly colors: StyleColors }
/** I modelli e i colori di una strada, come li ha appena scritti `npm run models -- --style a`. Solo in sviluppo (docs/TECNICA.md, 14). */
export async function styleSide(style: string): Promise<StyleSide> {
  const folder = `/models/style-${style}`, read = async <Kind>(name: string, without: Kind): Promise<Kind> => {
    const answer = await fetch(`${folder}/${name}`, { cache: 'no-store' })
    return answer.ok ? (await answer.json()) as Kind : without
  }
  const [list, colors] = await Promise.all([read<ModelIndex>('index.json', { blender: '', files: {}, products: {} }), read('style.json', USUAL_COLORS)])
  return { models: siteModels(list, (key) => `${folder}/${key}.glb`), colors }
}
export interface StyleStop {
  /** I colori della scena `side`, presi dalla strada di un'altra: gli arredi restano i suoi. */
  colors(side: number, from: number): void
  language(language: Language): void
  /** Fermo a un istante del giro, per una fotografia; `null`, si muove. */
  hold(at: number | null): void
  view(view: Partial<{ x: number; z: number; distance: number; turn: number }>): void
  /** Quanti fotogrammi al secondo negli ultimi due secondi, e quanto è costato disegnarne uno. */
  readonly speed: { readonly frames: number; readonly calls: number; readonly triangles: number }
  /** Quanto dura il giro, in secondi. */
  readonly lap: number
  close(): void
}

// ---------------------------------------------------------------- la scena: caselle, arredi, merce
const ROOM = { fromCol: 49, toCol: 56, fromRow: 68, toRow: 71 }
const SHELF: Slot = 1, FRIDGE: Slot = 2
const place = (col: number, facing: Facing): FurnitureLook['place'] => ({ col, row: ROOM.fromRow, floor: 0, facing })
/** Sul ripiano del latte ne mancano due: così si vede che il pezzo preso era davvero lì. */
const STOCK: Readonly<Record<Slot, readonly { readonly product: CatalogId; readonly units: number }[]>> = {
  [SHELF]: [{ product: 'spaghetti', units: 30 }],
  [FRIDGE]: Array.from({ length: 10 }, (_, i) => ((i % 5) % 2 === 0 ? { product: 'fresh-milk', units: i === 2 ? 8 : 7 } : { product: 'yogurt', units: 18 })),
}
const FURNITURE: readonly (readonly [Slot, FurnitureLook])[] = [
  [SHELF, { id: 1, model: 'wall-shelf-small', number: 1, place: place(51, 2), state: 'ready', shelves: STOCK[SHELF] }],
  [FRIDGE, { id: 2, model: 'fridge-double-door', number: 1, place: place(53, 2), state: 'ready', shelves: STOCK[FRIDGE] }],
]
const PRODUCTS: readonly CatalogId[] = ['spaghetti', 'fresh-milk', 'yogurt']
/** Ciò che si vede all'inizio: i due arredi e quasi tutto il giro, un po' di lato. */
const SEEN = { minX: 49.3, maxX: 54.4, minZ: 67, maxZ: 70.7 }, TURN = 0.3
/** Il terzo ripiano, dietro l'anta sinistra: sta all'altezza della mano. */
const MILK_SHELF = 3

function structure(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS), edges: StructureLook['edges'][number][] = []
  for (let row = ROOM.fromRow; row <= ROOM.toRow; row++) for (let col = ROOM.fromCol; col <= ROOM.toCol; col++) rooms[cellNumber({ col, row, floor: 0 })] = 1
  for (let col = ROOM.fromCol; col <= ROOM.toCol; col++) edges.push({ edge: { col, row: ROOM.fromRow, floor: 0, side: 'north' }, piece: 'structure-wall', opens: false, back: 0 })
  return { rooms: [rooms], uses: ['sales'], edges, floorTints: [new Uint8Array(COLUMNS * ROWS).fill(255)], wallTints: [], lots: [0], dockCells: [], truckPath: [] }
}

// ---------------------------------------------------------------- il giro del proprietario, scritto con i tratti veri
/** Metri al secondo: il passo vero (PA-37). */
const PACE = 2.5
const DOOR = { x: 48.2, z: 70.5 }, AT_SHELF = { x: 50.5, z: 68.5 }, AT_FRIDGE = { x: 52.5, z: 68.5 }
/** Quanto sta davanti allo scaffale, quanto resta fuori fra un'andata e l'altra, e quanto dura la presa dietro un'anta (CL-61). */
const LOOKS = 1.8, OUTSIDE = 0.9, TAKES = 1.5

interface Lap { readonly segments: readonly Segment[]; readonly end: number; readonly crate: readonly [number, number]; readonly take: readonly [number, number]; readonly inside: readonly (readonly [number, number])[] }
function writeLap(): Lap {
  const segments: Segment[] = []
  let time = 0, at = { ...DOOR }
  const add = (action: Segment['action'], to: { x: number; z: number }, seconds: number, more: Partial<Segment> = {}): void => {
    segments.push({ who: 1, action, atOnce: false, floor: 0, cart: null, furniture: NONE, shelf: NO_SHELF, units: 0, fromX: at.x, fromZ: at.z, toX: to.x, toZ: to.z, start: time, end: time + seconds, ...more })
    time += seconds
  }
  const walk = (to: { x: number; z: number }): void => {
    // si cammina solo in quattro direzioni (PA-115)
    for (const corner of at.z > to.z ? [{ x: to.x, z: at.z }, to] : [{ x: at.x, z: to.z }, to]) {
      const way = Math.abs(corner.x - at.x) + Math.abs(corner.z - at.z)
      if (!way) continue
      add(ACTION.walk, corner, way / PACE)
      at = corner
    }
  }
  const wall = { x: 0, z: -1 }, facing = (): { x: number; z: number } => ({ x: at.x + wall.x, z: at.z + wall.z })
  walk(AT_SHELF)
  add(ACTION.idle, facing(), LOOKS, { furniture: SHELF })
  walk(DOOR)
  const crate: [number, number] = [0, time]
  add(ACTION.idle, { x: at.x + 1, z: at.z }, OUTSIDE)
  const back = time
  walk(AT_FRIDGE)
  const take: [number, number] = [time, time + TAKES]
  add(ACTION.take, facing(), TAKES, { furniture: FRIDGE, shelf: MILK_SHELF, units: 1 })
  add(ACTION.idle, facing(), 0.35)
  walk(DOOR)
  const gone = time
  add(ACTION.idle, { x: at.x + 1, z: at.z }, OUTSIDE)
  return { segments, end: time, crate, take, inside: [[0, crate[1]], [back, gone]] }
}
const LAP = writeLap()
/** Chi entra e chi esce cresce, o si rimpicciolisce, in un quarto di secondo. */
const APPEARS = 0.25

const OWNER: Outfit = {
  skin: '#eec5a3',
  wears: [
    { part: 'hair', shape: 'hair_quiff', colors: ['#5b3a26'] }, { part: 'top', shape: 'top_hoodie', colors: ['#2f4a75', '#22385b', '#f4f5f2'] },
    { part: 'pants', shape: 'pants_jeans', colors: ['#4a6f9f'] }, { part: 'shoes', shape: 'shoes_low', colors: ['#f7f7f4', '#cfd6d8', '#f7f7f4'] },
  ],
}
const FACES = faces as unknown as Readonly<Record<string, Readonly<Record<string, readonly { readonly fill: string; readonly path: string }[]>>>>

/** Una scena: tutto ciò che si vede in una metà dello schermo. */
class Side {
  readonly scene = new Scene()
  private readonly level
  private readonly palette = new Palette()
  private readonly persons = new Palette()
  private readonly wardrobe: Wardrobe
  private readonly peopleWardrobe: Wardrobe
  readonly light: Light
  private readonly ground: Ground
  private readonly furniture: Furniture
  private readonly building: Building
  private readonly goods: Goods
  private readonly labels: { readonly packs: Layers; readonly crates: Layers }
  private readonly faces: Layers
  private readonly people: People | null
  private readonly acting: Acting | null
  private readonly feet: Feet | null
  private readonly motion = new Motion()
  private readonly row = this.motion.add()
  private readonly milk: Loose = { product: 'fresh-milk', crate: false, x: 0, y: 0, z: 0, turn: 0, scale: 1 }
  private readonly crate: Loose = { product: 'spaghetti', crate: true, x: 0, y: 0, z: 0, turn: 0, scale: 1 }
  private near = true
  private time = Infinity
  private readonly plan = structure()

  constructor(private readonly gl: WebGLRenderer, quality: Quality, private readonly library: Library, people: Library, private colors: StyleColors, private language: Language) {
    this.level = LEVELS[quality]
    const { level, palette, scene } = this
    scene.background = new Color('#cfd8dc')
    this.wardrobe = new Wardrobe(level, palette)
    this.peopleWardrobe = new Wardrobe(level, this.persons)
    this.light = new Light(level)
    this.ground = new Ground(level)
    this.furniture = new Furniture(library, palette, this.wardrobe, () => ({ main: this.colors.shop.main, second: this.colors.shop.second, zones: this.zones }))
    this.building = new Building(library.building, palette, this.wardrobe, () => {
      const { main, second, wall, outside, band, trim, frame } = this.colors.shop, named = (color: string): string => (color === 'main' ? main : color === 'second' ? second : color)
      return { wall: named(wall), outside: named(outside), back: named(outside), band: named(band), trim: named(trim), frame: named(frame) }
    })
    this.labels = { packs: new Layers(gl, level.label, PRODUCTS.length), crates: new Layers(gl, 128, PRODUCTS.length) }
    this.goods = new Goods((key) => library.shape(key), palette, this.wardrobe, this.labels, (product) => ({ ...this.colors.goods[product], layer: PRODUCTS.indexOf(product) }))
    this.faces = new Layers(gl, 256, 1)
    scene.add(this.light.group, this.ground.mesh, this.furniture.group, this.building.group, this.goods.group)
    this.people = people.people && new People(people.people, this.peopleWardrobe, this.persons, this.faces)
    this.acting = people.people && new Acting(people.people.clips)
    this.feet = people.people && new Feet(people.people)
    if (this.people) {
      scene.add(this.people.group)
      this.people.dress(this.row, OWNER, { height: 1, stout: 0, face: 0 })
    }
    this.faces.draw((pen, _, size) => {
      pen.setTransform(size / 24, 0, 0, size / 24, 0, 0)
      for (const { fill, path } of FACES.owner.calm) { pen.fillStyle = fill === 'hair' ? OWNER.wears[0].colors[0] : fill; pen.fill(new Path2D(path)) }
    })
    this.light.cover({ minX: ROOM.fromCol - 4, maxX: ROOM.toCol + 3, minZ: ROOM.fromRow - 4, maxZ: ROOM.toRow + 4 })
    for (const [slot, look] of FURNITURE) this.furniture.put(slot, look)
    this.paint()
    this.fill()
  }
  private zones: ((model: string, zone: string) => string | undefined) | undefined

  /** Cambia solo i colori: quelli di `colors`, e per gli arredi quelli dello stesso arredo nell'altra strada. */
  recolor(colors: StyleColors, zones: ((model: string, zone: string) => string | undefined) | undefined): void {
    this.colors = colors
    this.zones = zones
    this.furniture.repaint()
    this.goods.repaint()
    this.paint()
  }
  setLanguage(language: Language): void { this.language = language; this.paint() }
  /** Di che colore nasce una zona di un arredo di questa strada. */
  readonly zoneColor = (model: string, zone: string): string | undefined => this.library.furniture(model)?.zones.find(({ name }) => name === zone)?.start

  private paint(): void {
    const { shop: its } = this.colors
    this.ground.show(this.plan, 0, { ...GROUND_COLORS, sales: its.floor, asphalt: its.ground })
    this.building.show(this.plan, 0)
    const draw = (layers: Layers, shapeOf: (product: CatalogId) => Model): void => layers.draw((pen, layer, size) => {
      const product = PRODUCTS[layer], shape = shapeOf(product).near.opaque, area = shape && labelSize(shape)
      if (!area) return
      drawLabel(pen, labelFor(product, this.colors, this.language, area.width / area.height), size)
    })
    draw(this.labels.packs, (product) => this.library.shape(shapeKey(product)))
    draw(this.labels.crates, (product) => this.library.shape(`shapes/${crateFor(product)}`))
    this.light.stale = true
  }
  private fill(milk = STOCK[FRIDGE][MILK_SHELF - 1].units): void {
    for (const [slot, { model }] of FURNITURE) {
      const kept = this.furniture.get(slot)
      if (kept) STOCK[slot].forEach(({ product, units }, i) => this.goods.put(slot, i + 1, kept.at, kept.model, product, slot === FRIDGE && i === MILK_SHELF - 1 ? milk : units, getFurniture(model).space))
    }
  }

  /** Porta la scena all'istante `time` del giro. */
  tick(time: number, seconds: number): void {
    const { motion, row, people, acting, goods } = this
    if (time < this.time) {
      // fuori tutto torna com'era, e il giro ricomincia
      motion.remove(row)
      motion.add()
      acting?.forget(row)
      this.feet?.forget(row)
      goods.drop(this.milk)
      this.fill()
      this.next = 0
      this.taken = false
    }
    this.time = time
    // come nel gioco, i tratti arrivano un po' alla volta
    while (this.next < LAP.segments.length && LAP.segments[this.next].start <= time + 0.4) motion.push(row, LAP.segments[this.next++], 0, time)
    motion.update(time, seconds)
    if (people && acting) this.act(time, seconds, people, acting)
  }
  private next = 0
  private taken = false

  private act(time: number, seconds: number, people: People, acting: Acting): void {
    const { motion, row, goods } = this, carrying = time < LAP.crate[1], [from, to] = LAP.take, action = motion.action(row)
    const door = motionOf('door_left_mid')
    let opening = 0
    if (time >= from && time < to && door && acting.has('door_left_mid') === 'door_left_mid') {
      const point = gesturePoint((time - from) / (to - from), to - from, door)
      acting.play(row, 'door_left_mid', point, seconds)
      opening = doorAt(point, door)
      if (!this.taken && point >= (door.touch ?? 0.45)) this.take()
    } else {
      const walks = action === ACTION.walk || motion.speed[row] > 0.6, name = acting.has(...movementFor(walks ? ACTION.walk : action, carrying ? 'both-hands' : 'nothing'))
      acting.play(row, name, walks ? motion.step[row] : (time / ((motionOf(name) as Entry | null)?.seconds ?? 1)) % 1, seconds)
      // la coda del gesto: l'anta finisce di chiudersi mentre lui si volta
      if (door && time >= to && time < to + 0.5) opening = doorAt(Math.min(1, gesturePoint(1, to - from, door) + ((time - to) / door.seconds) * 1.4), door)
    }
    this.furniture.open(FRIDGE, 1, opening)
    const visible = LAP.inside.reduce((most, [start, end]) => Math.max(most, Math.min((time - start) / APPEARS, (end - time) / APPEARS)), 0), size = Math.max(0.001, Math.min(1, visible))
    people.dress(row, OWNER, { height: size, stout: 0, face: 0 })
    const walks = action === ACTION.walk || (action === ACTION.idle && motion.speed[row] > 0.6)
    this.feet?.update(row, motion, acting, size, walks ? [0.08, 0.3] : null, seconds)
    if (this.feet) people.update(motion, acting, this.feet, () => 0)
    this.hold(time, carrying, size, people, acting)
    goods.update(this.near)
  }
  private take(): void {
    this.taken = true
    this.fill(STOCK[FRIDGE][MILK_SHELF - 1].units - 1)
    this.goods.carry(this.milk)
  }
  /** Ciò che ha in mano segue il palmo, e resta diritto. */
  private hold(time: number, carrying: boolean, size: number, people: People, acting: Acting): void {
    const { motion, row, crate, milk, goods } = this
    if (carrying) {
      const [x, y, z] = people.prop(row, motion, acting)
      Object.assign(crate, { x, y, z, turn: motion.yaw[row], scale: size })
      goods.carry(crate)
    } else goods.drop(crate)
    if (!this.taken) return
    const spot = goods.spotOf(FRIDGE, MILK_SHELF, STOCK[FRIDGE][MILK_SHELF - 1].units), [px, py, pz] = people.palm(row, 1, motion, acting)
    const contact = LAP.take[0] + (LAP.take[1] - LAP.take[0]) * 0.6, near = Math.min(1, Math.max(0, (time - contact) / 0.18))
    const real = sizeInHand('fresh-milk') * size, high = sizeOf('fresh-milk')[2] * real
    // dal ripiano alla mano in un attimo: lì arriva anche alla grandezza che ha in mano
    const to = { x: px, y: py - Math.min(0.12, high * 0.45), z: pz, scale: real }
    const start = spot ?? { ...to, turn: 0 }
    Object.assign(milk, {
      x: start.x + (to.x - start.x) * near, y: start.y + (to.y - start.y) * near, z: start.z + (to.z - start.z) * near,
      turn: motion.yaw[row], scale: start.scale + (to.scale - start.scale) * near,
    })
  }

  draw(camera: Camera, seconds: number): boolean {
    this.near = seesNear(this.level, camera.view.distance, this.near)
    this.furniture.update(this.near, 0)
    this.building.update(camera.view.turn, false, seconds)
    this.people?.show(this.near)
    this.goods.update(this.near)
    return true
  }
  dispose(): void {
    for (const thing of [this.light, this.ground, this.furniture, this.building, this.goods, this.people, this.labels.packs, this.labels.crates, this.faces, this.wardrobe, this.peopleWardrobe, this.palette, this.persons]) thing?.dispose()
  }
}

function labelFor(product: CatalogId, colors: StyleColors, language: Language, aspect: number): Label {
  const { label, shape } = getProduct(product)
  return { ...colors.goods[product], text: label[language], symbol: shop.basket, aspect, round: ROUND.has(shape) }
}
/** Le forme tonde: l'etichetta fa il giro. */
const ROUND = new Set(['shape-bottle', 'shape-cup'])

export async function createStyleStop(canvas: HTMLCanvasElement, sides: readonly StyleSide[], people: ModelSource, quality: Quality, language: Language): Promise<StyleStop> {
  const level = LEVELS[quality], gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  gl.toneMapping = NeutralToneMapping
  gl.shadowMap.enabled = level.shadow > 0
  gl.shadowMap.type = PCFShadowMap
  gl.info.autoReset = false
  gl.setScissorTest(true)
  const persons = new Library(people, () => {})
  const libraries = sides.map(({ models }) => new Library(models, () => {}))
  await Promise.all([
    loadFonts(), persons.want([]),
    ...libraries.map((library) => library.want(FURNITURE.map(([, { model }]) => model), [...PRODUCTS.map(shapeKey), ...PRODUCTS.map((product) => `shapes/${crateFor(product)}`)])),
  ])
  const scenes = sides.map(({ colors }, i) => new Side(gl, quality, libraries[i], persons, colors, language))
  if (level.reflections) {
    const maker = new PMREMGenerator(gl), room = new RoomEnvironment(), light = maker.fromScene(room, 0.04).texture
    for (const { scene } of scenes) { scene.environment = light; scene.environmentIntensity = 0.3 }
    room.dispose()
    maker.dispose()
  }

  const camera = new Camera(), eye = new Eye()
  eye.matrixAutoUpdate = false
  let width = 1, height = 1, held: number | null = null, clock = 0, last = performance.now(), request = 0, resized = true
  const measure = (): void => {
    const area = canvas.getBoundingClientRect()
    width = Math.max(1, area.width); height = Math.max(1, area.height); resized = true
    camera.resize(width / scenes.length, height)
  }
  measure()
  camera.setLot(landOf([0]))
  camera.place({ ...camera.framing(SEEN, TURN, 2.1), turn: TURN })
  const watch = new ResizeObserver(measure)
  watch.observe(canvas)
  /** Le scene guardano tutte dalla stessa telecamera: conta dove si è nella propria. */
  const local = (x: number): number => x % (width / scenes.length)
  const stopListening = listenToMouse(canvas, {
    hover: () => {}, click: () => {}, rightClick: () => {}, drop: () => {},
    press: (at, button) => { if (button === 'left') camera.grab(local(at.x), at.y) },
    drag: (at, button, across) => { if (button === 'left') camera.drag(local(at.x), at.y); else camera.rotate(across) },
    wheel: (steps, at) => camera.zoom(steps, local(at.x), at.y),
  })
  const times: number[] = []
  const frame = (now: number): void => {
    request = requestAnimationFrame(frame)
    const seconds = Math.min(0.1, (now - last) / 1000)
    last = now
    times.push(now)
    while (times.length > 2 && now - times[0] > 2000) times.shift()
    if (held === null) { clock = (clock + seconds) % LAP.end; for (const scene of scenes) scene.tick(clock, seconds) }
    camera.tick(seconds)
    if (resized) {
      resized = false
      gl.setPixelRatio(densityFor(level, window.devicePixelRatio, width, height))
      gl.setSize(width, height, false)
    }
    gl.info.reset()
    const half = width / scenes.length
    lookThrough(eye, camera, half, height)
    scenes.forEach((side, i) => {
      side.draw(camera, seconds)
      gl.setViewport(i * half, 0, half, height)
      gl.setScissor(i * half, 0, half, height)
      gl.render(side.scene, eye)
    })
  }
  request = requestAnimationFrame(frame)
  return {
    colors(side, from) { scenes[side].recolor(sides[from].colors, from === side ? undefined : scenes[from].zoneColor) },
    language(now) { for (const scene of scenes) scene.setLanguage(now) },
    hold(at) {
      held = at
      if (at === null) return
      // ci si arriva come nel gioco, a passi di un sessantesimo di secondo
      for (const scene of scenes) { scene.tick(LAP.end, 1 / 60); for (let time = 0; time <= at; time += 1 / 60) scene.tick(time, 1 / 60) }
      clock = at
    },
    view: (view) => camera.place({ ...camera.view, ...view }),
    get speed() { return { frames: times.length > 1 ? ((times.length - 1) * 1000) / (times[times.length - 1] - times[0]) : 0, calls: gl.info.render.calls, triangles: gl.info.render.triangles } },
    lap: LAP.end,
    close() {
      cancelAnimationFrame(request)
      watch.disconnect()
      stopListening()
      for (const scene of scenes) scene.dispose()
      gl.dispose()
    },
  }
}
