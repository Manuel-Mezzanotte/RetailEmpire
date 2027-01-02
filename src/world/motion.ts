// Dai tratti al movimento (docs/tecnica/negozio-3d.md, 7.3): la vista segue ciò che hanno deciso le regole, e non decide mai.
// Calcolo puro. Ogni persona, e il camion, ha una riga in queste tabelle: a ogni fotogramma non nasce nessun oggetto.
import type { Segment } from '../shared/frame'
import { ACTION, NONE, NO_SHELF } from '../shared/frame'

/** Quanti tratti possono aspettare. Uno nuovo non cancella mai quello in corso: la persona salterebbe di 30-40 centimetri. */
const QUEUE = 4
/** Posti di una riga: il tratto in corso e quelli che aspettano. */
const PLACES = QUEUE + 1
/** In quanto tempo la posizione raggiunge quella del tratto, in secondi: gli angoli retti diventano curve. */
const SMOOTH = 0.1
/** Quanto in fretta ci si gira, in radianti al secondo: un giro in due terzi di secondo. */
const TURN = 9.5
/** Sotto questa velocità, in metri al secondo, si guarda dove dice il tratto e non dove si sta andando. */
const STANDING_SPEED = 0.25
/** Quanto va più svelto chi è indietro, finché ha recuperato: un decimo in più (7.6). */
const HURRY = 0.1
/** Quanta strada fa un ciclo di passi di chi è alto il giusto, in metri. */
export const STRIDE = 1.5

const ROUND = Math.PI * 2
/** In fila, o mentre paga: davanti ha qualcuno, o la cassa. */
const LINES_UP: Readonly<Record<number, true | undefined>> = { [ACTION.wait]: true, [ACTION.pay]: true }
const moves = (action: number): boolean => action === ACTION.walk || action === ACTION.run || action === ACTION.drive

/** Da 0 a 1, piano all'inizio e alla fine. */
export const smooth = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }
/** L'angolo più corto da `from` a `to`, fra −π e π. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from) % ROUND
  return turn > Math.PI ? turn - ROUND : turn < -Math.PI ? turn + ROUND : turn
}

export interface Stop { readonly action: number; readonly furniture: number; readonly floor: number; readonly x: number; readonly z: number; readonly yaw: number }

export class Motion {
  // com'è ora ogni riga: dove la si vede, da che parte guarda (0 a sud, un quarto di giro a est), velocità, punto del passo
  x = new Float64Array(0)
  z = new Float64Array(0)
  yaw = new Float64Array(0)
  speed = new Float64Array(0)
  step = new Float64Array(0)
  /** Quanta parte di un ciclo di passi ha fatto nell'ultimo fotogramma. */
  way = new Float64Array(0)
  /** Quanto è alta la persona rispetto alle altre: chi è più basso fa passi più corti. */
  height = new Float64Array(0)
  /** Chi è stato messo altrove di colpo, e i suoi piedi non devono restare indietro: lo rimette a zero chi disegna. */
  placed = new Uint8Array(0)
  /** Tratti buttati perché la fila era piena: non deve succedere mai. */
  lost = 0

  private used = new Uint8Array(0)
  // dove la porta la sua strada; e di quanto la si vede fuori da lì: x e z adesso, x e z quando avrà finito di spostarsi
  private roadX = new Float64Array(0)
  private roadZ = new Float64Array(0)
  private off = new Float64Array(0)
  /** Che cosa guarda mentre lo fa, se si sa; altrimenti non è un numero. */
  private looks = new Float64Array(0)
  // la fila dei tratti di ogni riga: un anello di PLACES posti, `head` è quello in corso
  private head = new Uint8Array(0)
  private length = new Uint8Array(0)
  private kind = new Uint8Array(0)
  private floors = new Uint8Array(0)
  private shelves = new Uint8Array(0)
  private pieces = new Uint8Array(0)
  private lays = new Uint8Array(0)
  /** Il carrello, in ogni tratto: 1 davanti, 2 dietro, 0 niente. */
  private carts = new Uint8Array(0)
  private furnitures = new Uint16Array(0)
  private from = new Float64Array(0)
  private to = new Float64Array(0)
  private times = new Float64Array(0)
  /** Di quanti secondi si vede in ritardo su ciò che dicono i suoi tratti: chi è arrivato dalla strada, per i primi passi. */
  private late = new Float64Array(0)

  /** Una riga libera, per chi entra. */
  add(height = 1): number {
    let row = this.used.indexOf(0)
    if (row < 0) { row = this.used.length; this.grow() }
    this.used[row] = 1
    this.height[row] = height
    this.length[row] = 0
    this.head[row] = 0
    this.floors[row * PLACES] = 0
    this.speed[row] = 0
    this.way[row] = 0
    this.placed[row] = 0
    this.looks[row] = NaN
    this.late[row] = 0
    this.off.fill(0, row * 4, row * 4 + 4)
    // un punto di partenza diverso per ognuno, altrimenti camminerebbero tutti a tempo
    this.step[row] = (row * 0.37) % 1
    return row
  }

  remove(row: number): void { this.used[row] = 0; this.length[row] = 0 }
  isUsed(row: number): boolean { return this.used[row] === 1 }
  /** Quante righe ci sono, usate e no. */
  get rows(): number { return this.used.length }

  /**
   * Un tratto arrivato con un messaggio: `now` è l'ora in testa al messaggio, `shown` quella che si sta mostrando, in secondi. `paused`: il
   * gioco è fermo, e chi viene spostato da una posa è già arrivato. *Perché:* il suo passo dura un terzo di secondo che in pausa non passa, e
   * lo si vedrebbe dentro l'arredo appena posato (CO-124).
   */
  push(row: number, segment: Segment, now: number, shown: number, paused = false): void {
    const first = this.length[row] === 0
    // «subito» per le regole è adesso, e ciò che si vede è due decimi indietro: fin lì continua ciò che faceva, e poi non aspetta altro
    if (segment.atOnce) this.length[row] = paused ? 0 : this.begunBy(row, now + segment.start)
    if (this.length[row] === PLACES) {
      // troppo indietro: si salta il più vecchio
      this.head[row] = (this.head[row] + 1) % PLACES
      this.length[row]--
      this.lost++
    }
    const at = row * PLACES + ((this.head[row] + this.length[row]) % PLACES)
    this.length[row]++
    this.kind[at] = segment.action
    this.floors[at] = segment.floor
    this.shelves[at] = segment.shelf
    this.pieces[at] = segment.units
    this.lays[at] = segment.puts ? 1 : 0
    this.carts[at] = segment.cart === 'ahead' ? 1 : segment.cart === 'behind' ? 2 : 0
    this.furnitures[at] = segment.furniture
    this.from[at * 2] = segment.fromX; this.from[at * 2 + 1] = segment.fromZ
    this.to[at * 2] = segment.toX; this.to[at * 2 + 1] = segment.toZ
    this.times[at * 2] = now + segment.start; this.times[at * 2 + 1] = now + segment.end
    if (paused && segment.atOnce && moves(segment.action)) { this.arrive(row, at); return }
    if (!first) return
    // la prima volta si compare già al posto giusto, girati dalla parte giusta
    this.roadX[row] = this.targetX(row, shown)
    this.roadZ[row] = this.targetZ(row, shown)
    this.show(row)
    this.yaw[row] = this.facing(row)
  }

  /**
   * È arrivato da lì: lo si vede partire da quel punto, e non da dove comincia il suo primo tratto a piedi. Quei passi lo mettono in ritardo,
   * e lo recupera andando un po' più svelto (7.6). Si chiama appena arrivato quel tratto: ciò che c'era prima, fermo lì, non serve più.
   */
  comesFrom(row: number, x: number, z: number): void {
    const next = this.last(row), startX = this.from[next * 2], startZ = this.from[next * 2 + 1], long = Math.hypot(this.to[next * 2] - startX, this.to[next * 2 + 1] - startZ)
    if (long === 0) return
    const start = this.times[next * 2], late = (Math.hypot(startX - x, startZ - z) * (this.times[next * 2 + 1] - start)) / long
    this.head[row] = (next + PLACES - 1) % PLACES
    this.length[row] = 2
    this.walks(this.current(row), next, x, z, startX, startZ, start - late, start)
    this.late[row] = late
    this.roadX[row] = x
    this.roadZ[row] = z
    this.show(row)
    this.yaw[row] = this.facing(row)
  }
  /** Finiti i suoi tratti prosegue fin lì, allo stesso passo. Dà quanti secondi ci mette da `time`; 0 se non stava camminando. */
  goesOnTo(row: number, x: number, z: number, time: number): number {
    if (!this.length[row] || this.length[row] === PLACES) return 0
    const last = this.last(row), startX = this.to[last * 2], startZ = this.to[last * 2 + 1], long = Math.hypot(startX - this.from[last * 2], startZ - this.from[last * 2 + 1])
    if (!moves(this.kind[last]) || long === 0) return 0
    const end = this.times[last * 2 + 1], lasts = (Math.hypot(x - startX, z - startZ) * (end - this.times[last * 2])) / long
    this.walks(row * PLACES + ((this.head[row] + this.length[row]) % PLACES), last, startX, startZ, x, z, end, end + lasts)
    this.length[row]++
    return Math.max(0, end + lasts - time)
  }
  /** Al posto `at` un tratto a piedi che le regole non mandano: si va da qui a lì, sul piano del tratto `like`. */
  private walks(at: number, like: number, fromX: number, fromZ: number, toX: number, toZ: number, start: number, end: number): void {
    this.kind[at] = ACTION.walk
    this.floors[at] = this.floors[like]
    this.shelves[at] = NO_SHELF
    this.pieces[at] = this.lays[at] = 0
    this.carts[at] = this.carts[like]
    this.furnitures[at] = NONE
    this.from[at * 2] = fromX; this.from[at * 2 + 1] = fromZ
    this.to[at * 2] = toX; this.to[at * 2 + 1] = toZ
    this.times[at * 2] = start; this.times[at * 2 + 1] = end
  }

  /**
   * La si vede un po' fuori dalla sua strada, di tanti metri verso est e verso sud: si allunga verso un ripiano, o si scosta. Passi, tempi e
   * caselle restano quelli della strada. `restX` e `restZ`: di quanto lo sarà quando avrà finito. Resta così finché non si dice altro.
   */
  lean(row: number, x: number, z: number, restX = x, restZ = z): void {
    const at = row * 4
    this.off[at] = x; this.off[at + 1] = z; this.off[at + 2] = restX; this.off[at + 3] = restZ
    this.show(row)
  }
  /** Di quanto la si vede adesso fuori dalla sua strada. */
  asideX(row: number): number { return this.off[row * 4] }
  asideZ(row: number): number { return this.off[row * 4 + 1] }
  /** Si gira subito da quella parte, e non da quella che dice il suo tratto. `null`: come dice il tratto, e solo quando si è fermata. */
  look(row: number, yaw: number | null): void { this.looks[row] = yaw ?? NaN }
  private show(row: number): void {
    this.x[row] = this.roadX[row] + this.off[row * 4]
    this.z[row] = this.roadZ[row] + this.off[row * 4 + 1]
  }

  /**
   * Una riga senza tratti, di chi va dietro a un altro (AS-86): in questo fotogramma arriva lì, e da ferma guarda da quella parte. `stride`:
   * quanta strada fa un ciclo dei suoi passi. Con zero secondi ci compare.
   */
  follows(row: number, { x, z, yaw }: { readonly x: number; readonly z: number; readonly yaw: number }, floor: number, seconds: number, stride = STRIDE): void {
    const dx = x - this.roadX[row], dz = z - this.roadZ[row], way = Math.hypot(dx, dz)
    this.floors[this.current(row)] = floor
    this.roadX[row] = x
    this.roadZ[row] = z
    this.show(row)
    this.look(row, yaw)
    if (seconds <= 0) { this.yaw[row] = yaw; this.speed[row] = this.way[row] = 0; return }
    this.speed[row] = way / seconds
    const most = TURN * seconds
    this.yaw[row] += Math.max(-most, Math.min(most, turnBetween(this.yaw[row], this.speed[row] > STANDING_SPEED ? Math.atan2(dx, dz) : yaw)))
    this.way[row] = way / (stride * this.height[row])
    this.step[row] = (this.step[row] + this.way[row]) % 1
  }

  /** In pausa chi segue resta a metà del suo passo: se il negozio si ridisegna i suoi piedi non vanno avanti. */
  holds(row: number): void { this.way[row] = 0 }

  /** È già in fondo al suo tratto, fermo e girato da quella parte: alla ripresa non torna indietro. */
  private arrive(row: number, at: number): void {
    const x = this.to[at * 2], z = this.to[at * 2 + 1]
    this.yaw[row] = this.facing(row)
    this.roadX[row] = this.from[at * 2] = x
    this.roadZ[row] = this.from[at * 2 + 1] = z
    this.late[row] = 0
    this.lean(row, 0, 0)
    this.look(row, null)
    this.kind[at] = ACTION.idle
    this.speed[row] = this.way[row] = 0
    this.placed[row] = 1
  }

  /** Porta tutti all'istante `time`; `seconds` è quanto dura il fotogramma. */
  update(time: number, seconds: number): void {
    const near = 1 - Math.exp(-seconds / SMOOTH)
    for (let row = 0; row < this.used.length; row++) {
      if (!this.used[row] || !this.length[row]) continue
      while (this.length[row] > 1 && this.times[(row * PLACES + ((this.head[row] + 1) % PLACES)) * 2] <= time - this.late[row]) {
        this.head[row] = (this.head[row] + 1) % PLACES
        this.length[row]--
        // è arrivato: un gesto non aspetta chi era indietro
        if (!moves(this.action(row))) this.late[row] = 0
      }
      const dx = (this.targetX(row, time - this.late[row]) - this.roadX[row]) * near, dz = (this.targetZ(row, time - this.late[row]) - this.roadZ[row]) * near
      if (time - this.late[row] > this.start(row)) this.late[row] = Math.max(0, this.late[row] - seconds * HURRY)
      this.roadX[row] += dx
      this.roadZ[row] += dz
      this.show(row)
      const way = Math.hypot(dx, dz)
      if (seconds > 0) this.speed[row] = way / seconds
      if (this.speed[row] > STANDING_SPEED || !moves(this.action(row))) {
        // chi sa già che cosa deve guardare si gira durante l'ultimo passo, e non dopo
        const wanted = this.speed[row] > STANDING_SPEED && Number.isNaN(this.looks[row]) ? Math.atan2(dx, dz) : this.restYaw(row)
        const most = TURN * seconds
        this.yaw[row] += Math.max(-most, Math.min(most, turnBetween(this.yaw[row], wanted)))
      }
      // il passo avanza con la strada fatta, non con il tempo: sul dritto i piedi non scivolano a nessuna velocità
      this.way[row] = way / (STRIDE * this.height[row])
      this.step[row] = (this.step[row] + this.way[row]) % 1
    }
  }

  /** Quanti dei suoi tratti cominciano prima di allora. */
  private begunBy(row: number, time: number): number {
    let begun = 0
    while (begun < this.length[row] && this.times[(row * PLACES + ((this.head[row] + begun) % PLACES)) * 2] < time) begun++
    return begun
  }

  // ------------------------------------------------------------ il tratto in corso
  private current(row: number): number { return row * PLACES + this.head[row] }
  /** L'ultimo arrivato. */
  private last(row: number): number { return row * PLACES + ((this.head[row] + this.length[row] - 1) % PLACES) }
  /** Non sta andando da nessuna parte: aspetta, o fa un gesto. */
  still(row: number): boolean { return this.speed[row] <= STANDING_SPEED }
  /** Che cosa sta facendo: un numero di `ACTION`. Fermo, se non è ancora arrivato nessun tratto. */
  action(row: number): number { return this.length[row] ? this.kind[this.current(row)] : ACTION.idle }
  /** L'arredo che usa, o `NONE`. */
  furniture(row: number): number { return this.length[row] ? this.furnitures[this.current(row)] : NONE }
  /** Il ripiano, da 1, o `NO_SHELF`. */
  shelf(row: number): number { return this.length[row] ? this.shelves[this.current(row)] : NO_SHELF }
  floor(row: number): number { return this.floors[this.current(row)] }
  units(row: number): number { return this.length[row] ? this.pieces[this.current(row)] : 0 }
  /** Se la merce che muove la posa; se no la prende. */
  puts(row: number): boolean { return this.length[row] > 0 && this.lays[this.current(row)] === 1 }
  start(row: number): number { return this.times[this.current(row) * 2] }
  end(row: number): number { return this.times[this.current(row) * 2 + 1] }
  /** A che punto è il tratto in corso, da 0 a 1. */
  part(row: number, time: number): number {
    const start = this.start(row), end = this.end(row)
    return end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1
  }
  /** Dove finisce il suo tratto, e da che parte guarderà: la vista ci arriva con un attimo di ritardo. */
  restX(row: number): number { return this.length[row] ? this.targetX(row, this.end(row)) : this.roadX[row] }
  restZ(row: number): number { return this.length[row] ? this.targetZ(row, this.end(row)) : this.roadZ[row] }
  restYaw(row: number): number { return Number.isNaN(this.looks[row]) ? this.length[row] ? this.facing(row) : this.yaw[row] : this.looks[row] }
  /** A che velocità va da qui a `soon` secondi, verso est e verso sud, in metri al secondo: un angolo si vede prima di arrivarci. */
  pace(row: number, time: number, soon: number): readonly [x: number, z: number] {
    const then = time + soon - this.late[row], long = soon + SMOOTH
    let at = this.current(row)
    for (let i = 1; i < this.length[row]; i++) { const next = row * PLACES + ((this.head[row] + i) % PLACES); if (this.times[next * 2] > then) break; at = next }
    const start = this.times[at * 2], lasts = this.times[at * 2 + 1] - start, part = !moves(this.kind[at]) ? 0 : lasts > 0 ? Math.min(1, Math.max(0, (then - start) / lasts)) : 1
    return this.length[row] ? [(this.from[at * 2] + (this.to[at * 2] - this.from[at * 2]) * part - this.roadX[row]) / long, (this.from[at * 2 + 1] + (this.to[at * 2 + 1] - this.from[at * 2 + 1]) * part - this.roadZ[row]) / long] : [0, 0]
  }
  /** Il primo dei suoi tratti in cui sta ferma, se si sa già: che cosa ci farà, a quale arredo, dove, e girata da che parte. */
  stop(row: number): Stop | null {
    for (let i = 0; i < this.length[row]; i++) {
      const at = row * PLACES + ((this.head[row] + i) % PLACES), x = this.from[at * 2], z = this.from[at * 2 + 1], dx = this.to[at * 2] - x, dz = this.to[at * 2 + 1] - z
      if (!moves(this.kind[at])) return { action: this.kind[at], furniture: this.furnitures[at], floor: this.floors[at], x, z, yaw: dx === 0 && dz === 0 ? this.yaw[row] : Math.atan2(dx, dz) }
    }
    return null
  }
  /** Dove la si vedrà quando si ferma: lì vanno i piedi. */
  standX(row: number): number { return this.restX(row) + this.off[row * 4 + 2] }
  standZ(row: number): number { return this.restZ(row) + this.off[row * 4 + 3] }
  /**
   * Quanta strada le manca prima di attraversare un passaggio, per quanto si sa dei suoi prossimi tratti: `x` e `z` sono il suo mezzo, `half`
   * quanto è largo da ogni parte, `flat` se sta in un muro che va da ovest a est. `Infinity`: non ci passa.
   */
  untilCrossing(row: number, x: number, z: number, half: number, flat: boolean): number {
    let far = 0, fromX = this.roadX[row], fromZ = this.roadZ[row]
    for (let i = 0; i < this.length[row]; i++) {
      const at = row * PLACES + ((this.head[row] + i) % PLACES), toX = this.to[at * 2], toZ = this.to[at * 2 + 1]
      // lì si ferma a fare qualcosa: dopo si vedrà
      if (!moves(this.kind[at])) return Infinity
      const before = flat ? fromZ - z : fromX - x, after = flat ? toZ - z : toX - x, long = Math.hypot(toX - fromX, toZ - fromZ)
      if (before * after < 0) {
        const part = before / (before - after), side = flat ? fromX + (toX - fromX) * part - x : fromZ + (toZ - fromZ) * part - z
        if (Math.abs(side) < half) return far + long * part
      }
      far += long
      fromX = toX
      fromZ = toZ
    }
    return Infinity
  }
  /** Se nei prossimi tratti, per quanto se ne sa, attraversa una riga da un punto a un altro. */
  willCross(row: number, x1: number, z1: number, x2: number, z2: number): boolean {
    let fromX = this.x[row], fromZ = this.z[row]
    /** Da che parte della riga fra due punti sta un terzo. */
    const side = (ax: number, az: number, bx: number, bz: number, x: number, z: number): number => (bx - ax) * (z - az) - (bz - az) * (x - ax)
    for (let i = 0; i < this.length[row]; i++) {
      const at = row * PLACES + ((this.head[row] + i) % PLACES), toX = this.to[at * 2], toZ = this.to[at * 2 + 1]
      if (!moves(this.kind[at])) return false
      if (side(x1, z1, x2, z2, fromX, fromZ) * side(x1, z1, x2, z2, toX, toZ) < 0 && side(fromX, fromZ, toX, toZ, x1, z1) * side(fromX, fromZ, toX, toZ, x2, z2) < 0) return true
      fromX = toX
      fromZ = toZ
    }
    return false
  }
  /**
   * Dove va il carrello di chi cammina: davanti o dietro, e da che parte sta la sua strada `far` metri più avanti in linea d'aria. Più in là di
   * ciò che si sa si va dritto. Un tratto «dietro» fra due «davanti» è una curva: il carrello la fa senza fermarsi. In fila e alla cassa sta
   * sempre dietro, e chi ci sta arrivando se lo mette dietro un po' prima. `null`: non cammina.
   * `bends`: le regole lo vogliono dietro, e perché non si sa ancora: dove finisce la strada che si sa, e girata da che parte.
   */
  carting(row: number, far: number): { readonly wants: 'ahead' | 'behind'; readonly way: number; readonly bends: { readonly x: number; readonly z: number; readonly yaw: number } | null } | null {
    if (!this.length[row] || !moves(this.action(row))) return null
    const startX = this.roadX[row], startZ = this.roadZ[row]
    let cart = 0, lines = false, end = 0, way: number | null = null, fromX = startX, fromZ = startZ, aheadX = Math.sin(this.yaw[row]), aheadZ = Math.cos(this.yaw[row])
    for (let i = 0; i < this.length[row]; i++) {
      const at = row * PLACES + ((this.head[row] + i) % PLACES), toX = this.to[at * 2], toZ = this.to[at * 2 + 1], dx = toX - fromX, dz = toZ - fromZ, long = Math.hypot(dx, dz)
      if (!moves(this.kind[at])) { lines = LINES_UP[this.kind[at]] === true; if (lines) cart = 2; break }
      end = at
      // dopo il punto che si guarda conta solo se il carrello torna davanti
      if (way === null || this.carts[at] === 1) cart = this.carts[at]
      if (way !== null || long < 1e-6) continue
      aheadX = dx / long
      aheadZ = dz / long
      // il punto di questo tratto che sta proprio a `far` da qui
      const x = fromX - startX, z = fromZ - startZ, along = x * aheadX + z * aheadZ, out = Math.max(0, Math.sqrt(Math.max(0, far * far - x * x - z * z + along * along)) - along)
      if (out <= long) way = Math.atan2(x + aheadX * out, z + aheadZ * out)
      fromX = toX
      fromZ = toZ
    }
    const bends = cart === 2 && !lines ? { x: this.to[end * 2], z: this.to[end * 2 + 1], yaw: Math.atan2(this.to[end * 2] - this.from[end * 2], this.to[end * 2 + 1] - this.from[end * 2 + 1]) } : null
    return { wants: cart === 2 ? 'behind' : 'ahead', way: way ?? Math.atan2(fromX + aheadX * far - startX, fromZ + aheadZ * far - startZ), bends }
  }
  /** Dove sta il suo carrello, adesso. */
  cart(row: number): 'ahead' | 'behind' { const at = this.current(row); return this.length[row] && (this.carts[at] === 2 || LINES_UP[this.kind[at]]) ? 'behind' : 'ahead' }
  /** Quanti tratti aspettano il loro turno. */
  waiting(row: number): number { return Math.max(0, this.length[row] - 1) }

  private targetX(row: number, time: number): number {
    const at = this.current(row), part = moves(this.kind[at]) ? this.part(row, time) : 0
    return this.from[at * 2] + (this.to[at * 2] - this.from[at * 2]) * part
  }
  private targetZ(row: number, time: number): number {
    const at = this.current(row), part = moves(this.kind[at]) ? this.part(row, time) : 0
    return this.from[at * 2 + 1] + (this.to[at * 2 + 1] - this.from[at * 2 + 1]) * part
  }
  /** Da che parte guarda il tratto in corso: verso l'arrivo, o verso il punto a cui ci si gira. */
  private facing(row: number): number {
    const at = this.current(row)
    const dx = this.to[at * 2] - this.from[at * 2], dz = this.to[at * 2 + 1] - this.from[at * 2 + 1]
    return dx === 0 && dz === 0 ? this.yaw[row] : Math.atan2(dx, dz)
  }

  private grow(): void {
    const rows = Math.max(32, this.used.length * 2), places = rows * PLACES
    const bigger = <T extends Float64Array | Uint8Array | Uint16Array>(old: T, next: T): T => { next.set(old); return next }
    this.x = bigger(this.x, new Float64Array(rows)); this.z = bigger(this.z, new Float64Array(rows))
    this.roadX = bigger(this.roadX, new Float64Array(rows)); this.roadZ = bigger(this.roadZ, new Float64Array(rows))
    this.off = bigger(this.off, new Float64Array(rows * 4)); this.looks = bigger(this.looks, new Float64Array(rows))
    this.yaw = bigger(this.yaw, new Float64Array(rows)); this.speed = bigger(this.speed, new Float64Array(rows))
    this.step = bigger(this.step, new Float64Array(rows)); this.way = bigger(this.way, new Float64Array(rows)); this.height = bigger(this.height, new Float64Array(rows))
    this.late = bigger(this.late, new Float64Array(rows))
    this.used = bigger(this.used, new Uint8Array(rows)); this.placed = bigger(this.placed, new Uint8Array(rows))
    this.head = bigger(this.head, new Uint8Array(rows)); this.length = bigger(this.length, new Uint8Array(rows))
    this.kind = bigger(this.kind, new Uint8Array(places)); this.floors = bigger(this.floors, new Uint8Array(places))
    this.shelves = bigger(this.shelves, new Uint8Array(places)); this.pieces = bigger(this.pieces, new Uint8Array(places))
    this.lays = bigger(this.lays, new Uint8Array(places)); this.carts = bigger(this.carts, new Uint8Array(places))
    this.furnitures = bigger(this.furnitures, new Uint16Array(places))
    this.from = bigger(this.from, new Float64Array(places * 2)); this.to = bigger(this.to, new Float64Array(places * 2))
    this.times = bigger(this.times, new Float64Array(places * 2))
  }
}
