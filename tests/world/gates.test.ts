// Le porte dell'edificio (docs/tecnica/negozio-3d.md, 5.1): quando si aprono, da che parte, e che nessuno ci sbatte contro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mesh } from 'three'
import { ACTION } from '../../src/shared/frame'
import type { StructureLook } from '../../src/shared/frame'
import { COLUMNS, ROWS, cellNumber } from '../../src/shared/basics'
import { RealShop } from '../../src/stand-in/world'
import { Building, BUILDING_COLORS } from '../../src/world/building'
import type { Gate } from '../../src/world/gates'
import { Gates } from '../../src/world/gates'
import { Wardrobe } from '../../src/world/materials'
import type { Pack } from '../../src/world/model'
import { Motion } from '../../src/world/motion'
import { Palette } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { runningShop } from './running'
import { segment } from './shop'

const FRAME = 1 / 60
/** Le due ante di una porta in un muro a sud, larga da x 9 a x 11: l'interno è verso nord. Una persona sta nel mezzo della sua casella. */
const LEFT: Gate = { key: 'sinistra', x: 9.5, z: 20, half: 0.5, hinge: [9.08, 20], long: 0.92, into: [0, -1] }
const RIGHT: Gate = { ...LEFT, key: 'destra', x: 10.5, hinge: [10.92, 20] }

type Way = readonly (readonly [x: number, z: number])[]
/** Qualcuno che va da un punto all'altro a 2,5 metri al secondo, e poi resta lì. */
function goer(motion: Motion, way: Way, start = 0): number {
  const row = motion.add()
  let time = start
  for (let i = 1; i < way.length; i++) {
    const [[fromX, fromZ], [toX, toZ]] = [way[i - 1], way[i]], end = time + Math.hypot(toX - fromX, toZ - fromZ) / 2.5
    motion.push(row, segment(1, { action: ACTION.walk, fromX, fromZ, toX, toZ, start: time, end }), 0, 0)
    time = end
  }
  return row
}
/** Quanto sono aperte le due ante, fotogramma per fotogramma, mentre qualcuno fa queste strade. `z` è dov'è il primo. */
function watch(ways: readonly Way[], seconds = 4): { readonly left: number; readonly right: number; readonly z: number }[] {
  const gates = new Gates(), motion = new Motion(), rows = ways.map((way) => goer(motion, way)), seen: { left: number; right: number; z: number }[] = []
  gates.set([LEFT, RIGHT])
  for (let time = FRAME; time < seconds; time += FRAME) {
    motion.update(time, FRAME)
    gates.update(motion, 0, FRAME, () => {})
    seen.push({ left: gates.at(0).much, right: gates.at(1).much, z: motion.z[rows[0]] })
  }
  return seen
}
const furthest = (values: readonly number[]): number => values.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)
const IN: Way = [[10.5, 24], [10.5, 16]], OUT: Way = [[10.5, 16], [10.5, 24]]

test('negozio-3d, 5.1: un’anta comincia ad aprirsi quando manca un metro e mezzo, è aperta quando ci si passa, e si richiude dietro', () => {
  const seen = watch([IN]), first = seen.findIndex(({ right }) => right !== 0), crossed = seen.findIndex(({ z }) => z < 20)
  assert.ok(Math.abs(seen[first].z - 21.5) < 0.1, `comincia a ${(seen[first].z - 20).toFixed(2)} metri`)
  assert.ok(seen[crossed].right > 0.99, `ci passa con l'anta aperta a ${seen[crossed].right.toFixed(2)}`)
  const clear = seen.findIndex(({ z }) => z < 18.8), closed = seen.findIndex(({ right }, i) => i > crossed && right === 0)
  assert.ok(closed > 0 && (closed - clear) * FRAME < 1, `chiusa ${((closed - clear) * FRAME).toFixed(2)} secondi dopo`)
  assert.ok(seen.slice(closed).every(({ right }) => right === 0))
})

test('negozio-3d, 5.1: un’anta parte e si ferma piano, senza scatti, e si chiude più piano di come si apre', () => {
  const steps = watch([IN]).map(({ right }, i, all) => (right - (i ? all[i - 1].right : 0)) * 95)
  assert.ok(steps.every((step, i) => Math.abs(step - (i ? steps[i - 1] : 0)) < 0.7), 'uno scatto')
  // 95 gradi in mezzo secondo e in otto decimi
  assert.ok(Math.abs(Math.max(...steps) - 4.75) < 0.1 && Math.abs(Math.min(...steps) + 2.97) < 0.1, `${Math.max(...steps)} ${Math.min(...steps)}`)
})

test('negozio-3d, 5.1: si apre dalla parte opposta a chi arriva, da dentro e da fuori', () => {
  assert.deepEqual([IN, OUT].map((way) => furthest(watch([way]).map(({ right }) => right))), [1, -1])
})

test('negozio-3d, 5.1: si apre solo l’anta davanti a cui si passa; chi passa nel mezzo le apre tutte e due', () => {
  assert.equal(furthest(watch([IN]).map(({ left }) => left)), 0)
  const both = watch([[[10.1, 24], [10.1, 16]]])
  assert.deepEqual([furthest(both.map(({ left }) => left)), furthest(both.map(({ right }) => right))], [1, 1])
})

test('negozio-3d, 5.1: chi ci passa davanti, o si ferma lì accanto, non la apre; chi ci gira all’ultimo passo sì', () => {
  const still = (way: Way): boolean => watch([way]).every(({ left, right }) => left === 0 && right === 0)
  assert.ok(still([[6, 19.5], [14, 19.5]]), 'lungo il muro, da dentro')
  assert.ok(still([[6, 20.5], [14, 20.5]]), 'lungo il muro, da fuori')
  assert.ok(still([[10.5, 17], [10.5, 19.5]]), 'si ferma lì davanti')
  assert.ok(still([[12.5, 24], [12.5, 16]]), 'di là dal muro, accanto alla porta')
  const seen = watch([[[6, 19.5], [10.5, 19.5], [10.5, 23]]]), crossed = seen.findIndex(({ z }) => z > 20)
  assert.ok(seen[crossed].right < -0.7, `${seen[crossed].right.toFixed(2)}`)
})

test('negozio-3d, 5.1: se di là c’è qualcuno fermo gli si apre incontro, e prima: quando lui arriva l’anta è già tutta aperta', () => {
  // come all'inizio di una partita: il proprietario sta fermo subito dietro la porta
  const owner: Way = [[9.5, 19.5], [9.5, 19.5]], entering = watch([[[9.5, 25], [9.5, 19.9]], owner])
  assert.equal(furthest(entering.map(({ left }) => left)), -1)
  const open = entering.findIndex(({ left }) => left === -1), reached = entering.findIndex(({ z }) => z < 20 + Math.sqrt((0.92 + 0.26) ** 2 - 0.42 ** 2))
  assert.ok(open > 0 && open <= reached, `aperta al fotogramma ${open}, raggiunta al ${reached}`)
  // chi è già troppo vicino perché l'anta faccia in tempo a girargli davanti la vede aprirsi dall'altra parte
  assert.equal(furthest(watch([[[9.5, 21.9], [9.5, 19.9]], owner]).map(({ left }) => left)), 1)
  // dall'altra anta si entra come sempre
  const beside = watch([IN, owner])
  assert.deepEqual([furthest(beside.map(({ left }) => left)), furthest(beside.map(({ right }) => right))], [0, 1])
})

test('negozio-3d, 5.1: chi appena passato gira dalla parte del cardine trova l’anta già scostata fin contro il muro; chi gira dall’altra no', () => {
  const near = watch([[[10.5, 16], [10.5, 20.5], [14, 20.5]]]), far = watch([[[10.5, 16], [10.5, 20.5], [6, 20.5]]])
  assert.ok(Math.abs(furthest(near.map(({ right }) => right)) + 180 / 95) < 1e-9 && furthest(far.map(({ right }) => right)) === -1)
  assert.equal(near[near.length - 1].right, 0)
})

test('negozio-3d, 5.1: con uno dietro l’altro resta aperta, e finché c’è qualcuno dove è girata non si chiude', () => {
  const seen = watch([[[10.5, 24], [10.5, 14]], [[10.5, 26], [10.5, 14]]]), from = seen.findIndex(({ right }) => right === 1), to = seen.findLastIndex(({ right }) => right === 1)
  assert.ok(from > 0 && seen.slice(from, to).every(({ right }) => right === 1) && (to - from) * FRAME > 1)
  assert.equal(watch([[[10.5, 24], [10.5, 19.3]]], 6).pop()?.right, 1)
  // chi si è fermato proprio nel passaggio, da una parte o dall'altra del mezzo, se la troverebbe addosso
  assert.deepEqual([20.15, 19.85].map((z, i) => watch([[IN, OUT][i], [[10.5, z], [10.5, z]]], 6).pop()?.right), [1, -1])
})

test('negozio-3d, 5.1: al piano di sopra non si apre per chi passa di sotto; e quando il muro si rifà resta aperta com’era', () => {
  const gates = new Gates(), motion = new Motion()
  gates.set([RIGHT])
  goer(motion, [[10.5, 21], [10.5, 14]])
  const pass = (floor: number, frames: number, from: number): void => { for (let i = 1; i <= frames; i++) { motion.update(from + i * FRAME, FRAME); gates.update(motion, floor, FRAME, () => {}) } }
  pass(1, 6, 0)
  assert.equal(gates.at(0).much, 0)
  pass(0, 18, 0.1)
  const open = gates.at(0).much
  assert.ok(open > 0.3)
  gates.set([{ ...RIGHT, key: 'nuova' }, RIGHT])
  assert.deepEqual([gates.at(0).much, gates.at(1).much], [0, open])
})

test('negozio-3d, 5.1: in pausa le ante restano come sono', () => {
  const gates = new Gates(), motion = new Motion(), moved: number[] = []
  gates.set([RIGHT])
  goer(motion, [[10.5, 21], [10.5, 14]])
  for (let i = 1; i <= 12; i++) { motion.update(i * FRAME, FRAME); gates.update(motion, 0, FRAME, () => {}) }
  const open = gates.at(0).much
  gates.update(motion, 0, 0, (index) => { moved.push(index) })
  assert.ok(open > 0)
  assert.deepEqual([gates.at(0).much, moved], [open, []])
})

// ------------------------------------------------------------ con i pezzi veri
const PACK = await diskModels().pack('building') as Pack
const make = () => new Building(PACK, new Palette(), new Wardrobe(LEVELS.high, new Palette()), () => ({ ...BUILDING_COLORS, band: '#00836b', trim: '#f08019' }))
/** Una stanza di 8 × 8 caselle con una porta a due ante a sud e una interna, da ovest a est, verso un'altra stanza. */
function house(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS), edges: StructureLook['edges'][number][] = [], put = (col: number, row: number, side: 'north' | 'west', piece: string): void => { edges.push({ edge: { col, row, floor: 0, side }, piece, opens: false, back: 0 }) }
  for (let col = 20; col < 28; col++) for (let row = 20; row < 28; row++) rooms[cellNumber({ col, row, floor: 0 })] = col < 24 ? 1 : 2
  put(21, 28, 'north', 'structure-door')
  put(24, 23, 'west', 'structure-interior-door')
  return { rooms: [rooms], uses: ['sales', 'back'], edges, floorTints: [], wallTints: [], lots: [], dockCells: [], truckPath: [] }
}
type Flat = readonly [x: number, z: number]
/** Ogni anta come la mette la scheda grafica: i suoi vertici, girati intorno al cardine. Il conto dello shader rifatto qui. */
function leavesOf(building: Building): Map<number, Flat[]> {
  const { image: { data } } = building.recipe.uniforms.uLeaves.value as { image: { data: Float32Array } }, leaves = new Map<number, Flat[]>()
  for (const child of building.group.children) {
    const { position, aRows } = (child as Mesh).geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const leaf = Math.floor(aRows.getY(i) / 32)
      if (!leaf) continue
      // cinque numeri per riga, quattro parti ognuno: il cardine è il secondo
      const [hingeX, hingeZ, angle] = data.subarray(leaf * 20 + 4, leaf * 20 + 7), x = position.getX(i) - hingeX, z = position.getZ(i) - hingeZ, cos = Math.cos(angle), sin = Math.sin(angle)
      const list = leaves.get(leaf) ?? []
      leaves.set(leaf, list)
      list.push([hingeX + x * cos + z * sin, hingeZ - x * sin + z * cos])
    }
  }
  return leaves
}
const span = (points: readonly Flat[], axis: 0 | 1): [number, number] => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))]

test('modelli, 3.2: da chiuse le ante riempiono l’apertura, una per parte; aperte stanno di fianco, tutte da dentro o tutte da fuori', () => {
  const building = make(), motion = new Motion()
  building.show(house(), 0)
  // la porta a sud va da x 20 a x 22, nel muro spesso 16 centimetri fuori dalla riga 27; quella interna da z 22 a z 23, sulla linea x 23
  const [left, right, inner] = leavesOf(building).values()
  const near = (actual: readonly number[], wanted: readonly number[]): void => { actual.forEach((value, i) => { assert.ok(Math.abs(value - wanted[i]) < 0.02, `${actual.join()} invece di ${wanted.join()}`) }) }
  near([...span(left, 0), ...span(right, 0)].sort((a, b) => a - b), [20.075, 20.99, 21.01, 21.925])
  near(span(inner, 1), [22.07, 22.91])
  for (const leaf of [left, right]) near([(span(leaf, 1)[0] + span(leaf, 1)[1]) / 2], [27.08])
  for (const x of [20.5, 21.5]) goer(motion, [[x, 29.5], [x, 24]])
  goer(motion, [[21.5, 22.5], [25, 22.5]])
  for (let i = 1; i < 56; i++) { motion.update(i * FRAME, FRAME); building.pass(motion, 0, FRAME) }
  const open = [...leavesOf(building).values()]
  for (const leaf of open.slice(0, 2)) assert.ok(span(leaf, 1)[0] < 26.2 && span(leaf, 1)[1] < 27.2 && (span(leaf, 0)[1] < 20.25 || span(leaf, 0)[0] > 21.75), `chi entra non le trova aperte verso dentro: ${[...span(leaf, 0), ...span(leaf, 1)].join()}`)
  assert.ok(span(open[2], 0)[1] > 23.8 && span(open[2], 0)[0] > 22.9)
})

/** Quanto è lontano un punto dalla parte più vicina di un'anta, vista dall'alto. */
function apart([x, z]: Flat, leaf: readonly Flat[]): number { return Math.min(...leaf.map(([leafX, leafZ]) => Math.hypot(leafX - x, leafZ - z))) }

test('AS-145: chi gira appena fuori fa scostare l’anta fin contro la facciata: ci sta davanti, non dentro al muro', () => {
  const building = make(), motion = new Motion()
  building.show(house(), 0)
  goer(motion, [[21.5, 24], [21.5, 27.5], [25, 27.5]])
  let most = 0, flat: [number, number] = [0, 0]
  for (let i = 1; i < 240; i++) {
    motion.update(i * FRAME, FRAME)
    building.pass(motion, 0, FRAME)
    const right = [...leavesOf(building).values()][1], [from, to] = span(right, 1)
    if (span(right, 0)[1] > most) { most = span(right, 0)[1]; flat = [from, to] }
  }
  // il cardine è a x 21,925; la faccia di fuori del muro a z 27,16
  assert.ok(most > 22.8 && flat[0] > 27.16 && flat[1] < 27.33, `${most.toFixed(2)}: da ${flat[0].toFixed(3)} a ${flat[1].toFixed(3)}`)
})

test('AS-145: un’anta non passa mai attraverso chi va e viene, da nessuna delle due parti', () => {
  const still: Way = [[20.5, 26.5], [20.5, 26.5]]
  const ways: readonly (readonly Way[])[] = [
    [[[20.5, 30], [20.5, 24]]], [[[21.5, 30], [21.5, 24]]], [[[20.5, 24], [20.5, 30]]], [[[21.5, 24], [21.5, 30]]], [[[21.5, 22.5], [26, 22.5]]], [[[25.5, 22.5], [21, 22.5]]], [[[22.5, 25], [22.5, 22.5], [26, 22.5]]],
    // appena fuori, o appena dentro, girano lungo il muro
    [[[21.5, 24], [21.5, 27.5], [25, 27.5]]], [[[20.5, 24], [20.5, 27.5], [17, 27.5]]], [[[20.5, 30], [20.5, 26.5], [17, 26.5]]], [[[21.5, 22.5], [23.5, 22.5], [23.5, 19]]],
    // uno sta fermo dietro la porta, come il proprietario quando si apre una partita, e si entra dall'altra anta o dalla sua
    [[[21.5, 31], [21.5, 24]], still], [[[20.5, 31], [20.5, 26.9]], still],
    // uno entra e uno esce, ognuno dalla sua anta
    [[[21.5, 30], [21.5, 24]], [[20.5, 24.4], [20.5, 30]]],
  ]
  for (const all of ways) {
    const building = make(), motion = new Motion(), rows = all.map((way) => goer(motion, way))
    building.show(house(), 0)
    let least = Infinity
    for (let i = 1; i < 240; i++) {
      motion.update(i * FRAME, FRAME)
      building.pass(motion, 0, FRAME)
      for (const leaf of leavesOf(building).values()) for (const row of rows) least = Math.min(least, apart([motion.x[row], motion.z[row]], leaf))
    }
    // le spalle sono larghe 51 centimetri
    // chi gira lungo la facciata ci passa a 42 centimetri dal mezzo del muro: con l'anta appoggiata contro, il maniglione gli sfiora un braccio
    assert.ok(least > (all[0].some(([, z]) => z === 27.5) ? 0.19 : 0.26), `${JSON.stringify(all)}: ${least.toFixed(2)} metri dal centro del corpo`)
  }
})

test('negozio-3d, 5.1: con le regole vere, in due minuti di clienti che entrano ed escono nessuno tocca un’anta, e la porta poi si richiude', async () => {
  const shop = await runningShop(0, new RealShop('first-fridge', [[0, { do: 'shop.open' }]])), { motion } = shop.play, building = make()
  building.show(shop.play.shop.structure, 0)
  let least = Infinity, opened = 0, moving = false, passed = 0
  const inside = new Map<number, boolean>(), entrance = shop.play.shop.structure.edges.filter(({ piece }) => piece === 'structure-door').map(({ edge }) => edge)[0]
  shop.run(120, () => {
    const now = building.pass(motion, 0, FRAME)
    if (now && !moving) opened++
    moving = now
    const leaves = [...leavesOf(building).values()]
    for (const { row, x, z } of shop.cast.standing) {
      const side = entrance.side === 'north' ? z < entrance.row - 1 : x < entrance.col - 1
      if (inside.has(row) && inside.get(row) !== side) passed++
      inside.set(row, side)
      for (const leaf of leaves) least = Math.min(least, apart([x, z], leaf))
    }
  })
  assert.ok(passed > 3 && opened > 3, `${passed} passaggi, ${opened} aperture`)
  assert.ok(least > 0.24, `qualcuno arriva a ${least.toFixed(2)} metri da un'anta`)
})
