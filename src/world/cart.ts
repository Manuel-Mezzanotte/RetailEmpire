// Il carrello di chi compra (docs/tecnica/negozio-3d.md, 7.5). Non è un pezzo di chi lo spinge: ha un posto suo e un verso suo, così resta
// dov'è quando il cliente si volta verso uno scaffale. Davanti o dietro lo dicono le regole; qui si decide come ci arriva, senza salti e senza
// passare attraverso un arredo. Calcolo puro.
import { turnBetween } from './motion'

/** Il carrello visto da chi lo spinge, in metri: dove comincia il manico, dove finisce la vasca, e metà della sua larghezza (modelli.md, 8.2). */
const NEAR = 0.333, FAR = 1.142
export const WIDE = 0.29
/** Quanto è lungo; e quanto è lontano il suo mezzo da chi lo spinge. */
export const LONG = FAR - NEAR
const MIDDLE = (NEAR + FAR) / 2
/** L'altezza a cui finisce la spesa nella vasca, in metri. */
export const BASIN = 0.45
/** Chi se lo tira dietro lo tiene un po' più lontano: camminando i talloni vanno indietro di 31 centimetri. */
const BEHIND = 0.45
/** Il mezzo del carrello sta sulla strada che farà chi lo spinge, tanti metri più avanti in linea d'aria: così la curva la fa prima lui. */
export const ROAD_AHEAD = 0.85
/** Quanto gira in fretta, in radianti al secondo: spinto, e quando da dietro torna davanti. E in quanto si raddrizza nelle mani, in secondi. */
const TURNS = 4.5, SWINGS = 3.2, SETTLES = 0.1
/** E non va mai incontro a chi lo prende, o via da lui, più svelto di così, in metri al secondo. */
const FASTEST = 1.5
/** Girarlo di più, in radianti, vuol dire portarlo intorno a sé: si fa solo se da quella parte c'è posto. */
const AROUND = 0.9
/** Le mani stanno sul manico se è girato come chi lo spinge, e se ce l'ha proprio davanti. */
const STRAIGHT = 0.3, AT_HAND = 0.1

/** Dove va chi lo porta, adesso. `way`: da che parte sta la sua strada, un po' più avanti. */
export interface Going { readonly x: number; readonly z: number; readonly way: number; readonly wants: 'ahead' | 'behind' }
/** Si può passare da lì: non c'è un arredo né un muro. */
type Free = (x: number, z: number) => boolean

export class Cart {
  /** Il mezzo del carrello, e da che parte guarda la vasca: il manico sta dalla parte opposta. */
  x: number
  z: number
  turn: number
  /**
   * `pushed`: davanti, con le mani sopra. `pulled`: dietro, attaccato per il capo più vicino. `passed`: fermo dov'è, mentre chi lo portava gli
   * passa accanto per tirarselo dietro. `round`: da dietro sta tornando davanti, girandogli intorno.
   */
  state: 'pushed' | 'pulled' | 'passed' | 'round' = 'pushed'
  /** Da quale capo lo si tira: 1 la punta della vasca, -1 il manico. */
  private hook: 1 | -1 = -1
  /** Da che parte torna davanti. */
  private side: 1 | -1 = 1

  /** Chi lo prende se lo trova davanti; chi c'è già all'apertura, dove dicono le regole. `size`: è grande come chi lo spinge, così le mani stanno sul manico. */
  constructor(x: number, z: number, yaw: number, readonly size = 1, wants: 'ahead' | 'behind' = 'ahead') {
    const pulled = wants === 'behind', far = (pulled ? BEHIND + LONG / 2 : MIDDLE) * size
    this.turn = pulled ? yaw + Math.PI : yaw
    this.x = x + Math.sin(this.turn) * far
    this.z = z + Math.cos(this.turn) * far
    if (pulled) this.state = 'pulled'
  }

  /** Il capo del manico, o la punta della vasca. */
  end(which: 1 | -1): readonly [x: number, z: number] { const far = (LONG * this.size * which) / 2; return [this.x + Math.sin(this.turn) * far, this.z + Math.cos(this.turn) * far] }
  /** Da che parte sta il suo mezzo, visto da chi è lì; e quanto è lontano. */
  from(x: number, z: number): readonly [angle: number, far: number] { return [Math.atan2(this.x - x, this.z - z), Math.hypot(this.x - x, this.z - z)] }
  /** Chi sta lì, girato così, ha le mani sul manico. */
  inHands(x: number, z: number, yaw: number): boolean {
    const [angle, far] = this.from(x, z)
    return this.state === 'pushed' && Math.abs(far - MIDDLE * this.size) < AT_HAND && Math.abs(turnBetween(angle, yaw)) < STRAIGHT
  }

  /** Un fotogramma di chi cammina portandoselo. Chi sta fermo non lo tocca: resta dov'è. */
  goes({ x, z, way, wants }: Going, seconds: number, free: Free): void {
    const [angle] = this.from(x, z), off = turnBetween(angle, way)
    if (this.state === 'pushed' && (wants === 'behind' || (Math.abs(off) > AROUND && !this.clear(x, z, angle, off, free)))) this.leave(x, z, way)
    else if (this.state === 'pulled' && wants === 'ahead') this.comes(x, z, angle, off, free)
    else if (this.state === 'passed' && wants === 'ahead' && Math.abs(off) < AROUND) this.state = 'pushed'

    if (this.state === 'passed') this.letBy(x, z, way)
    else if (this.state === 'pulled') this.follow(x, z)
    else this.lead(x, z, way, seconds)
  }

  /** Non lo spinge più: se lo tira dietro dal capo che ha più vicino andando da quella parte. */
  private leave(x: number, z: number, way: number): void {
    const along = ([endX, endZ]: readonly [number, number]): number => (endX - x) * Math.sin(way) + (endZ - z) * Math.cos(way)
    this.hook = along(this.end(1)) > along(this.end(-1)) ? 1 : -1
    this.state = 'passed'
  }
  /** Gli passa accanto: quando è più in là del capo da tirare, lo prende. */
  private letBy(x: number, z: number, way: number): void {
    const [endX, endZ] = this.end(this.hook), beyond = (x - endX) * Math.sin(way) + (z - endZ) * Math.cos(way)
    if (beyond > 0 && Math.hypot(x - endX, z - endZ) >= BEHIND * this.size) { this.state = 'pulled'; this.follow(x, z) }
  }
  /** Lo si tira: il capo preso segue chi cammina, e l'altro gli va dietro. Come un rimorchio, non gira mai di scatto. */
  private follow(x: number, z: number): void {
    const [endX, endZ] = this.end(this.hook), far = Math.hypot(endX - x, endZ - z), keeps = BEHIND * this.size
    if (far <= keeps) return
    const [otherX, otherZ] = this.end(this.hook === 1 ? -1 : 1), nearX = x + ((endX - x) * keeps) / far, nearZ = z + ((endZ - z) * keeps) / far
    const long = Math.hypot(otherX - nearX, otherZ - nearZ), toX = (otherX - nearX) / long, toZ = (otherZ - nearZ) / long
    this.x = nearX + (toX * LONG * this.size) / 2
    this.z = nearZ + (toZ * LONG * this.size) / 2
    this.turn = Math.atan2(-toX * this.hook, -toZ * this.hook)
  }
  /** Da dietro torna davanti: subito se basta poco, se no girando intorno a chi lo porta, dalla parte dove c'è posto. Se non ce n'è, aspetta. */
  private comes(x: number, z: number, angle: number, off: number, free: Free): void {
    if (Math.abs(off) < AROUND || this.clear(x, z, angle, off, free)) this.side = off < 0 ? -1 : 1
    else if (this.clear(x, z, angle, off - Math.sign(off) * Math.PI * 2, free)) this.side = off < 0 ? 1 : -1
    else return
    this.state = Math.abs(off) < AROUND ? 'pushed' : 'round'
  }
  /** Girandolo di tanto non tocca niente: si guarda la sua punta, ogni venti gradi. */
  private clear(x: number, z: number, angle: number, by: number, free: Free): boolean {
    const steps = Math.ceil(Math.abs(by) / 0.35), far = FAR * this.size + 0.1
    return Array.from({ length: steps }, (_, i) => angle + (by * (i + 1)) / steps).every((at) => free(x + Math.sin(at) * far, z + Math.cos(at) * far))
  }
  /** Lo si spinge: sta alla sua distanza, e gira verso la strada. */
  private lead(x: number, z: number, way: number, seconds: number): void {
    const [angle, far] = this.from(x, z), near = 1 - Math.exp(-seconds / SETTLES)
    let by = turnBetween(angle, way)
    if (this.state === 'round') {
      // sempre dalla stessa parte, anche quando è proprio dietro
      if (Math.abs(by) < AROUND) this.state = 'pushed'
      else if (Math.sign(by) !== this.side) by += this.side * Math.PI * 2
    }
    const most = (this.state === 'round' ? SWINGS : TURNS) * seconds, at = angle + Math.max(-most, Math.min(most, by)), out = far + Math.max(-FASTEST * seconds, Math.min(FASTEST * seconds, (MIDDLE * this.size - far) * near))
    // chi lo spinge dalla parte della vasca continua così: non si gira su se stesso
    const faces = Math.abs(turnBetween(this.turn, angle)) > Math.PI / 2 ? at + Math.PI : at, turn = turnBetween(this.turn, faces), fastest = Math.max(most, Math.abs(turn) * near)
    this.x = x + Math.sin(at) * out
    this.z = z + Math.cos(at) * out
    this.turn += Math.max(-fastest, Math.min(fastest, turn))
  }
}
