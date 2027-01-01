// Chi lavora con la merce, dall'inizio alla fine e con le regole vere: ciò che ha in mano, da dove lo prende e dove lo mette (docs/tecnica/
// negozio-3d.md, 7.5). Le regole dicono i pezzi e i minuti; che il collo passi di mano quando le mani lo toccano lo fa la vista.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getGoods } from '../../src/catalog'
import { advance, apply, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import { lot } from '../../src/shared/basics'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { ACTION, NONE } from '../../src/shared/frame'
import type { Order } from '../../src/stand-in/world'
import { openReady } from '../../src/ready'
import { RealShop } from '../../src/stand-in/world'
import type { PeopleModel, Point } from '../../src/world/model'
import { turnBetween } from '../../src/world/motion'
import type { Loose } from '../../src/world/goods'
import { sizeOf } from '../../src/world/goods'
import { restock, standAt, takeBack, work } from '../rules/errands'
import type { Piece } from '../rules/placing'
import { E, N, S, W, shopWith } from '../rules/placing'
import { atDock, onShelves, toDock, toHand, toShelf } from '../rules/stock'
import { bodiesOf } from './bodies'
import { diskModels } from './disk'
import { runningShop } from './running'

const FRAME = 1 / 60
/** Le mani toccano un collo a 0,45 del gesto, che dura un secondo (modelli.md, 8.5). */
const TOUCH = 0.45
/** Il lavoro si chiede dopo due decimi di secondo, a negozio già aperto. */
const ASKED = 0.2
/** In sala uno scaffale nell'angolo di due muri, o un frigo; nel retro il suo scaffale. */
const DRY: readonly Piece[] = [['wall-shelf-small', 2, 2, S], ['storage-rack-small', 16, 2, S]], COLD: readonly Piece[] = [['fridge-single-door', 2, 2, S], ['cold-storage-rack', 16, 2, S]]
/** L'arredo comprato per ultimo è quello del retro, quello prima sta in sala. */
const inStore = ({ furniture }: State): Id => furniture[furniture.length - 2].id, inBack = ({ furniture }: State): Id => furniture[furniture.length - 1].id

const people = async (): Promise<PeopleModel> => { const model = await diskModels().people(); assert.ok(model, 'manca public/models/people.glb'); return model }
const far = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Il negozio in moto, e ciò che si vede del proprietario. */
async function working(state: State, ...orders: readonly Order[]) {
  const shop = await runningShop(0, new RealShop(state, orders)), { play, goods, seen, loose } = shop, { motion, clock } = play, owner = play.shop.owner()
  const row = owner && play.rows.get(owner.who), opened = clock.time
  assert.ok(row !== undefined && row !== null)
  const slotOf = (model: CatalogId): number => [...play.shop.furniture.values()].find(({ now }) => now.model === model)?.slot ?? NONE
  return {
    ...shop, row, motion, slotOf,
    /** Da quanti secondi è aperto il negozio, e da quanti il proprietario fa ciò che sta facendo. */
    time: (): number => clock.time - opened,
    since: (): number => clock.time - motion.start(row),
    /** Ogni collo che si vede: allo scarico, nei moduli, fra le braccia o a terra. */
    crates(): readonly Point[] {
      const out: Point[] = [], add = (slot: number, shelf: number, nth: number): void => { const at = goods.spotOf(slot, shelf, nth); if (at) out.push([at.x, at.y, at.z]) }
      play.shop.dock.forEach((_, i) => { if (seen(NONE, i + 1)) add(NONE, i + 1, 1) })
      for (const { slot, now } of play.shop.furniture.values()) if (getFurniture(now.model).category === 'stockroom') now.shelves.forEach(({ product }, i) => {
        // in un modulo vuoto il primo collo si vede prima che le regole lo contino: il prodotto è quello che ha in mano
        const units = seen(slot, i + 1), what = product ?? play.shop.owner()?.holds?.products?.[0]
        if (units && what) for (let nth = units; nth > 0; nth -= getGoods(what).crate) add(slot, i + 1, nth)
      })
      for (const { crate, scale, x, y, z } of loose) if (crate && scale > 0.01) out.push([x, y, z])
      return out
    },
    /** Fra le braccia o a terra lì accanto. */
    held: () => [...loose].filter(({ crate, scale }) => crate && scale > 0.01),
  }
}
type Working = Awaited<ReturnType<typeof working>>

/** Segue tutto un lavoro: il collo è sempre uno, non sparisce, non si raddoppia e non salta. `each` guarda ogni fotogramma. */
function follow(shop: Working, seconds: number, each: () => void = () => {}): void {
  let before: Point | null = null, turned: number | null = null
  shop.run(seconds, () => {
    const now = shop.crates(), at = `a ${shop.time().toFixed(2)} secondi`
    each()
    if (!before && !now.length) return
    assert.equal(now.length, 1, `${at} si vedono ${now.length} colli`)
    // camminando si fanno 4 centimetri a fotogramma; il collo, che sta davanti a chi si gira, dieci
    if (before) assert.ok(far(before, now[0]) < 0.1, `${at} il collo salta di ${far(before, now[0]).toFixed(2)} metri`)
    before = now[0]
    // e non gira su sé stesso: al massimo di un quarto, mentre lo si posa. Davanti e dietro sono uguali
    const turn = shop.held()[0]?.turn ?? null, half = turn === null || turned === null ? 0 : Math.abs(turnBetween(turned, turn))
    assert.ok(Math.min(half, Math.PI - half) < 0.25, `${at} il collo gira di ${half.toFixed(2)} in un fotogramma`)
    turned = turn
  })
  assert.ok(before, 'non si è visto nessun collo')
}
/** Ogni volta che cambiano i pezzi in quel posto: dopo quanto dall'inizio del gesto, dov'erano le mani, e la distanza del collo da lì. */
function touchesAt(shop: Working, model: PeopleModel, slot: number, shelf: number): { readonly look: () => void; readonly touches: readonly { readonly after: number; readonly units: number; readonly side: number; readonly crate: Point; readonly palms: readonly Point[] }[] } {
  const bodies = bodiesOf(shop.cast, model), touches: { after: number; units: number; side: number; crate: Point; palms: readonly Point[] }[] = []
  let units = shop.seen(slot, shelf)
  return {
    touches,
    look() {
      const now = shop.seen(slot, shelf)
      if (now === units) return
      units = now
      const [crate] = shop.crates(), hands = bodies.point(shop.row, 'prop', model.prop)
      touches.push({ after: shop.since(), units, side: Math.hypot(crate[0] - hands[0], crate[2] - hands[2]), crate, palms: bodies.palms(shop.row) })
    },
  }
}

test('ME-46, AS-99: «Porta in magazzino»: il collo lascia lo scarico quando le mani lo toccano, e il modulo lo riceve nello stesso modo', async () => {
  const state = shopWith(...DRY), model = await people()
  toDock(state, 3, 'rice', 10)
  standAt(state, 16, 10)
  const shop = await working(state, [ASKED, work({ kind: 'store' })]), dock = touchesAt(shop, model, NONE, 4), rack = touchesAt(shop, model, shop.slotOf('storage-rack-small'), 2)
  let furthest = 0
  follow(shop, 6, () => {
    dock.look()
    rack.look()
    const { row, motion } = shop, aside = Math.hypot(motion.asideX(row), motion.asideZ(row))
    furthest = Math.max(furthest, aside)
    // mentre cammina è di nuovo sulla sua strada
    if (motion.action(row) === ACTION.walk && shop.since() > 0.4) assert.ok(aside < 0.005, `cammina spostato di ${aside.toFixed(3)} metri`)
  })
  // le regole: dal quarto posto dello scarico al secondo modulo, che è quello più basso
  assert.deepEqual([atDock(state), onShelves(state, inBack(state))], [Array(6).fill(null), [null, ['rice', 10]]])

  const [[taken], [laid]] = [dock.touches, rack.touches]
  assert.deepEqual([dock.touches.length, taken.units, rack.touches.length, laid.units], [1, 0, 1, 10], 'cambia di mano una volta sola')
  for (const { after } of [taken, laid]) assert.ok(after >= TOUCH - 1e-6 && after < TOUCH + 1.5 * FRAME, `passa di mano dopo ${after.toFixed(3)} secondi`)
  // allo scarico il collo è a un metro e le mani arrivano a 70 centimetri: gli altri 30 li fa con un passo
  assert.ok(furthest > 0.28 && furthest <= 0.3001, `il passo più lungo è di ${furthest.toFixed(3)} metri`)
  assert.ok(taken.side < 0.02, `le mani sono a ${taken.side.toFixed(3)} metri dal collo`)
  // e lo tengono per i fianchi, dalle due parti: alto 28 centimetri, è a terra
  for (const [, y] of taken.palms) assert.ok(y > 0.1 && y < 0.32, `una mano è a ${y.toFixed(2)} metri da terra`)
  const [left, right] = taken.palms, apart = Math.hypot(left[0] - right[0], left[2] - right[2]), middle = Math.hypot((left[0] + right[0]) / 2 - taken.crate[0], (left[2] + right[2]) / 2 - taken.crate[2])
  assert.ok(apart > 0.38 && apart < 0.55 && middle < 0.15, `mani larghe ${apart.toFixed(2)} metri, a ${middle.toFixed(2)} dal centro del collo`)
})

test('ME-104, AS-99: anche dal sesto posto si gira verso il suo collo, e fa un passo solo; il resto lo fa il collo', async () => {
  const state = shopWith(...DRY)
  // ci si ferma accanto a quel posto: qui viene da nord, e il collo ce l'ha a sinistra
  toDock(state, 5, 'rice', 10)
  standAt(state, 20, 10)
  const shop = await working(state, [ASKED, work({ kind: 'store' })]), { row, motion } = shop, [[x, , z]] = shop.crates()
  let furthest = 0, off = Infinity
  shop.run(1.6, () => {
    if (motion.action(row) !== ACTION.crate) return
    furthest = Math.max(furthest, Math.hypot(motion.asideX(row), motion.asideZ(row)))
    if (shop.since() < TOUCH) off = Math.abs(turnBetween(motion.yaw[row], Math.atan2(x - motion.restX(row), z - motion.restZ(row))))
  })
  assert.ok(off < 0.05, `quando lo tocca guarda ${off.toFixed(2)} radianti più in là`)
  assert.ok(furthest > 0.28 && furthest <= 0.3001, `si sposta di ${furthest.toFixed(3)} metri`)
  assert.equal(shop.play.shop.owner()?.holds?.what, 'crate')
})

test('ME-65, AS-99: «Rimetti a posto»: il collo arriva a terra allo scarico, dove stava, quando le mani lo lasciano', async () => {
  const state = shopWith(...DRY), model = await people()
  toHand(state, 'rice', 10)
  standAt(state, 16, 4)
  const shop = await working(state, [ASKED, work({ kind: 'putBack' })]), dock = touchesAt(shop, model, NONE, 1)
  follow(shop, 4, dock.look)
  assert.deepEqual(atDock(state), [['rice', 10], null, null, null, null, null])
  const [laid] = dock.touches
  assert.deepEqual([dock.touches.length, laid.units], [1, 10])
  assert.ok(laid.after >= TOUCH - 1e-6 && laid.after < TOUCH + 1.5 * FRAME, `lo lascia dopo ${laid.after.toFixed(3)} secondi`)
  assert.ok(laid.side < 0.02, `le mani sono a ${laid.side.toFixed(3)} metri dal collo`)
  assert.equal(laid.crate[1], 0, 'è a terra, non a mezz’aria')
})

/** «Riporta in magazzino» da un ripiano: apre un collo accanto a sé, ci mette i pezzi e lo porta nel retro. */
async function backFrom(pieces: readonly Piece[], shelf: number, product: CatalogId, units: number, seconds: number) {
  const state = shopWith(...pieces)
  toShelf(state, inStore(state), shelf, product, units)
  standAt(state, 2, 3)
  const shop = await working(state, [ASKED, takeBack(inStore(state), shelf)]), slot = shop.slotOf(pieces[0][0]), changes: { readonly after: number; readonly left: number; readonly flying: boolean }[] = [], doors: number[] = []
  let left = units, floor: Point | null = null
  const open = shop.furniture.open.bind(shop.furniture)
  shop.furniture.open = (its, part, much) => { if (its === slot) doors.push(much); open(its, part, much) }
  follow(shop, seconds, () => {
    if (shop.motion.action(shop.row) !== ACTION.crate || shop.motion.furniture(shop.row) !== slot) return
    // il collo si apre per terra e non si muove più finché ha finito: né con il corpo, né con le braccia
    const [crate] = shop.held()
    assert.ok(crate && crate.y === 0, `dopo ${shop.since().toFixed(2)} secondi il collo non è a terra`)
    floor ??= [crate.x, crate.y, crate.z]
    assert.deepEqual([crate.x, crate.y, crate.z], floor)
    const now = shop.seen(slot, shelf)
    if (now === left) return
    left = now
    changes.push({ after: shop.since(), left, flying: [...shop.loose].some(({ crate: whole }) => !whole) })
  })
  assert.deepEqual([onShelves(state, inStore(state))[shelf - 1], onShelves(state, inBack(state)).filter(Boolean)], [null, [[product, units]]])
  assert.ok(floor)
  return { shop, changes, doors }
}

test('ME-51, AS-99: «Riporta in magazzino»: apre un collo accanto a sé, ci mette i pezzi quando la mano tocca, e se lo porta via', async () => {
  const { changes, shop } = await backFrom(DRY, 1, 'penne', 20, 8)
  // un minuto e mezzo basta per una presa sola, a passo appena più svelto: tocca a 0,48 di 1,4 secondi
  assert.deepEqual(changes.map(({ left, flying }) => [left, flying]), [[0, true]], 'spariscono tutti insieme, e uno si vede in mano')
  assert.ok(changes[0].after > 0.55 && changes[0].after < 0.7, `la mano tocca dopo ${changes[0].after.toFixed(2)} secondi`)
  assert.equal(shop.held().length, 0)
})

/** Il collo più grande: 52 centimetri per 38, alto 38 (modelli.md, 7). Mezza persona, di fianco: 22. */
const LARGE = { side: 0.26, ahead: 0.19, high: 0.38 }, HALF_BODY = 0.22
/** Le falde alzate: dal bordo vanno in su e in fuori, fin qui. */
const FLAPS = { high: 0.57, out: 0.076 }
/** L'anta com'è adesso, vicino a terra: i suoi punti nel negozio, uno ogni pochi centimetri. */
function leafOf(shop: Working, slot: number, part: number, much: number): readonly Point[] {
  const kept = shop.furniture.get(slot)
  assert.ok(kept)
  const { model, at } = kept, door = model.doors[part - 1], xs: number[] = [], zs: number[] = [], angle = (door.amount * much * Math.PI) / 180
  for (const shape of [model.near.opaque, model.near.glass]) if (shape) for (let i = 0; i < shape.at.length / 3; i++) if (shape.data[i * 4 + 1] === part && shape.at[i * 3 + 1] < LARGE.high) { xs.push(shape.at[i * 3]); zs.push(shape.at[i * 3 + 2]) }
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  assert.ok(east - west > 0.7 && south - north < 0.15, 'l’anta è una lastra')
  return Array.from({ length: 60 }, (_, i): Point => {
    const x = west + ((east - west) * (i % 20)) / 19 - door.x, z = north + ((south - north) * Math.floor(i / 20)) / 2 - door.z
    return [at.x + door.x + x * Math.cos(angle) + z * Math.sin(angle), 0, at.z + door.z - x * Math.sin(angle) + z * Math.cos(angle)]
  })
}

test('AS-89, AS-99: il collo a terra non tocca muri, arredi, l’anta che si apre, le gambe di chi lavora, né chi passa accanto', async () => {
  const [, rack] = DRY, [, cold] = COLD, model = await people()
  // l'arredo su cui si lavora è il penultimo. Il posto si conta da chi lavora: quanto a destra, e quanto dietro. `passing`: intorno si cammina
  const cases: readonly { readonly name: string; readonly pieces: readonly Piece[]; readonly shelf: number; readonly stand: readonly [col: number, row: number]; readonly place: readonly [right: number, back: number]; readonly passing?: true }[] = [
    { name: 'in mezzo alla parete', pieces: [['wall-shelf-small', 6, 2, S], rack], shelf: 1, stand: [6, 3], place: [0.4, 0.4], passing: true },
    { name: 'con un muro a sinistra', pieces: DRY, shelf: 1, stand: [2, 3], place: [0.4, 0.4], passing: true },
    { name: 'con un arredo a destra', pieces: [['wall-shelf-small', 7, 3, S], ['wall-shelf-small', 6, 2, S], rack], shelf: 1, stand: [6, 3], place: [-0.4, 0.4], passing: true },
    { name: 'con un arredo in diagonale', pieces: [['wall-shelf-small', 7, 4, S], ['wall-shelf-small', 6, 2, S], rack], shelf: 1, stand: [6, 3], place: [-0.4, 0.4], passing: true },
    { name: 'con un arredo alle spalle', pieces: [['wall-shelf-small', 6, 4, S], ['wall-shelf-small', 6, 2, S], rack], shelf: 1, stand: [6, 3], place: [0.52, 0.12] },
    { name: 'fra un muro e un arredo', pieces: [['wall-shelf-small', 3, 3, S], ...DRY], shelf: 1, stand: [2, 3], place: [0, 0.52] },
    { name: 'davanti a una gondola, dove sta più indietro', pieces: [['gondola-small', 6, 5, S], rack], shelf: 1, stand: [6, 6], place: [0.4, 0.4], passing: true },
    { name: 'con la cerniera a sinistra', pieces: [['fridge-single-door', 6, 2, S], cold], shelf: 3, stand: [6, 3], place: [-0.48, 0.63], passing: true },
    { name: 'con la cerniera a sinistra, e l’anta più lunga', pieces: [['fridge-double-door', 6, 2, S], cold], shelf: 3, stand: [6, 3], place: [-0.48, 0.63], passing: true },
    { name: 'con la cerniera a destra', pieces: [['fridge-double-door', 6, 2, S], cold], shelf: 8, stand: [7, 3], place: [0.48, 0.63], passing: true },
    { name: 'con la cerniera contro il muro', pieces: COLD, shelf: 3, stand: [2, 3], place: [0.52, 0.84] },
    { name: 'davanti a un’anta, fra un muro e un arredo', pieces: [['wall-shelf-small', 3, 3, S], ...COLD], shelf: 3, stand: [2, 3], place: [0, 0.9] },
    { name: 'davanti a un’anta, con un arredo alle spalle', pieces: [['wall-shelf-small', 6, 4, S], ['fridge-single-door', 6, 2, S], cold], shelf: 3, stand: [6, 3], place: [1, 0] },
  ]
  for (const { name, pieces, shelf, stand, place: [right, back], passing } of cases) {
    const state = shopWith(...pieces), front = inStore(state), doored = pieces[pieces.length - 1] === cold
    toShelf(state, front, shelf, doored ? 'fresh-milk' : 'penne', 6)
    standAt(state, ...stand)
    const shop = await working(state, [ASKED, takeBack(front, shelf)]), bodies = bodiesOf(shop.cast, model), slot = [...shop.play.shop.furniture.values()].find(({ now }) => now.id === front)?.slot ?? NONE
    const leaves = new Map<number, number>(), open = shop.furniture.open.bind(shop.furniture), { col, row: line } = lot(...stand), { row, motion } = shop
    shop.furniture.open = (its, part, much) => { leaves.set(part, much); open(its, part, much) }
    let looked = 0, widest = 0
    shop.run(3, () => {
      const [crate] = shop.held()
      if (motion.action(row) !== ACTION.crate || motion.furniture(row) !== slot || !crate || crate.scale < 1) return
      // guarda a nord: la sua destra è a est, e dietro è a sud
      assert.deepEqual([crate.x - (col - 0.5), crate.z - (line - 0.5), crate.y].map((value) => Math.round(value * 1000) / 1000), [right, back, 0], `${name}: è in un altro posto`)
      if (looked++ % 3) return
      const inside = ([x, y, z]: Point): boolean => {
        const wide = Math.abs(x - crate.x), long = Math.abs(z - crate.z), out = y > LARGE.high ? ((y - LARGE.high) / (FLAPS.high - LARGE.high)) * FLAPS.out : 0
        return (y > LARGE.high ? y < FLAPS.high && (wide > LARGE.side || long > LARGE.ahead) : true) && ((wide < LARGE.side + out && long < LARGE.ahead) || (wide < LARGE.side && long < LARGE.ahead + out))
      }, what = `${name}, dopo ${shop.since().toFixed(2)} secondi`
      assert.ok(!bodies.below(row, FLAPS.high).some(inside), `${what}: ci passa attraverso con le gambe`)
      for (const [part, much] of leaves) { assert.ok(!leafOf(shop, slot, part, much).some(([x, , z]) => inside([x, 0, z]) || inside([x, FLAPS.high - 0.001, z])), `${what}: l’anta ci passa attraverso`); widest = Math.max(widest, much) }
    })
    assert.ok(looked > 30, `${name}: guardato per ${looked} fotogrammi`)
    assert.equal(widest, doored ? 1 : 0, `${name}: aperta fino a ${widest}`)
    // dietro un'anta il collo deve stare oltre la sua punta: lì chi passa lo può sfiorare, di quattro centimetri al massimo
    if (passing) assert.ok(Math.max(Math.abs(right) + LARGE.side, back + LARGE.ahead) <= 1 - HALF_BODY + (doored ? 0.04 : 0), `${name}: chi passa accanto ci inciampa`)
  }
})

test('ME-51, ME-63: dietro un’anta: la apre, prende, la richiude; e i pezzi spariscono solo ad anta aperta', async () => {
  const { changes, doors } = await backFrom(COLD, 3, 'fresh-milk', 6, 10)
  assert.equal(changes.at(-1)?.left, 0)
  assert.ok(changes.length >= 1)
  // il gesto dura tre secondi e ce ne sono due e mezzo: perde la coda, e fino a lì va con calma. Tocca a 0,525
  assert.ok(changes[0].after > 1.5 && changes[0].after < 1.85, `la mano tocca dopo ${changes[0].after.toFixed(2)} secondi`)
  const wide = doors.indexOf(1)
  assert.ok(wide > 0 && doors[0] < 0.2 && doors[doors.length - 1] === 0, 'si apre piano, tutta, e alla fine è chiusa')
  assert.ok(wide * FRAME < changes[0].after, 'è già aperta quando la mano tocca')
})

test('ME-65: se gli si chiede altro rimette i pezzi sul ripiano: appoggia il collo, lo svuota, e il collo sparisce', async () => {
  const state = shopWith(['wall-shelf-small', 6, 2, S], ...DRY), other = state.furniture[state.furniture.length - 3].id
  toShelf(state, inStore(state), 1, 'penne', 20)
  toShelf(state, other, 1, 'rice', 1)
  toDock(state, 0, 'rice', 10)
  standAt(state, 2, 3)
  // «Fallo subito»: il lavoro chiesto dopo passa davanti a quello che sta facendo (PA-128)
  const first: Command = { do: 'owner.sort', get task() { return state.tasks[1].id }, get before() { return state.tasks[0].id } }
  const shop = await working(state, [ASKED, takeBack(inStore(state), 1)], [1.9, restock(other, 1)], [1.9, first]), slot = [...shop.play.shop.furniture.values()].find(({ now }) => now.id === inStore(state))?.slot ?? NONE
  let puts = 0, before = 20
  const seen: number[] = []
  shop.run(9, () => {
    const { motion, row } = shop, left = shop.seen(slot, 1)
    if (left !== before) seen.push(before = left)
    if (!motion.puts(row) || motion.furniture(row) !== slot) return
    puts++
    const [crate] = shop.held()
    if (shop.since() > 0.6) assert.ok(crate && crate.y === 0, 'il collo sta a terra mentre lui lo svuota')
  })
  // quattro minuti e mezzo per 20 pezzi: tre prese da un secondo e mezzo
  assert.deepEqual([seen, puts > 200], [[0, 7, 13, 20], true])
  assert.equal(shop.held().length, 0, 'il collo vuoto non c’è più')
})

test('ME-52, AS-99: «Rifornisci» dal retro: prende il collo dal modulo quando le mani lo toccano, lo posa a terra, e vuoto sparisce lì', async () => {
  const state = shopWith(...DRY), model = await people()
  toShelf(state, inBack(state), 1, 'rice', 10)
  toShelf(state, inStore(state), 1, 'rice', 1)
  standAt(state, 16, 4)
  const shop = await working(state, [ASKED, restock(inStore(state), 1)]), rack = touchesAt(shop, model, shop.slotOf('storage-rack-small'), 1)
  let ended = 0, last: Point | null = null, furthest = 0
  shop.run(11, () => {
    rack.look()
    furthest = Math.max(furthest, Math.hypot(shop.motion.asideX(shop.row), shop.motion.asideZ(shop.row)))
    const all = shop.crates()
    assert.ok(all.length <= 1, `a ${shop.time().toFixed(2)} secondi si vedono ${all.length} colli`)
    if (all.length) last = all[0]
    else ended ||= shop.time()
  })
  const [taken] = rack.touches
  assert.deepEqual([rack.touches.length, taken.units, onShelves(state, inStore(state))[0]], [1, 0, ['rice', 11]])
  assert.ok(taken.after >= TOUCH - 1e-6 && taken.after < TOUCH + 1.5 * FRAME, `lo prende dopo ${taken.after.toFixed(3)} secondi`)
  // di lato fa un passo, il collo sta a 22 centimetri dal centro; ma in avanti sei centimetri e basta, se no il petto tocca le assi
  assert.ok(furthest <= Math.hypot(0.23, 0.06) && furthest > 0.2, `si sposta di ${furthest.toFixed(3)} metri`)
  assert.ok(taken.side < 0.2, `le mani sono a ${taken.side.toFixed(3)} metri dal collo`)
  assert.ok(ended > 8 && last?.[1] === 0, 'sparisce da terra, non fra le braccia')
})

test('ME-58, AS-89: due colli di prodotti diversi in un viaggio: nessuno sparisce o si raddoppia, e camminando stanno uno sopra l’altro', async () => {
  for (const back of [false, true]) {
    const state = shopWith(['wall-shelf-small', 3, 2, S], ...DRY), [other, one] = state.furniture.slice(-3).map(({ id }) => id), goods: readonly CatalogId[] = ['rice', 'flour']
    goods.forEach((product, i) => toDock(state, 3 + i, product, getGoods(product).crate))
    standAt(state, 16, 10)
    if (back) goods.forEach((product, i) => toShelf(state, [one, other][i], 1, product, 1))
    const shop = await working(state, ...(back ? goods.map((_, i): Order => [ASKED + i * 0.02, restock([one, other][i], 1)]) : [[ASKED, work({ kind: 'store' })] as const]))
    let two = 0, open = 0, grounded = 0, walked = 0
    shop.run(back ? 21 : 9, () => {
      const at = `a ${shop.time().toFixed(2)} secondi`, held = shop.held(), floor = held.filter(({ y }) => y < 0.01)
      // all'inizio della strada li sta ancora riprendendo da terra
      walked = shop.motion.action(shop.row) === ACTION.walk ? walked + FRAME : 0
      // finché non si svuotano sono sempre due, fra lo scarico, i moduli, le braccia e per terra
      if (!back) assert.equal(shop.crates().length, 2, at)
      assert.ok(held.length <= 2, `${at} ne ha ${held.length}`)
      for (const product of goods) {
        const mine = held.filter((one) => one.product === product)
        assert.ok(mine.length <= 1, `${at} ${product} si vede ${mine.length} volte`)
      }
      if (walked > 0.7 && held.length === 2) {
        two++
        const [upper, lower] = [held.find(({ product }) => product === goods[0]), held.find(({ product }) => product === goods[1])]
        assert.ok(upper && lower && upper.y - lower.y > 0.2 && Math.hypot(upper.x - lower.x, upper.z - lower.z) < 0.02, `${at} non sono uno sopra l’altro`)
      }
      if (floor.length === 2) { grounded++; assert.ok(Math.hypot(floor[0].x - floor[1].x, floor[0].z - floor[1].z) > 0.37, `${at} a terra si toccano`) }
      const opened = held.filter((one) => one.open !== undefined)
      assert.ok(opened.length <= 1, `${at} ne ha aperti ${opened.length}`)
      if (opened.length) open++
    })
    assert.ok(two > 60, `due colli insieme per ${two} fotogrammi`)
    assert.ok(back ? grounded > 30 && open > 60 : open === 0, `a terra in due per ${grounded} fotogrammi, e uno aperto per ${open}`)
    assert.equal(shop.held().length, 0)
    assert.deepEqual(atDock(state), Array(6).fill(null))
  }
})

/**
 * Guarda ogni collo in ogni fotogramma: fra le braccia, per terra, e quando passa fra lui e lo scarico o un modulo. Dà lo spostamento più lungo
 * fra due fotogrammi, in metri, e di quanto gira al massimo. Uno che si apre o sparisce per terra cresce da niente, e non conta.
 */
function longest(shop: Working, seconds: number): { readonly step: number; readonly turn: number; readonly at: number } {
  let step = 0, turn = 0, at = 0, before = new Map<Loose, Loose>()
  shop.run(FRAME)
  let stood = shop.crates()
  for (const one of shop.held()) before.set(one, { ...one })
  const goes = (far: number): void => { if (far > step) [step, at] = [far, shop.time()] }
  shop.run(seconds, () => {
    const now = new Map(shop.held().map((one) => [one, { ...one }])), stands = shop.crates()
    for (const [one, { x, y, z, turn: turned, scale }] of now) {
      const old = before.get(one), here: Point = [x, y, z]
      if (!old) { if (scale > 0.9) goes(Math.min(...stood.map((spot) => far(spot, here)))); continue }
      goes(far([old.x, old.y, old.z], here))
      const half = Math.abs(turnBetween(old.turn, turned))
      turn = Math.max(turn, Math.min(half, Math.PI - half))
    }
    for (const [one, { x, y, z, scale }] of before) if (!now.has(one) && scale > 0.9) goes(Math.min(...stands.map((spot) => far(spot, [x, y, z]))))
    before = now
    stood = stands
  })
  return { step, turn, at }
}
test('AS-89, AS-99: un collo non salta mai: segue le mani mentre lui si gira, gli passa intorno e poi scende; con due colli, e fermandosi a metà, lo stesso', async () => {
  const rack = DRY[1], jobs: (readonly [name: string, seconds: number, start: () => readonly [state: State, ...orders: readonly Order[]]])[] = []
  const filled = (state: State, count: number): readonly Id[] => { toDock(state, 0, 'rice', 10); toDock(state, 1, 'flour', 12); standAt(state, 16, 10); return state.furniture.slice(-count).map(({ id }) => id) }
  for (const side of [N, E, S, W] as const) {
    jobs.push([`due colli alle gondole girate verso ${side}`, 24, () => {
      const state = shopWith(['gondola-small', 6, 6, side], ['gondola-small', 10, 6, side], rack), [one, other] = filled(state, 3)
      toShelf(state, one, 1, 'rice', 1)
      toShelf(state, other, 1, 'flour', 1)
      return [state, [ASKED, restock(one, 1)], [ASKED, restock(other, 1)]]
    }], [`indietro dalla gondola girata verso ${side}`, 16, () => {
      const state = shopWith(['gondola-small', 6, 6, side], rack), gondola = inStore(state)
      toShelf(state, gondola, 1, 'rice', 10)
      toShelf(state, gondola, 2, 'flour', 12)
      standAt(state, 9, 9)
      return [state, [ASKED, takeBack(gondola, 1, 2)]]
    }])
  }
  jobs.push(['due colli in magazzino', 10, () => { const state = shopWith(...DRY); filled(state, 1); return [state, [ASKED, work({ kind: 'store' })]] }])
  jobs.push(['al frigo', 16, () => { const state = shopWith(...COLD); toShelf(state, inStore(state), 5, 'fresh-milk', 1); toDock(state, 3, 'fresh-milk', 24); standAt(state, 16, 10); return [state, [ASKED, restock(inStore(state), 5)]] }])
  for (let after = 0.1; after < 1.1; after += 0.1) {
    jobs.push([`fermato dopo ${after.toFixed(1)} secondi, prendendolo`, 2.5, () => { const state = shopWith(...DRY); toDock(state, 3, 'rice', 10); standAt(state, 16, 10); return [state, [ASKED, work({ kind: 'store' })], [ASKED + after, { do: 'owner.stop' }]] }])
    jobs.push([`fermato dopo ${after.toFixed(1)} secondi, posandolo`, 2.5, () => { const state = shopWith(...DRY); toHand(state, 'rice', 10); standAt(state, 16, 9); return [state, [ASKED, work({ kind: 'putBack' })], [ASKED + after, { do: 'owner.stop' }]] }])
  }
  for (const [name, seconds, start] of jobs) {
    const { step, turn, at } = longest(await working(...start()), seconds)
    // le mani da sole ne fanno quasi dieci, di chi cammina e intanto si gira
    assert.ok(step < 0.13 && (step > 0.05 || name.startsWith('fermato')), `${name}: a ${at.toFixed(2)} secondi un collo fa ${(step * 100).toFixed(1)} centimetri in un fotogramma`)
    assert.ok(turn < 0.25, `${name}: un collo gira di ${turn.toFixed(2)} in un fotogramma`)
  }
})

test('ME-63, AS-99: a ogni presa un pezzo esce dal collo, passa per la mano e arriva sul ripiano; «Riporta in magazzino» fa il contrario', async () => {
  const [, rack] = DRY, [, cold] = COLD, twin: Piece = ['fridge-double-door', 6, 2, S]
  // quante prese: due in 2,5 secondi, tre in 4,5, una se i pezzi stanno in una mano; dietro un'anta un secondo e mezzo in più
  const cases: readonly { readonly name: string; readonly pieces: readonly Piece[]; readonly shelf: number; readonly stand: readonly [col: number, row: number]; readonly product: CatalogId; readonly units: number; readonly back?: true; readonly shown: readonly number[] }[] = [
    { name: 'dieci pacchi di riso', pieces: DRY, shelf: 1, stand: [2, 3], product: 'rice', units: 10, shown: [6, 11] },
    { name: 'venti pacchi di penne', pieces: DRY, shelf: 1, stand: [2, 3], product: 'penne', units: 20, shown: [8, 14, 21] },
    { name: 'due pacchi', pieces: DRY, shelf: 1, stand: [2, 3], product: 'penne', units: 2, shown: [3] },
    { name: 'su una gondola', pieces: [['gondola-small', 6, 5, S], rack], shelf: 1, stand: [6, 6], product: 'rice', units: 10, shown: [6, 11] },
    { name: 'in alto nel frigo', pieces: COLD, shelf: 1, stand: [2, 3], product: 'fresh-milk', units: 6, shown: [4, 7] },
    { name: 'in basso nel frigo', pieces: COLD, shelf: 5, stand: [2, 3], product: 'fresh-milk', units: 6, shown: [4, 7] },
    { name: 'dietro l’anta di destra', pieces: [twin, cold], shelf: 8, stand: [7, 3], product: 'fresh-milk', units: 6, shown: [4, 7] },
    { name: 'riporta il riso', pieces: DRY, shelf: 1, stand: [2, 3], product: 'rice', units: 10, back: true, shown: [0] },
    { name: 'riporta il latte', pieces: COLD, shelf: 3, stand: [2, 3], product: 'fresh-milk', units: 6, back: true, shown: [0] },
    { name: 'riporta da destra', pieces: [twin, cold], shelf: 8, stand: [7, 3], product: 'fresh-milk', units: 6, back: true, shown: [0] },
  ]
  for (const { name, pieces, shelf, stand, product, units, back, shown } of cases) {
    const state = shopWith(...pieces), its = inStore(state)
    toShelf(state, its, shelf, product, back ? units : 1)
    if (!back) toHand(state, product, units)
    standAt(state, ...stand)
    const shop = await working(state, [ASKED, back ? takeBack(its, shelf) : restock(its, shelf)]), slot = [...shop.play.shop.furniture.values()].find(({ now }) => now.id === its)?.slot ?? NONE
    const inside: number[] = [], seen: number[] = [], spot = (): Point => { const at = shop.goods.spotOf(slot, shelf, Math.max(1, shop.seen(slot, shelf))); assert.ok(at); return [at.x, at.y, at.z] }
    let left = shop.seen(slot, shelf), its1: Loose | null = null, before: Point | null = null, from = spot(), flown = 0
    shop.run(5, () => {
      const what = `${name}, dopo ${shop.since().toFixed(2)} secondi`, now = [...shop.loose].filter(({ crate }) => !crate), [one = null] = now, box = shop.held()[0], units = shop.seen(slot, shelf)
      assert.ok(now.length <= 1, `${what}: si vedono ${now.length} pezzi per aria`)
      if (box?.open !== undefined && box.open !== inside.at(-1)) inside.push(box.open)
      // sparisce dov'è arrivato: sul ripiano, proprio quando il numero cambia; o nel collo
      if (its1 && before && one !== its1) assert.ok(back ? box && far(before, [box.x, box.y, box.z]) < 0.25 : units !== left && far(before, spot()) < 0.06, `${what}: è sparito a mezz’aria`)
      if (units !== left) { seen.push(units); if (!back) assert.ok(its1, `${what}: compaiono pezzi, e in mano non aveva niente`) }
      if (one) {
        const at: Point = [one.x, one.y, one.z], [x, z] = shop.cast.groundOf(shop.row)
        if (one !== its1) {
          flown++
          assert.ok(back ? far(at, from) < 0.06 : box && far(at, [box.x, box.y, box.z]) < 0.12, `${what}: non parte da dove stava`)
        } else if (before) assert.ok(far(before, at) < 0.14, `${what}: salta di ${far(before, at).toFixed(2)} metri`)
        assert.ok(Math.hypot(at[0] - x, at[2] - z) > 0.18, `${what}: passa attraverso chi lavora`)
        before = at
      }
      its1 = one
      left = units
      if (units) from = spot()
    })
    assert.deepEqual([seen, flown], [shown, shown.length], name)
    // nel collo a terra se ne vedono tanti quanti ne mancano al ripiano; se lo tocca prima della prima presa, anche il collo pieno
    assert.deepEqual(back ? inside : inside.filter((left) => left !== units), back ? [0, units] : shown.map((there) => units + 1 - there), `${name}: dentro il collo`)
    assert.equal(its1, null, name)
  }
})

/**
 * Dov'è la mano rispetto alla merce di un ripiano: quanto manca alla prima fila, quanto è di lato rispetto al pezzo `units`, e quanto è più in
 * alto di dove dovrebbe. Si prende a 12 centimetri dalla base; ma la presa più bassa è a 36 centimetri da terra e la più alta a 1,45, per chi
 * è alto `size` 1 (modelli.md, 8.5).
 */
function fromGoods(shop: Pick<Working, 'goods'>, slot: number, shelf: number, product: CatalogId, units: number, [x, y, z]: Point, yaw: number, size = 1): { readonly out: number; readonly side: number; readonly high: number } {
  const spots = Array.from({ length: units }, (_, i) => { const spot = shop.goods.spotOf(slot, shelf, i + 1); assert.ok(spot); return spot }), last = spots[units - 1]
  // chi prende guarda verso il ripiano: quanto è lontano da lui, lungo il suo sguardo, il davanti del pezzo più vicino
  const near = Math.min(...spots.map((spot) => (spot.x - x) * Math.sin(yaw) + (spot.z - z) * Math.cos(yaw) - (sizeOf(product)[1] * spot.scale) / 2))
  return { out: near, side: Math.abs((last.x - x) * Math.cos(yaw) - (last.z - z) * Math.sin(yaw)), high: y - Math.min(1.45, Math.max(0.36, (last.y + 0.12) / size)) * size }
}

test('negozio-3d, 7.5: su ogni arredo la mano si ferma davanti al pezzo, mai dentro la merce; il corpo si sposta al massimo di 13 centimetri', async () => {
  const [, rack] = DRY, [, cold] = COLD, model = await people(), cases: readonly (readonly [name: CatalogId, row: number, shelves: readonly number[], product: CatalogId])[] = [
    ['wall-shelf-small', 2, [1], 'penne'], ['wall-shelf-large', 2, [1], 'rice'], ['gondola-small', 5, [1, 2], 'olive-oil'],
    ['fridge-single-door', 2, [1, 3, 5], 'fresh-milk'], ['fridge-double-door', 2, [1, 3, 5, 6, 8, 10], 'fresh-milk'],
  ]
  const steps: number[] = [], sides: number[] = []
  for (const [name, line, shelves, product] of cases) for (const shelf of shelves) {
    const state = shopWith([name, 6, line, S], product === 'fresh-milk' ? cold : rack), its = inStore(state)
    toShelf(state, its, shelf, product, 1)
    toHand(state, product, 6)
    standAt(state, 10, 9)
    const shop = await working(state, [ASKED, restock(its, shelf)]), bodies = bodiesOf(shop.cast, model), slot = shop.slotOf(name), { motion, row } = shop
    let left = shop.seen(slot, shelf)
    shop.run(10, () => {
      const now = shop.seen(slot, shelf), aside = Math.hypot(motion.asideX(row), motion.asideZ(row))
      if (motion.action(row) === ACTION.stock) { steps.push(aside); assert.ok(aside < 0.1301, `${name}, ripiano ${shelf}: si sposta di ${aside.toFixed(3)} metri`) }
      if (now === left) return
      left = now
      const [, palm] = bodies.palms(row), { out, side, high } = fromGoods(shop, slot, shelf, product, now, palm, motion.restYaw(row))
      assert.ok(Math.abs(out) < 0.01, `${name}, ripiano ${shelf}: la mano è ${Math.abs(out).toFixed(3)} metri ${out < 0 ? 'dentro la' : 'lontana dalla'} merce`)
      assert.ok(Math.abs(high) < 0.02, `${name}, ripiano ${shelf}: la mano è ${high.toFixed(3)} metri troppo in alto`)
      // di lato arriva al pezzo, o ha già fatto tutto il passo che può
      assert.ok(side < 0.01 || aside > 0.129, `${name}, ripiano ${shelf}: al pezzo mancano ${side.toFixed(2)} metri, e si è spostato di ${aside.toFixed(3)}`)
      sides.push(side)
    })
  }
  assert.ok(sides.length >= 20 && sides.filter((side) => side < 0.01).length >= 8 && Math.max(...steps) > 0.12, `${sides.length} prese, ${sides.filter((side) => side < 0.01).length} proprio davanti al pezzo`)
})

test('negozio-3d, 7.5: anche chi è basso, o alto, arriva al filo dell’asse con la mano, e all’altezza del pezzo', async () => {
  const shop = await runningShop(), model = await people(), bodies = bodiesOf(shop.cast, model), { motion, rows, shop: play } = shop.play, touched = new Set<string>(), sizes: number[] = [], sides: number[] = [], before = new Map<string, number>()
  // nella fase 1 sono tutti alti uguali: qui uno sì e uno no è alto il 92%, e gli altri il 106%
  const everyone = (shop.cast as unknown as { readonly all: ReadonlyMap<number, { tall: number; readonly passer: { readonly placeX: number; readonly placeZ: number } }> }).all, sizeOfRow = (row: number): number => (row % 2 ? 0.92 : 1.06)
  shop.run(100, () => {
    for (const [row, one] of everyone) one.tall = sizeOfRow(row)
    for (const row of rows.values()) {
      if (motion.action(row) !== ACTION.take) continue
      const slot = motion.furniture(row), shelf = motion.shelf(row), key = `${row}:${motion.start(row)}`, now = shop.seen(slot, shelf), left = before.get(key) ?? now
      before.set(key, Math.max(left, now))
      if (now === left || touched.has(key)) continue
      touched.add(key)
      // se sullo stesso ripiano sta prendendo anche un altro, il pezzo può essere il suo
      if ([...rows.values()].filter((other) => motion.action(other) === ACTION.take && motion.furniture(other) === slot && motion.shelf(other) === shelf).length > 1) continue
      // il primo pezzo: la mano è proprio lì. Gli altri li toglie tenendola sul ripiano
      const product = play.furniture.get(slot)?.now.shelves[shelf - 1].product, size = sizeOfRow(row)
      if (!product) continue
      const [, palm] = bodies.palms(row), { out, side, high } = fromGoods(shop, slot, shelf, product, left, palm, motion.restYaw(row), size), aside = Math.hypot(motion.asideX(row), motion.asideZ(row))
      // davanti c'era già un altro: sta un passo più in là, e l'ultimo pezzetto lo fa il pezzo. Dentro la merce non ci va mai
      const { placeX, placeZ } = everyone.get(row)?.passer ?? assert.fail()
      if (placeX || placeZ) { assert.ok(out > -0.012 && out < 0.12, `chi sta di lato ha la mano a ${out.toFixed(3)} metri dalla merce`); continue }
      sizes.push(size)
      if (aside < 0.129) sides.push(side)
      assert.ok(Math.abs(out) < 0.012, `alto ${size}: la mano è ${Math.abs(out).toFixed(3)} metri ${out < 0 ? 'dentro la' : 'lontana dalla'} merce`)
      assert.ok(Math.abs(high) < 0.02, `alto ${size}: la mano è ${high.toFixed(3)} metri troppo in alto`)
      assert.ok(side < 0.004 || aside > 0.129, `alto ${size}: al pezzo mancano ${side.toFixed(3)} metri di lato`)
    }
  })
  assert.ok(sizes.length > 20 && new Set(sizes).size === 2 && sides.length > 3, `${sizes.length} prese, da ${Math.min(...sizes)} a ${Math.max(...sizes)}; ${sides.length} proprio davanti al pezzo`)
})

test('AS-99: fermato in qualunque istante, non resta niente a mezz’aria: si vede ciò che dicono le regole', async () => {
  const stop: Command = { do: 'owner.stop' }, stops: number[] = []
  const jobs: readonly (readonly [name: string, pieces: readonly Piece[], start: (state: State) => Command, lasts: number, action?: number])[] = [
    ['allo scarico', DRY, (state) => { toDock(state, 3, 'rice', 10); standAt(state, 16, 10); return work({ kind: 'store' }) }, 1],
    ['rimettendo a posto', DRY, (state) => { toHand(state, 'rice', 10); standAt(state, 16, 9); return work({ kind: 'putBack' }) }, 1],
    ['a un ripiano', DRY, (state) => { toShelf(state, inStore(state), 1, 'penne', 20); standAt(state, 2, 3); return takeBack(inStore(state), 1) }, 1],
    ['davanti al frigo', COLD, (state) => { toShelf(state, inStore(state), 3, 'fresh-milk', 6); standAt(state, 2, 3); return takeBack(inStore(state), 3) }, 2.5],
    ['rifornendo', DRY, (state) => { toShelf(state, inStore(state), 1, 'rice', 1); toHand(state, 'rice', 10); standAt(state, 2, 3); return restock(inStore(state), 1) }, 2.5, ACTION.stock],
    ['rifornendo il frigo', COLD, (state) => { toShelf(state, inStore(state), 3, 'fresh-milk', 1); toHand(state, 'fresh-milk', 6); standAt(state, 2, 3); return restock(inStore(state), 3) }, 4, ACTION.stock],
  ]
  for (const [name, pieces, start, lasts, action = ACTION.crate] of jobs) for (let after = 0.3; after < lasts + 0.1; after += 0.1) {
    const state = shopWith(...pieces), command = start(state), shop = await working(state, [ASKED, command], [ASKED + after, stop])
    const { motion, row, play } = shop
    let done = 0, stopped = 0, before: readonly [x: number, z: number] | null = null
    const what = (): string => `${name}, fermato dopo ${done.toFixed(2)} secondi`
    shop.run(ASKED + after + 0.9, () => {
      const at = [motion.x[row], motion.z[row]] as const
      // i trenta centimetri del passo avanti li rifà indietro, non sparisce da lì
      if (before) assert.ok(Math.hypot(at[0] - before[0], at[1] - before[1]) < 0.06, `${what()}: salta`)
      before = at
      if (motion.action(row) === action) { done = shop.since(); return }
      if (!done) return
      // da subito, non dopo un po'. Solo un collo che aveva appena preso ci mette qualche decimo di secondo a tornare al suo posto
      const { dock, furniture } = play.shop, flies = shop.held().length > (play.shop.owner()?.holds ? 1 : 0) && shop.time() < (stopped || Infinity) + 0.45
      dock.forEach((crate, i) => assert.ok(shop.seen(NONE, i + 1) === (crate?.units ?? 0) || flies, `${what()}: il posto ${i + 1} dello scarico`))
      for (const { slot, now: { model, shelves } } of furniture.values()) shelves.forEach(({ units }, i) => assert.equal(shop.seen(slot, i + 1), units, `${what()}: il ripiano ${i + 1} di ${model}`))
      // anche quello che aveva aperto per terra, ancora vuoto, ci mette un attimo a sparire
      const crates = shop.held().length, his = play.shop.owner()?.holds ? 1 : 0
      stopped ||= shop.time()
      assert.ok(crates === his || (crates === 1 && shop.time() < stopped + 0.45), `${what()}: si vedono ${crates} colli in giro`)
    })
    assert.equal(motion.action(row), ACTION.idle, what())
    stops.push(done / lasts)
    // ciò che ha ancora lo tiene fra le braccia, davanti a sé, e non si muove nient'altro
    assert.equal(shop.loose.size, shop.held().length, what())
    for (const { x, y, z, scale } of shop.held()) assert.ok(scale === 1 && y > 0.6 && y < 0.8 && Math.hypot(x - motion.x[row], z - motion.z[row]) < 0.5, `${what()}: il collo è rimasto in ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`)
    assert.ok(Math.hypot(motion.asideX(row), motion.asideZ(row)) < 0.005, `${what()}: è rimasto spostato`)
  }
  assert.ok(Math.min(...stops) < 0.2 && Math.max(...stops) > 0.8, 'prima e dopo che le mani hanno toccato')
})

test('AS-89: la chiave si vede in mano solo mentre monta', async () => {
  const shop = await runningShop(0, new RealShop('first-furniture')), { play } = shop, parcel = [...play.shop.furniture.values()].find(({ now }) => now.state === 'parcel')
  assert.ok(parcel, 'nella partita pronta non c’è più niente da montare')
  const again = await runningShop(0, new RealShop('first-furniture', [[ASKED, work({ kind: 'build', furniture: parcel.now.id })]])), owner = again.play.shop.owner(), row = owner && again.play.rows.get(owner.who)
  assert.ok(row !== undefined && row !== null)
  let builds = 0, walks = 0
  again.run(24, () => {
    const { motion } = again.play, build = motion.action(row) === ACTION.build
    if (build) builds++
    else walks++
    assert.equal(again.wearing('wrench'), build ? 1 : 0, `a ${(motion.start(row)).toFixed(2)}, ${build ? 'monta senza chiave' : 'ha ancora la chiave'}`)
  })
  assert.ok(builds > 600 && walks > 60, `ha montato per ${builds} fotogrammi, e fatto altro per ${walks}`)
})

test('ME-63, AS-99: chi monta un arredo con un collo in mano lo appoggia a terra chiuso, e alla fine lo riprende', async () => {
  const state = openReady('first-furniture'), parcel = state.furniture.find((one) => one.state === 'parcel')
  assert.ok(parcel, 'nella partita pronta non c’è più niente da montare')
  toHand(state, 'rice', 10)
  const shop = await runningShop(0, new RealShop(state, [[ASKED, work({ kind: 'build', furniture: parcel.id })]])), { play: { motion, rows, shop: { people } } } = shop, seen: string[] = []
  const row = [...people.values()].flatMap(({ who, person }) => (person.kind === 'owner' ? rows.get(who) ?? [] : []))[0]
  shop.run(20, () => {
    const [crate] = shop.loose, now = `${crate.y > 0.1 ? 'in braccio' : 'a terra'}, ${crate.open === undefined ? 'chiuso' : 'aperto'}`
    if (motion.action(row) === ACTION.build && now !== seen.at(-1)) seen.push(now)
  })
  // la discesa dura un terzo di secondo
  assert.deepEqual(seen, ['in braccio, chiuso', 'a terra, chiuso'])
  assert.ok([...shop.loose].every(({ y }) => y > 0.6), 'finito di montare lo ha di nuovo in braccio')
})

test('negozio-3d, 7.5: una partita che si apre in pausa, con il proprietario a metà di un gesto: lui si vede, e si vede ancora quando riparte', async () => {
  const state = shopWith(...DRY), shelf = inStore(state)
  toShelf(state, shelf, 1, 'rice', 2)
  toDock(state, 0, 'rice', 10)
  standAt(state, 16, 9)
  assert.ok(apply(state, restock(shelf, 1)).ok)
  while (ownerOf(state).gesture?.kind !== 'put') advance(state, state.now + 100)
  const shop = await working(state)
  const seen = (when: string): void => assert.ok(shop.cast.groundOf(shop.row).every(Number.isFinite), when)
  // in pausa i fotogrammi vanno avanti, il tempo no
  for (let i = 0; i < 30; i++) { shop.cast.update(0, true); seen('in pausa') }
  shop.run(1)
  seen('ripartito')
})
