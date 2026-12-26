// Il controllo dei modelli funziona? Si prende un arredo giusto, lo si rovina in un modo solo e si guarda se la regola se ne
// accorge. I numeri delle regole sono riscritti a mano da docs/tecnica/modelli.md, 3.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { asked } from '../../scripts/models/asked'
import { ROOT, table, type Row } from '../../scripts/models/catalog'
import { checkMotions, checkTake } from '../../scripts/models/gestures'
import { bounds, corner, cross, minus, readGlb, type Model, type Point, type Shape, type Take, type Track } from '../../scripts/models/glb'
import { checkColours, checkFurniture, checkHair, checkLabels, places } from '../../scripts/models/rules'
import { fightsIn } from '../../scripts/models/same-plane'
import type { Motion } from '../../src/shared/motions'
import written from '../../src/shared/motions.json'

const row = table('arredi').find((r) => r.codice === '001') as Row
const PAINTS = { struttura: { name: 'structure', start: '#f4f5f2' }, ripiani: { name: 'shelves', start: '#e9ecec' }, bordi: { name: 'edges', start: 'main' } }
const file = readFileSync(path.join(ROOT, 'public/models/furniture/001.glb'))
const good = () => readGlb(file)

/** Le regole che protestano per lo scaffale 001, dopo averlo rovinato. */
function after(spoil: (model: Model) => void, of: Row = row): string[] {
  const model = good()
  spoil(model)
  return [...new Set(checkFurniture(model, of, PAINTS).map((problem) => problem.rule))].sort()
}
const point = (model: Model, name: string) => model.points.find((p) => p.name === name) as Point
const near = (model: Model) => model.shapes.get('near') as Shape
const far = (model: Model) => model.shapes.get('far') as Shape
const move = (shape: Shape, axis: number, by: number) => { for (let i = axis; i < shape.position.length; i += 3) shape.position[i] += by }
const both = (model: Model, change: (shape: Shape) => void) => [near(model), far(model)].forEach(change)
/** Dove comincia, in `index`, un triangolo sopra il metro: rovinarlo non cambia ciò che sta a terra (M23). */
const above = (shape: Shape): number => shape.index.findIndex((_, i) => i % 3 === 0 && [0, 1, 2].every((k) => shape.position[shape.index[i + k] * 3 + 1] > 1))

test('M12 e M14: metà dei ripiani di una gondola guarda dietro, e da lì si usa solo quella', () => {
  const gondola = table('arredi').find((r) => r.codice === '005') as Row, its = readFileSync(path.join(ROOT, 'public/models/furniture/005.glb'))
  const spoiled = (spoil: (model: Model) => void): string[] => { const model = readGlb(its); spoil(model); return checkFurniture(model, gondola, PAINTS).map(({ rule, text }) => `${rule} ${text}`) }
  assert.deepEqual(spoiled(() => {}), [])
  assert.deepEqual(spoiled((model) => { delete point(model, 'board_2_1').data.back }), ['M12 il bordo davanti di board_2_1 è 55.1 cm dentro il filo, dev\'essere fra 5 e 22'])
  assert.deepEqual(spoiled((model) => { point(model, 'board_1_1').data.back = true }), ['M12 il bordo davanti di board_1_1 è 55.1 cm dentro il filo, dev\'essere fra 5 e 22'])
  assert.deepEqual(spoiled((model) => { point(model, 'take_3').data.boards = [1] }), ['M14 da take_3 si usano i ripiani 1, per PA-124 2'])
  // guardando il dietro, il primo posto è a sinistra: nel verso del fronte sta a destra
  assert.deepEqual([1, 2, 3, 4].map((n) => { const [x, y, z] = point(readGlb(its), `staff_${n}`).at; return [x, y, z].map((v) => Math.round(v * 100) / 100 + 0) }), [[-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, -1], [-0.5, 0, -1]])
})

test('M12: negli scaffali del magazzino sta in piedi il collo più alto, e per largo due colli medi', () => {
  const rack = table('arredi').find((r) => r.codice === '118') as Row, its = readFileSync(path.join(ROOT, 'public/models/furniture/118.glb'))
  const spoiled = (spoil: (model: Model) => void): string[] => { const model = readGlb(its); spoil(model); return checkFurniture(model, rack, PAINTS).map(({ rule, text }) => `${rule} ${text}`) }
  const size = (model: Model, name: string) => point(model, name).data.size as number[]
  assert.deepEqual(spoiled(() => {}), [])
  // il collo grande è alto 38 cm; due medi, con 2 cm in mezzo, sono larghi 44 + 2 + 44
  assert.deepEqual(spoiled((model) => { size(model, 'board_1_1')[2] = 0.38; size(model, 'board_1_1')[0] = 0.9 }), [])
  assert.deepEqual(spoiled((model) => { size(model, 'board_1_1')[2] = 0.37 }), ['M12 board_1_1 ha 37 cm liberi sopra, ne servono 38 cm'])
  assert.deepEqual(spoiled((model) => { size(model, 'board_2_2')[0] = 0.88 }), ['M12 board_2_2 è largo 88 cm: due colli medi affiancati ne vogliono 90 cm'])
  // da qui i clienti non prendono niente
  assert.deepEqual(spoiled((model) => { model.points.push({ ...point(model, 'staff_1'), name: 'take_1' }) }), ['M14 i posti take sono 1, dovrebbero essere 0'])
})

test('M14: il frigo a una porta è la metà sinistra di quello a due, quindi si apre con lo stesso gesto', () => {
  const half = (code: string, middle: number) => {
    const { points } = readGlb(readFileSync(path.join(ROOT, `public/models/furniture/${code}.glb`))), door = points.find((p) => p.name === 'pivot_1')
    const boards = points.filter((p) => /^board_[1-5]_1$/.test(p.name)).map((p) => p.at[1]).sort((a, b) => b - a)
    return { boards, hinge: Math.round(((door?.at[0] ?? 0) - middle) * 1000), turns: door?.data.amount, opens: door?.data.boards }
  }
  const one = half('016', 0)
  assert.deepEqual(one, half('017', -0.5))
  assert.deepEqual([one.hinge, one.turns, one.opens], [-419, -95, [1, 2, 3, 4, 5]])
  // cinque ripiani uguali, dal più alto che un cliente raggiunge al fondo
  assert.deepEqual([one.boards.length, Math.round(one.boards[0] * 100), Math.round(one.boards[4] * 100)], [5, 150, 17])
})

test('M12 e M14: nel 118 un modulo sta sopra l’altro, nel 124 uno accanto all’altro, e ognuno ha la sua casella', () => {
  const plan = (code: string) => {
    const { points } = readGlb(readFileSync(path.join(ROOT, `public/models/furniture/${code}.glb`)))
    const boards = [1, 2].map((shelf) => points.filter((p) => p.name.startsWith(`board_${shelf}_`)).map((p) => p.at))
    return { side: boards.map(([[x]]) => Math.sign(Math.round(x * 100)) + 0), many: boards.map((at) => at.length), lowest: boards.map((at) => Math.min(...at.map(([, y]) => y))), from: points.filter((p) => p.name.startsWith('staff_')).map((p) => p.data.boards) }
  }
  const small = plan('118'), cold = plan('124')
  assert.deepEqual([small.side, small.many, small.from], [[0, 0], [2, 2], [[1, 2]]])
  assert.ok(small.lowest[0] > small.lowest[1] + 0.8)                                 // il modulo 1 è quello in alto
  assert.deepEqual([cold.side, cold.many, cold.from], [[-1, 1], [3, 3], [[1], [2]]])
  assert.equal(cold.lowest[0], cold.lowest[1])
})

test('sulle assi di una gondola un prodotto profondo 36 cm sta a grandezza vera', () => {
  const boards = readGlb(readFileSync(path.join(ROOT, 'public/models/furniture/005.glb'))).points.filter((p) => p.name.startsWith('board_'))
  assert.equal(boards.length, 8)
  assert.ok(boards.every((p) => (p.data.size as number[])[1] >= 0.36))
})

test('lo scaffale 001 passa tutte le regole', () => {
  assert.deepEqual(checkFurniture(good(), row, PAINTS), [])
})

test('M1: l’altezza del modello è quella del catalogo, con 5 cm di tolleranza', () => {
  const { low, high } = bounds(near(good()))
  assert.ok(Math.abs(high[1] - low[1] - 2.0) <= 0.05)
  assert.deepEqual(after(() => {}, { ...row, alto: '2.04' }), [])
  assert.deepEqual(after(() => {}, { ...row, alto: '2.06' }), ['M1'])
})

test('M2: il modello tocca il suo piano, con 3 mm di tolleranza', () => {
  const lift = (by: number) => (model: Model) => { both(model, (shape) => move(shape, 1, by)); for (const p of model.points) if (/^(board|price)/.test(p.name)) p.at = [p.at[0], p.at[1] + by, p.at[2]] }
  assert.deepEqual(after(lift(0.002)), [])
  assert.deepEqual(after(lift(0.004)), ['M2'])
})

test('M2 e M15: ciò che è dipinto sul piazzale sta fra 2 e 8 millimetri sopra il terreno, e pesa come una cosa piatta', () => {
  const parking = table('arredi').find((r) => r.codice === '260') as Row, painted = readFileSync(path.join(ROOT, 'public/models/furniture/260.glb'))
  const paint = (spoil: (model: Model) => void, of: Row = parking): string[] => {
    const model = readGlb(painted)
    spoil(model)
    return [...new Set(checkFurniture(model, of, PAINTS).map((problem) => problem.rule))].sort()
  }
  const at = (y: number) => (model: Model) => both(model, (shape) => { for (let i = 1; i < shape.position.length; i += 3) shape.position[i] = y })
  assert.deepEqual([0.0015, 0.0025, 0.0075, 0.0085].map((y) => paint(at(y))), [['M2'], [], [], ['M2']])
  // con lo spessore di un marciapiede non è più dipinto: deve appoggiare e avere le ombre
  assert.deepEqual(paint(at(0.005), { ...parking, alto: '0.1' }), ['M1', 'M10', 'M2'])
  const heavy = (triangles: number) => (model: Model) => { const shape = near(model); shape.index = Uint32Array.from({ length: triangles * 3 }, (_, i) => shape.index[i % 3]); shape.glass = new Uint8Array(triangles) }
  assert.equal(paint(heavy(300)).includes('M15'), false)
  assert.equal(paint(heavy(301)).includes('M15'), true)
})

test('M3 e M14: i posti dei clienti stanno davanti, al centro delle caselle, uno per casella', () => {
  assert.deepEqual(after((model) => { point(model, 'take_1').at = [0, 0, -1] }), ['M3'])
  assert.deepEqual(after((model) => { point(model, 'staff_1').at = [0.3, 0, 1] }), ['M14'])
  assert.deepEqual(after((model) => { point(model, 'take_1').data.boards = [] }), ['M14'])
  assert.deepEqual(after((model) => { model.points = model.points.filter((p) => p.name !== 'staff_1') }), ['M14'])
})

test('PA-124: da ogni casella si usano i ripiani della tabella', () => {
  const boards = (largo: number, ripiani: number, clienti: string) => places({ ...row, largo: String(largo), ripiani: String(ripiani), accesso_clienti: clienti }, clienti).map((p) => p.boards.join(' '))
  assert.deepEqual(boards(2, 10, 'fronte'), ['1 2 3 4 5', '6 7 8 9 10'])              // il frigo a due porte
  assert.deepEqual(boards(3, 1, 'fronte'), ['1', '1', '1'])                           // meno ripiani che caselle: da tutte
  assert.deepEqual(boards(1, 4, 'due-lati'), ['1 2', '3 4'])                          // una gondola: metà davanti, metà dietro
  assert.deepEqual(boards(2, 5, 'fronte'), ['1 2 3', '4 5'])                          // la vetrina 023
  assert.deepEqual(boards(3, 8, 'fronte'), ['1 2 3', '4 5', '6 7 8'])                 // il murale 041
  assert.deepEqual(boards(2, 4, 'tutti'), Array.from({ length: 8 }, () => '1 2 3 4').slice(0, 6)) // CO-47: da tutte le caselle accanto
})

test('M4: ad ante chiuse tutto sta dentro le caselle, con 1 mm di tolleranza', () => {
  assert.deepEqual(after((model) => both(model, (shape) => { shape.position[shape.index[above(shape)] * 3] = 0.506 })), ['M4'])
  assert.deepEqual(after(() => {}, { ...row, largo: '2' }).includes('M4'), true)
})

test('M5: una sola radice con il nome del codice, e dentro solo i nomi della tabella', () => {
  assert.deepEqual(after((model) => { model.roots = ['002'] }).includes('M5'), true)
  assert.deepEqual(after((model) => { model.roots.push('altro') }), ['M5'])
  for (const name of ['board.1.1', 'hook_1', 'board_1', 'near.001']) assert.deepEqual(after((model) => { model.names.push(name) }), ['M5'], name)
})

test('M6: due soli materiali, niente immagini, luci, telecamere o movimenti', () => {
  assert.deepEqual(after((model) => { model.materials.push('metal') }), ['M6'])
  for (const what of ['images', 'textures', 'lights', 'cameras', 'animations'] as const) assert.deepEqual(after((model) => { model.extra[what] = 1 }), ['M6'], what)
})

test('M7: al massimo 16 zone di colore, tutte usate', () => {
  const zone = { name: 'extra', start: '#4b565a', rough: 0.5, metal: 0, glow: 0 }
  assert.deepEqual(after((model) => { model.zones.push(zone) }), ['M7'])
  assert.deepEqual(after((model) => { near(model).data[0] = 9 }), ['M7'])
  assert.deepEqual(after((model) => { model.zones[4] = { ...model.zones[4], start: 'rosso' } }), ['M7'])
})

test('M8: si dipingono esattamente le parti colorabili del catalogo', () => {
  assert.deepEqual(after(() => {}, { ...row, parti_colorabili: 'struttura,ripiani' }), ['M8'])
  assert.deepEqual(after((model) => { model.zones[3] = { ...model.zones[3], paint: true } }), ['M8'])
})

test('M9: il metallo di una zona non supera 0,35', () => {
  assert.deepEqual(after((model) => { model.zones[0] = { ...model.zones[0], metal: 0.35 } }), [])
  assert.deepEqual(after((model) => { model.zones[0] = { ...model.zones[0], metal: 0.36 } }), ['M9'])
})

test('M10: le ombre ci sono, e una zona chiara non è quasi nera', () => {
  const shade = (of: (old: number) => number) => (model: Model) => both(model, (shape) => { for (let i = 2; i < shape.data.length; i += 4) shape.data[i] = of(shape.data[i]) })
  assert.deepEqual(after(shade(() => 1)), ['M10'])
  assert.deepEqual(after(shade((old) => old * 0.25)), ['M10'])
})

test('M11: una parte mobile ha il suo perno, e un perno muove qualcosa', () => {
  assert.deepEqual(after((model) => { near(model).data[1] = 1 }), ['M11'])
  assert.deepEqual(after((model) => { model.points.push({ name: 'pivot_1', at: [0, 0, 0], data: { kind: 'turn', amount: 95, boards: [1] } }) }), ['M11'])
  assert.deepEqual(after((model) => {
    model.points.push({ name: 'pivot_1', at: [0, 0, 0], data: { kind: 'rise', amount: 1, boards: [1] } })
    both(model, (shape) => { shape.data[1] = 1 })
  }), ['M11'])
})

test('M12: i ripiani sono quelli del catalogo, con sopra la luce che promette, dove arriva la mano', () => {
  assert.deepEqual(after(() => {}, { ...row, ripiani: '2' }).includes('M12'), true)
  assert.deepEqual(after(() => {}, { ...row, dati: 'luce=41' }), ['M12'])
  assert.deepEqual(after(() => {}, { ...row, dati: 'luce=40' }), [])
  // un'asse dichiarata dove non c'è, più libera di com'è, troppo in alto, o troppo indietro
  assert.deepEqual(after((model) => { const p = point(model, 'board_1_2'); p.at = [p.at[0], p.at[1] + 0.02, p.at[2]] }), ['M12'])
  assert.deepEqual(after((model) => { point(model, 'board_1_2').data.size = [0.94, 0.53, 0.45] }), ['M12'])
  assert.deepEqual(after((model) => { const p = point(model, 'board_1_2'); p.at = [p.at[0], p.at[1], p.at[2] - 0.05] }), ['M12'])
  assert.deepEqual(after((model) => { model.points = model.points.filter((p) => p.name !== 'price_1') }), ['M12'])
})

test('M15: i triangoli stanno sotto i limiti della tabella 3.3', () => {
  assert.ok(near(good()).glass.length <= 2400 && far(good()).glass.length <= 300)
  // tante copie una sull'altra: se ne accorge anche M22
  assert.deepEqual(after((model) => {
    const shape = near(model)
    const twice = Math.ceil(2401 / shape.glass.length)
    shape.index = Uint32Array.from(Array.from({ length: twice }, () => [...shape.index]).flat())
    shape.glass = new Uint8Array(shape.index.length / 3)
  }), ['M15', 'M22'])
})

test('M16: da vicino e da lontano la sagoma è la stessa, con 5 cm di tolleranza', () => {
  assert.deepEqual(after((model) => { const shape = far(model); for (let i = 1; i < shape.position.length; i += 3) if (shape.position[i] > 1.99) shape.position[i] -= 0.06 }), ['M16'])
})

test('M17: numeri validi, normali lunghe 1, nessun triangolo piatto', () => {
  assert.deepEqual(after((model) => { near(model).normal[0] = 3 }), ['M17'])
  assert.deepEqual(after((model) => { const shape = near(model), at = above(shape); shape.index[at + 1] = shape.index[at] }), ['M17'])
  assert.deepEqual(after((model) => { near(model).data[3] = Number.NaN }), ['M17'])
})

/** La stessa forma, con ogni triangolo per conto suo: se ne può cambiare uno senza toccare quelli accanto. */
function apart({ index, position, normal, data, uv, ...rest }: Shape): Shape {
  const each = (list: Float32Array, width: number) => Float32Array.from([...index].flatMap((i) => [...list.subarray(i * width, (i + 1) * width)]))
  return { ...rest, position: each(position, 3), normal: each(normal, 3), data: each(data, 4), uv: uv && each(uv, 2), index: Uint32Array.from(index, (_, i) => i) }
}

test('M18: ciò che è scritto su una confezione si legge dritto, davanti, sopra e dietro, e mai a specchio', () => {
  // si cambiano le coordinate delle facce scelte da `where`, e si guarda che cosa dice la regola
  const label = (form: string, where: (normal: readonly number[]) => boolean, turned: (u: number, v: number) => readonly [number, number]) => {
    const model = readGlb(readFileSync(path.join(ROOT, `public/models/shapes/${form}.glb`))), shape = apart(near(model)), zone = model.zones.findIndex(({ name }) => name === 'label')
    const uv = shape.uv as Float32Array, chosen = [...shape.index].filter((i) => {
      // da che parte guarda la faccia, non i suoi angoli: quelli sono sfumati verso le facce accanto
      const [a, b, c] = [0, 1, 2].map((k) => corner(shape, i - (i % 3) + k)), out = cross(minus(b, a), minus(c, a)), length = Math.hypot(...out)
      return shape.data[i * 4] === zone && where(out.map((x) => x / length))
    })
    assert.ok(chosen.length, form)
    for (const i of chosen) [uv[i * 2], uv[i * 2 + 1]] = turned(uv[i * 2], uv[i * 2 + 1])
    model.shapes.set('near', shape)
    return checkLabels(model).map(({ rule, text }) => `${rule} ${text}`)
  }
  const front = ([, , z]: readonly number[]) => z > 0.98, top = ([, y]: readonly number[]) => y > 0.98, back = ([, , z]: readonly number[]) => z < -0.98
  const same = (u: number, v: number) => [u, v] as const, over = (u: number, v: number) => [1 - u, 1 - v] as const, mirror = (u: number, v: number) => [1 - u, v] as const
  for (const [form, where] of [['shape-small-box', front], ['shape-small-box', top], ['shape-small-box', back], ['shape-square-bottle', front], ['shape-pasta-pack', top]] as const) {
    assert.deepEqual(label(form, where, same), [], form)
    assert.deepEqual(label(form, where, over), ["M18 near: l'etichetta è capovolta"], form)
    assert.deepEqual(label(form, where, mirror), ["M18 near: l'etichetta è a specchio"], form)
  }
})

test('M21: il modello è chiuso da ogni parte, dietro compreso', () => {
  // si toglie tutto ciò che guarda indietro: resta una scenografia
  assert.deepEqual(after((model) => {
    const shape = far(model)
    const kept: number[] = []
    for (let t = 0; t < shape.glass.length; t++) if (shape.normal[shape.index[t * 3] * 3 + 2] > -0.5) kept.push(...shape.index.subarray(t * 3, t * 3 + 3))
    shape.index = Uint32Array.from(kept)
    shape.glass = new Uint8Array(kept.length / 3)
  }), ['M21'])
})

test('M22: due facce che guardano dalla stessa parte non stanno mai una sull’altra', () => {
  // si accosta una copia della fascia al montante, spostandola di un decimo di millimetro
  const twice = (by: number) => (model: Model) => {
    const shape = near(model), edges = model.zones.findIndex((zone) => zone.name === 'edges'), count = shape.position.length / 3, faces: number[] = []
    for (let i = 0; i < shape.index.length; i += 3) if (shape.data[shape.index[i] * 4] === edges) faces.push(...[0, 1, 2].map((k) => shape.index[i + k] + count))
    const moved = Float32Array.from(shape.position, (x, i) => (i % 3 === 2 ? x + by : x))
    model.shapes.set('near', { ...shape, position: Float32Array.from([...shape.position, ...moved]), normal: Float32Array.from([...shape.normal, ...shape.normal]), data: Float32Array.from([...shape.data, ...shape.data]), index: Uint32Array.from([...shape.index, ...faces]), glass: Uint8Array.from([...shape.glass, ...new Uint8Array(faces.length / 3)]), uv: null })
  }
  assert.ok(after(twice(0.0001)).includes('M22'))
  assert.deepEqual(after(() => {}), [])
})

test('M22: su una faccia girata di 45 gradi due triangoli accostati non sono uno sull’altro', () => {
  // i due triangoli di un pannello quasi verticale: uno guarda un soffio più in avanti, l'altro un soffio più di lato
  const panel = [35.5, 7.2, 33.6, 48.5, 7.2, 20.61, 50, 50.4, 20, 35, 50.4, 35.01].map((x) => x / 1000)
  const found = (at: number[], index: number[]) => fightsIn([{ at, index, name: 'pannello', about: (v) => String(v) }]).length
  assert.equal(found(panel, [0, 1, 2, 0, 2, 3]), 0)
  assert.equal(found([...panel, ...panel.map((x, i) => (i % 3 === 1 ? x : x + 0.0001))], [0, 1, 2, 4, 5, 6]), 1)
})

test('M23: chi si usa solo da davanti ha il dietro sul filo della casella, dove comincia il muro', () => {
  const back = (by: number) => (model: Model) => { for (const shape of [near(model), far(model)]) for (let i = 2; i < shape.position.length; i += 3) if (shape.position[i] < -0.45) shape.position[i] += by }
  assert.ok(Math.abs(bounds(near(good())).low[2] - -0.5) < 0.003)
  assert.deepEqual(after(back(0.002)), [])
  assert.deepEqual(after(back(0.02)), ['M23'])
  assert.equal(after(back(0.02), { ...row, accesso_clienti: 'due-lati', accesso_addetti: 'due-lati' }).includes('M23'), false)
})

test('M23: anche i fianchi stanno sul filo, così fra due arredi vicini non si vede il muro', () => {
  const side = (sign: number, by: number) => (model: Model) => { for (const shape of [near(model), far(model)]) for (let i = 0; i < shape.position.length; i += 3) if (shape.position[i] * sign > 0.4) shape.position[i] -= sign * by }
  assert.deepEqual(after(side(1, 0.0015)), [])                      // i montanti dietro stanno già 1,2 mm dentro il filo
  for (const sign of [-1, 1]) assert.deepEqual(after(side(sign, 0.013)).filter((rule) => rule === 'M23'), ['M23'])
  // le gondole si mettono in fila come gli scaffali; una cassa si usa da due parti, sta da sola e può essere più stretta
  assert.equal(after(side(1, 0.013), { ...row, accesso_clienti: 'due-lati', accesso_addetti: 'due-lati' }).includes('M23'), true)
  assert.equal(after(side(1, 0.013), { ...row, accesso_clienti: 'fronte', accesso_addetti: 'retro' }).includes('M23'), false)
})

test('M23: anche a terra i fianchi arrivano al filo, così in basso non si vede il pavimento', () => {
  // solo lo zoccolo, più stretto da ogni parte: il resto dello scaffale continua a riempire la sua casella
  const plinth = (by: number, shapes: (model: Model) => Shape[]) => (model: Model) => {
    const foot = model.zones.findIndex((zone) => zone.name === 'foot')
    for (const shape of shapes(model)) for (let i = 0; i < shape.position.length / 3; i++) if (shape.data[i * 4] === foot) shape.position[i * 3] -= Math.sign(shape.position[i * 3]) * by
  }
  const all = (model: Model) => [near(model), far(model)]
  assert.equal(after(plinth(0.0015, all)).includes('M23'), false)
  for (const shapes of [all, (model: Model) => [near(model)], (model: Model) => [far(model)]]) assert.ok(after(plinth(0.015, shapes)).includes('M23'))
  assert.equal(after(plinth(0.015, all), { ...row, accesso_clienti: 'fronte', accesso_addetti: 'retro' }).includes('M23'), false)
})

test('M22: chi cerca le facce una sull’altra non se ne perde una fra due scomparti, e la conta una volta', () => {
  const square = (high: number) => [0, high, 0, 1, high, 0, 1, high, 1, 0, high, 1]
  const pairs = (first: number, second: number) => fightsIn([{ at: [...square(first), ...square(second)], index: [0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6], name: 'due quadrati', about: (v) => (v < 4 ? 'sotto' : 'sopra') }])
  const area = (found: ReturnType<typeof pairs>) => Math.round(found.reduce((sum, one) => sum + one.area, 0) * 1000) / 1000
  assert.equal(area(pairs(0.1, 0.1003)), 1)
  assert.equal(area(pairs(0.0049, 0.0052)), 1)                             // a cavallo di due scomparti da un centimetro
  assert.equal(area(pairs(0.1, 0.1005)), 0)
})

test('M24: la testa sta sotto i capelli, da vicino e da lontano, e i capelli seguono solo lei', () => {
  const people = () => readGlb(readFileSync(path.join(ROOT, 'public/models/people.glb')))
  for (const detail of ['near', 'far']) {
    const model = people(), body = model.shapes.get(`body_${detail}`) as Shape, cuts = [...model.shapes].filter(([name]) => name.startsWith('hair_') && name.endsWith(detail))
    assert.ok(cuts.length)
    for (const [name, hair] of cuts) {
      assert.deepEqual(checkHair(body, hair), [], name)
      // una testa appena più grande, o i capelli tirati indietro: la pelle spunta
      const middle = 1.39, wide = (by: number): Shape => ({ ...body, position: Float32Array.from(body.position, (x, i) => (i % 3 === 1 ? middle + (x - middle) * by : x * by)) })
      assert.deepEqual(checkHair(wide(1.2), hair).map(({ rule }) => rule), ['M24'], `${name}, testa grande`)
      assert.deepEqual(checkHair(body, { ...hair, position: Float32Array.from(hair.position, (x, i) => (i % 3 === 1 ? x - 0.05 : x)) }).map(({ rule }) => rule), ['M24'], `${name}, capelli bassi`)
      assert.deepEqual(checkHair(body, { ...hair, bones: hair.bones?.map((bone, i) => (i ? bone : 'chest')) }).map(({ rule }) => rule), ['M24'], `${name}, un punto segue il petto`)
    }
  }
})

const people = readGlb(readFileSync(path.join(ROOT, 'public/models/people.glb'))), motions = written as unknown as Record<string, Motion>
/** Che cosa dice M25 di un movimento, dopo averlo rovinato: le parole che bastano a riconoscere ogni difetto. */
function gesture(name: string, spoil: { take?: (take: Take) => Take; motion?: Partial<Motion> } = {}): string[] {
  const take = people.takes.find((one) => one.name === name) as Take
  return checkTake(people, spoil.take?.(take) ?? take, { ...motions[name], ...spoil.motion }).map(({ rule, text }) => {
    assert.equal(rule, 'M25')
    return /la mano|al contatto|l'anta|la posa|scivola|pavimento|dura/.exec(text)?.[0] ?? text
  })
}
/** Lo stesso movimento, fatto in un altro tempo. */
const paced = (by: number) => (take: Take): Take => {
  const slower = (tracks: Map<string, Track>) => new Map([...tracks].map(([bone, { times, values }]) => [bone, { times: times.map((t) => t * by), values }]))
  return { ...take, seconds: take.seconds * by, at: slower(take.at), turn: slower(take.turn) }
}
/** Lo stesso movimento, con un osso più in alto o più in basso. */
const raised = (bone: string, by: number) => (take: Take): Take => {
  const track = take.at.get(bone) as Track
  return { ...take, at: new Map(take.at).set(bone, { ...track, values: track.values.map((x, i) => (i % 3 === 1 ? x + by : x)) }) }
}

test('M25: tutti i movimenti di people.glb passano, e chi prende dietro un’anta non muove mai la mano a più di 2,5 metri al secondo', () => {
  assert.deepEqual(checkMotions(people, motions), [])
  for (const name of ['door_left_low', 'door_left_mid', 'door_left_high', 'door_right_low', 'door_right_mid', 'door_right_high']) {
    const { seconds, door = [0, 0, 0, 0] } = motions[name]
    assert.equal(seconds, 3)
    assert.ok((door[1] - door[0]) * seconds >= 0.65 && (door[3] - door[2]) * seconds >= 0.65, name)
    // lo stesso gesto in 2,2 secondi, com'era prima: le mani corrono, e l'anta sbatte
    assert.deepEqual([...new Set(gesture(name, { take: paced(2.2 / 3), motion: { seconds: 2.2 } }))], ['la mano', "l'anta"], name)
  }
  assert.deepEqual([...new Set(gesture('take_mid', { take: paced(0.5), motion: { seconds: 0.7 } }))], ['la mano'])
})

test('M25: durata, contatto, parte che si ripete e piedi sono quelli scritti in motions.json', () => {
  assert.deepEqual(gesture('take_mid', { motion: { height: 0.95 + 0.019 } }), [])
  assert.deepEqual(gesture('take_mid', { motion: { height: 0.95 + 0.021 } }), ['al contatto'])
  assert.deepEqual(gesture('take_low', { motion: { touch: 0.2 } }), ['al contatto'])
  assert.deepEqual(gesture('door_left_mid', { motion: { repeat: [0.3, 0.722] } }), ['la posa'])
  assert.deepEqual(gesture('take_mid', { motion: { seconds: 1.5 } }).at(0), 'dura')
  assert.deepEqual(gesture('idle', { take: raised('hips', -0.02) }), ['pavimento', 'pavimento'])
  // un ciclo del passo fa un metro e mezzo: con una strada diversa i piedi scivolano
  assert.deepEqual(gesture('walk', { motion: { stride: 1.2 } }), ['scivola', 'scivola'])
  assert.deepEqual(checkMotions(people, {}).length, people.takes.length)
})

test('M26: una tinta forte che si vede da vicino resta anche da lontano', () => {
  const building = readGlb(readFileSync(path.join(ROOT, 'public/models/building.glb')))
  const without = (shape: Shape, zone: string): Shape => {
    const which = building.zones.findIndex(({ name }) => name === zone)
    return { ...shape, index: Uint32Array.from([...shape.index].filter((_, i, all) => shape.data[all[i - (i % 3)] * 4] !== which)) }
  }
  const leaf = (detail: string) => building.shapes.get(`door-leaf_${detail}`) as Shape
  assert.deepEqual(checkColours(building, leaf('near'), leaf('far')), [])
  for (const zone of ['handle', 'out_band', 'in_band']) assert.deepEqual(checkColours(building, leaf('near'), without(leaf('far'), zone)).map(({ rule, text }) => [rule, text.includes(zone)]), [['M26', true]], zone)
  // il telaio è grigio: se cambia non è una tinta forte
  assert.deepEqual(checkColours(building, leaf('near'), without(leaf('far'), 'frame')), [])
})

test('models:check: una fase scritta male, o una parola in più, ferma il controllo invece di dire che è tutto a posto', () => {
  assert.deepEqual(asked([], 5), { phase: null, all: false })
  assert.deepEqual(asked(['--phase', '1'], 5), { phase: 1, all: false })
  assert.deepEqual(asked(['--phase', '1', '--all'], 5), { phase: 1, all: true })
  assert.deepEqual(asked(['--all', '--phase', '5'], 5), { phase: 5, all: true })
  for (const words of ['--phase', '--phase uno', '--phase 0', '--phase 1.5', '--phase -1', '--phase --all', '--all', '--all --phase', '--phase 6', '--fase 1', '--phase 1 --al', 'pippo', '1']) {
    assert.equal(typeof asked(words.split(' '), 5), 'string', words)
  }
})
