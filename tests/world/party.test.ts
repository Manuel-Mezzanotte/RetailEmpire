// Chi fa la spesa insieme: resta unito, non entra negli arredi e non scatta (docs/tecnica/negozio-3d.md, 4.4).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellNumber } from '../../src/shared/basics'
import { RealShop } from '../../src/stand-in/world'
import { LONG } from '../../src/world/cart'
import { cellAt, landOf, onGrid } from '../../src/world/grid'
import type { Free, Lead, Point } from '../../src/world/party'
import { Party } from '../../src/world/party'
import { runningShop } from './running'

/** Mezzo corpo, in metri, e un fotogramma. */
const BODY = 0.22, FRAME = 1 / 60
const NOBODY = (): readonly Point[] => []
interface Box { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }
const touches = ({ x, z }: Point, box: Box): boolean => x + BODY > box.minX && x - BODY < box.maxX && z + BODY > box.minZ && z - BODY < box.maxZ
const among = (boxes: readonly Box[]): Free => (from, to) => {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1))
  return Array.from({ length: steps }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / steps, z: from.z + ((to.z - from.z) * (i + 1)) / steps })).every((at) => !boxes.some((box) => touches(at, box)))
}
const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z)

/** Chi guida fa quella strada a tanti metri al secondo, poi si ferma guardando a nord. `seen` vede ogni fotogramma. */
function walk(road: readonly (readonly [number, number])[], { count = 3, boxes = [], speed = 2.25, waits = 2, line = false, drags = false }: { count?: number; boxes?: readonly Box[]; speed?: number; waits?: number; line?: boolean; drags?: boolean } = {}, seen: (party: Party, lead: Lead, before: readonly Point[]) => void = () => undefined): { party: Party; lead: Lead } {
  const [[x, z]] = road, end = road[road.length - 1], rests = { x: end[0], z: end[1], yaw: Math.PI, line }
  let lead: Lead = { x, z, yaw: 0, rests: null, drags }
  const party = new Party(count, lead, among(boxes), NOBODY), step = (): void => {
    const before = party.mates.map(({ x: itsX, z: itsZ }) => ({ x: itsX, z: itsZ }))
    party.update(lead, FRAME, NOBODY)
    seen(party, lead, before)
  }
  for (let i = 1; i < road.length; i++) {
    const [fromX, fromZ] = road[i - 1], [toX, toZ] = road[i], frames = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / speed / FRAME)
    for (let k = 1; k <= frames; k++) {
      lead = { x: fromX + ((toX - fromX) * k) / frames, z: fromZ + ((toZ - fromZ) * k) / frames, yaw: Math.atan2(toX - fromX, toZ - fromZ), rests: i === road.length - 1 ? rests : null, drags }
      step()
    }
  }
  lead = { ...rests, rests, drags: false }
  for (let k = 0; k < waits / FRAME; k++) step()
  return { party, lead }
}
/** Due corsie con uno scaffale in mezzo, lungo sei metri; si gira intorno alla sua testata. */
const SHELF: Box = { minX: 1, maxX: 2, minZ: -6, maxZ: 0 }
const ROUND = [[0.5, -5.5], [0.5, 0.5], [2.5, 0.5], [2.5, -4.5]] as const

test('AS-82: una famiglia resta unita: in cammino a pochi passi da chi guida, ferma a un metro da lui', () => {
  let longest = 0
  const { party, lead } = walk(ROUND, { boxes: [SHELF] }, ({ mates }, at) => { longest = Math.max(longest, ...mates.map((mate) => apart(mate, at))) })
  assert.ok(longest < 2.6, `uno è rimasto indietro di ${longest.toFixed(2)} metri`)
  for (const mate of party.mates) {
    assert.equal(mate.speed, 0)
    assert.ok(apart(mate, lead) > 0.5 && apart(mate, lead) < 1.45, `sta a ${apart(mate, lead).toFixed(2)} metri`)
  }
  for (const [i, one] of party.mates.entries()) for (const other of party.mates.slice(i + 1)) assert.ok(apart(one, other) > 0.44, 'due stanno uno dentro l’altro')
})

test('AS-82: i compagni non attraversano mai un arredo, nemmeno girando intorno a una testata', () => {
  walk(ROUND, { boxes: [SHELF] }, ({ mates }) => { for (const mate of mates) assert.ok(!touches(mate, SHELF), `uno è nello scaffale: ${mate.x.toFixed(2)}, ${mate.z.toFixed(2)}`) })
  // in una corsia larga un metro, con un arredo da ogni parte
  const sides: readonly Box[] = [{ minX: -1, maxX: 0, minZ: -6, maxZ: 6 }, { minX: 1, maxX: 2, minZ: -6, maxZ: 6 }]
  const { party } = walk([[0.5, -5], [0.5, 5]], { boxes: sides }, ({ mates }) => { for (const mate of mates) assert.ok(!sides.some((box) => touches(mate, box))) })
  assert.ok(party.mates.every(({ z }) => z > 3), 'nessuno resta indietro')
})

test('AS-86: nessuno scatta, e nessuno va più del doppio di chi guida', () => {
  walk(ROUND, { boxes: [SHELF] }, ({ mates }, _, before) => {
    mates.forEach((mate, i) => { const speed = apart(mate, before[i]) / FRAME; assert.ok(speed < 4.5, `va a ${speed.toFixed(1)} metri al secondo`) })
  })
})

test('negozio-3d, 4.4: in fila stanno di fianco, e non dove sta chi viene dopo', () => {
  const { party, lead } = walk([[0, 6], [0, 0]], { line: true })
  for (const { x, z } of party.mates) assert.ok(Math.abs(x - lead.x) > 0.44 || Math.abs(z - lead.z) > 1.2 || z < lead.z, `uno sta dietro: ${x.toFixed(2)}, ${z.toFixed(2)}`)
})

test('negozio-3d, 4.4: chi compare è già al suo posto, e chi riparte non torna sui suoi passi', () => {
  const lead: Lead = { x: 0, z: 0, yaw: 0, rests: { x: 0, z: 0, yaw: 0, line: false }, drags: false }, party = new Party(2, lead, among([]), NOBODY)
  assert.ok(party.mates.every((mate) => mate.speed === 0 && apart(mate, lead) > 0.5))
  const before = party.mates.map(({ x, z }) => ({ x, z }))
  party.update(lead, 0.5, NOBODY)
  assert.deepEqual(party.mates.map(({ x, z }) => ({ x, z })), before)
})

test('negozio-3d, 4.4: chi guida torna indietro verso di loro, e loro gli lasciano la strada', () => {
  const rests = { x: 0, z: 0, yaw: Math.PI, line: false }, party = new Party(3, { ...rests, rests, drags: false }, among([]), NOBODY)
  let nearest = Infinity
  for (let k = 1; k < 90; k++) {
    const lead: Lead = { x: 0, z: Math.max(0, k * FRAME * 2.25 - 0.05), yaw: 0, rests: null, drags: false }
    party.update(lead, FRAME, NOBODY)
    nearest = Math.min(nearest, ...party.mates.map((mate) => apart(mate, lead)))
  }
  assert.ok(nearest > 0.3, `gli passa a ${nearest.toFixed(2)} metri`)
})

test('AS-82, AS-86: nel negozio vero una famiglia gira unita, non tocca mai un arredo o un muro, non salta e se ne va insieme', async () => {
  for (const [game, seconds] of [['neighbourhood', 60], ['new-shelves', 45], ['everything', 20]] as const) {
    const shop = await runningShop(0, new RealShop(game)), { play, cast } = shop, { motion, plan: { exits } } = play, { maxZ } = landOf(play.shop.structure.lots)
    /** Da una casella alla sua vicina non si passa: fra le due c'è un muro, o lì un arredo. */
    const shut = (x: number, z: number): boolean => [[0, -BODY, 1], [BODY, 0, 2], [0, BODY, 4], [-BODY, 0, 8]].some(([dx, dz, side]) => {
      const from = cellAt(x, z, 0), to = cellAt(x + dx * 0.95, z + dz * 0.95, 0)
      return onGrid(from) && z + BODY < maxZ && (from.col !== to.col || from.row !== to.row) && !(exits.squad[cellNumber(from)] & side)
    })
    const before = new Map<number, Point>()
    let followed = 0, longest = 0, fastest = 0, most = 0, frames = 0, paused = 0
    shop.run(seconds, () => {
      const rows = new Set(cast.standing.flatMap(({ row }) => cast.together(row).slice(1).map((mate) => `${row} ${mate}`)))
      most = Math.max(most, rows.size)
      for (const pair of rows) {
        const [row, mate] = pair.split(' ').map(Number), x = motion.x[mate], z = motion.z[mate], was = before.get(mate)
        followed++
        longest = Math.max(longest, Math.hypot(x - motion.x[row], z - motion.z[row]))
        if (was && motion.way[mate] > 0) fastest = Math.max(fastest, Math.hypot(x - was.x, z - was.z) / FRAME)
        assert.ok(!shut(x, z), `${game}: uno è contro un arredo o un muro: ${x.toFixed(2)}, ${z.toFixed(2)}`)
        before.set(mate, { x, z })
      }
      for (const mate of before.keys()) if (!motion.isUsed(mate)) before.delete(mate)
      // nessuna riga resta presa da chi non c'è più
      assert.equal(cast.shown.length, cast.standing.length + rows.size)
      // se si ridisegna in pausa nessuno fa un altro pezzo di passo: i piedi andrebbero avanti da soli (PA-46)
      const walking = [...before.keys()].filter((mate) => motion.way[mate] > 0)
      if (frames++ % 30 || !walking.length) return
      paused++
      cast.update(0, true)
      assert.ok(walking.every((mate) => motion.way[mate] === 0), `${game}: in pausa i piedi di un compagno vanno avanti`)
    })
    assert.ok(followed > 2000 && most >= 2 && paused > 3, `${game}: ${followed} posti guardati, ${most} insieme, ${paused} volte in pausa`)
    assert.ok(longest < 3.5, `${game}: uno resta indietro di ${longest.toFixed(2)} metri`)
    assert.ok(fastest < 6, `${game}: uno va a ${fastest.toFixed(1)} metri al secondo`)
  }
})

test('AS-82, AS-89: nel negozio vero chi accompagna gira intorno al carrello della sua famiglia, e non ci passa in mezzo', async () => {
  for (const [game, seconds] of [['everything', 40], ['neighbourhood', 50], ['new-shelves', 30]] as const) {
    const shop = await runningShop(0, new RealShop(game)), { motion } = shop.play, since = new Map<number, number>()
    let looked = 0, longest = 0
    shop.run(seconds, () => {
      for (const { row, what, at: { x, z, turn, scale } } of shop.cast.brought) {
        if (what !== 'cart') continue
        for (const mate of shop.cast.together(row).slice(1)) {
          looked++
          const dx = motion.x[mate] - x, dz = motion.z[mate] - z, ahead = Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)), across = Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn))
          // mezzo corpo dentro la vasca, o di più
          const into = Math.hypot(Math.max(0, ahead - (LONG * scale) / 2), Math.max(0, across - 0.25)) < BODY / 2
          since.set(mate, into ? (since.get(mate) ?? 0) + 1 : 0)
          longest = Math.max(longest, since.get(mate) ?? 0)
        }
      }
    })
    assert.ok(looked > 1_000, `${game}: guardati ${looked} fotogrammi`)
    assert.ok(longest * FRAME < 0.11, `${game}: uno resta nel carrello per ${(longest * FRAME).toFixed(2)} secondi`)
  }
})
