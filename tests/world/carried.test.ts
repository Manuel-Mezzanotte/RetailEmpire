// Ciò che una persona ha con sé (decisione 64; docs/progetto/9-aspetto.md, AS-89 e AS-90): la merce di un cliente non si vede in mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS } from '../../src/catalog'
import type { CatalogId } from '../../src/shared/basics'
import { ACTION } from '../../src/shared/frame'
import { BAG } from '../../src/world/bag'
import type { Hands } from '../../src/world/carried'
import { Carried } from '../../src/world/carried'
import type { Loose } from '../../src/world/goods'
import { crateFor, sizeOf } from '../../src/world/goods'
import { diskModels } from './disk'
import { runningShop } from './running'

const FRAME = 1 / 60, RICE: CatalogId = 'rice', FLOUR: CatalogId = 'flour'
const spot = (x: number, scale = 1): { x: number; y: number; z: number; turn: number; scale: number } => ({ x, y: 1, z: 0, turn: 0, scale })
/** Il collo fra le braccia sta a 5, a terra a 6; la mano a 10. */
const HANDS: Hands = { crate: (where) => spot(where === 'arms' ? 5 : 6), piece: () => spot(10, 1.4) }
function person(): { carried: Carried; loose: Set<Loose>; at: (time: number) => Loose[] } {
  const loose = new Set<Loose>(), carried = new Carried({ carry: (one) => { loose.add(one); return one }, drop: (one) => { loose.delete(one) } })
  return { carried, loose, at: (time) => { carried.update(time, HANDS); return [...loose] } }
}

test('decisione 64: il pezzo lascia il ripiano, segue la mano per un attimo e sparisce', () => {
  const { carried, loose, at } = person()
  carried.take(RICE, spot(0), 2, 9)
  assert.deepEqual(at(2).map(({ x, scale }) => [x, scale]), [[0, 1]], 'parte da dove stava, grande com’era')
  const [reached] = at(2.2)
  assert.equal(reached.x, 10, 'dopo due decimi è nella mano')
  assert.equal(reached.scale, 1.4)
  const [fading] = at(2.5)
  assert.ok(fading.scale > 0.4 && fading.scale < 1, 'si rimpicciolisce mentre segue la mano')
  assert.equal(fading.x, 10)
  assert.equal(at(2.61).length, 0, 'dopo sei decimi non c’è più')
  assert.equal(loose.size, 0)
})

test('decisione 64: il pezzo è sparito quando il gesto finisce, anche se manca poco', () => {
  const { carried, loose, at } = person()
  carried.take(RICE, spot(0), 2, 2.3)
  assert.equal(at(2.1)[0].x, 10, 'con metà del tempo raggiunge la mano nella metà')
  const [fading] = at(2.28)
  assert.ok(fading.scale > 0 && fading.scale < 0.4)
  assert.equal(at(2.3).length, 0, 'chi si gira e riparte ha già la mano vuota')
  // toccato all'ultimo istante: non parte nemmeno
  carried.take(RICE, spot(0), 3, 3)
  assert.equal(loose.size, 0)
})

test('decisione 64: ciò che un cliente ha preso non si disegna, nemmeno riaprendo la partita', () => {
  const { carried, at } = person()
  carried.hold({ what: 'units', products: [RICE, FLOUR], fill: 1 }, 0)
  assert.equal(at(0).length, 0)
  assert.equal(carried.bag, false)
  carried.hold({ what: 'bag', products: [RICE, FLOUR], fill: 1 }, 1)
  assert.equal(at(1).length, 0)
  assert.equal(carried.bag, true, 'dopo la cassa c’è la busta')
})

test('negozio-3d, 4.2: le buste hanno le misure del loro mazzetto, e il loro collo è la scatola piccola', () => {
  assert.deepEqual([sizeOf('paper-bags'), crateFor('paper-bags')], [[0.32, 0.2, 0.03], 'crate-small'])
  // la scatola la sceglie l'ingombro del collo intero
  assert.deepEqual([crateFor('spaghetti'), crateFor('penne')], ['crate-medium', 'crate-large'])
  // un prodotto con misure sue tiene quelle, non quelle della sua forma
  const own = PRODUCTS.filter(({ data }) => data.measures)
  assert.ok(own.length > 50)
  for (const { id, data } of own) assert.deepEqual(sizeOf(id), data.measures?.map((millimetres) => millimetres / 1000), id)
})

test('negozio-3d, 7.6: se il gesto si interrompe il pezzo è di nuovo sul ripiano, e nella mano non c’è', () => {
  const { carried, at } = person()
  carried.take(RICE, spot(0), 0, 9)
  carried.take(RICE, spot(1), 0.1, 9)
  assert.equal(at(0.1).length, 2)
  carried.giveBack()
  assert.equal(at(0.12).length, 0)
})

test('AS-89: chi rifornisce ha il collo fra le braccia, lo appoggia a terra mentre lavora e poi lo riprende', () => {
  const { carried, at } = person()
  carried.hold({ what: 'crate', products: [RICE], fill: 3 }, 0)
  assert.deepEqual(at(0).map(({ x, crate }) => [x, crate]), [[5, true]])
  assert.equal(carried.loaded, true)
  carried.put('floor', 1)
  const [half] = at(1.125)
  assert.ok(half.x > 5.4 && half.x < 5.6, 'ci passa in un quarto di secondo')
  assert.equal(at(1.25)[0].x, 6)
  assert.equal(carried.loaded, false)
  // svuotandosi il collo è sempre lo stesso: resta a terra, non torna in braccio
  carried.hold({ what: 'crate', products: [RICE], fill: 2 }, 1.5)
  assert.deepEqual(at(1.5).map(({ x }) => x), [6])
  carried.put('arms', 2)
  assert.equal(at(2.25)[0].x, 5)
  carried.hold({ what: 'crate', products: [FLOUR], fill: 3 }, 4)
  assert.deepEqual(at(4).map(({ product }) => product), [FLOUR])
  carried.drop()
  assert.equal(at(5).length, 0)
})

test('decisione 64, AS-90: in un minuto e mezzo di negozio nessuno tiene merce in mano, e ha la busta solo chi ha pagato', async () => {
  const shop = await runningShop(), { motion, rows } = shop.play, age = new Map<Loose, number>()
  let taken = 0, flown = 0, bags = 0, floor = 0
  shop.run(90, (news) => {
    for (const change of news) if (change.is === 'shelf' && change.by !== undefined && change.by !== 0) taken += Math.max(0, before.get(`${change.furniture}:${change.shelf}`)! - change.units)
    for (const { slot, now } of shop.play.shop.furniture.values()) now.shelves.forEach(({ units }, i) => before.set(`${slot}:${i + 1}`, units))
    for (const one of age.keys()) if (!shop.loose.has(one)) age.delete(one)
    for (const one of shop.loose) {
      if (one.crate) continue
      if (!age.has(one)) flown++
      const old = (age.get(one) ?? 0) + FRAME
      age.set(one, old)
      assert.ok(old < 0.65, `un pezzo di ${one.product} si vede in giro da ${old.toFixed(2)} secondi`)
      const taker = [...rows.values()].some((row) => motion.action(row) === ACTION.take && Math.hypot(one.x - motion.x[row], one.z - motion.z[row]) < 1.6)
      assert.ok(taker, `un pezzo di ${one.product} si vede ancora, e chi lo ha preso è già ripartito`)
    }
    const paid = [...shop.play.shop.people.values()].filter(({ holds }) => holds?.what === 'bag').length, seen = shop.wearing(BAG)
    // chi esce si vede ancora un quarto di secondo, con la sua busta
    assert.ok(seen >= paid && seen <= paid + 2, `hanno pagato in ${paid} e le buste sono ${seen}`)
    if (!paid) floor++
    bags = Math.max(bags, seen)
  })
  assert.ok(taken > 30, `prove troppo poche: solo ${taken} pezzi presi`)
  assert.ok(Math.abs(flown - taken) <= 6, `le regole hanno contato ${taken} pezzi presi, e se ne sono visti partire ${flown}`)
  assert.ok(bags >= 2 && floor > 600)
})
const before = new Map<string, number>()

test('decisione 64: aprendo il negozio a metà di un gesto non riparte un pezzo già preso', async () => {
  // in questi due istanti uno solo sta prendendo qualcosa dal frigo, da più di due secondi
  for (const from of [44.6, 112.4]) {
    const shop = await runningShop(from), { motion, rows, clock } = shop.play
    shop.run(FRAME * 2)
    const takers = [...rows.values()].filter((row) => motion.action(row) === ACTION.take).map((row) => clock.time - motion.start(row))
    // la mano tocca a 0,45 di 2,2 secondi, che al passo più lento sono 1,24; sei decimi dopo il pezzo non c'è più
    assert.ok(takers.length === 1 && takers[0] > 1.9, `a ${from} secondi: ${takers.map((passed) => passed.toFixed(2)).join(', ')}`)
    assert.deepEqual([...shop.loose].filter(({ crate }) => !crate).map(({ product }) => product), [], `a ${from} secondi si rivede un pezzo`)
  }
})

test('AS-89: chi se ne va porta con sé il collo: a terra non resta niente', async () => {
  const shop = await runningShop(32)
  let crates = 0
  shop.run(4, () => { crates = Math.max(crates, [...shop.loose].filter(({ crate }) => crate).length) })
  assert.equal(crates, 1, 'il proprietario ha preso un collo')
  shop.cast.changed({ at: 0, is: 'leave', who: 0 })
  shop.run(0.4)
  assert.equal([...shop.loose].filter(({ crate }) => crate).length, 0)
})

test('AS-90: la busta sta nella mano sinistra, e camminando non tocca mai terra', async () => {
  const people = await diskModels().people(), { plainBag } = await import('../../src/world/bag'), { HANGS } = await import('../../src/world/people')
  assert.ok(people)
  const { near } = plainBag(people), { bones, poses, clips, palms: [palm] } = people, hand = bones.indexOf('hand_l')
  const ys = Array.from({ length: near.at.length / 3 }, (_, i) => near.at[i * 3 + 1])
  for (let i = 0; i < ys.length; i++) {
    assert.equal(near.data[i * 4 + 3], HANGS, 'ogni punto pende: segue il palmo senza girare')
    assert.equal(near.bones[i * 4], hand)
  }
  const long = palm[1] - Math.min(...ys)
  assert.ok(long > 0.3 && long < 0.45, `la busta è lunga ${long.toFixed(2)} m con i manici`)
  for (const name of ['idle', 'walk']) {
    for (let line = clips[name].first; line <= clips[name].last; line++) {
      const at = (line * bones.length + hand) * 12 + 4, y = poses[at] * palm[0] + poses[at + 1] * palm[1] + poses[at + 2] * palm[2] + poses[at + 3]
      // la persona più bassa è alta il 92%, e la sua busta con lei
      assert.ok((y - long) * 0.92 > 0.05, `con ${name} la busta arriva a ${((y - long) * 92).toFixed(1)} cm da terra`)
    }
  }
})
