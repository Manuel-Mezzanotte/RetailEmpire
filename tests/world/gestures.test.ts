// I gesti (docs/tecnica/negozio-3d.md, 7.5): riempiono il tempo che danno le regole, ma mai più svelti di come si farebbe davvero (decisione 65).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import type { Motion } from '../../src/shared/motions'
import { ACTION } from '../../src/shared/frame'
import type { Shift } from '../../src/world/acting'
import { Acting, STILL, doorAt, freeAt, gesturePoint, graspAt, motionOf, shiftAt, takenAt, timesIn, touchAt, touchesBy } from '../../src/world/acting'
import { Doors } from '../../src/world/doors'
import type { ShelfNow } from '../../src/world/stock'
import { Stock } from '../../src/world/stock'
import { bodiesOf } from './bodies'
import { diskModels } from './disk'
import { runningShop } from './running'

const FRAME = 1 / 60
/** I due gesti di modelli.md 8.5, riscritti a mano: prendere da un ripiano aperto, e aprire, prendere e richiudere. */
const TAKE: Motion = { seconds: 1.4, phase: 1, times: 'many', touch: 0.48, canStopAt: 0.8 }
const DOOR: Motion = { seconds: 3, phase: 1, times: 'many', touch: 0.525, canStopAt: 0.74, repeat: [0.36, 0.722], door: [0.142, 0.378, 0.728, 0.95] }

/** Il gesto fotogramma per fotogramma. */
function play(seconds: number, motion: Motion, hold?: number): number[] {
  const times = timesIn(seconds, motion, hold)
  return Array.from({ length: Math.ceil(seconds / FRAME) + 1 }, (_, i) => gesturePoint(Math.min(seconds, i * FRAME), motion, times))
}

test('AS-96: con abbastanza tempo nessun gesto va più svelto del naturale', () => {
  for (const [name, motion] of [['prendere', TAKE], ['aprire e prendere', DOOR]] as const) {
    const natural = FRAME / motion.seconds
    for (let seconds = motion.seconds * (motion.canStopAt ?? 1); seconds < 20; seconds += 0.13) {
      const points = play(seconds, motion)
      for (let i = 1; i < points.length; i++) assert.ok(points[i] - points[i - 1] <= natural * 1.0251, `${name} in ${seconds.toFixed(2)} secondi: ${((points[i] - points[i - 1]) / natural).toFixed(2)} volte il naturale`)
      const end = points[points.length - 1]
      // chi ha aperto un'anta la richiude sempre; davanti a un ripiano aperto l'ultimo può perdere la coda, dopo il contatto
      if (motion.door && seconds >= motion.seconds) assert.ok(Math.abs(end - 1) < 1e-6, `${name} in ${seconds.toFixed(2)} secondi si ferma a ${end.toFixed(2)}`)
      else assert.ok(end >= (motion.canStopAt ?? 1) - 0.025, `${name} in ${seconds.toFixed(2)} secondi si ferma a ${end.toFixed(2)}`)
    }
  }
})

test('AS-96: se il tempo avanza si finisce il gesto e si aspetta fermi, non si va al rallentatore', () => {
  const points = play(2.4, TAKE)
  // mai sotto l'80% della velocità naturale: 1,4 secondi ne durano al massimo 1,75
  assert.ok(Math.abs(points[Math.ceil(1.75 / FRAME)] - 1) < 1e-6)
  assert.equal(points[points.length - 1], 1)
  assert.equal(timesIn(1.5, TAKE).count, 1)
  // due prese vogliono 1,4 secondi più 1,12, perché la seconda può perdere la coda: nei 2,5 di chi sistema dieci pezzi ci stanno
  assert.equal(timesIn(2.45, TAKE).count, 1)
  assert.deepEqual([timesIn(2.5, TAKE).count, timesIn(2.5, TAKE).until, timesIn(2.8, TAKE).until], [2, 0.8, 1])
  // dietro un'anta si ripete solo la parte di mezzo: 3 secondi e poi 1,086 per ogni presa in più, e la coda c'è sempre
  assert.deepEqual([timesIn(3.98, DOOR).count, timesIn(4, DOOR).count, timesIn(4, DOOR).until], [1, 2, 1])
})

test('AS-96: chi lavora più svelto accelera di poco; con ancora meno tempo il gesto si taglia, non corre', () => {
  assert.ok(Math.abs(timesIn(1.12, TAKE).speed - 1) < 1e-9)
  // il dipendente più svelto lavora al 152%: un minuto e mezzo gli dura 0,99 secondi
  const quickest = timesIn(1.5 / 1.52, TAKE).speed
  assert.ok(quickest > 1.1 && quickest < 1.15, `il più svelto va a ${quickest.toFixed(3)} volte il naturale`)
  for (const [name, motion] of [['prendere', TAKE], ['aprire e prendere', DOOR]] as const) for (let seconds = 0.1; seconds < 3; seconds += 0.05) {
    const points = play(seconds, motion)
    for (let i = 1; i < points.length; i++) assert.ok(points[i] - points[i - 1] <= (FRAME / motion.seconds) * 1.1501, `${name} in ${seconds.toFixed(2)} secondi`)
  }
})

test('CL-61: chi prende quattro pezzi uguali ne toglie uno ogni quarto di secondo, con la mano sul ripiano', () => {
  const seconds = 1.4 + 3 * 0.25, times = timesIn(seconds, TAKE, 3 * 0.25)
  // la mano tocca a 0,48 di 1,4 secondi, cioè a 0,67
  assert.deepEqual([1, 2, 3, 4].map((piece) => takenAt(piece, TAKE, times).toFixed(2)), ['0.67', '0.92', '1.17', '1.42'])
  // con più tempo il gesto rallenta, e i pezzi con lui: 0,8 volte il naturale
  assert.deepEqual([1, 2].map((piece) => takenAt(piece, TAKE, timesIn(3, TAKE, 0.25)).toFixed(2)), ['0.84', '1.15'])
  const points = play(seconds, TAKE, 3 * 0.25)
  points.forEach((point, i) => {
    const time = i * FRAME
    if (time > 0.68 && time < 1.41) assert.ok(point >= 0.48 - 1e-6 && point <= 0.61, `a ${time.toFixed(2)} secondi la mano è a ${point.toFixed(2)} del gesto`)
  })
  assert.ok(Math.abs(points[points.length - 1] - 1) < 1e-6)
  // tolto l'ultimo pezzo il gesto riprende da dove era: la mano non salta mai
  for (let i = 1; i < points.length; i++) assert.ok(Math.abs(points[i] - points[i - 1]) < 0.03, `a ${(i * FRAME).toFixed(2)} secondi la mano salta`)
  assert.equal(times.count, 1, 'il gesto è uno solo')
  assert.equal(timesIn(9, TAKE, 3 * 0.25).count, 1, 'chi compra non ricomincia, nemmeno se il tempo avanza')
})

test('ME-63: chi sistema fa tanti gesti quanti ce ne stanno, e a ogni presa compare una parte dei pezzi', () => {
  const times = timesIn(4.5, TAKE)
  assert.equal(times.count, 3)
  const touches = Array.from({ length: 271 }, (_, i) => touchesBy(i * FRAME, TAKE, times))
  assert.deepEqual([...new Set(touches)], [0, 1, 2, 3])
  // tre prese a distanza regolare: 4,5 secondi per tre gesti
  assert.deepEqual([1, 2, 3].map((n) => (touches.indexOf(n) * FRAME).toFixed(1)), ['0.7', '2.2', '3.7'])
  // dietro un'anta l'anta resta aperta fra un pezzo e l'altro
  const behind = timesIn(6, DOOR), points = play(6, DOOR)
  assert.equal(behind.count, 3)
  const open = points.map((point) => doorAt(point, DOOR)), first = open.findIndex((much) => much > 0.99), last = open.findLastIndex((much) => much > 0.99)
  assert.ok(open.slice(first, last).every((much) => much > 0.95), 'fra una presa e l’altra non si chiude')
  assert.equal(open[0], 0)
  assert.ok(open[open.length - 1] < 1e-6)
  // e non fa mai più prese dei pezzi che ha: l'ultima sarebbe a vuoto
  assert.deepEqual([timesIn(4.5, TAKE, undefined, 2).count, timesIn(6, DOOR, undefined, 1).count], [2, 1])
})

test('ME-63: la mano è pronta per il pezzo dopo quando è tornata indietro; dietro un’anta la prima volta quando è aperta', () => {
  // due prese in 2,5 secondi, a 1,008 volte il naturale: tocca a 0,67 e a 2,06, e in mezzo è libera a 1,39
  const open = timesIn(2.5, TAKE), behind = timesIn(4, DOOR), at = (seconds: number): string => seconds.toFixed(2)
  assert.deepEqual([0, 1].map((grasp) => [at(freeAt(grasp, TAKE, open)), at(touchAt(grasp, TAKE, open))]), [['0.00', '0.67'], ['1.39', '2.06']])
  // quattro secondi dietro un'anta, a 1,0215: aperta a 0,378 di tre secondi, e la mano è fuori a 0,722
  assert.deepEqual([0, 1].map((grasp) => [at(freeAt(grasp, DOOR, behind)), at(touchAt(grasp, DOOR, behind))]), [['1.11', '1.54'], ['2.12', '2.60']])
})

test('CL-61, ME-63: nel negozio che va da solo ogni gesto ha il tempo che gli serve', async () => {
  const shop = await runningShop(), { motion, rows } = shop.play, seen = new Map<string, number>()
  let behind = 0
  shop.run(120, () => {
    for (const row of rows.values()) {
      const action = motion.action(row), key = `${row}:${motion.start(row)}`
      if ((action !== ACTION.take && action !== ACTION.stock) || seen.has(key)) continue
      // finché mancano gli altri movimenti la vista fa vedere quello del frigo; senza la coda ne basta il 74%
      const { seconds, canStopAt = 1 } = motionOf('take_mid') ?? motionOf('door_left_mid') ?? { seconds: Infinity }
      const slot = motion.furniture(row), shelf = motion.shelf(row), units = motion.units(row), lasts = motion.end(row) - motion.start(row)
      seen.set(key, (seconds * canStopAt + (action === ACTION.take ? (units - 1) * 0.25 : 0)) / lasts)
      // i tempi decisi il 25 dicembre, riscritti a mano
      const swings = shop.furniture.get(slot)?.model.doors.some(({ kind, boards }) => kind === 'turn' && boards.includes(shelf)) ?? false
      const product = shop.play.shop.furniture.get(slot)?.now.shelves[shelf - 1].product
      if (swings) behind++
      if (action === ACTION.take) assert.ok(Math.abs(lasts - ((swings ? 3 : 1.5) + (units - 1) * 0.25)) < 0.02, `${units} pezzi presi in ${lasts.toFixed(2)} secondi`)
      else if (product) assert.ok(Math.abs(lasts - (Math.ceil((units * getProduct(product).size) / 500) + (swings ? 2 : 0.5))) < 0.02, `${units} pezzi di ${product} sistemati in ${lasts.toFixed(2)} secondi`)
    }
  })
  assert.ok(seen.size > 25 && behind > 3, `solo ${seen.size} gesti, ${behind} dietro un’anta`)
  const fastest = Math.max(...seen.values())
  assert.ok(fastest <= 1.15, `a un gesto servirebbe andare a ${fastest.toFixed(2)} volte il naturale`)
})

test('AS-99: il corpo è dove serve quando le mani toccano, ci va e torna senza scatti, e davanti a un’anta aspetta che sia aperta', () => {
  const there: Shift = { x: 0.3, z: 0 }, higher: Shift = { x: 0, z: 0.2 }, behind = motionOf('door_left_mid'), lift = motionOf('lift_low')
  assert.ok(behind && lift)
  for (const [name, motion, seconds, shifts] of [['un collo', lift, 1, [there]], ['due prese', TAKE, 2.8, [there, higher]], ['dietro un’anta', behind, 4.1, [there, higher]], ['tagliata', TAKE, 1.12, [there]]] as const) {
    const times = timesIn(seconds, motion), at = (passed: number): Shift => shiftAt(passed, motion, times, shifts).now
    assert.equal(times.count, shifts.length, name)
    shifts.forEach((shift, grasp) => {
      const touch = touchAt(grasp, motion, times)
      assert.equal(graspAt(touch, motion, times), grasp)
      assert.ok(Math.hypot(at(touch).x - shift.x, at(touch).z - shift.z) < 1e-9, `${name}: alla presa ${grasp + 1} non è arrivato`)
    })
    assert.deepEqual([at(0), at(seconds)], [STILL, STILL], `${name}: comincia e finisce al suo posto`)
    let fastest = 0
    for (let time = 0; time < seconds; time += FRAME) fastest = Math.max(fastest, Math.hypot(at(time + FRAME).x - at(time).x, at(time + FRAME).z - at(time).z) / FRAME)
    // trenta centimetri in mezzo secondo: un passo tranquillo
    assert.ok(fastest < 1.3, `${name}: si sposta a ${fastest.toFixed(2)} metri al secondo`)
    // l'anta gli passerebbe addosso: finché si apre, e quando comincia a chiudersi, sta al suo posto
    if (!motion.door) continue
    const open = Array.from({ length: Math.ceil(seconds / FRAME) }, (_, i) => doorAt(gesturePoint(i * FRAME, motion, times), motion)), opened = open.findIndex((much) => much > 0.999), closes = open.findLastIndex((much) => much > 0.999)
    assert.ok(opened > 30 && closes > opened)
    open.forEach((_, i) => { if (i < opened || i > closes) assert.ok(Math.hypot(at(i * FRAME).x, at(i * FRAME).z) < 0.005, `${name}: a ${(i * FRAME).toFixed(2)} secondi è avanti, con l’anta che si muove`) })
  }
  // chi compra più pezzi resta lì finché ha tolto l'ultimo
  const times = timesIn(2.15, TAKE, 0.75)
  for (const piece of [1, 2, 3, 4]) assert.deepEqual(shiftAt(takenAt(piece, TAKE, times), TAKE, times, [there]).now, there)
})

test('AS-99: da un movimento all’altro la posa non salta mai, nemmeno ricominciando lo stesso o cambiando idea a metà', () => {
  // una mano sola, che in ogni riga sta in un punto: ferma a 0; avanti e indietro; una presa bassa e una alta, fino a 1 metro e a 1,5
  const clips = { idle: { first: 0, last: 1, seconds: 3 }, scan: { first: 2, last: 12, seconds: 1.2 }, take_mid: { first: 13, last: 23, seconds: 1.4 }, take_high: { first: 24, last: 34, seconds: 1.4 } }
  const wave = (i: number): number => Math.sin((Math.PI * i) / 10), hand = [0, 0, ...Array.from({ length: 11 }, (_, i) => 0.6 + 0.2 * wave(i)), ...Array.from({ length: 11 }, (_, i) => wave(i)), ...Array.from({ length: 11 }, (_, i) => 1.5 * wave(i))]
  const lineAt = (line: number): number => hand[Math.floor(line)] * (1 - (line % 1)) + (line % 1 ? hand[Math.ceil(line)] * (line % 1) : 0), acting = new Acting(clips, (from, to) => Math.abs(lineAt(to) - lineAt(from)))
  const shown = (): number => lineAt(acting.now[0]) * acting.weight[0] + lineAt(acting.before[0]) * (1 - acting.weight[0])
  let before = 0, worst = 0, where = ''
  const go = (what: string, seconds: number, play: (time: number) => void): void => {
    for (let time = 0; time < seconds; time += FRAME) {
      play(time)
      const now = shown(), speed = Math.abs(now - before) / FRAME
      if (speed > worst) { worst = speed; where = `${what}, dopo ${time.toFixed(2)} secondi` }
      before = now
    }
  }
  const scan = (time: number): void => acting.play(0, 'scan', (time / 1.2) % 1, FRAME), idle = (): void => acting.play(0, 'idle', 0, FRAME)
  const reach = (time: number): void => acting.play(0, 'take_mid', time / 1.4, FRAME, 'take_high', 0.5)
  go('fermo', 0.5, idle)
  go('comincia a passare la spesa', 0.7, scan)
  // un altro cliente: lo stesso movimento da capo, con la mano a metà strada
  acting.again(0)
  go('ricomincia', 0.5, scan)
  go('smette', 0.05, idle)
  // le mani sono ancora in alto, e ci restano: non finisce prima di abbassarle
  go('cambia idea a metà del passaggio', 0.6, (time) => { scan(time); assert.ok(shown() > 0.5, `dopo ${time.toFixed(2)} secondi sta ancora smettendo`) })
  go('di nuovo fermo', 0.5, idle)
  // fra due altezze, e interrotto proprio quando la mano tocca
  go('prende', 0.7, reach)
  assert.ok(Math.abs(shown() - 1.25) < 0.05, `la mano è a ${shown().toFixed(2)}, a metà fra le due altezze`)
  go('interrotto', 0.6, idle)
  assert.ok(Math.abs(shown()) < 1e-6)
  // da sola la presa più alta va a 3,4 metri al secondo; con uno scatto ne farebbe quindici
  assert.ok(worst < 5, `${where} la mano fa ${worst.toFixed(1)} metri al secondo`)
})

test('AS-96: in tre minuti di negozio nessuna mano fa uno scatto, e nessuno cammina più svelto del suo passo', async () => {
  const shop = await runningShop(), model = await diskModels().people()
  assert.ok(model)
  const bodies = bodiesOf(shop.cast, model), { motion, rows } = shop.play, before = new Map<number, readonly (readonly number[])[]>()
  let watched = 0
  shop.run(180, () => {
    for (const [who, row] of rows) {
      const action = motion.action(row), doing = Object.entries(ACTION).find(([, number]) => number === action)?.[0]
      if (action === ACTION.drive) continue
      // il cliente più svelto fa 3 metri al secondo (CL-05), e appena arrivato dalla strada un decimo in più (negozio-3d, 7.6)
      assert.ok(motion.speed[row] < 3.35, `${who}, ${doing}: va a ${motion.speed[row].toFixed(1)} metri al secondo`)
      // viste da lui: di quanto si è mosso e girato non c'entra
      const cos = Math.cos(motion.yaw[row]), sin = Math.sin(motion.yaw[row])
      const hands = bodies.palms(row).map(([x, y, z]) => { const dx = x - motion.x[row], dz = z - motion.z[row]; return [dx * cos - dz * sin, y, dx * sin + dz * cos] })
      before.get(row)?.forEach((old, side) => {
        const speed = Math.hypot(...hands[side].map((value, k) => value - old[k])) / FRAME
        // camminando le braccia vanno avanti e indietro a 3,7; il resto è di chi comincia un gesto mentre fa l'ultimo passo
        assert.ok(speed < 5, `${who}, ${doing}: una mano va a ${speed.toFixed(1)} metri al secondo`)
        watched++
      })
      before.set(row, hands)
    }
    for (const row of before.keys()) if (!motion.isUsed(row)) before.delete(row)
  })
  assert.ok(watched > 50_000, `guardate solo ${watched} mani`)
})

test('negozio-3d, 7.5: un’anta usata da due vale l’apertura più grande, e da sola si chiude piano', () => {
  const doors = new Doors(), now = new Map<string, number>(), opened: number[] = [], tick = (): void => doors.update(FRAME, (slot, part, much) => now.set(`${slot}:${part}`, much), (slot) => opened.push(slot))
  doors.want(7, 1, 0.4)
  doors.want(7, 1, 0.9)
  doors.want(7, 2, 0.2)
  tick()
  assert.deepEqual([now.get('7:1'), now.get('7:2')], [0.9, 0.2])
  // uno dei due ha finito: resta aperta quanto serve all'altro, senza sbattere
  doors.want(7, 1, 0.4)
  tick()
  assert.ok((now.get('7:1') ?? 0) > 0.8)
  let frames = 0
  while ((now.get('7:1') ?? 0) > 0 && frames < 200) { tick(); frames++ }
  assert.ok(frames * FRAME > 0.5 && frames * FRAME < 0.75, `si chiude in ${(frames * FRAME).toFixed(2)} secondi`)
  now.clear()
  tick()
  assert.equal(now.size, 0, 'un’anta chiusa non si riscrive più')
  // la guarnizione si stacca una volta sola per anta, quando era chiusa
  assert.deepEqual(opened, [7, 7])
  doors.want(7, 2, 0.1)
  tick()
  assert.deepEqual(opened, [7, 7, 7])
})

test('ME-04: sul ripiano si vede il numero delle regole, più o meno ciò che le mani hanno già mosso', () => {
  const rules: Record<string, ShelfNow> = { '1:1': { product: 'rice', units: 10 }, '1:2': { product: null, units: 0 } }, shown = new Map<string, ShelfNow>()
  const stock = new Stock((slot, shelf) => rules[`${slot}:${shelf}`] ?? null, (slot, shelf, now) => shown.set(`${slot}:${shelf}`, now))
  stock.refresh(1, 1)
  assert.equal(shown.get('1:1')?.units, 10)
  // due clienti insieme sullo stesso ripiano
  stock.move(5, 1, 1, 'rice', -1)
  stock.move(6, 1, 1, 'rice', -2)
  assert.equal(shown.get('1:1')?.units, 7)
  // le regole contano il primo: il suo anticipo si cancella, e il numero non cambia due volte
  rules['1:1'] = { product: 'rice', units: 9 }
  stock.settle(5)
  assert.equal(shown.get('1:1')?.units, 7)
  // il secondo si interrompe: i suoi due pezzi tornano
  stock.settle(6)
  assert.equal(shown.get('1:1')?.units, 9)
  // il primo pezzo su un ripiano vuoto porta con sé il suo prodotto
  stock.move(5, 1, 2, 'flour', 3)
  assert.deepEqual(shown.get('1:2'), { product: 'flour', units: 3 })
  // chi passa a un altro ripiano lascia il primo com'era
  stock.move(5, 1, 1, 'rice', -1)
  assert.deepEqual([shown.get('1:2')?.units, shown.get('1:1')?.units], [0, 8])
  // più pezzi presi di quanti ce ne sono: mai sotto zero
  stock.move(5, 1, 1, 'rice', -30)
  assert.equal(shown.get('1:1')?.units, 0)
})
