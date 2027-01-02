// Ciò che una persona ha con sé (decisione 64; docs/progetto/9-aspetto.md, AS-89 e AS-90): la merce di un cliente non si vede in mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS } from '../../src/catalog'
import type { CatalogId } from '../../src/shared/basics'
import { ACTION } from '../../src/shared/frame'
import { BAG } from '../../src/world/bag'
import { movementFor } from '../../src/world/acting'
import type { Hands, Spot } from '../../src/world/carried'
import { Carried } from '../../src/world/carried'
import type { Loose } from '../../src/world/goods'
import { crateFor, sizeOf } from '../../src/world/goods'
import { diskModels } from './disk'
import { runningShop } from './running'

const FRAME = 1 / 60, RICE: CatalogId = 'rice', FLOUR: CatalogId = 'flour'
const spot = (x: number, scale = 1): Spot => ({ x, y: 1, z: 0, turn: 0, scale })
/** Il collo fra le braccia sta a 5, a terra a 6; la mano a 10. Chi li ha è lontano: qui nessuno gli gira intorno. */
const HANDS: Hands = { crate: () => spot(5), piece: () => spot(10, 1.4), basket: () => spot(5), stands: () => [5, -100], faces: () => 0, body: () => [5, 100] }, FLOOR = spot(6)
function person(): { carried: Carried; loose: Set<Loose>; at: (time: number) => Loose[] } {
  const loose = new Set<Loose>(), carried = new Carried({ carry: (one) => { loose.add(one); return one }, drop: (one) => { loose.delete(one) }, crateHigh: () => 0.3 })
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

/** Il pezzo che si vede adesso, senza il collo: dove, quanto grande e come girato. */
const piece = (seen: readonly Loose[]): readonly number[] | null => { const [one] = seen.filter(({ crate }) => !crate); return one ? [one.x, one.scale, one.turn].map((value) => Math.round(value * 1000) / 1000) : null }

test('ME-63, AS-99: un pezzo esce dal collo a terra, passa per la mano e arriva sul ripiano proprio quando la mano tocca', () => {
  const { carried, at } = person(), shelf: Spot = { ...spot(12), turn: 1 }
  carried.hold({ what: 'crate', products: [RICE], fill: 3 }, 0)
  carried.put([FLOOR], 0)
  assert.equal(piece(at(0.9)), null)
  carried.give(RICE, shelf, 1, 1.4, 2)
  assert.deepEqual(piece(at(1)), [6, 0.7, 1], 'nasce dentro il collo, piccolo la metà, già girato come sul ripiano')
  const [half] = at(1.2).filter(({ crate }) => !crate)
  assert.ok(Math.abs(half.x - 8) < 1e-9 && half.y > 1.7, 'verso la mano fa un arco')
  for (const time of [1.4, 1.6, 1.84]) assert.deepEqual(piece(at(time)), [10, 1.4, 1], 'poi segue la mano')
  assert.deepEqual(piece(at(1.925)), [11, 1.2, 1], 'la lascia un decimo e mezzo prima del contatto')
  assert.ok(piece(at(1.99)))
  assert.equal(piece(at(2)), null, 'al contatto si vede quello del ripiano')
  assert.equal(at(2).length, 1, 'e il collo è ancora lì')
  // con pochissimo tempo fa tutto più in fretta, ma arriva quando deve; se è già tardi non parte
  carried.give(RICE, shelf, 3, 3.4, 3.2)
  assert.deepEqual([piece(at(3))?.[0], piece(at(3.1))?.[0], piece(at(3.15))?.[0], piece(at(3.2))], [6, 10, 11, null])
  carried.give(RICE, shelf, 4, 4, 4)
  assert.equal(piece(at(4)), null)
})

test('ME-63, AS-99: il collo si apre quando tocca terra e si richiude quando le mani lo riprendono; uno nuovo nasce aperto, e vuoto sparisce aperto', () => {
  const { carried, at } = person(), open = (time: number): number | undefined => at(time)[0]?.open
  carried.inside = 4
  carried.hold({ what: 'crate', products: [RICE], fill: 3 }, 0)
  carried.use(RICE)
  assert.equal(open(0.5), undefined, 'fra le braccia è chiuso')
  carried.put([FLOOR], 1)
  assert.deepEqual([open(1.1), open(1.3), open(1.36)], [undefined, undefined, 4], 'mentre lo appoggia è ancora chiuso')
  carried.inside = 1
  assert.equal(open(2), 1)
  // lo ha appoggiato per fare altro, per esempio montare
  carried.inside = null
  assert.equal(open(2.5), undefined)
  carried.put(null, 3)
  assert.deepEqual([open(3.01), open(4)], [undefined, undefined])
  // lo riappoggia, lo vuota, e per le regole non ce l'ha più
  carried.put([FLOOR], 5)
  carried.inside = 0
  assert.equal(open(6), 0)
  carried.hold(null, 6)
  assert.equal(open(6.1), 0, 'non si richiude mentre sparisce')
  assert.equal(at(6.3).length, 0)
  // chi toglie la merce da un ripiano ne apre uno, e poi lo posa allo scarico
  carried.open(RICE, 5, [FLOOR], 7)
  assert.equal(open(7.05), 0)
  carried.lay(RICE, spot(20), 9, true, HANDS)
  assert.equal(open(8.95), undefined, 'allo scarico va chiuso')
})

test('ME-51, AS-99: un pezzo tolto dal ripiano passa per la mano e finisce nel collo; se il collo non c’è più resta nella mano', () => {
  const { carried, at } = person()
  carried.open(RICE, 5, [FLOOR], 1)
  carried.take(RICE, spot(0), 2, 9, 0.25)
  assert.deepEqual(piece(at(2)), [0, 1, 0])
  for (const time of [2.1, 2.18]) assert.deepEqual(piece(at(time)), [10, 1.4, 0], 'in un decimo è nella mano')
  assert.deepEqual(piece(at(2.305)), [8, 1.05, 0], 'e in un quarto di secondo vola nel collo')
  assert.ok(at(2.305).some(({ crate, y }) => !crate && y > 1.7))
  assert.equal(piece(at(2.431)), null)
  // al gesto manca la metà del tempo: ci arriva lo stesso, tutto più in fretta
  carried.take(RICE, spot(0), 3, 3.215, 0.25)
  assert.deepEqual([piece(at(3.05))?.[0], piece(at(3.09))?.[0], piece(at(3.215))], [10, 10, null])
  const alone = person()
  alone.carried.give(RICE, spot(12), 1, 1.4, 2)
  assert.equal(piece(alone.at(1.1))?.[0], 10)
})

test('AS-99: anche un pezzo gira intorno a chi lavora, fra il collo che ha dietro e la mano che ha davanti', () => {
  // lui sta in 0, 0; la mano destra è avanti a 70 centimetri, il collo a terra dietro di lui, da una parte o dall'altra
  const hand: Spot = { x: -0.1, y: 0.9, z: 0.7, turn: 0, scale: 1 }, hands: Hands = { crate: () => hand, piece: () => hand, basket: () => hand, stands: () => [0, 0], faces: () => 0, body: () => [0, 0] }
  for (const [x, z] of [[0.4, -0.4], [-0.4, -0.4], [0.52, -0.56], [-0.52, -0.68]]) for (const stows of [false, true]) {
    const { carried, loose } = person(), shelf = { ...hand, z: 1 }
    carried.open(RICE, 5, [{ x, y: 0, z, turn: 0, scale: 1 }], 0)
    if (stows) carried.take(RICE, shelf, 1, 9, 0.25)
    else carried.give(RICE, shelf, 1, 1.25, 1.7)
    let before: Loose | null = null, seen = 0
    for (let time = 1; time < 1.7; time += FRAME) {
      carried.update(time, hands)
      const now = [...loose].find(({ crate }) => !crate)
      if (!now) continue
      seen++
      assert.ok(Math.hypot(now.x, now.z) > 0.38, `dal collo in ${x}, ${z} gli passa a ${Math.hypot(now.x, now.z).toFixed(2)} metri dal centro`)
      if (before) assert.ok(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) < 0.2, `dal collo in ${x}, ${z} salta`)
      before = { ...now }
    }
    // quattro decimi di secondo dal ripiano al collo, sette al contrario
    assert.ok(seen > 24, `si è visto per ${seen} fotogrammi`)
  }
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

test('AS-89: chi compra porta il cestino o il carrello, e quanto è pieno; è un’altra cosa solo quando cambia davvero', () => {
  const { carried, at } = person()
  carried.hold({ what: 'basket', products: [], fill: 0 }, 0)
  const empty = carried.brings
  assert.deepEqual(empty, { what: 'basket', fill: 0, bags: 0 })
  carried.hold({ what: 'basket', products: [RICE], fill: 0 }, 1)
  assert.equal(carried.brings, empty, 'con un pezzo in più ma la stessa altezza non si rifà il vestito')
  carried.hold({ what: 'basket', products: [RICE, FLOUR], fill: 1 }, 2)
  assert.deepEqual(carried.brings, { what: 'basket', fill: 1, bags: 0 })
  assert.equal(at(2).length, 0, 'la spesa è un mucchio dentro il cestino, non merce in mano')
  assert.equal(carried.loaded, false, 'chi ha il cestino cammina come gli altri')
  carried.hold({ what: 'cart', products: [RICE, FLOUR], fill: 3 }, 3)
  assert.deepEqual(carried.brings, { what: 'cart', fill: 3, bags: 0 })
  carried.hold({ what: 'bag', products: [RICE, FLOUR], fill: 1 }, 4)
  assert.deepEqual([carried.brings, carried.bag], [{ what: 'bag', fill: 0, bags: 1 }, true])
  carried.hold(null, 5)
  assert.equal(carried.brings, null)
  // chi ha il carrello lo spinge; finché il file non ha quei movimenti, cammina
  assert.deepEqual([movementFor(ACTION.walk, 'cart'), movementFor(ACTION.idle, 'cart')], [['push', 'walk'], ['push_idle', 'idle']])
})

test('AS-90, CL-159: una busta ogni dieci pezzi, due al massimo in mano; nel carrello pagato ci sono le buste e non il mucchio', () => {
  const { carried } = person(), goods = (units: number): string[] => Array.from({ length: units }, () => RICE)
  const bags = (holds: Parameters<typeof carried.hold>[0]): unknown => { carried.hold(holds, 0); return carried.brings }
  assert.deepEqual([1, 10, 11, 12].map((units) => bags({ what: 'bag', products: goods(units), fill: 1 })), [1, 1, 2, 2].map((many) => ({ what: 'bag', fill: 0, bags: many })))
  assert.deepEqual(([1, 2, 3] as const).map((fill) => bags({ what: 'cart', products: goods(9), fill, paid: true })), [1, 2, 3].map((many) => ({ what: 'cart', fill: 0, bags: many })))
  // lo riporta: due le prende in mano, e il carrello resta vuoto finché le regole non lo dicono
  carried.unload(1)
  assert.deepEqual(carried.brings, { what: 'cart', fill: 0, bags: 2, out: true })
  assert.deepEqual(bags({ what: 'bag', products: goods(12), fill: 3 }), { what: 'bag', fill: 0, bags: 2 })
})

test('AS-89: il cestino parte dal portacestini e arriva nella mano senza saltare; se il gesto si interrompe non ce l’ha più', () => {
  const { carried } = person(), stand = { x: 0.3, y: 0.44, z: 0.8, turn: 0, scale: 1 }
  const hands: Hands = { ...HANDS, basket: () => ({ x: 0.35, y: 0.3, z: 0, turn: 0, scale: 1 }), stands: () => [0, 0], body: () => [0, 0] }
  carried.borrow('basket', stand, 1)
  assert.deepEqual(carried.brings, { what: 'basket', fill: 0, bags: 0 })
  let before = { ...stand }
  for (let time = 1; time < 2.5; time += 1 / 60) {
    carried.update(time, hands)
    const at = carried.basket
    assert.ok(at)
    assert.ok(Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z) < 0.12, `salta a ${time.toFixed(2)}`)
    before = { ...at }
  }
  const held = hands.basket()
  assert.ok(Math.hypot(before.x - held.x, before.y - held.y, before.z - held.z) < 0.01, 'è nella sua mano')
  const has = carried.brings
  carried.hold({ what: 'basket', products: [], fill: 0 }, 3)
  assert.equal(carried.brings, has, 'quando lo dicono anche le regole non cambia niente')
  carried.giveBack(null, 4)
  assert.deepEqual([carried.brings, carried.basket], [null, null])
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
  carried.giveBack(null, 0.12)
  assert.equal(at(0.12).length, 0)
  // un collo che stava per posare torna fra le sue braccia da dov'era arrivato, e c'è solo lui
  const crate = { what: 'crate', products: [RICE], fill: 0 } as const
  carried.hold(crate, 1)
  carried.lay(RICE, spot(5.6), 2, true, HANDS)
  const [{ x: reached }] = at(1.95)
  assert.ok(reached > 5.2)
  carried.giveBack(crate, 1.96)
  assert.equal(carried.loaded, true)
  const [{ x: first }, ...more] = at(1.96)
  assert.ok(Math.abs(first - reached) < 1e-9 && more.length === 0, 'non salta')
  assert.deepEqual(at(2.4).map(({ x }) => x), [5])
  // e uno che aveva appena preso torna al suo posto, e lì sparisce: da allora si vede quello dello scarico
  carried.lift(FLOUR, 12, spot(5.6), 3, HANDS)
  assert.ok(at(3.1).length === 2 && !carried.returns)
  carried.giveBack(crate, 3.5)
  const back = at(3.6).find(({ product }) => product === FLOUR)
  assert.ok(carried.returns && back && back.x > 5 && back.x < 5.6)
  assert.deepEqual([at(3.8).length, carried.returns], [1, false])
})

test('AS-99: da terra alle braccia, e viceversa, il collo gira intorno a chi lo porta: non gli passa attraverso', () => {
  // lui sta in 0, 0 e guarda verso z; le braccia tengono il collo a 40 centimetri, e a terra sta dietro di lui, da una parte o dall'altra
  const ahead: Spot = { x: 0, y: 0.7, z: 0.4, turn: 0, scale: 1 }, hands: Hands = { crate: () => ahead, piece: () => ahead, basket: () => ahead, stands: () => [0, 0], faces: () => 0, body: () => [0, 0] }
  for (const [x, z] of [[0.4, -0.4], [-0.4, -0.4], [0.52, -0.56], [0, -0.52], [1, 0]]) {
    const { carried, loose } = person(), down = { x, y: 0, z, turn: 0, scale: 1 }
    carried.hold({ what: 'crate', products: [RICE], fill: 3 }, 0)
    for (const [where, from] of [[[down], 1], [null, 2]] as const) {
      carried.put(where, from)
      let before: { x: number; z: number } | null = null, passed = 0
      for (let time = from; time < from + 0.5; time += FRAME) {
        carried.update(time, hands)
        const [crate] = loose, far = Math.hypot(crate.x, crate.z)
        // proprio da dietro non si sa da che parte girare: lì ci passa attraverso, ed è il posto che si usa solo in una nicchia
        if (x) assert.ok(far > 0.33, `da ${x}, ${z} gli passa a ${far.toFixed(2)} metri dal centro`)
        if (before) { const step = Math.hypot(crate.x - before.x, crate.z - before.z); passed += step; assert.ok(step < 0.1, `da ${x}, ${z} salta di ${step.toFixed(2)} metri`) }
        before = { x: crate.x, z: crate.z }
      }
      assert.ok(passed >= Math.hypot(x, z - 0.4) - 1e-6, 'ci arriva davvero')
    }
  }
})

test('AS-89: chi rifornisce ha il collo fra le braccia, lo appoggia a terra mentre lavora e poi lo riprende', () => {
  const { carried, at } = person()
  carried.hold({ what: 'crate', products: [RICE], fill: 3 }, 0)
  assert.deepEqual(at(0).map(({ x, crate }) => [x, crate]), [[5, true]])
  assert.equal(carried.loaded, true)
  carried.put([FLOOR], 1)
  const [half] = at(1.175)
  assert.ok(half.x > 5.4 && half.x < 5.6, 'ci passa in poco più di un terzo di secondo')
  assert.equal(at(1.351)[0].x, 6)
  assert.equal(carried.loaded, false)
  // svuotandosi il collo è sempre lo stesso: resta a terra, non torna in braccio
  carried.hold({ what: 'crate', products: [RICE], fill: 2 }, 1.5)
  assert.deepEqual(at(1.5).map(({ x }) => x), [6])
  carried.put(null, 2)
  assert.equal(at(2.451)[0].x, 5, 'e un po’ di più per riprenderlo')
  carried.hold({ what: 'crate', products: [FLOUR], fill: 3 }, 4)
  assert.deepEqual(at(4).map(({ product }) => product), [FLOUR])
  carried.drop()
  assert.equal(at(5).length, 0)
})

test('AS-99: il collo che le mani hanno toccato parte da dov’era, arriva fra le braccia senza saltare e si raddrizza con calma', () => {
  const quarter = Math.PI / 2, { carried, at } = person()
  // a terra, 40 centimetri più in là e un metro più in basso, girato di un quarto
  carried.lift(RICE, 10, { x: 4.6, y: 0, z: 0, turn: quarter, scale: 1 }, 3, HANDS)
  assert.equal(carried.loaded, true)
  assert.deepEqual(at(3).map(({ x, y, z, turn, scale }) => [x, y, z, turn, scale]), [[4.6, 0, 0, quarter, 1]])
  let before = 0, turned = quarter
  for (let time = 3; time < 3.6; time += FRAME) {
    const [{ x, y, turn }] = at(time)
    // 1,08 metri a 5 al secondo, e un po' di arco
    assert.ok(y - before < 0.12 && x >= 4.6 && x <= 5, `dopo ${(time - 3).toFixed(2)} secondi`)
    assert.ok(turned - turn < 0.07 && turn <= turned, 'non gira di scatto')
    before = y
    turned = turn
  }
  assert.deepEqual(at(3.5).map(({ x, y, turn }) => [x, y, turn]), [[5, 1, 0]])
  // quello di uno scaffale è girato dall'altra parte: davanti e dietro sono uguali, e non fa mezzo giro
  const other = person()
  other.carried.lift(RICE, 10, { x: 4.6, y: 1, z: 0, turn: Math.PI, scale: 1 }, 0, HANDS)
  for (const time of [0, 0.1, 0.3, 2]) assert.ok(Math.abs(other.at(time)[0].turn - Math.PI) < 1e-9)
})

test('AS-99: il collo che si posa arriva al suo posto proprio quando le mani lo lasciano, e da lì si vede quello del ripiano', () => {
  const { carried, at } = person()
  carried.hold({ what: 'crate', products: [RICE], fill: 0 }, 0)
  const [mine] = at(0)
  // sei decimi di metro a 5 al secondo: parte 0,12 secondi prima
  carried.lay(RICE, spot(5.6), 1, true, HANDS)
  assert.equal(carried.loaded, false)
  assert.deepEqual(at(0.87).map((one) => [one === mine, one.x]), [[true, 5]], 'è lo stesso collo')
  assert.ok(at(0.94)[0].x > 5.2 && at(0.94)[0].x < 5.4)
  assert.equal(at(0.99).length, 1)
  assert.equal(at(1).length, 0)
  // le regole dicono che gliene resta: lo riprende da lì, non gli compare in braccio
  carried.hold(null, 1)
  assert.equal(at(1).length, 0)
  carried.lay(RICE, spot(5.6), 3, true, HANDS)
  at(3)
  carried.hold({ what: 'crate', products: [RICE], fill: 0 }, 3.1)
  assert.deepEqual([at(3.1)[0].x, at(3.35)[0].x], [5.6, 5])
  // se ne ha da posare un altro, intanto quello che tiene resta fra le braccia
  carried.lay(RICE, spot(5.6), 5, false, HANDS)
  assert.deepEqual([carried.loaded, at(4.95).length, at(5).length], [true, 2, 1])
})

/** I colli che si vedono: il prodotto, dove stanno (5 le braccia, 6 e 7 a terra), a che altezza, e quanti pezzi si vedono dentro quello aperto. */
const crates = (seen: readonly Loose[]): readonly unknown[] => seen.filter(({ crate }) => crate).map(({ product, x, y, open }) => [product, x, Math.round(y * 100) / 100, ...(open === undefined ? [] : [open])])

test('AS-89: due colli stanno uno sopra l’altro, sopra quello che poserà per primo; quando resta uno solo scende fra le mani', () => {
  const { carried, at } = person()
  carried.lift(RICE, 10, { ...spot(4.9), y: 0 }, 1, HANDS)
  // per alzare il secondo appoggia il primo, e poi lo riprende: gli va sopra
  carried.use(null)
  carried.put([FLOOR, spot(7)], 2, true)
  assert.deepEqual(crates(at(2.5)), [[RICE, 6, 1]])
  carried.lift(FLOUR, 10, { ...spot(4.9), y: 0 }, 2.5, HANDS)
  carried.put([FLOOR, spot(7)], 2.6, true)
  assert.deepEqual(crates(at(2.9)), [[RICE, 6, 1], [FLOUR, 5, 1]])
  carried.hold({ what: 'crate', products: [RICE, FLOUR], fill: 0 }, 3)
  carried.put(null, 3)
  assert.deepEqual([crates(at(3.5)), carried.loaded], [[[RICE, 5, 1.3], [FLOUR, 5, 1]], true])
  // posa quello di sopra: l'altro intanto è a terra
  carried.use(RICE)
  carried.put([FLOOR, spot(7)], 4, true)
  assert.deepEqual(crates(at(4.5)), [[RICE, 5, 1], [FLOUR, 6, 1]])
  carried.lay(RICE, spot(5.6), 5, true, HANDS)
  carried.hold({ what: 'crate', products: [FLOUR], fill: 0 }, 5)
  carried.put(null, 5)
  assert.deepEqual(crates(at(5.5)), [[FLOUR, 5, 1]])
  // se l'ordine cambia si scambiano, senza saltare
  carried.hold({ what: 'crate', products: [RICE, FLOUR], fill: 0 }, 6)
  at(7)
  carried.hold({ what: 'crate', products: [FLOUR, RICE], fill: 0 }, 7)
  assert.ok(at(7 + FRAME).every(({ y }) => y > 1 && y < 1.3))
  assert.deepEqual(crates(at(8)), [[FLOUR, 5, 1.3], [RICE, 5, 1]])
})

test('AS-89: mentre sistema un ripiano i due colli sono tutti e due a terra, e si apre solo quello che serve', () => {
  const { carried, at } = person(), places = [FLOOR, spot(7)]
  carried.hold({ what: 'crate', products: [RICE, FLOUR], fill: 0 }, 0)
  carried.use(FLOUR)
  carried.inside = 4
  carried.put(places, 1)
  assert.deepEqual([crates(at(2)), carried.loaded], [[[RICE, 7, 1], [FLOUR, 6, 1, 4]], false], 'quello che serve sta nel posto migliore')
  // vuoto, sparisce; con l'altro lavora da dove sta
  carried.hold({ what: 'crate', products: [RICE], fill: 0 }, 3)
  carried.use(RICE)
  carried.put(places, 3)
  assert.deepEqual(crates(at(3.5)), [[RICE, 7, 1, 4]])
  // due colli uguali: se ne apre uno
  const same = person()
  same.carried.hold({ what: 'crate', products: [RICE, RICE], fill: 0 }, 0)
  same.carried.use(RICE)
  same.carried.inside = 2
  same.carried.put(places, 0)
  assert.deepEqual(crates(same.at(1)), [[RICE, 6, 1, 2], [RICE, 7, 1]])
  // chi monta li appoggia tutti e due, chiusi
  same.carried.put(null, 2)
  same.carried.use(null)
  same.carried.put(places, 3)
  assert.deepEqual(crates(same.at(4)), [[RICE, 6, 1], [RICE, 7, 1]])
})

test('ME-51 e ME-59: la merce tolta da un ripiano finisce nel collo che ha già, finché ci sta; poi ne apre un altro', () => {
  const { carried, at } = person(), places = [FLOOR, spot(7)]
  carried.open(RICE, 6, places, 0)
  carried.open(RICE, 4, places, 1)
  assert.equal(at(1.5).length, 1)
  carried.open(RICE, 1, places, 2)
  assert.deepEqual(crates(at(2.5)).map((one) => (one as readonly unknown[])[1]), [6, 7])
  // lo stesso alzandoli: due mezzi colli ne fanno uno
  const dock = person()
  for (const time of [0, 1]) dock.carried.lift(RICE, 5, { ...spot(4.9), y: 0 }, time, HANDS)
  assert.equal(dock.at(2).length, 1)
})

test('ME-51: il collo in cui si mette la merce di un ripiano si apre lì a terra; vuoto, si rimpicciolisce dove sta', () => {
  const { carried, at } = person()
  carried.open(RICE, 5, [FLOOR], 2)
  assert.deepEqual(at(2).map(({ x, scale }) => [x, scale]), [[6, 0]])
  assert.ok(at(2.1)[0].scale > 0.3 && at(2.1)[0].scale < 0.5)
  const [open] = at(2.25)
  assert.deepEqual([open.x, open.scale, carried.loaded], [6, 1, false])
  // le regole lo contano quando ha finito di riempirlo: è sempre quello
  carried.hold({ what: 'crate', products: [RICE], fill: 0 }, 3.5)
  assert.ok(at(3.5).length === 1 && at(3.5)[0] === open)
  // chi rifornisce lo svuota: sparisce da terra, senza tornare in braccio
  carried.hold(null, 4)
  assert.deepEqual(at(4).map(({ x, scale }) => [x, scale]), [[6, 1]])
  assert.deepEqual(at(4.125).map(({ x, scale }) => [x, scale.toFixed(1)]), [[6, '0.5']])
  assert.equal(at(4.25).length, 0)
})

test('decisione 64, AS-90: in un minuto e mezzo di negozio nessuno tiene merce in mano, e ha la busta solo chi ha pagato', async () => {
  const shop = await runningShop(), { motion, rows } = shop.play, age = new Map<Loose, number>(), his = new Set<Loose>(), owner = shop.play.shop.owner()
  assert.ok(owner)
  let taken = 0, flown = 0, bags = 0, floor = 0
  shop.run(90, (news) => {
    for (const change of news) if (change.is === 'shelf' && change.by !== undefined && change.by !== 0) taken += Math.max(0, before.get(`${change.furniture}:${change.shelf}`)! - change.units)
    for (const { slot, now } of shop.play.shop.furniture.values()) now.shelves.forEach(({ units }, i) => before.set(`${slot}:${i + 1}`, units))
    for (const one of age.keys()) if (!shop.loose.has(one)) age.delete(one)
    for (const one of shop.loose) {
      if (one.crate) continue
      // i pezzi che sistema il proprietario escono dal suo collo, a terra: quelli sì che passano per la mano
      if (!age.has(one) && [...shop.loose].some(({ crate, x, z }) => crate && Math.hypot(x - one.x, z - one.z) < 0.35)) his.add(one)
      if (his.has(one)) {
        const row = rows.get(owner.who) ?? 0
        assert.ok(motion.action(row) === ACTION.stock && Math.hypot(one.x - motion.x[row], one.z - motion.z[row]) < 1.6, `un pezzo di ${one.product} esce da un collo, e nessuno sta sistemando`)
        age.set(one, 0)
        continue
      }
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
  assert.ok(taken > 30 && his.size >= 2, `prove troppo poche: solo ${taken} pezzi presi, e ${his.size} sistemati`)
  assert.ok(Math.abs(flown - taken) <= 6, `le regole hanno contato ${taken} pezzi presi, e se ne sono visti partire ${flown}`)
  assert.ok(bags >= 2 && floor > 600)
})
const before = new Map<string, number>()

test('decisione 64: aprendo il negozio a metà di un gesto non riparte un pezzo già preso', async () => {
  // in questi due istanti uno solo sta prendendo qualcosa dal frigo, da più di due secondi
  for (const from of [44.6, 112]) {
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
  const people = await diskModels().people(), { HANGS } = await import('../../src/world/people'), near = people?.pieces.get(BAG)?.near
  assert.ok(people && near)
  const { bones, poses, clips, palms: [palm] } = people, hand = bones.indexOf('hand_l')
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
