// Il contorno di ciò che si indica e di ciò che è scelto (docs/tecnica/negozio-3d.md, 6.3; AS-101): quanto è spesso, di che forma è, quando si
// rifà. Il negozio è quello finto con i modelli veri; quanto è spesso davvero, sullo schermo, lo misura `outline.game.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three'
import type { Thing } from '../../src/shared/world'
import type { Around, Subject } from '../../src/world/outline'
import { Outline, shiftsFor, subjectOf } from '../../src/world/outline'
import { lot } from '../../src/shared/basics'
import { TRUCK_WAY } from '../../src/catalog'
import { ACTION, TRUCK } from '../../src/shared/frame'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { MOST } from '../../src/world/people'
import { Playback } from '../../src/world/playback'
import { shapeOf } from '../../src/world/shaper'
import type { SignSpot } from '../../src/world/shop-sign'
import { LEVELS } from '../../src/world/quality'
import { Truck } from '../../src/world/truck'
import { diskModels } from './disk'
import { runningShop } from './running'
import { blockOf, frame, segment, snapshot } from './shop'

const shop = await runningShop(20), { play, furniture, goods, cast } = shop
const around: Around = { play, furniture, goods, cast, parcels: { boxesOf: () => null }, truck: { figure: () => null }, front: { sign: { shape: null, spots: [] } } }
const subject = (thing: Thing, more: Partial<Around> = {}, floor = 0, near = true): Subject | null => subjectOf(thing, { ...around, ...more }, floor, near)
const geometryOf = (one: Subject | null): InstancedBufferGeometry => one?.shape() ?? assert.fail('non c’è niente da contornare')
/** Quanto spazio prende una forma, in metri nel negozio. */
function spaceOf(geometry: InstancedBufferGeometry): { min: number[]; max: number[] } {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox ?? assert.fail()
  return { min: min.toArray().map((value) => Number(value.toFixed(2))), max: max.toArray().map((value) => Number(value.toFixed(2))) }
}
/** L'arredo di quel tipo con quel numero, come lo indica il mouse. */
const piece = (model: string, number = 1): { furniture: number } => ({ furniture: [...play.shop.furniture.values()].find(({ now }) => now.model === model && now.number === number)?.now.id ?? assert.fail(`manca ${model} ${number}`) })
const view = { floor: 0, near: true, width: 1280, height: 800 }

test('AS-101: la riga chiara è spessa un punto e mezzo su ciò che si indica e tre su ciò che è scelto, con fuori un filo scuro di uno', () => {
  for (const wide of [1.5, 3]) {
    const shifts = shiftsFor(wide), firstDark = shifts.findIndex(({ dark }) => dark)
    assert.ok(firstDark > 0 && shifts.slice(firstDark).every(({ dark }) => dark), 'le copie chiare vanno per prime: quelle scure devono restare solo fuori')
    // quanto si arriva lontano in ogni direzione: da nessuna parte la riga si assottiglia di più di un decimo
    for (let angle = 0; angle < 360; angle++) {
      const reach = (dark: boolean): number => Math.max(...shifts.filter((one) => one.dark === dark).map(({ x, y }) => x * Math.cos((angle * Math.PI) / 180) + y * Math.sin((angle * Math.PI) / 180)))
      assert.ok(reach(false) > wide * 0.9 && reach(false) < wide + 1e-6, `a ${angle} gradi la riga da ${wide} punti è di ${reach(false)}`)
      assert.ok(reach(true) - reach(false) > 0.85 && reach(true) < wide + 1 + 1e-6, `a ${angle} gradi il filo scuro è di ${reach(true) - reach(false)}`)
    }
    // da una copia all'altra non si salta mai di più di un punto e mezzo: fra due copie di una cosa sottile non resta un vuoto
    const steps = [0, ...new Set(shifts.map(({ x, y }) => Number(Math.hypot(x, y).toFixed(3))))].sort((a, b) => a - b)
    assert.ok(steps.every((step, i) => !i || step - steps[i - 1] <= 1.5), `salti di ${steps.join(', ')} punti`)
  }
})

test('AS-101: il contorno di un arredo aperto comprende la sua merce, tutta e niente di più; quello di un frigo no, perché sta dietro i vetri', () => {
  let looked = 0
  for (const { slot, now } of play.shop.furniture.values()) {
    const kept = furniture.get(slot)
    if (!kept?.model.boards.length || now.model === 'checkout-compact') continue
    const volumes = goods.volumesOn(slot, kept.model)
    // ogni pezzo disegnato sta in uno degli spazi
    const cos = Math.cos(kept.at.turn), sin = Math.sin(kept.at.turn)
    for (let shelf = 1; shelf <= now.shelves.length; shelf++) for (let units = 1; units <= shop.seen(slot, shelf); units++) {
      const spot = goods.spotOf(slot, shelf, units)
      if (!spot) continue
      const dx = spot.x - kept.at.x, dz = spot.z - kept.at.z, x = dx * cos - dz * sin, z = dx * sin + dz * cos
      const holds = volumes.some(({ at: [cx, y, cz], size: [w, h, d] }) => Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2 && spot.y > y - 0.01 && spot.y < y + h)
      assert.ok(holds, `${now.model} ${now.number}, ripiano ${shelf}: il pezzo ${units} resta fuori`)
      looked++
    }
    // e non sporgono dall'asse su cui stanno
    for (const { at: [x, y, z], size: [w, h, d] } of volumes) {
      const board = kept.model.boards.find((one) => Math.abs(one.y - y) < 0.001 && Math.abs(one.x - x) < one.width / 2 && Math.abs(one.z - z) < one.depth / 2) ?? assert.fail('uno spazio senza la sua asse')
      assert.ok(h <= board.clear + 0.001 && Math.abs(x - board.x) + w / 2 <= board.width / 2 + 0.03 && Math.abs(z - board.z) + d / 2 <= board.depth / 2 + 0.03, `${now.model}: la merce esce dal suo ripiano`)
    }
  }
  assert.ok(looked > 500, `solo ${looked} pezzi guardati`)
  // la gondola 2 ha i pacchi di zucchero più alti della sua cima, sul retro: senza la merce la riga ci passerebbe davanti
  const bare = { shownOn: () => '', volumesOn: () => [] }, gondola = piece('gondola-small', 2), fridge = piece('fridge-double-door')
  const triangles = (thing: Thing, more: Partial<Around> = {}, near = true): number => (geometryOf(subject(thing, more, 0, near)).index?.count ?? 0) / 3
  assert.ok(triangles(gondola) > triangles(gondola, { goods: bare }))
  assert.equal(triangles(fridge), triangles(fridge, { goods: bare }))
  // da lontano la forma è quella semplice, la stessa che si disegna
  assert.ok(triangles(fridge, {}, false) < triangles(fridge) / 2)
})

test('AS-101: di un posto auto si contorna il posto, dello scarico tutte le caselle, di un pacco le scatole', () => {
  // i posti auto sono larghi tre caselle e profondi cinque: le strisce no
  assert.deepEqual(spaceOf(geometryOf(subject(piece('parking-space', 2)))), { min: [52, 0.01, 79], max: [55, 0.01, 84] })
  const dock = lot(17, 9), end = lot(19, 10)
  assert.deepEqual(spaceOf(geometryOf(subject({ dock: true }))), { min: [dock.col - 1, 0.01, dock.row - 1], max: [end.col, 0.01, end.row] })
  assert.equal(geometryOf(subject({ dock: true })).index?.count, 6 * 2 * 3, 'lo scarico di partenza ha sei caselle')
  const box = furniture.get(2)?.model ?? assert.fail(), spots = [{ x: 60, z: 70, turn: 0, wide: 1 }, { x: 61, z: 70, turn: 0, wide: 0.5 }], { min, max } = spaceOf(geometryOf(subject(piece('wall-shelf-small'), { parcels: { boxesOf: () => ({ model: box, spots }) } })))
  // la seconda scatola è stretta della metà
  assert.deepEqual([min[0], max[0]], [59.5, 61.25])
})

test('AS-101: una persona ha il contorno di tutto ciò che indossa, e la forma la segue da sola', () => {
  const model = [...play.shop.people.values()].find(({ person }) => person.kind === 'customer')?.person.id ?? assert.fail('nel negozio non c’è nessuno')
  cast.update(0, true)
  for (const thing of [{ person: model }, { owner: true }] as const) for (const near of [true, false]) {
    const one = subject(thing, {}, 0, near), geometry = geometryOf(one), who = 'owner' in thing ? play.shop.owner()?.who : play.shop.personById(model)?.who, row = play.rows.get(who ?? -1)
    assert.equal(one?.kind, 'people')
    // corpo, capelli, maglia, pantaloni e scarpe: cinque pezzi, uno dopo l'altro, tutti della stessa persona
    const pieces = cast.group.children.filter((mesh) => ((mesh as Mesh).geometry as InstancedBufferGeometry).instanceCount > 0 && mesh.name) as Mesh[]
    // di ogni pezzo contano solo i posti occupati: in quelli vuoti resta scritto 0, che è anche il numero di una persona
    const worn = ({ geometry }: Mesh): number[] => Array.from({ length: (geometry as InstancedBufferGeometry).instanceCount }, (_, i) => geometry.attributes.aWho.array[i])
    // il cestino e il carrello hanno una riga loro, perché non seguono il corpo (7.5)
    const mine = [row ?? -1, (row ?? -1) + MOST], its = new Set(pieces.filter((mesh) => worn(mesh).some((one) => mine.includes(one))).map(({ name }) => name))
    assert.ok(its.size >= 5, `solo ${its.size} pezzi`)
    const count = [...its].reduce((sum, name) => sum + (pieces.filter((mesh) => mesh.name === name)[near ? 0 : 1].geometry.attributes.position.count), 0)
    assert.equal(geometry.attributes.position.count, count)
    assert.ok([...geometry.attributes.aWho.array].every((value) => mine.includes(value)))
    assert.ok(Math.max(...(geometry.index?.array ?? [])) === count - 1)
  }
})

test('AS-101: non si contorna ciò che non c’è più, che sta su un altro piano, o che non ha una forma', () => {
  for (const thing of [{ furniture: 9999 }, { person: 9999 }, { cell: lot(5, 5) }, { sign: true }] as const) assert.equal(subject(thing), null)
  for (const thing of [piece('gondola-small'), { owner: true }] as const) assert.equal(subject(thing, {}, 1), null)
  assert.equal(subject({ owner: true }, { cast: null }), null)
})

/** Le righe che si vedono: di ognuna il segno e le copie, con la loro forma, e quanto arrivano lontano quelle chiare e quelle scure. */
function lines(outline: Outline): { bit: number; count: number; geometry: InstancedBufferGeometry; wide: number[]; people: boolean }[] {
  const seen = outline.group.children.filter(({ visible }) => visible) as Mesh<InstancedBufferGeometry, ShaderMaterial>[]
  return seen.filter(({ material }) => !material.colorWrite).map((mark) => {
    const copies = seen.find(({ material, geometry }) => material.colorWrite && geometry === mark.geometry) ?? assert.fail('il segno non ha la sua riga')
    // il segno sta sotto: prima si dice dov'è la cosa, poi si disegna ciò che ne esce
    assert.ok(copies.renderOrder > mark.renderOrder && copies.material.stencilRef === mark.material.stencilRef)
    for (const { material } of [mark, copies]) assert.ok(material.stencilWriteMask === material.stencilRef && material.stencilFuncMask === material.stencilRef, 'una riga cancella i segni di un’altra')
    copies.onBeforeRender(null as unknown as WebGLRenderer, null as unknown as Scene, null as never, copies.geometry, copies.material, null as never)
    const { uShifts, uWho } = copies.material.uniforms, shifts = uShifts.value as Vector3[], { instanceCount } = copies.geometry
    // la scheda grafica ne legge tante quante sono le copie
    assert.ok(shifts.length >= instanceCount)
    const reach = (dark: number): number => Math.max(...shifts.slice(0, instanceCount).filter(({ z }) => z === dark).map(({ x, y }) => Number(Math.hypot(x, y).toFixed(6))))
    return { bit: mark.material.stencilRef, count: instanceCount, geometry: mark.geometry, wide: [reach(0), reach(1)], people: !!uWho }
  })
}

test('SC-35: si accende ciò che si indica; ciò che è scelto resta acceso più forte, e se il mouse ci torna sopra non si accende due volte', () => {
  const outline = new Outline(furniture.recipe, cast.recipe, null), gondola = piece('gondola-small'), fridge = piece('fridge-double-door')
  const show = (over: Thing | null, selected: Thing | null, more: Partial<typeof view> = {}): ReturnType<typeof lines> => { outline.update({ over, selected }, around, { ...view, ...more }); return lines(outline) }
  assert.deepEqual(show(null, null), [])
  const [thin] = show({ ...gondola, shelf: 1 }, null)
  assert.deepEqual([outline.group.children.filter(({ visible }) => visible).length, thin.count, thin.wide], [2, 16, [1.5, 2.5]])
  // passando da un ripiano all'altro la forma è la stessa: non si rifà
  assert.equal(show({ ...gondola, shelf: 2 }, null)[0].geometry, thin.geometry)
  const [thick, ...others] = show({ ...gondola, shelf: 2 }, { ...gondola, shelf: 1 })
  assert.deepEqual([others.length, thick.count, thick.wide], [0, 24, [3, 4]])
  const both = show(fridge, gondola)
  assert.equal(both.length, 2)
  // le sagome usano il primo bit, e le due righe uno a testa
  assert.equal(new Set([1, ...both.map(({ bit }) => bit)]).size, 3)
  // ognuno con la ricetta di chi lo disegna: una persona cammina, un frigo no
  assert.deepEqual(show({ owner: true }, fridge).map(({ people }) => people).sort(), [false, true])
  // da lontano cambia la forma, e su un altro piano non si vede niente
  const from = show(null, fridge)[0].geometry
  assert.notEqual(show(null, fridge, { near: false })[0].geometry, from)
  assert.deepEqual(show(gondola, fridge, { floor: 1 }), [])
  assert.deepEqual(show(null, null), [])
  outline.dispose()
})

test('SC-36: ciò che è scelto resta acceso anche se si muove; quando la merce cala la sua riga la segue', () => {
  const outline = new Outline(furniture.recipe, cast.recipe, null), customer = [...play.shop.people.values()].find(({ person }) => person.kind === 'customer')?.person.id ?? assert.fail()
  outline.update({ over: null, selected: { person: customer } }, around, view)
  const [{ geometry }] = lines(outline), slots = [...play.shop.furniture.values()].filter(({ now }) => now.shelves.length && !['fridge-double-door', 'checkout-compact'].includes(now.model))
  shop.run(1, () => { outline.update({ over: null, selected: { person: customer } }, around, view); assert.equal(lines(outline)[0]?.geometry, geometry) })
  // in quaranta secondi da qualche scaffale si prende qualcosa: solo di quelli la riga cambia forma
  const stateOf = () => slots.map(({ slot, now }) => ({ seen: now.shelves.map((_, i) => shop.seen(slot, i + 1)).join(), same: subject({ furniture: now.id })?.same ?? assert.fail() })), before = stateOf()
  shop.run(40)
  const after = stateOf(), touched = slots.map((_, i) => after[i].seen !== before[i].seen)
  assert.ok(touched.includes(true) && touched.includes(false), 'per provarlo qualcuno deve prendere qualcosa, ma non ovunque')
  touched.forEach((sold, i) => { assert.equal(after[i].same.every((one, k) => one === before[i].same[k]), !sold, `${slots[i].now.model} ${slots[i].now.number}: i pezzi erano ${before[i].seen} e sono ${after[i].seen}`) })
  outline.dispose()
})

test('SC-36, AS-101: il camion scelto resta acceso mentre si muove: la riga sta dove sta lui, con le stesse ruote e le stesse porte, e non rifà la sua forma', async () => {
  const library = new Library(diskModels(), (key) => { assert.fail(`manca ${key}`) })
  await library.want({ vehicles: true })
  const palette = new Palette(), truck = new Truck(library.vehicles, palette, new Wardrobe(LEVELS.medium, palette)), [{ from, to, lasts }] = TRUCK_WAY.comes
  const road = new Playback(snapshot({ now: 0, ...blockOf([segment(TRUCK, { action: ACTION.drive, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start: 0, end: lasts / 1000 })]) }))
  const outline = new Outline(furniture.recipe, cast.recipe, truck.recipe), chosen = { over: null, selected: { truck: true } } as const
  const drawn = (): Mesh<InstancedBufferGeometry, ShaderMaterial>[] => outline.group.children.filter(({ visible }) => visible) as Mesh<InstancedBufferGeometry, ShaderMaterial>[]
  outline.update(chosen, { ...around, truck }, view)
  assert.deepEqual(drawn(), [], 'non c’è ancora')
  const shapes = new Set<InstancedBufferGeometry>(), places = new Set<number>()
  for (let i = 1; i <= 20; i++) {
    assert.ok(road.receive(frame(i + 1, i * 100)))
    for (let k = 0; k < 6; k++) road.tick(1 / 60)
    truck.update(road, true)
    outline.update(chosen, { ...around, truck }, view)
    const [mark, copies] = drawn(), at = truck.now ?? assert.fail()
    for (const mesh of [mark, copies]) assert.deepEqual([mesh.matrix.elements[12], mesh.matrix.elements[14], mesh.material.uniforms.uTurns], [at.x, at.z, truck.recipe?.uniforms.uTurns])
    shapes.add(copies.geometry)
    places.add(at.x)
  }
  assert.ok(shapes.size === 1 && places.size > 15, `${shapes.size} forme in ${places.size} posti`)
  // da lontano ha la forma lontana; su un altro piano, o se è andato via, non si vede
  outline.update(chosen, { ...around, truck }, { ...view, near: false })
  assert.ok(!shapes.has(drawn()[0].geometry))
  outline.update(chosen, { ...around, truck }, { ...view, floor: 1 })
  assert.deepEqual(drawn(), [])
  outline.dispose()
  truck.dispose()
})

test('AS-101, SC-64: l’insegna scelta ha il contorno su ogni ingresso, grande quanto la si vede, e la segue quando il muro si abbassa', () => {
  const shape = shapeOf([{ at: [0, 0, 0], size: [3, 0.8, 0.1], zone: 0 }]), sign = (spots: readonly SignSpot[]): Subject | null => subject({ sign: true }, { front: { sign: { shape, spots } } })
  const south = { x: 60, y: 2.2, z: 77.2, turn: 0, size: 1 }, east = { x: 72.225, y: 0.1, z: 70, turn: Math.PI / 2, size: 0.5 }, spots = [south, east], one = sign(spots)
  assert.deepEqual(spaceOf(geometryOf(sign([south]))), { min: [58.5, 2.2, 77.15], max: [61.5, 3, 77.25] })
  assert.deepEqual(spaceOf(geometryOf(sign([east]))), { min: [72.2, 0.1, 69.25], max: [72.25, 0.5, 70.75] })
  assert.deepEqual(spaceOf(geometryOf(one)), { min: [58.5, 0.1, 69.25], max: [72.25, 3, 77.25] })
  // finché sta ferma la forma non si rifà
  assert.deepEqual([one?.same, sign(spots)?.same], [[shape, spots], [shape, spots]])
  assert.equal(sign([{ ...south, size: 0 }]), null)
})

test('AS-101: a ogni qualità la riga è la stessa', () => {
  // le qualità cambiano quanti punti veri ci sono in un punto della pagina, non quanto è spessa una riga
  assert.deepEqual(Object.values(LEVELS).map(({ density }) => density), [2, 1.5, 1])
  const outline = new Outline(furniture.recipe, null, null)
  outline.update({ over: piece('gondola-small'), selected: null }, around, { ...view, width: 1920, height: 1080 })
  const copies = outline.group.children.find(({ visible, renderOrder }) => visible && renderOrder % 2) as Mesh<InstancedBufferGeometry, ShaderMaterial>
  assert.deepEqual((copies.material.uniforms.uSize.value as { toArray: () => number[] }).toArray(), [1920, 1080])
  outline.dispose()
})
