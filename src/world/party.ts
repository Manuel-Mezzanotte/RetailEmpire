// Chi fa la spesa insieme (docs/tecnica/negozio-3d.md, 4.4): le regole muovono solo chi guida, gli altri gli vanno dietro. Calcolo puro.
// Mentre cammina ripercorrono la sua strada, un po' di lato; quando si ferma ognuno si sceglie un posto lì accanto.

/** A quanta strada da chi guida vanno, e di quanto di lato, in metri: il compagno, il primo figlio, il secondo. Ci si aggiunge ciò che perdono per strada. */
const BEHIND = [0.35, 0.7, 1.25] as const, BESIDE = 0.23
/** Chi si tira dietro il carrello lo ha fra sé e loro: tanti metri in più. */
const WITH_CART = 1
/** Accelerano, e frenano, in metri al secondo per secondo. */
const PUSHES = 12, BRAKES = 4
/** Quanto vanno più svelti di chi guida per raggiungerlo, e almeno quanto, in metri al secondo; oltre tanti metri corrono il doppio. */
const HURRY = 1.3, LEAST = 1.6, LOST = 4
/** Chi guida sta per fermarsi: da così lontano, in metri, ognuno va già verso il suo posto. */
const SOON = 1.3
/** Chi è sulla strada di chi guida, che riparte verso di lui, si fa da parte: fin dove si guarda, e a quanto dalla sua strada si va, in metri. */
const AHEAD = 1.5, ASIDE = 0.55
/** Così vicino al suo posto, e così piano, è arrivato. */
const THERE = 0.015, STILL = 0.3
/** Un passo della sua strada che si ricorda, in metri, e quanti. */
const EACH = 0.1, MOST = 96
/** Il fotogramma più lungo che si calcola in una volta, in secondi; e quello dopo cui si è semplicemente già lì. */
const FRAME = 0.05, SKIPS = 2
/**
 * I posti intorno a chi è fermo: quanto girati rispetto a dove guarda lui, in gradi, quanto lontani, in metri, e quanto piacciono poco. Davanti a
 * un ripiano si sta dietro di lui, per non coprirlo; in fila di fianco, perché dietro ci sono il carrello e chi viene dopo.
 */
type Place = readonly [turn: number, far: number, dislike: number]
const round = (places: readonly Place[]): readonly Place[] => places.flatMap(([turn, far, dislike]): Place[] => (turn % 180 ? [[turn, far, dislike], [-turn, far, dislike]] : [[turn, far, dislike]]))
const BY_SHELF = round([[140, 0.85, 0], [180, 0.9, 0.1], [110, 0.85, 0.15], [90, 0.8, 0.3], [150, 1.2, 0.35], [90, 1.15, 0.45], [180, 1.35, 0.5], [180, 0.6, 0.8], [90, 0.6, 0.8]])
const IN_LINE = round([[90, 0.7, 0], [70, 0.85, 0.1], [115, 0.85, 0.1], [90, 1.05, 0.3], [50, 1, 0.5], [135, 1, 0.5], [180, 0.7, 0.9]])
/** Due corpi più vicini di così si toccano; e quanto pesa, rispetto a fare qualche passo in più. */
const ROOM = 0.52, CROWDS = 12, WALKS = 0.25
/** Dove guarda chi aspetta: il punto che ha davanti chi guida, a tanti metri da lui. */
const LOOKS = 0.8

export interface Point { readonly x: number; readonly z: number }
/** Chi guida: dove lo si vede, e dove sta per fermarsi, se si sa, guardando da che parte. */
export interface Lead extends Point {
  readonly yaw: number
  readonly rests: (Point & { readonly yaw: number; /** In fila, o alla cassa. */ readonly line: boolean }) | null
  /** Si tira dietro il carrello. */
  readonly drags: boolean
}
/** Da un punto all'altro un corpo ci va dritto, senza toccare un muro o un arredo. */
export type Free = (from: Point, to: Point) => boolean
export interface Mate { x: number; z: number; speed: number; /** Dove guarda da fermo. */ yaw: number }

const far = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z)

/** La strada fatta da chi guida: un punto ogni dieci centimetri, e i più vecchi si perdono. */
class Trail {
  private readonly points = new Float64Array(MOST * 2)
  private first = 0
  private count = 0
  private head: Point = { x: 0, z: 0 }

  restart(at: Point): void { this.count = 0; this.head = { x: at.x, z: at.z }; this.keep(at) }
  goes(to: Point): void {
    this.head = { x: to.x, z: to.z }
    if (far(this.point(this.count - 1), to) >= EACH) this.keep(to)
  }
  private keep({ x, z }: Point): void {
    const at = (this.first + this.count) % MOST
    this.points[at * 2] = x
    this.points[at * 2 + 1] = z
    if (this.count < MOST) this.count++
    else this.first = (this.first + 1) % MOST
  }
  private point(i: number): Point { const at = ((this.first + i) % MOST) * 2; return { x: this.points[at], z: this.points[at + 1] } }
  /** Il punto di tanti metri fa, e da che parte andava; `null` se non ne ha ancora fatti tanti. */
  back(way: number): (Point & { readonly alongX: number; readonly alongZ: number }) | null {
    let from = this.head, left = way
    for (let i = this.count - 1; i >= 0; i--) {
      const to = this.point(i), long = far(from, to)
      if (long > 1e-6 && long >= left) {
        const part = left / long
        return { x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part, alongX: (from.x - to.x) / long, alongZ: (from.z - to.z) / long }
      }
      left -= long
      from = to
    }
    return null
  }
}

export class Party {
  readonly mates: readonly Mate[]
  private readonly trail = new Trail()
  private readonly velocity: { x: number; z: number }[]
  /** Dove va ognuno: il suo posto, o l'ultimo punto che seguiva. */
  private readonly goals: Point[]
  /** Dove si è fermato chi guida, se si sono già scelti un posto lì. */
  private rested: Point | null = null
  /** Il passo di chi guida, in metri al secondo, e dov'era. */
  private pace = LEAST
  private before: Point

  /** Compaiono già intorno a chi guida. `others`: dove stanno gli altri, persone e carrelli. */
  constructor(count: number, lead: Lead, private readonly free: Free, others: () => readonly Point[]) {
    this.before = { x: lead.x, z: lead.z }
    this.trail.restart(lead)
    this.goals = Array.from({ length: count }, () => ({ x: lead.x, z: lead.z }))
    this.velocity = this.goals.map(() => ({ x: 0, z: 0 }))
    this.mates = this.goals.map(() => ({ x: lead.x, z: lead.z, speed: 0, yaw: lead.yaw }))
    this.settle(lead.rests ?? { x: lead.x, z: lead.z, yaw: lead.yaw, line: false }, others())
    if (!lead.rests) this.rested = null
    this.arrive()
  }
  /** Dove stanno, o stanno per stare: chi si ferma lì vicino lascia il posto. */
  get places(): readonly Point[] { return this.goals }

  /** Un fotogramma. */
  update(lead: Lead, seconds: number, others: () => readonly Point[]): void {
    if (seconds <= 0) return
    const { rests } = lead, moved = far(lead, this.before)
    if (moved / seconds > 1) this.pace = moved / seconds
    const going: Point | null = moved / seconds > STILL ? { x: (lead.x - this.before.x) / moved, z: (lead.z - this.before.z) / moved } : null
    this.before = { x: lead.x, z: lead.z }
    if (!rests && this.rested) {
      // riparte: la sua strada comincia da qui, e chi lo segue non torna sui passi di prima
      this.rested = null
      this.trail.restart(lead)
    }
    this.trail.goes(lead)
    if (rests && far(lead, rests) < SOON && !(this.rested && far(this.rested, rests) < EACH)) this.settle(rests, others())
    if (seconds > SKIPS || moved > LOST) { if (!this.rested) this.settle({ x: lead.x, z: lead.z, yaw: lead.yaw, line: false }, others()); this.arrive(); return }
    this.mates.forEach((mate, i) => {
      if (!this.rested && !(going && this.dodge(lead, going, mate, i))) this.follow(lead, i)
      for (let left = seconds; left > 1e-9; left -= FRAME) this.step(mate, i, Math.min(FRAME, left))
      const { x, z } = rests ?? lead, yaw = rests?.yaw ?? lead.yaw
      mate.yaw = rests?.line ? yaw : Math.atan2(x + Math.sin(yaw) * LOOKS - mate.x, z + Math.cos(yaw) * LOOKS - mate.z)
    })
  }

  /** Tutti già al loro posto, fermi. */
  private arrive(): void {
    this.mates.forEach((mate, i) => { mate.x = this.goals[i].x; mate.z = this.goals[i].z; mate.speed = this.velocity[i].x = this.velocity[i].z = 0 })
  }
  private follow({ drags }: Lead, i: number): void {
    const at = this.trail.back(BEHIND[Math.min(i, BEHIND.length - 1)] + (drags ? WITH_CART : 0))
    if (!at) return
    const side = i % 2 ? -BESIDE : BESIDE, to = { x: at.x + at.alongZ * side, z: at.z - at.alongX * side }
    this.goals[i] = this.free(at, to) ? to : at
  }
  /** Chi guida sta andando addosso a lui: gli lascia la strada, dalla parte dove sta già o dall'altra se lì non c'è posto. */
  private dodge(lead: Lead, going: Point, mate: Mate, i: number): boolean {
    const dx = mate.x - lead.x, dz = mate.z - lead.z, ahead = dx * going.x + dz * going.z, side = dx * going.z - dz * going.x
    if (ahead < 0 || ahead > AHEAD || Math.abs(side) > ASIDE - 0.05) return false
    for (const way of side < 0 ? [-ASIDE, ASIDE] : [ASIDE, -ASIDE]) {
      const to = { x: lead.x + going.x * ahead + going.z * way, z: lead.z + going.z * ahead - going.x * way }
      if (!this.free(mate, to)) continue
      this.goals[i] = to
      return true
    }
    return false
  }
  /** Ognuno si sceglie un posto intorno a lui, uno alla volta. */
  private settle(rests: NonNullable<Lead['rests']>, others: readonly Point[]): void {
    this.rested = { x: rests.x, z: rests.z }
    const taken = [...others, rests]
    this.mates.forEach((mate, i) => {
      let best: Point | null = null, least = Infinity
      for (const [turn, away, dislike] of rests.line ? IN_LINE : BY_SHELF) {
        const angle = rests.yaw + (turn * Math.PI) / 180, spot = { x: rests.x + Math.sin(angle) * away, z: rests.z + Math.cos(angle) * away }
        const cost = dislike + far(mate, spot) * WALKS + taken.reduce((sum, one) => sum + Math.max(0, ROOM - far(one, spot)) * CROWDS, 0)
        if (cost < least && this.free(rests, spot)) { best = spot; least = cost }
      }
      // in un buco dove non c'è posto per nessun altro restano sulla strada che li ha portati lì
      this.goals[i] = best ?? this.trail.back(BEHIND[Math.min(i, BEHIND.length - 1)] + 0.5) ?? { x: mate.x, z: mate.z }
      taken.push(this.goals[i])
    })
  }
  private step(mate: Mate, i: number, seconds: number): void {
    const goal = this.seen(mate, this.goals[i]), velocity = this.velocity[i], dx = goal.x - mate.x, dz = goal.z - mate.z, left = Math.hypot(dx, dz)
    if (left < THERE && mate.speed < STILL) { mate.x = goal.x; mate.z = goal.z; mate.speed = velocity.x = velocity.z = 0; return }
    const most = Math.max(LEAST, this.pace * HURRY) * (left > LOST ? 2 : 1), wanted = Math.min(most, Math.sqrt(2 * BRAKES * left), left / seconds)
    const pushX = (dx / left) * wanted - velocity.x, pushZ = (dz / left) * wanted - velocity.z, push = Math.hypot(pushX, pushZ), part = push > PUSHES * seconds ? (PUSHES * seconds) / push : 1
    velocity.x += pushX * part
    velocity.z += pushZ * part
    const to = { x: mate.x + velocity.x * seconds, z: mate.z + velocity.z * seconds }
    if (!this.free(mate, to)) {
      // contro uno spigolo gli resta la parte che va verso la meta; se lo sfiora anche quella, prima si sposta di lato e poi va avanti
      const pace = Math.min(wanted, mate.speed), along = (way: number): number => Math.sign(way) * Math.min(pace, Math.abs(way) / seconds)
      const ways: readonly Point[] = [{ x: (dx / left) * pace, z: (dz / left) * pace }, { x: along(dx), z: 0 }, { x: 0, z: along(dz) }]
      const way = ways.find(({ x, z }) => this.free(mate, { x: mate.x + x * seconds, z: mate.z + z * seconds })) ?? ways[0]
      velocity.x = way.x
      velocity.z = way.z
      to.x = mate.x + velocity.x * seconds
      to.z = mate.z + velocity.z * seconds
    }
    mate.x = to.x
    mate.z = to.z
    mate.speed = Math.hypot(velocity.x, velocity.z)
  }
  /** La meta, se ci si va dritti; se no il punto più avanti della strada di chi guida a cui ci si arriva. */
  private seen(from: Point, goal: Point): Point {
    if (this.free(from, goal)) return goal
    for (let way = 0; ; way += EACH * 2) {
      const at = this.trail.back(way)
      if (!at) return goal
      if (this.free(from, at)) return at
    }
  }
}
