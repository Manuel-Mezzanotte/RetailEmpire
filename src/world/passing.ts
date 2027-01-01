// Incrociarsi senza attraversarsi (docs/tecnica/negozio-3d.md, 7.7): due che si passano accanto si scostano un po', ognuno dalla sua parte.
// Strada, tempi e caselle restano quelli delle regole. Calcolo puro.

/** Più vicini di così, in metri, lungo la strada che fa uno rispetto all'altro, ci si comincia a scostare; a `FULL` lo si è fatto del tutto. */
const STARTS = 1.15, FULL = 0.45
/** Mezza testa, che è la parte più larga; quanta aria resta fra le due. */
const HALF = 0.27, AIR = 0.06
/** Quanto ci si scosta al massimo; e verso un arredo o un muro, che comincia mezzo metro più in là. */
export const MOST = 0.35, BESIDE = 0.2
/** Quanto prima si guarda se lì c'è ancora posto, in secondi: basta per tornare indietro in tempo. */
export const SOON = 0.3
/** Chi si muove meno di così rispetto all'altro ci cammina insieme, o aspetta come lui. */
const TOGETHER = 0.5
/**
 * Chi fa la stessa strada, girato quasi come l'altro (il coseno dell'angolo fra i due): se è più vicino di `PAIR`, i due si affiancano; e uno
 * sta almeno `BEHIND` metri dietro l'altro, così non marciano in riga. Se di lato non c'è posto, fa tutto il passo indietro.
 */
const ALIKE = 0.5, PAIR = 0.56, BEHIND = 0.15, STEP_BACK = 0.5, ROUNDS = 4
/** Di fronte per davvero: l'altro non è più a destra o a sinistra di così. */
const FACING = 0.05
/** In quanto tempo ci si scosta: si guarda dove si sarà fra altrettanto. E mai più svelti di così, in metri al secondo. */
const TAKES = 0.1, FASTEST = 1.8
/** Di quanto gira il petto verso l'altro, e la testa quando accompagna; e fin dove si volta a guardare chi è fermo: radianti. */
export const CHEST = (40 * Math.PI) / 180, ALONG = (12 * Math.PI) / 180, LOOKS = (60 * Math.PI) / 180
/** Chi passa più in là di così, di lato, non fa girare il petto; a `CLOSE` ci si gira del tutto. Chi è fermo guarda già chi arriva a `NOTICED`, e del tutto a `SEEN`. */
const CLOSE = 0.35, BY = 0.6, NOTICED = 2.2, SEEN = 1.2
/** Più piano di così si è fermi. */
const STANDS = 0.3
/** Quanto ci mette un corpo a girarsi: due terzi in questi secondi. */
const TURNS = 0.12

export interface Passer {
  /** Dove lo porta la sua strada, e a che velocità, in metri al secondo. */
  x: number; z: number; speedX: number; speedZ: number
  /** Prende, paga, o ha comunque le mani su qualcosa: non si sposta e non si gira, e fa tutto l'altro. */
  busy: boolean
  /** È in fila, o va al suo posto davanti a un ripiano (decisione 77): lo tiene anche se qualcuno gli passa attraverso. Lo guarda passare, e basta. */
  holds: boolean
  /** Da che parte guarda il corpo, e se ha le braccia piene: allora il petto resta dritto, altrimenti un collo finirebbe addosso all'altro. */
  yaw: number; laden: boolean
  /** Dove si disegna, rispetto al mezzo della sua casella, chi è fermo a un ripiano con altri (AS-145). */
  placeX: number; placeZ: number
  /** Quanto di quel posto si vede già, o ancora: ci va e ne torna piano, e chi gli passa accanto deve guardare dove lo si vede. */
  stoodX: number; stoodZ: number
  /** Di quanto si deve scostare da lì: lo scrive `makeRoom`. E di quanto è fuori dalla sua strada, in tutto. */
  toX: number; toZ: number
  /** Di quanto si scosta di lato: il resto, fino a `toX` e `toZ`, è passo avanti o indietro. */
  sideX: number; sideZ: number
  asideX: number; asideZ: number
  /** Di quanto deve girare il petto, e la testa rispetto a dove guarda il corpo; e di quanto lo sono già: radianti, verso la sinistra di chi guarda. */
  toChest: number; toHead: number
  chest: number; head: number
  /** Con chi sta facendo la stessa strada, così vicino da toccarlo: 1 se lo tiene alla sua destra, -1 alla sua sinistra. Non cambia finché vanno insieme. */
  readonly mates: Map<Passer, 1 | -1>
}

/**
 * Dove può stare chi si ferma a un ripiano, dai posti migliori: quanto a destra, e quanto dietro, visto da lui. Per le regole sono tutti in
 * mezzo alla stessa casella (CL-60). I primi sei non si toccano; dal settimo si sta spalla a spalla.
 */
type Places = readonly (readonly [right: number, behind: number])[]
const PLACES: readonly Places[] = [[[0, 0]], [[-0.5, 0.12], [0.5, 0.12]], [[0, 0.56]], [[-0.5, 0.68], [0.5, 0.68]]]
const CROWDED: Places = [[-0.25, 0.34], [0.25, 0.34], [-0.25, 0.86], [0.25, 0.86], [0, 1]]
/** Due così lontani, in metri, sono due persone e non una: le teste si sfiorano. */
const APART = 0.5

/**
 * Di quanto sta fuori dal mezzo chi si ferma in `x`, `z` girato verso `yaw`: nel primo posto lontano abbastanza da chi c'è già, dalla parte da cui
 * arriva (`from`), così non passa attraverso nessuno; se sono tutti presi, in quello più lontano da tutti. `fits`: lì non c'è un arredo né un muro.
 */
export function placeAmong(others: readonly At[], [x, z]: At, yaw: number, from: At, fits: (x: number, z: number) => boolean): At {
  const spot = ([right, behind]: Places[number]): At => [x - Math.cos(yaw) * right - Math.sin(yaw) * behind, z + Math.sin(yaw) * right - Math.cos(yaw) * behind]
  const air = (at: At): number => Math.min(...others.map((other) => between(other, at))), out = ([atX, atZ]: At): At => [atX - x, atZ - z]
  for (const places of PLACES) {
    const free = places.map(spot).filter((at) => air(at) >= APART && (places === PLACES[0] || fits(...at)))
    if (free.length) return out(free.reduce((best, at) => (between(at, from) < between(best, from) ? at : best)))
  }
  return out([...PLACES.flat(), ...CROWDED].map(spot).filter((at, i) => i === 0 || fits(...at)).reduce((best, at) => (air(at) > air(best) ? at : best)))
}
/** Un punto a terra. */
export type At = readonly [x: number, z: number]
const between = ([x1, z1]: At, [x2, z2]: At): number => Math.hypot(x1 - x2, z1 - z2)

/** Un angolo riportato fra mezzo giro da una parte e mezzo dall'altra. */
const half = (angle: number): number => angle - Math.PI * 2 * Math.round(angle / (Math.PI * 2))
const within = (angle: number, most: number): number => Math.max(-most, Math.min(most, angle))
const smooth = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }

/** Dice a ognuno di quanto scostarsi. `room`: quanto posto ha da quella parte. */
export function makeRoom(all: readonly Passer[], room: (one: Passer, x: number, z: number) => number): void {
  const together: [Passer, Passer][] = []
  for (const one of all) one.toX = one.toZ = one.toChest = one.toHead = 0
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const one = all[i], other = all[j]
    if (Math.abs(other.x - one.x) > STARTS * 2 || Math.abs(other.z - one.z) > STARTS * 2) continue
    if (alike(one, other)) { together.push([one, other]); pairUp(one, other, room); continue }
    const speedX = one.speedX - other.speedX, speedZ = one.speedZ - other.speedZ, speed = Math.hypot(speedX, speedZ)
    if (speed < TOGETHER) continue
    // la sua destra, per uno che va così: chi va a nord ha a destra l'est
    const rightX = -speedZ / speed, rightZ = speedX / speed
    const x = other.x - one.x - speedX * TAKES, z = other.z - one.z - speedZ * TAKES
    const near = smooth((STARTS - Math.abs((x * speedX + z * speedZ) / speed)) / (STARTS - FULL)), side = x * rightX + z * rightZ
    // ognuno dalla parte in cui già si trova; se sono proprio di fronte, ognuno tiene la sua destra
    const way = side > FACING ? -1 : 1, x1 = rightX * way, z1 = rightZ * way
    face(one, other, near, Math.abs(side), -x1, -z1)
    face(other, one, near, Math.abs(side), x1, z1)
    const need = (HALF * 2 + AIR - Math.abs(side)) * near
    if (need <= 0) continue
    const mine = one.busy || one.holds ? 0 : room(one, x1, z1), his = other.busy || other.holds ? 0 : room(other, -x1, -z1)
    const second = Math.min(his, need - Math.min(mine, need / 2)), first = Math.min(mine, need - second)
    one.toX += x1 * first; one.toZ += z1 * first
    other.toX -= x1 * second; other.toZ -= z1 * second
  }
  // chi ha più persone dalla stessa parte non si scosta comunque più di quanto c'è posto
  for (const one of all) {
    for (const other of one.mates.keys()) if (!alike(one, other) || Math.hypot(other.x - one.x, other.z - one.z) > STARTS) one.mates.delete(other)
    if (one.toX) one.toX = Math.sign(one.toX) * Math.min(Math.abs(one.toX), room(one, Math.sign(one.toX), 0))
    if (one.toZ) one.toZ = Math.sign(one.toZ) * Math.min(Math.abs(one.toZ), room(one, 0, Math.sign(one.toZ)))
    const far = Math.hypot(one.toX, one.toZ)
    if (far > MOST) { one.toX *= MOST / far; one.toZ *= MOST / far }
    one.sideX = one.toX
    one.sideZ = one.toZ
  }
  // chi sta fra due sposta anche l'altro: per questo si ripassa
  for (let again = 0; again < ROUNDS; again++) for (const [one, other] of together) lineUp(one, other, room)
}

/** Camminano tutti e due, dalla stessa parte e alla stessa velocità. In curva chi è davanti è già girato: conta il corpo, che gira piano. */
function alike(one: Passer, other: Passer): boolean {
  const mine = Math.hypot(one.speedX, one.speedZ), his = Math.hypot(other.speedX, other.speedZ)
  return mine > STANDS && his > STANDS && Math.abs(mine - his) < TOGETHER && Math.cos(one.yaw - other.yaw) > ALIKE
}

/**
 * Due che per le regole fanno la stessa strada nello stesso momento, uno dentro l'altro (CL-78): si affiancano, metà per uno, e uno dei due
 * resta mezzo passo indietro. Chi sta a destra lo si decide una volta sola, da come si vedono in quel momento: cambiarlo li farebbe passare
 * uno attraverso l'altro.
 */
function pairUp(one: Passer, other: Passer, room: (one: Passer, x: number, z: number) => number): void {
  const x = other.x - one.x, z = other.z - one.z, far = Math.hypot(x, z)
  if (far > PAIR) return
  const yaw = one.yaw + half(other.yaw - one.yaw) / 2, aheadX = Math.sin(yaw), aheadZ = Math.cos(yaw), rightX = -aheadZ, rightZ = aheadX
  const sideNow = (x + other.asideX - one.asideX) * rightX + (z + other.asideZ - one.asideZ) * rightZ, way = one.mates.get(other) ?? (sideNow < 0 ? -1 : 1)
  one.mates.set(other, way)
  other.mates.set(one, way === 1 ? -1 : 1)
  const along = x * aheadX + z * aheadZ, side = (x * rightX + z * rightZ) * way
  const need = Math.max(0, Math.sqrt(PAIR ** 2 - Math.min(PAIR, Math.abs(along)) ** 2) - side)
  const mine = one.busy || one.holds ? 0 : room(one, -rightX * way, -rightZ * way), his = other.busy || other.holds ? 0 : room(other, rightX * way, rightZ * way)
  const second = Math.min(his, need - Math.min(mine, need / 2)), first = Math.min(mine, need - second)
  one.toX -= rightX * way * first; one.toZ -= rightZ * way * first
  other.toX += rightX * way * second; other.toZ += rightZ * way * second
}

/** Uno dei due sta più indietro: di quanto serve a non toccarsi, visto dove li porta ciò che si è deciso finora. */
function lineUp(one: Passer, other: Passer, room: (one: Passer, x: number, z: number) => number): void {
  const x = other.x + other.toX - one.x - one.toX, z = other.z + other.toZ - one.z - one.toZ
  if (Math.abs(x) > PAIR || Math.abs(z) > PAIR) return
  const yaw = one.yaw + half(other.yaw - one.yaw) / 2, aheadX = Math.sin(yaw), aheadZ = Math.cos(yaw), along = x * aheadX + z * aheadZ, side = z * aheadX - x * aheadZ
  // davanti resta chi lo è per la sua strada
  const first = (other.x - one.x) * aheadX + (other.z - one.z) * aheadZ, front = Math.abs(first) > FACING ? Math.sign(first) : one.mates.get(other) ?? 1
  const need = Math.max(BEHIND, Math.sqrt(PAIR ** 2 - Math.min(PAIR, Math.abs(side)) ** 2)) - along * front
  if (need <= 0) return
  const push = (who: Passer, way: number): void => {
    if (who.busy || who.holds) return
    const before = (who.toX - who.sideX) * aheadX + (who.toZ - who.sideZ) * aheadZ, free = room(who, aheadX * way, aheadZ * way), most = free < MOST ? free : STEP_BACK
    const by = Math.max(-most, Math.min(most, before + (way * need) / 2)) - before
    who.toX += aheadX * by; who.toZ += aheadZ * by
  }
  push(one, -front)
  push(other, front)
}

/**
 * Di quanto gira chi ha un altro accanto: `x` e `z` dicono da che parte gli passa. Chi cammina gli volta il petto, così le spalle occupano meno
 * posto, e la testa accompagna appena; chi è fermo lo guarda.
 */
function face(one: Passer, other: Passer, near: number, side: number, x: number, z: number): void {
  if (one.busy) return
  if (Math.hypot(one.speedX, one.speedZ) > STANDS) {
    const much = near * smooth((BY - side) / (BY - CLOSE)), to = half(Math.atan2(x, z) - one.yaw)
    // di chi si passa accanto tornando indietro, o di spalle, non si sa da che parte girarsi
    const turned = within(to, CHEST) * much * smooth((Math.PI - Math.abs(to)) / (Math.PI / 3))
    if (!one.laden && Math.abs(turned) > Math.abs(one.toChest)) one.toChest = turned
    if (Math.abs(turned) * (ALONG / CHEST) > Math.abs(one.toHead)) one.toHead = turned * (ALONG / CHEST)
  } else {
    const toX = other.x - one.x, toZ = other.z - one.z, to = half(Math.atan2(toX, toZ) - one.yaw)
    const looks = within(to, LOOKS) * smooth((NOTICED - Math.hypot(toX, toZ)) / (NOTICED - SEEN)) * smooth((Math.PI - Math.abs(to)) / (Math.PI / 3))
    if (Math.abs(looks) > Math.abs(one.toHead)) one.toHead = looks
  }
}

/** Un fotogramma: ognuno va verso dove si deve scostare, senza scatti, e si gira. */
export function stepAside(one: Passer, seconds: number): void {
  const near = 1 - Math.exp(-seconds / TAKES)
  const step = (x: number, z: number): At => { const far = Math.hypot(x, z) * near, part = far > FASTEST * seconds ? (near * FASTEST * seconds) / far : near; return [x * part, z * part] }
  const [x, z] = step(one.toX + one.placeX - one.asideX, one.toZ + one.placeZ - one.asideZ), [stoodX, stoodZ] = step(one.placeX - one.stoodX, one.placeZ - one.stoodZ)
  one.asideX += x
  one.asideZ += z
  one.stoodX += stoodX
  one.stoodZ += stoodZ
  const turns = 1 - Math.exp(-seconds / TURNS)
  one.chest += (one.toChest - one.chest) * turns
  one.head += (one.toHead - one.head) * turns
}
