// I piedi che non scivolano (AS-100), provati con un passo inventato: una suola va indietro quanto il corpo va avanti, poi torna per aria.
import assert from 'node:assert/strict'
import test from 'node:test'
import { ACTION } from '@/shared/frame'
import { Acting } from '../../src/world/acting'
import { Feet } from '../../src/world/feet'
import { Motion, STRIDE } from '../../src/world/motion'
import { segment } from './shop'

const DOWN = [0.08, 0.3] as const, WIDE = 0.11, POSES = 60
/** Dov'è la suola sinistra in un punto del ciclo: quanto è alta e quanto è avanti. */
function sole(u: number): [y: number, z: number] {
  const at = ((u % 1) + 1) % 1, middle = (DOWN[0] + DOWN[1]) / 2
  if (at >= 0.05 && at <= 0.33) return [0, (middle - at) * STRIDE]
  const part = ((at - 0.33 + 1) % 1) / 0.72, from = (middle - 0.33) * STRIDE, to = (middle - 0.05) * STRIDE
  return [0.1 * Math.sin(Math.PI * part), from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * part))]
}
const CLIPS = { walk: { first: 0, last: POSES, seconds: 0.6 }, idle: { first: POSES + 1, last: POSES + 2, seconds: 3.2 } }
/** Due ossa soltanto, i piedi, che si spostano senza girare. */
function model(): ConstructorParameters<typeof Feet>[0] {
  const poses: number[] = []
  const bone = (x: number, y: number, z: number): void => { poses.push(1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z) }
  for (let i = 0; i <= POSES; i++) for (const side of [0, 0.5]) { const [y, z] = sole(i / POSES + side); bone(0, y, z) }
  for (let i = 0; i < 4; i++) bone(0, 0, 0)
  return { poses: Float32Array.from(poses), bones: ['foot_l', 'foot_r'], soles: [[WIDE, 0, 0], [-WIDE, 0, 0]] }
}

const FRAME = 1 / 60
interface Shown { readonly time: number; readonly at: readonly { readonly x: number; readonly z: number; readonly y: number }[] }
/** Fa muovere una persona e dice dove si vedono le sue suole, fotogramma per fotogramma. `locked` spento: i piedi come li dà il movimento. */
function film(tracts: Parameters<typeof segment>[1][], seconds: number, locked = true, height = 1): { frames: Shown[]; feet: Feet; row: number } {
  const motion = new Motion(), acting = new Acting(CLIPS), feet = new Feet(model()), row = motion.add(height), frames: Shown[] = [], real = model()
  for (const tract of tracts) motion.push(row, segment(1, tract), 0, 0)
  for (let time = 0; time < seconds; time += FRAME) {
    motion.update(time, FRAME)
    // chi si ferma finisce il passo: cammina finché il corpo si muove davvero
    const walks = motion.action(row) === ACTION.walk || motion.speed[row] > 0.6
    acting.play(row, walks ? 'walk' : 'idle', walks ? motion.step[row] : 0, FRAME)
    feet.update(row, motion, acting, height, walks ? DOWN : null, FRAME)
    const cos = Math.cos(motion.yaw[row]), sin = Math.sin(motion.yaw[row])
    frames.push({
      time,
      at: ([0, 1] as const).map((side) => {
        // la posa mescolata come la mescola la scheda grafica
        const pose = (line: number, k: number): number => {
          const whole = Math.floor(line), part = line - whole, value = (at: number): number => real.poses[(at * 2 + side) * 12 + k * 4 + 3]
          return part ? value(whole) * (1 - part) + value(whole + 1) * part : value(whole)
        }
        const mixed = (k: number): number => height * (pose(acting.now[row], k) * acting.weight[row] + pose(acting.before[row], k) * (1 - acting.weight[row]) + (k ? 0 : side ? -WIDE : WIDE))
        const x = mixed(0), z = mixed(2), out = row * 4 + side * 2
        return {
          x: motion.x[row] + x * cos + z * sin + (locked ? feet.shift[out] : 0), z: motion.z[row] - x * sin + z * cos + (locked ? feet.shift[out + 1] : 0),
          y: mixed(1) + (locked ? feet.lift[row * 2 + side] : 0),
        }
      }),
    })
  }
  return { frames, feet, row }
}
/** Il più lungo scivolone di un piede che tocca terra, in metri: da quando la tocca a quando si rialza. */
function slide(frames: readonly Shown[], from = 0): number {
  let worst = 0
  for (const side of [0, 1]) {
    let way = 0
    for (let i = 1; i < frames.length; i++) {
      const now = frames[i].at[side], before = frames[i - 1].at[side]
      if (now.y > 0.004 || before.y > 0.004) { way = 0; continue }
      way += Math.hypot(now.x - before.x, now.z - before.z)
      if (frames[i].time >= from) worst = Math.max(worst, way)
    }
  }
  return worst
}
const walk = (fromX: number, fromZ: number, toX: number, toZ: number, start: number, end: number) => ({ action: ACTION.walk, fromX, fromZ, toX, toZ, start, end })
const still = (x: number, z: number, toX: number, toZ: number, start: number) => ({ action: ACTION.idle, fromX: x, fromZ: z, toX: x + toX, toZ: z + toZ, start, end: start })

test('AS-100: sul dritto i piedi non scivolano, né da soli né aiutati', () => {
  for (const speed of [1.75, 2.5, 3]) {
    const { frames } = film([walk(0, 0, 0, speed * 3, 0, 3)], 3)
    // il primo mezzo secondo si sta ancora partendo
    assert.ok(slide(frames, 0.5) < 0.03, `a ${speed} metri al secondo scivola di ${slide(frames, 0.5).toFixed(3)} metri`)
  }
})

test('AS-100: in curva il piede a terra resta dove si è posato', () => {
  // un giro intorno a quattro caselle, a 2,5 metri al secondo
  const corners = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], tracts = corners.slice(1).map(([x, z], i) => walk(corners[i][0], corners[i][1], x, z, i * 0.4, (i + 1) * 0.4))
  const alone = slide(film(tracts, 1.6, false).frames, 0.4), helped = slide(film(tracts, 1.6).frames, 0.4)
  assert.ok(alone > 0.08, `la prova non prova niente: da soli scivolano di ${alone.toFixed(3)}`)
  assert.ok(helped < alone / 3 && helped < 0.04, `da soli ${alone.toFixed(3)} metri, aiutati ${helped.toFixed(3)}`)
})

test('negozio-3d, 7.3: per tenere fermo il piede la gamba si allunga al massimo di 16 centimetri', () => {
  // avanti e indietro: a ogni dietrofront il corpo si allontana dal piede che ha appena posato
  const tracts = [0, 1, 2, 3].map((i) => walk(0, i % 2, 0, (i + 1) % 2, i * 0.4, (i + 1) * 0.4))
  let most = 0
  for (let until = 0.5; until < 1.6; until += FRAME) {
    const { feet, row } = film(tracts, until)
    for (const side of [0, 1]) most = Math.max(most, Math.hypot(feet.shift[row * 4 + side * 2], feet.shift[row * 4 + side * 2 + 1]))
  }
  // un po' di più solo nel fotogramma in cui si rialza
  assert.ok(most < 0.17 && most > 0.12, `${most.toFixed(3)} metri`)
})

test('negozio-3d, 7.3: chi si ferma girandosi verso uno scaffale non si trascina dietro una gamba tesa di traverso', () => {
  let most = 0
  for (let until = 0.8; until < 1.2; until += 0.05) for (const side of [-1, 1]) {
    const tracts = [walk(0, 0, 0, until * 2.5, 0, until), still(0, until * 2.5, side, 0, until)]
    for (let time = until; time < until + 0.8; time += 0.05) {
      const { feet, row } = film(tracts, time)
      for (const foot of [0, 1]) most = Math.max(most, Math.hypot(feet.shift[row * 4 + foot * 2], feet.shift[row * 4 + foot * 2 + 1]))
    }
  }
  assert.ok(most < 0.23, `${most.toFixed(3)} metri`)
})

test('AS-100: chi si ferma posa i piedi e non scivola', () => {
  for (const until of [0.8, 0.9, 1, 1.1, 1.2]) {
    const tracts = [walk(0, 0, 0, until * 2.5, 0, until), still(0, until * 2.5, 0, 1, until)]
    const { frames, feet, row } = film(tracts, until + 1.2)
    const alone = slide(film(tracts, until + 1.2, false).frames, until), helped = slide(frames, until)
    assert.ok(helped < 0.02, `fermo dopo ${until} secondi: scivola di ${helped.toFixed(3)} metri, da solo di ${alone.toFixed(3)}`)
    // un passetto a testa e basta: ognuno va subito dove il corpo si fermerà, non dove sta passando
    for (const side of [0, 1]) {
      const rises = frames.filter(({ time, at }, i) => time > until && at[side].y > 0.004 && frames[i - 1].at[side].y <= 0.004).length
      assert.ok(rises <= 1, `fermo dopo ${until} secondi: il piede ${side ? 'destro' : 'sinistro'} si rialza ${rises} volte`)
    }
    // alla fine i piedi sono al loro posto sotto il corpo, tutti e due a terra
    for (const side of [0, 1]) {
      assert.ok(Math.hypot(feet.shift[row * 4 + side * 2], feet.shift[row * 4 + side * 2 + 1]) <= 0.041)
      assert.equal(feet.lift[row * 2 + side], 0)
    }
  }
})

test('AS-100: chi si gira da fermo fa dei passetti, un piede alla volta', () => {
  for (const [toX, toZ, name] of [[1, 0, 'un quarto di giro'], [0, -1, 'mezzo giro']] as const) {
    const tracts = [still(0, 0, 0, 1, 0), still(0, 0, toX, toZ, 0.5)], { frames, feet, row } = film(tracts, 2)
    const alone = slide(film(tracts, 2, false).frames), helped = slide(frames)
    assert.ok(alone > 0.1, `${name}: la prova non prova niente`)
    assert.ok(helped < 0.01, `${name}: scivola di ${helped.toFixed(3)} metri`)
    for (const { at: [left, right], time } of frames) {
      assert.ok(Math.min(left.y, right.y) < 1e-6, `${name}: a ${time.toFixed(2)} secondi sono tutti e due per aria`)
      assert.ok(Math.hypot(left.x - right.x, left.z - right.z) > 0.08, `${name}: a ${time.toFixed(2)} secondi un piede è sull'altro`)
    }
    assert.ok(Math.hypot(feet.shift[row * 4], feet.shift[row * 4 + 1]) <= 0.041 && feet.lift[row * 2] === 0)
  }
})

test('AS-100: un piede che si sposta non salta mai', () => {
  // cammina, si ferma, si gira, riparte dall'altra parte: in un fotogramma una suola non fa mai più di 13 centimetri, cioè 8 metri al secondo
  const tracts = [walk(0, 0, 0, 2, 0, 0.8), still(0, 2, 1, 0, 0.8), walk(0, 2, 0, 0, 1.3, 2.1), still(0, 0, 0, 1, 2.1)], { frames } = film(tracts, 3)
  for (let i = 1; i < frames.length; i++) for (const side of [0, 1]) {
    const now = frames[i].at[side], before = frames[i - 1].at[side], way = Math.hypot(now.x - before.x, now.z - before.z, now.y - before.y)
    assert.ok(way < 0.13, `a ${frames[i].time.toFixed(2)} secondi il piede ${side ? 'destro' : 'sinistro'} salta di ${way.toFixed(3)} metri`)
  }
})

test('negozio-3d, 7.3: chi entra non eredita i piedi di chi aveva la sua riga', () => {
  const motion = new Motion(), acting = new Acting(CLIPS), feet = new Feet(model()), row = motion.add()
  motion.push(row, segment(1, still(0, 0, 0, 1, 0)), 0, 0)
  motion.update(0, FRAME); acting.play(row, 'idle', 0, FRAME); feet.update(row, motion, acting, 1, null, FRAME)
  motion.remove(row)
  const next = motion.add()
  assert.equal(next, row)
  acting.forget(row); feet.forget(row)
  motion.push(row, segment(2, still(50, 50, 0, 1, 0)), 0, 0)
  motion.update(0, FRAME); acting.play(row, 'idle', 0, FRAME); feet.update(row, motion, acting, 1, null, FRAME)
  assert.deepEqual([...feet.shift.slice(row * 4, row * 4 + 4)], [0, 0, 0, 0])
})
