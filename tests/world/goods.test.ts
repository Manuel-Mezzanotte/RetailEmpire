// La merce come il gioco la disegna (docs/tecnica/negozio-3d.md, 4.2): qui le buste di una cassa, con le forme e la cassa vere e una penna
// finta per le etichette. I colori sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WebGLRenderer } from 'three'
import { getFurniture, getGoods } from '../../src/catalog'
import type { Company } from '../../src/world/furniture'
import { Furniture } from '../../src/world/furniture'
import { Goods, crateFor, inShop, shapeKey } from '../../src/world/goods'
import { Wardrobe } from '../../src/world/materials'
import { OPEN } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { Prints } from '../../src/world/prints'
import { LEVELS } from '../../src/world/quality'
import type { Copy } from '../../src/world/series'
import { diskModels } from './disk'
import { pen } from './pen'
import { furniture } from './shop'

const library = new Library(diskModels(), () => {})
await library.want({ furniture: ['checkout-compact'], shapes: ['shapes/shape-bag-bundle', 'shapes/crate-small'] })
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen().fake }) } })
const gl = { initTexture: () => {}, copyTextureToTexture: () => {} } as unknown as WebGLRenderer

/** Una cassa con le sue buste, in un negozio di questi colori. */
function till(company: { now: Company }) {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.low, palette), prints = new Prints(gl, LEVELS.low, (key) => library.shape(key), library.sheets)
  const all = new Furniture(library, palette, wardrobe, () => company.now)
  const goods = new Goods((key) => library.shape(key), palette, wardrobe, prints, (product, crate) => inShop(prints.look(product), product, crate, company.now), LEVELS.low)
  all.put(1, furniture(1, 'checkout-compact', 1, [9, 9, 2]))
  const kept = all.get(1) ?? assert.fail('manca la cassa')
  goods.put(1, 1, kept.at, kept.model, 'paper-bags', 500, getFurniture('checkout-compact'))
  /** Quante zone sono di questo colore, contando anche la cassa. */
  const painted = (color: string): number => {
    const numbers = palette.colors.image.data as Uint8Array, [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16))
    let count = 0
    for (let i = 0; i < numbers.length; i += 4) if (numbers[i] === r && numbers[i + 1] === g && numbers[i + 2] === b) count++
    return count
  }
  return { all, goods, palette, painted }
}

test('AS-149: il disco sulle buste di una cassa è del colore principale del negozio, e lo segue se cambia; quello del loro collo no', () => {
  const company = { now: { main: '#a73d63', second: '#6b599b' } }, { all, goods, painted } = till(company)
  // prima delle buste, di quel colore c'è solo il frontale della cassa
  assert.equal(painted('#a73d63'), 1)
  goods.update(true)
  assert.equal(painted('#a73d63'), 2)

  company.now = { main: '#225787', second: '#6b599b' }
  all.repaint()
  goods.repaint()
  assert.deepEqual([painted('#a73d63'), painted('#225787')], [0, 2])

  // un collo di buste in mano a chi rifornisce ha i colori del cartone e delle buste, non quelli del negozio
  goods.carry({ product: 'paper-bags', crate: true, x: 0, y: 1, z: 0, turn: 0, scale: 1 })
  goods.update(true)
  assert.equal(painted('#225787'), 2)
  goods.repaint()
  assert.equal(painted('#225787'), 2)
})

test('AS-149: degli altri prodotti il negozio non cambia i colori', () => {
  const look = { main: '#111111', second: '#222222', layer: 3 }, company = { main: '#a73d63', second: '#6b599b' }
  assert.deepEqual(inShop(look, 'pasta', false, company), look)
  assert.deepEqual(inShop(look, 'paper-bags', true, company), look)
  assert.deepEqual(inShop(look, 'paper-bags', false, company), { ...look, second: '#a73d63' })
})

test('CO-114: colorato l’arredo, la merce che ha sopra tiene la sua confezione e i suoi colori', () => {
  const company = { now: { main: '#a73d63', second: '#6b599b' } }, { all, goods, palette, painted } = till(company)
  goods.update(true)
  const colors = (): number[] => [...palette.colors.image.data as Uint8Array], before = colors(), front = painted('#a73d63')
  const [part] = getFurniture('checkout-compact').paintable, { zones, colors: row } = (() => { const { model, colors: its } = all.get(1) ?? assert.fail('manca la cassa'); return { zones: model.zones, colors: its } })()
  assert.ok(zones.some(({ name }) => name === part))
  all.put(1, furniture(1, 'checkout-compact', 1, [9, 9, 2], { paint: { [part]: { color: 18, finish: 0 } } }))
  goods.repaint()
  goods.update(true)
  // è cambiata la riga della cassa, e solo quella
  const wide = palette.colors.image.width * 4, changed = new Set(colors().flatMap((value, i) => (value === before[i] ? [] : [Math.floor(i / wide)])))
  assert.deepEqual([...changed], [row])
  assert.equal(painted('#f0bf3c'), 1)
  assert.ok(painted('#a73d63') >= front - 1, 'il disco sulle buste non è più quello')
})

test('AS-99: un collo aperto a terra mostra i pezzi che contiene, tutti dentro la scatola e sopra l’anello di chi lavora; chiuso, nessuno', async () => {
  const library = new Library(diskModels(), () => {}), palette = new Palette()
  await library.want({ shapes: ['rice', 'spaghetti', 'paper-bags', 'fresh-milk'].flatMap((product) => [shapeKey(product), `shapes/${crateFor(product)}`, `shapes/${crateFor(product)}${OPEN}`]) })
  for (const product of ['rice', 'spaghetti', 'paper-bags', 'fresh-milk']) {
    const goods = new Goods((key) => library.shape(key), palette, new Wardrobe(LEVELS.high, palette), { packs: { texture: null }, crates: { texture: null } } as never, () => ({ main: '#ffffff', second: '#000000', layer: 0 }), LEVELS.high)
    // ciò che si disegna in un fotogramma: prima il collo, poi quello che contiene
    const loose = goods.carry({ product, crate: true, x: 5, y: 0, z: 7, turn: 0.3, scale: 1 }), inner = goods as unknown as { copy(...all: unknown[]): Copy }, copy = inner.copy.bind(goods), added: Copy[] = []
    inner.copy = (...all) => { const one = copy(...all); added.push(one); return one }
    const look = (open: number | undefined): Copy[] => { added.length = 0; loose.open = open; goods.update(true); return added.slice() }
    assert.deepEqual([look(undefined).length, look(0).length], [1, 1], product)
    const [box, ...few] = look(2), [, ...many] = look(getGoods(product).crate), [board] = library.shape(`shapes/${crateFor(product)}${OPEN}`).boards
    assert.ok(few.length >= 1 && many.length > few.length, `${product}: due pezzi se ne vedono ${few.length}, con il collo pieno ${many.length}`)
    // l'anello sta a 12 millimetri da terra
    assert.ok(box.y + board.y > 0.015, `${product}: il fondo sta a ${(box.y + board.y).toFixed(3)} metri`)
    for (const one of many) {
      const dx = one.x - 5, dz = one.z - 7, x = dx * Math.cos(0.3) - dz * Math.sin(0.3), z = dx * Math.sin(0.3) + dz * Math.cos(0.3)
      assert.ok(Math.abs(x) < board.width / 2 && Math.abs(z) < board.depth / 2 && one.y >= box.y + board.y - 1e-6 && one.y < box.y + board.y + board.clear, `${product}: un pezzo sta fuori dal collo, a ${x.toFixed(2)} ${z.toFixed(2)} ${one.y.toFixed(2)}`)
    }
  }
})
