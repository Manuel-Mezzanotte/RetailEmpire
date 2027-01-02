// Il carrello di chi compra (docs/tecnica/negozio-3d.md, 7.5). Non è un pezzo di chi lo spinge: ha un posto suo e un verso suo, così resta
// dov'è quando il cliente si volta verso uno scaffale. Davanti o dietro lo dicono le regole; qui si decide come ci arriva, senza salti e senza
// passare attraverso un arredo. Calcolo puro.
import { turnBetween } from './motion'

/** Il carrello visto da chi lo spinge, in metri: dove comincia il manico, dove finisce la vasca, e metà della sua larghezza (modelli.md, 8.2). */
const NEAR = 0.333, FAR = 1.142
export const WIDE = 0.29
/** Quanto è lungo; e quanto è lontano il suo mezzo da chi lo spinge. */
export const LONG = FAR - NEAR
export const MIDDLE = (NEAR + FAR) / 2
/** L'altezza a cui finisce la spesa nella vasca, in metri. */
export const BASIN = 0.45
/** Chi se lo tira dietro lo tiene un po' più lontano: camminando i talloni vanno indietro di 31 centimetri. */
const BEHIND = 0.45
/** Il carrello va verso il punto della strada tanti metri più avanti, in linea d'aria: così la curva la fa prima lui. */
export const ROAD_AHEAD = 0.85
/** Quanto gira in fretta, in radianti al secondo: spinto, e quando da dietro torna davanti. E in quanto si raddrizza, in secondi. */
const TURNS = 4.5, SWINGS = 3.5, SETTLES = 0.1
/** Chi lo riprende se lo tira vicino, o se lo allontana, non più svelto di così, in metri al secondo. */
const REACHES = 1.2
/**
 * Girarlo di più, in radianti, vuol dire portarlo intorno a sé: si fa solo se da quella parte c'è posto. Uno tirato, in curva, resta indietro di
 * più, ed è giusto così.
 */
const AROUND = 0.9, TRAILS = 2.2
/** Se girandolo sta per toccare uno della famiglia rallenta a tanto, in radianti al secondo, e gli dà il tempo di togliersi: al massimo tanti secondi. */
const GIVES_WAY = 0.8, PATIENT = 0.35
/** Fin dove si guarda chi ha davanti girando, in radianti; e quanto è largo uno di loro, in metri. */
const NEXT = 0.5, BODY = 0.2
/** Intorno a sé non lo si gira mai per più di così, in radianti: di più è una piroetta, e piuttosto sfiora qualcosa. */
const MOST_ROUND = Math.PI * 1.15
/** Chi spinge verso un arredo o un muro volta il carrello da una parte, di tanto alla volta e fino a tanto, in radianti. */
const STEERS = 0.25, MOST_STEPS = 12
/** Chi volta di meno di un quarto di giro non se lo tira dietro per uno spigolo sfiorato: tante volte, ogni venti gradi. */
const GRAZES = 2
/** Dove si guarda se c'è posto, in metri da chi lo porta: l'ultimo punto è un po' oltre la punta. */
const PARTS = [NEAR + 0.2, MIDDLE, FAR + 0.1]
/** Le mani stanno sul manico se è girato come chi lo spinge, e se ce l'ha proprio davanti. */
const STRAIGHT = 0.3, AT_HAND = 0.1

/** Dove va chi lo porta, adesso. `way`: da che parte sta la sua strada, un po' più avanti. `side`: da che parte volterà, se dall'altra non si passa. */
export interface Going { readonly x: number; readonly z: number; readonly way: number; readonly wants: 'ahead' | 'behind'; readonly side?: 1 | -1 | 0; /** Dove sono quelli della sua famiglia. */ readonly company?: readonly Spot[] }
interface Spot { readonly x: number; readonly z: number }
/** Si può passare da lì: non c'è un arredo né un muro. */
type Free = (x: number, z: number) => boolean
const limited = (value: number, most: number): number => Math.max(-most, Math.min(most, value))

export class Cart {
  /** Il mezzo del carrello, e da che parte guarda la vasca: il manico sta dalla parte opposta. */
  x: number
  z: number
  turn: number
  /** `pushed`: davanti, con le mani sopra. `pulled`: dietro, tirato per il capo più vicino. `round`: passa da davanti a dietro, o al contrario, girando intorno a chi lo porta. */
  state: 'pushed' | 'pulled' | 'round' = 'pushed'
  /** Il capo da cui lo si tira, 1 la punta della vasca e -1 il manico, e a che distanza lo si tiene. */
  private hook: 1 | -1 = -1
  private reach = 0
  /** Girandogli intorno, da che parte va e dove vuole arrivare. */
  private side: 1 | -1 = 1
  private goal: 'ahead' | 'behind' = 'ahead'
  /** Quanto gli manca da girare intorno a chi lo porta, in radianti e con il segno; 0 se non gli sta girando intorno. */
  sweep = 0
  /** Da quanto rallenta per uno della famiglia, in secondi. */
  private waited = 0
  /** Dove stava andando chi lo porta, finché camminava. */
  private going: Pick<Going, 'way' | 'wants' | 'company'>
  /** Dov'era chi lo porta un fotogramma fa: ciò che sta davanti si muove con lui. */
  private wasX: number
  private wasZ: number

  /** Chi lo prende se lo trova davanti; chi c'è già all'apertura, dove dicono le regole. `size`: è grande come chi lo spinge, così le mani stanno sul manico. */
  constructor(x: number, z: number, yaw: number, readonly size = 1, wants: 'ahead' | 'behind' = 'ahead') {
    const pulled = wants === 'behind', far = (pulled ? BEHIND + LONG / 2 : MIDDLE) * size
    this.turn = pulled ? yaw + Math.PI : yaw
    this.x = x + Math.sin(this.turn) * far
    this.z = z + Math.cos(this.turn) * far
    this.wasX = x
    this.wasZ = z
    this.going = { way: yaw, wants }
    if (pulled) this.state = 'pulled'
  }

  /** Sta fermo nel suo posto della fila, mentre chi è lì lo prende o lo lascia. Chi riparte se lo tira fuori per il manico. */
  parks(at: { readonly x: number; readonly z: number; readonly turn: number }, x: number, z: number): void {
    this.x = at.x
    this.z = at.z
    this.turn = at.turn
    this.wasX = x
    this.wasZ = z
    this.sweep = 0
    this.hitch(x, z, -1)
  }
  /** Lo tira fuori dalla fila, o ce lo rimette, con le mani sul manico: sta lì, e chi riparte lo sta già spingendo. */
  holds(at: { readonly x: number; readonly z: number; readonly turn: number }, x: number, z: number): void {
    this.parks(at, x, z)
    this.state = 'pushed'
    this.going = { way: this.from(x, z)[0], wants: 'ahead' }
  }
  /** Da che parte sta il suo mezzo, visto da chi è lì; e quanto è lontano. */
  from(x: number, z: number): readonly [angle: number, far: number] { return [Math.atan2(this.x - x, this.z - z), Math.hypot(this.x - x, this.z - z)] }
  /** Chi sta lì, girato così, ha le mani sul manico. */
  inHands(x: number, z: number, yaw: number): boolean {
    const [angle, far] = this.from(x, z)
    return this.state !== 'pulled' && Math.abs(far - MIDDLE * this.size) < AT_HAND && Math.abs(turnBetween(angle, yaw)) < STRAIGHT
  }

  /**
   * Un fotogramma di chi si ferma: il carrello resta dov'è. Solo se intanto gli si vede fare l'ultimo passo (`glides`), o se gli stava girando
   * intorno, finisce quello che faceva. E se tocca qualcosa, o chi lo porta ci è finito dentro con un passo, si sposta di quanto basta: il
   * secondo posto è quello del suo corpo durante il gesto. `free` conta anche le persone lì accanto: se così non c'è posto da nessuna parte,
   * resta `least`, cioè arredi e muri. Meglio toccare una persona che un mobile.
   */
  rests([wasX, wasZ]: readonly [x: number, z: number], [x, z]: readonly [x: number, z: number], glides: boolean, seconds: number, free: Free, least = free): void {
    if (this.state === 'round' || (this.state === 'pushed' && glides)) return this.goes({ x: wasX, z: wasZ, ...this.going }, seconds, free)
    this.sweep = 0
    this.wasX = wasX
    this.wasZ = wasZ
    const [angle, far] = this.from(x, z), alone = this.open(x, z, angle, angle, free)
    const off = turnBetween(angle, this.fits(x, z, alone, free) ? alone : this.open(x, z, angle, angle, least))
    if (off || this.near(x, z) < NEAR - 0.05) this.lead(x, z, angle, far, off, seconds)
    if (this.state === 'pulled') this.hitch(x, z)
  }
  /** Un fotogramma di chi cammina portandoselo. */
  goes({ x, z, way, wants, side = 0, company = [] }: Going, seconds: number, free: Free): void {
    if (this.state !== 'pulled') { this.x += x - this.wasX; this.z += z - this.wasZ }
    this.wasX = x
    this.wasZ = z
    this.going = { way, wants, company }
    const [angle, far] = this.from(x, z), ahead = wants === 'ahead'
    const off = turnBetween(angle, ahead ? this.open(x, z, way, angle, free, side) : way + Math.PI), lags = this.state === 'pulled' && !ahead ? TRAILS : AROUND
    if (Math.abs(off) < lags) {
      if (ahead) this.state = 'pushed'
      else if (this.state !== 'pulled') this.hitch(x, z)
    } else if (this.state !== 'round' || this.goal !== wants) {
      // si gira dalla parte corta: dall'altra solo se è lunga quasi uguale. Se non c'è posto lo si tira, o gli si passa accanto
      const ways = [off, off - Math.sign(off) * Math.PI * 2].filter((turns) => Math.abs(turns) < MOST_ROUND && this.clear(x, z, angle, turns, free, Math.abs(turns) < Math.PI / 2 ? GRAZES : 0))
      const by = ways.find((turns) => !company.some((one) => this.meets(one, x, z, angle, turns))) ?? ways.at(0)
      if (by !== undefined) { this.state = 'round'; this.waited = 0; this.goal = wants; this.side = by < 0 ? -1 : 1 } else if (this.state !== 'pulled') this.hitch(x, z)
    }
    this.sweep = this.state !== 'round' ? 0 : Math.sign(off) === this.side ? off : off + this.side * Math.PI * 2
    if (this.state === 'pulled') { this.follow(x, z, seconds); return }
    const waits = this.sweep !== 0 && this.waited < PATIENT && company.some((one) => this.meets(one, x, z, angle, this.side * Math.min(NEXT, Math.abs(this.sweep))))
    if (waits) this.waited += seconds
    this.lead(x, z, angle, far, off, seconds, waits ? GIVES_WAY : SWINGS)
  }
  /** Girandolo di tanto intorno a chi lo porta passa addosso a quella persona. */
  private meets(one: Spot, x: number, z: number, angle: number, by: number): boolean {
    const far = Math.hypot(one.x - x, one.z - z), wide = Math.asin(Math.min(1, (WIDE * this.size + BODY) / Math.max(far, 0.01))), turned = turnBetween(angle, Math.atan2(one.x - x, one.z - z)) * Math.sign(by)
    return far < FAR * this.size + BODY && (turned < -wide ? turned + Math.PI * 2 : turned) < Math.abs(by) + wide
  }

  /** La direzione più vicina alla strada in cui la punta non finisce in un arredo; fra due uguali, `side`, o quella verso cui è già girato. */
  private open(x: number, z: number, way: number, angle: number, free: Free, side = 0): number {
    const lean = side || (turnBetween(way, angle) < 0 ? -1 : 1)
    for (let i = 0; i <= MOST_STEPS; i++) for (const to of i ? [lean, -lean] : [1]) if (this.fits(x, z, way + STEERS * i * to, free)) return way + STEERS * i * to
    return way
  }
  /** Girato così intorno a lui non tocca niente, dal manico a un po' oltre la punta. */
  private fits(x: number, z: number, angle: number, free: Free): boolean {
    return PARTS.every((part) => free(x + Math.sin(angle) * part * this.size, z + Math.cos(angle) * part * this.size))
  }
  /** Quanto è lontano il suo bordo da chi sta lì. */
  private near(x: number, z: number): number {
    const sin = Math.sin(this.turn), cos = Math.cos(this.turn), along = Math.abs((this.x - x) * sin + (this.z - z) * cos), aside = Math.abs((this.x - x) * cos - (this.z - z) * sin)
    return Math.hypot(Math.max(0, along - (LONG / 2) * this.size), Math.max(0, aside - WIDE * this.size))
  }
  /** Girandolo di tanto non tocca niente, o solo per `grazes` volte prima di arrivare dove c'è posto: si guarda la sua punta, ogni venti gradi. */
  private clear(x: number, z: number, angle: number, by: number, free: Free, grazes: number): boolean {
    const steps = Math.ceil(Math.abs(by) / 0.35)
    const fit = Array.from({ length: steps }, (_, i) => this.fits(x, z, angle + (by * (i + 1)) / steps, free))
    return fit[steps - 1] && fit.filter((one) => !one).length <= grazes
  }
  /** Uno dei suoi capi, e quanto è lontano da chi sta lì. */
  private end(which: 1 | -1, x: number, z: number): readonly [endX: number, endZ: number, far: number] {
    const half = (LONG * this.size * which) / 2, endX = this.x + Math.sin(this.turn) * half, endZ = this.z + Math.cos(this.turn) * half
    return [endX, endZ, Math.hypot(endX - x, endZ - z)]
  }
  /** Da adesso lo si tira: se non si dice altro, dal capo più vicino. */
  private hitch(x: number, z: number, hook: 1 | -1 = this.end(1, x, z)[2] < this.end(-1, x, z)[2] ? 1 : -1): void {
    this.state = 'pulled'
    this.hook = hook
    this.reach = this.end(this.hook, x, z)[2]
  }
  /** Lo si tira: il capo più vicino segue chi cammina, e l'altro gli va dietro come un rimorchio. Finché è più vicino del braccio, resta fermo. */
  private follow(x: number, z: number, seconds: number): void {
    const keeps = BEHIND * this.size
    if (this.end(this.hook, x, z)[2] < keeps) this.hitch(x, z)
    const [endX, endZ, far] = this.end(this.hook, x, z)
    this.reach = Math.max(keeps, Math.min(this.reach - REACHES * seconds, far))
    if (far <= this.reach) return
    const [otherX, otherZ] = this.end(this.hook === 1 ? -1 : 1, x, z), nearX = x + ((endX - x) * this.reach) / far, nearZ = z + ((endZ - z) * this.reach) / far
    const long = Math.hypot(otherX - nearX, otherZ - nearZ), toX = (otherX - nearX) / long, toZ = (otherZ - nearZ) / long
    this.x = nearX + (toX * LONG * this.size) / 2
    this.z = nearZ + (toZ * LONG * this.size) / 2
    this.turn = Math.atan2(-toX * this.hook, -toZ * this.hook)
  }
  /** Lo si spinge: sta alla sua distanza, e gira verso la strada. */
  private lead(x: number, z: number, angle: number, far: number, off: number, seconds: number, pace = SWINGS): void {
    const near = 1 - Math.exp(-seconds / SETTLES), swings = this.state === 'round'
    // girandogli intorno va sempre dalla stessa parte, anche quando è proprio dall'altra
    const by = swings && Math.sign(off) !== this.side ? off + this.side * Math.PI * 2 : off
    const most = (swings ? pace : TURNS) * seconds, at = angle + limited(by * near, most), out = far + limited((MIDDLE * this.size - far) * near, REACHES * seconds)
    // chi lo spinge dalla parte della vasca continua così: non si gira su se stesso
    const faces = Math.abs(turnBetween(this.turn, at)) > Math.PI / 2 ? at + Math.PI : at
    this.x = x + Math.sin(at) * out
    this.z = z + Math.cos(at) * out
    this.turn += limited(turnBetween(this.turn, faces) * near * 2, most * 1.5)
  }
}
