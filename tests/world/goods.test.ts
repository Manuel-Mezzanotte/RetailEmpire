// La merce come il gioco la disegna (docs/tecnica/negozio-3d.md, 4.2): qui le buste di una cassa, con le forme e la cassa vere e una penna
// finta per le etichette. I colori sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WebGLRenderer } from 'three'
import { getFurniture } from '../../src/catalog'
import type { Company } from '../../src/world/furniture'
import { Furniture } from '../../src/world/furniture'
import { Goods, inShop } from '../../src/world/goods'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { Prints } from '../../src/world/prints'
import { LEVELS } from '../../src/world/quality'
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
  const goods = new Goods((key) => library.shape(key), palette, wardrobe, prints, (product, crate) => inShop(prints.look(product), product, crate, company.now), true)
  all.put(1, furniture(1, 'checkout-compact', 1, [9, 9, 2]))
  const kept = all.get(1) ?? assert.fail('manca la cassa')
  goods.put(1, 1, kept.at, kept.model, 'paper-bags', 500, getFurniture('checkout-compact').space)
  /** Quante zone sono di questo colore, contando anche la cassa. */
  const painted = (color: string): number => {
    const numbers = palette.colors.image.data as Uint8Array, [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16))
    let count = 0
    for (let i = 0; i < numbers.length; i += 4) if (numbers[i] === r && numbers[i + 1] === g && numbers[i + 2] === b) count++
    return count
  }
  return { all, goods, painted }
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
