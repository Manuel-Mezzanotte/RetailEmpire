// Chi arriva e chi se ne va a piedi (docs/tecnica/negozio-3d.md, 7.6), con i clienti e le regole veri: il negozio pronto con il frigo, aperto
// subito. In cinque minuti ne arrivano quasi trenta, e qualcuno torna a casa senza latte.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tall } from '../../src/shared/dress'
import { RealShop } from '../../src/stand-in/world'
import { runningShop } from './running'

/** Il lotto finisce qui, a sud: più in là c'è il marciapiede. */
const EDGE = 84

test('negozio-3d, 7.6: chi arriva e chi se ne va a piedi compare e sparisce sul marciapiede, crescendo e rimpicciolendosi, e non salta mai', async () => {
  const shop = await runningShop(0, new RealShop('first-fridge', [[0, { do: 'shop.open' }]])), { motion, rows, shop: play } = shop.play, owner = rows.get(play.owner()?.who ?? -1)
  const heights = new Map<number, number>(), seen = new Map<number, { x: number; z: number; size: number; least: number; since: number }>(), came: number[] = [], went: number[] = []
  let now = 0
  shop.run(300, () => {
    now += 1 / 60
    // quanto è cresciuto, qualunque sia la sua altezza
    for (const [who, { person }] of play.people) { const row = rows.get(who); if (row !== undefined) heights.set(row, tall(person) / 1_000) }
    const standing = shop.cast.standing.filter(({ row }) => row !== owner).map((one) => ({ ...one, size: one.size / (heights.get(one.row) ?? 1) }))
    for (const { row, size } of standing) {
      // la strada che fa, senza contare di quanto si scosta per chi gli passa accanto (7.7)
      const x = motion.x[row] - motion.asideX(row), z = motion.z[row] - motion.asideZ(row), one = seen.get(row)
      if (!one) {
        // compare un metro fuori dal lotto, piccolissimo e già girato verso il negozio
        assert.ok(z > EDGE + 0.45 && z <= EDGE + 0.5 && size < 0.1, `compare a ${z.toFixed(2)}, già grande ${size.toFixed(2)}`)
        assert.ok(Math.abs(Math.abs(motion.yaw[row]) - Math.PI) < 0.01, 'non guarda il negozio')
        came.push(row)
      } else {
        const step = Math.hypot(x - one.x, z - one.z)
        // il più svelto è un lavoratore, al 120% del passo del proprietario (CL-05)
        assert.ok(step < 0.0465 * 1.2, `in un fotogramma fa ${step.toFixed(3)} metri`)
        assert.ok(z > EDGE - 0.05 || size > 0.99, `dentro il lotto è grande ${size.toFixed(2)}`)
      }
      // il marciapiede è largo due metri: più in là passano le automobili
      assert.ok(z < EDGE + 2, 'è finito sulla strada')
      seen.set(row, { x, z, size, least: Math.min(one?.least ?? Infinity, z), since: one?.since ?? now })
    }
    for (const [row, one] of seen) if (!standing.some((other) => other.row === row)) {
      assert.ok(one.least < 70, 'se n’è andato senza entrare')
      assert.ok(one.z > EDGE + 0.2 && one.size < 0.1, `sparisce a ${one.z.toFixed(2)}, ancora grande ${one.size.toFixed(2)}`)
      went.push(row)
      seen.delete(row)
    }
  })
  assert.ok(came.length >= 8 && went.length >= 2, `${came.length} arrivati, ${went.length} andati via`)
  assert.equal(motion.lost, 0)
})
