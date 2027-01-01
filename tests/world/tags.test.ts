// Ciò che il gioco scrive sugli arredi (docs/tecnica/negozio-3d.md, 4.3): il numero sul cartello di ogni cassa, con il modello vero girato in
// tutti e quattro i versi. Misure e colori sono riscritti a mano; le cifre disegnate si guardano in `tags.game.ts`. I cartellini dei ripiani
// sono in `price-tags.test.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WebGLRenderer } from 'three'
import type { Edge, Facing } from '../../src/shared/basics'
import type { FurnitureLook } from '../../src/shared/frame'
import { fontFor, packed } from '../../src/world/digits'
import type { Company } from '../../src/world/furniture'
import { Furniture } from '../../src/world/furniture'
import { fromGround } from '../../src/world/grid'
import { Wardrobe } from '../../src/world/materials'
import type { Model } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { Prints } from '../../src/world/prints'
import { LEVELS } from '../../src/world/quality'
import { shapeOf } from '../../src/world/shaper'
import { Tags, numbersOn } from '../../src/world/tags'
import { diskModels } from './disk'
import { pen } from './pen'
import { furniture, startStructure } from './shop'

const WHITE = '#ffffff', DARK = '#103536', ORANGE = '#ff9433', BLUE = '#225787'
const library = new Library(diskModels(), () => {})
await library.want({ furniture: ['checkout-compact', 'wall-shelf-small'] })

function shop(company: Company = { main: '#008577', second: ORANGE }) {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.low, palette)
  return { wardrobe, all: new Furniture(library, palette, wardrobe, () => company), company }
}
/** Ciò che c'è scritto su una cassa in una casella vuota del negozio, con il centro in (56,5; 74,5). */
function written(facing: Facing, number: number, second = ORANGE, more: Partial<FurnitureLook> = {}) {
  const { all, company } = shop({ main: '#008577', second })
  all.put(1, furniture(1, 'checkout-compact', number, [9, 9, facing], more))
  return numbersOn(all.get(1) ?? assert.fail('manca la cassa'), company)
}
const close = (is: number, wanted: number, why: string): void => { assert.ok(Math.abs(is - wanted) < 0.002, `${why}: ${is}, non ${wanted}`) }

test('CO-123: il numero di una cassa si legge da tutti e quattro i lati del suo cartello, dovunque la cassa guardi', () => {
  // il cubo sta 36,5 centimetri verso il fronte e 37,5 a destra di chi arriva, guardando da nord, est, sud e ovest
  const middles = [[56.5 - 0.375, 74.5 - 0.365], [56.5 + 0.365, 74.5 - 0.375], [56.5 + 0.375, 74.5 + 0.365], [56.5 - 0.365, 74.5 + 0.375]]
  middles.forEach(([x, z], facing) => {
    const signs = written(facing as Facing, 12), ways = new Set<string>()
    assert.deepEqual(signs.map(({ text }) => text), ['12', '12', '12', '12'])
    for (const sign of signs) {
      const outX = Math.sin(sign.turn), outZ = Math.cos(sign.turn)
      // il cubo ha il lato di 21,5 centimetri, e la cifra sta 2 millimetri davanti alla faccia che guarda dalla sua stessa parte
      close(sign.x, x + 0.1095 * outX, `verso ${facing}, da ovest a est`)
      close(sign.z, z + 0.1095 * outZ, `verso ${facing}, da nord a sud`)
      close(sign.y, 1.092, 'da terra')
      ways.add(`${Math.round(outX)} ${Math.round(outZ)}`.replaceAll('-0', '0'))
    }
    assert.deepEqual(ways, new Set(['0 1', '1 0', '0 -1', '-1 0']))
  })
})

test('CO-123: anche stretta fra i muri di uno sgabuzzino, una cassa ha le cifre sul suo cartello, due millimetri davanti', () => {
  // la casella 57 × 75 in mezzo alla sala, con un muro di dentro su ogni lato tranne il fronte
  const sides: readonly Edge[] = [{ col: 57, row: 75, floor: 0, side: 'north' }, { col: 58, row: 75, floor: 0, side: 'west' }, { col: 57, row: 76, floor: 0, side: 'north' }, { col: 57, row: 75, floor: 0, side: 'west' }]
  for (const facing of [0, 1, 2, 3] as const) {
    const { all, company } = shop(), structure = startStructure()
    all.between({ ...structure, edges: sides.filter((_, side) => side !== facing).map((edge) => ({ edge, piece: 'structure-partition', opens: false, back: 0 })) })
    all.put(1, furniture(1, 'checkout-compact', 7, [9, 9, facing]))
    const kept = all.get(1) ?? assert.fail('manca la cassa'), { opaque } = kept.model.near, sign = kept.model.zones.findIndex(({ name }) => name === 'numberSign'), signs = numbersOn(kept, company)
    assert.notEqual(kept.model, library.furniture('checkout-compact'), 'questa cassa non si è stretta')
    assert.equal(signs.length, 4)
    for (const { x, z, turn } of signs) {
      const local = fromGround(kept.at, x, z), outX = Math.round(Math.sin(turn - kept.at.turn)), outZ = Math.round(Math.cos(turn - kept.at.turn)), gaps: number[] = [], across: number[] = []
      if (opaque) for (let i = 0; i < opaque.at.length / 3; i++) {
        if (opaque.data[i * 4] !== sign || opaque.normals[i * 4] * outX + opaque.normals[i * 4 + 2] * outZ < 126) continue
        const dx = local.x - opaque.at[i * 3], dz = local.z - opaque.at[i * 3 + 2]
        gaps.push(dx * outX + dz * outZ); across.push(dx * outZ + dz * outX)
      }
      assert.ok(gaps.length > 0 && gaps.every((gap) => gap > 0.0015 && gap < 0.0025), `verso ${facing}: la cifra è a ${gaps.join(', ')} metri dal cartello`)
      assert.ok(Math.abs(Math.min(...across) + Math.max(...across)) < 0.002, `verso ${facing}: la cifra non è in mezzo`)
    }
  }
})

test('AS-21: il numero di una cassa è bianco o scuro, quello che si legge meglio sul suo cartello, anche se lo si è dipinto', () => {
  const inks = (...all: Parameters<typeof written>): string[] => [...new Set(written(...all).map(({ ink }) => ink))]
  assert.deepEqual([inks(2, 1, ORANGE), inks(2, 1, BLUE)], [[DARK], [WHITE]])
  // il cartello dipinto di giallo chiaro in un negozio blu; dipingere il frontale non cambia niente
  assert.deepEqual(inks(2, 1, BLUE, { paint: { numberSign: { color: 10, finish: 0 } } }), [DARK])
  assert.deepEqual(inks(2, 1, BLUE, { paint: { front: { color: 10, finish: 0 } } }), [WHITE])
})

test('AS-21: conta la faccia su cui è scritto, non ciò che le sporge accanto; dove non va un numero non se ne scrive nessuno', () => {
  const zone = (name: string, start: string): Model['zones'][number] => ({ name, start, rough: 1, metal: 0, glow: 0 }), panel = { x: 0, y: 0.5, z: 0.052, width: 0.2, height: 0.2, turn: 0 }
  // una lastra blu con un pomello bianco che sporge a dieci centimetri dal numero: i suoi angoli sono molto più vicini di quelli della lastra
  const near = { opaque: shapeOf([{ at: [0, 0, 0], size: [1, 1, 0.1], zone: 0 }, { at: [0.12, 0.45, 0.06], size: [0.02, 0.1, 0.02], zone: 1 }]), glass: null }
  const model: Model = { zones: [zone('board', BLUE), zone('knob', WHITE)], near, far: near, boards: [], prices: [], doors: [], takes: [], stacks: false, panels: [{ ...panel, show: 'number' }, { ...panel, y: 0.8, show: 'state' }] }
  const signs = numbersOn({ look: furniture(1, 'checkout-compact', 3, [9, 9, 2]), at: { x: 0, z: 0, turn: 0, width: 1, depth: 1 }, model }, { main: WHITE, second: WHITE })
  assert.deepEqual(signs.map(({ text, ink, y }) => [text, ink, y]), [['3', WHITE, 0.5]])
})

test('negozio-3d, 4.3: un numero sta in mezzo al suo riquadro e non ne esce, da una a quattro cifre', () => {
  const [sign] = written(2, 1), { width, height } = sign
  assert.deepEqual([width, height], [0.18, 0.16])
  // le cifre di Archivo sono alte 69 centesimi del carattere; qui sono larghe 6 decimi l'una
  for (const digits of [1, 2, 3, 4]) {
    const size = fontFor(sign, digits * 0.6), high = size * 0.69, long = size * digits * 0.6
    assert.ok(high <= height * 0.86 && long <= width * 0.91, `${digits} cifre: ${long} × ${high}`)
    // e riempie quanto può: o l'altezza, o la larghezza
    assert.ok(high >= height * 0.8 || long >= width * 0.88, `${digits} cifre: ${long} × ${high} è troppo piccolo`)
  }
})

test('negozio-3d, 4.3: un testo viaggia in due numeri interi, un segno ogni cinque bit; oltre dodici segni, o con un segno mai visto, non parte', () => {
  const SIGNS = '0123456789,.€+−\u00a0'
  const read = ([one, other]: readonly [number, number]): string => {
    let text = ''
    for (const half of [one, other]) for (let i = 0; i < 6; i++) { const which = Math.floor(half / 32 ** i) % 32; text += which ? SIGNS[which - 1] : '' }
    return text
  }
  for (const text of ['', '7', '12', '1,60\u00a0€', '€10.990.00', '+10.990,00\u00a0€']) assert.equal(read(packed(text)), text)
  assert.throws(() => packed('1234567890123'), /più di 12 segni/)
  assert.throws(() => packed('12 €'), /non si può scrivere/)
})

test('negozio-3d, 4.3: i numeri sono in una chiamata sola, e si riscrivono solo quando cambia qualcosa; una cassa ancora da montare non ne ha', () => {
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen().fake }) } })
  const { wardrobe, all, company } = shop(), gl = { initTexture: () => {}, copyTextureToTexture: () => {} } as unknown as WebGLRenderer
  const tags = new Tags(gl, wardrobe, new Prints(gl, LEVELS.low, (key) => library.shape(key), library.sheets), all, () => company, () => ({ product: null, empty: true, price: '' }))
  const texts = (): number => (tags.update(0), tags.mesh.geometry.instanceCount), version = (): number => (tags.mesh.geometry.getAttribute('aText') as unknown as { version: number }).version
  const put = (id: number, model: string, number: number, col: number, more: Partial<FurnitureLook> = {}): void => { all.put(id, furniture(id, model, number, [col, 9, 2], more)); tags.again() }
  assert.equal(texts(), 0)
  put(1, 'checkout-compact', 1, 4)
  put(2, 'checkout-compact', 2, 6, { state: 'parcel', built: 400 })
  put(3, 'wall-shelf-small', 1, 8)
  assert.equal(texts(), 4)
  const before = version()
  assert.equal(texts(), 4)
  assert.equal(version(), before, 'si è riscritto senza che cambiasse niente')
  put(2, 'checkout-compact', 2, 6)
  assert.equal(texts(), 8)
  // quando i posti finiscono se ne prendono altri, e quelli di prima restano giusti
  for (let id = 4; id < 16; id++) put(id, 'checkout-compact', id - 1, id + 4)
  assert.equal(texts(), 56)
  const text = tags.mesh.geometry.getAttribute('aText'), first = Array.from({ length: 56 }, (_, i) => text.getX(i))
  assert.deepEqual([first[0], first[4], first[55]], [packed('1')[0], packed('2')[0], packed('14')[0]])
  // su un altro piano non c'è nessuna cassa
  tags.again()
  tags.update(1)
  assert.equal(tags.mesh.visible, false)
})
