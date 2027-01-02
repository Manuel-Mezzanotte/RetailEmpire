// Dalle voci del guardaroba ai numeri che riceve la scheda grafica (docs/tecnica/negozio-3d.md, 4.4; docs/tecnica/modelli.md, 8.2 e 8.3).
// Le voci di prova sono scritte qui: quelle vere cambiano, e nella fase 1 non tutti hanno tutto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import type { BufferAttribute, DataTexture, Mesh } from 'three'
import { dress } from '../../src/shared/dress'
import type { PersonLook } from '../../src/shared/frame'
import faces from '../../src/shared/symbols/faces.json'
import wardrobe from '../../src/shared/wardrobe.json'
import { Acting } from '../../src/world/acting'
import type { Items, Mood } from '../../src/world/clothes'
import symbols from '../../src/shared/symbols/shop.json'
import { broughtBy, drawSymbol } from '../../src/world/bag'
import { FACE_LAYERS, drawFaces, faceOf, headOf, outfitOf, stoutOf } from '../../src/world/clothes'
import { Feet } from '../../src/world/feet'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import type { PeopleModel, Wear } from '../../src/world/model'
import { Motion } from '../../src/world/motion'
import { Palette } from '../../src/world/palette'
import { PERSON_COLORS, People, type Look, type Outfit } from '../../src/world/people'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { runningShop } from './running'

const item = (part: string, shape: string, ...colors: string[]): Items[number] => ({ id: `${part}-99`, part, shape, colors, since: 1 })
/** Una persona con tutto addosso: ogni colore è scritto una volta sola. */
const EVERYTHING: Items = [
  item('skin', 'skin', '#010101'), item('face', 'owner'), item('build', 'heavy'), item('hair', 'hair_quiff', '#020202'), item('top', 'top_hoodie', '#030303', '#040404', '#050505'),
  item('pants', 'pants_jeans', '#060606'), item('shoes', 'shoes_low', '#070707', '#080808', '#090909'), item('hat', 'hat_trial', '#0a0a0a', '#0b0b0b', '#0c0c0c'), item('glasses', 'glasses_trial', '#0d0d0d', '#0e0e0e'),
]
const BAG = { part: 'more', shape: 'bag', colors: ['#111111', '#121212', '#131313'] } as const
const without = (...parts: string[]): Items => EVERYTHING.filter(({ part }) => !parts.includes(part))

async function people(): Promise<PeopleModel> {
  const model = await diskModels().people()
  assert.ok(model, 'manca public/models/people.glb')
  return model
}
/** Quante facce di un pezzo guardano dalla parte della loro normale, da 0 a 1. */
function outward({ at, normals, index }: Wear): number {
  const point = (i: number): Vector3 => new Vector3(...at.subarray(i * 3, i * 3 + 3)), count = index.length / 3
  return Array.from({ length: count }, (_, face): number => {
    const [a, b, c] = index.subarray(face * 3, face * 3 + 3), from = point(a)
    return Number(point(b).sub(from).cross(point(c).sub(from)).dot(new Vector3(...normals.subarray(a * 4, a * 4 + 3))) > 0)
  }).reduce((sum, one) => sum + one, 0) / count
}
/** Le persone vere, con una forma qualsiasi al posto dei cappelli e degli occhiali che nel file possono non esserci. */
async function crowd(casts = false) {
  const model = await people(), any = model.pieces.get('top_hoodie')
  assert.ok(any)
  const full = { ...model, pieces: new Map([...model.pieces, ['hat_trial', any], ['glasses_trial', any]]) }, palette = new Palette(PERSON_COLORS), motion = new Motion(), feet = new Feet(full)
  const all = new People(full, new Wardrobe(LEVELS.high, palette), palette, { texture: null } as unknown as Layers, casts, 0), acting = new Acting(full.clips)
  const table = (texture: DataTexture, row: number): ArrayLike<number> => { const { data, width } = texture.image; return (data as Uint8Array).subarray(row * width * 4, (row + 1) * width * 4) }
  return {
    all, model: full, palette,
    put(row: number, items: Items, more: Outfit['wears'] = [], its: Partial<Look> = {}): void {
      const outfit = outfitOf(items)
      all.dress(row, { ...outfit, wears: [...outfit.wears, ...more] }, { height: 1, stout: stoutOf(items), face: faceOf(items, 'calm'), head: 1, stoop: 0, ...its })
      all.update(motion, acting, feet)
    },
    color: (row: number, column: number): string => `#${[...Array.prototype.slice.call(table(palette.colors, row), column * 4, column * 4 + 3) as number[]].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`,
    numbers: (row: number): ArrayLike<number> => table(all.recipe.uniforms.uWho.value as DataTexture, row),
  }
}
/** Il conto dello shader, rifatto: da che colonna prende il colore una zona di un pezzo. Le prime due sono pelle e viso. */
const columnAt = (zone: number, part: number): number => (zone < 2 ? 0 : part + zone - 2)
const zonesOf = ({ data }: Wear): number[] => [...new Set(Array.from({ length: data.length / 4 }, (_, i) => data[i * 4]))].sort((a, b) => a - b)

test('modelli, 8.2: con cappello, occhiali e busta insieme ogni zona di ogni pezzo ha il suo colore', async () => {
  const { all, model, palette, put, color } = await crowd()
  put(3, EVERYTHING, [BAG])
  put(4, without('hat', 'glasses'))
  for (const { image } of [palette.colors, palette.finish]) assert.equal(image.width, 31)
  const seen = Object.fromEntries((all.group.children as Mesh[]).map(({ name, geometry }) => {
    const part = (geometry.getAttribute('aPart') as BufferAttribute).array[0], wear = model.pieces.get(name)
    assert.ok(wear)
    return [name, [2, 3, 4].map((zone) => color(3, columnAt(zone, part))).join(' ')]
  }))
  assert.deepEqual(seen, {
    body: seen.body, hair_quiff: '#020202 #020202 #020202', top_hoodie: '#030303 #040404 #050505', pants_jeans: '#060606 #060606 #060606', shoes_low: '#070707 #080808 #090909',
    hat_trial: '#0a0a0a #0b0b0b #0c0c0c', glasses_trial: '#0d0d0d #0e0e0e #0e0e0e', bag: '#111111 #121212 #131313',
  })
  assert.equal(color(3, columnAt(0, 0)), '#010101')
  assert.equal(color(3, columnAt(1, 0)), '#010101')
  // il corpo è tutto pelle e viso: non prende colori da nessun pezzo
  for (const wear of [model.pieces.get('body')!.near, model.pieces.get('body')!.far]) assert.deepEqual(zonesOf(wear), [0, 1])
})

test('modelli, 8.2: l’oggetto del profilo si porta insieme a cestino e carrello, e la spesa ha sei colori suoi', async () => {
  const { all, model, put, color } = await crowd(), its = { main: '#212121', second: '#222222' }
  const gear = item('gear', 'gear_backpack', '#141414', '#151515', '#161616'), loads = ['', '_few', '_half', '_full']
  for (const what of ['basket', 'cart'] as const) for (const fill of [0, 1, 2, 3] as const) {
    const more = broughtBy({ what, fill, bags: 0 }, its)
    assert.deepEqual(more.map(({ part, shape }) => [part, shape]), [['more', what], ...(fill ? [['load', `${what}${loads[fill]}`]] : [])])
    for (const { shape } of more) assert.ok(model.pieces.has(shape), `in people.glb non c’è «${shape}»`)
    put(3, [...EVERYTHING, gear], more)
    const colors = (name: string): string[] => {
      const mesh = (all.group.children as Mesh[]).find((one) => one.name === name), wear = model.pieces.get(name)
      assert.ok(mesh && wear, name)
      return [...new Set([...zonesOf(wear.near), ...zonesOf(wear.far)])].map((zone) => color(3, columnAt(zone, (mesh.geometry.getAttribute('aPart') as BufferAttribute).array[0])))
    }
    assert.deepEqual(colors('gear_backpack'), ['#141414', '#151515', '#161616'])
    assert.deepEqual(colors(what).sort(), [...more[0].colors].sort(), what)
    // la spesa non prende i colori di nessun altro, e ogni sua zona ne ha uno
    if (fill) for (const one of colors(more[1].shape)) assert.ok(more[1].colors.includes(one), `${more[1].shape}: ${one}`)
  }
  assert.equal(broughtBy({ what: 'basket', fill: 3, bags: 0 }, its)[1].colors.length, 6)
})

test('AS-90: chi ha pagato ha una busta o due in mano, e nel carrello una, due o tre al posto del mucchio; hanno il disco con il simbolo', async () => {
  const { all, model, put, color } = await crowd(), its = { main: '#212121', second: '#222222' }
  const shapes = (brings: Parameters<typeof broughtBy>[0]): string[] => broughtBy(brings, its).map(({ shape }) => shape)
  assert.deepEqual([1, 2].map((bags) => shapes({ what: 'bag', fill: 0, bags })), [['bag'], ['bag', 'bag_right']])
  assert.deepEqual([1, 2, 3].map((bags) => shapes({ what: 'cart', fill: 0, bags })), [['cart', 'cart_bags_1'], ['cart', 'cart_bags_2'], ['cart', 'cart_bags_3']])
  // lo sta riportando: il carrello è vuoto, e le buste sono nelle mani
  assert.deepEqual(shapes({ what: 'cart', fill: 0, bags: 2, out: true }), ['cart', 'bag', 'bag_right'])
  const more = broughtBy({ what: 'cart', fill: 0, bags: 3 }, its)
  put(3, EVERYTHING, more)
  for (const { shape, colors } of more) {
    const mesh = (all.group.children as Mesh[]).find((one) => one.name === shape), wear = model.pieces.get(shape)
    assert.ok(mesh && wear, shape)
    const part = (mesh.geometry.getAttribute('aPart') as BufferAttribute).array[0]
    for (const zone of [...zonesOf(wear.near), ...zonesOf(wear.far)]) assert.ok(colors.includes(color(3, columnAt(zone, part))), `${shape}, zona ${zone}`)
  }
})

test('AS-90: nel carrello le buste stanno tutte nella vasca, in piedi; quella della mano destra è la stessa, vista allo specchio', async () => {
  const { model } = await crowd(), edges = (at: Float32Array): number[][] => [0, 1, 2].map((k) => { const along = at.filter((_, i) => i % 3 === k); return [Math.min(...along), Math.max(...along)] })
  const pieceOf = (name: string): { near: Wear; far: Wear } => { const its = model.pieces.get(name); assert.ok(its, name); return its }
  for (const detail of ['near', 'far'] as const) {
    const [load] = [edges(pieceOf('cart_few')[detail].at)], bag = pieceOf('bag')[detail], other = pieceOf('bag_right')[detail]
    for (const count of [1, 2, 3]) {
      const wear = pieceOf(`cart_bags_${count}`)[detail], [x, y, z] = edges(wear.at)
      assert.equal(wear.at.length, bag.at.length * count)
      assert.ok(Math.max(...wear.index) < wear.at.length / 3)
      assert.ok(x[0] > -0.172 && x[1] < 0.172 && z[0] > 0.525 && z[1] < 1.055, `${count} buste: x ${x}, z ${z}`)
      assert.ok(Math.abs(y[0] - load[1][0]) < 0.01, 'poggiano dove poggia la spesa')
    }
    assert.deepEqual(edges(other.at)[0], edges(bag.at)[0].map((value) => -value).reverse())
    assert.deepEqual([...new Set(other.bones.filter((_, i) => i % 4 === 0))], [model.bones.indexOf('hand_r')])
    // le facce restano girate in fuori: la normale dei tre punti va dalla parte di quella scritta
    for (const wear of [bag, other, pieceOf('cart_bags_2')[detail]]) assert.ok(outward(wear) > 0.98, 'facce girate in dentro')
  }
})

test('negozio-3d, 5.3: occhiali e spesa non fanno un’ombra loro: sta già in quella di testa, cestino e carrello. Le scarpe sì, o sembrerebbero sollevate', async () => {
  const { all, put } = await crowd(true), cart = { part: 'more', shape: 'cart', colors: [] } as const, food = { part: 'more', shape: 'cart_full', colors: [] } as const
  put(0, EVERYTHING.map((one) => (one.part === 'glasses' ? { ...one, shape: 'glasses_round' } : one)), [cart, food])
  const shaded = new Map((all.group.children as Mesh[]).map(({ name, castShadow }) => [name, castShadow]))
  for (const shape of ['glasses_round', 'cart_full']) assert.equal(shaded.get(shape), false, shape)
  for (const shape of ['body', 'hair_quiff', 'top_hoodie', 'pants_jeans', 'shoes_low', 'cart']) assert.equal(shaded.get(shape), true, shape)
})

test('AS-84, AS-86: la testa è un numero solo: di quanto è più grande, o di quanto sta più avanti', async () => {
  const { put, numbers } = await crowd()
  assert.deepEqual(headOf({ size: 1_200, ahead: 0 }), { head: 1.2, stoop: 0 })
  for (const [row, its, written] of [[3, { head: 1.2 }, 0.2], [4, { stoop: 0.04 }, -0.04], [5, {}, 0]] as const) {
    put(row, EVERYTHING, [], its)
    assert.ok(Math.abs(numbers(row)[19] - written) < 1e-6, `${numbers(row)[19]}`)
  }
})

test('negozio-3d, 6.3: il contorno di una persona mette ogni punto dove lo mette il suo disegno, anche con il cappello', async () => {
  const { all, model, put } = await crowd()
  put(3, EVERYTHING)
  for (const near of [true, false]) {
    const shape = all.figure([3], near)?.shape(), order = ['body', 'hair_quiff', 'top_hoodie', 'pants_jeans', 'shoes_low', 'hat_trial', 'glasses_trial']
    assert.ok(shape)
    const parts = shape.getAttribute('aPart').array
    let first = 0
    for (const name of order) {
      const piece = model.pieces.get(name)!, many = (near ? piece.near : piece.far).at.length / 3, mesh = (all.group.children as Mesh[]).find((one) => one.name === name)
      assert.ok(mesh)
      const its = (mesh.geometry.getAttribute('aPart') as BufferAttribute).array[0]
      assert.ok(parts.slice(first, first + many).every((part) => part === its), `${name}: nel contorno è un altro pezzo`)
      first += many
    }
    assert.equal(first, parts.length)
  }
})

test('modelli, 8.2: la corporatura è un numero, e chi non ce l’ha è medio', async () => {
  const { put, numbers } = await crowd(), wide = (shape: string): number => stoutOf([...without('build'), item('build', shape)])
  assert.deepEqual([wide('slim'), wide('medium'), wide('sturdy'), wide('heavy'), stoutOf(without('build'))], [-0.3, 0, 0.5, 1, 0])
  assert.throws(() => wide('enorme'), /enorme/)
  put(3, EVERYTHING)
  put(4, without('build'))
  assert.deepEqual([numbers(3)[9], numbers(4)[9]], [1, 0])
})

test('modelli, 8.3: sotto un cappello la cima dei capelli scende di circa 7 centimetri, e la testa non spunta', async () => {
  const { model, put, numbers } = await crowd()
  put(3, EVERYTHING)
  put(4, without('hat'))
  // lo sa solo chi ha il cappello
  assert.deepEqual([numbers(3)[16], numbers(4)[16]], [1, 0])
  const heights = ({ at, data }: Wear, much: number): number[] => Array.from({ length: at.length / 3 }, (_, i) => at[i * 3 + 1] + (1.39 - at[i * 3 + 1]) * much * (data[i * 4 + 3] / 255))
  const skull = Math.max(...heights(model.pieces.get('body')!.near, 0))
  for (const wear of [model.pieces.get('hair_quiff')!.near, model.pieces.get('hair_quiff')!.far]) {
    const free = Math.max(...heights(wear, 0)), under = Math.max(...heights(wear, 0.2))
    assert.ok(free - under > 0.06 && free - under < 0.08, `scendono di ${((free - under) * 100).toFixed(1)} cm`)
    assert.ok(under > skull, `la testa arriva a ${skull.toFixed(3)} m, i capelli a ${under.toFixed(3)}`)
  }
})

test('AS-87: ogni viso ha un disegno per umore; le sopracciglia stanno a parte, perché hanno il colore dei capelli', () => {
  interface Stroke { fill: string; path: string }
  const sheets: Stroke[][] = [], real = globalThis.Path2D
  Object.assign(globalThis, { Path2D: class { constructor(readonly path: string) {} } })
  try {
    drawFaces({
      draw(paint) {
        for (let layer = 0; layer < FACE_LAYERS; layer++) {
          const strokes: Stroke[] = []
          let fill = ''
          sheets.push(strokes)
          paint({ set fillStyle(color: string) { fill = color }, fill: ({ path }: Stroke) => strokes.push({ fill, path }), setTransform: () => {} } as unknown as CanvasRenderingContext2D, layer, 256)
        }
      },
    })
  } finally { Object.assign(globalThis, { Path2D: real }) }
  const groups = Object.entries(faces as Record<string, Record<Mood, Stroke[]>>)
  assert.equal(sheets.length, groups.length * 6)
  groups.forEach(([shape, moods], i) => (['happy', 'calm', 'upset'] as const).forEach((mood, k) => {
    const layer = faceOf([item('face', shape)], mood), all = moods[mood]
    assert.equal(layer, (i * 3 + k) * 2)
    assert.deepEqual(sheets[layer], all.filter(({ fill }) => fill !== 'hair'), `${shape}, ${mood}`)
    assert.deepEqual(sheets[layer + 1].map(({ path }) => path), all.filter(({ fill }) => fill === 'hair').map(({ path }) => path), `${shape}, ${mood}: sopracciglia`)
    // senza una delle due cose la prova non prova niente
    assert.ok(sheets[layer].length > 0 && sheets[layer + 1].length > 0, `${shape}, ${mood}`)
  }))
  assert.throws(() => faceOf([item('face', 'nessuno')], 'calm'), /nessuno/)
})

test('AS-90, AS-48: sul disco della busta c’è il simbolo del negozio, bianco e in mezzo, e i visi non toccano il suo strato', () => {
  const real = globalThis.Path2D, drawn: unknown[] = []
  let matrix: number[] = [], fill = ''
  const pen = { set fillStyle(color: string) { fill = color }, setTransform: (...values: number[]) => { matrix = values }, fill: ({ path }: { path: string }) => { drawn.push([path, fill, matrix]) } } as unknown as CanvasRenderingContext2D
  Object.assign(globalThis, { Path2D: class { constructor(readonly path: string) {} } })
  try {
    drawFaces({ draw(paint) { for (const layer of [FACE_LAYERS, FACE_LAYERS + 1]) paint(pen, layer, 256) } })
    assert.deepEqual(drawn, [])
    // il quarto simbolo di PA-20 è la carota: 24 punti di tracciato in tre quarti di 256
    drawSymbol({ one(layer, paint) { assert.equal(layer, 90); paint(pen) } }, 90, 256, 3)
  } finally { Object.assign(globalThis, { Path2D: real }) }
  assert.deepEqual(drawn, [[symbols.carrot, '#f7f7f2', [8, 0, 0, 8, 32, 32]]])
})

test('AS-87: ognuno ha il viso e la corporatura delle sue voci, e quando le regole gli cambiano umore il viso cambia nello stesso momento', async () => {
  // si apre con qualcuno già contento, che sta uscendo
  const shop = await runningShop(60), { play, cast } = shop, table = (cast.recipe.uniforms.uWho.value as DataTexture).image.data as Float32Array, seen = new Set<string>()
  const shapeOf = (person: PersonLook, part: string): string | undefined => dress(person).find((one) => one.part === part)?.shape
  // nel negozio vero la tavolozza ha posto per i colori di tutti i pezzi
  assert.equal((cast as unknown as { palette: Palette }).palette.colors.image.width, 31)
  assert.ok([...play.shop.people.values()].some(({ face }) => face !== 'calm'), 'all’apertura sono tutti tranquilli: la prova non prova niente')
  shop.run(60, () => {
    for (const { who, face, person } of play.shop.people.values()) {
      const row = play.rows.get(who)
      if (row === undefined) continue
      // ogni viso ha sei strati, due a umore
      assert.equal(table[row * 20 + 10], Object.keys(faces).indexOf(shapeOf(person, 'face') ?? '') * 6 + { happy: 0, calm: 2, upset: 4 }[face])
      assert.equal(table[row * 20 + 9].toFixed(1), { slim: '-0.3', medium: '0.0', sturdy: '0.5', heavy: '1.0' }[shapeOf(person, 'build') ?? 'medium'])
      seen.add(`${who} ${face}`)
    }
  })
  assert.ok([...seen].some((one) => one.endsWith('calm') && seen.has(one.replace('calm', 'happy'))), 'nessuno ha cambiato umore: la prova non prova niente')
})

test('modelli, 8.3: ogni voce del guardaroba si può disegnare, e ogni forma è in people.glb', async () => {
  const { pieces } = await people()
  for (const { id, part, shape, colors } of wardrobe.items) {
    if (part === 'face') assert.ok(Object.hasOwn(faces, shape), `${id}: «${shape}» non è in faces.json`)
    else if (part === 'build') assert.ok(['slim', 'medium', 'sturdy', 'heavy'].includes(shape), `${id}: «${shape}» non è una corporatura`)
    else if (part === 'skin') assert.equal(colors.length, 1, id)
    else {
      assert.ok(['hair', 'top', 'pants', 'shoes', 'hat', 'glasses', 'gear'].includes(part), `${id}: di «${part}» nessuno sa che farsene`)
      assert.ok(pieces.has(shape), `${id}: in people.glb non c’è «${shape}»`)
      assert.ok(colors.length >= 1 && colors.length <= 3, `${id}: ha ${colors.length} colori`)
    }
  }
})

test('AS-81, AS-88: chi entra è vestito come dice il guardaroba, dalla testa ai piedi', () => {
  const person = (kind: PersonLook['kind'], look: number): PersonLook => ({ id: 1, kind, look, wardrobe: 1, companions: 0 }), known = new Map(wardrobe.items.map((one) => [one.id, one]))
  const check = (kind: PersonLook['kind'], look: number, name: keyof typeof wardrobe.outfits): void => {
    const its = wardrobe.outfits[name].map((id) => known.get(id)!), { skin, wears } = outfitOf(dress(person(kind, look)))
    assert.equal(skin, its.find(({ part }) => part === 'skin')?.colors[0])
    assert.deepEqual(wears, its.filter(({ part }) => !['skin', 'face', 'build'].includes(part)).map(({ part, shape, colors }) => ({ part, shape, colors })), name)
  }
  check('owner', 0, 'owner-0')
  check('owner', 1, 'owner-1')
  for (let look = 0; look < 40; look++) check('customer', look, `customer-${look % 20}` as keyof typeof wardrobe.outfits)
  assert.throws(() => outfitOf([]), /pelle/)
})
