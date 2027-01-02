// I cartellini dei ripiani (docs/tecnica/negozio-3d.md, 4.2 e 4.3; AS-37), con gli arredi veri della fase. Misure, colori e prezzi sono
// riscritti a mano; come si vedono davvero lo guarda `tags.game.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WebGLRenderer } from 'three'
import { FURNITURE, STEP, SUPPLIES, isBuilt } from '../../src/catalog'
import type { CatalogId, Cents, Facing } from '../../src/shared/basics'
import type { FurnitureLook } from '../../src/shared/frame'
import { RealShop, type Order } from '../../src/stand-in/world'
import type { Language } from '../../src/text'
import { tiltAt } from '../../src/world/camera'
import type { Writing } from '../../src/world/digits'
import { packed, roomOf } from '../../src/world/digits'
import { Furniture } from '../../src/world/furniture'
import { fromGround } from '../../src/world/grid'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { Playback } from '../../src/world/playback'
import { Prints, SHAPES_SOLD } from '../../src/world/prints'
import { LEVELS } from '../../src/world/quality'
import type { ShownFurniture } from '../../src/world/shop-copy'
import { Stock } from '../../src/world/stock'
import { Tags, sayings, tagsOn } from '../../src/world/tags'
import { diskModels } from './disk'
import { pen } from './pen'
import { furniture } from './shop'

const DARK = '#103536', BLUE = '#1f58b5', PINK = '#f08bb0', LIME = '#a4d35e'
/** Gli arredi della fase che hanno un ripiano, senza le casse: lì ci sono le buste, che non si vendono. */
const SHELVED = FURNITURE.filter((model) => isBuilt(model) && model.shelves > 0 && model.category !== 'checkouts').map(({ id }) => id)
const library = new Library(diskModels(), () => {})
await library.want({ furniture: [...SHELVED, 'checkout-compact'], shapes: SHAPES_SOLD, sheets: true })
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen().fake }) } })
const gl = { initTexture: () => {}, copyTextureToTexture: () => {} } as unknown as WebGLRenderer

type Shelves = FurnitureLook['shelves']
type Three = readonly [number, number, number]
/** Quanto è lontana la prima faccia che si incontra da questo punto in questa direzione; `Infinity` se non ce n'è. */
function firstHit({ at, index }: { readonly at: Float32Array; readonly index: Uint16Array }, from: Three, way: Three): number {
  const less = (a: Three, b: Three): Three => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: Three, b: Three): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const cross = (a: Three, b: Three): Three => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], corner = (i: number): Three => [at[index[i] * 3], at[index[i] * 3 + 1], at[index[i] * 3 + 2]]
  let closest = Infinity
  for (let i = 0; i < index.length; i += 3) {
    const a = corner(i), ab = less(corner(i + 1), a), ac = less(corner(i + 2), a), p = cross(way, ac), size = dot(ab, p)
    if (Math.abs(size) < 1e-12) continue
    const t = less(from, a), u = dot(t, p) / size, q = cross(t, ab), v = dot(way, q) / size, far = dot(ac, q) / size
    if (u >= 0 && v >= 0 && u + v <= 1 && far > 0) closest = Math.min(closest, far)
  }
  return closest
}
/** Un negozio con questi arredi: ognuno con il suo modello e i suoi ripiani, uno accanto all'altro. */
function shop(all: Readonly<Record<number, readonly [model: CatalogId, shelves: Shelves]>>, facing: Facing = 2) {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.low, palette), prints = new Prints(gl, LEVELS.low, (key) => library.shape(key), library.sheets)
  const placed = new Furniture(library, palette, wardrobe, () => ({ main: '#008577', second: '#ff9433' })), looks = new Map<number, ShownFurniture>()
  const prices = new Map<CatalogId, Cents>([['fresh-milk', 160], ['yogurt', 110], ['lactose-free-milk', 210], ['spaghetti', 140], ['salt', 90]]), speak: { language: Language } = { language: 'it' }
  for (const [slot, [model, shelves]] of Object.entries(all)) {
    const now = furniture(Number(slot), model, 1, [3 * Number(slot), 5, facing], { shelves })
    looks.set(now.id, { slot: now.id, now, icon: null, shelf: undefined })
    placed.put(now.id, now)
  }
  const stock: Stock = new Stock((slot, shelf) => looks.get(slot)?.now.shelves[shelf - 1] ?? null, (slot, shelf) => { tags.shelf(slot, shelf) })
  const said = sayings({ furniture: looks, prices }, stock, () => speak.language), tags = new Tags(gl, wardrobe, prints, placed, () => ({ main: '#008577', second: '#ff9433' }), said)
  /** Ciò che c'è scritto sui ripiani di un arredo. */
  const on = (slot: number): Writing[] => tagsOn(placed.get(slot) ?? assert.fail(`manca l’arredo ${slot}`), (shelf) => said(slot, shelf), prints.tag)
  const set = (slot: number, shelves: Shelves): void => { const shown = looks.get(slot) ?? assert.fail(); shown.now = { ...shown.now, shelves }; shelves.forEach((_, i) => { stock.refresh(slot, i + 1) }) }
  return { placed, prints, prices, speak, stock, tags, on, set }
}
const milk = (units: number, label?: CatalogId | null): Shelves[number] => (label === undefined ? { product: 'fresh-milk', units } : { product: 'fresh-milk', units, label })
const near = (is: number, wanted: number, why: string): void => { assert.ok(Math.abs(is - wanted) < 0.0005, `${why}: ${is}, non ${wanted}`) }

test('AS-37: ogni ripiano assegnato ha il suo cartellino, bianco con le cifre scure, il prezzo del prodotto e una riga del suo colore', () => {
  const { on } = shop({ 1: ['fridge-single-door', [milk(8), { product: 'yogurt', units: 3 }, { product: null, units: 0 }, { product: 'lactose-free-milk', units: 1 }, milk(2)]] })
  assert.deepEqual(on(1).map(({ text, ink, card }) => [text, ink, card?.line, card?.cut]), [
    ['1,60\u00a0€', DARK, BLUE, undefined], ['1,10\u00a0€', DARK, PINK, undefined], ['2,10\u00a0€', DARK, LIME, undefined], ['1,60\u00a0€', DARK, BLUE, undefined],
  ])
  assert.ok(on(1).every(({ width, height }) => width === 0.17 && height === 0.075))
  // una gondola ne ha uno per lato, e ognuno guarda dalla sua parte
  const { on: both } = shop({ 1: ['gondola-small', [{ product: 'spaghetti', units: 9 }, { product: 'salt', units: 9 }]] }), [front, back, ...others] = both(1)
  assert.deepEqual([front.text, back.text, others.length], ['1,40\u00a0€', '0,90\u00a0€', 0])
  near(Math.abs(front.turn - back.turn), Math.PI, 'di quanto sono girati')
})

test('AS-37: un prodotto quasi bianco ha la riga del suo secondo colore, altrimenti sul bianco non si vedrebbe', () => {
  const { on, prints } = shop({ 1: ['wall-shelf-small', [{ product: 'salt', units: 9 }]] })
  assert.equal(prints.look('salt').main, '#f7f7f2')
  assert.equal(on(1)[0].card?.line, prints.look('salt').second)
})

test('AS-37, ME-49, ME-50: vuoto, il ripiano mostra il pittogramma; se si toglie il cartellino sparisce e i pezzi restano; se si cambia prodotto è già quello nuovo', () => {
  const { on, prints } = shop({ 1: ['fridge-single-door', [milk(8), milk(0), milk(4, null), milk(4, 'yogurt'), { product: null, units: 0 }]] }), [full, empty, changed, ...others] = on(1)
  assert.deepEqual([full.text, empty.text, changed.text, others.length], ['1,60\u00a0€', '1,60\u00a0€', '1,10\u00a0€', 0])
  assert.deepEqual([full.card?.cut, changed.card?.cut, changed.card?.line], [undefined, undefined, PINK])
  // il pittogramma è quello dell'etichetta del suo collo: un quadrato alto come il cartellino, attaccato a sinistra
  const cut = empty.card?.cut ?? assert.fail('manca il pittogramma')
  assert.deepEqual([cut.layer, cut.width, empty.height], [prints.look('fresh-milk').layer, 0.075, 0.075])
  near(empty.width, 0.17 + 0.075, 'con il pittogramma è più largo')
  // il disco è a metà dell'etichetta, largo 51 centesimi della sua altezza, e comincia a 5 centesimi dal bordo di sopra
  near(cut.x, 0.5, 'il mezzo del disco')
  near(cut.y, 0.05 + 0.2552, 'il mezzo del disco, dall’alto')
  assert.ok(cut.halfY > 0.2552 && cut.y + cut.halfY < 0.59, `nel ritaglio ci deve stare il disco, e non il nome che ha sotto: ${cut.halfY}`)
})

test('AS-37: quando il ripiano si vuota il prezzo resta dov’era, grande uguale: il pittogramma si aggiunge a sinistra di chi legge', () => {
  /** Il mezzo della scritta sul terreno, e quanto posto ha. */
  const written = (one: Writing) => { const { x, y, width, height } = roomOf(one); return { x: one.x + Math.cos(one.turn) * x, z: one.z - Math.sin(one.turn) * x, y: one.y + y, width, height } }
  for (const facing of [0, 1, 2, 3] as const) for (const model of ['gondola-small', 'fridge-double-door']) {
    const shelves = (units: number): Shelves => Array.from({ length: model === 'gondola-small' ? 2 : 10 }, () => ({ product: 'yogurt', units }))
    const { on, set } = shop({ 1: [model, shelves(5)] }, facing), before = on(1).map(written)
    set(1, shelves(0))
    on(1).forEach((one, i) => {
      const now = written(one)
      for (const what of ['x', 'y', 'z', 'width', 'height'] as const) near(now[what], before[i][what], `${model} verso ${facing}, ripiano ${i + 1}, ${what}`)
      // il mezzo del cartellino si è spostato verso la sinistra di chi lo guarda
      const right = { x: Math.cos(one.turn), z: -Math.sin(one.turn) }
      assert.ok((one.x - now.x) * right.x + (one.z - now.z) * right.z < -0.03, `${model} verso ${facing}: il pittogramma è dall’altra parte`)
    })
  }
})

test('modelli, 7: ogni cartellino si vede intero da dove guarda la telecamera, e non copre la merce del suo ripiano', () => {
  // a 4 metri la telecamera guarda più di traverso, a 28 più dall'alto: di quanto scende lo sguardo per ogni metro in avanti
  const falls = 1 / Math.tan(tiltAt(4))
  for (const id of SHELVED) for (const units of [0, 5]) {
    const { shelves, category } = FURNITURE.find((one) => one.id === id) ?? assert.fail(), { on, placed } = shop({ 1: [id, Array.from({ length: shelves }, () => ({ product: 'yogurt', units }))] })
    const kept = placed.get(1) ?? assert.fail(), { model, at } = kept, tags = on(1), shape = model.near.opaque ?? assert.fail()
    assert.equal(tags.length, shelves, `${id}: ${tags.length} cartellini per ${shelves} ripiani`)
    tags.forEach((tag, i) => {
      const { x, z } = fromGround(at, tag.x, tag.z), out = Math.cos(tag.turn - at.turn), lean = tag.lean ?? 0, high = (tag.height / 2) * Math.cos(lean), deep = (tag.height / 2) * Math.sin(lean), why = `${id}, ripiano ${i + 1}, ${units} pezzi`
      const board = model.boards.filter((one) => one.shelf === i + 1).sort((a, b) => Math.abs(a.y - tag.y) - Math.abs(b.y - tag.y))[0]
      // la merce comincia dal filo dell'asse: lo sguardo che sfiora il bordo di sopra del cartellino lì è già sotto il suo piano
      const gap = z * out - deep - (board.z * out + board.depth / 2)
      // sui ganci la merce pende, e il cartellino le sta sopra; un cestello ha il bordo alto, e il cartellino è appeso a quello
      if (board.hang) assert.ok(tag.y - high > board.y, `${why}: scende davanti ai ganci`)
      else if (id === 'basket-shelf') assert.ok(firstHit(shape, [x, tag.y - high * 0.9, z - out * deep * 0.9], [0, -Math.sin(lean), -out * Math.cos(lean)]) < 0.04, `${why}: non è appeso al bordo`)
      else assert.ok(gap > 0 && tag.y + high - gap * falls <= board.y + 0.0005, `${why}: copre la merce per ${tag.y + high - gap * falls - board.y} metri`)
      if (category === 'stockroom') assert.ok(tag.width < 0.17 && tag.height === 0.09, `${why}: ${tag.width} × ${tag.height}`)
      // da sinistra a destra e dall'alto in basso, verso l'occhio: niente dell'arredo sta in mezzo, e niente gli è più vicino di 3 millimetri
      for (const across of [-0.49, 0, 0.49]) for (const down of [-0.98, -0.5, 0, 0.5, 0.9]) {
        const point = [x + across * tag.width, tag.y - down * high, z + out * down * deep] as const, seen = `${why}, ${across} e ${down}`
        for (const metres of [4, 28]) assert.equal(firstHit(shape, point, [0, Math.cos(tiltAt(metres)), out * Math.sin(tiltAt(metres))]), Infinity, `${seen}: da ${metres} metri qualcosa lo copre`)
        for (const side of [1, -1]) { const away = firstHit(shape, point, [0, side * Math.sin(lean), side * out * Math.cos(lean)]); assert.ok(away > 0.003, `${seen}: è a ${away} metri da ciò che ha ${side > 0 ? 'davanti' : 'dietro'}`) }
      }
    })
  }
})

test('AS-37: un cartellino guarda in su di venti gradi, perché la telecamera sta in alto; quello più basso di un frigo è quasi sdraiato, sopra la soglia e dietro l’anta', () => {
  const milk = { product: 'fresh-milk', units: 3 }, { on, placed } = shop({ 1: ['fridge-single-door', [milk, milk, milk, milk, milk]] }), tags = on(1), lowest = tags[4]
  assert.deepEqual(tags.slice(0, 4).map(({ lean }) => lean), [0.35, 0.35, 0.35, 0.35])
  assert.ok((lowest.lean ?? 0) > 0.9 && (lowest.lean ?? 0) < 1.45, `guarda in su di ${lowest.lean} radianti`)
  // l'anta, chiusa, comincia a 40 centimetri e mezzo dal mezzo del frigo
  const { at } = placed.get(1) ?? assert.fail(), front = fromGround(at, lowest.x, lowest.z).z + (lowest.height / 2) * Math.sin(lowest.lean ?? 0)
  assert.ok(front < 0.4, `arriva a ${front}`)
})

test('AS-37, ME-38, ME-39: un modulo del magazzino assegnato ha l’etichetta del suo collo in piccolo, senza prezzo; uno libero non ha niente, nemmeno con dei colli', () => {
  const { on, prints } = shop({ 1: ['storage-rack-small', [{ product: 'spaghetti', units: 0 }, { product: 'salt', units: 40, label: null }]], 2: ['storage-rack-small', [{ product: 'paper-bags', units: 100 }, { product: null, units: 0 }]] })
  const [spaghetti, ...others] = on(1), [bags, ...more] = on(2)
  assert.deepEqual([others.length, more.length], [0, 0])
  for (const [tag, product] of [[spaghetti, 'spaghetti'], [bags, SUPPLIES[0].id]] as const) {
    const { layer } = prints.look(product), cut = tag.card?.cut ?? assert.fail('manca l’etichetta')
    assert.deepEqual([tag.text, cut.layer, cut.x, cut.y, cut.halfX, cut.halfY], ['', layer, 0.5, 0.5, 0.5, 0.5])
    // tutta l'etichetta, con le sue proporzioni: niente carta bianca accanto
    near(cut.width, tag.width, 'l’etichetta è larga come il cartellino')
    assert.ok(tag.width / tag.height > 1.4 && tag.width / tag.height < 1.7, `${tag.width / tag.height}`)
  }
})

test('SO-02: un prezzo cambiato si legge su tutti i ripiani di quel prodotto, e cambiando lingua cambiano tutti; se niente cambia non si riscrive', () => {
  const { tags, prices, speak, set, stock } = shop({ 1: ['wall-shelf-small', [{ product: 'spaghetti', units: 9 }]], 2: ['gondola-small', [{ product: 'spaghetti', units: 9 }, { product: 'salt', units: 1 }]] })
  const attribute = () => tags.mesh.geometry.getAttribute('aText') as unknown as { version: number; getX(i: number): number; getY(i: number): number }
  /** Le scritte che la scheda grafica riceve, e quante volte le ha ricevute. */
  const sent = (): (readonly [number, number])[] => { tags.update(0); return Array.from({ length: tags.mesh.geometry.instanceCount }, (_, i) => [attribute().getX(i), attribute().getY(i)] as const) }
  const as = (...texts: string[]): (readonly [number, number])[] => texts.map((text) => [...packed(text)] as const), times = (): number => { tags.update(0); return attribute().version }
  assert.deepEqual(sent(), as('1,40\u00a0€', '1,40\u00a0€', '0,90\u00a0€'))
  prices.set('spaghetti', 1_099_000)
  tags.again()
  assert.deepEqual(sent(), as('10.990,00\u00a0€', '10.990,00\u00a0€', '0,90\u00a0€'))
  speak.language = 'en'
  tags.again()
  assert.deepEqual(sent(), as('€10,990.00', '€10,990.00', '€0.90'))

  // un pezzo in meno: il cartellino dice la stessa cosa
  const before = times()
  set(2, [{ product: 'spaghetti', units: 8 }, { product: 'salt', units: 1 }])
  assert.equal(times(), before)
  // la mano ha già preso l'ultimo, e le regole non l'hanno ancora contato: il ripiano si vede vuoto, e il pittogramma c'è già
  const square = (): number[] => { tags.update(0); const label = tags.mesh.geometry.getAttribute('aLabel'); return [0, 1, 2].map((i) => Math.round(label.getY(i) * 1000)) }
  assert.deepEqual(square(), [0, 0, 0])
  stock.move(50, 2, 2, 'salt', -1)
  assert.deepEqual(square(), [0, 0, 75])
  assert.ok(times() > before)
})

test('SO-02: nel negozio pieno, con le regole vere, il prezzo nuovo è su tutti i cartellini di quel prodotto, anche dove è finito e dentro il frigo; gli altri restano com’erano', () => {
  /** Il prezzo su ogni ripiano di `full-plan`, un secondo dopo questi ordini: il prodotto, se è finito, che cosa c'è scritto. */
  const written = (...orders: readonly Order[]): readonly (readonly [product: CatalogId, empty: boolean, price: string])[] => {
    const rules = new RealShop('full-plan', orders), play = new Playback({ step: 0, pace: 1, ...rules.snapshot() }), stock = new Stock((slot, shelf) => play.shop.shelf(slot, shelf), () => {})
    rules.paused = false
    for (let step = 1; step <= 1500 / STEP; step++) { rules.advance(rules.now + STEP); play.receive({ step, pace: 1, ...rules.takeFrame() }); play.tick(STEP / 1000) }
    const said = sayings(play.shop, stock, () => 'it')
    return [...play.shop.furniture.values()].flatMap(({ slot, now }) => now.shelves.flatMap((_, i) => { const { product, empty, price } = said(slot, i + 1); return product && price ? [[product, empty, price] as const] : [] }))
  }
  const before = written(), after = written([0.2, { do: 'price.set', product: 'fresh-milk', price: 1600 }], [0.4, { do: 'price.set', product: 'spaghetti', price: 95 }])
  const only = (all: typeof before, one: CatalogId): (typeof before) => all.filter(([product]) => product === one), others = (all: typeof before): (typeof before) => all.filter(([product]) => product !== 'fresh-milk' && product !== 'spaghetti')
  // cinque ripiani di latte dietro la stessa anta, e l'ultimo è vuoto; gli spaghetti stanno su due scaffali e una gondola
  assert.deepEqual(only(after, 'fresh-milk').map(([, empty, price]) => [empty, price]), [...Array.from({ length: 4 }, () => [false, '16,00\u00a0€']), [true, '16,00\u00a0€']])
  assert.deepEqual(only(after, 'spaghetti').map(([, , price]) => price), ['0,95\u00a0€', '0,95\u00a0€', '0,95\u00a0€'])
  assert.ok(others(after).length >= 25)
  assert.deepEqual(others(after), others(before))
  assert.ok(only(before, 'fresh-milk').every(([, , price]) => price === '1,60\u00a0€'))
})
