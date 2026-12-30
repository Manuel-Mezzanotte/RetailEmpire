import assert from 'node:assert/strict'
import test from 'node:test'
import type { Edge } from '@/shared/basics'
import { COLUMNS, ROWS, cellNumber } from '@/shared/basics'
import type { StructureLook } from '@/shared/frame'
import type { Mesh } from 'three'
import { fightsIn, summary } from '../../scripts/models/same-plane'
import { BUILDING_COLORS, Building } from '../../src/world/building'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette, ZONES } from '../../src/world/palette'
import { Playback } from '../../src/world/playback'
import { LEVELS } from '../../src/world/quality'
import type { SignPlace } from '../../src/world/shop-front'
import { ShopFront, signPlaces, spotAt } from '../../src/world/shop-front'
import type { SignSpot } from '../../src/world/shop-sign'
import { ShopSign, buildSign } from '../../src/world/shop-sign'
import { StatePlate, buildPlate } from '../../src/world/state-plate'
import { whereIs } from '../../src/world/things'
import type { SideNumber } from '../../src/world/walls'
import { diskModels } from './disk'
import { snapshot, startStructure } from './shop'

// le misure riscritte a mano: un muro è alto 3,2 m, abbassato 0,9, e spesso 16 cm tutti verso fuori; l'insegna è alta 80 cm e spessa 10
const HIGH = 3.2, LOW = 0.9, THICK = 0.16, SIGN = { high: 0.8, thick: 0.1 }
// la targhetta (AS-49): larga 1,6 m, alta 35 cm, spessa 6. Con il muro abbassato ci sono 15 cm fra lei e l'insegna: insieme prendono 1,75 m in più
const PLATE = { wide: 1.6, high: 0.352, thick: 0.06 }, APART = 0.15, MORE = 1.75
const NORTH = 0, EAST = 1, SOUTH = 2, WEST = 3

/** Un edificio disegnato riga per riga: `s` sala, `r` retro, `d` scarico, `.` fuori. Ogni lettera è una casella, dalla (11, 21). Intorno alle stanze ci sono muri; le porte si mettono dopo. */
function building(map: readonly string[], doors: readonly (readonly [col: number, row: number, side: Edge['side']])[]): StructureLook {
  const FIRST = { col: 11, row: 21 }, KINDS = ['s', 'r', 'd'], rooms = new Uint16Array(COLUMNS * ROWS)
  const at = (col: number, row: number): number => KINDS.indexOf(map[row - FIRST.row]?.[col - FIRST.col] ?? '.') + 1
  const edges: StructureLook['edges'][number][] = [], taken = new Set<string>()
  for (const [col, row, side] of doors) {
    edges.push({ edge: { col, row, floor: 0, side }, piece: 'structure-door', opens: true, back: 0 })
    for (const step of [0, 1]) taken.add(side === 'north' ? `${col + step} ${row} north` : `${col} ${row + step} west`)
  }
  for (let row = FIRST.row; row <= FIRST.row + map.length; row++) for (let col = FIRST.col; col <= FIRST.col + map[0].length; col++) {
    if (at(col, row)) rooms[cellNumber({ col, row, floor: 0 })] = at(col, row)
    // lo scarico è all'aperto: fra lui e il prato non c'è un muro
    const inside = (room: number): boolean => room === 1 || room === 2
    for (const [side, other] of [['north', at(col, row - 1)], ['west', at(col - 1, row)]] as const) {
      if (at(col, row) !== other && (inside(at(col, row)) || inside(other)) && !taken.has(`${col} ${row} ${side}`)) edges.push({ edge: { col, row, floor: 0, side }, piece: 'structure-wall', opens: false, back: 0 })
    }
  }
  return { rooms: [rooms], uses: ['sales', 'back', 'dock'], edges, floorTints: [], wallTints: [], lots: [0], dockCells: [], truckPath: [] }
}
/** Un punto dell'insegna portato sul terreno: `right` verso la destra di chi la legge, `ahead` verso di lui. */
const onGround = ({ x, z, turn }: Pick<SignSpot, 'x' | 'z' | 'turn'>, right: number, ahead: number): { x: number; z: number } => ({ x: x + right * Math.cos(turn) + ahead * Math.sin(turn), z: z - right * Math.sin(turn) + ahead * Math.cos(turn) })
const one = <Thing>(list: readonly Thing[]): Thing => { assert.equal(list.length, 1); return list[0] }
/** I due capi dell'insegna lungo il muro, e quanto il suo dietro e il suo davanti distano dalla linea del muro. */
function reach(spot: SignSpot, side: SideNumber, wide: number, line: number): { from: number; to: number; back: number; front: number } {
  const along = side === NORTH || side === SOUTH, ends = [-wide / 2, wide / 2].map((end) => onGround(spot, end * spot.size, 0)).map((end) => (along ? end.x : end.z)).sort((a, b) => a - b)
  const out = [-SIGN.thick / 2, SIGN.thick / 2].map((deep) => onGround(spot, 0, deep * spot.size)).map((point) => ((along ? point.z : point.x) - line) * (side === NORTH || side === WEST ? -1 : 1))
  return { from: ends[0], to: ends[1], back: out[0], front: out[1] }
}
const near = (a: number, b: number, much = 1e-6): boolean => Math.abs(a - b) <= much
const same = (a: number, b: number, what: string): void => { assert.ok(near(a, b), `${what}: ${a} invece di ${b}`) }

test('AS-44, AS-E1: l’insegna sta sopra l’ingresso, al centro; se il muro finisce prima si sposta quanto basta', () => {
  // il negozio di partenza: la porta va da 58 a 60 metri, il muro da 49 a 61
  const small = one(signPlaces(startStructure(), 0, 3)), wide = one(signPlaces(startStructure(), 0, 6))
  assert.equal(small.side, SOUTH)
  same(small.raised.x, 59, 'in mezzo alla porta')
  same(small.raised.y, HIGH - SIGN.high, 'fin sotto il bordo del muro')
  // «Mercato di Sant'Anna» ha 20 caratteri e ci sta in 6 metri: con quelli scivola di uno verso ovest
  same(wide.raised.x, 58, 'un metro più a ovest')
  for (const place of [small, wide]) assert.equal(place.raised.size, 1)
})

test('AS-44: ogni ingresso ha la sua; un portone e una porta fra due stanze no', () => {
  const plan = ['ssssssssss', 'ssssssssss', 'ssssssssss', 'rrrrrdddd.']
  // da sinistra: due ingressi a nord, uno a ovest; la porta fra sala e retro, e quella fra sala e scarico
  const places = signPlaces(building(plan, [[12, 21, 'north'], [17, 21, 'north'], [11, 22, 'west'], [12, 24, 'north'], [17, 24, 'north']]), 0, 2)
  assert.deepEqual(places.map(({ side }) => side), [NORTH, NORTH, WEST])
  assert.deepEqual(places.map(({ raised: { x, z } }) => [x, z].map((value) => Math.round(value))), [[12, 20], [17, 20], [10, 22]])
  // agli altri piani non ce n'è
  assert.deepEqual(signPlaces(startStructure(), 1, 3), [])
})

test('AS-44: due ingressi vicini, le cui insegne si toccherebbero, ne hanno una sola in mezzo', () => {
  const plan = ['s'.repeat(24), 's'.repeat(24)], on = (cols: readonly number[], wide: number): SignPlace[] => signPlaces(building(plan, cols.map((col) => [col, 23, 'north'] as const)), 0, wide)
  // le porte vanno da 14 a 16 e da 17 a 19: con quattro metri le insegne si coprirebbero, con due no
  same(one(on([15, 18], 4)).raised.x, 16.5, 'in mezzo alle due porte')
  assert.deepEqual(on([15, 18], 2).map(({ raised }) => raised.x), [15, 18])
  // tre attaccate: quella che nasce da due tocca ancora la terza. L'ordine in cui arrivano non conta
  same(one(on([19, 15, 17], 5)).raised.x, 17, 'in mezzo a tutte e tre')
  assert.deepEqual(on([15, 19, 24], 5).map(({ raised }) => raised.x), [17, 24])
  // e anche abbassate non finiscono una sull'altra
  for (const [cols, wide] of [[[28, 31], 2], [[13, 17, 21, 25], 3], [[13, 24], 6]] as const) {
    const places = on(cols, wide)
    for (const which of ['raised', 'lowered'] as const) {
      const spans = places.map((place) => place[which]).filter(({ size }) => size > 0).map((spot) => reach(spot, SOUTH, wide, 22)).sort((a, b) => a.from - b.from)
      assert.ok(spans.length > 0 && spans.every(({ from }, i) => i === 0 || from > spans[i - 1].to + 0.2), `${cols.join()}, ${which}: ${JSON.stringify(spans)}`)
    }
  }
})

test('AS-44: se l’ingresso si sposta, l’insegna va con lui', () => {
  const plan = ['ssssssssss', 'ssssssssss']
  const [before, after] = [13, 16].map((col) => one(signPlaces(building(plan, [[col, 23, 'north']]), 0, 3)))
  same(before.raised.x, 13, 'prima')
  same(after.raised.x, 16, 'dopo')
})

test('SC-64: per mostrare l’insegna la vista va davanti all’ingresso, in mezzo alla porta, e non a un portone sullo scarico più a sud', () => {
  // la porta sul prato è la prima riga, a nord; quella fra retro e scarico è tre righe più giù
  const structure = building(['ssssss', 'rrrrrr', 'rrrrrr', 'dddddd'], [[13, 21, 'north'], [12, 24, 'north']])
  assert.deepEqual(whereIs(new Playback(snapshot({ structure })), { sign: true }), { x: 13, z: 20, floor: 0 })
  assert.equal(whereIs(new Playback(snapshot({ structure: building(['ssssss', 'rrrrrr', 'rrrrrr', 'dddddd'], [[12, 24, 'north']]) })), { sign: true }), null)
})

test('AS-44: da qualunque lato guardi l’ingresso, l’insegna sta davanti al muro, girata verso fuori, e non ci entra', () => {
  const plan = Array.from({ length: 8 }, () => 'ssssssss')
  for (const [side, door, line] of [[NORTH, [14, 21, 'north'], 20], [EAST, [19, 24, 'west'], 18], [SOUTH, [14, 29, 'north'], 28], [WEST, [11, 24, 'west'], 10]] as const) {
    const place = one(signPlaces(building(plan, [door]), 0, 2)), out = [[0, -1], [1, 0], [0, 1], [-1, 0]][side]
    assert.equal(place.side, side)
    for (const spot of [place.raised, place.lowered]) {
      const { back, front } = reach(spot, side, 2, line), ahead = onGround({ x: 0, z: 0, turn: spot.turn }, 0, 1)
      assert.ok(near(ahead.x, out[0]) && near(ahead.z, out[1]), `lato ${side}: guarda verso ${ahead.x} ${ahead.z}`)
      assert.ok(back > THICK && back < THICK + 0.01 && near(front - back, SIGN.thick * spot.size), `lato ${side}: da ${back} a ${front}`)
    }
  }
})

test('AS-45: su un muro più corto l’insegna si rimpicciolisce tutta insieme', () => {
  const place = one(signPlaces(building(['ssss', 'ssss'], [[12, 23, 'north']]), 0, 6)), { raised } = place
  same(raised.size, 4 / 6, 'quanto è grande')
  const { from, to } = reach(raised, SOUTH, 6, 22)
  same(from, 10, 'un capo')
  same(to, 14, 'l’altro')
  // resta in mezzo alla fascia sopra le aperture, che va da 2,4 a 3,2
  same(raised.y + (SIGN.high * raised.size) / 2, 2.8, 'il mezzo')
})

test('AS-44: dove l’edificio gira, l’insegna non entra nel muro accanto', () => {
  // la sala fa una «L»: a destra dell'ingresso il muro viene avanti, e verso l'insegna sporge di 16 cm
  const right = one(signPlaces(building(['ssssssss', 'ssssssss', '......ss', '......ss'], [[15, 23, 'north']]), 0, 4))
  same(reach(right.raised, SOUTH, 4, 22).to, 16 - THICK, 'a destra')
  const left = one(signPlaces(building(['ssssssss', 'ssssssss', 'ss......', 'ss......'], [[13, 23, 'north']]), 0, 4))
  same(reach(left.raised, SOUTH, 4, 22).from, 12 + THICK, 'a sinistra')
  // dove invece finisce e basta, arriva fino in fondo
  same(reach(one(signPlaces(building(['ssssssss', 'ssssssss'], [[17, 23, 'north']]), 0, 4)).raised, SOUTH, 4, 22).to, 18, 'in fondo')
})

test('AS-54, AS-55: con il muro abbassato l’insegna libera ogni porta e non copre niente della sala', () => {
  const plan = ['ssssssssssssssssssss', 'ssssssssssssssssssss']
  for (const [doors, wide, line] of [[[[13, 23, 'north']], 3, 22], [[[13, 23, 'north'], [21, 23, 'north']], 3.7, 22], [[[20, 21, 'north'], [24, 21, 'north']], 2, 20]] as const) {
    for (const { side, lowered } of signPlaces(building(plan, doors), 0, wide)) {
      const { from, to } = reach(lowered, side, wide, line)
      const top = lowered.y + SIGN.high * lowered.size
      assert.ok(lowered.size > 0.9, `è rimpicciolita a ${lowered.size}`)
      assert.ok(lowered.y > 0 && top <= LOW, `sta fra ${lowered.y} e ${top}: più in alto del muro coprirebbe la sala`)
      assert.ok(from >= 10 && to <= 30, `esce dal muro: ${from} ${to}`)
      for (const [col] of doors) assert.ok(to < col - 1 - 0.1 || from > col + 1 + 0.1, `da ${from} a ${to} sta davanti alla porta che comincia a ${col - 1}`)
    }
  }
})

test('AS-54: con il muro abbassato si sposta il meno possibile, dalla parte dove ci sta intera', () => {
  const lowered = (col: number, wide: number, long = 12): SignSpot => one(signPlaces(building(['s'.repeat(long), 's'.repeat(long)], [[col, 23, 'north']]), 0, wide)).lowered
  // il muro va da 10 a 22: con la porta a destra va a sinistra, con la porta a sinistra va a destra. Fra lei e la porta sta la targhetta
  assert.ok(near(lowered(19, 4).x, 18 - 0.25 - MORE - 2) && near(lowered(12, 4).x, 13 + 0.25 + MORE + 2), `${lowered(19, 4).x} ${lowered(12, 4).x}`)
  // la porta è più vicina a sinistra, ma lì non ci starebbe: quattro metri da una parte, sei dall'altra
  assert.ok(near(lowered(15, 3.5).x, 16 + 0.25 + MORE + 1.75) && lowered(15, 3.5).size === 1, JSON.stringify(lowered(15, 3.5)))
  // con altre porte di mezzo i due lati non sono più uguali: vince il tratto vicino
  const among = (cols: readonly number[], wide: number): number[] => signPlaces(building(['s'.repeat(24), 's'.repeat(24)], cols.map((col) => [col, 23, 'north'] as const)), 0, wide).map(({ lowered: { x } }) => x)
  assert.deepEqual(among([17, 21], 3), [16 - 0.25 - MORE - 1.5, 22 + 0.25 + MORE + 1.5])
  assert.deepEqual(among([15, 19], 2), [14 - 0.25 - MORE - 1, 20 + 0.25 + MORE + 1])
  assert.deepEqual(among([19, 27], 3), [18 - 0.25 - MORE - 1.5, 26 - 0.25 - MORE - 1.5])
  // e non scavalca un tratto dove ci sta un po' più piccola per andare a stare intera oltre un'altra porta
  const [close] = signPlaces(building(['s'.repeat(20), 's'.repeat(20)], [[13, 23, 'north'], [21, 23, 'north']]), 0, 6)
  assert.ok(near(close.lowered.x, 17 + (MORE / 2) * (5.5 / (6 + MORE))) && near(close.lowered.size, 5.5 / (6 + MORE)), JSON.stringify(close.lowered))
  // se non ci sta da nessuna parte, prende il tratto più lungo e si stringe; se è troppo corto non c'è
  assert.ok(near(lowered(13, 6, 8).size, 3.75 / (6 + MORE)) && near(lowered(13, 6, 8).x, 18 - 3 * (3.75 / (6 + MORE))), JSON.stringify(lowered(13, 6, 8)))
  assert.equal(lowered(12, 6, 4).size, 0)
})

test('AS-54: mentre il muro sale o scende l’insegna va da un posto all’altro senza scatti', () => {
  const place = one(signPlaces(startStructure(), 0, 6)), steps = 60
  assert.deepEqual(spotAt(place, HIGH), place.raised)
  assert.deepEqual(spotAt(place, LOW), place.lowered)
  let before = spotAt(place, LOW)
  const whole = Math.hypot(place.raised.x - before.x, place.raised.y - before.y)
  assert.ok(whole > 4, `si sposta di ${whole}`)
  for (let i = 1; i <= steps; i++) {
    const now = spotAt(place, LOW + ((HIGH - LOW) * i) / steps), moved = Math.hypot(now.x - before.x, now.y - before.y)
    assert.ok(now.x >= before.x && now.y >= before.y && moved < (whole / steps) * 1.6, `al passo ${i} si sposta di ${moved}`)
    before = now
  }
})

test('AS-49: con il muro alto la targhetta pende dall’insegna, in mezzo alla porta, e la gente ci passa sotto', () => {
  // in mezzo al suo muro, spinta di lato dove il muro finisce, e più piccola su un muro corto
  for (const [structure, wide, door, line] of [[startStructure(), 3, 59, 77], [startStructure(), 6, 59, 77], [building(['ssss', 'ssss'], [[12, 23, 'north']]), 6, 12, 22]] as const) {
    const { raised: sign, plate: { raised } } = one(signPlaces(structure, 0, wide)), top = raised.y + PLATE.high / 2
    same(raised.x, door, 'in mezzo alla porta')
    same(raised.size, 1, 'sempre intera')
    same(top, sign.y, 'attaccata sotto l’insegna')
    assert.ok(raised.y - PLATE.high / 2 > 2, 'due metri di passaggio')
    // il suo davanti è a filo di quello dell'insegna intera: 10 cm e un filo d'aria fuori dal muro; dietro non tocca la cornice, che esce di 2
    same(raised.z + PLATE.thick / 2 - line, THICK + 0.004 + SIGN.thick, 'il davanti')
    assert.ok(raised.z - PLATE.thick / 2 - line > THICK + 0.02)
  }
  // due porte con un'insegna sola: la targhetta è una, in mezzo a loro
  same(one(signPlaces(building(['s'.repeat(24), 's'.repeat(24)], [[15, 23, 'north'], [18, 23, 'north']]), 0, 4)).plate.raised.x, 16.5, 'in mezzo alle due')
})

test('AS-49, AS-54: con il muro abbassato la targhetta sta fra la porta e l’insegna, e non copre né loro né la sala', () => {
  const plan = Array.from({ length: 12 }, () => 'ssssssssssss')
  for (const [side, door, line, middle] of [[NORTH, [14, 21, 'north'], 20, 14], [NORTH, [20, 21, 'north'], 20, 20], [EAST, [23, 24, 'west'], 22, 24], [EAST, [23, 30, 'west'], 22, 30], [SOUTH, [14, 33, 'north'], 32, 14], [SOUTH, [20, 33, 'north'], 32, 20], [WEST, [11, 24, 'west'], 10, 24], [WEST, [11, 30, 'west'], 10, 30]] as const) {
    // la seconda insegna non ci sta intera: si rimpiccioliscono tutte e due insieme
    for (const wide of [3, 6]) {
      const { lowered, plate } = one(signPlaces(building(plan, [door]), 0, wide)), sign = reach(lowered, side, wide, line), at = reach(plate.lowered, side, PLATE.wide, line), what = `lato ${side}, porta a ${middle}, larga ${wide}`
      assert.equal(plate.lowered.size, lowered.size)
      const [fromDoor, fromSign] = at.from > middle ? [at.from - middle, sign.from - at.to] : [middle - at.to, at.from - sign.to]
      same(fromDoor, 1 + 0.25, `${what}: dalla porta`)
      same(fromSign, APART * lowered.size, `${what}: dall’insegna`)
      assert.ok(plate.lowered.y - PLATE.high / 2 > 0.2 && plate.lowered.y + PLATE.high / 2 < LOW, what)
      same((at.back + at.front) / 2 - (PLATE.thick * plate.lowered.size) / 2, THICK + 0.004, `${what}: dal muro`)
    }
  }
})

const library = new Library(diskModels(), () => {})
await library.want({ building: true, sign: true })

test('AS-54: si ridisegna solo quando un muro si muove, o quando cambia il negozio', () => {
  const palette = new Palette(), dressed = new Wardrobe(LEVELS.high, palette), front = new ShopFront(new ShopSign(library.sign, palette, dressed, () => 0), new StatePlate(library.sign, palette, dressed, () => 0)), company = { main: '#00836b', second: '#f08019' }
  let high = HIGH
  const update = (): boolean => front.update(() => high), copies = (): number[] => front.group.children.map(({ children: [mesh] }) => ((mesh as Mesh).geometry as unknown as { instanceCount: number }).instanceCount)
  front.show({ name: 'Via Roma', symbol: 0, structure: startStructure() }, company, 0)
  front.say({ state: 'open' }, 'it')
  // l'insegna, e la sua targhetta
  assert.deepEqual([update(), update(), copies()], [true, false, [1, 1]])
  high = 2
  assert.deepEqual([update(), update()], [true, false])
  // un altro piano: lì l'insegna non c'è, e quella di prima sparisce
  front.show({ name: 'Via Roma', symbol: 0, structure: startStructure() }, company, 1)
  assert.deepEqual([update(), update(), copies()], [true, false, [0, 0]])
  // senza `sign.glb` non c'è niente da vedere, e nessuno si ferma
  const bare = new ShopFront(new ShopSign(null, palette, dressed, () => 0), new StatePlate(null, palette, dressed, () => 0))
  bare.show({ name: 'Via Roma', symbol: 0, structure: startStructure() }, company, 0)
  bare.update(() => HIGH)
  assert.deepEqual(bare.group.children.map(({ children }) => children.length), [0, 0])
})

test('PA-26, AS-45: cambiando nome l’insegna si riscrive, il pannello si allarga con lui e si rimette sopra la porta', () => {
  const palette = new Palette(), dressed = new Wardrobe(LEVELS.high, palette), sign = new ShopSign(library.sign, palette, dressed, () => 0), front = new ShopFront(sign, new StatePlate(library.sign, palette, dressed, () => 0))
  const { shop } = new Playback(snapshot({})), company = { main: '#00836b', second: '#f08019' }, seen = (): { wide: number; shape: unknown; spots: number[] } => ({ wide: sign.wide, shape: sign.shape, spots: sign.spots.map(({ x }) => x) })
  shop.apply({ at: 0, is: 'name', name: 'Bi' })
  front.show(shop, company, 0)
  front.update(() => HIGH)
  const short = seen()
  // largo 2 metri, il minimo, e in mezzo alla porta, che va da 58 a 60
  assert.deepEqual([short.wide, short.spots], [2, [59]])
  shop.apply({ at: 1, is: 'name', name: 'Supermercato Mezzanotte' })
  front.show(shop, company, 0)
  assert.equal(front.update(() => HIGH), true, 'si è mossa, e con lei la sua ombra')
  const long = seen()
  assert.notEqual(long.shape, short.shape)
  // il muro finisce a 61: il pannello più largo scivola verso ovest quanto basta
  assert.ok(long.wide > 5, `largo ${long.wide}`)
  same(one(long.spots), 61 - long.wide / 2, 'il mezzo')
})

test('AS-23: se cambiano i colori dell’azienda cambia subito anche l’insegna', () => {
  const palette = new Palette(), sign = new ShopSign(library.sign, palette, new Wardrobe(LEVELS.high, palette), () => 0), zones = library.sign?.zones.map(({ name }) => name) ?? []
  const colors = (): string[] => ['disc', 'strip', 'panel'].map((name) => { const at = zones.indexOf(name) * 4; return `#${Buffer.from((palette.colors.image.data as Uint8Array).subarray(at, at + 3)).toString('hex')}` })
  sign.show('Via Roma', 0, { main: '#00836b', second: '#f08019' })
  const before = colors(), [mesh] = sign.group.children
  assert.deepEqual(before.slice(0, 2), ['#00836b', '#f08019'])
  sign.show('Via Roma', 0, { main: '#a73d63', second: '#225787' })
  assert.deepEqual(colors(), ['#a73d63', '#225787', before[2]])
  assert.equal(sign.group.children[0], mesh, 'la forma è sempre quella: cambiano solo due colori')
})

test('negozio-3d, 11: l’insegna, la targhetta e il loro muro non hanno facce di colori diversi sullo stesso piano, né in alto né in basso', () => {
  const pack = library.sign ?? assert.fail('manca sign.glb'), palette = new Palette(), walls = new Building(library.building, palette, new Wardrobe(LEVELS.high, palette), () => ({ ...BUILDING_COLORS, band: '#00836b', trim: '#f08019' }))
  walls.show(startStructure(), 0)
  const paint = palette.colors.image.data as Uint8Array
  const solids = walls.group.children.map((mesh) => {
    const { geometry } = mesh as Mesh, position = geometry.getAttribute('position'), data = geometry.getAttribute('aData'), rows = geometry.getAttribute('aRows'), index = geometry.getIndex() ?? assert.fail('muri senza indice')
    return { at: position.array, index: index.array, name: 'muro', about: (v: number) => { if (position.getY(v) > HIGH - 0.002) return 'taglio'; const at = (rows.getX(v) * ZONES + data.getX(v)) * 4; return `#${Buffer.from(paint.subarray(at, at + 3)).toString('hex')}` } }
  })
  const { shape, wide } = buildSign(pack, "Mercato di Sant'Anna", 0, () => 0), place: SignPlace = one(signPlaces(startStructure(), 0, wide))
  const plate = buildPlate(pack, 'In chiusura', () => 0)
  for (const which of ['raised', 'lowered'] as const) {
    const placed = ([['insegna', shape, place[which], 1], ['targhetta', plate, place.plate[which], PLATE.wide]] as const).map(([name, { at: from, index, data }, spot, grown]) => {
      const at = from.slice()
      for (let i = 0; i < at.length; i += 3) { const { x, z } = onGround(spot, from[i] * grown, from[i + 2]); at.set([x, from[i + 1] * grown + spot.y, z], i) }
      return { at, index, name, about: (v: number) => pack.zones[data[v * 4]].name }
    })
    assert.deepEqual(summary(fightsIn([...solids, ...placed])), [])
  }
})
