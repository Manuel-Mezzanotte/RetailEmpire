// I pezzi delle persone e i loro visi, addosso a chi li porta (docs/tecnica/modelli.md, 8.2 e 8.3). Le regole di ogni singolo pezzo le applica
// `models:check`: qui si guarda ciò che si vede solo mettendo insieme due pezzi, o un viso e una pelle.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { Vector3 } from 'three'
import { ROOT } from '../../scripts/models/catalog'
import { posed, worn } from '../../scripts/models/gestures'
import { bounds, corner, cross, minus, readGlb, type Model, type Shape, type Vec3 } from '../../scripts/models/glb'
import { checkHems } from '../../scripts/models/hems'
import { checkHair, outermost } from '../../scripts/models/rules'
import { checkSun, SUN, sunThrough } from '../../scripts/models/sun'
import faces from '../../src/shared/symbols/faces.json'
import wardrobe from '../../src/shared/wardrobe.json'
import { SUN_FROM } from '../../src/world/light'

const people = readGlb(readFileSync(path.join(ROOT, 'public/models/people.glb')))
const DETAILS = ['near', 'far'] as const
/** I pezzi di una parte, senza `_near` e `_far`: `pieces('hair')` è `hair_quiff`, `hair_bob`… */
const pieces = (part: string): string[] => [...people.shapes.keys()].filter((name) => name.startsWith(`${part}_`) && name.endsWith('_near')).map((name) => name.slice(0, -5))
const shape = (piece: string, detail: string): Shape => {
  const found = people.shapes.get(`${piece}_${detail}`)
  assert.ok(found, `manca ${piece}_${detail}`)
  return found
}
/** Le coppie che il guardaroba non mette mai insieme. */
const never = new Set((wardrobe.never as { shapes: string[] }[]).map(({ shapes }) => [...shapes].sort().join()))

/** Dove il gioco stringe i capelli sotto un cappello, e di quanto (negozio-3d.md, 4.4). */
const UNDER: Vec3 = [0, 1.39, 0], SHRINKS = 0.2
const under = (hair: Shape): Shape => ({ ...hair, position: hair.position.map((x, i) => x + (UNDER[i % 3] - x) * SHRINKS * hair.data[(i - (i % 3)) / 3 * 4 + 3]) })

test('M17: ogni punto di una persona segue al massimo due ossa', () => {
  let two = 0
  for (const [name, { bones }] of people.shapes) for (const bone of bones ?? assert.fail(`${name} non segue nessun osso`)) {
    const many = bone.split('+').length
    assert.ok(bone && many <= 2, `${name}: ${bone || 'nessun osso'}`)
    two += Number(many === 2)
  }
  assert.ok(two > 100, 'nessun gomito si piega')
})

test('AS-80: capelli, cappelli e visiere non coprono gli occhi, di fronte e di lato a 45 gradi', () => {
  const covered = (cover: Shape, detail: string): boolean => [-1, 1].some((side) => [[0, 0], [0.012, 0], [-0.012, 0], [0, 0.014], [0, -0.014]].some(([x, y]) => {
    const eye: Vec3 = [side * 0.083 + x, 1.33 + y, 0], out = outermost(shape('body', detail), eye, [0, 0, 1])
    return [-45, 0, 45].some((turn) => outermost(cover, [eye[0], eye[1], out + 0.002], [Math.sin((turn * Math.PI) / 180), 0, Math.cos((turn * Math.PI) / 180)]) > 0)
  }))
  /** Girato in avanti di 60 gradi, attorno al centro della testa. */
  const tipped = (one: Shape): Shape => ({ ...one, position: Float32Array.from(Array.from({ length: one.position.length / 3 }, (_, i) => corner(one, i)).flatMap(([x, y, z]) => [x, 1.39 + (y - 1.39) * 0.5 - z * 0.866, (y - 1.39) * 0.866 + z * 0.5])) })
  for (const detail of DETAILS) for (const piece of [...pieces('hair'), ...pieces('hat')]) {
    assert.equal(covered(shape(piece, detail), detail), false, `${piece}, ${detail}`)
    // tirato in avanti sul viso, invece, li copre: la prova se ne accorge
    if (piece.startsWith('hat_')) assert.ok(covered(tipped(shape(piece, detail)), detail), `${piece}, ${detail}: tirato in avanti`)
  }
})

test('M24: sotto un cappello non spuntano né la testa né i capelli, per ogni coppia che il guardaroba ammette', () => {
  const middle: Vec3 = [0, 1.39, 0]
  /** Di quanto i capelli stretti escono dal cappello, dove il cappello c'è: il punto peggiore. Proprio sul bordo non conta: lì cominciano a vedersi. */
  const out = (hair: Shape, hat: Shape): number => Math.max(...Array.from({ length: hair.position.length / 3 }, (_, i) => {
    const d = corner(hair, i).map((x, k) => x - middle[k]), far = Math.hypot(...d), way = d.map((x) => x / far) as unknown as Vec3
    const lower: Vec3 = [way[0], way[1] - 0.09, way[2]], cloth = outermost(hat, middle, way)
    return cloth > 0 && outermost(hat, middle, lower) > 0 ? far - cloth : -1
  }))
  for (const detail of DETAILS) for (const hat of pieces('hat')) {
    assert.deepEqual(checkHair(shape('body', detail), shape(hat, detail)), [], `${hat}, ${detail}: la testa`)
    for (const hair of pieces('hair')) {
      const by = out(under(shape(hair, detail)), shape(hat, detail))
      if (!never.has([hair, hat].sort().join())) assert.ok(by < 0.004, `${hair} sotto ${hat}, ${detail}: escono di ${(by * 100).toFixed(1)} cm`)
    }
  }
})

test('M15: ogni vestito completo sta nei limiti dei triangoli, da vicino e da lontano', () => {
  const items = new Map(wardrobe.items.map((item) => [item.id, item]))
  for (const [who, ids] of Object.entries(wardrobe.outfits)) for (const [detail, most, more] of [['near', 2600, 350], ['far', 900, 140]] as const) {
    const worn = ['body', ...ids.map((id) => items.get(id)?.shape ?? assert.fail(`${who}: ${id} non c'è`)).filter((name) => people.shapes.has(`${name}_${detail}`))]
    assert.ok(worn.length >= 5, who)
    // cappello, occhiali e l'oggetto del profilo si contano a parte
    const many = (name: string): number => shape(name, detail).index.length / 3, extra = worn.filter((name) => /^(hat|glasses|gear)_/.test(name)), gear = detail === 'near' ? 500 : 180
    for (const name of extra) assert.ok(many(name) <= (name.startsWith('gear_') ? gear : more), `${name}, ${detail}: ${many(name)}`)
    const sum = worn.filter((name) => !extra.includes(name)).reduce((all, name) => all + many(name), 0)
    assert.ok(sum <= most, `${who}, ${detail}: ${sum} triangoli, il limite è ${most}`)
  }
})

interface Stroke { fill: string; path: string }
const looks = Object.entries(faces as Record<string, Record<string, Stroke[]>>).flatMap(([face, moods]) => Object.entries(moods).map(([mood, strokes]) => ({ name: `${face}, ${mood}`, face, strokes })))
/** I toni di AS-79, ricopiati a mano. */
const SKINS = ['#f7dcc6', '#eec5a3', '#dfab82', '#c98e63', '#aa704a', '#875437', '#663e2a', '#4a2e21'], HAIRS = ['#2a2422', '#4a3226', '#6f4a30', '#9a6a3f', '#d9b36c', '#a8502a', '#a7a5a0', '#d3d7da']

test('AS-80: su tutti gli otto toni di pelle gli occhi hanno del bianco intorno e la bocca si stacca', () => {
  const light = (color: string): number => [0.2126, 0.7152, 0.0722].reduce((sum, much, k) => { const x = parseInt(color.slice(1 + k * 2, 3 + k * 2), 16) / 255; return sum + much * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4) }, 0)
  const contrast = (a: string, b: string): number => { const [low, high] = [light(a), light(b)].sort((x, y) => x - y); return (high + 0.05) / (low + 0.05) }
  /** I pezzi staccati di un tracciato, ognuno con il suo riquadro: sinistra, alto, destra, basso. */
  const boxes = (one: string): number[][] => one.split(/(?=M)/).filter(Boolean).map((part) => { const n = (part.match(/-?[\d.]+/g) ?? []).map(Number), x = n.filter((_, i) => i % 2 === 0), y = n.filter((_, i) => i % 2 === 1); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] })
  assert.equal(looks.length, 15)
  for (const { name, face, strokes } of looks) {
    const white = strokes.findIndex(({ fill }) => fill === '#ffffff'), balls = boxes(strokes[white].path), pupils = boxes(strokes[white + 1].path)
    assert.deepEqual([balls.length, pupils.length], [2, 2], name)
    for (const [i, [left, top, right, bottom]] of balls.entries()) {
      const pupil = pupils[i]
      assert.ok(pupil[0] - left > 0.4 && right - pupil[2] > 0.4 && pupil[1] - top > 0.3 && bottom - pupil[3] > 0.3, `${name}: l'occhio ${i} non ha il bianco tutto intorno`)
    }
    // la bocca è ciò che sta sotto il naso e non ha il colore dei capelli; chi ha la barba ce l'ha in mezzo ai peli
    const mouth = strokes.filter(({ fill, path: one }) => fill !== 'hair' && fill.length === 7 && boxes(one).every(([left, top, right]) => top > 16.5 && left < 12 && right > 12))
    assert.ok(mouth.length >= 2, name)
    for (const around of [...SKINS, ...(face === 'beard' ? HAIRS : [])]) assert.ok(Math.max(...mouth.map(({ fill }) => contrast(fill, around))) > 2.2, `${name}: la bocca su ${around}`)
  }
})

test('M17: chi è robusto si allarga, e la pelle resta sotto i vestiti', () => {
  const wide = (piece: string, much: number): Shape => { const one = shape(piece, 'near'); assert.ok(one.stout, `${piece} non sa allargarsi`); return { ...one, position: one.position.map((x, i) => x + (one.stout as Float32Array)[i] * much) } }
  for (const top of pieces('top')) {
    const [thin, stout] = [wide(top, 0), wide(top, 1)].map((one) => bounds(one))
    assert.ok(stout.high[2] - thin.high[2] > 0.03 && stout.high[2] - thin.high[2] < 0.1, `${top}: la pancia`)
  }
})

/** Un cliente visto da lontano: che cosa ha in testa, di che colore è la sua maglia, e pelle, capelli e viso. */
const customers = Object.entries(wardrobe.outfits).filter(([name]) => name.startsWith('customer-')).map(([name, ids]) => {
  const worn = new Map(ids.map((id) => wardrobe.items.find((item) => item.id === id) ?? assert.fail(`${name}: manca la voce ${id}`)).map((item) => [item.part, item]))
  const color = (part: string): string => worn.get(part)?.colors[0] ?? assert.fail(`${name} non ha ${part}`)
  return { name, head: (worn.get('hat') ?? worn.get('hair'))?.shape, top: color('top'), skin: color('skin'), hair: color('hair'), face: worn.get('face')?.shape }
})
/** Quanto sono lontani due colori, da 0 a 441. Il giallo e l'arancio dei primi cinque, che si distinguono bene, stanno a 60; un blu jeans e un ottanio a 45. */
const SIMILAR = 55
const between = (a: string, b: string): number => Math.hypot(...[1, 3, 5].map((i) => Number.parseInt(a.slice(i, i + 2), 16) - Number.parseInt(b.slice(i, i + 2), 16)))

test('AS-81: venti clienti; due di fila non hanno mai la stessa testa né una maglia di colore simile, e nessuno è uguale a un altro', () => {
  assert.equal(customers.length, 20)
  for (const [i, one] of customers.entries()) {
    const next = customers[(i + 1) % 20]
    assert.notEqual(one.head, next.head, `${one.name} e ${next.name} hanno la stessa testa`)
    assert.ok(between(one.top, next.top) > SIMILAR, `${one.name} e ${next.name} hanno la maglia quasi uguale: ${one.top} e ${next.top}`)
    for (const other of customers.slice(i + 1)) assert.ok(one.head !== other.head || between(one.top, other.top) > SIMILAR, `${one.name} e ${other.name} da lontano sono la stessa persona`)
  }
  // i cinque fatti apposta sono diversi in tutto
  const first = customers.slice(0, 5)
  assert.equal(new Set(first.map(({ head }) => head)).size, 5)
  assert.ok(first.every((one, i) => first.slice(i + 1).every((other) => between(one.top, other.top) > SIMILAR)))
})

test('AS-79: fra i venti clienti ci sono tutti gli otto toni di pelle e gli otto di capelli, e gli anziani li hanno grigi o bianchi', () => {
  assert.equal(new Set(customers.map(({ skin }) => skin)).size, 8)
  assert.equal(new Set(customers.map(({ hair }) => hair)).size, 8)
  const elders = customers.filter(({ face }) => face === 'elder')
  assert.ok(elders.length >= 2 && elders.every(({ hair }) => ['#a7a5a0', '#d3d7da'].includes(hair)))
})

/** Quanto si allarga ogni corporatura (modelli.md, 8.2). */
const BUILDS: Readonly<Record<string, number>> = { slim: -0.3, medium: 0, sturdy: 0.5, heavy: 1 }
/** Un vestito del guardaroba addosso a chi fa un gesto, a un certo punto da 0 a 1. */
function wearing(outfit: readonly string[], gesture: string, part: number): Shape[] {
  const items = outfit.map((id) => wardrobe.items.find((item) => item.id === id) ?? assert.fail(id)), take = people.takes.find(({ name }) => name === gesture) ?? assert.fail(gesture)
  const pose = posed(people, take, part * take.seconds), stout = BUILDS[items.find(({ part: which }) => which === 'build')?.shape ?? 'medium']
  return ['body', ...items.filter(({ part: which }) => !['skin', 'face', 'build'].includes(which)).map(({ shape: piece }) => piece)].map((piece) => worn(people, shape(piece, 'near'), pose, stout))
}

test('M32: il sole non passa attraverso nessun vestito del guardaroba, fermi, in cammino e chinati', () => {
  assert.ok(new Vector3(...SUN).normalize().distanceTo(SUN_FROM) < 1e-6, 'il sole del gioco si è spostato')
  for (const [name, outfit] of Object.entries(wardrobe.outfits)) for (const [gesture, part] of [['idle', 0.25], ['walk', 0], ['take_low', 0.5]] as const) {
    const through = sunThrough(wearing(outfit, gesture, part), { turns: 4 }).part
    assert.ok(through < 0.002, `${name}, ${gesture}: ${(through * 100).toFixed(2)} punti su 100 della sua ombra sono chiari`)
  }
})

test('M32: un orlo, una manica o un cappello aperto in basso si trova, e si sa quale', () => {
  assert.deepEqual(checkSun(people), [])
  /** Il pezzo senza le facce che guardano dritte in basso. */
  const opened = (piece: string): Model => {
    const near = shape(piece, 'near'), index: number[] = []
    for (let t = 0; t < near.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => corner(near, near.index[t + k])), side = cross(minus(b, a), minus(c, a))
      if (side[1] / Math.hypot(...side) > -0.6) index.push(...near.index.subarray(t, t + 3))
    }
    assert.ok(index.length < near.index.length, piece)
    return { ...people, shapes: new Map([...people.shapes, [`${piece}_near`, { ...near, index: Uint32Array.from(index) }]]) }
  }
  for (const piece of ['pants_skirt', 'pants_shorts', 'pants_jeans', 'hat_cap', 'bag'])
    assert.ok(checkSun(opened(piece)).some(({ rule, text }) => rule === 'M32' && text.startsWith(`${piece}_near: il sole ci passa attraverso`)), piece)
})

test('M33: a chi si accuccia, cammina o porta qualcosa la gamba esce dall’orlo di gonna e cappotto, mai dalla stoffa', () => {
  assert.deepEqual(checkHems(people), [])
})

test('M33: una gonna o un cappotto che restano appesi al bacino si trovano, e si sa quale', () => {
  /** Il capo di quando le cosce lo bucavano: la stoffa non le segue. */
  const stiff = (piece: string): Model => {
    const near = shape(piece, 'near'), cloth = (i: number): boolean => people.zones[Math.round(near.data[i * 4])].name !== 'skin' && (near.bones?.[i].includes('thigh') ?? false)
    assert.ok(near.bones?.some((_, i) => cloth(i)), piece)
    return { ...people, shapes: new Map([...people.shapes, [`${piece}_near`, { ...near, bones: near.bones?.map((names, i) => (cloth(i) ? 'hips' : names)), shares: near.shares?.map((share, i) => (cloth(i) ? 1 : share)) }]]) }
  }
  for (const piece of ['pants_skirt', 'top_coat'])
    assert.ok(checkHems(stiff(piece), ['near']).some(({ rule, text }) => rule === 'M33' && text.startsWith(`${piece}_near: la gamba`)), piece)
})
