import assert from 'node:assert/strict'
import test from 'node:test'
import { cellNumber, lot, type Cell } from '@/shared/basics'
import type { Change, PersonLook } from '@/shared/frame'
import { ACTION, TRUCK } from '@/shared/frame'
import { Playback } from '../../src/world/playback'
import { blockOf, frame, furniture, segment, snapshot, startStructure } from './shop'

const person = (id: number, kind: PersonLook['kind'] = 'customer'): PersonLook => ({ id, kind, look: 1, wardrobe: 1, companions: 0 })
const shown = (who: number, id: number) => ({ who, person: person(id), holds: null, face: 'calm' as const, hurry: false })
/** Manda un messaggio ogni decimo di secondo e ne mostra sei fotogrammi. */
function play(view: Playback, from: number, messages: readonly (readonly [segments: Parameters<typeof frame>[2], changes: readonly Change[]])[]): Change[] {
  const seen: Change[] = []
  messages.forEach(([segments, changes], i) => {
    assert.equal(view.receive(frame(view.step + 1, from + (i + 1) * 100, segments, changes)), true)
    for (let j = 0; j < 6; j++) view.tick(1 / 60, (change) => seen.push(change))
  })
  return seen
}
/** Una strada come la mandano le regole: i numeri delle sue caselle. */
const road = (...cells: readonly Cell[]): Uint16Array => Uint16Array.from(cells, cellNumber)
const quiet = (count: number): [[], []][] => Array.from({ length: count }, () => [[], []])

test('formati, 4: una novità si vede quando la vista arriva al suo istante, non prima', () => {
  const view = new Playback(snapshot({ balance: 100 }))
  // detta con mezzo secondo di anticipo
  play(view, 480_000, [[[], [{ at: 480_600, is: 'balance', now: 250 }]], ...quiet(4)])
  assert.ok(view.clock.time < 480.6)
  assert.equal(view.shop.balance, 100)
  // le regole ci sono già arrivate, la vista no: sta due decimi di secondo indietro
  play(view, 480_500, quiet(2))
  assert.ok(view.clock.rules > 480.6 && view.clock.time < 480.6)
  assert.equal(view.shop.balance, 100)
  play(view, 480_700, quiet(3))
  assert.ok(view.clock.time >= 480.6)
  assert.equal(view.shop.balance, 250)
})

test('CO-124: in pausa chi è sotto l’arredo che si posa si vede subito nella casella nuova, in piedi e girato di là', () => {
  const view = new Playback(snapshot({ people: [shown(1, 101)], ...blockOf([segment(1, { fromX: 53.5, fromZ: 71.5, toX: 53.5, toZ: 72.5 })]) }))
  play(view, 480_000, quiet(5))
  const moved = segment(1, { action: ACTION.walk, atOnce: true, fromX: 53.5, fromZ: 71.5, toX: 52.5, toZ: 71.5, end: 0.33 })
  // il gioco si ferma, e la vista ha ancora due decimi di secondo da mostrare quando arriva il tratto
  assert.equal(view.receive(frame(view.step + 1, 480_500, [], [], { paused: true })), true)
  view.receive(frame(view.step + 1, 480_500, [moved], [], { paused: true }))
  assert.ok(!view.clock.still)
  for (let i = 0; i < 30; i++) view.tick(1 / 60)
  assert.ok(view.clock.still)
  const row = view.rows.get(1) ?? -1, { motion } = view
  assert.deepEqual([motion.x[row], motion.z[row], motion.yaw[row]], [52.5, 71.5, -Math.PI / 2])
})

test('formati, 5: lo stato di prima, più le novità, dà lo stato di dopo', () => {
  const shelves = [{ product: 'spaghetti', units: 12 }, { product: null, units: 0 }]
  const view = new Playback(snapshot({
    furniture: [
      { slot: 1, now: furniture(11, 'gondola-small', 1, [5, 5, 2], { shelves }), icon: null },
      { slot: 2, now: furniture(12, 'checkout-compact', 1, [9, 9, 1], { line: 0 }), icon: null },
      { slot: 3, now: furniture(13, 'wall-shelf-small', 1, [2, 2, 2]), icon: null },
    ],
    people: [shown(1, 101), shown(2, 102)], ...blockOf([segment(1), segment(2)]), prices: { spaghetti: 130 },
  }))
  const at = 480_000, structure = { ...startStructure(), lots: [0, 3] }
  play(view, at, [[[segment(3, { fromX: 60, fromZ: 80, toX: 60, toZ: 81 })], [
    { at, is: 'shelf', furniture: 1, shelf: 1, product: 'spaghetti', units: 11, label: null },
    { at, is: 'shelf', furniture: 1, shelf: 2, product: 'rice', units: 5, label: 'flour' },
    { at, is: 'icon', furniture: 1, icon: 'empty', shelf: 2 },
    { at, is: 'line', checkout: 2, people: 4 },
    { at, is: 'furniture', slot: 3, now: null },
    { at, is: 'furniture', slot: 4, now: furniture(14, 'wall-shelf-small', 2, [3, 2, 2]) },
    { at, is: 'leave', who: 1 },
    { at, is: 'enter', who: 3, person: person(103) },
    { at, is: 'hands', who: 3, holds: { what: 'units', products: ['penne'] } as never },
    { at, is: 'mood', who: 2, face: 'upset', hurry: true },
    { at, is: 'price', product: 'rice', price: 210 },
    { at, is: 'dock', crates: [{ product: 'penne', units: 24 }, null, null, null, null, null] },
    { at, is: 'path', cells: road(lot(3, 3)) },
    { at, is: 'shop', state: 'closing' },
    { at, is: 'name', name: 'Da Marta e figli' },
    { at, is: 'colors', main: 3, second: 4 },
    { at, is: 'structure', structure },
  ]], ...quiet(4)])
  const { shop } = view
  assert.equal(view.broken, false)
  assert.deepEqual([...shop.furniture.keys()].sort(), [1, 2, 4])
  // sul primo ripiano il cartellino è stato tolto (ME-49), sul secondo è già di un altro prodotto (ME-50)
  assert.deepEqual(shop.furniture.get(1), {
    slot: 1, icon: 'empty', shelf: 2,
    now: furniture(11, 'gondola-small', 1, [5, 5, 2], { shelves: [{ product: 'spaghetti', units: 11, label: null }, { product: 'rice', units: 5, label: 'flour' }] }),
  })
  assert.equal(shop.furniture.get(2)?.now.line, 4)
  assert.deepEqual([...shop.people.keys()].sort(), [2, 3])
  assert.equal(shop.people.get(3)?.person.id, 103)
  assert.deepEqual([shop.people.get(2)?.face, shop.people.get(2)?.hurry], ['upset', true])
  assert.deepEqual([shop.prices.get('spaghetti'), shop.prices.get('rice')], [130, 210])
  assert.deepEqual([shop.dock[0]?.units, shop.path.length, shop.state, shop.name, shop.main, shop.second], [24, 1, 'closing', 'Da Marta e figli', 3, 4])
  assert.equal(shop.structure, structure)
})

test('formati, 4: ciò che mandano le regole non si modifica mai: si cambia solo la copia della vista', () => {
  const now = furniture(11, 'wall-shelf-small', 1, [5, 5, 2], { shelves: [{ product: 'spaghetti', units: 12 }] })
  const all = snapshot({ furniture: [{ slot: 1, now, icon: null }] }), before = JSON.stringify(all.furniture)
  const view = new Playback(all)
  play(view, 480_000, [[[], [{ at: 480_000, is: 'shelf', furniture: 1, shelf: 1, product: 'spaghetti', units: 3 }]], ...quiet(3)])
  assert.equal(view.shop.furniture.get(1)?.now.shelves[0].units, 3)
  assert.equal(JSON.stringify(all.furniture), before)
})

test('negozio-3d, 11: il posto di chi esce si dà subito a un altro, ma chi se ne va si vede fino in fondo', () => {
  const view = new Playback(snapshot({ people: [shown(5, 105)], ...blockOf([segment(5, { action: ACTION.walk, fromX: 10, fromZ: 0, toX: 10, toZ: 2, end: 0.8 })]) }))
  const out = view.rows.get(5)
  assert.ok(out !== undefined)
  // nello stesso messaggio il vecchio esce, fra mezzo secondo, e il posto passa a uno nuovo che entrerà un attimo dopo
  play(view, 480_000, [[[segment(5, { action: ACTION.walk, fromX: 40, fromZ: 0, toX: 42, toZ: 0, start: 0.6, end: 1.4 })], [
    { at: 480_600, is: 'leave', who: 5 }, { at: 480_700, is: 'enter', who: 5, person: person(106) },
  ]], ...quiet(3)])
  assert.equal(view.rows.get(5), out)
  assert.equal(view.shop.people.get(5)?.person.id, 105)
  assert.ok(view.motion.x[out] < 11, 'chi esce ha preso la strada di chi entra')
  play(view, 480_400, quiet(6))
  const fresh = view.rows.get(5)
  assert.equal(view.shop.people.get(5)?.person.id, 106)
  assert.ok(fresh !== undefined && fresh !== out)
  assert.ok(view.motion.x[fresh] >= 40)
  play(view, 481_000, quiet(3))
  assert.equal(view.motion.isUsed(out), false, 'la riga di chi è uscito torna libera')
})

test('negozio-3d, 4.5: il camion compare con il suo primo tratto e se ne va con un «leave»', () => {
  const view = new Playback(snapshot())
  play(view, 480_000, [[[segment(TRUCK, { action: ACTION.drive, fromX: 70, fromZ: 90, toX: 70, toZ: 75, end: 6 })], []], ...quiet(3)])
  const row = view.rows.get(TRUCK)
  assert.ok(row !== undefined && view.motion.isUsed(row))
  assert.equal(view.broken, false)
  play(view, 480_400, [[[], [{ at: 480_500, is: 'leave', who: TRUCK }]], ...quiet(4)])
  assert.equal(view.rows.has(TRUCK), false)
})

test('formati, 4: chi esce può avere ancora un tratto nello stesso messaggio, e se ne va al suo istante', () => {
  const view = new Playback(snapshot({ people: [shown(1, 101), shown(2, 102)], ...blockOf([segment(1, { fromX: 60, fromZ: 80 }), segment(2)]) }))
  const out = view.rows.get(1)
  assert.ok(out !== undefined)
  // arrivato alla casella d'uscita sta fermo, ed esce
  play(view, 480_000, [[[segment(1, { fromX: 60, fromZ: 84, toX: 60, toZ: 85, end: 0.1 })], [{ at: 480_100, is: 'leave', who: 1 }]]])
  assert.equal(view.broken, false)
  assert.equal(view.rows.get(1), out, 'la vista è indietro: per ora lo si vede ancora')
  play(view, 480_100, quiet(4))
  assert.deepEqual([...view.rows.keys()], [2])
  assert.deepEqual([...view.shop.people.keys()], [2])
  // esce a 480.100, e per un quarto di secondo si rimpicciolisce: fin lì la riga è ancora sua (negozio-3d, 7.6)
  assert.equal(view.motion.isUsed(out), true)
  play(view, 480_500, quiet(1))
  assert.equal(view.motion.isUsed(out), false)
})

test('formati, 4: un posto liberato passa a un altro nel messaggio dopo, e i tratti sono i suoi', () => {
  const view = new Playback(snapshot({ people: [shown(1, 101)], ...blockOf([segment(1, { fromX: 60, fromZ: 84 })]) }))
  play(view, 480_000, [
    [[segment(1, { fromX: 60, fromZ: 84, toX: 60, toZ: 85 })], [{ at: 480_100, is: 'leave', who: 1 }]],
    [[segment(1, { action: ACTION.walk, fromX: 50, fromZ: 84, toX: 52, toZ: 84, start: 0.1, end: 1 })], [{ at: 480_200, is: 'enter', who: 1, person: person(102) }]],
    ...quiet(4),
  ])
  const row = view.rows.get(1)
  assert.ok(row !== undefined)
  assert.equal(view.broken, false)
  assert.equal(view.shop.people.get(1)?.person.id, 102)
  assert.ok(view.motion.x[row] < 53, 'il nuovo cammina sulla sua strada')
  assert.equal(Array.from({ length: view.motion.rows }, (_, i) => view.motion.isUsed(i)).filter(Boolean).length, 1)
})

test('negozio-3d, 7.6: parte dal marciapiede solo chi arriva camminando dall’ultima fila; chi compare altrove, o cammina dopo, parte da dove dicono le regole', () => {
  const enters: Change = { at: 480_100, is: 'enter', who: 4, person: person(104) }
  const walks = (z: number) => segment(4, { action: ACTION.walk, fromX: 61.5, fromZ: z, toX: 61.5, toZ: z - 1, end: 0.4 })
  /** Il punto più a sud in cui lo si vede. */
  const farthest = (...messages: Parameters<typeof play>[2][number][]): number => {
    const view = new Playback(snapshot())
    let most = 0
    ;[...messages, ...quiet(6)].forEach(([segments, changes], i) => {
      view.receive(frame(view.step + 1, 480_000 + (i + 1) * 100, segments, changes))
      for (let j = 0; j < 6; j++) {
        view.tick(1 / 60, () => {})
        const row = view.rows.get(4)
        if (row !== undefined) most = Math.max(most, view.motion.z[row])
      }
    })
    return most
  }
  const early = farthest([[walks(83.5)], [enters]])
  assert.ok(early > 84.4 && early <= 84.5, `parte da ${early.toFixed(2)}`)
  // fino a quando non è partito lo si vede nel suo punto, e il primo fotogramma può già essere un pelo più avanti
  const close = (seen: number, right: number): void => { assert.ok(right - seen >= 0 && right - seen < 0.01, `parte da ${seen.toFixed(2)} e non da ${right}`) }
  close(farthest([[walks(75.5)], [enters]]), 75.5)
  close(farthest([[segment(4, { fromX: 61.5, fromZ: 83.5, toX: 61.5, toZ: 83.5 })], [enters]], [[walks(83.5)], []]), 83.5)
})

test('negozio-3d, 4.5: il camion che parte ha ancora un tratto nel messaggio in cui esce, e non ricompare', () => {
  const view = new Playback(snapshot())
  play(view, 480_000, [[[segment(TRUCK, { action: ACTION.drive, fromX: 70, fromZ: 75, toX: 70, toZ: 90, end: 0.5 })], []], ...quiet(4)])
  play(view, 480_500, [[[segment(TRUCK, { fromX: 70, fromZ: 90, toX: 70, toZ: 91 })], [{ at: 480_600, is: 'leave', who: TRUCK }]], ...quiet(5)])
  assert.equal(view.broken, false)
  assert.equal(view.rows.has(TRUCK), false)
  assert.equal(Array.from({ length: view.motion.rows }, (_, i) => view.motion.isUsed(i)).some(Boolean), false)
  // e il giorno dopo torna
  play(view, 481_100, [[[segment(TRUCK, { action: ACTION.drive, fromX: 70, fromZ: 90, toX: 70, toZ: 75, end: 6 })], []], ...quiet(3)])
  assert.equal(view.rows.has(TRUCK), true)
})

test('AS-88: della strada del proprietario si vede solo ciò che gli resta da fare', () => {
  // come la mandano le regole: un tratto per casella, e la strada è ciò che viene dopo quella in cui sta entrando
  const owner = { ...shown(1, 101), person: person(101, 'owner') }, all = [lot(5, 4), lot(5, 5), lot(5, 6), lot(5, 7), lot(6, 7)]
  const step = (i: number) => segment(1, {
    action: ACTION.walk, fromX: all[i].col - 0.5, fromZ: all[i].row - 0.5, toX: all[i + 1].col - 0.5, toZ: all[i + 1].row - 0.5, start: i * 0.4, end: (i + 1) * 0.4,
  })
  const view = new Playback(snapshot({ people: [owner], path: road(...all.slice(2)), ...blockOf([0, 1, 2, 3].map(step)) }))
  const left: number[] = []
  for (let i = 0; i < 24; i++) {
    play(view, 480_000 + i * 100, quiet(1))
    left.push(view.ahead.length)
    // la riga va da lui all'arrivo del suo tratto, e poi alle caselle che restano: attaccate, senza saltarne una
    const row = view.rows.get(1) ?? -1, points = [{ col: view.motion.restX(row) + 0.5, row: view.motion.restZ(row) + 0.5 }, ...view.ahead]
    points.slice(1).forEach((cell, j) => assert.equal(Math.abs(cell.col - points[j].col) + Math.abs(cell.row - points[j].row), 1, `dopo ${i} messaggi`))
  }
  assert.deepEqual([...new Set(left)], [3, 2, 1, 0], 'le caselle spariscono una alla volta, e non tornano')
  // una strada nuova ricomincia da capo
  play(view, 482_400, [[[], [{ at: 482_400, is: 'path', cells: road(lot(7, 7)) }]], ...quiet(3)])
  assert.deepEqual(view.ahead, [lot(7, 7)])
  // spostato da una posa (CO-124) sta fuori dalla strada: finché non arriva quella nuova, le caselle già passate non tornano
  play(view, 482_800, [[[], [{ at: 482_800, is: 'path', cells: road(lot(6, 8), lot(6, 9), lot(6, 10)) }]], ...quiet(3)])
  const to = (cell: Cell, atOnce: boolean) => segment(1, { action: ACTION.walk, atOnce, toX: cell.col - 0.5, toZ: cell.row - 0.5, end: 0.3 })
  play(view, 483_200, [[[to(lot(6, 8), false)], []], ...quiet(4)])
  assert.deepEqual(view.ahead, [lot(6, 9), lot(6, 10)])
  play(view, 483_700, [[[to(lot(8, 8), true)], []], ...quiet(4)])
  assert.deepEqual(view.ahead, [lot(6, 9), lot(6, 10)])
})

test('formati, 5: un tratto o una novità su chi non c’è vuol dire che un messaggio si è perso', () => {
  const cases: [Parameters<typeof frame>[2], readonly Change[]][] = [
    [[segment(77)], []],
    [[], [{ at: 480_000, is: 'mood', who: 77, face: 'calm', hurry: false }]],
    [[], [{ at: 480_000, is: 'shelf', furniture: 77, shelf: 1, product: null, units: 0 }]],
    [[], [{ at: 480_000, is: 'icon', furniture: 77, icon: 'empty' }]],
  ]
  for (const [segments, changes] of cases) {
    const view = new Playback(snapshot({ people: [shown(1, 101)], ...blockOf([segment(1)]) }))
    view.receive(frame(2, 480_100, segments, changes))
    view.receive(frame(3, 480_400))
    for (let i = 0; i < 60; i++) view.tick(1 / 60)
    assert.equal(view.broken, true, JSON.stringify(changes))
    assert.equal(view.receive(frame(4, 480_500)), false)
    view.open(snapshot())
    assert.equal(view.broken, false)
  }
})

test('formati, 5: uno che è uscito non cammina più: un suo tratto in un messaggio dopo vuol dire che ne manca uno', () => {
  const view = new Playback(snapshot({ people: [shown(1, 101)], ...blockOf([segment(1)]) }))
  assert.equal(view.receive(frame(2, 480_100, [segment(1)], [{ at: 480_050, is: 'leave', who: 1 }])), true)
  assert.equal(view.broken, false)
  view.receive(frame(3, 480_200, [segment(1)]))
  assert.equal(view.broken, true)
})

test('formati, 5: riaprendo da uno stato completo non resta nessuno di prima', () => {
  const view = new Playback(snapshot({ people: [shown(1, 101), shown(2, 102)], ...blockOf([segment(1), segment(2)]) }))
  view.receive(frame(2, 480_100, [], [{ at: 480_100, is: 'enter', who: 3, person: person(103) }]))
  view.open(snapshot({ people: [shown(9, 109)], ...blockOf([segment(9)]) }))
  assert.deepEqual([...view.rows.keys()], [9])
  assert.equal(Array.from({ length: view.motion.rows }, (_, row) => view.motion.isUsed(row)).filter(Boolean).length, 1)
})
