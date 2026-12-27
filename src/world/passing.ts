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
/** Di fronte per davvero: l'altro non è più a destra o a sinistra di così. */
const FACING = 0.05
/** In quanto tempo ci si scosta: si guarda dove si sarà fra altrettanto. E mai più svelti di così, in metri al secondo. */
const TAKES = 0.1, FASTEST = 1.8

export interface Passer {
  /** Dove lo porta la sua strada, e a che velocità, in metri al secondo. */
  x: number; z: number; speedX: number; speedZ: number
  /** Prende, paga, o ha comunque le mani su qualcosa: non si sposta, e fa tutto l'altro. */
  busy: boolean
  /** Di quanto si deve scostare: lo scrive `makeRoom`. E di quanto lo è già. */
  toX: number; toZ: number
  asideX: number; asideZ: number
}

const smooth = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }

/** Dice a ognuno di quanto scostarsi. `room`: quanto posto ha da quella parte. */
export function makeRoom(all: readonly Passer[], room: (one: Passer, x: number, z: number) => number): void {
  for (const one of all) one.toX = one.toZ = 0
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const one = all[i], other = all[j]
    if (Math.abs(other.x - one.x) > STARTS * 2 || Math.abs(other.z - one.z) > STARTS * 2) continue
    const speedX = one.speedX - other.speedX, speedZ = one.speedZ - other.speedZ, speed = Math.hypot(speedX, speedZ)
    if (speed < TOGETHER) continue
    // la sua destra, per uno che va così: chi va a nord ha a destra l'est
    const rightX = -speedZ / speed, rightZ = speedX / speed
    const x = other.x - one.x - speedX * TAKES, z = other.z - one.z - speedZ * TAKES
    const near = smooth((STARTS - Math.abs((x * speedX + z * speedZ) / speed)) / (STARTS - FULL)), side = x * rightX + z * rightZ
    const need = (HALF * 2 + AIR - Math.abs(side)) * near
    if (need <= 0) continue
    // ognuno dalla parte in cui già si trova; se sono proprio di fronte, ognuno tiene la sua destra
    const way = side > FACING ? -1 : 1, x1 = rightX * way, z1 = rightZ * way
    const mine = one.busy ? 0 : room(one, x1, z1), his = other.busy ? 0 : room(other, -x1, -z1)
    const second = Math.min(his, need - Math.min(mine, need / 2)), first = Math.min(mine, need - second)
    one.toX += x1 * first; one.toZ += z1 * first
    other.toX -= x1 * second; other.toZ -= z1 * second
  }
  // chi ha più persone dalla stessa parte non si scosta comunque più di quanto c'è posto
  for (const one of all) {
    if (one.toX) one.toX = Math.sign(one.toX) * Math.min(Math.abs(one.toX), room(one, Math.sign(one.toX), 0))
    if (one.toZ) one.toZ = Math.sign(one.toZ) * Math.min(Math.abs(one.toZ), room(one, 0, Math.sign(one.toZ)))
    const far = Math.hypot(one.toX, one.toZ)
    if (far > MOST) { one.toX *= MOST / far; one.toZ *= MOST / far }
  }
}

/** Un fotogramma: ognuno va verso dove si deve scostare, senza scatti. */
export function stepAside(one: Passer, seconds: number): void {
  const near = 1 - Math.exp(-seconds / TAKES), x = (one.toX - one.asideX) * near, z = (one.toZ - one.asideZ) * near, far = Math.hypot(x, z), part = far > FASTEST * seconds ? (FASTEST * seconds) / far : 1
  one.asideX += x * part
  one.asideZ += z * part
}
