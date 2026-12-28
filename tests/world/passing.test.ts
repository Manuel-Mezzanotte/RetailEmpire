// Incrociarsi senza attraversarsi (docs/tecnica/negozio-3d.md, 7.7): prima il conto da solo, poi i clienti veri, che entrando passano in
// mezzo alla fila.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Passer } from '../../src/world/passing'
import { makeRoom, stepAside } from '../../src/world/passing'
import { getFurniture } from '../../src/catalog'
import { cellNumber } from '../../src/shared/basics'
import { ACTION } from '../../src/shared/frame'
import { RealShop } from '../../src/stand-in/world'
import { cellAt, onGrid } from '../../src/world/grid'
import { runningShop } from './running'

const FRAME = 1 / 60
/** Uno che cammina, o sta fermo: z cresce verso sud, x verso est. */
const passer = (x: number, z: number, speedX: number, speedZ: number, busy = false): Passer => ({ x, z, speedX, speedZ, busy, yaw: Math.atan2(speedX, speedZ), laden: false, toX: 0, toZ: 0, asideX: 0, asideZ: 0, toChest: 0, toHead: 0, chest: 0, head: 0 })
/** Un secondo e mezzo di strada. Dà quanto si sono avvicinati al massimo, e di quanto si era scostato ognuno in quel momento. */
function meet(one: Passer, other: Passer, room: (who: Passer) => number = () => 0.35): { readonly least: number; readonly aside: readonly number[]; readonly fastest: number } {
  let least = Infinity, aside: number[] = [], fastest = 0
  for (let i = 0; i < 90; i++) {
    for (const who of [one, other]) { who.x += who.speedX * FRAME; who.z += who.speedZ * FRAME }
    makeRoom([one, other], room)
    for (const who of [one, other]) { const { asideX, asideZ } = who; stepAside(who, FRAME); fastest = Math.max(fastest, Math.hypot(who.asideX - asideX, who.asideZ - asideZ) / FRAME) }
    const far = Math.hypot(one.x + one.asideX - other.x - other.asideX, one.z + one.asideZ - other.z - other.asideZ)
    if (far < least) { least = far; aside = [one.asideX, other.asideX] }
  }
  // passati oltre, ognuno torna sulla sua strada
  assert.ok([one, other].every(({ asideX, asideZ }) => Math.hypot(asideX, asideZ) < 0.02), 'è rimasto spostato')
  return { least, aside, fastest }
}

test('AS-145: due che si vengono incontro si scostano metà per uno, ognuno alla sua destra, e fra le teste resta dell’aria', () => {
  // il primo va a nord, e ha a destra l'est; l'altro va a sud
  const { least, aside: [first, second], fastest } = meet(passer(0, 2, 0, -2.5), passer(0, -2, 0, 2.5))
  assert.ok(least > 0.55, `si avvicinano a ${least.toFixed(2)} metri`)
  assert.ok(first > 0.27 && second < -0.27 && Math.abs(first + second) < 0.001, `si scostano di ${first.toFixed(2)} e ${second.toFixed(2)}`)
  assert.ok(fastest < 1.81, `di lato vanno a ${fastest.toFixed(1)} metri al secondo`)
  // da est a ovest succede la stessa cosa
  assert.ok(Math.abs(meet(passer(2, 0, -2.5, 0), passer(-2, 0, 2.5, 0)).least - least) < 0.001)
})

test('AS-145: chi ha due persone dalla stessa parte si scosta quanto basta per una: mai più di 35 centimetri', () => {
  const still = passer(0, 0, 0, 0), far = (): number => Math.hypot(still.toX, still.toZ)
  makeRoom([still, passer(-0.1, 0.2, 0, -2.5, true), passer(-0.15, -0.2, 0, -2.5, true)], () => 0.35)
  assert.ok(far() > 0.349 && far() < 0.351, `si scosta di ${far().toFixed(2)}`)
  // nemmeno se uno lo spinge a est e l'altro a nord
  makeRoom([still, passer(-0.1, 0.1, 0, -2.5, true), passer(-0.1, 0.1, 2.5, 0, true)], () => 0.35)
  assert.ok(still.toX > 0.2 && still.toZ < -0.2 && far() > 0.349 && far() < 0.351, `si scosta di ${far().toFixed(2)}, ${still.toX.toFixed(2)} a est`)
})

test('AS-145: chi ha già l’altro da una parte si scosta dall’altra, e solo di quanto manca', () => {
  const { least, aside: [first, second] } = meet(passer(0, 2, 0, -2.5), passer(0.3, -2, 0, 2.5))
  assert.ok(least > 0.55, `si avvicinano a ${least.toFixed(2)} metri`)
  assert.ok(first < -0.13 && first > -0.16 && second > 0.13 && second < 0.16, `si scostano di ${first.toFixed(2)} e ${second.toFixed(2)}`)
  assert.equal(meet(passer(0, 2, 0, -2.5), passer(0.7, -2, 0, 2.5)).fastest, 0, 'c’era posto, e si sono scostati')
})

test('AS-145: chi prende o paga non si sposta, e fa tutto l’altro; verso un muro ci si scosta meno, e il resto lo fa chi ha posto', () => {
  const busy = meet(passer(0, 2, 0, -2.5), passer(0.25, 0, 0, 0, true))
  assert.equal(busy.aside[1], 0)
  assert.equal(meet(passer(0.25, 0, 0, 0, true), passer(0, 2, 0, -2.5)).aside[0], 0)
  assert.ok(busy.aside[0] < -0.32 && busy.aside[0] >= -0.35 && busy.least > 0.55, `si scosta di ${busy.aside[0].toFixed(2)}`)
  const wall = passer(0, 2, 0, -2.5), near = meet(wall, passer(0, 0, 0, 0), (who) => (who === wall ? 0.2 : 0.35))
  assert.ok(near.aside[0] > 0.18 && near.aside[0] <= 0.2 && near.aside[1] < -0.32, `si scostano di ${near.aside.map((x) => x.toFixed(2)).join(' e ')}`)
})

/** Come si girano il petto e la testa di uno mentre un altro gli passa accanto: i due angoli più larghi, in gradi, e lo scatto più grande in un fotogramma. */
function turning(one: Passer, other: Passer, seconds = 1.5): { readonly chest: number; readonly head: number; readonly jerk: number; readonly heads: readonly number[] } {
  let chest = 0, head = 0, jerk = 0
  const degrees = 180 / Math.PI, heads: number[] = []
  for (let i = 0; i < seconds * 60; i++) {
    for (const who of [one, other]) { who.x += who.speedX * FRAME; who.z += who.speedZ * FRAME }
    makeRoom([one, other], () => 0.35)
    const before = [one.chest, one.head]
    for (const who of [one, other]) stepAside(who, FRAME)
    jerk = Math.max(jerk, Math.abs(one.chest - before[0]) * degrees, Math.abs(one.head - before[1]) * degrees)
    if (Math.abs(one.chest) > Math.abs(chest)) chest = one.chest
    if (Math.abs(one.head) > Math.abs(head)) head = one.head
    heads.push(one.head * degrees)
  }
  assert.ok(Math.abs(one.chest) < 0.03 && Math.abs(one.head) < 0.03, 'resta girato')
  return { chest: chest * degrees, head: head * degrees, jerk, heads }
}

test('AS-145: chi si incrocia volta il petto verso l’altro, mai più di 40 gradi, e la testa accompagna appena', () => {
  // uno va a sud e l'altro a nord: ognuno tiene la destra, e l'altro gli passa a sinistra, che per chi va a sud è l'est
  const south = turning(passer(0, -2, 0, 2.5), passer(0, 2, 0, -2.5)), north = turning(passer(0, 2, 0, -2.5), passer(0, -2, 0, 2.5))
  for (const { chest, head, jerk } of [south, north]) assert.ok(chest > 25 && chest <= 40 && head > 5 && head <= 12 && jerk < 6, JSON.stringify({ chest, head, jerk }))
  // se l'altro è già dalla parte della sua destra, si gira di là
  assert.ok(turning(passer(0, -2, 0, 2.5), passer(-0.3, 2, 0, -2.5)).chest < -25)
  // chi passa nella casella accanto non fa girare nessuno
  assert.equal(turning(passer(0, -2, 0, 2.5), passer(1, 2, 0, -2.5)).chest, 0)
})

test('AS-145: chi è fermo non gira il petto e guarda chi passa, prima da una parte e poi dall’altra; dietro le spalle non si volta', () => {
  // guarda a sud, e gli passano davanti da ovest a est
  const { chest, heads } = turning(passer(0, 0, 0, 0), passer(-2, 0.8, 2.5, 0), 2.5)
  assert.equal(chest, 0)
  assert.ok(Math.min(...heads) < -20 && Math.max(...heads) > 20 && heads.indexOf(Math.min(...heads)) < heads.indexOf(Math.max(...heads)), `${Math.min(...heads)} ${Math.max(...heads)}`)
  assert.ok(heads.every((angle) => Math.abs(angle) <= 60))
  assert.ok(Math.abs(turning(passer(0, 0, 0, 0), passer(0, -2, 0, 0.01)).head) < 1)
})

test('AS-145: chi prende o paga non si gira, e chi porta un collo tiene dritto il petto', () => {
  assert.deepEqual([turning(passer(0, 0, 0, 0, true), passer(-2, 0.4, 2.5, 0), 2.5)].map(({ chest, head }) => [chest, head]), [[0, 0]])
  const { chest, head } = turning({ ...passer(0, -2, 0, 2.5), laden: true }, passer(0, 2, 0, -2.5))
  assert.ok(chest === 0 && head > 5)
})

test('negozio-3d, 7.7: due che vanno insieme, o aspettano vicini, non si scostano', () => {
  assert.equal(meet(passer(0, 2, 0, -2.5), passer(0.2, 2.9, 0, -2.5)).fastest, 0)
  assert.equal(meet(passer(0, 0, 0, 0), passer(0.4, 0, 0, 0)).fastest, 0)
})

test('AS-145: chi entra in negozio passa in mezzo alla fila e nessuno attraversa nessuno; chi sta accanto a un muro non ci entra', async () => {
  const shop = await runningShop(0, new RealShop('first-fridge', [[0, { do: 'shop.open' }]])), { motion } = shop.play
  let least = Infinity, crossed = 0, east = 0
  const close = new Set<string>()
  shop.run(200, () => {
    const { standing } = shop.cast
    standing.forEach(({ row }, i) => {
      // la sala finisce a 61 metri, e una testa è larga 54 centimetri
      if (motion.z[row] < 76) east = Math.max(east, motion.x[row] + 0.27)
      for (const { row: other } of standing.slice(i + 1)) {
        const far = Math.hypot(motion.x[row] - motion.x[other], motion.z[row] - motion.z[other]), road = Math.hypot(motion.x[row] - motion.asideX(row) - motion.x[other] + motion.asideX(other), motion.z[row] - motion.asideZ(row) - motion.z[other] + motion.asideZ(other))
        least = Math.min(least, far)
        if (road < 0.1 && !close.has(`${row} ${other}`)) { close.add(`${row} ${other}`); crossed++ }
      }
    })
  })
  assert.ok(crossed >= 8, `le strade di ${crossed} coppie passano dallo stesso punto`)
  assert.ok(least > 0.45, `due si avvicinano a ${least.toFixed(2)} metri`)
  assert.ok(east < 61.001, `una testa arriva a ${east.toFixed(2)}`)
})

test('AS-145: in due minuti di negozio pieno chi prende non si lascia spostare da chi passa, e nessuno finisce contro un arredo o un muro', async () => {
  const shop = await runningShop(), { play: { motion, plan, shop: { furniture } }, cast } = shop, still = new Map<number, number>()
  let taking = 0, beside = 0
  shop.run(120, () => {
    for (const { row } of cast.standing) {
      const x = motion.asideX(row), z = motion.asideZ(row), action = motion.action(row), one = furniture.get(motion.furniture(row))
      // da quanti fotogrammi fa la stessa cosa: il gesto di prima lo lascia spostato ancora per un momento
      const busy = action !== ACTION.walk && action !== ACTION.wait && action !== ACTION.idle, since = busy === (still.get(row) ?? 0) < 0 ? (still.get(row) ?? 0) + (busy ? -1 : 1) : busy ? -1 : 1
      still.set(row, since)
      if (action === ACTION.take && since < -30 && one && getFurniture(one.now.model).category !== 'refrigeration') {
        taking++
        assert.ok(Math.hypot(x, z) < 0.14, `chi prende si sposta di ${Math.hypot(x, z).toFixed(2)} metri`)
      }
      const cell = cellAt(motion.x[row] - x, motion.z[row] - z, 0)
      if (since < 60 || !onGrid(cell)) continue
      // verso nord, est, sud, ovest: dove non si passa c'è un arredo o un muro
      ;[-z, x, z, -x].forEach((far, side) => {
        if (plan.exits.squad[cellNumber(cell)] & (1 << side)) return
        beside = Math.max(beside, far)
      })
    }
  })
  assert.ok(taking > 200, `solo ${taking} fotogrammi di chi prende`)
  assert.ok(beside > 0.1 && beside < 0.205, `verso un arredo ci si scosta di ${beside.toFixed(2)} metri`)
})
