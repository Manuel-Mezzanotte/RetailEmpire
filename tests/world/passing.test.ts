// Incrociarsi senza attraversarsi (docs/tecnica/negozio-3d.md, 7.7): prima il conto da solo, poi i clienti veri, che entrando passano in
// mezzo alla fila.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Passer } from '../../src/world/passing'
import { makeRoom, stepAside } from '../../src/world/passing'
import { RealShop } from '../../src/stand-in/world'
import { runningShop } from './running'

const FRAME = 1 / 60
/** Uno che cammina, o sta fermo: z cresce verso sud, x verso est. */
const passer = (x: number, z: number, speedX: number, speedZ: number, busy = false): Passer => ({ x, z, speedX, speedZ, busy, toX: 0, toZ: 0, asideX: 0, asideZ: 0 })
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
  assert.ok(busy.aside[0] < -0.32 && busy.aside[0] >= -0.35 && busy.least > 0.55, `si scosta di ${busy.aside[0].toFixed(2)}`)
  const wall = passer(0, 2, 0, -2.5), near = meet(wall, passer(0, 0, 0, 0), (who) => (who === wall ? 0.2 : 0.35))
  assert.ok(near.aside[0] > 0.18 && near.aside[0] <= 0.2 && near.aside[1] < -0.32, `si scostano di ${near.aside.map((x) => x.toFixed(2)).join(' e ')}`)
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
