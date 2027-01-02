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
const AHEAD = 1.5, ASIDE = 0.55, KEEPS_ON = 0.5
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
/** Chi tira fuori un carrello se lo gira intorno, e di solito va dalla parte opposta alla fila: gli altri lo aspettano accanto alla fila, più in là di dove arriva la punta. */
const BY_CARTS = round([[41, 1.5, 0], [48, 1.65, 0.05], [35, 1.8, 0.1], [56, 1.45, 0.15], [65, 1.6, 0.25], [90, 1.5, 0.5], [120, 1.45, 0.7], [150, 1.5, 0.8], [180, 1.9, 0.8]])
/** Due corpi più vicini di così si toccano; e quanto pesa, rispetto a fare qualche passo in più. */
const ROOM = 0.52, CROWDS = 12, WALKS = 0.25
/** Dove guarda chi aspetta: il punto che ha davanti chi guida, a tanti metri da lui. */
const LOOKS = 0.8

/** Quanto sta lontano dai bordi del carrello di famiglia chi gli gira intorno, in metri: mezzo corpo, e un filo. */
const CLEAR = 0.24
/** Se per girarci intorno non c'è posto si aspetta un attimo, in secondi, e poi si passa lo stesso: nessuno resta bloccato. */
const WAITS = 0.8
/** Quanto svelto, in metri al secondo, si toglie chi se lo vede arrivare addosso. */
const LEAPS = 3

export interface Point { readonly x: number; readonly z: number }
/** Il carrello della famiglia: il mezzo, da che parte punta, metà di quanto è lungo e metà di quanto è largo. */
export interface Trolley extends Point { readonly turn: number; readonly long: number; readonly wide: number; /** Quanto deve ancora girare intorno a chi guida, in radianti e con il segno. */ readonly sweep: number }
/** Chi guida: dove lo si vede, e dove sta per fermarsi, se si sa, guardando da che parte. */
export interface Lead extends Point {
  readonly yaw: number
  readonly rests: (Point & { readonly yaw: number; /** In fila, o alla cassa. */ readonly line: boolean; /** Sta per tirare un carrello fuori dalla sua fila, e per girarselo intorno: la casella lì davanti. */ readonly swings?: Point | null }) | null
  /** Si tira dietro il carrello. */
  readonly drags: boolean
  readonly cart?: Trolley | null
}
/** Da un punto all'altro un corpo ci va dritto, senza toccare un muro o un arredo. */
export type Free = (from: Point, to: Point) => boolean
export interface Mate { x: number; z: number; speed: number; /** Dove guarda da fermo. */ yaw: number }

const far = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z)
/** Quanto pesa, in metri, scansarsi lungo la strada di chi arriva, invece che di lato; e se quel punto è sulla sua strada: 1, o 0. */
const IN_THE_WAY = 1
const onRoad = (from: Point, going: Point | null, { x, z }: Point): number => (going && (x - from.x) * going.x + (z - from.z) * going.z > 0.02 && Math.abs((x - from.x) * going.z - (z - from.z) * going.x) < 0.5 ? 1 : 0)

/** Intorno a un carrello, visto da lui: di lato, e in avanti. Chi sta lì dentro lo tocca. */
class Around {
  private readonly sin: number
  private readonly cos: number
  private readonly wide: number
  private readonly long: number
  constructor(private readonly cart: Trolley) {
    this.sin = Math.sin(cart.turn)
    this.cos = Math.cos(cart.turn)
    this.wide = cart.wide + CLEAR
    this.long = cart.long + CLEAR
  }
  private local({ x, z }: Point): Point { const dx = x - this.cart.x, dz = z - this.cart.z; return { x: dx * this.cos - dz * this.sin, z: dx * this.sin + dz * this.cos } }
  private world({ x, z }: Point): Point { return { x: this.cart.x + x * this.cos + z * this.sin, z: this.cart.z - x * this.sin + z * this.cos } }
  holds(at: Point): boolean { const { x, z } = this.local(at); return Math.abs(x) < this.wide - 0.01 && Math.abs(z) < this.long - 0.01 }
  /** Andando dritti lo si tocca. */
  crossed(from: Point, to: Point): boolean {
    const a = this.local(from), b = this.local(to)
    let first = 0, last = 1
    for (const [start, end, half] of [[a.x, b.x, this.wide - 0.01], [a.z, b.z, this.long - 0.01]]) {
      const way = end - start
      if (Math.abs(way) < 1e-9) { if (Math.abs(start) >= half) return false; continue }
      const [near, beyond] = [(-half - start) / way, (half - start) / way].sort((one, other) => one - other)
      first = Math.max(first, near)
      last = Math.min(last, beyond)
    }
    return first < last
  }
  /** Chi è lì dentro: i punti sui quattro bordi da cui può uscire, dal più vicino; quello verso cui il carrello sta andando per ultimo. */
  exits(from: Point, going: Point | null = null): readonly Point[] {
    const { x, z } = this.local(from), { wide, long } = this
    return [{ x: wide, z }, { x: -wide, z }, { x, z: long }, { x, z: -long }].map((at) => this.world(at))
      .sort((a, b) => far(a, from) + IN_THE_WAY * onRoad(from, going, a) - far(b, from) - IN_THE_WAY * onRoad(from, going, b))
  }
  /** Gli angoli a cui si arriva dritti, da quello che allunga meno. */
  corners(from: Point, to: Point): readonly Point[] {
    const { wide, long } = this, all = [[wide, long], [wide, -long], [-wide, long], [-wide, -long]].map(([x, z]) => this.world({ x, z }))
    const way = (corner: Point): number => far(from, corner) + far(corner, to) + (this.crossed(corner, to) ? Math.min(wide, long) * 2 : 0)
    return all.filter((corner) => far(from, corner) > 0.03 && !this.crossed(from, corner)).sort((a, b) => way(a) - way(b))
  }
}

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
  /** Da quanto ognuno aspetta che il carrello si tolga, in secondi. */
  private readonly blocked: number[]

  /** Compaiono già intorno a chi guida. `others`: dove stanno gli altri, persone e carrelli. */
  constructor(count: number, lead: Lead, private readonly free: Free, others: () => readonly Point[]) {
    this.before = { x: lead.x, z: lead.z }
    this.trail.restart(lead)
    this.goals = Array.from({ length: count }, () => ({ x: lead.x, z: lead.z }))
    this.velocity = this.goals.map(() => ({ x: 0, z: 0 }))
    this.blocked = this.goals.map(() => 0)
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
    if (rests && far(lead, rests) < SOON && !(this.rested && (rests.swings || far(this.rested, rests) < EACH))) this.settle(rests, others())
    if (seconds > SKIPS || moved > LOST) { if (!this.rested) this.settle({ x: lead.x, z: lead.z, yaw: lead.yaw, line: false }, others()); this.arrive(); return }
    const cart = lead.cart ? new Around(lead.cart) : null
    this.mates.forEach((mate, i) => {
      if (!this.rested && !(going && this.dodge(lead, going, mate, i))) this.follow(lead, i)
      const aside = lead.cart?.sweep ? this.gives(lead, lead.cart, mate, going) : null
      for (let left = seconds; left > 1e-9; left -= FRAME) this.step(mate, i, Math.min(FRAME, left), cart, going, aside)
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
    if (ahead < 0 || ahead > AHEAD + (lead.cart && !lead.drags ? WITH_CART : 0) || Math.abs(side) > ASIDE - 0.05) return false
    // davanti a un carrello intanto continua a camminare: fermandosi di colpo gli finirebbe addosso
    const on = ahead + (lead.cart && !lead.drags ? KEEPS_ON : 0)
    for (const way of side < 0 ? [-ASIDE, ASIDE] : [ASIDE, -ASIDE]) {
      const to = { x: lead.x + going.x * on + going.z * way, z: lead.z + going.z * on - going.x * way }
      if (!this.free(mate, to)) continue
      this.goals[i] = to
      return true
    }
    return false
  }
  /** Il carrello sta girando intorno a chi guida e gli passerebbe addosso: va un passo più in fuori, o oltre dove si ferma. */
  private gives(lead: Lead, { x, z, long, wide, sweep }: Trolley, mate: Mate, going: Point | null): Point | null {
    const side = Math.sign(sweep), dx = mate.x - lead.x, dz = mate.z - lead.z, away = Math.hypot(dx, dz), middle = Math.hypot(x - lead.x, z - lead.z), most = middle + long + CLEAR, half = wide + CLEAR
    const at = Math.atan2(dx, dz), wraps = (angle: number): number => angle - Math.PI * 2 * Math.floor((angle + Math.PI / 4) / (Math.PI * 2)), turned = wraps((at - Math.atan2(x - lead.x, z - lead.z)) * side)
    const beyond = Math.abs(sweep) + Math.asin(Math.min(1, half / Math.max(away, half)))
    if (away >= most || turned > beyond || turned < 0) return null
    const spot = (angle: number, out: number): Point => ({ x: lead.x + Math.sin(angle) * out, z: lead.z + Math.cos(angle) * out }), clear = Math.max(away, 0.6)
    const spots = [spot(at, most + 0.05), spot(at + (Math.abs(sweep) + Math.asin(Math.min(1, half / clear)) - turned + 0.1) * side, clear)]
    // se non c'è posto per nessuno dei due si fa in fuori quanto può
    return [...spots.sort((a, b) => far(mate, a) + IN_THE_WAY * onRoad(lead, going, a) - far(mate, b) - IN_THE_WAY * onRoad(lead, going, b)), spot(at, most - 0.1), spot(at, most - 0.2), spot(at, most - 0.3)].find((to) => this.free(mate, to)) ?? null
  }
  /** Ognuno si sceglie un posto intorno a lui, uno alla volta. */
  private settle(rests: NonNullable<Lead['rests']>, others: readonly Point[]): void {
    this.rested = { x: rests.x, z: rests.z }
    const taken = [...others, rests]
    this.mates.forEach((mate, i) => {
      let best: Point | null = null, least = Infinity
      for (const [turn, away, dislike] of rests.line ? IN_LINE : rests.swings ? BY_CARTS : BY_SHELF) {
        const angle = rests.yaw + (turn * Math.PI) / 180, spot = { x: rests.x + Math.sin(angle) * away, z: rests.z + Math.cos(angle) * away }
        const cost = dislike + far(mate, spot) * WALKS + taken.reduce((sum, one) => sum + Math.max(0, ROOM - far(one, spot)) * CROWDS, 0)
        // accanto alla fila ci si va passando davanti, non dal manico: in mezzo c'è il suo spigolo
        if (cost < least && this.free(rests.swings ?? rests, spot)) { best = spot; least = cost }
      }
      // in un buco dove non c'è posto per nessun altro restano sulla strada che li ha portati lì
      this.goals[i] = best ?? this.trail.back(BEHIND[Math.min(i, BEHIND.length - 1)] + 0.5) ?? { x: mate.x, z: mate.z }
      taken.push(this.goals[i])
    })
  }
  private step(mate: Mate, i: number, seconds: number, cart: Around | null, going: Point | null, aside: Point | null): void {
    const inside = aside !== null || (cart?.holds(mate) ?? false), goal = aside ?? this.past(cart, mate, this.seen(mate, this.goals[i]), going, i, seconds), velocity = this.velocity[i], dx = goal.x - mate.x, dz = goal.z - mate.z, left = Math.max(1e-6, Math.hypot(dx, dz))
    if (left < THERE && mate.speed < STILL) { mate.x = goal.x; mate.z = goal.z; mate.speed = velocity.x = velocity.z = 0; return }
    const most = Math.max(inside ? LEAPS : LEAST, this.pace * HURRY) * (left > LOST ? 2 : 1), wanted = Math.min(most, Math.sqrt(2 * BRAKES * left), left / seconds)
    // il carrello intanto cammina: chi si toglie deve fare anche la sua strada
    const drift = inside && going ? this.pace : 0, toX = (dx / left) * wanted + (going?.x ?? 0) * drift, toZ = (dz / left) * wanted + (going?.z ?? 0) * drift, over = Math.max(1, Math.hypot(toX, toZ) / (LEAPS + 1))
    const pushX = toX / over - velocity.x, pushZ = toZ / over - velocity.z, push = Math.hypot(pushX, pushZ), part = push > PUSHES * seconds ? (PUSHES * seconds) / push : 1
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
  /** Dove andare adesso per arrivarci senza passare dentro il carrello di famiglia: gli si gira intorno, o si aspetta che si tolga. */
  private past(cart: Around | null, mate: Mate, goal: Point, going: Point | null, i: number, seconds: number): Point {
    if (!cart) return goal
    const to = cart.holds(goal) ? cart.exits(goal).find((at) => this.free(goal, at)) ?? goal : goal, inside = cart.holds(mate)
    if (!inside && !cart.crossed(mate, to)) { this.blocked[i] = 0; return to }
    const way = this.blocked[i] > WAITS ? null : (inside ? cart.exits(mate, going) : cart.corners(mate, to)).find((at) => this.free(mate, at))
    if (way) return way
    this.blocked[i] += seconds
    return this.blocked[i] > WAITS ? goal : { x: mate.x, z: mate.z }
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
