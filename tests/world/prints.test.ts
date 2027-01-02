// Che cosa è stampato su ogni prodotto e su ogni collo (docs/tecnica/negozio-3d.md, 4.3). La penna e la scheda grafica sono finte: di ogni
// strato si tiene ciò che ci si è disegnato.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Texture, Vector3, WebGLRenderer } from 'three'
import { BUILT_PHASE, PRODUCTS, SUPPLIES, getGoods } from '../../src/catalog'
import labels from '../../src/shared/symbols/labels.json'
import type { PackSheets } from '../../src/shared/symbols/pack-sheets'
import { pictogramOf } from '../../src/shared/symbols/pictograms'
import { crateFor, shapeKey } from '../../src/world/goods'
import { labelSize } from '../../src/world/labels'
import { Library } from '../../src/world/models'
import { colorsOf } from '../../src/world/product-colors'
import { Prints, SHAPES_SOLD } from '../../src/world/prints'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import type { Mark } from './pen'
import { pen } from './pen'

/** I prodotti e le buste delle casse, che viaggiano in colli e stanno su un ripiano come loro (ME-111). */
const GOODS = [...PRODUCTS, ...SUPPLIES].filter(({ phase }) => phase <= BUILT_PHASE)
/** Solo la farina ha il suo foglio, e il suo secondo colore non è quello che le darebbe il gioco. */
const SHEETS: PackSheets = { parts: {}, packs: { flour: { size: [100, 200], second: '#123456', steps: [['fill', 'main', 'M0 0H100V200Z'], ['name', 'second', 0, 0, 100, 10, 'left', 'normal']] } } }
const library = new Library(diskModels(), () => {})
await library.want({ shapes: SHAPES_SOLD })

function workshop(sheets: PackSheets) {
  const { fake, marks } = pen(), layers = new Map<string, Mark[]>()
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => fake }) } })
  const gl = {
    initTexture: () => {},
    copyTextureToTexture: (_: Texture, to: Texture, __: null, { z: layer }: Vector3) => { layers.set(`${to === prints.crates.texture ? 'crate' : 'pack'} ${layer}`, marks.splice(0)) },
  } as unknown as WebGLRenderer
  const prints = new Prints(gl, LEVELS.low, (key) => library.shape(key), sheets)
  /** I segni sullo strato di un prodotto. */
  const on = (kind: 'pack' | 'crate', product: string): Mark[] => layers.get(`${kind} ${prints.look(product).layer}`) ?? []
  const words = (kind: 'pack' | 'crate', product: string): string[] => on(kind, product).filter(({ do: what }) => what === 'text').map(({ what }) => what)
  return { prints, on, words }
}
/** Dal tracciato al nome del pittogramma. */
const drawings = new Map(Object.entries(labels).map(([name, path]) => [path, name]))
const paints = (marks: readonly Mark[]): Set<string> => new Set(marks.map(({ paint }) => paint))

test('AS-32: chi ha il suo foglio lo porta sulla confezione, chi non ce l’ha porta l’etichetta semplice; sui colli è sempre semplice', () => {
  const { prints, on, words } = workshop(SHEETS), symbolIn = (marks: readonly Mark[]): (string | undefined)[] => marks.filter(({ what }) => drawings.has(what)).map(({ what }) => drawings.get(what))
  prints.draw('it')
  assert.deepEqual(on('pack', 'flour').map(({ do: what, what: drawn }) => [what, drawn]), [['fill', 'M0 0H100V200Z'], ['text', 'FARINA']])
  // l'etichetta semplice ha il pittogramma del prodotto (AS-34)
  assert.deepEqual([on('crate', 'flour'), on('pack', 'rice'), on('crate', 'rice')].map(symbolIn), [['flour'], ['rice'], ['rice']])
  assert.deepEqual([words('crate', 'flour'), words('pack', 'rice'), words('crate', 'rice')], [['FARINA'], ['RISO'], ['RISO']])
})

test('modelli, 7: i prodotti simili hanno lo stesso pittogramma, sull’etichetta del collo e sul cartellino; è quello con il loro nome, o con quello del gruppo', () => {
  const { prints, on } = workshop(SHEETS), group = { spaghetti: ['spaghetti', 'penne', 'fresh-pasta'], 'fresh-milk': ['fresh-milk', 'lactose-free-milk'], yogurt: ['yogurt', 'pudding'] }
  prints.draw('it')
  for (const [name, products] of Object.entries(group)) for (const product of products) {
    const drawn = labels[name as keyof typeof group]
    assert.equal(pictogramOf(getGoods(product)), drawn, product)
    assert.ok(on('crate', product).some(({ what }) => what === drawn), `sul collo: ${product}`)
    // il cartellino lo prende da lì: stesso strato
    assert.equal(prints.tag(product).symbol.layer, prints.look(product).layer)
  }
  assert.notEqual(labels.spaghetti, labels.yogurt)
})

test('AS-34: sul cartellino di ogni prodotto c’è lo stesso pittogramma dell’etichetta del suo collo, intero, senza il nome né la fascia che gli stanno sotto', () => {
  const { prints, on } = workshop(SHEETS)
  prints.draw('it')
  for (const goods of GOODS) {
    const { layer, x, y, halfX, halfY } = prints.tag(goods.id).symbol, marks = on('crate', goods.id)
    assert.equal(layer, prints.look(goods.id).layer, `${goods.id}: il ritaglio viene da un altro collo`)
    /** Dove cade un punto di un segno, da 0 a 1 sull'etichetta: lo strato è di 128 punti. */
    const spot = ({ at: [across, , , down, left, top] }: Mark, h: number, v: number): readonly [number, number] => [(left + across * h) / 128, (top + down * v) / 128]
    const inside = ([h, v]: readonly [number, number]): boolean => Math.abs(h - x) < halfX && Math.abs(v - y) < halfY
    // il disegno sta in un quadrato di 24 per 24, e il suo disco intorno: di tutti e due si vede ogni parte
    const drawing = marks.find(({ what }) => what === pictogramOf(goods)) ?? assert.fail(`${goods.id}: sul collo non c’è il suo pittogramma`), disc = marks.find(({ do: what }) => what === 'dots') ?? assert.fail()
    for (const [h, v] of [[0, 0], [24, 0], [0, 24], [24, 24]]) assert.ok(inside(spot(drawing, h, v)), `${goods.id}: il pittogramma è tagliato`)
    const [h, v, radius] = disc.what.split(',').map(Number)
    for (const [side, up] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) assert.ok(inside(spot(disc, h + side * radius, v + up * radius)), `${goods.id}: il disco è tagliato`)
    // il nome comincia fuori dal ritaglio, e la fascia ancora più giù
    const band = marks.filter(({ do: what }) => what === 'rect')[1], words = marks.filter(({ do: what }) => what === 'text')
    assert.ok(words.length && words.every((one) => !inside(spot(one, 0, 0))), `${goods.id}: nel ritaglio c’è il nome`)
    assert.ok(spot(band, 0, Number(band.what.split(' ')[1]))[1] > y + halfY, `${goods.id}: nel ritaglio c’è la fascia`)
  }
})

test('negozio-3d, 4.3: l’etichetta semplice ha le proporzioni di dove va, la confezione o il collo: così la scritta non si stira', () => {
  const { prints, on } = workshop(SHEETS)
  prints.draw('it')
  /** Quanto è larga l'etichetta rispetto a quanto è alta, dal primo segno: il fondo. */
  const drawn = ([{ at: [across, , , down] }]: readonly Mark[]): number => Math.round((100 * down) / across) / 100
  const real = (key: string): number => { const size = labelSize(library.shape(key).near.opaque!)!; return Math.round((100 * size.width) / size.height) / 100 }
  const pack = real(shapeKey('rice')), crate = real(`shapes/${crateFor('rice')}`)
  assert.notEqual(pack, crate)
  assert.deepEqual([drawn(on('pack', 'rice')), drawn(on('crate', 'rice'))], [pack, crate])
})

test('AS-33: il secondo colore lo decide il foglio, anche per il tappo e per il collo; senza foglio resta quello del gioco', () => {
  const { prints, on } = workshop(SHEETS), { main } = colorsOf('flour')
  prints.draw('it')
  assert.notEqual(colorsOf('flour').second, '#123456')
  assert.deepEqual([prints.look('flour').main, prints.look('flour').second], [main, '#123456'])
  assert.deepEqual(paints(on('pack', 'flour')), new Set([main, '#123456']))
  assert.ok(paints(on('crate', 'flour')).has('#123456'), 'la fascia del collo ha un altro colore')
  const { main: rice, second } = prints.look('rice')
  assert.deepEqual({ main: rice, second }, colorsOf('rice'))
})

test('SC-185: su ogni confezione e su ogni collo c’è il nome del prodotto nella lingua di chi gioca, ognuno sul suo strato', async () => {
  await library.want({ sheets: true })
  // con i fogli veri, e senza nemmeno uno
  for (const sheets of [library.sheets, { parts: {}, packs: {} }]) {
    const { prints, words } = workshop(sheets)
    assert.equal(new Set(GOODS.map(({ id }) => prints.look(id).layer)).size, GOODS.length)
    for (const language of ['it', 'en'] as const) {
      prints.draw(language)
      for (const { id, label, name, department } of GOODS) {
        const pack = words('pack', id)
        // sul mazzetto di buste non c'è scritto niente: che cosa sono si legge sul loro collo (AS-149)
        if (department === null) assert.deepEqual(pack, [], `${id}: sul mazzetto c’è ${pack.join(', ')}`)
        // sull'etichetta semplice un nome lungo va a capo; sul foglio ci sono anche altre scritte, e al posto di un'abbreviazione il nome intero
        else assert.ok(id in sheets.packs ? pack.includes(label[language]) || pack.join(' ').includes(name[language].toUpperCase()) : pack.join(' ') === label[language], `${id}: sulla confezione c’è ${pack.join(', ')}`)
        assert.equal(words('crate', id).join(' '), label[language])
      }
    }
  }
})
