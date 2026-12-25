// Ciò che una persona ha con sé (AS-89, AS-90, decisione 64; docs/tecnica/negozio-3d.md, 4.2). Un pezzo appena preso lascia il ripiano,
// segue la mano per un attimo e sparisce nell'inventario del cliente, che si legge cliccandolo. Il collo di chi rifornisce resta fra le
// braccia, o a terra mentre fa altro. Chi ha pagato ha la busta. Calcolo puro: dove sono le mani lo dice chi muove la persona.
import type { CatalogId } from '../shared/basics'
import type { Holding } from '../shared/frame'
import type { Goods, Loose } from './goods'

/** Un pezzo appena preso raggiunge la mano, la segue e sparisce: quanto dura ogni parte, in secondi. Con meno tempo fa tutto più in fretta. */
const REACHES = 0.18, FOLLOWS = 0.22, VANISHES = 0.2
/** Il collo passa in tanto dalle braccia a terra, e viceversa. */
const PASSES = 0.25

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number }
/** Il collo sta fra le due braccia, o a terra accanto a sé. */
export type Where = 'arms' | 'floor'
/** Le mani di una persona, adesso: dove sta il collo, e dove un pezzo tenuto nella destra. */
export interface Hands { crate(where: Where): Spot; piece(product: CatalogId): Spot }

interface Crate { readonly loose: Loose; readonly where: Where; readonly from: Where; readonly since: number }
interface Taken { readonly loose: Loose; readonly from: Spot; readonly since: number; readonly haste: number }

export class Carried {
  private crate: Crate | null = null
  private taken: readonly Taken[] = []
  private paid = false

  constructor(private readonly goods: Pick<Goods, 'carry' | 'drop'>) {}

  /** Ha pagato: porta la busta. */
  get bag(): boolean { return this.paid }
  /** Ha il collo fra le braccia: cammina tenendolo davanti. */
  get loaded(): boolean { return this.crate?.where === 'arms' }

  /** Ciò che dicono le regole. Di ciò che un cliente ha preso (`units`) non si disegna niente. */
  hold(holds: Holding | null, time: number): void {
    const product = holds?.what === 'crate' ? holds.products?.[0] : undefined
    this.paid = holds?.what === 'bag'
    if (this.crate?.loose.product === product) return
    if (this.crate) this.goods.drop(this.crate.loose)
    this.crate = product ? { loose: this.loose(product, true), where: 'arms', from: 'arms', since: time } : null
  }
  /** Sposta il collo, se ne ha uno. */
  put(where: Where, time: number): void {
    if (this.crate && this.crate.where !== where) this.crate = { loose: this.crate.loose, where, from: this.crate.where, since: time }
  }
  /** La mano ha toccato un pezzo che stava lì, all'istante `since`. Il gesto finisce a `by`: il pezzo sparisce prima che la persona riparta. */
  take(product: CatalogId, from: Spot, since: number, by: number): void {
    if (by <= since) return
    const haste = Math.max(1, (REACHES + FOLLOWS + VANISHES) / (by - since))
    this.taken = [...this.taken, { loose: this.loose(product, false), from, since, haste }]
  }
  /** I pezzi che seguono la mano non si vedono più: il gesto si è interrotto, e sono di nuovo sul ripiano. */
  giveBack(): void {
    for (const { loose } of this.taken) this.goods.drop(loose)
    this.taken = []
  }

  /** Mette ogni cosa al suo posto di adesso. */
  update(time: number, hands: Hands): void {
    if (this.crate) {
      const { loose, where, from, since } = this.crate, to = hands.crate(where), part = Math.min(1, (time - since) / PASSES)
      move(loose, part < 1 ? hands.crate(from) : to, to, part)
    }
    if (!this.taken.length) return
    this.taken = this.taken.filter(({ loose, from, since, haste }) => {
      const passed = (time - since) * haste, left = 1 - Math.max(0, passed - REACHES - FOLLOWS) / VANISHES
      if (left <= 0) { this.goods.drop(loose); return false }
      move(loose, from, hands.piece(loose.product), Math.min(1, passed / REACHES))
      loose.scale *= left
      return true
    })
  }
  /** La persona non c'è più. */
  drop(): void {
    this.giveBack()
    if (this.crate) this.goods.drop(this.crate.loose)
    this.crate = null
  }

  private loose(product: CatalogId, crate: boolean): Loose { return this.goods.carry({ product, crate, x: 0, y: 0, z: 0, turn: 0, scale: 0 }) }
}

/** Mette una cosa fra due posti: `part` va da 0 a 1. Gira subito come nel secondo. */
function move(loose: Loose, from: Spot, to: Spot, part: number): void {
  const mix = (a: number, b: number): number => a + (b - a) * part
  loose.x = mix(from.x, to.x); loose.y = mix(from.y, to.y); loose.z = mix(from.z, to.z); loose.scale = mix(from.scale, to.scale)
  loose.turn = to.turn
}
