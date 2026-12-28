import assert from 'node:assert/strict'
import test from 'node:test'
import type { Action } from '@/shared/frame'
import { ACTION } from '@/shared/frame'
import { Motion, turnBetween } from '../../src/world/motion'
import { segment } from './shop'

const FRAME = 1 / 60
/** Un metro ogni 0,4 secondi: 2,5 metri al secondo (PA-37). */
const walk = (fromX: number, fromZ: number, toX: number, toZ: number, start: number) =>
  segment(1, { action: ACTION.walk, fromX, fromZ, toX, toZ, start, end: start + Math.hypot(toX - fromX, toZ - fromZ) / 2.5 })

function run(motion: Motion, from: number, to: number, each?: (time: number) => void): void {
  for (let time = from; time < to - 1e-9; time += FRAME) {
    motion.update(time + FRAME, FRAME)
    each?.(time + FRAME)
  }
}

test('PA-37: chi cammina fa 2,5 metri al secondo, e nessuno scatta da un tratto all’altro', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(0, 0, 0, 2, 0), 0, 0)
  motion.push(row, walk(0, 2, 2, 2, 0.8), 0, 0)
  let last = { x: 0, z: 0 }, fastest = 0
  run(motion, 0, 1.6, () => {
    fastest = Math.max(fastest, Math.hypot(motion.x[row] - last.x, motion.z[row] - last.z) / FRAME)
    last = { x: motion.x[row], z: motion.z[row] }
  })
  assert.ok(fastest < 2.6, `velocità massima ${fastest}`)
  run(motion, 1.6, 2.6)
  assert.ok(Math.hypot(motion.x[row] - 2, motion.z[row] - 2) < 0.01)
})

test('negozio-3d, 7.3: gli angoli retti diventano curve, e di lato non ci si scosta mai più di nove centimetri', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(0, 0, 0, 4, 0), 0, 0)
  motion.push(row, walk(0, 4, 4, 4, 1.6), 0, 0)
  let most = 0
  run(motion, 0, 4, () => {
    // quanto è lontano dalla strada: prima si va verso sud, poi verso est
    const away = Math.min(Math.hypot(motion.x[row], Math.max(0, motion.z[row] - 4)), Math.hypot(motion.z[row] - 4, Math.min(0, motion.x[row])))
    most = Math.max(most, away)
  })
  assert.ok(most > 0.05 && most < 0.095, `${most} metri`)
})

test('negozio-3d, 7.3: un tratto nuovo non cancella quello in corso, aspetta il suo turno', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(0, 0, 0, 4, 0), 0, 0)
  run(motion, 0, 0.8)
  // il tratto seguente arriva con quasi un secondo di anticipo
  motion.push(row, walk(0, 4, 4, 4, 1.6), 0, 0.8)
  run(motion, 0.8, 1.5)
  assert.ok(Math.abs(motion.x[row]) < 0.01, `si è mosso di lato: ${motion.x[row]}`)
  assert.equal(motion.waiting(row), 1)
  run(motion, 1.5, 1.7)
  assert.equal(motion.waiting(row), 0)
})

test('negozio-3d, 7.6: un tratto «subito» vuota la fila e parte da dove si è, senza saltare', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(0, 0, 0, 4, 0), 0, 0)
  motion.push(row, walk(0, 4, 0, 8, 1.6), 0, 0)
  run(motion, 0, 1)
  const before = motion.z[row]
  motion.push(row, { ...walk(0, 2.5, 3, 2.5, 1), atOnce: true }, 0, 1)
  motion.update(1 + FRAME, FRAME)
  assert.equal(motion.waiting(row), 0)
  assert.ok(Math.abs(motion.z[row] - before) < 0.05, 'ha fatto un salto')
  run(motion, 1 + FRAME, 3)
  assert.ok(Math.hypot(motion.x[row] - 3, motion.z[row] - 2.5) < 0.01)
})

test('AS-99: ciò che si vede è due decimi indietro: chi cambia idea camminando arriva fin dove era, e non fa uno scatto per recuperare', () => {
  for (const [name, next] of [['torna indietro', walk(0, 2.5, 0, 0, 1)], ['si ferma', segment(1, { fromX: 0, fromZ: 2.5, toX: 1, toZ: 2.5, start: 1, end: 1 })]] as const) {
    const motion = new Motion(), row = motion.add()
    motion.push(row, walk(0, 0, 0, 4, 0), 0, 0)
    motion.push(row, walk(0, 4, 0, 8, 1.6), 0, 0)
    run(motion, 0, 0.8)
    // le regole hanno deciso all'istante 1, e il messaggio arriva quando si sta ancora mostrando 0,8
    motion.push(row, { ...next, atOnce: true }, 0, 0.8)
    let fastest = 0, furthest = 0
    run(motion, 0.8, 2.4, () => { fastest = Math.max(fastest, motion.speed[row]); furthest = Math.max(furthest, motion.z[row]) })
    assert.ok(fastest < 2.6, `${name}: va a ${fastest.toFixed(1)} metri al secondo`)
    assert.ok(furthest > 2.2 && furthest <= 2.5, `${name}: arriva a ${furthest.toFixed(2)}, e il tratto dopo è buttato`)
    assert.ok(Math.abs(motion.z[row] - (name === 'si ferma' ? 2.5 : 0)) < 0.01)
  }
  // in pausa il tempo non passa: chi cambia idea lo fa subito
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(0, 0, 0, 4, 0), 0, 0)
  run(motion, 0, 0.8)
  motion.push(row, segment(1, { atOnce: true, action: ACTION.build, fromX: 0, fromZ: 2.5, toX: 1, toZ: 2.5, start: 1, end: 3 }), 0, 0.8, true)
  assert.equal(motion.action(row), ACTION.build)
})

test('CO-124: in pausa chi viene spostato da una posa si vede già arrivato, e quando il gioco riparte non torna indietro', () => {
  const motion = new Motion(), row = motion.add(), other = motion.add()
  for (const one of [row, other]) motion.push(one, walk(0, 0, 0, 4, 0), 0, 0)
  run(motion, 0, 0.8)
  const aside = { ...walk(0, 2, 3, 2, 0), end: 0.33, atOnce: true }
  motion.push(row, aside, 0.8, 0.8, true)
  assert.deepEqual([motion.x[row], motion.z[row], motion.yaw[row], motion.speed[row], motion.action(row)], [3, 2, Math.PI / 2, 0, ACTION.idle])
  assert.deepEqual([motion.placed[row], motion.placed[other]], [1, 0])
  // il gioco riparte: sta lì finché le regole non gli danno altro da fare, poi va dove dicono
  motion.push(row, { ...walk(3, 2, 3, 6, 0.33) }, 0.8, 0.8)
  run(motion, 0.8, 1.1, () => { assert.deepEqual([motion.x[row], motion.z[row]], [3, 2]) })
  run(motion, 1.1, 4)
  assert.ok(Math.hypot(motion.x[row] - 3, motion.z[row] - 6) < 0.01)
  // chi in pausa smette subito ciò che faceva resta dov'è, e non va nel punto che guarda
  const stopped = motion.add()
  motion.push(stopped, segment(1, { fromX: 7, fromZ: 7, toX: 7, toZ: 8 }), 0, 0)
  motion.push(stopped, segment(1, { atOnce: true, fromX: 7, fromZ: 7, toX: 7, toZ: 6 }), 0, 0, true)
  assert.deepEqual([motion.x[stopped], motion.z[stopped], motion.placed[stopped]], [7, 7, 0])
  // un tratto normale in pausa aspetta; e a gioco acceso chi viene spostato ci va a piedi, senza saltare
  const waiting = motion.add(), moving = motion.add()
  for (const [one, paused] of [[waiting, true], [moving, false]] as const) {
    motion.push(one, segment(1, { fromX: 0, fromZ: 2, toX: 0, toZ: 3 }), 0, 0)
    motion.push(one, { ...aside, atOnce: !paused }, 0, 0, paused)
    assert.deepEqual([motion.x[one], motion.placed[one]], [0, 0])
  }
})

test('negozio-3d, 7.3: di quattro tratti in attesa non se ne perde nessuno; il quinto spinge avanti la fila e si conta', () => {
  const motion = new Motion(), row = motion.add()
  for (let i = 0; i < 5; i++) motion.push(row, walk(0, i, 0, i + 1, i * 0.4), 0, 0)
  assert.equal(motion.waiting(row), 4)
  assert.equal(motion.lost, 0)
  motion.push(row, walk(0, 5, 0, 6, 2), 0, 0)
  assert.equal(motion.lost, 1)
})

test('negozio-3d, 5.1: di chi cammina si sa quanto gli manca a un passaggio, e se attraverserà una riga; dopo un gesto non si sa più', () => {
  const motion = new Motion(), row = motion.add(), step = (action: Action, fromX: number, fromZ: number, toX: number, toZ: number, start: number, end: number): void => { motion.push(row, segment(1, { action, fromX, fromZ, toX, toZ, start, end }), 0, 0) }
  step(ACTION.walk, 0, 0, 3, 0, 1, 2)
  step(ACTION.walk, 3, 0, 3, 4, 2, 3)
  // un passaggio in un muro da nord a sud, a due metri; uno in un muro da ovest a est, a quattro in tutto
  assert.deepEqual([motion.untilCrossing(row, 2, 0, 0.5, false), motion.untilCrossing(row, 3, 1, 0.5, true)], [2, 4])
  assert.deepEqual([motion.untilCrossing(row, 2, 0.8, 0.5, false), motion.untilCrossing(row, 5, 0, 0.5, false)], [Infinity, Infinity], 'di fianco, o più in là')
  assert.deepEqual([[2, -1, 2, 1], [2, 1, 2, 3], [2, 2, 4, 2], [4, 2, 6, 2], [-1, -1, -1, 1]].map(([x1, z1, x2, z2]) => motion.willCross(row, x1, z1, x2, z2)), [true, false, true, false, false])
  step(ACTION.take, 3, 4, 3, 4, 3, 5)
  step(ACTION.walk, 3, 4, 3, 8, 5, 6)
  assert.deepEqual([motion.untilCrossing(row, 3, 6, 0.5, true), motion.willCross(row, 2, 6, 4, 6)], [Infinity, false])
})

test('AS-100: ci si gira in fretta ma non di colpo, e sempre dalla parte più corta', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, segment(1, { fromX: 0, fromZ: 0, toX: 0, toZ: 1 }), 0, 0)
  assert.equal(motion.yaw[row], 0)
  // si gira verso nord-ovest: 135 gradi
  motion.push(row, segment(1, { fromX: 0, fromZ: 0, toX: -1, toZ: -1, start: 0, end: 5 }), 0, 0)
  motion.update(0.1, 0.1)
  assert.ok(Math.abs(motion.yaw[row] + 0.95) < 1e-9, `dopo un decimo di secondo ${motion.yaw[row]}`)
  run(motion, 0.1, 0.5)
  assert.ok(Math.abs(motion.yaw[row] + (3 * Math.PI) / 4) < 1e-6)
  assert.ok(Math.abs(turnBetween(3, -3) - (2 * Math.PI - 6)) < 1e-9)
})

test('negozio-3d, 7.4: il passo avanza con la strada fatta: un ciclo ogni metro e mezzo, più spesso per chi è basso', () => {
  const motion = new Motion(), tall = motion.add(1), small = motion.add(0.8)
  for (const row of [tall, small]) motion.push(row, walk(0, 0, 0, 6, 0), 0, 0)
  let cycles = [0, 0], last = [motion.step[tall], motion.step[small]]
  run(motion, 0, 3, () => {
    const now = [motion.step[tall], motion.step[small]]
    cycles = cycles.map((n, i) => n + ((now[i] - last[i] + 1) % 1))
    last = now
  })
  assert.ok(Math.abs(cycles[0] - 4) < 0.02, `${cycles[0]} cicli in sei metri`)
  assert.ok(Math.abs(cycles[1] - 5) < 0.02, `${cycles[1]} cicli per chi è basso`)
})

test('negozio-3d, 7.3: chi entra compare già al posto giusto, girato dalla parte giusta', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(10, 20, 14, 20, 5), 100, 105.8)
  assert.deepEqual([motion.x[row], motion.z[row]], [12, 20])
  assert.equal(motion.yaw[row], Math.PI / 2)
})

test('negozio-3d, 7.6: chi arriva parte un metro prima, sul marciapiede, e recupera in dieci metri andando un decimo più svelto', () => {
  const motion = new Motion(), row = motion.add(), other = motion.add(), AHEAD = 0.23
  // le regole lo mettono fermo sull'ultima riga, e nello stesso messaggio lo fanno partire verso nord; l'altro fa la stessa strada senza ritardo
  for (const who of [row, other]) {
    motion.push(who, segment(1, { action: ACTION.idle, fromX: 0, fromZ: 20, toX: 0, toZ: 19, start: 0, end: 0 }), 0, -AHEAD)
    motion.push(who, walk(0, 20, 0, 19, 0), 0, -AHEAD)
  }
  motion.comesFrom(row, 0, 21)
  assert.deepEqual([motion.x[row], motion.z[row], motion.yaw[row]], [0, 21, Math.PI])
  let sent = 1, before = 21, fastest = 0, slowest = Infinity, waiting = 0, reached = Infinity
  run(motion, -AHEAD, 6, (time) => {
    // ogni passo arriva quando le regole cominciano il prossimo: per la vista, un quarto di secondo prima
    if (sent < 16 && time >= sent * 0.4 - AHEAD) { for (const who of [row, other]) motion.push(who, walk(0, 20 - sent, 0, 19 - sent, sent * 0.4), 0, time); sent++ }
    const speed = (before - motion.z[row]) / FRAME
    before = motion.z[row]
    if (time < 0) assert.equal(motion.z[row], 21, 'si è mosso prima del suo tratto')
    fastest = Math.max(fastest, speed)
    if (time > 1 && time < 5.8) slowest = Math.min(slowest, speed)
    waiting = Math.max(waiting, motion.waiting(row))
    if (motion.z[row] - motion.z[other] < 0.02) reached = Math.min(reached, time)
  })
  assert.ok(fastest < 2.5 * 1.1 + 0.01 && slowest > 2.49, `va da ${slowest.toFixed(2)} a ${fastest.toFixed(2)} metri al secondo`)
  assert.ok(reached > 3.5 && reached < 4.1, `ha recuperato dopo ${reached.toFixed(1)} secondi`)
  assert.ok(waiting <= 3 && motion.lost === 0, `aspettano ${waiting} tratti`)
})

test('negozio-3d, 7.6: se dopo i primi passi c’è subito un gesto, chi era indietro lo comincia insieme alle regole e non lo finisce dopo', () => {
  const motion = new Motion(), row = motion.add()
  motion.push(row, walk(0, 20, 0, 19, 0), 0, 0)
  motion.comesFrom(row, 0, 21)
  motion.push(row, walk(0, 19, 0, 18, 0.4), 0, 0)
  motion.push(row, segment(1, { action: ACTION.take, fromX: 0, fromZ: 18, toX: 0, toZ: 17, start: 0.8, end: 2.3 }), 0, 0)
  motion.push(row, walk(0, 18, 0, 19, 2.3), 0, 0)
  let began = Infinity, ended = Infinity
  run(motion, 0, 3, (time) => {
    if (motion.action(row) === ACTION.take) began = Math.min(began, time)
    else if (began < Infinity) ended = Math.min(ended, time)
  })
  assert.ok(began > 1 && began < 1.2, `comincia a ${began.toFixed(2)}`)
  assert.ok(ended < 2.33, `finisce a ${ended.toFixed(2)}`)
})
