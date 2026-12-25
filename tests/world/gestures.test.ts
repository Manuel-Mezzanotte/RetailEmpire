// I gesti (docs/tecnica/negozio-3d.md, 7.5): riempiono il tempo che danno le regole, ma mai più svelti di come si farebbe davvero (decisione 65).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import type { Motion } from '../../src/shared/motions'
import { ACTION } from '../../src/shared/frame'
import { doorAt, gesturePoint, motionOf, takenAt, timesIn, touchesBy } from '../../src/world/acting'
import { Doors } from '../../src/world/doors'
import type { ShelfNow } from '../../src/world/stock'
import { Stock } from '../../src/world/stock'
import { runningShop } from './running'

const FRAME = 1 / 60
/** I due gesti di modelli.md 8.5, riscritti a mano: prendere da un ripiano aperto, e aprire, prendere e richiudere. */
const TAKE: Motion = { seconds: 1.4, phase: 1, times: 'many', touch: 0.45, canStopAt: 0.8 }
const DOOR: Motion = { seconds: 2.2, phase: 1, times: 'many', touch: 0.45, canStopAt: 0.74, repeat: [0.24, 0.78], door: [0.08, 0.26, 0.76, 0.93] }

/** Il gesto fotogramma per fotogramma. */
function play(seconds: number, motion: Motion, hold?: number): number[] {
  const times = timesIn(seconds, motion, hold)
  return Array.from({ length: Math.ceil(seconds / FRAME) + 1 }, (_, i) => gesturePoint(Math.min(seconds, i * FRAME), motion, times))
}

test('decisione 65: con abbastanza tempo nessun gesto va più svelto del naturale', () => {
  for (const [name, motion] of [['prendere', TAKE], ['aprire e prendere', DOOR]] as const) {
    const natural = FRAME / motion.seconds
    for (let seconds = motion.seconds * (motion.canStopAt ?? 1); seconds < 20; seconds += 0.13) {
      const points = play(seconds, motion)
      for (let i = 1; i < points.length; i++) assert.ok(points[i] - points[i - 1] <= natural * 1.021, `${name} in ${seconds.toFixed(2)} secondi: ${((points[i] - points[i - 1]) / natural).toFixed(2)} volte il naturale`)
      const end = points[points.length - 1]
      // finisce intero; solo se non ci sta perde la coda, dopo il contatto
      if (seconds >= motion.seconds) assert.ok(Math.abs(end - 1) < 1e-6, `${name} in ${seconds.toFixed(2)} secondi si ferma a ${end.toFixed(2)}`)
      else assert.ok(end >= (motion.canStopAt ?? 1) - 0.02)
    }
  }
})

test('decisione 65: se il tempo avanza si finisce il gesto e si aspetta fermi, non si va al rallentatore', () => {
  const points = play(2.6, TAKE)
  // mai sotto l'80% della velocità naturale: 1,4 secondi ne durano al massimo 1,75
  assert.ok(Math.abs(points[Math.ceil(1.75 / FRAME)] - 1) < 1e-6)
  assert.equal(points[points.length - 1], 1)
  assert.equal(timesIn(1.5, TAKE).count, 1)
  assert.equal(timesIn(2.7, TAKE).count, 1, 'due gesti interi ne vogliono 2,8')
  assert.equal(timesIn(2.8, TAKE).count, 2)
  // dietro un'anta si ripete solo la parte di mezzo: 2,2 secondi e poi 1,2 per ogni gesto in più
  assert.equal(timesIn(3.3, DOOR).count, 1)
  assert.equal(timesIn(3.4, DOOR).count, 2)
})

test('decisione 65: chi lavora più svelto accelera di poco; con ancora meno tempo il gesto si taglia, non corre', () => {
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
  // la mano tocca a 0,45 di 1,4 secondi, cioè a 0,63
  assert.deepEqual([1, 2, 3, 4].map((piece) => takenAt(piece, TAKE, times).toFixed(2)), ['0.63', '0.88', '1.13', '1.38'])
  // con più tempo il gesto rallenta, e i pezzi con lui: 0,8 volte il naturale
  assert.deepEqual([1, 2].map((piece) => takenAt(piece, TAKE, timesIn(3, TAKE, 0.25)).toFixed(2)), ['0.79', '1.10'])
  const points = play(seconds, TAKE, 3 * 0.25)
  points.forEach((point, i) => {
    const time = i * FRAME
    if (time > 0.64 && time < 1.37) assert.ok(point >= 0.45 - 1e-6 && point <= 0.59, `a ${time.toFixed(2)} secondi la mano è a ${point.toFixed(2)} del gesto`)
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
  const behind = timesIn(4.6, DOOR), points = play(4.6, DOOR)
  assert.equal(behind.count, 3)
  const open = points.map((point) => doorAt(point, DOOR)), first = open.findIndex((much) => much > 0.99), last = open.findLastIndex((much) => much > 0.99)
  assert.ok(open.slice(first, last).every((much) => much > 0.95), 'fra una presa e l’altra non si chiude')
  assert.equal(open[0], 0)
  assert.ok(open[open.length - 1] < 1e-6)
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

test('negozio-3d, 7.5: un’anta usata da due vale l’apertura più grande, e da sola si chiude piano', () => {
  const doors = new Doors(), now = new Map<string, number>(), tick = (): void => doors.update(FRAME, (slot, part, much) => now.set(`${slot}:${part}`, much))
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
