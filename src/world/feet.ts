// I piedi (docs/tecnica/negozio-3d.md, 7.3): quello a terra resta dove si è posato, in curva e quando ci si ferma; da fermi, un piede
// fuori posto torna sotto il corpo con un passetto, uno alla volta. Calcolo puro: dice di quanto spostare ogni suola, e la gamba la segue.
import type { Acting } from './acting'
import type { PeopleModel } from './model'
import type { Motion } from './motion'
import { turnBetween } from './motion'

/** Quanto può allungarsi la gamba, in metri: di più il ginocchio si stacca, e chi si gira fermandosi si trascina dietro un piede di traverso. */
const REACH = 0.16
/** Dopo quanta parte del ciclo un piede che si è alzato è tornato al posto che ha nel movimento. */
const BACK = 0.4
/** Da fermi: di quanto un piede può restare fuori posto, quanto dura un passetto e di quanto si alza. Metri e secondi. */
const OFF = 0.04, STEP = 0.2, LIFT = 0.05
/** In quanto si posa il piede che era per aria quando ci si è fermati. */
const LANDING = 0.16
/** Un gesto può avere i suoi passi: un piede che nel movimento sta più in alto di così lo si lascia andare. In quanto perde ciò che gli mancava. */
const RAISED = 0.004, LOSES = 0.15
/** Con un passetto si gira al massimo di un quarto di giro: di più i due piedi finirebbero uno sull'altro. */
const MOST_TURN = Math.PI / 2

/** Che cosa fa un piede: segue il movimento, è a terra, sta facendo un passetto. */
const FREE = 0, DOWN = 1, STEPPING = 2
/** Per ogni piede: dove lo si vede, x e z; da dove è partito, o di quanto era fuori posto quando si è alzato; dove va; a che punto è; quanto si alza. */
const EACH = 8, FROM = 2, TO = 4, PART = 6, HIGH = 7

const smooth = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }

export class Feet {
  /** Per ogni riga, di quanto spostare la suola sinistra e la destra: x, z, x, z. */
  shift = new Float32Array(0)
  /** Per ogni riga, di quanto alzarle. */
  lift = new Float32Array(0)

  /** Dove sono le due suole in ogni posa, in una persona alta il giusto: x, y e z della sinistra, poi della destra. */
  private readonly soles: Float32Array
  private state = new Uint8Array(0)
  private memory = new Float64Array(0)
  /** Chi è appena entrato, o tornato vicino: i piedi partono da dove li mette il movimento. */
  private fresh = new Uint8Array(0)
  /** Le due suole adesso, x e z: si riscrive a ogni persona. */
  private readonly here = new Float64Array(4)

  constructor({ poses, bones, soles }: Pick<PeopleModel, 'poses' | 'bones' | 'soles'>) {
    const step = bones.length * 12, lines = poses.length / step, feet = [bones.indexOf('foot_l'), bones.indexOf('foot_r')]
    this.soles = new Float32Array(lines * 6)
    for (let line = 0; line < lines; line++) {
      for (let side = 0; side < 2; side++) {
        const at = line * step + feet[side] * 12, [x, y, z] = soles[side]
        for (let k = 0; k < 3; k++) this.soles[line * 6 + side * 3 + k] = poses[at + k * 4] * x + poses[at + k * 4 + 1] * y + poses[at + k * 4 + 2] * z + poses[at + k * 4 + 3]
      }
    }
  }

  /** Chi entra, o torna vicino alla telecamera, non ha ancora posato i piedi. */
  forget(row: number): void {
    if (row >= this.fresh.length) this.grow(row + 1)
    this.fresh[row] = 1
    this.shift.fill(0, row * 4, row * 4 + 4)
    this.lift.fill(0, row * 2, row * 2 + 2)
  }

  /** Un fotogramma. `down`: in che parte del ciclo il piede sinistro sta a terra, per chi cammina; `null` per chi sta fermo o fa un gesto. */
  update(row: number, motion: Motion, acting: Acting, height: number, down: readonly [number, number] | null, seconds: number): void {
    if (row >= this.fresh.length) this.grow(row + 1)
    const { shift, state, memory, here } = this, first = this.fresh[row] === 1, x = motion.x[row], z = motion.z[row], yaw = motion.yaw[row]
    this.fresh[row] = 0
    for (let side = 0; side < 2; side++) {
      const foot = row * 2 + side, at = foot * EACH
      here[side * 2] = this.across(row, acting, side, height, acting.weight[row], x, yaw)
      here[side * 2 + 1] = this.along(row, acting, side, height, acting.weight[row], z, yaw)
      if (!first) continue
      state[foot] = down ? FREE : DOWN
      memory.fill(0, at, at + EACH)
      memory[at] = here[side * 2]; memory[at + 1] = here[side * 2 + 1]
      memory[at + PART] = 1
    }
    for (let side = 0; side < 2; side++) {
      const foot = row * 2 + side, at = foot * EACH, out = row * 4 + side * 2
      this.lift[foot] = 0
      if (down) this.walk(foot, at, side, (motion.step[row] + side * 0.5) % 1, motion.way[row], down)
      else this.stand(row, foot, at, side, motion, acting, height, seconds)
      shift[out] = memory[at] - here[side * 2]
      shift[out + 1] = memory[at + 1] - here[side * 2 + 1]
    }
  }

  /** `u`: a che punto del suo ciclo è questo piede; `way`: quanta parte di ciclo è passata in questo fotogramma. */
  private walk(foot: number, at: number, side: number, u: number, way: number, [from, until]: readonly [number, number]): void {
    const { state, here } = this, x = here[side * 2], z = here[side * 2 + 1]
    if (u >= from && u < until) {
      // si posa dove lo si vedeva: da lì la gamba arriva fino a un certo punto, oltre il piede la segue
      state[foot] = DOWN
      this.within(at, x, z)
      return
    }
    this.follow(foot, at, x, z, way / BACK)
  }
  /** Il piede sta dove arriva la gamba: mai più lontano di così da dove lo mette il movimento, che è `x`, `z`. */
  private within(at: number, x: number, z: number): void {
    const { memory } = this, dx = memory[at] - x, dz = memory[at + 1] - z, far = Math.hypot(dx, dz), part = far > REACH ? REACH / far : 1
    memory[at] = x + dx * part
    memory[at + 1] = z + dz * part
  }
  /** Un piede per aria va dove dice il movimento; ciò che gli mancava lo perde per strada, `part` alla volta. */
  private follow(foot: number, at: number, x: number, z: number, part: number): void {
    const { state, memory } = this
    if (state[foot] !== FREE) {
      state[foot] = FREE
      memory[at + FROM] = memory[at] - x
      memory[at + FROM + 1] = memory[at + 1] - z
      memory[at + PART] = 0
    }
    memory[at + PART] += part
    const left = 1 - smooth(memory[at + PART])
    memory[at] = x + memory[at + FROM] * left
    memory[at + 1] = z + memory[at + FROM + 1] * left
  }

  private stand(row: number, foot: number, at: number, side: number, motion: Motion, acting: Acting, height: number, seconds: number): void {
    const { state, memory, here } = this
    // davanti a un'anta il movimento fa un passo indietro da solo
    if (this.at(acting.now[row], side * 3 + 1) > RAISED) { this.follow(foot, at, here[side * 2], here[side * 2 + 1], seconds / LOSES); return }
    if (state[foot] !== STEPPING) {
      // dove deve stare: nella posa verso cui si va, con il corpo già arrivato e girato, al massimo di un quarto di giro alla volta
      const yaw = motion.yaw[row], turn = Math.max(-MOST_TURN, Math.min(MOST_TURN, turnBetween(yaw, motion.restYaw(row))))
      const x = this.across(row, acting, side, height, 1, motion.standX(row), yaw + turn), z = this.along(row, acting, side, height, 1, motion.standZ(row), yaw + turn)
      const off = Math.hypot(memory[at] - x, memory[at + 1] - z), flying = state[foot] === FREE
      // uno alla volta: l'altro intanto regge il corpo. Chi è per aria si posa comunque; e se l'altro si sta già posando, chi ha la gamba tesa non aspetta
      const other = foot ^ 1, lands = state[other] === STEPPING && memory[other * EACH + HIGH] === 0 && Math.hypot(memory[at] - here[side * 2], memory[at + 1] - here[side * 2 + 1]) > REACH
      if (!flying && (off <= OFF || (state[other] !== DOWN && !lands))) return
      state[foot] = STEPPING
      memory[at + FROM] = memory[at]; memory[at + FROM + 1] = memory[at + 1]
      memory[at + TO] = x; memory[at + TO + 1] = z
      memory[at + PART] = 0
      memory[at + HIGH] = flying ? 0 : LIFT
    }
    const high = memory[at + HIGH], part = Math.min(1, memory[at + PART] + seconds / (high ? STEP : LANDING))
    memory[at + PART] = part
    // chi era per aria non si ferma di colpo: arriva svelto e rallenta
    const near = high ? smooth(part) : 1 - (1 - part) * (1 - part)
    memory[at] = memory[at + FROM] + (memory[at + TO] - memory[at + FROM]) * near
    memory[at + 1] = memory[at + FROM + 1] + (memory[at + TO + 1] - memory[at + FROM + 1]) * near
    this.within(at, here[side * 2], here[side * 2 + 1])
    this.lift[foot] = high * Math.sin(Math.PI * part)
    if (part >= 1) state[foot] = DOWN
  }

  /** Dove il movimento mette una suola nel negozio, di traverso (x) e in lungo (z). `now`: quanto conta la posa di adesso. */
  private across(row: number, acting: Acting, side: number, height: number, now: number, x: number, yaw: number): number {
    return x + height * (this.sole(row, acting, side * 3, now) * Math.cos(yaw) + this.sole(row, acting, side * 3 + 2, now) * Math.sin(yaw))
  }
  private along(row: number, acting: Acting, side: number, height: number, now: number, z: number, yaw: number): number {
    return z + height * (this.sole(row, acting, side * 3 + 2, now) * Math.cos(yaw) - this.sole(row, acting, side * 3, now) * Math.sin(yaw))
  }
  private sole(row: number, acting: Acting, k: number, now: number): number {
    const own = this.at(acting.now[row], k)
    return now < 1 ? own * now + this.at(acting.before[row], k) * (1 - now) : own
  }
  private at(line: number, k: number): number {
    const whole = Math.floor(line), part = line - whole, value = this.soles[whole * 6 + k]
    return part ? value + (this.soles[whole * 6 + 6 + k] - value) * part : value
  }
  /** Quanto è alta da terra una suola che si vede, con il movimento e il passetto: serve alle prove. */
  above(row: number, side: 0 | 1, acting: Acting, height: number): number { return height * this.sole(row, acting, side * 3 + 1, acting.weight[row]) + this.lift[row * 2 + side] }

  private grow(rows: number): void {
    const size = Math.max(32, rows * 2)
    const bigger = <T extends Float32Array | Float64Array | Uint8Array>(old: T, next: T): T => { next.set(old); return next }
    this.shift = bigger(this.shift, new Float32Array(size * 4)); this.lift = bigger(this.lift, new Float32Array(size * 2))
    this.state = bigger(this.state, new Uint8Array(size * 2)); this.memory = bigger(this.memory, new Float64Array(size * 2 * EACH))
    this.fresh = bigger(this.fresh, new Uint8Array(size).fill(1))
  }
}
