// Ciò che una persona ha con sé (AS-89, AS-90, decisione 64; docs/tecnica/negozio-3d.md, 4.2 e 7.5). Un pezzo appena preso lascia il
// ripiano, segue la mano per un attimo e sparisce nell'inventario del cliente, che si legge cliccandolo. Il collo di chi rifornisce passa
// fra le sue braccia quando le mani lo toccano, e resta lì, o a terra mentre fa altro. Chi ha pagato ha la busta. Calcolo puro: dove sono
// le mani lo dice chi muove la persona.
import type { CatalogId } from '../shared/basics'
import type { Holding } from '../shared/frame'
import type { Goods, Loose } from './goods'
import { turnBetween } from './motion'

/** Un pezzo appena preso raggiunge la mano, la segue e sparisce: quanto dura ogni parte, in secondi. Con meno tempo fa tutto più in fretta. */
const REACHES = 0.18, FOLLOWS = 0.22, VANISHES = 0.2
/**
 * In quanto un collo compare a terra, o vuoto ci sparisce; in quanto passa dalle braccia a terra, e viceversa, girando intorno a chi lo porta;
 * e in quanto passa fra le braccia e il suo posto, quando le mani lo toccano. In secondi.
 */
const APPEARS = 0.25, SETS_DOWN = 0.35
export const HANDS_OVER = 0.12
/** Se il suo posto è lontano ci mette di più: non va mai più svelto di così, in metri al secondo. Strada facendo si alza un po'. */
const FASTEST = 5, ARC = 0.2
/** Fra le braccia si raddrizza con calma, in tanti secondi. */
const TURNS = 0.4

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number }
/** Un collo sta fra le due braccia, che si muovono, o fermo in un posto. */
export type Where = 'arms' | Spot
/** Le mani di una persona, adesso: dove sta il collo fra le braccia, e dove un pezzo tenuto nella destra. E dove sta lei. */
export interface Hands { crate(): Spot; piece(product: CatalogId): Spot; body(): readonly [x: number, z: number] }

/** `round`: fra le braccia è girato dall'altra parte. Una scatola è uguale davanti e dietro: si tiene come la si trova, senza farla girare. */
interface Crate { readonly loose: Loose; readonly where: Where; readonly from: Where; readonly since: number; readonly lasts: number; readonly round: boolean }
interface Taken { readonly loose: Loose; readonly from: Spot; readonly since: number; readonly haste: number }

/** Quanto ci mette un collo a passare fra due posti fermi, o quasi. */
export const passing = (from: Spot, to: Spot): number => Math.max(HANDS_OVER, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / FASTEST)

export class Carried {
  private crate: Crate | null = null
  /** I colli che vanno a un posto, e quando ci arrivano spariscono: lì si vede quello del ripiano. */
  private passing: readonly Crate[] = []
  private taken: readonly Taken[] = []
  /** Dove ha appena posato un collo, e quando: se le regole dicono che ha ancora della merce, lo riprende da lì. */
  private laid: { readonly at: Spot; readonly by: number } | null = null
  private paid = false

  constructor(private readonly goods: Pick<Goods, 'carry' | 'drop'>) {}

  /** Ha pagato: porta la busta. */
  get bag(): boolean { return this.paid }
  /** Ha un collo, fra le braccia o a terra lì accanto. */
  get product(): CatalogId | null { return this.crate?.loose.product ?? null }
  /** Ha il collo fra le braccia: cammina tenendolo davanti. */
  get loaded(): boolean { return this.crate?.where === 'arms' }

  /** Ciò che dicono le regole. Di ciò che un cliente ha preso (`units`) non si disegna niente. */
  hold(holds: Holding | null, time: number): void {
    const product = holds?.what === 'crate' ? holds.products?.[0] : undefined
    this.paid = holds?.what === 'bag'
    if (this.crate?.loose.product === product) return
    // a terra è rimasto vuoto: si rimpicciolisce e sparisce
    if (this.crate && !product && this.crate.where !== 'arms') this.passing = [...this.passing, { ...this.crate, from: this.crate.where, where: { ...this.crate.where, scale: 0 }, since: time, lasts: APPEARS }]
    else if (this.crate) this.goods.drop(this.crate.loose)
    const back = this.laid && time < this.laid.by + APPEARS * 4 ? this.laid.at : null
    this.crate = product ? { loose: this.loose(product, true), where: 'arms', from: back ?? 'arms', since: time, lasts: back ? APPEARS : 0, round: false } : null
    this.laid = null
  }
  /** Sposta il collo, se ne ha uno: a terra, o di nuovo fra le braccia. */
  put(where: Where, time: number): void {
    if (this.crate && (this.crate.where === 'arms') !== (where === 'arms')) this.crate = { ...this.crate, where, from: this.crate.where, since: time, lasts: SETS_DOWN }
  }
  /** Le mani hanno toccato un collo che stava lì, all'istante `since`: da adesso ce l'ha lui. Ne aveva già uno: quello nuovo ci finisce dentro. */
  lift(product: CatalogId, from: Spot, since: number, hands: Hands): void {
    const arms = hands.crate(), one: Crate = { loose: this.loose(product, true), where: 'arms', from, since, lasts: passing(from, arms), round: Math.abs(turnBetween(arms.turn, from.turn)) > Math.PI / 2 }
    if (this.crate) this.passing = [...this.passing, one]
    else this.crate = one
  }
  /** Apre un collo vuoto lì a terra, per metterci ciò che toglie da un ripiano: cresce in un attimo. Se ne ha già uno usa quello. */
  open(product: CatalogId, at: Spot, since: number): void {
    this.crate ??= { loose: this.loose(product, true), where: at, from: { ...at, scale: 0 }, since, lasts: APPEARS, round: false }
  }
  /** Le mani lasciano un collo in quel posto, dove arriva all'istante `by`. `all`: era l'ultimo, e fra le braccia non resta niente. */
  lay(product: CatalogId, to: Spot, by: number, all: boolean, hands: Hands): void {
    const lasts = passing(hands.crate(), to), same = all && this.crate?.loose.product === product ? this.crate : null
    this.passing = [...this.passing, { loose: same?.loose ?? this.loose(product, true), where: to, from: same?.where ?? 'arms', since: by - lasts, lasts, round: same?.round ?? false }]
    this.laid = { at: to, by }
    if (same) this.crate = null
  }
  /** La mano ha toccato un pezzo che stava lì, all'istante `since`. Il gesto finisce a `by`: il pezzo sparisce prima che la persona riparta. */
  take(product: CatalogId, from: Spot, since: number, by: number): void {
    if (by <= since) return
    const haste = Math.max(1, (REACHES + FOLLOWS + VANISHES) / (by - since))
    this.taken = [...this.taken, { loose: this.loose(product, false), from, since, haste }]
  }
  /** Ciò che si stava muovendo non si vede più: il gesto si è interrotto, e ogni cosa è di nuovo dove dicono le regole. */
  giveBack(holds: Holding | null, time: number): void {
    for (const { loose } of [...this.taken, ...this.passing]) this.goods.drop(loose)
    this.taken = []
    this.passing = []
    this.laid = null
    this.hold(holds, time)
  }

  /** Mette ogni cosa al suo posto di adesso. */
  update(time: number, hands: Hands): void {
    if (this.crate) place(this.crate, time, hands)
    if (this.passing.length) this.passing = this.passing.filter((one) => {
      if (time > one.since + one.lasts - 1e-6) { this.goods.drop(one.loose); return false }
      place(one, time, hands)
      return true
    })
    if (!this.taken.length) return
    this.taken = this.taken.filter(({ loose, from, since, haste }) => {
      const passed = (time - since) * haste, left = 1 - Math.max(0, passed - REACHES - FOLLOWS) / VANISHES
      if (left <= 0) { this.goods.drop(loose); return false }
      const to = hands.piece(loose.product)
      move(loose, from, to, Math.min(1, passed / REACHES))
      loose.turn = to.turn
      loose.scale *= left
      return true
    })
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
/** Un collo adesso: fermo dove sta, o mentre ci va. */
function place({ loose, where, from, since, lasts, round }: Crate, time: number, hands: Hands): void {
  const arms = hands.crate(), held: Spot = round ? { ...arms, turn: arms.turn + Math.PI } : arms, at = (one: Where): Spot => (one === 'arms' ? held : one)
  const after = (long: number): number => (lasts > 0 ? Math.min(1, Math.max(0, (time - since) / long)) : 1), part = after(lasts), turned = after(where === 'arms' ? Math.max(lasts, TURNS) : lasts)
  const to = at(where), start = turned < 1 ? at(from) : to
  move(loose, start, to, part)
  if (part < 1) {
    const [x, z] = around(start, to, part, hands.body())
    loose.x += x
    loose.z += z
    loose.y += ARC * Math.hypot(to.x - start.x, to.z - start.z) * Math.sin(Math.PI * part)
  }
  // mezzo giro non si vede: si prende la strada più corta fra le due
  const turn = turnBetween(start.turn, to.turn), short = Math.abs(turn) > Math.PI / 2 ? turn - Math.sign(turn) * Math.PI : turn
  loose.turn = turned < 1 ? start.turn + short * turned : to.turn
}
