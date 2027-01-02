// La mappa piatta (docs/TECNICA.md, 11): il negozio visto dall'alto a quadretti. Ha la stessa porta del mondo vero, così regole e
// tablet si guardano senza aspettare il 3D. È uno strumento di chi costruisce: conta che si leggano nomi e numeri, non che sia bella.
import { getFurniture, getGoods, getStructure, holds } from '../../catalog'
import type { Cell, Edge, Place, Tint, Time } from '../../shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../../shared/basics'
import type { PaintSpot } from '../../shared/commands'
import type { Change, FurnitureLook, Holding, PersonLook } from '../../shared/frame'
import { ACTION, TRUCK } from '../../shared/frame'
import type { Reason } from '../../shared/reasons'
import { TINTS } from '../../shared/tints'
import type { Thing } from '../../shared/world'
import { format, furnitureName, sayCard, visit, type Language } from '../../text'
import type { Painter, Scene } from '../../world'
import {
  Camera, UNPAINTED, cellAt, cellsOf, circleAt, edgeLine, edgeNear, fromGround, landsOf, onGrid, pieceAt, slotPicture, standing,
} from '../../world'

const GROUND = { grass: '#93a986', asphalt: '#6d777a', pavement: '#cfcabf', street: '#454d50', sales: '#dfe5e4', back: '#b6bfc0', dock: '#8a9496' }
/** Da quando la vista non ha niente da dire, un colore per categoria: si riconoscono casse, frighi e scaffali a colpo d'occhio. */
const CATEGORY: Readonly<Record<string, string>> = { refrigeration: '#a9d4e8', checkouts: '#f3c98b', checkout: '#f3c98b', stockroom: '#c3b49c', warehouse: '#c3b49c' }
const PRODUCT_COLORS: Readonly<Record<string, string>> = {
  white: '#f7f7f2', cream: '#f7ebc8', beige: '#dcc39a', yellow: '#f5c518', gold: '#c4932a', orange: '#f5862b', red: '#cf2e2b', darkRed: '#8a1f30', pink: '#f08bb0',
  purple: '#7a49ad', blue: '#1f58b5', sky: '#4aaee6', paleBlue: '#bfe3f2', green: '#2c8340', lightGreen: '#a4d35e', darkGreen: '#1b5533', brown: '#7a4a2b', gray: '#9aa5a8',
  silver: '#c6ced3', black: '#26292c',
}
const DARK = '#16282a', LIGHT = '#ffffff', OWNER = '#3fe0ea', YES = '#2fb463', NO = '#f0453a', WAITING = '#e39b1c'
const FACES = { happy: '#4bb36b', calm: '#7d93a6', upset: '#d9604c' }
const DOING: Readonly<Record<number, string>> = {
  [ACTION.wait]: 'aspetta', [ACTION.take]: 'prende', [ACTION.stock]: 'sistema', [ACTION.crate]: 'collo', [ACTION.build]: 'monta', [ACTION.scan]: 'serve',
  [ACTION.pay]: 'paga', [ACTION.miss]: 'non trova',
}
const TROUBLE = { unserved: 'non servita', empty: 'vuoto', build: 'da montare' }
const HOLDS: Readonly<Record<string, string>> = { basket: 'cestino ', cart: 'carrello ', bag: 'busta ' }
/** Un cestino sta al fianco, un carrello davanti; in metri, con chi lo porta in mezzo e davanti verso +z. */
const BASKET = { x: 0.24, z: -0.06, wide: 0.24, deep: 0.34 }, CART = { x: -0.28, z: 0.34, wide: 0.56, deep: 0.86 }
const COMPANION = '#b9c9d2', BOX = '#f4f6f7', FILLED = '#d98b2b', PAID = '#c9a06a'
/** Quanto resta su un incasso, in secondi. */
const RECEIPT = 1.4
const FONT = 'system-ui, sans-serif'

export class FlatMap implements Painter {
  /** Guarda sempre dritto in giù. */
  readonly camera = new Camera(() => 0)
  private readonly ink: CanvasRenderingContext2D
  private scene: Scene | null = null
  private width = 1
  private height = 1
  /** Quanti punti dello schermo vero fa un punto della pagina. */
  private density = 1
  private receipts: { readonly checkout: number; readonly total: number; left: number }[] = []

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ink = canvas.getContext('2d')
    if (!ink) throw new Error('la mappa piatta ha bisogno di una tela a due dimensioni')
    this.ink = ink
    // una costruzione da mettere online si ferma se trova questa parola nei file finali
    canvas.dataset.madeBy = 'STAND_IN flat map'
  }

  /** Si disegna tutto al momento: non c'è niente da scaricare. */
  load(): Promise<void> { return Promise.resolve() }
  build(scene: Scene): void {
    this.scene = scene
    this.receipts = []
  }
  changed(change: Change): void { if (change.is === 'receipt') this.receipts.push({ checkout: change.checkout, total: change.total, left: RECEIPT }) }
  settings(): void {}
  time(): Time { return (this.scene?.play.clock.time ?? 0) * 1000 }
  close(): void { this.scene = null }
  resize(width: number, height: number): void {
    this.density = Math.min(2, globalThis.devicePixelRatio || 1)
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.canvas.width = Math.round(this.width * this.density)
    this.canvas.height = Math.round(this.height * this.density)
  }
  picture(): Promise<Uint8Array<ArrayBuffer> | null> { return slotPicture(this.canvas) }

  // ------------------------------------------------------------ che cosa c'è sotto il puntatore
  edgeAt(x: number, y: number): { edge: Edge; side: 0 | 1 } | null {
    const at = this.camera.ground(x, y)
    return at && edgeNear(at.x, at.z, this.camera.view.floor)
  }

  /** Dall'alto di un muro si vede solo la linea. */
  wallAt(): null { return null }

  /** Dall'alto è la casella sotto il puntatore, anche se c'è sopra un arredo. */
  walkAt(x: number, y: number): Cell | null {
    const at = this.camera.ground(x, y), cell = at && cellAt(at.x, at.z, this.camera.view.floor)
    return cell && onGrid(cell) ? cell : null
  }

  thingAt(x: number, y: number): Thing | null {
    const { scene } = this, at = this.camera.ground(x, y)
    if (!scene || !at) return null
    const { shop, motion, rows } = scene.play, floor = this.camera.view.floor
    for (const shown of shop.people.values()) {
      const row = rows.get(shown.who)
      if (row === undefined || motion.floor(row) !== floor || Math.hypot(motion.x[row] - at.x, motion.z[row] - at.z) > 0.35) continue
      return shown.person.kind === 'owner' ? { owner: true } : { person: shown.person.id }
    }
    const truck = rows.get(TRUCK)
    if (truck !== undefined && Math.hypot(motion.x[truck] - at.x, motion.z[truck] - at.z) < 1.4) return { truck: true }
    for (const { now } of shop.furniture.values()) {
      // il marciapiede e i posti auto avranno una scheda dalla fase 2 (SC-59): fino ad allora sono solo pavimento
      if (now.place.floor !== floor || this.isFlat(now)) continue
      const spot = standing(now.place, getFurniture(now.model)), local = fromGround(spot, at.x, at.z)
      const { width, depth } = getFurniture(now.model)
      if (Math.abs(local.x) > width / 2 || Math.abs(local.z) > depth / 2) continue
      const shelf = this.shelfAt(now, local.x, local.z)
      return shelf ? { furniture: now.id, shelf } : { furniture: now.id }
    }
    const near = edgeNear(at.x, at.z, floor)
    if (near.distance < 0.14 && pieceAt(scene.play, near.edge)) return { wall: near.edge, side: near.side }
    const cell: Cell = { col: Math.floor(at.x) + 1, row: Math.floor(at.z) + 1, floor }
    if (this.signs(scene).some(({ x, z, wide, deep }) => at.x > x && at.x < x + wide && at.z > z && at.z < z + deep)) return { sign: true }
    if (shop.dockCells.some(({ col, row }) => col === cell.col && row === cell.row)) return { dock: true }
    return cell.col >= 1 && cell.col <= COLUMNS && cell.row >= 1 && cell.row <= ROWS ? { cell } : null
  }

  /** L'insegna, fuori da ogni ingresso: una striscia davanti alla porta, in metri. Sul portone non ce n'è. */
  private signs({ play: { shop } }: Scene): { readonly x: number; readonly z: number; readonly wide: number; readonly deep: number }[] {
    const useAt = (cell: Cell): string | undefined => shop.structure.uses[shop.roomAt(cell) - 1]
    return shop.structure.edges.filter(({ edge, opens }) => opens && edge.floor === this.camera.view.floor).flatMap(({ edge, piece }) => {
      const line = edgeLine(edge, getStructure(piece).width ?? 1), north = edge.side === 'north'
      const uses = [useAt(north ? { ...edge, row: edge.row - 1 } : { ...edge, col: edge.col - 1 }), useAt(edge)], outside = uses.indexOf(undefined)
      if (!uses.includes('sales') || outside < 0) return []
      const away = outside ? 0.2 : -0.7
      return north ? { x: line.x1, z: line.z1 + away, wide: line.x2 - line.x1, deep: 0.5 } : { x: line.x1 + away, z: line.z1, wide: 0.5, deep: line.z2 - line.z1 }
    })
  }

  /** I ripiani stanno in uno o due righe dentro l'arredo, nell'ordine dei loro numeri. */
  private shelfPlan(now: FurnitureLook): { rows: number; columns: number } {
    const rows = now.shelves.length > 2 ? 2 : 1
    return { rows, columns: Math.max(1, Math.ceil(now.shelves.length / rows)) }
  }
  private shelfAt(now: FurnitureLook, x: number, z: number): number | null {
    if (!now.shelves.length || now.state !== 'ready') return null
    const { width, depth } = getFurniture(now.model), { rows, columns } = this.shelfPlan(now)
    const column = Math.floor(((x + width / 2) / width) * columns), row = Math.floor(((z + depth / 2) / depth) * rows)
    const shelf = row * columns + column + 1
    return shelf >= 1 && shelf <= now.shelves.length ? shelf : null
  }

  // ------------------------------------------------------------ il disegno
  draw(seconds: number): boolean {
    const { scene, ink } = this
    if (!scene) return false
    this.onScreen()
    ink.fillStyle = GROUND.grass
    ink.fillRect(0, 0, this.width, this.height)
    this.onGround()
    this.drawGround(scene)
    // i colori di prova del pavimento stanno sotto arredi e persone, quelli dei muri sopra i muri
    this.drawPaint(scene, true)
    this.drawFurniture(scene)
    this.drawWalls(scene)
    this.drawSigns(scene)
    this.drawPaint(scene, false)
    this.drawPath(scene)
    this.drawPeople(scene)
    this.drawChoices(scene)
    this.drawHand(scene)
    this.drawReceipts(scene, seconds)
    this.drawStatus(scene)
    return this.receipts.length > 0
  }

  /** Da qui si disegna in metri di pavimento. */
  private onGround(): void {
    const { x, z, turn } = this.camera.view, { scale, centerX, centerY } = this.camera, cos = Math.cos(turn) * scale, sin = Math.sin(turn) * scale
    this.ink.setTransform(this.density, 0, 0, this.density, 0, 0)
    this.ink.transform(cos, sin, -sin, cos, centerX - x * cos + z * sin, centerY - x * sin - z * cos)
  }
  /** Da qui in punti della pagina: le scritte restano dritte anche se la vista è girata. */
  private onScreen(): void { this.ink.setTransform(this.density, 0, 0, this.density, 0, 0) }
  /** Un punto dello schermo, in metri. */
  private get point(): number { return 1 / this.camera.scale }

  private write(text: string, x: number, z: number, how: { size?: number; color?: string; behind?: string | null; bold?: boolean; down?: number; across?: number } = {}): void {
    const { ink } = this, at = this.camera.toScreen(x, 0, z), size = how.size ?? 11
    this.onScreen()
    ink.font = `${how.bold ? '600 ' : ''}${size}px ${FONT}`
    ink.textAlign = 'center'
    ink.textBaseline = 'middle'
    const left = at.x + (how.across ?? 0), top = at.y + (how.down ?? 0)
    if (how.behind) {
      const wide = ink.measureText(text).width + 8
      ink.fillStyle = how.behind
      ink.beginPath()
      ink.roundRect(left - wide / 2, top - size / 2 - 3, wide, size + 6, 4)
      ink.fill()
    }
    ink.fillStyle = how.color ?? DARK
    ink.fillText(text, left, top)
    this.onGround()
  }

  private box(cell: Cell, color: string): void {
    this.ink.fillStyle = color
    this.ink.fillRect(cell.col - 1, cell.row - 1, 1, 1)
  }

  private drawGround(scene: Scene): void {
    const { ink } = this, { play, look, hand } = scene, { structure } = play.shop, floor = this.camera.view.floor
    ink.fillStyle = GROUND.pavement
    ink.fillRect(0, 84, COLUMNS, 2)
    ink.fillStyle = GROUND.street
    ink.fillRect(-20, 86, COLUMNS + 40, 9)
    const lands = landsOf(structure.lots)
    ink.fillStyle = GROUND.asphalt
    for (const land of lands) ink.fillRect(land.minX, land.minZ, land.maxX - land.minX, land.maxZ - land.minZ)
    const rooms = structure.rooms[floor], tints = structure.floorTints[floor]
    if (rooms) for (let row = 1; row <= ROWS; row++) for (let col = 1; col <= COLUMNS; col++) {
      const number = cellNumber({ col, row, floor: 0 }), room = rooms[number]
      if (!room) continue
      const tint = tints?.[number] ?? UNPAINTED
      this.box({ col, row, floor }, tint === UNPAINTED ? GROUND[structure.uses[room - 1] ?? 'sales'] : TINTS[tint].color)
    }
    ink.fillStyle = 'rgba(255, 200, 60, .16)'
    for (const cell of structure.truckPath) ink.fillRect(cell.col - 1, cell.row - 1, 1, 1)

    if (look.grid || hand.what) {
      ink.strokeStyle = 'rgba(22, 40, 42, .16)'
      ink.lineWidth = this.point
      ink.beginPath()
      for (const land of lands) {
        for (let x = land.minX; x <= land.maxX; x++) { ink.moveTo(x, land.minZ); ink.lineTo(x, land.maxZ) }
        for (let z = land.minZ; z <= land.maxZ; z++) { ink.moveTo(land.minX, z); ink.lineTo(land.maxX, z) }
      }
      ink.stroke()
    }

    play.shop.dockCells.forEach((cell, place) => {
      const crate = play.shop.dock[place]
      ink.strokeStyle = 'rgba(255, 255, 255, .7)'
      ink.lineWidth = 2 * this.point
      ink.strokeRect(cell.col - 0.92, cell.row - 0.92, 0.84, 0.84)
      if (!crate) return
      const product = getGoods(crate.product)
      ink.fillStyle = '#c99a62'
      ink.fillRect(cell.col - 0.85, cell.row - 0.85, 0.7, 0.7)
      ink.fillStyle = colorOf(product.color)
      ink.fillRect(cell.col - 0.85, cell.row - 0.32, 0.7, 0.17)
      this.write(product.label.it, cell.col - 0.5, cell.row - 0.62, { size: 9 })
      this.write(String(crate.units), cell.col - 0.5, cell.row - 0.42, { size: 10, bold: true })
    })
  }

  private drawFurniture(scene: Scene): void {
    const { ink } = this, { play, hand } = scene, floor = this.camera.view.floor
    const moving = hand.what && 'model' in hand.what ? hand.what.moving : undefined
    const all = [...play.shop.furniture.values()].filter(({ now }) => now.place.floor === floor)
    // prima ciò che sta piatto sul piazzale
    all.sort((a, b) => Number(this.isFlat(b.now)) - Number(this.isFlat(a.now)))
    for (const shown of all) {
      const { now } = shown, model = getFurniture(now.model), at = standing(now.place, getFurniture(now.model))
      if (this.isFlat(now)) {
        ink.fillStyle = now.model === 'sidewalk' ? GROUND.pavement : '#7b8689'
        ink.fillRect(at.x - at.width / 2, at.z - at.depth / 2, at.width, at.depth)
        if (now.model !== 'sidewalk') {
          ink.strokeStyle = LIGHT
          ink.lineWidth = 0.08
          ink.strokeRect(at.x - at.width / 2 + 0.06, at.z - at.depth / 2 + 0.06, at.width - 0.12, at.depth - 0.12)
          this.write(`P${now.number}`, at.x, at.z, { color: LIGHT })
        }
        continue
      }
      ink.globalAlpha = now.id === moving ? 0.35 : 1
      this.drawPiece(now, model.category, now.state === 'ghost' ? 'ghost' : now.state)
      ink.globalAlpha = 1
      const { scale } = this.camera, name = `${model.code} · ${now.number}`
      const deep = (now.shelves.length && now.state === 'ready' ? at.depth / 2 : 0) * scale
      this.write(name, at.x, at.z, { size: 10, bold: true, down: deep ? deep + 8 : 0, behind: deep ? 'rgba(255, 255, 255, .78)' : null })
      if (now.state === 'ghost') this.write(this.arrival(play.clock.time * 1000, now.arrives, scene.settings.language), at.x, at.z, { size: 10, down: 13, behind: LIGHT })
      if (now.state === 'parcel') this.write(now.built ? `montato ${Math.round(now.built / 10)}%` : 'pacco', at.x, at.z, { size: 10, down: 13, behind: LIGHT })
      if (now.line) this.write(`${now.line} in fila`, at.x, at.z, { size: 10, down: 14, behind: LIGHT })
      if (shown.icon) this.write(TROUBLE[shown.icon] + (shown.shelf ? ` ${shown.shelf}` : ''), at.x, at.z, { size: 10, bold: true, color: LIGHT, behind: NO, down: -(at.depth / 2) * scale - 9 })
    }
  }
  private isFlat(now: FurnitureLook): boolean { return getFurniture(now.model).stands === 'yard' }

  /** Un arredo nelle sue misure, con il fronte e i ripiani. */
  private drawPiece(now: FurnitureLook, category: string, state: FurnitureLook['state']): void {
    const { ink } = this, extent = getFurniture(now.model), at = standing(now.place, extent), half = { x: extent.width / 2, z: Math.max(0.2, extent.depth / 2) }
    ink.save()
    ink.transform(Math.cos(at.turn), -Math.sin(at.turn), Math.sin(at.turn), Math.cos(at.turn), at.x, at.z)
    ink.fillStyle = state === 'parcel' ? '#c99a62' : state === 'ghost' ? 'rgba(255, 255, 255, .45)' : CATEGORY[category] ?? '#e8dcc6'
    ink.fillRect(-half.x + 0.04, -half.z + 0.04, half.x * 2 - 0.08, half.z * 2 - 0.08)
    if (state === 'ready') this.drawShelves(now, half)
    ink.strokeStyle = DARK
    ink.lineWidth = 1.5 * this.point
    ink.setLineDash(state === 'ghost' ? [0.16, 0.12] : [])
    ink.strokeRect(-half.x + 0.04, -half.z + 0.04, half.x * 2 - 0.08, half.z * 2 - 0.08)
    ink.setLineDash([])
    // il fronte: una freccia verso chi compra
    ink.fillStyle = DARK
    ink.beginPath()
    ink.moveTo(-0.13, half.z - 0.04)
    ink.lineTo(0.13, half.z - 0.04)
    ink.lineTo(0, half.z + 0.1)
    ink.fill()
    ink.restore()
  }

  private drawShelves(now: FurnitureLook, half: { x: number; z: number }): void {
    const { ink } = this, { rows, columns } = this.shelfPlan(now), model = getFurniture(now.model)
    if (!now.shelves.length) return
    const wide = (half.x * 2 - 0.12) / columns, deep = (half.z * 2 - 0.12) / rows
    now.shelves.forEach((shelf, i) => {
      const x = -half.x + 0.06 + (i % columns) * wide, z = -half.z + 0.06 + Math.floor(i / columns) * deep
      const product = shelf.product ? getGoods(shelf.product) : undefined
      const full = Math.max(1, product ? holds(model, product) : shelf.units)
      const part = Math.min(1, shelf.units / full)
      ink.fillStyle = 'rgba(255, 255, 255, .55)'
      ink.fillRect(x + 0.02, z + 0.02, wide - 0.04, deep - 0.04)
      ink.fillStyle = colorOf(product?.color)
      ink.fillRect(x + 0.02, z + 0.02 + (deep - 0.04) * (1 - part), wide - 0.04, (deep - 0.04) * part)
      if (!shelf.product || Math.min(wide, deep) * this.camera.scale < 13) return
      // la scritta resta dritta anche se l'arredo è girato
      const spot = standing(now.place, getFurniture(now.model)), cos = Math.cos(spot.turn), sin = Math.sin(spot.turn)
      const localX = x + wide / 2, localZ = z + deep / 2
      ink.save()
      this.write(String(shelf.units), spot.x + localX * cos + localZ * sin, spot.z - localX * sin + localZ * cos, { size: 9, bold: true, behind: 'rgba(255, 255, 255, .8)' })
      ink.restore()
    })
  }

  /** Le stesse parole della sua scheda (CO-57). */
  private arrival(now: number, arrives: number | undefined, language: Language): string {
    return arrives === undefined ? 'in viaggio' : sayCard({ code: 'parcel.onTheWay', left: Math.max(1, arrives - now) }, language)
  }

  private drawWalls(scene: Scene): void {
    const { ink } = this, { structure } = scene.play.shop, floor = this.camera.view.floor
    ink.lineCap = 'butt'
    for (const { edge, piece, opens } of structure.edges) {
      if (edge.floor !== floor) continue
      const line = edgeLine(edge, getStructure(piece).width ?? 1), glass = /window|glass/.test(piece)
      const outer = (scene.play.shop.roomAt(edge) === 0) !== (scene.play.shop.roomAt(edge.side === 'north' ? { ...edge, row: edge.row - 1 } : { ...edge, col: edge.col - 1 }) === 0)
      ink.strokeStyle = opens ? '#8a5a2b' : glass ? '#4aaee6' : DARK
      ink.lineWidth = opens ? 0.07 : outer ? 0.16 : 0.1
      ink.setLineDash(opens ? [0.2, 0.12] : [])
      ink.beginPath()
      ink.moveTo(line.x1, line.z1)
      ink.lineTo(line.x2, line.z2)
      ink.stroke()
    }
    ink.setLineDash([])
    for (const { edge, tints } of structure.wallTints) {
      if (edge.floor !== floor) continue
      const line = edgeLine(edge)
      tints.forEach((tint, side) => {
        if (tint === null) return
        const away = side ? 0.13 : -0.13, north = edge.side === 'north'
        ink.strokeStyle = TINTS[tint].color
        ink.lineWidth = 0.08
        ink.beginPath()
        ink.moveTo(line.x1 + (north ? 0 : away), line.z1 + (north ? away : 0))
        ink.lineTo(line.x2 + (north ? 0 : away), line.z2 + (north ? away : 0))
        ink.stroke()
      })
    }
  }

  /** Con i due colori del negozio (SC-64). */
  private drawSigns(scene: Scene): void {
    const { ink } = this, { name, main, second } = scene.play.shop
    for (const { x, z, wide, deep } of this.signs(scene)) {
      ink.fillStyle = TINTS[main]?.color ?? DARK
      ink.fillRect(x, z, wide, deep)
      ink.fillStyle = TINTS[second]?.color ?? DARK
      ink.fillRect(x, z + deep - 0.1, wide, 0.1)
      this.write(name, x + wide / 2, z + deep / 2, { size: 9, bold: true, color: TINTS[main]?.ink === 'dark' ? DARK : LIGHT })
    }
  }

  private drawPath(scene: Scene): void {
    const { ink } = this, { shop, motion, rows, ahead } = scene.play, owner = shop.owner(), row = owner ? rows.get(owner.who) : undefined
    if (row === undefined) return
    if (ahead.length) {
      ink.beginPath()
      ink.moveTo(motion.x[row], motion.z[row])
      ink.lineTo(motion.restX(row), motion.restZ(row))
      for (const cell of ahead) ink.lineTo(cell.col - 0.5, cell.row - 0.5)
      ink.setLineDash([0.25, 0.18])
      ink.strokeStyle = '#103536'
      ink.lineWidth = 0.16
      ink.stroke()
      ink.strokeStyle = OWNER
      ink.lineWidth = 0.09
      ink.stroke()
      ink.setLineDash([])
    }
    if (!scene.mark) return
    ink.strokeStyle = OWNER
    ink.lineWidth = 0.08
    ink.beginPath()
    ink.arc(scene.mark.cell.col - 0.5, scene.mark.cell.row - 0.5, circleAt(scene.mark.left).size / 2, 0, Math.PI * 2)
    ink.stroke()
  }

  /** «Famiglia di 3», «Studentessa»: con il numero, è ciò che serve per ritrovare nelle regole chi si vede. Chi lavora qui non ne ha bisogno. */
  private nameOf({ kind, profile, woman, companions }: PersonLook, language: Language): string {
    if (kind !== 'customer' || !profile) return ''
    const { words } = visit[language]
    return profile === 'family' && companions > 0 ? words.family({ people: companions + 1 }) : (woman ? words.profilesHer : words.profiles)[profile]
  }

  /** Chi è con lui, un passo indietro, e il cestino o il carrello: più scuro quanto più è pieno (formati.md, 4). */
  private drawCarried({ person: { kind, companions }, holds }: { readonly person: PersonLook; readonly holds: Holding | null }, x: number, z: number, yaw: number): void {
    const { ink } = this
    ink.save()
    ink.translate(x, z)
    // da qui davanti è verso +z
    ink.rotate(-yaw)
    ink.strokeStyle = DARK
    ink.lineWidth = 1.5 * this.point
    ink.fillStyle = COMPANION
    for (let one = 0; kind === 'customer' && one < companions; one++) {
      ink.beginPath()
      ink.arc(one % 2 ? 0.34 : -0.34, -0.34 - 0.4 * Math.floor(one / 2), 0.17, 0, Math.PI * 2)
      ink.fill()
      ink.stroke()
    }
    const box = holds?.what === 'cart' ? CART : holds?.what === 'basket' ? BASKET : null
    if (holds && box) {
      ink.fillStyle = BOX
      ink.fillRect(box.x, box.z, box.wide, box.deep)
      ink.fillStyle = holds.paid ? PAID : FILLED
      ink.fillRect(box.x, box.z, box.wide, (box.deep * holds.fill) / 3)
      ink.strokeRect(box.x, box.z, box.wide, box.deep)
    }
    ink.restore()
  }

  private drawPeople(scene: Scene): void {
    const { ink } = this, { shop, motion, rows, clock: time } = scene.play, floor = this.camera.view.floor
    const truck = rows.get(TRUCK)
    if (truck !== undefined) {
      ink.save()
      ink.translate(motion.x[truck], motion.z[truck])
      ink.rotate(-motion.yaw[truck])
      ink.fillStyle = '#e8edf0'
      ink.fillRect(-1.1, -3, 2.2, 6)
      ink.fillStyle = shop.main < TINTS.length ? TINTS[shop.main].color : '#225787'
      ink.fillRect(-1.1, 1.6, 2.2, 1.4)
      ink.restore()
      this.write('camion', motion.x[truck], motion.z[truck], { behind: LIGHT })
    }
    for (const shown of shop.people.values()) {
      const row = rows.get(shown.who)
      if (row === undefined || motion.floor(row) !== floor) continue
      const x = motion.x[row], z = motion.z[row], yaw = motion.yaw[row], owner = shown.person.kind === 'owner'
      this.drawCarried(shown, x, z, yaw)
      ink.fillStyle = owner ? OWNER : shown.person.kind === 'employee' ? '#e39b1c' : FACES[shown.face]
      ink.strokeStyle = DARK
      ink.lineWidth = 1.5 * this.point
      ink.beginPath()
      ink.arc(x, z, 0.3, 0, Math.PI * 2)
      ink.fill()
      ink.stroke()
      // il naso: da che parte guarda
      ink.fillStyle = DARK
      ink.beginPath()
      ink.arc(x + Math.sin(yaw) * 0.3, z + Math.cos(yaw) * 0.3, 0.09, 0, Math.PI * 2)
      ink.fill()
      this.write(owner ? 'TU' : String(shown.person.id), x, z, { size: 10, bold: true, color: owner ? DARK : LIGHT })
      const doing = DOING[motion.action(row)], held = shown.holds, carries = !held ? '' : held.what === 'crate' ? 'collo' : `${HOLDS[held.what] ?? ''}${held.products?.length ?? 0} pz${held.paid ? ' pagati' : ''}`
      const says = [this.nameOf(shown.person, scene.settings.language), doing && `${doing}${motion.shelf(row) ? ` ${motion.shelf(row)}` : ''}${motion.action(row) === ACTION.build ? ` ${Math.round(motion.part(row, time.time) * 100)}%` : ''}`, carries].filter(Boolean).join(' · ')
      if (says) this.write(says, x, z, { size: 9, down: 0.3 * this.camera.scale + 8, behind: 'rgba(255, 255, 255, .82)' })
    }
  }

  // ------------------------------------------------------------ ciò che si indica, si sceglie, si ha in mano
  private outline(thing: Thing, color: string, points: number): void {
    const { ink, scene } = this
    if (!scene) return
    ink.strokeStyle = color
    ink.lineWidth = points * this.point
    ink.beginPath()
    if ('furniture' in thing) {
      const shown = scene.play.shop.furnitureById(thing.furniture)
      if (!shown) return
      const at = standing(shown.now.place, getFurniture(shown.now.model))
      ink.rect(at.x - at.width / 2, at.z - at.depth / 2, at.width, at.depth)
    } else if ('wall' in thing) {
      const line = edgeLine(thing.wall)
      ink.moveTo(line.x1, line.z1)
      ink.lineTo(line.x2, line.z2)
    } else if ('dock' in thing) for (const cell of scene.play.shop.dockCells) ink.rect(cell.col - 1, cell.row - 1, 1, 1)
    else if ('sign' in thing) for (const { x, z, wide, deep } of this.signs(scene)) ink.rect(x, z, wide, deep)
    else {
      const slot = 'owner' in thing ? scene.play.shop.owner()?.who : 'person' in thing ? scene.play.shop.personById(thing.person)?.who : 'truck' in thing ? TRUCK : undefined
      const row = slot === undefined ? undefined : scene.play.rows.get(slot)
      if (row === undefined) return
      ink.arc(scene.play.motion.x[row], scene.play.motion.z[row], 'truck' in thing ? 2 : 0.4, 0, Math.PI * 2)
    }
    ink.stroke()
  }

  private drawChoices(scene: Scene): void {
    if (scene.selected) this.outline(scene.selected, '#ff9433', 4)
    if (scene.over) this.outline(scene.over, '#ff9433', 2)
    if (scene.preview && 'remove' in scene.preview) this.drawEdge(scene.preview.remove, 1, NO)
  }
  private drawPaint(scene: Scene, floors: boolean): void {
    const { ink } = this, { preview, brush } = scene
    const here = (spot: PaintSpot): boolean => ('floor' in spot || ('all' in spot && spot.all === 'floor')) === floors
    if (preview && 'spots' in preview) for (const spot of preview.spots) if (here(spot)) this.drawSpot(scene, spot, preview.tint)
    if (!brush || !here(brush)) return
    ink.globalAlpha = 0.6
    this.drawSpot(scene, brush, 25)
    ink.globalAlpha = 1
  }
  private drawEdge(edge: Edge, wide: number, color: string): void {
    const line = edgeLine(edge, wide)
    this.ink.strokeStyle = color
    this.ink.lineWidth = 0.24
    this.ink.beginPath()
    this.ink.moveTo(line.x1, line.z1)
    this.ink.lineTo(line.x2, line.z2)
    this.ink.stroke()
  }
  private drawSpot(scene: Scene, spot: PaintSpot, tint: Tint | null): void {
    const { structure } = scene.play.shop, color = tint === null ? LIGHT : TINTS[tint].color
    if ('floor' in spot) this.box(spot.floor, color)
    else if ('wall' in spot) this.drawEdge(spot.wall, 1, color)
    else {
      const room = scene.play.shop.roomAt(spot.room), rooms = structure.rooms[spot.room.floor]
      if (!room || !rooms) return
      if (spot.all === 'floor') rooms.forEach((number, i) => { if (number === room) this.box({ col: (i % COLUMNS) + 1, row: Math.floor(i / COLUMNS) + 1, floor: spot.room.floor }, color) })
      else for (const { edge } of structure.edges) if (scene.play.shop.roomAt(edge) === room || scene.play.shop.roomAt(edge.side === 'north' ? { ...edge, row: edge.row - 1 } : { ...edge, col: edge.col - 1 }) === room) this.drawEdge(edge, 1, color)
    }
  }

  private drawHand(scene: Scene): void {
    const { ink } = this, { hand } = scene
    const ghosts = hand.accepted.map(({ ghost }) => ({ ...ghost, color: YES }))
    if (hand.what && hand.at) ghosts.push({ what: hand.what, at: hand.at, color: hand.asked ? WAITING : hand.verdict.why ? NO : YES })
    for (const { what, at, color } of ghosts) {
      if ('piece' in what && 'side' in at) this.drawEdge(at, getStructure(what.piece).width ?? 1, color)
      if (!('model' in what) || !('facing' in at)) continue
      const model = getFurniture(what.model)
      ink.globalAlpha = 0.62
      for (const cell of cellsOf(at, getFurniture(what.model))) this.box(cell, color)
      this.drawPiece(asLook(what.model, at), model.category, 'ghost')
      ink.globalAlpha = 1
      const spot = standing(at, getFurniture(what.model))
      this.write(model.name.it, spot.x, spot.z, { size: 10, bold: true, behind: LIGHT })
    }
    if (!hand.what || !hand.at) return
    // il motivo lo scrive la pagina, con le sue parole: qui c'è il codice, per chi prova senza la pagina
    const says = hand.asked ? 'chiedo alle regole…' : hand.verdict.why ? inWords(hand.verdict.why) : 'si può'
    this.write(says, hand.at.col - 0.5, hand.at.row - 1, { size: 11, bold: true, color: LIGHT, behind: hand.asked ? WAITING : hand.verdict.why ? NO : YES, down: -12 })
  }

  private drawReceipts(scene: Scene, seconds: number): void {
    this.receipts = this.receipts.filter((receipt) => (receipt.left -= seconds) > 0)
    for (const { checkout, total, left } of this.receipts) {
      const shown = scene.play.shop.furniture.get(checkout)
      if (!shown) continue
      const at = standing(shown.now.place, getFurniture(shown.now.model))
      this.write(format[scene.settings.language].income(total), at.x, at.z, { size: 13, bold: true, color: LIGHT, behind: YES, down: -24 - 20 * (1 - left / RECEIPT) })
    }
  }

  /** In alto a sinistra: ciò che le regole hanno detto fin qui. */
  private drawStatus(scene: Scene): void {
    const { ink } = this, { play, over, settings } = scene, { shop, clock: time } = play, minutes = time.time
    const day = Math.floor(minutes / 1440) + 1, ofDay = minutes - (day - 1) * 1440
    const lines = [
      `${shop.name} · ${{ open: 'aperto', closing: 'in chiusura', closed: 'chiuso' }[shop.state]} · giorno ${day}, ${format[settings.language].clock(Math.floor(ofDay))}`,
      `${format[settings.language].fullMoney(shop.balance)} · ${shop.people.size} persone · passo ${play.step}${time.still ? ' · in pausa' : ''}`,
      `ritardo ${time.lag.toFixed(2)} s${play.motion.lost ? ` · tratti persi ${play.motion.lost}` : ''}${play.broken ? ' · MESSAGGI PERSI' : ''}`,
    ]
    if (over && 'furniture' in over) {
      const shown = shop.furnitureById(over.furniture), shelf = over.shelf ? shown?.now.shelves[over.shelf - 1] : undefined
      if (shown) lines.push(furnitureName(shown.now, settings.language) + (shelf ? ` · ripiano ${over.shelf}: ${shelf.product ? `${getGoods(shelf.product).name.it} ${shelf.units}` : 'libero'}` : ''))
    }
    this.onScreen()
    ink.font = `12px ${FONT}`
    ink.textAlign = 'left'
    ink.textBaseline = 'top'
    const { free } = this.camera, left = free.left + 10, top = free.top + 10
    ink.fillStyle = 'rgba(255, 255, 255, .86)'
    ink.beginPath()
    ink.roundRect(left - 6, top - 6, Math.max(...lines.map((line) => ink.measureText(line).width)) + 12, lines.length * 16 + 10, 6)
    ink.fill()
    ink.fillStyle = DARK
    lines.forEach((line, i) => ink.fillText(line, left, top + i * 16))
  }
}

const colorOf = (name: string | undefined): string => (name ? PRODUCT_COLORS[name] ?? '#9aa5a8' : 'rgba(0, 0, 0, 0)')
const inWords = (why: Reason): string => `${why.code} ${Object.entries(why).filter(([key]) => key !== 'code').map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`).join(', ')}`.trim()
const asLook = (model: string, place: Place): FurnitureLook => ({ id: 0, model, number: 0, place, state: 'ghost', shelves: [] })
