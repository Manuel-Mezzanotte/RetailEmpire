// Le persone nel negozio (docs/tecnica/negozio-3d.md, 4.4 e 7): di ognuna il vestito, il movimento, il viso, ciò che ha in mano e l'anta che
// apre. Le regole dicono l'azione; qui si sceglie come farla vedere, e a gesto cominciato si anticipa il pezzo che passa di mano.
import type { Group, WebGLRenderer } from 'three'
import type { CatalogId, Slot } from '../shared/basics'
import type { Change, PersonLook } from '../shared/frame'
import { ACTION, TRUCK } from '../shared/frame'
import type { Motion as Entry } from '../shared/motions'
import type { Reach } from './acting'
import { Acting, doorAt, gesturePoint, motionOf, movementFor, reachFor, timesIn, touchesBy } from './acting'
import { FACE_LAYERS, drawFaces, faceOf, outfitOf } from './clothes'
import { Doors } from './doors'
import { Feet } from './feet'
import type { Furniture } from './furniture'
import type { Goods, Loose } from './goods'
import { sizeInHand, sizeOf } from './goods'
import { Layers } from './layers'
import { Wardrobe } from './materials'
import type { PeopleModel } from './model'
import { Palette } from './palette'
import type { Look } from './people'
import { People } from './people'
import type { Playback } from './playback'
import { APPEARS } from './playback'
import type { Level } from './quality'
import type { Stock } from './stock'

/** Lato di un viso, in punti. */
const FACE = 256
/** Sopra questa velocità, in metri al secondo, chi si sta fermando finisce il passo; sopra l'altra si corre. */
const WALKS = 0.6, RUNS = 3.5
/** Salendo su un marciapiede ci si alza così in fretta, in metri al secondo: un gradino in un passo. */
const CLIMBS = 0.6
/** Un pezzo arriva in mano in così poco, dopo il contatto; e passa in tanto da una mano all'altra. Secondi. */
const REACHES = 0.18, PASSES = 0.25
/** Chi prende più pezzi uguali ne toglie uno ogni quarto di secondo. */
const EACH_PIECE = 0.25
/** Finito un gesto, il numero delle regole può arrivare un attimo dopo: fin lì l'anticipo resta. */
const PATIENCE = 0.3
/** La mano prende un pezzo fra 5 e 12 centimetri dalla base. */
const GRIP = 0.12, GRIP_SHARE = 0.45
/** Un gesto di cui il file delle persone non ha ancora il movimento: i tempi sono quelli di una presa. */
const PLAIN: Entry = { seconds: 1.4, phase: 1, times: 'many', touch: 0.45, canStopAt: 0.8 }
/** L'altezza di una presa, se non si sa dov'è il pezzo. */
const USUAL_HEIGHT = 0.95

/** Dove sta ciò che si porta: una mano, tutte e due, o a terra accanto a sé. */
type Where = 'left' | 'right' | 'both' | 'floor'
interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number }
/** Un pezzo o un collo che una persona porta: va da `from` a `where`. */
interface Piece { readonly loose: Loose; where: Where; from: Spot | Where; since: number; lasts: number }

interface Gesture {
  /** Inizio e fine del suo tratto: l'inizio lo riconosce. */
  readonly start: number; readonly end: number
  readonly action: number
  readonly slot: Slot; readonly shelf: number; readonly units: number; readonly product: CatalogId | null
  readonly motion: Entry; readonly times: ReturnType<typeof timesIn>
  /** Il movimento, e lo stesso a un'altra altezza da mescolare. Senza, la persona resta com'è. */
  readonly name: string | null; readonly other: string | null; readonly share: number
  /** L'anta che apre: 0, nessuna. */
  readonly door: number
  /** Quando la mano ha toccato la prima volta. */
  touched: number | null
}

interface Person {
  readonly who: Slot; readonly row: number; readonly person: PersonLook
  /** Lo stesso oggetto che legge chi disegna. */
  readonly look: Look
  /** Da quando si vede, e quando sparisce. */
  readonly since: number; until: number
  /** Quanto è alto ciò che ha sotto i piedi. */
  ground: number
  gesture: Gesture | null
  /** Il gesto è finito: fin quando si aspetta il numero delle regole. */
  waits: number | null
  pieces: Piece[]
  /** Il pezzo appena preso, che le regole non hanno ancora contato. */
  fresh: Piece | null
}

export class Cast {
  private readonly palette = new Palette()
  private readonly wardrobe: Wardrobe
  private readonly faces: Layers
  private readonly people: People
  private readonly acting: Acting
  private readonly feet: Feet
  private readonly doors = new Doors()
  private readonly all = new Map<number, Person>()

  constructor(gl: WebGLRenderer, level: Level, model: PeopleModel, private readonly play: Playback, private readonly furniture: Furniture, private readonly goods: Goods, private readonly stock: Stock) {
    this.wardrobe = new Wardrobe(level, this.palette)
    this.faces = new Layers(gl, FACE, FACE_LAYERS)
    this.people = new People(model, this.wardrobe, this.palette, this.faces, level.always)
    this.acting = new Acting(model.clips)
    this.feet = new Feet(model)
    drawFaces(this.faces)
    // chi c'è già all'apertura non cresce: è lì
    for (const who of play.rows.keys()) this.enter(who, -Infinity)
  }
  get group(): Group { return this.people.group }
  /** Chi si vede adesso: la sua riga, quanto è cresciuto e quanto è alto ciò che ha sotto i piedi. */
  get standing(): readonly { readonly row: number; readonly size: number; readonly ground: number }[] { return [...this.all.values()].map(({ row, look, ground }) => ({ row, size: look.height, ground })) }

  private get time(): number { return this.play.clock.time }
  private find(who: Slot | undefined): Person | undefined {
    const row = who === undefined ? undefined : this.play.rows.get(who)
    return row === undefined ? undefined : this.all.get(row)
  }

  // ------------------------------------------------------------ i cambiamenti
  changed(change: Change): void {
    if (change.is === 'enter') this.enter(change.who, this.time)
    else if (change.is === 'leave') for (const one of this.all.values()) { if (one.who === change.who && one.until === Infinity) one.until = this.time + APPEARS }
    else if (change.is === 'mood') { const one = this.find(change.who); if (one) one.look.face = faceOf(one.person, change.face) }
    else if (change.is === 'hands') { const one = this.find(change.who); if (one) this.hold(one) }
    else if (change.is === 'shelf') { const one = this.find(change.by); if (one) this.counted(one) }
  }

  private enter(who: Slot, since: number): void {
    const row = this.play.rows.get(who), shown = this.play.shop.people.get(who)
    if (row === undefined || !shown || who === TRUCK) return
    const before = this.all.get(row)
    if (before) this.leave(before)
    const { person, face } = shown, look: Look = { height: 1, stout: 0, face: faceOf(person, face) }
    const one: Person = { who, row, person, look, since, until: Infinity, ground: this.under(row), gesture: null, waits: null, pieces: [], fresh: null }
    this.all.set(row, one)
    this.people.dress(row, outfitOf(person), look)
    this.acting.forget(row)
    this.feet.forget(row)
    this.hold(one)
  }
  private under(row: number): number { const { motion } = this.play; return this.furniture.groundAt(motion.x[row], motion.z[row], motion.floor(row)) }
  private leave(one: Person): void {
    this.stock.settle(one.who)
    for (const { loose } of one.pieces) this.goods.drop(loose)
    if (one.fresh) this.goods.drop(one.fresh.loose)
    this.people.undress(one.row)
    this.all.delete(one.row)
  }

  /** Le regole hanno contato ciò che ha mosso: l'anticipo non serve più. Il pezzo resta in mano fino al suo `hands`, che arriva insieme. */
  private counted(one: Person): void {
    this.stock.settle(one.who)
    if (!one.gesture) one.waits = null
  }

  // ------------------------------------------------------------ ciò che si porta
  /** Mette in mano ciò che dicono le regole. Al massimo due pezzi: il primo nella sinistra, il secondo nella destra. */
  private hold(one: Person): void {
    const holds = this.play.shop.people.get(one.who)?.holds, crate = holds?.what === 'crate'
    const products = crate ? holds.products?.slice(0, 1) : holds?.what === 'units' ? holds.products?.slice(0, 2) : undefined
    const before = [...one.pieces]
    one.pieces = (products ?? []).map((product, i) => {
      const where: Where = crate ? 'both' : i ? 'right' : 'left'
      const kept = before.findIndex(({ loose }) => loose.product === product && loose.crate === crate)
      const piece = kept >= 0 ? before.splice(kept, 1)[0] : !crate && one.fresh?.loose.product === product ? one.fresh : null
      if (piece && piece === one.fresh) one.fresh = null
      if (!piece) return { loose: this.goods.carry({ product, crate, x: 0, y: 0, z: 0, turn: 0, scale: 0 }), where, from: where, since: this.time, lasts: 0 }
      this.send(piece, where)
      return piece
    })
    for (const { loose } of before) this.goods.drop(loose)
    if (one.fresh && !one.gesture) { this.goods.drop(one.fresh.loose); one.fresh = null }
  }
  /** Lo manda da dove sta a un altro posto. */
  private send(piece: Piece, where: Where): void {
    if (piece.where === where) return
    piece.from = piece.where
    piece.where = where
    piece.since = this.time
    piece.lasts = PASSES
  }
  private spotAt(one: Person, { product }: Loose, where: Where): Spot {
    const { row, look, ground } = one, { motion } = this.play, yaw = motion.yaw[row], size = look.height
    if (where === 'both') {
      const [x, y, z] = this.people.prop(row, motion, this.acting)
      return { x, y: y + ground, z, turn: yaw, scale: size }
    }
    if (where === 'floor') return { x: motion.x[row] + Math.cos(yaw) * 0.52 - Math.sin(yaw) * 0.12, y: ground, z: motion.z[row] - Math.sin(yaw) * 0.52 - Math.cos(yaw) * 0.12, turn: yaw, scale: size }
    const [x, y, z] = this.people.palm(row, where === 'left' ? 0 : 1, motion, this.acting), scale = sizeInHand(product) * size
    return { x, y: y + ground - Math.min(GRIP, sizeOf(product)[2] * scale * GRIP_SHARE), z, turn: yaw, scale }
  }
  private carry(one: Person, piece: Piece): void {
    const { loose, where, from, since, lasts } = piece, to = this.spotAt(one, loose, where), part = lasts > 0 ? Math.min(1, (this.time - since) / lasts) : 1
    if (part >= 1) { Object.assign(loose, to); return }
    const start = typeof from === 'string' ? this.spotAt(one, loose, from) : from, mix = (a: number, b: number): number => a + (b - a) * part
    loose.x = mix(start.x, to.x); loose.y = mix(start.y, to.y); loose.z = mix(start.z, to.z); loose.scale = mix(start.scale, to.scale)
    loose.turn = to.turn
  }

  // ------------------------------------------------------------ i gesti
  private begin(one: Person): Gesture | null {
    const { motion, shop } = this.play, { row } = one, action = motion.action(row), start = motion.start(row), end = motion.end(row)
    const slot = motion.furniture(row), shelf = motion.shelf(row), kept = this.furniture.get(slot), { knows } = this.acting
    const door = kept ? kept.model.doors.findIndex(({ boards }) => boards.includes(shelf)) + 1 : 0
    const make = (name: string | null, other: string | null = null, share = 0): Gesture => {
      const its = (name ? motionOf(name) : null) ?? PLAIN
      return {
        start, end, action, slot, shelf, units: motion.units(row), product: shop.furniture.get(slot)?.now.shelves[shelf - 1]?.product ?? null,
        motion: its, times: timesIn(end - start, its), name, other, share, door, touched: null,
      }
    }
    const plain = (name: string): Gesture => make(knows(name) ? name : null)
    if (action === ACTION.build) return plain('build')
    if (action === ACTION.scan) return plain('scan')
    if (action === ACTION.pay) return plain('pay')
    if (action === ACTION.miss) return plain('shake')
    if (action !== ACTION.take && action !== ACTION.stock && action !== ACTION.crate) return null
    const turns = door && kept?.model.doors[door - 1].kind === 'turn' ? (kept.model.doors[door - 1].amount < 0 ? 'door_left' : 'door_right') : null
    const families: readonly Reach[] = action === ACTION.crate ? ['lift'] : turns ? [turns, 'take', 'door_left'] : ['take', 'door_left']
    const height = shelf ? (this.goods.spotOf(slot, shelf, Math.max(1, this.stock.now(slot, shelf)?.units ?? 1))?.y ?? USUAL_HEIGHT - GRIP) + GRIP : 0
    for (const family of families) {
      const reach = reachFor(family, height, knows)
      if (reach) return make(reach.name, reach.other, reach.share)
    }
    return make(null)
  }
  /** Un gesto è finito, o si è interrotto. */
  private end(one: Person, { end }: Gesture): void {
    one.gesture = null
    if (this.time < end - 0.05) this.giveBack(one)
    else one.waits = this.time + PATIENCE
  }
  /** Ciò che aveva mosso torna com'era per le regole. */
  private giveBack(one: Person): void {
    one.waits = null
    this.stock.settle(one.who)
    if (one.fresh) this.goods.drop(one.fresh.loose)
    one.fresh = null
  }
  /** I pezzi che la mano ha già toccato. */
  private anticipate(one: Person, gesture: Gesture, part: number): void {
    const { action, slot, shelf, units, motion, times } = gesture, touches = touchesBy(part, motion, times)
    if (!touches || !units || !shelf) return
    gesture.touched ??= this.time
    if (action === ACTION.stock) {
      const product = gesture.product ?? this.play.shop.people.get(one.who)?.holds?.products?.[0]
      if (product) this.stock.move(one.who, slot, shelf, product, Math.round((units * touches) / times.count))
      return
    }
    const { product } = gesture
    if (action !== ACTION.take || !product) return
    if (!one.fresh) {
      const from = this.goods.spotOf(slot, shelf, this.stock.now(slot, shelf)?.units ?? 0), loose = this.goods.carry({ product, crate: false, x: 0, y: 0, z: 0, turn: 0, scale: 0 })
      one.fresh = { loose, where: 'right', from: from ?? 'right', since: this.time, lasts: REACHES }
    }
    this.stock.move(one.who, slot, shelf, product, -Math.min(units, 1 + Math.floor((this.time - gesture.touched) / EACH_PIECE)))
  }

  // ------------------------------------------------------------ un fotogramma
  update(seconds: number, near: boolean): void {
    const { time } = this
    for (const one of this.all.values()) {
      if (time >= one.until) { this.leave(one); continue }
      this.act(one, seconds, near)
    }
    this.doors.update(seconds, (slot, part, much) => this.furniture.open(slot, part, much))
    this.people.update(this.play.motion, this.acting, this.feet, (row) => this.all.get(row)?.ground ?? 0)
    this.people.show(near)
    for (const one of this.all.values()) {
      for (const piece of one.pieces) this.carry(one, piece)
      if (one.fresh) this.carry(one, one.fresh)
    }
  }

  private act(one: Person, seconds: number, near: boolean): void {
    const { motion } = this.play, { acting, time } = this, { row, look } = one, action = motion.action(row)
    const step = this.under(row) - one.ground
    one.ground += Math.max(-CLIMBS * seconds, Math.min(CLIMBS * seconds, step))
    look.height = Math.max(0.001, Math.min(1, (time - one.since) / APPEARS, (one.until - time) / APPEARS))
    if (one.gesture && one.gesture.start !== motion.start(row)) this.end(one, one.gesture)
    if (one.waits !== null && time > one.waits) this.giveBack(one)
    one.gesture ??= this.begin(one)
    const { gesture } = one, moves = action === ACTION.walk || action === ACTION.run, walks = moves || (!gesture && motion.speed[row] > WALKS)
    const crate = one.pieces.find(({ loose }) => loose.crate)
    if (crate) this.send(crate, gesture && gesture.action !== ACTION.crate ? 'floor' : 'both')

    if (!gesture || !this.perform(one, gesture, seconds)) {
      const name = acting.has(...movementFor(walks ? (motion.speed[row] > RUNS ? ACTION.run : ACTION.walk) : action, crate?.where === 'both' ? 'both-hands' : 'nothing'))
      // fermi si respira, ognuno per conto suo
      acting.play(row, name, walks ? motion.step[row] : (time / (motionOf(name)?.seconds ?? 1) + row * 0.37) % 1, seconds)
    }
    if (near) this.feet.update(row, motion, acting, look.height, walks ? motionOf('walk')?.footDown ?? null : null, seconds)
    else this.feet.forget(row)
  }
  /** Un gesto a questo punto. `false`: per ora sta fermo. */
  private perform(one: Person, gesture: Gesture, seconds: number): boolean {
    const { row } = one, { start, end, action, name, other, share, motion, times, door, slot } = gesture, { time } = this, lasts = end - start
    const part = this.play.motion.part(row, time)
    this.anticipate(one, gesture, part)
    if (!name) return false
    if (motion.times === 'loop') { this.acting.play(row, name, ((time - start) / motion.seconds) % 1, seconds); return true }
    // un gesto che si fa una volta sola non si rallenta: si paga alla fine, il resto si fa all'inizio
    const late = action === ACTION.pay ? Math.max(0, lasts - motion.seconds) : 0
    if (motion.times === 'once' && lasts > motion.seconds) {
      const since = time - start - late
      if (since < 0 || since > motion.seconds) return false
      this.acting.play(row, name, since / motion.seconds, seconds, other, share)
      return true
    }
    const point = gesturePoint(part, lasts, motion, times)
    this.acting.play(row, name, point, seconds, other, share)
    if (door) this.doors.want(slot, door, doorAt(point, motion))
    return true
  }

  dispose(): void {
    this.people.dispose()
    this.faces.dispose()
    this.wardrobe.dispose()
    this.palette.dispose()
  }
}
