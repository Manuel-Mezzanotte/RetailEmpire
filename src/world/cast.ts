// Le persone nel negozio (docs/tecnica/negozio-3d.md, 4.4 e 7): di ognuna il vestito, il movimento, il viso, ciò che ha in mano e l'anta che
// apre. Le regole dicono l'azione; qui si sceglie come farla vedere, e a gesto cominciato si anticipa ciò che passa di mano.
import type { Group, WebGLRenderer } from 'three'
import { getFurniture } from '../catalog'
import { cellNumber } from '../shared/basics'
import type { CatalogId, Cell, Slot } from '../shared/basics'
import { dress, head, isChild, tall } from '../shared/dress'
import type { Change, PersonLook } from '../shared/frame'
import { ACTION, NONE, NO_SHELF, TRUCK } from '../shared/frame'
import type { Motion as Entry } from '../shared/motions'
import type { SoundName } from '../shared/sounds'
import type { Reach, Shift, Timing } from './acting'
import { Acting, EACH_PIECE, STILL, doorAt, freeAt, gesturePoint, graspAt, motionOf, movementFor, reachFor, shiftAt, takenAt, timesIn, touchAt, touchesBy } from './acting'
import { broughtBy, drawSymbol } from './bag'
import type { Brings, Hands, Spot } from './carried'
import { Carried } from './carried'
import type { Going } from './cart'
import { BASIN, Cart, LONG, MIDDLE, ROAD_AHEAD, WIDE } from './cart'
import type { Items, Mood } from './clothes'
import { FACE_LAYERS, drawFaces, faceOf, headOf, outfitOf, stoutOf } from './clothes'
import { Doors } from './doors'
import { Feet } from './feet'
import type { Furniture } from './furniture'
import { companyOf } from './furniture'
import type { Goods } from './goods'
import { sizeInHand, sizeOf } from './goods'
import { cellAt, cellsOf, landOf, onGrid } from './grid'
import { Layers } from './layers'
import type { Recipe } from './materials'
import { Wardrobe } from './materials'
import type { Board, PeopleModel } from './model'
import type { Motion, Stop } from './motion'
import { STRIDE, smooth, turnBetween } from './motion'
import type { Source } from './noises'
import { Palette } from './palette'
import type { Free as Clear, Lead, Point } from './party'
import { Party } from './party'
import type { Look, Outfit } from './people'
import { MOST as MOST_PEOPLE, PERSON_COLORS, People } from './people'
import type { Playback } from './playback'
import { APPEARS } from './playback'
import type { At, Edge, Passer } from './passing'
import { BESIDE, FASTEST, HALF, MOST as ASIDE_MOST, SOON, makeRoom, passerAt, placeAmong, stayOut, stepAside } from './passing'
import type { Level } from './quality'
import type { Stock } from './stock'

/** Lato di un viso, in punti. */
const FACE = 256
/** Sopra questa velocità, in metri al secondo, chi si sta fermando finisce il passo; sopra l'altra si corre. */
const WALKS = 0.6, RUNS = 3.5
/** Un bambino corre appena va più svelto di così, in metri al secondo, e poi cammina sotto l'altra: così non cambia di continuo (AS-86). */
const CHILD_RUNS = 1.3, CHILD_WALKS = 0.9
/** Fin dove si guarda chi c'è già, per trovare posto a chi è insieme, in metri; e ogni quanti si guarda se la strada è libera. */
const AROUND = 3, LOOKS_EVERY = 0.25
/** Finito un gesto, il numero delle regole può arrivare un attimo dopo: fin lì l'anticipo resta. */
const PATIENCE = 0.3
/** La mano prende un pezzo fra 5 e 12 centimetri dalla base. */
const GRIP = 0.12, GRIP_SHARE = 0.45
/** Un gesto di cui il file delle persone non ha ancora il movimento: i tempi sono quelli di una presa. */
const PLAIN: Entry = { seconds: 1.4, phase: 1, times: 'many', touch: 0.45, canStopAt: 0.8 }
/** L'altezza di una presa, se non si sa dov'è il pezzo. */
const USUAL_HEIGHT = 0.95
/**
 * Quanto si può spostare il corpo per arrivare a un collo, in metri: di lato e allo scarico un passo; verso uno scaffale poco, perché mentre
 * si alza un collo la testa e il petto arrivano già al bordo delle assi. E in quanto torna al suo posto chi si è interrotto, in secondi.
 */
const STEP_ASIDE = 0.3, STEP_IN = 0.06, STEPS_BACK = 0.1
/** E chi prende o posa un pezzo, in tutto: di lato verso il pezzo, e indietro se le assi sono più vicine del solito. */
const STEP_TO_PIECE = 0.13
/**
 * I posti di un collo a terra, dal migliore: quanto a destra di chi lavora, e quanto dietro, in metri. Il primo è dove si incontrano quattro
 * caselle: chi cammina passa nel mezzo delle caselle, e lì non lo tocca mai. Gli ultimi servono solo al secondo collo.
 */
type Place = readonly [aside: number, back: number]
const BY_SHELF: readonly Place[] = [[0.4, 0.4], [-0.4, 0.4], [0.52, 0.12], [-0.52, 0.12], [0, 0.52], [1.04, 0.12], [-1.04, 0.12], [0, 0.92]]
/**
 * Se l'anta ha la cerniera alla sua destra: dietro la punta dell'anta aperta; poi dall'altra parte, dove fa il passo indietro, un po' più in là.
 * Contano le falde alzate, che in cima sporgono di sette centimetri e mezzo.
 */
const BY_DOOR: readonly Place[] = [[0.48, 0.63], [-0.52, 0.84], [0, 0.9], [-1, 0], [1, 0], [0, 1.3]]
/** Fra il collo a terra e la mano un pezzo vola in tanti secondi; davanti a un'anta, dove il collo sta più in là, nel secondo tempo. */
const FLIES = [0.25, 0.4] as const, AT_LEAST = 0.2
/** Metà del collo più grande, di lato e in avanti: dice quali caselle tocca. E quanto è alto. */
const HALF_CRATE: Place = [0.26, 0.19], HIGH_CRATE = 0.38
/** Un cestino a terra sta almeno così lontano, in metri, da un altro che prende lì accanto. */
const BASKET_AIR = 0.48
/** Chi prende un carrello arriva al manico in così poco, in secondi, e poi fa un passo indietro di tanti metri per tirarlo fuori. */
const GRABS = 0.12, BACKS = 0.45
/** Chi non può stare dietro il manico resta di lato alla fila, e il carrello passa dalle mani al suo posto in così poco, in secondi. */
const SLIPS = 0.2
/** E ci va svelto come camminando, in metri al secondo. */
const TO_HANDLE = 3.2
/** Ciò che si fa stando in un posto dove ci può essere già qualcuno. In cassa no: lì ognuno ha il suo. */
const STANDS: ReadonlySet<number> = new Set([ACTION.take, ACTION.stock, ACTION.miss, ACTION.idle, ACTION.wait, ACTION.build, ACTION.crate])
/** I gesti che muovono della merce. */
const TOUCHES: ReadonlySet<number> = new Set([ACTION.take, ACTION.stock, ACTION.crate])
/** Mezzo corpo, in metri: quanto posto serve a chi sta in piedi. */
const BODY = 0.22
/** Chi sta per fermarsi al suo posto si scosta sempre meno, da così lontano, in metri. */
const ARRIVES = 0.4
/** Per scostarsi in tempo si guarda la strada che si farà fra un attimo, in secondi. */
const LEADS = 0.15
/** La chiave di chi monta: acciaio, e il manico arancione. Ce l'ha in mano solo mentre lavora. */
const WRENCH: Outfit['wears'][number] = { part: 'more', shape: 'wrench', colors: ['#c6ced3', '#ff9433'] }

export interface Standing { readonly row: number; readonly size: number; readonly x: number; readonly z: number }
/** Un movimento, e lo stesso a un'altra altezza da mescolare. Senza nome la persona resta com'è. */
interface Move { readonly name: string | null; readonly other: string | null; readonly share: number }
interface Gesture {
  /** Inizio e fine del suo tratto: l'inizio lo riconosce. */
  readonly start: number; readonly end: number
  readonly action: number
  readonly slot: Slot; readonly shelf: number; readonly units: number; readonly product: CatalogId | null
  /** Posa ciò che muove, o lo prende; e se sono colli, e non pezzi. */
  readonly puts: boolean; readonly crates: boolean
  readonly motion: Entry; readonly times: Timing
  /** Il movimento di ogni presa, e di quanto si sposta il corpo per arrivarci. */
  readonly moves: readonly Move[]; readonly shifts: readonly Shift[]
  /** Da che parte si gira, già mentre fa l'ultimo passo: le mani non devono toccare una cosa mentre gira ancora. */
  readonly yaw: number
  /** I posti dei colli a terra, mentre le mani fanno altro: il primo è di quello che serve. Se si muove un collo, quello resta fra le braccia. */
  readonly floor: readonly Spot[]
  /** E dove posa il cestino chi prende da un ripiano (7.5): la mano che non prende va indietro, e lo porterebbe nelle gambe. */
  readonly basket: Spot | null
  /** Prende o riporta un cestino o un carrello: dove sta nel portacestini o nella fila, e dov'era quando ha cominciato. */
  /** `side`: da che parte l'aveva. `grips`: si ferma proprio dietro il manico. */
  readonly lends: { readonly what: 'basket' | 'cart'; readonly at: Spot; readonly from: Spot | null; readonly side: number; readonly grips: boolean } | null
  /** L'anta che apre: 0, nessuna. */
  readonly door: number
  /** Quante prese hanno già toccato, o per chi compra quanti pezzi sono partiti; e per quante ciò che si posa è già partito. */
  gone: number; let: number
}

interface Person {
  readonly who: Slot; readonly row: number
  /** Le sue voci del guardaroba, e quanto è alta rispetto al modello. */
  readonly items: Items; readonly tall: number
  /** Lo stesso oggetto che legge chi disegna. */
  readonly look: Look
  /** Da quando si vede, e quando sparisce. */
  readonly since: number; until: number
  gesture: Gesture | null
  /** Di quanto era ancora spostato quando un gesto si è interrotto: ci torna piano. */
  aside: Shift
  /** Di quanto si scosta per chi gli passa accanto (7.7). */
  readonly passer: Passer
  /** Dove si ferma, o si è fermato, avendo già il suo posto fra chi c'era; `null` mentre non si sa. */
  settled: At | null
  /** Da che parte guarda il carrello che sta per prendere o per riportare, se gli sta dietro il manico. */
  behind: number | null
  /** Il gesto è finito: fin quando si aspetta il numero delle regole. */
  waits: number | null
  /** Il collo che aveva appena preso sta tornando al suo posto, e lì non si vede ancora. */
  returns: boolean
  readonly carried: Carried
  readonly hands: Hands
  /** Il suo carrello, che ha un posto suo (7.5); e chi passa accanto lo vede così, quando nessuno lo spinge. */
  cart: Cart | null
  readonly parked: Passer
  /** Chi è con lui. Le regole non li muovono: gli vanno dietro. */
  readonly mates: readonly Mate[]
  party: Party | null
}

/** Chi fa la spesa con un altro (AS-82): il suo posto lo decide `party`, e cresce e sparisce con chi guida. */
interface Mate { readonly row: number; readonly items: Items; readonly tall: number; readonly look: Look; readonly child: boolean; runs: boolean }

/** I gesti che si fanno sul posto. */
const LOOPS: Readonly<Record<number, string | undefined>> = { [ACTION.build]: 'build', [ACTION.scan]: 'scan', [ACTION.pay]: 'pay', [ACTION.miss]: 'shake' }
/** I colpi di un gesto che va di continuo, e a che punto del suo giro: il bip di ogni mano sul lettore (AS-119), la chiave in fondo a ogni mezzo giro. */
const STRIKES: Readonly<Record<number, { readonly name: SoundName; readonly at: readonly number[] } | undefined>> = { [ACTION.scan]: { name: 'scanner', at: [0.45] }, [ACTION.build]: { name: 'build', at: [0.23, 0.73] } }
/** Chi apre la pagina a metà di un gesto non sente ciò che è già passato da tanti secondi. */
const HEARD = 0.2
/** Quanti pezzi sono passati di mano dopo certe prese: sono divisi in parti uguali. */
const share = (units: number, { count }: Timing, grasps: number): number => Math.round((units * grasps) / count)
/**
 * Quanto è lontano dal centro dell'arredo il filo davanti dell'asse di un pezzo, in metri, dove lo prende la mano. Se l'asse pende, lì davanti la
 * merce viene un po' più avanti del filo.
 */
const edgeOf = ({ z, depth, back, lean = 0 }: Board): number => (back ? -z : z) + (depth / 2) * Math.cos(lean) + GRIP * Math.sin(lean)
/** Il lato della casella da quella parte: 0 nord, 1 est, 2 sud, 3 ovest. */
const sideOf = (x: number, z: number): number => (Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0)

/** Dove sta il suo cestino, o il suo carrello. */
/** Dove sta chi ha le mani sul manico di un carrello fermo lì; `size`: quanto è alto chi lo prende. */
const gripOf = ({ x, z, turn }: Spot, size: number): At => [x - Math.sin(turn) * MIDDLE * size, z - Math.cos(turn) * MIDDLE * size]
const besideOf = ({ carried: { basket }, cart, look }: Person): Spot | null => basket ?? (cart && { x: cart.x, y: 0, z: cart.z, turn: cart.turn, scale: look.height })

export class Cast {
  private readonly palette = new Palette(PERSON_COLORS)
  private readonly wardrobe: Wardrobe
  private readonly faces: Layers
  private readonly people: People
  private readonly acting: Acting
  private readonly feet: Feet
  private readonly doors = new Doors()
  private readonly all = new Map<number, Person>()
  /** Dove finisce il lotto e comincia il marciapiede: la z, in metri. */
  private street = 0
  /** I posti auto della pianta di adesso, casella per casella. */
  private painted: { of: unknown; cells: ReadonlySet<number> } = { of: null, cells: new Set() }

  constructor(gl: WebGLRenderer, level: Level, model: PeopleModel, private readonly play: Playback, private readonly furniture: Furniture, private readonly goods: Goods, private readonly stock: Stock, private readonly hear: (name: SoundName, at: Source) => void) {
    this.wardrobe = new Wardrobe(level, this.palette)
    this.faces = new Layers(gl, FACE, FACE_LAYERS + 2)
    this.people = new People(model, this.wardrobe, this.palette, this.faces, level.always, FACE_LAYERS)
    this.acting = new Acting(model.clips, (from, to) => this.people.between(from, to))
    this.feet = new Feet(model)
    drawFaces(this.faces)
    drawSymbol(this.faces, FACE_LAYERS, FACE, play.shop.symbol)
    // chi c'è già all'apertura non cresce: è lì, e se nella sua casella c'è un altro gli sta già accanto. La partita si apre in pausa
    for (const who of play.rows.keys()) this.enter(who, -Infinity)
    for (const one of this.all.values()) {
      this.settle(one)
      one.passer.asideX = one.passer.stoodX = one.passer.placeX
      one.passer.asideZ = one.passer.stoodZ = one.passer.placeZ
    }
  }
  get group(): Group { return this.people.group }
  /** Come una persona si mette al suo posto, e la sua forma intera: per il contorno (6.3). */
  get recipe(): Recipe { return this.people.recipe }
  figure(row: number, near: boolean): ReturnType<People['figure']> { return this.people.figure(this.together(row), near) }
  /** Le righe di chi fa la spesa insieme: chi guida per primo. */
  together(row: number): readonly number[] { return [row, ...(this.all.get(row)?.mates ?? []).map((mate) => mate.row)] }
  /** Chi muovono le regole: la sua riga, quanto è cresciuto, e il punto del pavimento sotto il suo corpo. */
  get standing(): readonly Standing[] { return this.standingOf([...this.all.values()]) }
  /** Chi si vede adesso: anche chi fa la spesa con un altro. */
  get shown(): readonly Standing[] { return this.standingOf([...this.all.values()].flatMap((one) => [one, ...one.mates])) }
  private standingOf(all: readonly Pick<Person, 'row' | 'look'>[]): readonly Standing[] { return all.map(({ row, look }) => { const [x, z] = this.groundOf(row); return { row, size: look.height, x, z } }) }
  /** Dove stanno adesso i cestini e i carrelli, e di chi sono. */
  get brought(): readonly { readonly row: number; readonly what: 'basket' | 'cart'; readonly at: Spot }[] {
    return [...this.all.values()].flatMap((one) => { const at = besideOf(one); return at ? [{ row: one.row, what: one.cart ? 'cart' : 'basket', at }] : [] })
  }
  /** Durante un gesto si fa un passo avanti, o uno indietro: ciò che segue una persona va dove va il suo corpo. */
  groundOf(row: number): readonly [x: number, z: number] { return this.people.has(row) ? this.people.ground(row, this.play.motion, this.acting) : [this.play.motion.x[row], this.play.motion.z[row]] }

  private get time(): number { return this.play.clock.time }
  private find(who: Slot | undefined): Person | undefined {
    const row = who === undefined ? undefined : this.play.rows.get(who)
    return row === undefined ? undefined : this.all.get(row)
  }

  // ------------------------------------------------------------ i cambiamenti
  changed(change: Change): void {
    if (change.is === 'enter') this.enter(change.who, this.time)
    else if (change.is === 'leave') for (const one of this.all.values()) { if (one.who === change.who && one.until === Infinity) one.until = this.play.goneAt(one.row) }
    else if (change.is === 'mood') { const one = this.find(change.who); for (const { look, items } of one ? [one, ...one.mates] : []) look.face = faceOf(items, change.face) }
    else if (change.is === 'hands') { const one = this.find(change.who); if (one) this.hold(one) }
    else if (change.is === 'shelf' || change.is === 'dock') { const one = this.find(change.by); if (one) this.counted(one) }
    else if (change.is === 'colors') { for (const one of this.all.values()) if (one.carried.brings) this.dress(one) }
  }

  private enter(who: Slot, since: number): void {
    const row = this.play.rows.get(who), shown = this.play.shop.people.get(who)
    if (row === undefined || !shown || who === TRUCK) return
    const before = this.all.get(row)
    if (before) this.leave(before)
    const { person, face } = shown, items = dress(person), look: Look = { height: 1, stout: stoutOf(items), face: faceOf(items, face), ...headOf(head(person)) }
    const hands: Hands = { crate: () => this.crateAt(one), piece: (product) => this.pieceAt(one, product), basket: () => this.people.hanging(row, 'basket', this.play.motion, this.acting), stands: () => [this.play.motion.x[row], this.play.motion.z[row]], faces: () => this.play.motion.restYaw(row), body: () => this.groundOf(row) }
    const one: Person = { who, row, items, tall: tall(person) / 1000, look, since, until: Infinity, gesture: null, aside: STILL, settled: null, behind: null, passer: passerAt(this.play.motion.x[row], this.play.motion.z[row]), cart: null, parked: { ...passerAt(0, 0), half: WIDE, gives: 0, busy: true }, waits: null, returns: false, carried: new Carried(this.goods), hands, mates: this.bring(person, face), party: null }
    this.all.set(row, one)
    // chi è più basso fa passi più corti
    this.play.motion.height[row] = one.tall
    this.dress(one)
    this.acting.forget(row)
    this.feet.forget(row)
    this.people.twist(row, 0, 0)
    this.hold(one)
  }
  private leave(one: Person): void {
    this.stock.settle(one.who)
    one.carried.drop()
    for (const { row } of [one, ...one.mates]) this.people.undress(row)
    for (const { row } of one.mates) this.play.motion.remove(row)
    this.all.delete(one.row)
  }
  /** Chi è con lui (AS-82): ognuno ha la sua riga, i suoi vestiti e la sua altezza. Se le righe delle persone sono finite non si vede. */
  private bring(person: PersonLook, face: Mood): readonly Mate[] {
    const { motion } = this.play, mates: Mate[] = []
    for (let member = 1; member <= person.companions; member++) {
      const row = motion.add(), its = tall(person, member) / 1000, items = dress(person, member)
      if (row >= MOST_PEOPLE) { motion.remove(row); break }
      const look: Look = { height: 0, stout: stoutOf(items), face: faceOf(items, face), ...headOf(head(person, member)) }
      motion.height[row] = its
      this.people.dress(row, outfitOf(items), look)
      this.acting.forget(row)
      this.feet.forget(row)
      this.people.twist(row, 0, 0)
      mates.push({ row, items, tall: its, look, child: isChild(person, member), runs: false })
    }
    return mates
  }

  /** Il vestito, e ciò che porta: la busta di chi ha pagato, il cestino o il carrello di chi compra, la chiave di chi monta. */
  private dress({ row, items, look, carried, gesture }: Person): void {
    const outfit = outfitOf(items), more: Outfit['wears'] = carried.brings ? broughtBy(carried.brings, companyOf(this.play.shop)) : gesture?.action === ACTION.build ? [WRENCH] : []
    this.people.dress(row, { ...outfit, wears: [...outfit.wears, ...more] }, look)
  }

  /** Le regole hanno contato ciò che ha mosso: l'anticipo non serve più. */
  private counted(one: Person): void {
    this.stock.settle(one.who)
    if (!one.gesture) one.waits = null
  }

  // ------------------------------------------------------------ ciò che si porta
  private hold(one: Person): void {
    const { carried, gesture } = one, before = carried.brings
    // mentre le mani muovono un collo si vede già com'è dopo: le regole lo ridicono alla fine del gesto, e se si interrompe ci pensa `giveBack`
    if (gesture?.action === ACTION.crate && this.time < gesture.end - 0.05) return
    carried.hold(this.play.shop.people.get(one.who)?.holds ?? null, this.time)
    this.brings(one, before)
  }
  /** Se ciò che porta è cambiato, si vede; e il carrello ha un posto suo. */
  private brings(one: Person, before: Brings | null): void {
    const { carried: { brings }, row } = one, { motion } = this.play
    if (brings === before) return
    if (brings?.what !== 'cart') one.cart = null
    else one.cart ??= new Cart(motion.x[row], motion.z[row], motion.yaw[row], one.tall, motion.cart(row))
    this.dress(one)
  }
  private crateAt({ row, look, tall: whole }: Person): Spot {
    const { motion } = this.play, [x, y, z] = this.people.prop(row, motion, this.acting)
    return { x, y, z, turn: motion.yaw[row], scale: look.height / whole }
  }
  /** Dove sta quando è fermo: il suo posto, anche se la casella è di più persone. */
  private place({ row, passer }: Person): At { const { motion } = this.play; return [motion.restX(row) + passer.placeX, motion.restZ(row) + passer.placeZ] }
  /**
   * Dove appoggia i colli chi ha bisogno delle mani, girato da quella parte: nei primi due dei suoi posti in cui non toccano un muro o un
   * arredo, né fra loro. In una nicchia ce n'è uno solo, e vanno uno sopra l'altro. `hinge`: da che parte ha la cerniera l'anta che apre, 1 a
   * destra e -1 a sinistra; 0, non ne apre. Il cestino (`basket`) va dalla parte della mano che lo tiene, e lontano da chi prende lì accanto.
   */
  private floorBy(one: Person, yaw: number, hinge: number, basket = false): readonly Spot[] {
    const { motion } = this.play, { row } = one, [x, z] = this.place(one), here = cellAt(x, z, motion.floor(row))
    // verso la sua destra, e dietro di lui
    const right = { x: -Math.cos(yaw), z: Math.sin(yaw) }, behind = { x: -Math.sin(yaw), z: -Math.cos(yaw) }
    const next = (from: Cell, to: { x: number; z: number }): Cell | null => this.beyond(from, Math.round(to.x), Math.round(to.z))
    const spot = ([aside, back]: Place, y: number): Spot => ({ x: x + right.x * aside + behind.x * back, y, z: z + right.z * aside + behind.z * back, turn: yaw, scale: 1 })
    const free = ([aside, back]: Place): boolean => {
      const side = Math.abs(aside) + HALF_CRATE[0] > 0.5 ? next(here, { x: right.x * Math.sign(aside), z: right.z * Math.sign(aside) }) : here
      return !!side && (back + HALF_CRATE[1] <= 0.5 || (!!next(here, behind) && !!next(side, behind)))
    }
    const places = hinge || basket ? (hinge ? BY_DOOR : BY_SHELF).map(([aside, back]): Place => [aside * (hinge || -1), back]) : BY_SHELF
    const alone = (place: Place): boolean => { const at = spot(place, 0); return !basket || [...this.all.values()].every((other) => other === one || Math.hypot(...this.place(other).map((along, i) => along - (i ? at.z : at.x))) > BASKET_AIR) }
    const first = places.find((place) => free(place) && alone(place)) ?? places.find(free) ?? places[0]
    const apart = (place: Place): boolean => place.some((along, i) => Math.abs(along - first[i]) > HALF_CRATE[i] * 2 - 0.001), second = places.find((place) => apart(place) && free(place))
    return [spot(first, 0), second ? spot(second, 0) : spot(first, HIGH_CRATE)]
  }
  /** La casella accanto da quella parte, se in mezzo non c'è un muro e lì non c'è un arredo. */
  private beyond(from: Cell, x: number, z: number): Cell | null {
    return onGrid(from) && this.play.plan.exits.squad[cellNumber(from)] & (1 << sideOf(x, z)) ? { ...from, col: from.col + x, row: from.row + z } : null
  }
  /** Lo stesso per un carrello: la sua vasca passa anche sopra un posto auto, dove a piedi non si va. È solo una striscia per terra. */
  private rolls(from: Cell, x: number, z: number): Cell | null {
    const { stand, passes, furniture } = this.play.plan, next = { ...from, col: from.col + x, row: from.row + z }
    if (!onGrid(from) || !onGrid(next) || !passes[cellNumber(from) * 4 + sideOf(x, z)]) return null
    // la pianta si rifà da capo quando cambia un arredo: anche questo
    if (this.painted.of !== furniture) this.painted = { of: furniture, cells: new Set(furniture.filter(({ model }) => getFurniture(model).stands === 'yard').flatMap(({ model, place }) => cellsOf(place, getFurniture(model)).map(cellNumber))) }
    return stand[cellNumber(next)] || this.painted.cells.has(cellNumber(next)) ? next : null
  }
  /** Un corpo che sta in piedi lì non tocca né un muro né un arredo: da `here` si arriva camminando a ogni casella che copre. */
  private fits(here: Cell, x: number, z: number, cart = false): boolean {
    const goes = (from: Cell | null, acrossFirst: boolean, col: number, row: number): boolean => {
      if (!from || (from.col === col && from.row === row)) return !!from
      const across = from.col !== col && (acrossFirst || from.row === row)
      const [toX, toZ] = [across ? Math.sign(col - from.col) : 0, across ? 0 : Math.sign(row - from.row)]
      return goes(cart ? this.rolls(from, toX, toZ) : this.beyond(from, toX, toZ), acrossFirst, col, row)
    }
    return [-BODY, BODY].every((side) => [-BODY, BODY].every((ahead) => { const { col, row } = cellAt(x + side, z + ahead, here.floor); return goes(here, true, col, row) || goes(here, false, col, row) }))
  }
  private pieceAt({ row, look, tall: whole }: Person, product: CatalogId): Spot {
    const { motion } = this.play, [x, y, z] = this.people.palm(row, 1, motion, this.acting), scale = (sizeInHand(product) * look.height) / whole
    return { x, y: y - Math.min(GRIP, sizeOf(product)[2] * scale * GRIP_SHARE), z, turn: motion.yaw[row], scale }
  }

  // ------------------------------------------------------------ i gesti
  private begin(one: Person): Gesture | null {
    const { motion } = this.play, { row } = one, action = motion.action(row)
    const loop = LOOPS[action]
    if (loop) return this.plain(one, loop)
    if (!TOUCHES.has(action)) return null
    const slot = motion.furniture(row), shelf = motion.shelf(row), units = motion.units(row), puts = motion.puts(row), kept = this.furniture.get(slot)
    // allo scarico e nei moduli si muovono i colli, dai ripiani della sala i pezzi
    const crates = action === ACTION.crate && (slot === NONE || (!!kept && getFurniture(kept.look.model).category === 'stockroom'))
    const now = this.stock.now(slot, shelf), held = this.play.shop.people.get(one.who)?.holds?.products ?? [], shown = now?.product ?? null
    // di due colli diversi posa quello di quel ripiano; dove non c'è ancora niente, il primo
    const product = (puts && !(shown && held.includes(shown)) ? held[0] : null) ?? shown
    // su un ripiano vuoto adesso si sa dove andranno i pezzi, e quindi a che altezza
    if (puts && product) this.stock.move(one.who, slot, shelf, product, 0)
    const door = kept ? kept.model.doors.findIndex(({ boards }) => boards.includes(shelf)) + 1 : 0, leaf = door ? kept?.model.doors[door - 1] : undefined
    const turns = leaf?.kind === 'turn' ? (leaf.amount < 0 ? 'door_left' : 'door_right') : null
    const families: readonly Reach[] = crates ? ['lift'] : turns ? [turns, 'take', 'door_left'] : ['take', 'door_left']
    const reachAt = (spot: Spot | null): Move | null => { for (const family of families) { const reach = reachFor(family, ((spot?.y ?? USUAL_HEIGHT - GRIP) + GRIP) / one.tall, this.acting.knows); if (reach) return reach } return null }

    const start = motion.start(row), end = motion.end(row), here = now?.units ?? 0, first = reachAt(this.goods.spotOf(slot, shelf, Math.max(1, puts ? here + 1 : here)))
    const its = (first?.name ? motionOf(first.name) : null) ?? PLAIN, times = timesIn(end - start, its, action === ACTION.take ? Math.max(0, units - 1) * EACH_PIECE : undefined, Math.max(1, units))
    // dove va la mano a ogni presa: al prossimo che prende, o al posto dell'ultimo che posa
    const spots = Array.from({ length: times.count }, (_, i) => this.goods.spotOf(slot, shelf, Math.max(1, puts ? here + share(units, times, i + 1) : here - share(units, times, i))))
    const moves = spots.map((spot): Move => reachAt(spot) ?? { name: null, other: null, share: 0 }), [spot] = spots
    // allo scarico si guarda il collo: gli altri cinque non sono davanti
    const yaw = slot === NONE && spot ? Math.atan2(spot.x - motion.restX(row), spot.z - motion.restZ(row)) : motion.restYaw(row)
    const shifts = spots.map((to, i) => {
      if (!to) return STILL
      if (crates || !kept) return this.shiftTo(one, to, yaw, moves[i], its.touch ?? 1, slot === NONE ? STEP_ASIDE : STEP_IN)
      // la mano si ferma sul filo dell'asse, anche se il pezzo sta in seconda fila: davanti ci sono gli altri
      if (!to.board) return STILL
      const { x, z } = kept.at, inside = (to.x - x) * Math.sin(yaw) + (to.z - z) * Math.cos(yaw) + edgeOf(to.board)
      return this.shiftTo(one, { ...to, x: to.x - Math.sin(yaw) * inside, z: to.z - Math.cos(yaw) * inside }, yaw, moves[i], its.touch ?? 1, STEP_IN, 'palm')
    })
    const hinge = turns ? (leaf && leaf.amount < 0 ? -1 : 1) : 0, basket = one.carried.brings?.what === 'basket' && shelf !== NO_SHELF ? { ...this.floorBy(one, yaw, hinge, true)[0], scale: one.tall } : null
    const lends = this.lendsTo(one, slot, shelf), gesture = { start, end, action, slot, shelf, units, product, puts, crates, motion: its, times, moves, shifts, yaw, floor: this.floorBy(one, yaw, hinge), basket, lends, door, gone: 0, let: 0 }
    // un carrello non si prende con una mano: gli si sta dietro, girati come lui, con tutte e due sul manico
    return lends?.what === 'cart' ? { ...gesture, moves: [{ name: null, other: null, share: 0 }], yaw: lends.grips ? lends.at.turn : yaw } : gesture
  }
  /** Il cestino o il carrello più vicino a chi lo prende o lo riporta, se è ciò che sta facendo. */
  private lendsTo(one: Person, slot: Slot, shelf: number): Gesture['lends'] {
    const [x, z] = this.place(one), found = shelf === NO_SHELF ? this.lendSpot(slot, x, z) : null
    if (!found) return null
    const grip = gripOf(found.at, one.tall), from = besideOf(one), { motion } = this.play
    return { ...found, from, side: from ? Math.atan2(from.x - motion.x[one.row], from.z - motion.z[one.row]) : 0, grips: found.what === 'cart' && Math.hypot(grip[0] - x, grip[1] - z) < 0.1 }
  }
  private lendSpot(slot: Slot, x: number, z: number): Pick<NonNullable<Gesture['lends']>, 'what' | 'at'> | null {
    const kept = this.furniture.get(slot), what = kept && getFurniture(kept.look.model).data.lends
    if (!kept || !what) return null
    const { at } = kept, cos = Math.cos(at.turn), sin = Math.sin(at.turn), far = (spot: Spot): number => Math.hypot(spot.x - x, spot.z - z)
    const spots = (kept.model.lends ?? []).map((lend): Spot => ({ x: at.x + lend.x * cos + lend.z * sin, y: lend.y, z: at.z - lend.x * sin + lend.z * cos, turn: at.turn + lend.turn, scale: 1 }))
    // di due cestini uno sopra l'altro, quello in alto
    const nearest = spots.sort((a, b) => far(a) - far(b) || b.y - a.y).at(0)
    return nearest ? { what, at: nearest } : null
  }
  /** Chi prende o riporta un carrello si ferma dietro il suo manico, se lì c'è posto: di quanto si sposta dalla sua casella. */
  private gripping(one: Person, { x, z, floor, furniture }: Stop, others: readonly At[]): At | null {
    const found = this.lendSpot(furniture, x, z)
    if (found?.what !== 'cart') return null
    // chi è basso ci arriva più vicino, e toccherebbe la fila: sta un dito più indietro
    const here = cellAt(x, z, floor), back = [0, 0.04, 0.08].find((more) => this.fits(here, ...gripOf(found.at, one.tall + more / MIDDLE)))
    if (back === undefined) return null
    const [toX, toZ] = gripOf(found.at, one.tall + back / MIDDLE)
    if (others.some(([itsX, itsZ]) => Math.hypot(itsX - toX, itsZ - toZ) < HALF * 2)) return null
    one.behind = found.at.turn
    return [toX - x, toZ - z]
  }
  /** Quale dei suoi colli gli serve adesso. Chi riporta della merce in magazzino la mette in uno che apre lì accanto. */
  private unpack({ carried }: Person, { action, product, units, puts, crates, floor, start }: Gesture): void {
    if (action === ACTION.crate && product && !crates && !puts) carried.open(product, units, floor, start)
    else carried.use(puts ? product : null)
  }
  /** Un movimento che si fa sul posto, senza prendere niente. */
  private plain(one: Person, wanted: string): Gesture {
    const { motion } = this.play, { row } = one, name = this.acting.knows(wanted) ? wanted : null, its = (name ? motionOf(name) : null) ?? PLAIN, start = motion.start(row), end = motion.end(row), yaw = motion.restYaw(row)
    return {
      start, end, action: motion.action(row), slot: motion.furniture(row), shelf: 0, units: 0, product: null, puts: false, crates: false, motion: its, times: timesIn(end - start, its),
      moves: [{ name, other: null, share: 0 }], shifts: [], yaw, floor: this.floorBy(one, yaw, 0), basket: null, lends: null, door: 0, gone: 0, let: 0,
    }
  }
  /**
   * Di quanto deve spostarsi il corpo perché, quando le mani toccano, il collo sia proprio dove lo tiene il movimento, o la mano davanti al
   * pezzo. `most`: al massimo, in avanti.
   */
  private shiftTo(one: Person, to: Spot, yaw: number, { name, other, share: much }: Move, touch: number, most: number, hands: 'palm' | 'prop' = 'prop'): Shift {
    if (!name) return STILL
    const { tall: whole } = one, [standX, standZ] = this.place(one), lines = other ? [[this.acting.line(name, touch), 1 - much], [this.acting.line(other, touch), much]] as const : [[this.acting.line(name, touch), 1]] as const
    const [x, , z] = this.people.reach(hands, lines), cos = Math.cos(yaw), sin = Math.sin(yaw), dx = to.x - standX, dz = to.z - standZ
    // quanto manca alle mani, visto da lui: di lato e in avanti. Chi è basso ha le braccia corte
    const side = dx * cos - dz * sin - x * whole, ahead = dx * sin + dz * cos - z * whole
    if (hands === 'palm') {
      // chi sta un po' più indietro perché davanti c'è già un altro fa anche quel pezzo di passo
      const { placeX, placeZ } = one.passer, back = Math.max(0, -placeX * sin - placeZ * cos)
      // prima di tutto la mano non entra nella merce, poi va verso il suo pezzo fin dove può: il resto lo fa il pezzo
      const along = Math.max(-STEP_TO_PIECE, Math.min(most + back, STEP_TO_PIECE, ahead)), wide = Math.sqrt(STEP_TO_PIECE ** 2 - along ** 2), across = Math.max(-wide, Math.min(wide, side))
      return { x: across * cos + along * sin, z: along * cos - across * sin }
    }
    const far = Math.hypot(side, ahead), part = far > STEP_ASIDE ? STEP_ASIDE / far : 1, across = side * part, along = Math.min(most, ahead * part)
    return { x: across * cos + along * sin, z: along * cos - across * sin }
  }
  /** Un gesto è finito, o si è interrotto. */
  private end(one: Person, { end, action }: Gesture): void {
    const { motion } = this.play, { row } = one
    one.gesture = null
    one.aside = { x: motion.asideX(row) - one.passer.asideX, z: motion.asideZ(row) - one.passer.asideZ }
    motion.look(row, null)
    if (action === ACTION.build) this.dress(one)
    if (this.time < end - 0.05) this.giveBack(one)
    else one.waits = this.time + PATIENCE
  }
  /** Ciò che aveva mosso torna com'era per le regole: il pezzo che stava prendendo è di nuovo sul ripiano, e solo lì. */
  private giveBack(one: Person): void {
    const before = one.carried.brings
    one.waits = null
    one.carried.giveBack(this.play.shop.people.get(one.who)?.holds ?? null, this.time)
    this.brings(one, before)
    one.returns = one.carried.returns
    if (!one.returns) this.stock.settle(one.who)
  }
  /** Il collo è di nuovo al suo posto, e lì si rivede. */
  private comesBack(one: Person): void { one.returns = false; this.stock.settle(one.who) }
  /** Con il carrello in mano fa un passo indietro, e lo tira fuori dalla fila. */
  private backsOut({ row, passer }: Person, { turn }: Spot): void {
    const { motion } = this.play, x = motion.restX(row), z = motion.restZ(row), toX = passer.placeX - Math.sin(turn) * BACKS, toZ = passer.placeZ - Math.cos(turn) * BACKS
    if (this.fits(cellAt(x + passer.placeX, z + passer.placeZ, motion.floor(row)), x + toX, z + toZ)) [passer.placeX, passer.placeZ] = [toX, toZ]
  }
  /** Ciò che le mani hanno già toccato, dopo `passed` secondi. */
  private anticipate(one: Person, gesture: Gesture, passed: number): void {
    const { action, slot, shelf, units, product, puts, crates, motion, times, start, lends } = gesture, { carried, hands } = one
    if (lends && !gesture.gone && passed >= touchAt(0, motion, times)) {
      const before = carried.brings
      gesture.gone = 1
      if (puts) carried.unload(this.time)
      else if (!before) carried.borrow(lends.what, lends.at, this.time)
      this.brings(one, before)
      if (!puts && lends.grips) this.backsOut(one, lends.at)
    }
    if (!units || !shelf || !product) return
    const here = (): number => this.stock.now(slot, shelf)?.units ?? 0
    if (action === ACTION.take) {
      for (let since = takenAt(gesture.gone + 1, motion, times); gesture.gone < units && since <= passed; since = takenAt(gesture.gone + 1, motion, times)) {
        const from = this.goods.spotOf(slot, shelf, here())
        // chi apre la pagina a metà del gesto non deve veder partire un pezzo preso da un po'
        // chi ha un cestino o un carrello ce lo mette dentro
        if (from) carried.take(product, from, start + since, gesture.end, carried.basket ?? carried.into ? FLIES[0] : undefined)
        this.stock.move(one.who, slot, shelf, product, -++gesture.gone)
      }
      return
    }
    const flies = FLIES[gesture.door ? 1 : 0]
    // ciò che si posa parte un attimo prima: al contatto è già al suo posto
    while (puts && gesture.let < times.count) {
      const by = touchAt(gesture.let, motion, times), to = this.goods.spotOf(slot, shelf, here() - share(units, times, gesture.gone) + share(units, times, gesture.let + 1))
      if (!to) break
      if (crates) {
        if (passed < by - carried.reaches(product, to, start + passed, hands)) break
        carried.lay(product, to, start + by, ++gesture.let === times.count, hands)
      } else {
        // un pezzo alla volta esce dal collo e aspetta la mano: è ciò che si vede di tutti quelli che sistema in quella presa
        const free = freeAt(gesture.let, motion, times), since = Math.max(0, free - flies)
        if (passed < since) break
        carried.give(product, to, start + since, start + Math.max(free, since + AT_LEAST), start + by)
        gesture.let++
      }
    }
    for (const touches = touchesBy(passed, motion, times); gesture.gone < touches;) {
      const since = start + touchAt(gesture.gone, motion, times), from = puts ? null : this.goods.spotOf(slot, shelf, here())
      if (from) { if (crates) carried.lift(product, share(units, times, gesture.gone + 1) - share(units, times, gesture.gone), from, since, hands); else carried.take(product, from, since, gesture.end, flies) }
      this.stock.move(one.who, slot, shelf, product, (puts ? 1 : -1) * share(units, times, ++gesture.gone))
    }
  }

  // ------------------------------------------------------------ un fotogramma
  update(seconds: number, near: boolean): void {
    const { time } = this
    for (const one of this.all.values()) {
      if (time >= one.until) this.leave(one)
    }
    if (seconds > 0) this.meet(seconds)
    this.street = landOf(this.play.shop.structure.lots).maxZ
    for (const one of this.all.values()) this.act(one, seconds, near)
    for (const one of this.all.values()) if (one.mates.length) this.lead(one, seconds, near)
    this.doors.update(seconds, (slot, part, much) => this.furniture.open(slot, part, much))
    this.people.update(this.play.motion, this.acting, this.feet)
    this.people.show(near)
    for (const one of this.all.values()) {
      one.carried.update(time, one.hands)
      const brings = one.carried.brings?.what
      if (brings && brings !== 'bag') this.people.beside(one.row, brings, besideOf(one))
      if (one.returns && !one.carried.returns) this.comesBack(one)
    }
  }

  private act(one: Person, seconds: number, near: boolean): void {
    const { motion } = this.play, { acting, time } = this, { row, look } = one, action = motion.action(row)
    look.height = one.tall * Math.max(0.001, Math.min(1, (time - one.since) / APPEARS, (one.until - time) / APPEARS))
    if (one.gesture && one.gesture.start !== motion.start(row)) this.end(one, one.gesture)
    if (motion.placed[row]) {
      motion.placed[row] = 0
      one.aside = STILL
      one.passer.asideX = one.passer.asideZ = one.passer.stoodX = one.passer.stoodZ = one.passer.chest = one.passer.head = 0
      acting.forget(row)
      this.feet.forget(row)
    }
    if (one.waits !== null && time > one.waits) this.giveBack(one)
    if (!one.gesture) {
      // se ricomincia subito, il collo è già tornato al suo posto
      if (one.returns && TOUCHES.has(action)) { one.carried.land(); this.comesBack(one) }
      // chi spingeva il carrello guardava dove andava lui: il gesto si fa girati come dicono le regole
      if (one.cart) motion.look(row, null)
      one.gesture = this.begin(one)
      if (one.gesture?.action === ACTION.build) this.dress(one)
      // se ne comincia subito un altro il numero di quello di prima è già arrivato, insieme a questo
      if (one.gesture) { one.waits = null; acting.again(row); this.unpack(one, one.gesture) }
    }
    this.settle(one)
    const { gesture } = one, moves = action === ACTION.walk || action === ACTION.run, walks = moves || (!gesture && motion.speed[row] > WALKS)
    this.shift(one, seconds)
    // chi ha bisogno delle mani appoggia i colli a terra accanto a sé, e poi li riprende
    one.carried.put(gesture?.floor ?? null, time, gesture?.crates)
    one.carried.putBasket(gesture?.basket ?? null, time)
    this.roll(one, seconds)

    if (!gesture || !this.perform(one, gesture, seconds)) {
      const name = acting.has(...movementFor(walks ? (motion.speed[row] > RUNS ? ACTION.run : ACTION.walk) : action, one.carried.loaded ? 'both-hands' : one.cart?.inHands(motion.x[row], motion.z[row], motion.yaw[row]) || this.grabs(one) ? 'cart' : 'nothing'))
      // fermi si respira, ognuno per conto suo
      acting.play(row, name, walks ? motion.step[row] : (time / (motionOf(name)?.seconds ?? 1) + row * 0.37) % 1, seconds)
    }
    if (near) this.feet.update(row, motion, acting, look.height, walks ? motionOf('walk')?.footDown ?? null : null, seconds)
    else this.feet.forget(row)
  }
  /** Chi è con lui gli va dietro (AS-82): gli adulti camminano, i bambini corrono per tenere il passo (AS-86). Fermi respirano, ognuno per conto suo. */
  private lead(one: Person, seconds: number, near: boolean): void {
    const { motion } = this.play, { acting, time } = this, { row, passer, mates, cart, gesture } = one, floor = motion.floor(row), stop = motion.stop(row)
    const lead: Lead = {
      x: motion.x[row], z: motion.z[row], yaw: motion.yaw[row], drags: cart !== null && motion.cart(row) === 'behind', cart: cart && { x: cart.x, z: cart.z, turn: cart.turn, long: (LONG * cart.size) / 2, wide: WIDE * cart.size - 0.04, sweep: cart.sweep },
      rests: stop && { x: stop.x + passer.placeX, z: stop.z + passer.placeZ, yaw: one.behind ?? stop.yaw, line: !STANDS.has(stop.action) || stop.action === ACTION.wait, swings: one.behind !== null && (!cart || gesture?.puts === false) ? { x: stop.x, z: stop.z } : null },
    }
    const others = (): readonly Point[] => this.near(one, floor), fresh = !one.party
    one.party ??= new Party(mates.length, lead, this.clear(floor), others)
    one.party.update(lead, seconds, others)
    one.party.mates.forEach((mate, i) => {
      const { row: its, child, look, tall: whole } = mates[i]
      look.height = (whole * one.look.height) / one.tall
      if (child && mate.speed > CHILD_RUNS) mates[i].runs = true
      else if (mate.speed < CHILD_WALKS) mates[i].runs = false
      const walks = mate.speed > WALKS, name = acting.has(...movementFor(walks ? (mates[i].runs ? ACTION.run : ACTION.walk) : ACTION.idle, 'nothing')), entry = motionOf(name)
      if (fresh || seconds > 0) motion.follows(its, mate, floor, fresh ? 0 : seconds, entry?.stride ?? STRIDE)
      else motion.holds(its)
      acting.play(its, name, walks ? motion.step[its] : (time / (entry?.seconds ?? 1) + its * 0.37) % 1, seconds)
      if (near) this.feet.update(its, motion, acting, look.height, walks ? entry?.footDown ?? null : null, seconds)
      else this.feet.forget(its)
    })
  }
  /** Dove stanno gli altri lì intorno, e i loro carrelli: chi si ferma si sceglie un posto libero. */
  private near(one: Person, floor: number): readonly Point[] {
    const { motion } = this.play, x = motion.restX(one.row), z = motion.restZ(one.row), points: Point[] = []
    for (const other of this.all.values()) {
      if (motion.floor(other.row) !== floor) continue
      if (other !== one) { const [itsX, itsZ] = this.place(other); points.push({ x: itsX, z: itsZ }, ...(other.party?.places ?? [])) }
      const { cart } = other, long = cart ? (LONG * cart.size) / 4 : 0
      if (cart) for (const side of [-long, long]) points.push({ x: cart.x + Math.sin(cart.turn) * side, z: cart.z + Math.cos(cart.turn) * side })
    }
    return points.filter((point) => Math.hypot(point.x - x, point.z - z) < AROUND)
  }
  /** Da un punto a un altro si va dritti: nessun muro e nessun arredo tocca il corpo. Davanti al lotto, sul marciapiede, non c'è niente. */
  private clear(floor: number): Clear {
    return (from, to) => {
      const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / LOOKS_EVERY))
      let here = cellAt(from.x, from.z, floor)
      for (let i = 1; i <= steps; i++) {
        const x = from.x + ((to.x - from.x) * i) / steps, z = from.z + ((to.z - from.z) * i) / steps, next = cellAt(x, z, floor)
        if (z + BODY < this.street && here.row <= this.street && !this.fits(here, x, z)) return false
        here = next
      }
      return true
    }
  }
  /**
   * Il carrello segue chi cammina, davanti o dietro; chi si ferma lo lascia dov'è, anche se si volta.
   */
  private roll({ cart, row, carried, gesture, party }: Person, seconds: number): void {
    const { motion } = this.play, lends = gesture?.lends
    if (!cart) { carried.into = null; return }
    const x = motion.x[row], z = motion.z[row]
    if (gesture && lends?.what === 'cart') {
      // chi lo prende lo trova nella fila, e lo tiene per il manico da quando si muove; chi lo riporta ce lo spinge dentro, e poi lo lascia
      const passed = this.passed(row, gesture), touch = touchAt(0, gesture.motion, gesture.times), { at, from, side, grips } = lends, { puts, yaw } = gesture, turned = smooth(passed / touch)
      // quanto è già nella fila, invece che davanti a lui
      const slips = grips ? GRABS : SLIPS, part = puts ? smooth((passed - touch) / slips + 1) : 1 - smooth((passed - touch) / slips)
      const angle = puts ? side + turnBetween(side, yaw) * turned : yaw, far = MIDDLE * cart.size, between = (a: number, b: number): number => a + (b - a) * part
      const held = puts && from ? angle + turnBetween(angle, from.turn) * (1 - turned) : angle, turn = held + turnBetween(held, at.turn) * part
      cart.holds({ x: between(x + Math.sin(angle) * far, at.x), z: between(z + Math.cos(angle) * far, at.z), turn }, x, z)
      return
    }
    const to = motion.carting(row, ROAD_AHEAD), here = cellAt(x, z, motion.floor(row)), free = (atX: number, atZ: number): boolean => this.fits(here, atX, atZ, true)
    if (to) cart.goes({ x, z, way: to.way, ...this.bending(to, cart, here.floor), company: party?.mates }, seconds, free)
    else {
      // chi sta davanti a un ripiano lo tiene fuori anche dalle persone ferme lì accanto; in fila ognuno ha le sue caselle
      const lines = motion.cart(row) === 'behind', others = lines ? [] : [...this.all.values()].filter((other) => other.row !== row && other.settled && motion.still(other.row) && motion.floor(other.row) === here.floor).map((other) => this.groundOf(other.row))
      cart.rests([x, z], this.groundOf(row), !motion.still(row), seconds, (atX, atZ) => free(atX, atZ) && others.every(([itsX, itsZ]) => Math.hypot(itsX - atX, itsZ - atZ) > WIDE + HALF - 0.1), free)
    }
    carried.into = { x: cart.x, y: BASIN * cart.size, z: cart.z, turn: cart.turn, scale: 1 }
  }
  /**
   * Davanti o dietro. Le regole lo vogliono dietro anche dove la strada finisce contro qualcosa, e poi volta: da che parte lo dicono solo
   * all'ultimo passo. Chi lo sta spingendo non se lo gira intorno per riportarlo subito davanti: lo spinge fin lì, voltandolo dalla parte
   * da cui si può uscire. In fila invece va dietro (CL-91).
   */
  private bending({ wants, bends }: NonNullable<ReturnType<Motion['carting']>>, cart: Cart, floor: number): Pick<Going, 'wants' | 'side'> {
    if (wants === 'ahead' || !bends || cart.state === 'pulled') return { wants }
    const cell = cellAt(bends.x, bends.z, floor), open = (turn: number): boolean => onGrid(cell) && !!(this.play.plan.exits.customers[cellNumber(cell)] & (1 << sideOf(Math.round(Math.sin(bends.yaw + turn)), Math.round(Math.cos(bends.yaw + turn)))))
    // davanti si passa: allora è una fila
    if (open(0)) return { wants }
    const right = open(Math.PI / 2), left = open(-Math.PI / 2)
    return { wants: 'ahead', side: right === left ? 0 : right ? 1 : -1 }
  }
  /** Chi si ferma dove c'è già qualcuno gli sta intorno (AS-145, CL-60); quando riparte torna in mezzo alla sua strada. */
  private settle(one: Person): void {
    const { motion } = this.play, { row, passer, settled } = one, stop = motion.stop(row)
    // allo scarico le mani devono arrivare al loro collo, e il posto è di uno solo
    const at = stop && STANDS.has(stop.action) && (stop.action !== ACTION.crate || stop.furniture !== NONE) ? stop : null
    if (at ? settled?.[0] === at.x && settled[1] === at.z : !settled) return
    one.settled = at && [at.x, at.z]
    passer.placeX = passer.placeZ = 0
    one.behind = null
    // chi lascia il manico torna sulla sua strada altrettanto svelto
    if (!at) return
    passer.pace = FASTEST
    const here = cellAt(at.x, at.z, at.floor), others: At[] = []
    for (const other of this.all.values()) {
      const its = other === one ? null : motion.stop(other.row)
      // in fila ognuno ha la sua casella: si scosta solo chi ne trova già uno nella propria, perché le caselle sono finite
      if (at.action === ACTION.wait && !(its?.action === ACTION.wait && its.x === at.x && its.z === at.z)) continue
      if (its && its.floor === at.floor && (other.settled || !STANDS.has(its.action))) others.push([its.x + other.passer.placeX, its.z + other.passer.placeZ])
    }
    const grip = at.action === ACTION.take ? this.gripping(one, at, others) : null
    // il manico è dietro lo spigolo della fila, e il gesto comincia subito
    if (grip) passer.pace = TO_HANDLE
    ;[passer.placeX, passer.placeZ] = grip ?? placeAmong(others, [at.x, at.z], at.yaw, [motion.x[row], motion.z[row]], (x, z) => this.fits(here, x, z))
  }
  /** Chi si passa accanto si scosta (7.7). La velocità è quella della strada, senza gli spostamenti che si vedono e basta. */
  private meet(seconds: number): void {
    const { motion, plan } = this.play, all = Array.from(this.all.values(), ({ passer }) => passer), { exits } = plan
    for (const one of this.all.values()) {
      this.withCart(one)
      if (one.cart && !one.passer.ahead) all.push(one.parked)

      const { row, passer, gesture, carried } = one, pace = motion.pace(row, this.time, LEADS)
      const x = motion.x[row] - motion.asideX(row), z = motion.z[row] - motion.asideZ(row)
      passer.speedX = pace[0]
      passer.speedZ = pace[1]
      passer.x = x + passer.stoodX
      passer.z = z + passer.stoodZ
      passer.busy = gesture !== null
      passer.gives = STANDS.has(motion.action(row)) ? 0 : one.settled ? Math.min(1, Math.hypot(one.settled[0] - x, one.settled[1] - z) / ARRIVES) : 1
      passer.yaw = motion.yaw[row]
      passer.laden = carried.loaded || (passer.ahead > 0 && one.cart?.state === 'pushed')
    }
    // si guarda anche dove si sarà fra poco: altrimenti chi si scosta prima di uno spigolo ci finisce contro
    makeRoom(all, ({ x, z, speedX, speedZ }, toX, toZ) => [0, SOON].every((after) => {
      const cell = cellAt(x + speedX * after, z + speedZ * after, 0)
      return onGrid(cell) && exits.squad[cellNumber(cell)] & (1 << sideOf(toX, toZ))
    }) ? ASIDE_MOST : BESIDE)
    for (const passer of all) {
      const road = [passer.x - passer.stoodX, passer.z - passer.stoodZ] as const
      stepAside(passer, seconds)
      stayOut(passer, seconds, road, (x, z) => this.edgesBy(x, z))
    }
    for (const { row, passer } of this.all.values()) this.people.twist(row, passer.chest, passer.head)
  }
  /** Chi cammina con il carrello è lungo un metro di più, dalla parte dove ce l'ha; quando lo lascia fermo, chi passa si scosta da tutti e due. */
  private withCart({ cart, passer, parked, row }: Person): void {
    const { motion } = this.play, goes = !!cart && motion.carting(row, ROAD_AHEAD) !== null
    passer.half = goes ? WIDE : HALF
    passer.ahead = goes ? 1 : 0
    if (!cart) return
    passer.points = cart.from(motion.x[row], motion.z[row])[0]
    parked.points = parked.yaw = cart.turn
    parked.ahead = LONG * cart.size - WIDE * 2
    parked.x = cart.x - (Math.sin(cart.turn) * parked.ahead) / 2
    parked.z = cart.z - (Math.cos(cart.turn) * parked.ahead) / 2
  }
  /** I lati da cui non si passa, della casella in cui è quel punto e delle otto intorno: una testa sullo spigolo ne tocca un'altra. */
  private edgesBy(x: number, z: number): Edge[] {
    const { exits: { squad } } = this.play.plan, edges: Edge[] = [], west = Math.floor(x), north = Math.floor(z)
    for (let atX = west - 1; atX <= west + 1; atX++) for (let atZ = north - 1; atZ <= north + 1; atZ++) {
      const cell = cellAt(atX + 0.5, atZ + 0.5, 0)
      if (!onGrid(cell)) continue
      const open = squad[cellNumber(cell)]
      if (!(open & 1)) edges.push([atX, atZ, atX + 1, atZ])
      if (!(open & 2)) edges.push([atX + 1, atZ, atX + 1, atZ + 1])
      if (!(open & 4)) edges.push([atX, atZ + 1, atX + 1, atZ + 1])
      if (!(open & 8)) edges.push([atX, atZ, atX, atZ + 1])
    }
    return edges
  }
  /** Dove si vede il corpo: spostato verso ciò che sta prendendo, e un attimo dopo di nuovo al suo posto. */
  private shift(one: Person, seconds: number): void {
    const { motion } = this.play, { row, gesture } = one, left = Math.exp(-seconds / STEPS_BACK)
    one.aside = { x: one.aside.x * left, z: one.aside.z * left }
    const { now, rest } = gesture?.shifts.length ? shiftAt(this.passed(row, gesture), gesture.motion, gesture.times, gesture.shifts) : { now: STILL, rest: STILL }
    const { passer } = one
    motion.lean(row, one.aside.x + now.x + passer.asideX, one.aside.z + now.z + passer.asideZ, rest.x + passer.toX + passer.placeX, rest.z + passer.toZ + passer.placeZ)
    // chi spinge guarda dove va il carrello: le mani restano sul manico anche in curva
    const holds = one.cart && one.cart.state !== 'pulled' && (gesture?.lends ? gesture.puts : motion.carting(row, ROAD_AHEAD)), pushes = holds ? one.cart?.from(motion.x[row], motion.z[row])[0] ?? null : null
    motion.look(row, (gesture?.lends ? pushes : null) ?? gesture?.yaw ?? pushes)
  }
  /** Sta per prendere un carrello: le mani vanno già al manico. */
  private grabs({ row, gesture }: Person): boolean { return !!gesture?.lends?.grips && !gesture.puts && this.passed(row, gesture) > touchAt(0, gesture.motion, gesture.times) - GRABS * 2 }
  /** Da quanto dura un gesto, in secondi. */
  private passed(row: number, { start, end }: Gesture): number { return this.play.motion.part(row, this.time) * (end - start) }

  /** Un gesto a questo punto. `false`: per ora sta fermo. */
  private perform(one: Person, gesture: Gesture, seconds: number): boolean {
    const { row } = one, { start, end, action, motion, times, door, slot } = gesture, { time } = this, lasts = end - start, passed = this.passed(row, gesture)
    this.anticipate(one, gesture, passed)
    // di un ripiano alla volta si sanno i pezzi: quelli che deve ancora posare, o quelli che ha già tolto. Chi monta lo appoggia chiuso
    one.carried.inside = gesture.crates || !gesture.product ? null : gesture.puts ? gesture.units - share(gesture.units, times, gesture.let) : share(gesture.units, times, gesture.gone)
    const { name, other, share: much } = gesture.moves[graspAt(passed, motion, times)]
    if (!name) return false
    if (motion.times === 'loop') {
      this.strike(one, gesture, passed)
      this.acting.play(row, name, ((time - start) / motion.seconds) % 1, seconds)
      return true
    }
    // un gesto che si fa una volta sola non si rallenta: si paga alla fine, il resto si fa all'inizio
    const late = action === ACTION.pay ? Math.max(0, lasts - motion.seconds) : 0
    if (motion.times === 'once' && lasts > motion.seconds) {
      const since = time - start - late
      if (since < 0 || since > motion.seconds) return false
      this.acting.play(row, name, since / motion.seconds, seconds, other, much)
      return true
    }
    const point = gesturePoint(passed, motion, times)
    this.acting.play(row, name, point, seconds, other, much)
    if (door) this.doors.want(slot, door, doorAt(point, motion))
    return true
  }

  /** I colpi di un gesto che va di continuo, uno alla volta: `gone` conta quelli già dati. */
  private strike(one: Person, gesture: Gesture, passed: number): void {
    const { action, motion, start } = gesture, strikes = STRIKES[action]
    if (!strikes) return
    const { name, at } = strikes
    const next = (Math.floor(gesture.gone / at.length) + at[gesture.gone % at.length]) * motion.seconds
    if (next > passed) return
    gesture.gone++
    this.sound(name, one, start + next)
  }
  /** Un contatto di quella persona all'istante `at`: si sente se è di adesso. */
  private sound(name: SoundName, { row }: Person, at: number): void {
    const { motion } = this.play
    if (this.time - at < HEARD) this.hear(name, { x: motion.x[row], z: motion.z[row], floor: motion.floor(row) })
  }

  dispose(): void {
    // la riga di chi è con un altro l'ha presa questo elenco: il movimento può continuare senza di lui
    for (const { mates } of this.all.values()) for (const { row } of mates) this.play.motion.remove(row)
    this.people.dispose()
    this.faces.dispose()
    this.wardrobe.dispose()
    this.palette.dispose()
  }
}
