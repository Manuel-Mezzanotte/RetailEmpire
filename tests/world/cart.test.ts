// Cestini e carrelli di chi compra (docs/tecnica/negozio-3d.md, 7.5; docs/tecnica/regole.md, 9).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openReady } from '../../src/ready'
import { apply } from '../../src/rules'
import { cellNumber } from '../../src/shared/basics'
import { ACTION, NO_SHELF } from '../../src/shared/frame'
import { RealShop } from '../../src/stand-in/world'
import { Cart, LONG, WIDE } from '../../src/world/cart'
import { cellAt, onGrid } from '../../src/world/grid'
import { Library } from '../../src/world/models'
import { turnBetween } from '../../src/world/motion'
import { bodiesOf } from './bodies'
import { diskModels } from './disk'
import { LoadedShop } from './loaded'
import { runningShop } from './running'

const FRAME = 1 / 60, PACE = 2.25, HALF_TURN = Math.PI
type Place = readonly [x: number, z: number]

/** Porta il carrello lungo una strada a punti, a passo svelto. Dà quanto corre e gira al massimo, e guarda ogni fotogramma. */
function along(cart: Cart, road: readonly Place[], free: (x: number, z: number) => boolean, wants: (corner: number) => 'ahead' | 'behind', each: (x: number, z: number, yaw: number) => void = () => {}): { fastest: number; spins: number } {
  let fastest = 0, spins = 0
  for (let corner = 1; corner < road.length; corner++) {
    const [[fromX, fromZ], [toX, toZ]] = [road[corner - 1], road[corner]], long = Math.hypot(toX - fromX, toZ - fromZ), yaw = Math.atan2(toX - fromX, toZ - fromZ)
    for (let gone = 0; gone < long; gone += PACE * FRAME) {
      const x = fromX + ((toX - fromX) * gone) / long, z = fromZ + ((toZ - fromZ) * gone) / long, { x: wasX, z: wasZ, turn } = cart
      cart.goes({ x, z, way: yaw, wants: wants(corner) }, FRAME, free)
      fastest = Math.max(fastest, Math.hypot(cart.x - wasX, cart.z - wasZ) / FRAME)
      spins = Math.max(spins, Math.abs(turnBetween(turn, cart.turn)) / FRAME)
      each(x, z, yaw)
    }
  }
  return { fastest, spins }
}
const anywhere = (): boolean => true

test('AS-89: il carrello sta davanti con le mani sul manico, in curva gira piano, e chi si ferma lo lascia dov’è', () => {
  const cart = new Cart(0, 0, 0)
  let held = 0, all = 0
  const { fastest, spins } = along(cart, [[0, 0], [0, 4], [4, 4]], anywhere, () => 'ahead', (x, z) => { all++; if (cart.inHands(x, z, cart.from(x, z)[0])) held++ })
  assert.ok(fastest < 6 && spins < 7, `va a ${fastest.toFixed(1)} metri al secondo e gira a ${spins.toFixed(1)} radianti`)
  assert.ok(held / all > 0.9 && Math.abs(turnBetween(cart.turn, HALF_TURN / 2)) < 0.1, `le mani ci stanno ${((held / all) * 100).toFixed(0)} volte su cento`)
  const before = { ...cart }
  for (let i = 0; i < 60; i++) cart.rests([4, 4], [4, 4], false, FRAME, anywhere)
  assert.deepEqual([cart.x, cart.z, cart.turn], [before.x, before.z, before.turn], 'chi si volta verso lo scaffale non lo gira con sé')
})

test('regole.md 9: chi torna indietro in una corsia stretta si volta e se lo tira dietro; dove c’è posto lo gira intorno a sé', () => {
  for (const [free, state] of [[(x: number) => Math.abs(x) < 0.3, 'pulled'], [anywhere, 'pushed']] as const) {
    const cart = new Cart(0, 0, 0)
    let inside = 0, seen = ''
    const { fastest, spins } = along(cart, [[0, 0], [0, 5], [0, 0]], free, () => 'ahead', (x, z) => {
      seen = cart.state
      const across = Math.abs((cart.x - x) * Math.cos(cart.turn) - (cart.z - z) * Math.sin(cart.turn)), ahead = Math.abs((cart.x - x) * Math.sin(cart.turn) + (cart.z - z) * Math.cos(cart.turn))
      if (across < WIDE && ahead < LONG / 2 + 0.1) inside++
      if (state === 'pulled') assert.ok(Math.abs(cart.x) < 0.05, 'esce dalla corsia')
    })
    assert.equal(seen, state)
    assert.equal(inside, 0, `gli passa attraverso per ${inside} fotogrammi`)
    assert.ok(fastest < 8 && spins < 7, `va a ${fastest.toFixed(1)} metri al secondo e gira a ${spins.toFixed(1)} radianti`)
  }
})

test('CL-91: in fila e alla cassa il carrello sta dietro, mai davanti', () => {
  // gli ultimi due metri sono in fila
  for (const free of [anywhere, (x: number) => Math.abs(x) < 0.3]) {
    const cart = new Cart(0, 0, 0)
    along(cart, [[0, 0], [0, 3], [0, 5]], free, (corner) => (corner === 2 ? 'behind' : 'ahead'))
    for (let i = 0; i < 60; i++) cart.rests([0, 5], [0, 5], false, FRAME, free)
    assert.ok(cart.z + LONG / 2 < 5 - 0.2, `arriva a ${(cart.z + LONG / 2 - 5).toFixed(2)} metri da chi è in fila`)
  }
})

/** Quanto è dentro un arredo, in metri: quanto manca al bordo della casella. */
const depth = (exits: Uint8Array, x: number, z: number): number => {
  const cell = cellAt(x, z, 0), [west, north] = [x - Math.floor(x), z - Math.floor(z)]
  return onGrid(cell) && !exits[cellNumber(cell)] ? Math.min(west, 1 - west, north, 1 - north) : 0
}

test('AS-89: se intorno al ripiano non c’è posto da nessuna parte, il carrello fermo tocca una persona e non il mobile', () => {
  // lo scaffale comincia mezzo metro davanti a lui, e tutto il resto è pieno di gente
  const shelf = (_: number, z: number): boolean => z > -0.5, cart = new Cart(0, 0, HALF_TURN)
  for (let i = 0; i < 60; i++) cart.rests([0, 0], [0, 0], false, FRAME, () => false, shelf)
  const tip = cart.z + (Math.cos(cart.turn) * LONG) / 2
  assert.ok(cart.z > -0.5 && tip > -0.5, `il mezzo sta a ${cart.z.toFixed(2)} e la punta a ${tip.toFixed(2)}`)
})

test('AS-89, AS-145: con le strade vere il carrello non entra negli arredi, non fa scatti e non sposta di scatto chi lo spinge', async () => {
  for (const [game, from] of [['full-plan', 0], ['neighbourhood', 60], ['neighbourhood', 120], ['neighbourhood', 300]] as const) {
    const shop = await runningShop(from, new LoadedShop(game, 'cart', from ? [] : [[0, { do: 'shop.open' }]])), { motion, plan } = shop.play, last = new Map<number, readonly [x: number, z: number, turn: number, personX: number, personZ: number]>()
    let looked = 0, into = 0, far = 0, fastest = 0, spins = 0, pushed = 0, deepest = 0
    shop.run(100, () => {
      const rows = new Set<number>()
      for (const { row, what, at: { x, z, turn, scale } } of shop.cast.brought) {
        assert.equal(what, 'cart')
        rows.add(row)
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)], was = last.get(row)
        last.set(row, [x, z, turn, motion.x[row], motion.z[row]])
        // chi compare o sparisce sulla strada cresce e rimpicciolisce
        if (!was || scale < 0.9 || motion.action(row) !== ACTION.walk) continue
        looked++
        const deep = Math.max(...[-1, 0, 1].flatMap((ahead) => [-1, 1].map((side) => depth(plan.exits.squad, x + (sin * ahead * LONG) / 2 + cos * side * 0.25, z + (cos * ahead * LONG) / 2 - sin * side * 0.25))))
        deepest = Math.max(deepest, deep)
        if (deep > 0.03) into++
        if (deep > 0.15) far++
        fastest = Math.max(fastest, Math.hypot(x - was[0], z - was[1]) / FRAME)
        spins = Math.max(spins, Math.abs(turnBetween(was[2], turn)) / FRAME)
        pushed = Math.max(pushed, Math.hypot(motion.x[row] - was[3], motion.z[row] - was[4]) / FRAME)
      }
      for (const row of last.keys()) if (!rows.has(row)) last.delete(row)
    })
    assert.ok(looked > 5_000, `${game}: guardati ${looked} fotogrammi`)
    // le strade sono quelle di chi non ha il carrello: agli spigoli li sfiora per un attimo
    assert.ok(into / looked < 0.02 && far / looked < 0.006, `${game}: entra in un arredo ${((into / looked) * 100).toFixed(1)} volte su cento, e ${((far / looked) * 100).toFixed(1)} di più di 15 centimetri; al massimo ${deepest.toFixed(2)}`)
    assert.ok(fastest < 9 && spins < 8 && pushed < 6, `${game}: va a ${fastest.toFixed(1)} metri al secondo, gira a ${spins.toFixed(1)} radianti, e chi lo spinge va a ${pushed.toFixed(1)}`)
  }
})

test('AS-89: sulla porta e in ogni curva il carrello volta dalla parte corta, con la fila dei carrelli a sinistra e a destra', async () => {
  const mirrored = openReady('everything'), carts = mirrored.furniture.find(({ model }) => model === 'cart-row')
  assert.ok(carts && apply(mirrored, { do: 'furniture.move', furniture: carts.id, place: { ...carts.place, col: 63 } }).ok)
  for (const state of [openReady('everything'), mirrored]) {
    const shop = await runningShop(0, new RealShop(state)), { motion } = shop.play, turned = new Map<number, number[]>()
    let most = 0
    shop.run(30, () => {
      const rows = new Set<number>()
      for (const { row, what, at } of shop.cast.brought) {
        if (what !== 'cart' || motion.action(row) !== ACTION.walk) continue
        rows.add(row)
        // da che parte ce l'ha, contando i giri interi: in due secondi non fa mai più di mezzo giro, e un po'
        const angle = Math.atan2(at.x - motion.x[row], at.z - motion.z[row]), last = turned.get(row) ?? [angle], before = last[last.length - 1]
        turned.set(row, [...last, before + turnBetween(before, angle)].slice(-120))
        most = Math.max(most, Math.max(...turned.get(row) ?? []) - Math.min(...turned.get(row) ?? []))
      }
      for (const row of turned.keys()) if (!rows.has(row)) turned.delete(row)
    })
    assert.ok(most > HALF_TURN / 3 && most < HALF_TURN * 1.15, `gira di ${((most / HALF_TURN) * 180).toFixed(0)} gradi intorno a chi lo porta`)
  }
})

test('AS-100: un carrello si muove solo con le mani sul manico, quando esce dalla fila e quando ci torna', async () => {
  const library = new Library(diskModels(), () => {})
  await library.want({ furniture: [], shapes: [], building: false, people: true })
  assert.ok(library.people)
  for (const [game, seconds] of [['new-shelves', 40], ['everything', 42]] as const) {
    const shop = await runningShop(0, new RealShop(game)), { motion } = shop.play, bodies = bodiesOf(shop.cast, library.people)
    const was = new Map<number, readonly [x: number, z: number]>(), near = new Map<number, number>(), alone = new Map<number, number>(), rows = new Set<number>()
    let longest = 0, looked = 0
    shop.run(seconds, () => {
      for (const { row, what, at: { x, z, turn, scale } } of shop.cast.brought) {
        if (what !== 'cart' || scale < 0.9) continue
        // alla fila si fa un gesto senza ripiano; poi si guarda ancora per un secondo e mezzo
        if (motion.action(row) === ACTION.take && motion.shelf(row) === NO_SHELF) { near.set(row, 1.5); rows.add(row) }
        const before = was.get(row), left = near.get(row) ?? 0
        was.set(row, [x, z])
        near.set(row, left - FRAME)
        if (!before || left <= 0) continue
        looked++
        const moves = Math.hypot(x - before[0], z - before[1]) / FRAME > 0.3, [sin, cos] = [Math.sin(turn), Math.cos(turn)]
        const free = (['hand_l', 'hand_r'] as const).some((bone) => {
          const [handX, , handZ] = bodies.point(row, bone, [0, 0, 0]), dx = handX - x, dz = handZ - z
          return Math.hypot(dx * sin + dz * cos + (LONG * scale) / 2, Math.max(0, Math.abs(dx * cos - dz * sin) - 0.25)) > 0.2
        })
        alone.set(row, moves && free ? (alone.get(row) ?? 0) + FRAME : 0)
        longest = Math.max(longest, alone.get(row) ?? 0)
      }
      for (const row of was.keys()) if (!shop.cast.brought.some((one) => one.row === row)) was.delete(row)
    })
    assert.ok(rows.size > 0 && looked > 100, `${game}: ${rows.size} carrelli, ${looked} fotogrammi`)
    assert.ok(longest < 0.2, `${game}: un carrello va da solo per ${longest.toFixed(2)} secondi`)
  }
})

test('AS-89: chi prende da un ripiano posa il cestino a terra, non ci finisce dentro con le gambe, e lo riprende quando ha finito', async () => {
  const library = new Library(diskModels(), () => {})
  await library.want({ furniture: [], shapes: [], building: false, people: true })
  assert.ok(library.people)
  const shop = await runningShop(0, new LoadedShop('first-fridge', 'basket', [[0, { do: 'shop.open' }]])), { motion, plan } = shop.play, bodies = bodiesOf(shop.cast, library.people)
  const was = new Map<number, readonly [x: number, y: number, z: number]>(), since = new Map<number, number>()
  let onFloor = 0, hanging = 0, fastest = 0, frame = 0
  const takers = new Set<number>()
  shop.run(150, () => {
    frame++
    for (const { row, at: { x, y, z, turn, scale } } of shop.cast.brought) {
      const before = was.get(row), takes = motion.action(row) === ACTION.take && motion.shelf(row) !== NO_SHELF
      was.set(row, [x, y, z])
      if (!takes) since.delete(row)
      else if (!since.has(row)) since.set(row, frame)
      if (!before || scale < 0.9) continue
      if (Math.hypot(x - before[0], z - before[2]) < 1) fastest = Math.max(fastest, Math.hypot(x - before[0], y - before[1], z - before[2]) / FRAME)
      const lasts = takes ? (frame - (since.get(row) ?? frame)) * FRAME : 0
      if (lasts > 1.2) {
        onFloor++
        takers.add(row)
        assert.ok(y < 0.001 && Math.hypot(x - before[0], z - before[2]) < 1e-6, `dopo ${lasts.toFixed(2)} secondi il cestino non è fermo a terra`)
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)], inside = ([px, , pz]: readonly number[]): boolean => { const ox = px - x, oz = pz - z; return Math.abs(ox * cos - oz * sin) < 0.14 * scale && Math.abs(ox * sin + oz * cos) < 0.21 * scale }
        if (onFloor % 5 === 0) assert.ok(!bodies.below(row, 0.28).some(inside), `dopo ${lasts.toFixed(2)} secondi ci passa attraverso con le gambe`)
        assert.ok([-0.14, 0.14].every((side) => [-0.21, 0.21].every((ahead) => depth(plan.exits.squad, x + sin * ahead + cos * side, z + cos * ahead - sin * side) < 0.02)), 'il cestino è dentro un arredo')
      } else if (motion.action(row) === ACTION.walk && motion.speed[row] > 1 && y > 0.2) hanging++
    }
  })
  assert.ok(takers.size >= 3 && onFloor > 200 && hanging > 2_000, `${takers.size} persone lo posano, per ${onFloor} fotogrammi, e per ${hanging} lo portano in mano`)
  assert.ok(fastest < 10, `va a ${fastest.toFixed(1)} metri al secondo`)
})
