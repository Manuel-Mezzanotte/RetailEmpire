// Ciò che una persona ha con sé (AS-89, AS-90, decisione 64; docs/tecnica/negozio-3d.md, 4.2 e 7.5). Un pezzo appena preso lascia il
// ripiano, segue la mano per un attimo e sparisce nell'inventario del cliente, che si legge cliccandolo. Il collo di chi rifornisce passa
// fra le sue braccia quando le mani lo toccano, e resta lì, o a terra mentre fa altro; un pezzo ne esce, passa per la mano e arriva sul
// ripiano, o il contrario. Se sono due stanno uno sopra l'altro, sopra quello che poserà per primo; a terra uno accanto all'altro. Chi ha
// pagato ha la busta. Calcolo puro: dove sono le mani lo dice chi muove la persona.
import { BAG_HOLDS, getGoods } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { Holding } from '../shared/frame'
import { IN_HANDS } from './bag'
import type { Goods, Loose } from './goods'
import { smooth, turnBetween } from './motion'

/** Un pezzo appena preso raggiunge la mano, la segue e sparisce: quanto dura ogni parte, in secondi. Con meno tempo fa tutto più in fretta. */
const REACHES = 0.18, FOLLOWS = 0.22, VANISHES = 0.2
/** Se poi va nel collo, nella mano ci passa appena. In quanto va dalla mano al ripiano quando lo si posa. E quant'è piccolo dentro il collo. */
const TO_CRATE = { reaches: 0.1, follows: 0.08 } as const, PLACES = 0.15, INSIDE = 0.5
/**
 * In quanto un collo compare a terra, o vuoto ci sparisce; in quanto passa dalle braccia a terra, girando intorno a chi lo porta, e un po' di
 * più al contrario, perché intanto lui si gira e riparte: almeno, e di più se il giro è lungo;
 * e in quanto passa fra le braccia e il suo posto, quando le mani lo toccano. In secondi.
 */
const APPEARS = 0.25, SETS_DOWN = 0.35, PICKS_UP = 0.45
export const HANDS_OVER = 0.12
/** Se il suo posto è lontano ci mette di più: non va mai più svelto di così, in metri al secondo. Strada facendo si alza un po'. */
const FASTEST = 5, ARC = 0.2
/** Fra le braccia e terra va piano all'inizio e alla fine: perché in mezzo non vada più svelto di così, il giro dura tanto di più. */
const LONGER = 1.75
/** Fra le braccia si raddrizza con calma, in tanti secondi. */
const TURNS = 0.4
/** Quello di sopra sale e scende quando sotto ne arriva o ne va via uno: in metri al secondo. */
const RISES = 2.5
/** Se cambia idea a metà strada, in quanti secondi il collo passa piano da una strada all'altra. */
const CHANGES = 0.25
/** Due colli a terra più vicini di così, in metri, si toccano: il più grande è profondo e alto 38 centimetri. */
const TOUCHING = 0.37

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number; readonly lean?: number; readonly toward?: number }
/**
 * Ciò che si porta con sé e non è un collo. `fill`: quanta spesa c'è dentro, da 0 a 3. `bags`: quante buste ha chi ha pagato, in mano o nel
 * carrello (AS-90); e `out`: dal carrello le ha già prese in mano, per riportarlo.
 */
export interface Brings { readonly what: 'bag' | 'basket' | 'cart'; readonly fill: Holding['fill']; readonly bags: number; readonly out?: true }
/** Quante buste ha: una ogni dieci pezzi (CL-159), due al massimo in mano; nel carrello almeno quante sono le altezze della spesa che c'era. */
function bagsOf({ what, products, fill, paid }: Holding): number {
  const some = Math.min(IN_HANDS, Math.max(1, Math.ceil((products?.length ?? 0) / BAG_HOLDS)))
  return what === 'bag' ? some : what === 'cart' && paid ? Math.max(some, fill) : 0
}
/** Un collo sta fra le due braccia, che si muovono, o fermo in un posto. */
export type Where = 'arms' | Spot
/**
 * Le mani di una persona, adesso: dove sta il collo fra le braccia, dove un pezzo tenuto nella destra e dove il cestino che pende dalla sinistra. E lei: dove si è fermata, da che parte
 * si sta girando, e dove si vede il corpo, che davanti a un'anta fa un passo di lato.
 */
export interface Hands { crate(): Spot; piece(product: CatalogId): Spot; basket(): Spot; stands(): readonly [x: number, z: number]; faces(): number; body(): readonly [x: number, z: number] }

/**
 * `round`: fra le braccia è girato dall'altra parte. Una scatola è uguale davanti e dietro: si tiene come la si trova, senza farla girare.
 * `up`: quanto sta sopra le mani, perché sotto ce n'è un altro; `null`, non si sa ancora. `units`: quanti pezzi ci sono dentro, per sapere
 * se ce ne stanno altri; quello che c'era già conta come pieno. `side`: da che parte gira intorno a chi lo porta, decisa quando parte. `was`:
 * la strada che stava facendo, se non l'aveva finita; `gap`: quanto ne è ancora lontano, che passa piano. `home`: da dove lo ha appena preso,
 * finché non lo contano anche le regole.
 */
interface Way { readonly where: Where; readonly from: Where; readonly since: number; readonly lasts: number }
interface Crate { loose: Loose; where: Where; from: Where; since: number; lasts: number; round: boolean; up: number | null; units: number; slow?: boolean; side?: Side; was?: Crate; gap?: Gap; home?: Spot }
/** Il posto fermo di una strada, visto da chi porta il collo quando è partito: lui dov'era, e quel posto quanto lontano, da che parte e come girato. */
interface Side { readonly x: number; readonly z: number; readonly far: number; readonly angle: number; readonly turn: number }
interface Gap extends Spot { readonly since: number }
/**
 * Un pezzo che passa per la mano: da un posto sul ripiano, o dal collo; e poi in un altro posto, nel collo, o in nessuno, perché sparisce.
 * `turn`: resta sempre girato come sul ripiano. Gli istanti: quando parte, da quando segue la mano, quando la lascia e quando arriva.
 */
interface Piece {
  readonly loose: Loose; readonly from: Spot | 'crate'; readonly to: Spot | 'crate' | null; readonly turn: number
  readonly since: number; readonly held: number; readonly leaves: number; readonly arrives: number
}

/** Quanto ci mette un collo a passare fra due posti fermi, o quasi. */
const passing = (from: Spot, to: Spot): number => Math.max(HANDS_OVER, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / FASTEST)

export class Carried {
  /** I suoi colli, dal primo che poserà: fra le braccia è quello che sta sopra (AS-89). */
  private crates: Crate[] = []
  /** Quello che serve a ciò che sta facendo: lo svuota, lo riempie o lo posa. Gli altri stanno a terra, chiusi. */
  private used: Crate | null = null
  /** I colli che vanno a un posto, e quando ci arrivano spariscono: lì si vede quello del ripiano. */
  private passing: readonly Crate[] = []
  private pieces: readonly Piece[] = []
  /** Dove ha appena posato un collo, e quando: se le regole dicono che ha ancora della merce, lo riprende da lì. */
  private laid: { readonly product: CatalogId; readonly at: Spot; readonly by: number } | null = null
  private with: Brings | null = null
  /** Il suo cestino: fa la stessa strada di un collo, ma pende dalla mano sinistra. Non è merce: lo disegna chi disegna le persone. */
  private own: Crate | null = null
  /** Dove vanno i pezzi presi da chi ha un carrello: dentro la vasca. Lo dice chi muove il carrello. */
  into: Spot | null = null
  /** Quanti pezzi si vedono nel collo che serve, quando è a terra, aperto. `null`: lo ha solo appoggiato, e resta chiuso. */
  inside: number | null = null
  /** L'istante che si è appena disegnato. */
  private drawn = 0

  constructor(private readonly goods: Pick<Goods, 'carry' | 'drop' | 'crateHigh'>) {}

  /** Ha pagato: porta la busta. */
  get bag(): boolean { return this.with?.what === 'bag' }
  /** La busta di chi ha pagato; o, dalla fase 2, il cestino o il carrello di chi compra, e quanto sono pieni (AS-89). */
  get brings(): Brings | null { return this.with }
  /** Un collo che aveva appena preso sta tornando al suo posto: finché non ci arriva, lì non si vede. */
  get returns(): boolean { return this.passing.some(({ home }) => home) }
  /** Ha un collo fra le braccia: cammina tenendolo davanti. */
  get loaded(): boolean { return this.crates.some(({ where }) => where === 'arms') }

  /** Ciò che dicono le regole. Di ciò che un cliente ha preso (`units`) non si disegna niente. */
  hold(holds: Holding | null, time: number): void {
    const { laid } = this, rest = [...this.crates]
    const what = holds?.what === 'bag' || holds?.what === 'basket' || holds?.what === 'cart' ? holds.what : null, bags = holds ? bagsOf(holds) : 0
    this.bring(what && { what, fill: bags ? 0 : holds?.fill ?? 0, bags }, 'arms', time)
    this.crates = (holds?.what === 'crate' ? holds.products ?? [] : []).map((product): Crate => {
      const nth = rest.findIndex(({ loose }) => loose.product === product)
      if (nth >= 0) { const [one] = rest.splice(nth, 1); one.home = undefined; return one }
      const back = laid?.product === product && time < laid.by + APPEARS * 4 ? laid.at : null
      return { loose: this.loose(product, true), where: 'arms', from: back ?? 'arms', since: time, lasts: back ? APPEARS : 0, slow: !!back, round: false, up: null, units: getGoods(product).crate }
    })
    this.laid = null
    for (const one of rest) {
      if (one === this.used) this.used = null
      // a terra è rimasto vuoto: si rimpicciolisce e sparisce
      if (one.where !== 'arms') this.passing = [...this.passing, { ...one, from: one.where, where: { ...one.where, scale: 0 }, since: time, lasts: APPEARS }]
      else this.goods.drop(one.loose)
    }
  }
  /** Da adesso porta questo. Finché è la stessa cosa resta lo stesso oggetto: chi guarda sa se è cambiata. `from`: da dove arriva il suo cestino. */
  private bring(brings: Brings | null, from: Where, time: number): void {
    const { with: before } = this
    if (before?.what !== brings?.what || before?.fill !== brings?.fill || before?.bags !== brings?.bags || before?.out !== brings?.out) this.with = brings
    if (brings?.what !== 'basket') this.own = null
    else this.own ??= { loose: { product: '', crate: true, x: 0, y: 0, z: 0, turn: 0, scale: 0 }, where: 'arms', from, since: time, lasts: from === 'arms' ? 0 : PICKS_UP, slow: from !== 'arms', round: false, up: 0, units: 0 }
  }
  /** La mano ha toccato un cestino, o un carrello, che stava lì: da adesso ce l'ha lui, vuoto. Le regole lo dicono alla fine del gesto. */
  borrow(what: 'basket' | 'cart', from: Spot, since: number): void { this.bring({ what, fill: 0, bags: 0 }, from, since) }
  /** Sta per lasciare il carrello: le buste che c'erano dentro le prende in mano. */
  unload(time: number): void { if (this.with?.bags) this.bring({ ...this.with, bags: Math.min(IN_HANDS, this.with.bags), out: true }, 'arms', time) }
  /** Comincia qualcosa: gli serve il collo di questo prodotto, o nessuno. */
  use(product: CatalogId | null): void { this.used = product ? this.crates.find(({ loose }) => loose.product === product) ?? null : null }
  /**
   * Sposta i colli: a terra, ognuno nel primo di quei posti che è libero, cominciando da quello che serve; senza posti, di nuovo fra le
   * braccia. `keeps`: quello che serve resta comunque fra le braccia.
   */
  put(places: readonly Spot[] | null, time: number, keeps = false): void {
    const { used, crates } = this
    for (const one of used && crates.length > 1 ? [used, ...crates.filter((other) => other !== used)] : crates) {
      const down = places !== null && !(keeps && one === used)
      if ((one.where !== 'arms') === down) continue
      const where = down ? this.freeOf(places) : 'arms'
      goes(one, { where, from: one.where, since: time, lasts: down ? SETS_DOWN : PICKS_UP }, true)
    }
  }
  /** Dove sta il suo cestino, adesso. */
  get basket(): Spot | null { return this.own?.loose ?? null }
  /** Posa il cestino lì a terra, e con `null` lo riprende. */
  putBasket(to: Spot | null, time: number): void {
    const { own } = this
    if (own && (own.where === 'arms') === !!to) goes(own, { where: to ?? 'arms', from: own.where, since: time, lasts: to ? SETS_DOWN : PICKS_UP }, true)
  }
  /** Il primo di quei posti dove non c'è già un suo collo. */
  private freeOf(places: readonly Spot[]): Spot { return places.find(({ x, y, z }) => !this.crates.some(({ where }) => where !== 'arms' && Math.hypot(where.x - x, where.y - y, where.z - z) < TOUCHING)) ?? places[0] }
  /** In quale suo collo ci stanno ancora tanti pezzi di quel prodotto. */
  private roomFor(product: CatalogId, units: number): Crate | undefined { return this.crates.find((one) => one.loose.product === product && one.units + units <= getGoods(product).crate) }
  /** Le mani hanno toccato un collo che stava lì, all'istante `since`: da adesso ce l'ha lui. Se ci stanno, i pezzi finiscono in quello che ha già. */
  lift(product: CatalogId, units: number, from: Spot, since: number, hands: Hands): void {
    const arms = hands.crate(), into = this.roomFor(product, units)
    const one: Crate = { loose: this.loose(product, true), where: 'arms', from, since, lasts: passing(from, arms), round: Math.abs(turnBetween(arms.turn, from.turn)) > Math.PI / 2, up: 0, units, home: into ? undefined : from }
    if (into) { into.units += units; this.passing = [...this.passing, one] }
    else { this.crates = [...this.crates, one]; this.used = one }
  }
  /** Apre un collo vuoto lì a terra, per metterci ciò che toglie da un ripiano: cresce in un attimo. Se ci stanno in quello che ha già usa quello. */
  open(product: CatalogId, units: number, places: readonly Spot[], since: number): void {
    const into = this.roomFor(product, units), at = this.freeOf(places)
    this.used = into ?? { loose: this.loose(product, true), where: at, from: { ...at, scale: 0 }, since, lasts: APPEARS, round: false, up: null, units: 0 }
    this.used.units += units
    if (!into) this.crates = [...this.crates, this.used]
  }
  /** In quanto un suo collo arriva a quel posto: dalle mani, o da dov'è se lo stava ancora riprendendo da terra. */
  reaches(product: CatalogId, to: Spot, time: number, hands: Hands): number {
    const mine = this.crates.find(({ loose }) => loose.product === product), arms = passing(hands.crate(), to)
    return mine && time < mine.since + mine.lasts ? Math.max(arms, passing(mine.loose, to)) : arms
  }
  /** Le mani lasciano un collo in quel posto, dove arriva all'istante `by`. `all`: era l'ultimo del gesto, e fra le braccia non c'è più. */
  lay(product: CatalogId, to: Spot, by: number, all: boolean, hands: Hands): void {
    const lasts = this.reaches(product, to, this.drawn, hands), same = all ? this.crates.find(({ loose }) => loose.product === product) : undefined
    // se lo stava ancora riprendendo da terra parte da dov'è arrivato
    const from: Where = same && by - lasts < same.since + same.lasts ? { x: same.loose.x, y: same.loose.y, z: same.loose.z, turn: same.loose.turn, scale: same.loose.scale } : 'arms'
    this.passing = [...this.passing, { loose: same?.loose ?? this.loose(product, true), where: to, from, since: by - lasts, lasts, round: same?.round ?? false, up: same?.up ?? 0, units: 0 }]
    this.laid = { product, at: to, by }
    if (!same) return
    same.loose.open = undefined
    this.crates = this.crates.filter((one) => one !== same)
    if (this.used === same) this.used = null
  }
  /**
   * La mano ha toccato un pezzo che stava lì, all'istante `since`. Il gesto finisce a `by`: il pezzo sparisce prima che la persona riparta.
   * `stows`: invece di sparire vola nel collo, in tanti secondi.
   */
  take(product: CatalogId, from: Spot, since: number, by: number, stows?: number): void {
    if (by <= since) return
    const { reaches, follows } = stows === undefined ? { reaches: REACHES, follows: FOLLOWS } : TO_CRATE, last = stows ?? VANISHES
    const haste = Math.max(1, (reaches + follows + last) / (by - since)), held = since + reaches / haste, leaves = held + follows / haste
    this.pieces = [...this.pieces, { loose: this.loose(product, false), from, to: stows === undefined ? null : 'crate', turn: from.turn, since, held, leaves, arrives: leaves + last / haste }]
  }
  /** Un pezzo esce dal collo all'istante `since`, è nella mano a `held`, e quando la mano tocca, a `by`, è già al suo posto sul ripiano. */
  give(product: CatalogId, to: Spot, since: number, held: number, by: number): void {
    const leaves = Math.max(by - PLACES, (since + by) / 2)
    this.pieces = [...this.pieces, { loose: this.loose(product, false), from: 'crate', to, turn: to.turn, since, held: Math.min(held, leaves), leaves, arrives: by }]
  }
  /** Il gesto si è interrotto, e ogni cosa è di nuovo dove dicono le regole: i pezzi subito, i colli ci tornano in un attimo. */
  giveBack(holds: Holding | null, time: number): void {
    // il collo che stava per posare lo riprende da dov'è arrivato, e quello che aveva appena preso torna dove stava
    const held = holds?.products ?? [], flying = this.passing.find(({ loose }) => held.includes(loose.product)), back = this.crates.filter(({ home, loose }) => home && !held.includes(loose.product))
    if (flying) this.laid = { product: flying.loose.product, at: { ...flying.loose }, by: time }
    for (const { loose } of [...this.pieces, ...this.passing]) this.goods.drop(loose)
    this.pieces = []
    this.passing = back
    for (const one of back) if (one.home) goes(one, { where: one.home, from: 'arms', since: time, lasts: APPEARS }, true)
    this.crates = this.crates.filter((one) => !back.includes(one))
    if (this.used && back.includes(this.used)) this.used = null
    this.hold(holds, time)
  }

  /** I colli che stavano tornando al loro posto ci sono già. */
  land(): void {
    for (const { home, loose } of this.passing) if (home) this.goods.drop(loose)
    this.passing = this.passing.filter(({ home }) => !home)
  }

  /** Mette ogni cosa al suo posto di adesso. */
  update(time: number, hands: Hands): void {
    const rises = Math.max(0, time - this.drawn) * RISES
    this.drawn = time
    if (this.own) place(this.own, time, { ...hands, crate: hands.basket })
    // dal basso: l'ultimo che poserà è quello che tiene con le mani, e gli altri gli stanno sopra
    let under = 0
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const one = this.crates[i], held = one.where === 'arms', there = time >= one.since + one.lasts
      // chi va a terra parte da dove stava; chi è già lì sa dove andrà
      if (one.up === null || (!held && there)) one.up = under
      else if (held) one.up += Math.max(-rises, Math.min(rises, under - one.up))
      if (held) under += this.goods.crateHigh(one.loose.product)
      place(one, time, hands)
      // si apre quando tocca terra, e si richiude quando le mani lo riprendono. Quello che compare lì per terra nasce aperto
      one.loose.open = one === this.used && !held && (one.from !== 'arms' || there) ? this.inside ?? undefined : undefined
    }
    if (this.passing.length) this.passing = this.passing.filter((one) => {
      if (time > one.since + one.lasts - 1e-6) { this.goods.drop(one.loose); return false }
      place(one, time, hands)
      return true
    })
    if (this.pieces.length) this.pieces = this.pieces.filter((one) => {
      if (time > one.arrives - 1e-6) { this.goods.drop(one.loose); return false }
      this.pass(one, time, hands)
      return true
    })
  }
  /** Un pezzo adesso: verso la mano, nella mano, o dalla mano al suo posto. */
  private pass({ loose, from, to, turn, since, held, leaves, arrives }: Piece, time: number, hands: Hands): void {
    const hand = hands.piece(loose.product), out = time > leaves, other = out ? to : from, box = (this.used ?? this.crates.at(0) ?? this.own)?.loose ?? this.into
    // dentro il collo, il cestino o il carrello; se non c'è più, si resta nella mano
    const there: Spot = other === 'crate' ? (box ? { x: box.x, y: box.y, z: box.z, turn, scale: hand.scale * INSIDE } : hand) : other ?? { ...hand, scale: 0 }
    const part = Math.max(0, Math.min(1, out ? (time - leaves) / (arrives - leaves) : (time - since) / Math.max(held - since, 1e-6)))
    move(loose, out ? hand : there, out ? there : hand, part)
    // fra il collo e la mano fa un arco, e gira intorno a chi lavora
    if (other === 'crate' && part < 1) bend(loose, out ? hand : there, out ? there : hand, part, hands.body())
    loose.turn = turn
    // da un ripiano che pende si raddrizza arrivando nella mano, e dalla mano si inclina arrivando sul ripiano
    loose.lean = (there.lean ?? 0) * (out ? part : 1 - part)
    loose.toward = there.toward
  }
  /** La persona non c'è più. */
  drop(): void {
    this.giveBack(null, 0)
    for (const { loose } of this.passing) this.goods.drop(loose)
    this.passing = []
  }

  private loose(product: CatalogId, crate: boolean): Loose { return this.goods.carry({ product, crate, x: 0, y: 0, z: 0, turn: 0, scale: 0 }) }
}

/** Mette una cosa fra due posti: `part` va da 0 a 1. */
function move(loose: Loose, from: Spot, to: Spot, part: number): void {
  const mix = (a: number, b: number): number => a + (b - a) * part
  loose.x = mix(from.x, to.x); loose.y = mix(from.y, to.y); loose.z = mix(from.z, to.z); loose.scale = mix(from.scale, to.scale)
}
/** Un collo prende un'altra strada. Se non aveva finito quella di prima non salta: ci passa piano. */
function goes(one: Crate, way: Way, slow: boolean): void {
  const was = way.since < one.since + Math.max(one.lasts, TURNS) || one.gap ? { ...one } : undefined
  Object.assign(one, way, { slow, side: undefined, was, gap: undefined } satisfies Partial<Crate>)
}
/**
 * Di quanto si scosta dalla strada dritta una cosa che passa di fianco a chi la porta: gli gira intorno, lontano almeno quanto quando lo ha
 * fra le braccia. Di più dove la strada gli passa più vicino, niente all'inizio e alla fine.
 */
function around(from: Spot, to: Spot, part: number, [bodyX, bodyZ]: readonly [number, number]): readonly [x: number, z: number] {
  const dx = to.x - from.x, dz = to.z - from.z, long = dx * dx + dz * dz, near = long > 0 ? ((bodyX - from.x) * dx + (bodyZ - from.z) * dz) / long : 0
  if (near <= 0 || near >= 1) return [0, 0]
  const x = from.x + dx * near - bodyX, z = from.z + dz * near - bodyZ, far = Math.hypot(x, z), keeps = Math.min(Math.hypot(from.x - bodyX, from.z - bodyZ), Math.hypot(to.x - bodyX, to.z - bodyZ))
  // se gli passa proprio in mezzo non si sa da che parte girare, e lì ci si scosta meno: così non salta mai da una parte all'altra
  const out = (Math.max(0, keeps - far) / (far + 0.03)) * Math.sin((Math.PI / 2) * (part < near ? part / near : (1 - part) / (1 - near)))
  return [x * out, z * out]
}
/** Strada facendo una cosa si alza un po', e non passa attraverso chi la porta. */
function bend(loose: Loose, from: Spot, to: Spot, part: number, body: readonly [number, number]): void {
  const [x, z] = around(from, to, part, body)
  loose.x += x
  loose.z += z
  loose.y += ARC * Math.hypot(to.x - from.x, to.z - from.z) * Math.sin(Math.PI * part)
}
/** Un collo girato così, visto da chi guarda da quella parte: mezzo giro non si vede, e si prende il più vicino dei due. */
function asSeen(from: number, turn: number): number {
  const way = turnBetween(from, turn)
  return from + (Math.abs(way) > Math.PI / 2 ? way - Math.sign(way) * Math.PI : way)
}
/**
 * Dove va un collo adesso: fermo dove sta, o mentre ci va. Fra le braccia e un posto gira intorno a chi lo porta, e mai attraverso: conta
 * quanto è lontano e da che parte. Finché lui si gira segue le mani. Da che parte passare si decide una volta, guardando dove lui sarà girato
 * alla fine: se cambiasse strada facendo, il collo salterebbe dall'altra.
 */
function aim(one: Crate, time: number, hands: Hands): Spot {
  const { where, from, since, lasts, round, up } = one, arms = hands.crate(), half = round ? Math.PI : 0
  const held: Spot = { ...arms, y: arms.y + (up ?? 0) * arms.scale, turn: arms.turn + half }
  const after = (long: number): number => (lasts > 0 ? Math.min(1, Math.max(0, (time - since) / long)) : 1), part = after(lasts)
  const turned = after(where === 'arms' ? Math.max(lasts, TURNS) : lasts), still = where === 'arms' ? from : where
  if (turned === 1 || still === 'arms') return where === 'arms' ? held : where
  if (where !== 'arms' && from !== 'arms') {
    const mix = (a: number, b: number): number => a + (b - a) * part
    return { x: mix(from.x, where.x), y: mix(from.y, where.y), z: mix(from.z, where.z), turn: where.turn, scale: mix(from.scale, where.scale) }
  }
  const [x, z] = hands.stands(), slow = one.slow
  if (!one.side) {
    const faces = arms.turn + turnBetween(arms.turn, hands.faces())
    one.side = { x, z, far: Math.hypot(still.x - x, still.z - z), angle: faces + turnBetween(faces, Math.atan2(still.x - x, still.z - z)), turn: asSeen(faces + half, still.turn) }
    if (slow) {
      const { angle, far } = one.side, near = Math.hypot(held.x - x, held.z - z), turns = Math.abs(angle - faces) + Math.abs(faces - arms.turn) / 2
      one.lasts = Math.max(lasts, (LONGER * Math.hypot((turns * (far + near)) / 2, far - near, held.y - still.y)) / FASTEST)
    }
  }
  // `here`: quanto è già, o ancora, nelle mani. A terra scende dopo esserci andato sopra, e da terra prima si alza
  const { side } = one, gone = slow ? smooth(part) : part, here = where === 'arms' ? gone : 1 - gone
  const mix = (a: number, b: number): number => a + (b - a) * here
  const ahead = arms.turn + turnBetween(arms.turn, Math.atan2(held.x - x, held.z - z)), angle = mix(side.angle, ahead), far = mix(side.far, Math.hypot(held.x - x, held.z - z))
  const high = ARC * Math.hypot(held.x - still.x, held.z - still.z) * Math.sin(Math.PI * part), spin = where === 'arms' ? turned : 1 - turned
  return { x: mix(side.x, x) + Math.sin(angle) * far, y: mix(still.y, held.y) + high, z: mix(side.z, z) + Math.cos(angle) * far, turn: side.turn + (held.turn - side.turn) * spin, scale: mix(still.scale, held.scale) }
}
/** Mette un collo dove si vede adesso. */
function place(one: Crate, time: number, hands: Hands): void { Object.assign(one.loose, shownAt(one, time, hands)) }
function shownAt(one: Crate, time: number, hands: Hands): Spot {
  const to = aim(one, time, hands)
  if (one.was) {
    const old = shownAt(one.was, time, hands)
    one.gap = { x: old.x - to.x, y: old.y - to.y, z: old.z - to.z, turn: asSeen(0, old.turn - to.turn), scale: old.scale - to.scale, since: one.since }
    one.was = undefined
  }
  const { gap } = one, left = gap ? 1 - smooth((time - gap.since) / CHANGES) : 0
  if (!gap || left === 0) { one.gap = undefined; return to }
  return { x: to.x + gap.x * left, y: to.y + gap.y * left, z: to.z + gap.z * left, turn: to.turn + gap.turn * left, scale: to.scale + gap.scale * left }
}
