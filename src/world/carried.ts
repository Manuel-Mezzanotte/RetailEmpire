// Ciò che una persona ha con sé (AS-89, AS-90, decisione 64; docs/tecnica/negozio-3d.md, 4.2 e 7.5). Un pezzo appena preso lascia il
// ripiano, segue la mano per un attimo e sparisce nell'inventario del cliente, che si legge cliccandolo. Il collo di chi rifornisce passa
// fra le sue braccia quando le mani lo toccano, e resta lì, o a terra mentre fa altro; un pezzo ne esce, passa per la mano e arriva sul
// ripiano, o il contrario. Se sono due stanno uno sopra l'altro, sopra quello che poserà per primo; a terra uno accanto all'altro. Chi ha
// pagato ha la busta. Calcolo puro: dove sono le mani lo dice chi muove la persona.
import { getGoods } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { Holding } from '../shared/frame'
import type { Goods, Loose } from './goods'
import { turnBetween } from './motion'

/** Un pezzo appena preso raggiunge la mano, la segue e sparisce: quanto dura ogni parte, in secondi. Con meno tempo fa tutto più in fretta. */
const REACHES = 0.18, FOLLOWS = 0.22, VANISHES = 0.2
/** Se poi va nel collo, nella mano ci passa appena. In quanto va dalla mano al ripiano quando lo si posa. E quant'è piccolo dentro il collo. */
const TO_CRATE = { reaches: 0.1, follows: 0.08 } as const, PLACES = 0.15, INSIDE = 0.5
/**
 * In quanto un collo compare a terra, o vuoto ci sparisce; in quanto passa dalle braccia a terra, girando intorno a chi lo porta, e un po' di
 * più al contrario, perché intanto lui si gira e riparte;
 * e in quanto passa fra le braccia e il suo posto, quando le mani lo toccano. In secondi.
 */
const APPEARS = 0.25, SETS_DOWN = 0.35, PICKS_UP = 0.45
export const HANDS_OVER = 0.12
/** Se il suo posto è lontano ci mette di più: non va mai più svelto di così, in metri al secondo. Strada facendo si alza un po'. */
const FASTEST = 5, ARC = 0.2
/** Fra le braccia si raddrizza con calma, in tanti secondi. */
const TURNS = 0.4
/** Quello di sopra sale e scende quando sotto ne arriva o ne va via uno: in metri al secondo. */
const RISES = 2.5
/** Due colli a terra più vicini di così, in metri, si toccano: il più grande è profondo e alto 38 centimetri. */
const TOUCHING = 0.37

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number }
/** Un collo sta fra le due braccia, che si muovono, o fermo in un posto. */
export type Where = 'arms' | Spot
/**
 * Le mani di una persona, adesso: dove sta il collo fra le braccia, e dove un pezzo tenuto nella destra. E lei: dove si è fermata, e dove si
 * vede il corpo, che davanti a un'anta fa un passo di lato.
 */
export interface Hands { crate(): Spot; piece(product: CatalogId): Spot; stands(): readonly [x: number, z: number]; body(): readonly [x: number, z: number] }

/**
 * `round`: fra le braccia è girato dall'altra parte. Una scatola è uguale davanti e dietro: si tiene come la si trova, senza farla girare.
 * `up`: quanto sta sopra le mani, perché sotto ce n'è un altro; `null`, non si sa ancora. `units`: quanti pezzi ci sono dentro, per sapere
 * se ce ne stanno altri; quello che c'era già conta come pieno.
 */
interface Crate { loose: Loose; where: Where; from: Where; since: number; lasts: number; round: boolean; up: number | null; units: number }
/**
 * Un pezzo che passa per la mano: da un posto sul ripiano, o dal collo; e poi in un altro posto, nel collo, o in nessuno, perché sparisce.
 * `turn`: resta sempre girato come sul ripiano. Gli istanti: quando parte, da quando segue la mano, quando la lascia e quando arriva.
 */
interface Piece {
  readonly loose: Loose; readonly from: Spot | 'crate'; readonly to: Spot | 'crate' | null; readonly turn: number
  readonly since: number; readonly held: number; readonly leaves: number; readonly arrives: number
}

/** Quanto ci mette un collo a passare fra due posti fermi, o quasi. */
export const passing = (from: Spot, to: Spot): number => Math.max(HANDS_OVER, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / FASTEST)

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
  private paid = false
  /** Quanti pezzi si vedono nel collo che serve, quando è a terra, aperto. `null`: lo ha solo appoggiato, e resta chiuso. */
  inside: number | null = null
  /** L'istante che si è appena disegnato. */
  private drawn = 0

  constructor(private readonly goods: Pick<Goods, 'carry' | 'drop' | 'crateHigh'>) {}

  /** Ha pagato: porta la busta. */
  get bag(): boolean { return this.paid }
  /** Ha un collo fra le braccia: cammina tenendolo davanti. */
  get loaded(): boolean { return this.crates.some(({ where }) => where === 'arms') }

  /** Ciò che dicono le regole. Di ciò che un cliente ha preso (`units`) non si disegna niente. */
  hold(holds: Holding | null, time: number): void {
    const { laid } = this, rest = [...this.crates]
    this.paid = holds?.what === 'bag'
    this.crates = (holds?.what === 'crate' ? holds.products ?? [] : []).map((product): Crate => {
      const nth = rest.findIndex(({ loose }) => loose.product === product)
      if (nth >= 0) return rest.splice(nth, 1)[0]
      const back = laid?.product === product && time < laid.by + APPEARS * 4 ? laid.at : null
      return { loose: this.loose(product, true), where: 'arms', from: back ?? 'arms', since: time, lasts: back ? APPEARS : 0, round: false, up: null, units: getGoods(product).crate }
    })
    this.laid = null
    for (const one of rest) {
      if (one === this.used) this.used = null
      // a terra è rimasto vuoto: si rimpicciolisce e sparisce
      if (one.where !== 'arms') this.passing = [...this.passing, { ...one, from: one.where, where: { ...one.where, scale: 0 }, since: time, lasts: APPEARS }]
      else this.goods.drop(one.loose)
    }
  }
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
      Object.assign(one, { where, from: one.where, since: time, lasts: down ? SETS_DOWN : PICKS_UP } satisfies Partial<Crate>)
    }
  }
  /** Il primo di quei posti dove non c'è già un suo collo. */
  private freeOf(places: readonly Spot[]): Spot { return places.find(({ x, y, z }) => !this.crates.some(({ where }) => where !== 'arms' && Math.hypot(where.x - x, where.y - y, where.z - z) < TOUCHING)) ?? places[0] }
  /** In quale suo collo ci stanno ancora tanti pezzi di quel prodotto. */
  private roomFor(product: CatalogId, units: number): Crate | undefined { return this.crates.find((one) => one.loose.product === product && one.units + units <= getGoods(product).crate) }
  /** Le mani hanno toccato un collo che stava lì, all'istante `since`: da adesso ce l'ha lui. Se ci stanno, i pezzi finiscono in quello che ha già. */
  lift(product: CatalogId, units: number, from: Spot, since: number, hands: Hands): void {
    const arms = hands.crate(), into = this.roomFor(product, units)
    const one: Crate = { loose: this.loose(product, true), where: 'arms', from, since, lasts: passing(from, arms), round: Math.abs(turnBetween(arms.turn, from.turn)) > Math.PI / 2, up: 0, units }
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
  /** Le mani lasciano un collo in quel posto, dove arriva all'istante `by`. `all`: era l'ultimo del gesto, e fra le braccia non c'è più. */
  lay(product: CatalogId, to: Spot, by: number, all: boolean, hands: Hands): void {
    const lasts = passing(hands.crate(), to), same = all ? this.crates.find(({ loose }) => loose.product === product) : undefined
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
  /** Ciò che si stava muovendo non si vede più: il gesto si è interrotto, e ogni cosa è di nuovo dove dicono le regole. */
  giveBack(holds: Holding | null, time: number): void {
    for (const { loose } of [...this.pieces, ...this.passing]) this.goods.drop(loose)
    this.pieces = []
    this.passing = []
    this.laid = null
    this.hold(holds, time)
  }

  /** Mette ogni cosa al suo posto di adesso. */
  update(time: number, hands: Hands): void {
    const rises = Math.max(0, time - this.drawn) * RISES
    this.drawn = time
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
    const hand = hands.piece(loose.product), out = time > leaves, other = out ? to : from, box = (this.used ?? this.crates.at(0))?.loose
    // dentro il collo; se il collo non c'è più, si resta nella mano
    const there: Spot = other === 'crate' ? (box ? { x: box.x, y: box.y, z: box.z, turn, scale: hand.scale * INSIDE } : hand) : other ?? { ...hand, scale: 0 }
    const part = Math.max(0, Math.min(1, out ? (time - leaves) / (arrives - leaves) : (time - since) / Math.max(held - since, 1e-6)))
    move(loose, out ? hand : there, out ? there : hand, part)
    // fra il collo e la mano fa un arco, e gira intorno a chi lavora
    if (other === 'crate' && part < 1) bend(loose, out ? hand : there, out ? there : hand, part, hands.body())
    loose.turn = turn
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
/**
 * Di quanto si scosta dalla strada dritta un collo che passa di fianco a chi lo porta: gli gira intorno, lontano almeno quanto quando lo ha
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
/** Un collo adesso: fermo dove sta, o mentre ci va. */
function place({ loose, where, from, since, lasts, round, up }: Crate, time: number, hands: Hands): void {
  const arms = hands.crate(), held: Spot = { ...arms, y: arms.y + (up ?? 0) * arms.scale, turn: round ? arms.turn + Math.PI : arms.turn }, at = (one: Where): Spot => (one === 'arms' ? held : one)
  const after = (long: number): number => (lasts > 0 ? Math.min(1, Math.max(0, (time - since) / long)) : 1), part = after(lasts), turned = after(where === 'arms' ? Math.max(lasts, TURNS) : lasts)
  const to = at(where), start = turned < 1 ? at(from) : to
  move(loose, start, to, part)
  if (part < 1) bend(loose, start, to, part, hands.stands())
  // mezzo giro non si vede: si prende la strada più corta fra le due
  const turn = turnBetween(start.turn, to.turn), short = Math.abs(turn) > Math.PI / 2 ? turn - Math.sign(turn) * Math.PI : turn
  loose.turn = turned < 1 ? start.turn + short * turned : to.turn
}
