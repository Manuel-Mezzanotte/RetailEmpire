// Il camion delle consegne (ME-34, AS-101; docs/tecnica/negozio-3d.md, 4.5): quando è fermo, come si muove, dove non passa mai. La via e i suoi
// minuti sono quelli del catalogo; la consegna la scrivono le regole vere, e la vista la rilegge.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh } from 'three'
import { DirectionalLight, Matrix4, Vector2, Vector3 } from 'three'
import type { Drive } from '../../src/catalog'
import { TRUCK_STAY, TRUCK_WAY, getFurniture } from '../../src/catalog'
import { advance, snapshot as allOf, takeFrame } from '../../src/rules'
import { COLUMNS, cellNumber } from '../../src/shared/basics'
import type { Change } from '../../src/shared/frame'
import { ACTION, TRUCK } from '../../src/shared/frame'
import type { Snapshot } from '../../src/shared/snapshot'
import type { Driving } from '../../src/world/driving'
import { drivingAfter, drivingOf } from '../../src/world/driving'
import { cellsOf } from '../../src/world/grid'
import { Light } from '../../src/world/light'
import { Marks } from '../../src/world/marks'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { Playback } from '../../src/world/playback'
import { LEVELS } from '../../src/world/quality'
import { aboutOf, boxOf, whereIs, wholeOf } from '../../src/world/things'
import { Truck } from '../../src/world/truck'
import { newShop } from '../rules/shop'
import { onTheWay } from '../rules/stock'
import { diskModels } from './disk'
import { blockOf, frame, segment, snapshot } from './shop'

const lasting = (way: readonly Drive[]): number => way.reduce((sum, { lasts }) => sum + lasts, 0) / 1000
const COMES = lasting(TRUCK_WAY.comes), GOES = lasting(TRUCK_WAY.goes), STAY = TRUCK_STAY / 1000
const WAYS = ['comes', 'goes'] as const
/** Il camion com'è fatto (modelli.md, 3.2): quanto sono larghi e lunghi cabina e cassone, e dove stanno gli assi rispetto al centro. */
const WIDE = 2.1, LONG = 6.3, REAR = -1.74, FRONT = 2.28
/** Un punto del camion: tanti metri davanti al suo centro, e tanti di lato. */
const pointOf = ({ x, z, turn }: Pick<Driving, 'x' | 'z' | 'turn'>, ahead: number, aside = 0): { x: number; z: number } => ({ x: x + Math.sin(turn) * ahead + Math.cos(turn) * aside, z: z + Math.cos(turn) * ahead - Math.sin(turn) * aside })
/** Che differenza c'è fra due direzioni, in radianti. */
const apart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
const poseOf = ({ rows, motion, clock }: Playback): Driving | null => { const row = rows.get(TRUCK); return row === undefined ? null : drivingOf(motion, row, clock.time) }

/** Una consegna di riso scritta dalle regole vere, e riletta dalla vista. Senza un magazzino i due colli restano allo scarico. */
function delivery() {
  const state = newShop(), { arrives } = onTheWay(state, 60, [['rice', 20]])
  let step = 0
  const all = () => ({ step, pace: 1 as const, ...allOf(state) }), play = new Playback(all())
  return {
    play, arrives: arrives / 1000,
    /** Lo stesso negozio aperto adesso, da uno stato completo. */
    opened: (): Playback => { const now = new Playback(all()); now.tick(0); return now },
    /** Va avanti fino a un certo secondo, e a ogni fotogramma chiama `each`. */
    run(until: number, each: () => void = () => {}, shown?: (change: Change) => void): void {
      while (state.now < until * 1000) {
        advance(state, state.now + 100)
        assert.ok(play.receive({ step: ++step, pace: 1, ...takeFrame(state) }))
        for (let i = 0; i < 6; i++) { play.tick(1 / 60, shown); each() }
      }
    },
  }
}

/** Un negozio in cui c'è solo il camion, che comincia adesso il suo viaggio. */
function trip(way: readonly Drive[]) {
  let start = 0, step = 1, now = 0
  const legs = way.map(({ from, to, lasts }) => segment(TRUCK, { action: ACTION.drive, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start, end: (start += lasts / 1000) }))
  const play = new Playback(snapshot({ now, ...blockOf(legs) }))
  return {
    play,
    /** Va avanti di tanti secondi, e a ogni fotogramma chiama `each`. */
    run(seconds: number, each: () => void = () => {}): void {
      for (let i = 0; i < Math.round(seconds * 10); i++) {
        assert.ok(play.receive(frame(++step, now += 100)))
        for (let k = 0; k < 6; k++) { play.tick(1 / 60); each() }
      }
    },
  }
}

const allOfShop = () => ({ step: 0, pace: 1 as const, ...allOf(newShop()) })

test('ME-34, AS-101: al minuto della consegna il camion è fermo allo scarico, girato a nord e a porte aperte; solo allora scendono i colli', () => {
  const { play, arrives, run } = delivery()
  run(arrives - COMES - 0.1, () => { assert.equal(poseOf(play), null, 'non è ancora partito') })
  let landed = 0, came = Infinity, gone = 0, stopped = 0
  const parked = (now: Driving | null): boolean => !!now && Math.hypot(now.x - 70, now.z - 75.5) < 1e-6 && apart(now.turn, Math.PI) < 1e-6
  run(arrives + STAY + GOES + 2, () => {
    const now = poseOf(play), { time } = play.clock
    if (now) { came = Math.min(came, time); gone = time }
    // da quando la merce scende a quando riparte non si muove, e le porte restano aperte
    if (time > arrives && time < arrives + STAY) { assert.ok(parked(now) && now?.open === 1, `a ${(time - arrives).toFixed(2)} secondi dalla consegna: ${JSON.stringify(now)}`); stopped++ }
  }, (change) => {
    if (change.is !== 'dock' || !change.crates.some((crate) => crate)) return
    landed++
    const now = poseOf(play)
    assert.ok(parked(now) && now && now.open > 0.99, `i colli compaiono e il camion è ${JSON.stringify(now)}`)
    assert.ok(play.clock.time >= arrives && play.clock.time < arrives + 0.05, `la consegna si vede a ${(play.clock.time - arrives).toFixed(2)} secondi dalla sua ora`)
  })
  assert.ok(landed > 0, 'non è sceso niente')
  assert.ok(stopped > 500, `${stopped} fotogrammi fermo`)
  // arriva in tempo e dopo se ne va: compare e sparisce sulla strada, lontano. Un quarto di secondo è il ritardo della vista
  assert.ok(Math.abs(came - (arrives - COMES)) < 0.25 && Math.abs(gone - (arrives + STAY + GOES)) < 0.05, `si vede da ${(came - arrives).toFixed(2)} a ${(gone - arrives).toFixed(2)} secondi dalla consegna`)
})

test('negozio-3d, 4.5: chi apre il gioco mentre il camion arriva o se ne va lo trova dove sarebbe stato, e da lì prosegue uguale', () => {
  const { play, arrives, run, opened } = delivery(), others: Playback[] = []
  const trips = { comes: { from: arrives - COMES, lasts: COMES }, goes: { from: arrives + STAY, lasts: GOES } }
  let looked = 0
  for (const way of WAYS) {
    const { from, lasts } = trips[way]
    run(from)
    others.length = 0
    for (let second = 1; second < lasts; second++) {
      run(from + second, () => {
        for (const one of [play, ...others]) {
          if (one !== play) one.tick(0)
          const now = poseOf(one), part = (one.clock.time - from) / lasts, right = drivingAfter(way, part)
          if (part < 0 || part > 1) continue
          assert.ok(now && Math.hypot(now.x - right.x, now.z - right.z) < 0.001 && apart(now.turn, right.turn) < 0.001 && Math.abs(now.open - right.open) < 0.001 && Math.abs(now.rolled - right.rolled) < 0.001, `${way}, a ${(part * lasts).toFixed(2)} secondi: ${JSON.stringify(now)}, doveva essere ${JSON.stringify(right)}`)
          looked++
        }
      })
      others.push(opened())
    }
    assert.ok(others.length > 5)
  }
  assert.ok(looked > 2_000, `${looked} confronti`)
})

test('negozio-3d, 4.5: le ruote non strisciano: quelle dietro vanno dove guarda il camion, quelle davanti dove sterzano, e girano quanto la strada che fanno', () => {
  const steps = 6_000
  for (const way of WAYS) {
    let back = 0, steered = 0
    for (let i = 0; i < steps; i++) {
      const a = drivingAfter(way, i / steps), b = drivingAfter(way, (i + 1) / steps), turn = (a.turn + b.turn) / 2, how = `${way}, passo ${i}`
      // quanto si sposta un asse nel verso del camion, e quanto di lato
      const moved = (axle: number): { on: number; aside: number } => {
        const from = pointOf(a, axle), to = pointOf(b, axle), x = to.x - from.x, z = to.z - from.z
        return { on: x * Math.sin(turn) + z * Math.cos(turn), aside: x * Math.cos(turn) - z * Math.sin(turn) }
      }
      const rear = moved(REAR), front = moved(FRONT)
      assert.ok(Math.abs(rear.aside) < 1e-6 + Math.abs(rear.on) * 0.01, `${how}: dietro fa ${rear.on} metri e scivola di lato di ${rear.aside}`)
      assert.ok(Math.abs(b.rolled - a.rolled - rear.on) < 1e-4, `${how}: fa ${rear.on} metri e le ruote ne girano ${b.rolled - a.rolled}`)
      if (rear.on < -1e-4) back++
      if (Math.abs(front.on) < 1e-3) continue
      const goes = Math.atan(front.aside / front.on), steer = (a.steer + b.steer) / 2
      assert.ok(Math.abs(goes - steer) < 0.02, `${how}: davanti va a ${goes} radianti e sterza ${steer}`)
      if (Math.abs(steer) > 0.3) steered++
    }
    // entra sempre in avanti, e per uscire fa un pezzo all'indietro
    assert.ok(way === 'comes' ? back === 0 : back > steps / 5, `${way}: ${back} passi all’indietro`)
    assert.ok(steered > steps / 20, `${way}: sterza in ${steered} passi`)
  }
})

test('negozio-3d, 4.5: in curva va a meno di un terzo che sulla strada, frena e riparte senza strappi, e muove le porte solo da fermo', () => {
  for (const way of WAYS) {
    // quanto dura il viaggio lo dice il catalogo: qui si guarda la forma, con la strada fatta a 50 all'ora
    const steps = 4_000, at = (i: number): Driving => drivingAfter(way, i / steps), far = (i: number): number => { const a = pointOf(at(i), REAR), b = pointOf(at(i + 1), REAR); return Math.hypot(b.x - a.x, b.z - a.z) }
    const road = way === 'comes' ? far(0) : far(steps - 1), step = road / 13.9, speeds = Array.from({ length: steps }, (_, i) => far(i) / step)
    let still = 0, longest = 0, doors = 0
    speeds.forEach((speed, i) => {
      const now = at(i), next = at(i + 1)
      assert.ok(speed < 13.95, `${way}: ${speed} metri al secondo`)
      if (apart(now.turn, next.turn) > 1e-7) assert.ok(speed < 4.1, `${way}: gira a ${speed} metri al secondo`)
      if (next.rolled < now.rolled) assert.ok(speed < 3.1, `${way}: va all’indietro a ${speed} metri al secondo`)
      if (i) assert.ok(Math.abs(speed - speeds[i - 1]) / step < 4.2, `${way}: cambia di ${(speed - speeds[i - 1]) / step} metri al secondo in un secondo`)
      if (now.open !== next.open || now.open > 0) { doors++; assert.ok(speed < 0.01, `${way}: con le porte aperte va a ${speed}`) }
      still = speed < 0.01 ? still + step : 0
      longest = Math.max(longest, still)
    })
    assert.ok(doors > 0 && longest > 0.4 && longest < 1.8, `${way}: il momento più lungo in cui è fermo è di ${longest} secondi`)
    assert.deepEqual([at(0).open, at(steps).open], way === 'comes' ? [0, 1] : [1, 0])
  }
  // fra la retromarcia e la marcia avanti si ferma un momento, come chi cambia marcia
  const steps = 8_000, rolled = Array.from({ length: steps + 1 }, (_, i) => drivingAfter('goes', i / steps).rolled), lowest = Math.min(...rolled)
  const road = (rolled[steps] - rolled[steps - 1]) / 13.9, stopped = rolled.filter((one) => one < lowest + 0.002).length * road
  assert.ok(stopped > 0.45 && stopped < 1, `fra indietro e avanti sta fermo ${stopped} secondi`)
  // finito di arrivare è come quando riparte
  const [end, start] = [drivingAfter('comes', 1), drivingAfter('goes', 0)]
  assert.ok(Math.hypot(end.x - start.x, end.z - start.z) < 1e-9 && Math.abs(end.rolled - start.rolled) < 1e-9)
})

test('negozio-3d, 4.5: non passa sopra i colli, i posti auto, il marciapiede del negozio, l’edificio o il prato', () => {
  const { structure, furniture } = allOf(newShop()), forbidden = new Map<number, string>()
  structure.rooms[0].forEach((room, cell) => { if (room) forbidden.set(cell, `stanza ${room}`) })
  for (const { now } of furniture) if (getFurniture(now.model).stands === 'yard') for (const cell of cellsOf(now.place, getFurniture(now.model))) forbidden.set(cellNumber(cell), now.model)
  for (const cell of structure.dockCells) assert.ok(forbidden.has(cellNumber(cell)), 'lo scarico è una stanza')
  assert.ok([...forbidden.values()].filter((name) => name === 'parking-space').length >= 40 && [...forbidden.values()].includes('sidewalk'))
  // i punti del suo contorno, uno ogni 15 centimetri
  const edge: [ahead: number, aside: number][] = []
  for (let i = 0; i <= 42; i++) for (const side of [-1, 1]) edge.push([(i / 42 - 0.5) * LONG, (side * WIDE) / 2], [(side * LONG) / 2, (i / 42 - 0.5) * WIDE])
  let inside = 0
  for (const way of WAYS) for (let i = 0; i <= 600; i++) {
    const now = drivingAfter(way, i / 600)
    for (const [ahead, aside] of edge) {
      const { x, z } = pointOf(now, ahead, aside)
      // il lotto finisce a est a 72 e a sud a 84: oltre, a est, c'è il prato
      if (z >= 84 || x < 0 || x >= COLUMNS) continue
      inside++
      assert.ok(x <= 72, `${way}: passa sull’erba in (${x.toFixed(2)}, ${z.toFixed(2)})`)
      assert.equal(forbidden.get(cellNumber({ col: Math.floor(x) + 1, row: Math.floor(z) + 1, floor: 0 })), undefined, `${way}: passa in (${x.toFixed(2)}, ${z.toFixed(2)})`)
    }
  }
  assert.ok(inside > 10_000)
})

test('una via che non è nel catalogo la segue dritta, com’è scritta', () => {
  const { play, run } = trip([{ from: { x: 70, z: 92 }, to: { x: 70, z: 80 }, lasts: 6_000 }]), [row] = play.rows.values()
  run(3)
  const now = poseOf(play) ?? assert.fail('il camion non c’è')
  assert.deepEqual([now.x, now.z, now.open], [70, play.motion.z[row], 0])
  assert.ok(now.z < 91 && now.z > 81 && apart(now.turn, Math.PI) < 0.01, JSON.stringify(now))
})

// ------------------------------------------------------------ ciò che si disegna
const library = new Library(diskModels(), (key) => { assert.fail(`manca ${key}`) })
await library.want({ vehicles: true })
const made = (pack = library.vehicles): Truck => { const palette = new Palette(); return new Truck(pack, palette, new Wardrobe(LEVELS.medium, palette)) }
const meshes = (truck: Truck): Mesh<InstancedBufferGeometry>[] => truck.group.children as Mesh<InstancedBufferGeometry>[]

test('AS-101: si vede da vicino o da lontano, sta dove dice la via, e le ombre si rifanno solo se si muove', () => {
  const truck = made(), empty = new Playback(snapshot()), { play, run } = trip(TRUCK_WAY.comes)
  assert.equal(meshes(truck).length, 2)
  const [near, far] = meshes(truck), seen = (): unknown[] => [near.visible, far.visible, far.geometry.instanceCount]
  assert.ok((near.geometry.index?.count ?? 0) > (far.geometry.index?.count ?? Infinity) * 4)
  // all'apertura lo si disegna una volta sotto terra, perché la prima consegna non faccia uno scatto; poi più, finché non arriva
  assert.equal(truck.update(empty, true), false)
  assert.ok(seen()[0] && new Vector3().setFromMatrixPosition(near.matrix).y < -10)
  assert.equal(truck.update(empty, true), false)
  assert.deepEqual([seen()[0], seen()[1], truck.now, truck.figure(true)], [false, false, null, null])
  let moved = 0, opening = 0, i = 0
  run(1)
  run(COMES - 1, () => {
    const isNear = i++ % 100 < 50, shadows = truck.update(play, isNear), now = truck.now ?? assert.fail('non c’è')
    // da lontano fa ombra anche se è disegnata quella da vicino: la sua copia serve solo a quello
    assert.deepEqual(seen(), [isNear, true, isNear ? 0 : 1])
    const at = new Vector3(0, 0, 1).applyMatrix4(near.matrix), right = pointOf(now, 1)
    assert.ok(Math.hypot(at.x - right.x, at.z - right.z) < 1e-9 && at.y === 0)
    assert.ok(near.matrix.equals(far.matrix))
    if (shadows) moved++
    if (now.open > 0 && now.open < 1) { opening++; assert.ok(shadows, 'le porte si aprono e l’ombra resta com’era') }
  })
  assert.ok(moved > (COMES - 1) * 60 - 5 && opening > 10, `si è mosso in ${moved} fotogrammi, e in ${opening} le porte si aprivano`)
  run(2)
  truck.update(play, true)
  assert.equal(truck.update(play, true), false, 'è fermo, e l’ombra è già giusta')
  // va via: bisogna togliere la sua ombra, una volta
  assert.deepEqual([truck.update(empty, true), truck.update(empty, true), seen()[0]], [true, false, false])
  truck.dispose()
})

test('negozio-3d, 4.5: le ruote girano in avanti, sterzano intorno al loro mezzo, e le porte fanno tutto il giro fino ai fianchi', () => {
  const truck = made(), { uTurns, uSteer, uPivots } = truck.recipe?.uniforms ?? assert.fail(), turns = uTurns.value as Float32Array, steer = uSteer.value as Vector2
  assert.deepEqual((uPivots.value as { w: number }[]).map(({ w }) => w), [1, 1, 0, 0])
  // una ruota davanti è larga 27 centimetri, e il suo fianco sta a un metro dal mezzo del camion
  assert.ok(Math.abs(steer.y - 0.865) < 0.005, `la ruota sterza a ${steer.y} metri dal mezzo`)
  const { play, run } = trip(TRUCK_WAY.comes)
  let rolled = NaN, wheel = NaN
  run(COMES + 0.5, () => {
    truck.update(play, true)
    const now = truck.now ?? assert.fail()
    // un giro intero ogni due metri e mezzo: la ruota ha un raggio di 40 centimetri
    if (!Number.isNaN(rolled)) assert.ok(apart(turns[0] - wheel, (now.rolled - rolled) / 0.4) < 1e-4 && turns[0] === turns[1], `da ${rolled} a ${now.rolled} metri la ruota va da ${wheel} a ${turns[0]}`)
    assert.equal(steer.x, now.steer)
    rolled = now.rolled
    wheel = turns[0]
  })
  assert.deepEqual([...turns.slice(2)].map((turn) => Math.round((turn * 180) / Math.PI)), [265, -265])
  truck.dispose()
})

test('senza il suo modello la merce arriva lo stesso: il camion non si vede, e non si rompe niente', () => {
  const truck = made(null), { play, run } = trip(TRUCK_WAY.comes), marks = new Marks()
  run(1, () => { truck.update(play, true) })
  truck.mark(marks, 0.5)
  marks.done()
  assert.deepEqual([meshes(truck).length, truck.model, truck.recipe, truck.figure(true), marks.mesh.visible], [0, null, null, null, false])
  truck.dispose()
})

test('negozio-3d, 4.5: sotto ha un’ombra morbida, grande un po’ più di lui e girata come lui', () => {
  const truck = made(), { play, run } = trip(TRUCK_WAY.comes), marks = new Marks(), geometry = marks.mesh.geometry as InstancedBufferGeometry
  run(COMES * 0.6)
  truck.update(play, true)
  marks.clear()
  truck.mark(marks, 0.5)
  marks.done()
  const spot = geometry.getAttribute('aSpot').array, look = geometry.getAttribute('aLook').array, now = truck.now ?? assert.fail()
  assert.equal(geometry.instanceCount, 1)
  for (const [i, right] of [now.x, now.z, now.turn].entries()) assert.ok(Math.abs(spot[i] - right) < 1e-4)
  assert.ok(look[0] > WIDE && look[0] < WIDE + 1 && look[1] > LONG && look[1] < LONG + 1, `${look[0]} × ${look[1]}`)
  truck.dispose()
})

test('SC-35: passando sopra il camion si dice quanti colli ha ancora a bordo; finito di scaricare, nessuno', () => {
  const { play } = trip(TRUCK_WAY.comes), about = (cargo: Snapshot['cargo']): unknown => aboutOf(new Playback(snapshot({ cargo })), { truck: true })
  assert.deepEqual(aboutOf(play, { truck: true }), { aboard: play.shop.cargo.length })
  assert.deepEqual([about([{ product: 'rice', units: 10 }, { product: 'rice', units: 4 }]), about([])], [{ aboard: 2 }, { aboard: 0 }])
})

test('SC-36: il mirino porta dove il camion si vede, anche in curva; e una scheda aperta non lo copre, perché conta quanto è grande davvero', () => {
  const { play, run } = trip(TRUCK_WAY.comes), [row] = play.rows.values(), size = (): number[] => { const { area, top } = boxOf(play, { truck: true }) ?? assert.fail(); return [area.maxX - area.minX, area.maxZ - area.minZ, top].map((value) => Math.round(value * 100) / 100) }
  run(1)
  assert.deepEqual(size(), [LONG, WIDE, 2.8], 'sulla strada è lungo da ovest a est')
  let bend = 0
  run(COMES, () => {
    const now = poseOf(play) ?? assert.fail(), at = whereIs(play, { truck: true }) ?? assert.fail()
    assert.deepEqual(at, { x: now.x, z: now.z, floor: 0 })
    // il tratto delle regole è dritto: in curva è altrove
    bend = Math.max(bend, Math.hypot(now.x - play.motion.x[row], now.z - play.motion.z[row]))
  })
  assert.ok(bend > 1, `la curva si allontana al massimo di ${bend} metri dalla via dritta`)
  assert.deepEqual(size(), [WIDE, LONG, 2.8], 'fermo, da nord a sud')
  assert.deepEqual([whereIs(new Playback(snapshot()), { truck: true }), boxOf(new Playback(snapshot()), { truck: true })], [null, null])
})

test('negozio-3d, 4.5: le ombre si rifanno quando il camion è dove cadono, e mai mentre è lontano sulla strada', () => {
  const light = new Light(LEVELS.medium)
  light.cover({ minX: 48, maxX: 72, minZ: 66, maxZ: 84 })
  const sun = light.group.children.find((one) => one instanceof DirectionalLight) ?? assert.fail('non c’è il sole')
  sun.updateMatrixWorld(true)
  sun.target.updateMatrixWorld(true)
  sun.shadow.updateMatrices(sun)
  const toMap = new Matrix4().multiplyMatrices(sun.shadow.camera.projectionMatrix, sun.shadow.camera.matrixWorldInverse)
  /** Se un punto del camion finisce nella mappa delle ombre. */
  const reaches = (now: Driving): boolean => [-1, 0, 1].some((ahead) => [-1, 1].some((aside) => [0, 2.8].some((y) => {
    const { x, z } = pointOf(now, (ahead * LONG) / 2, (aside * WIDE) / 2), at = new Vector3(x, y, z).applyMatrix4(toMap)
    return Math.max(Math.abs(at.x), Math.abs(at.y), Math.abs(at.z)) <= 1
  })))
  let asked = 0, spared = 0
  for (const way of WAYS) for (let i = 0; i <= 500; i++) {
    const now = drivingAfter(way, i / 500)
    light.stale = false
    light.moved(now.x, now.z)
    if (reaches(now)) assert.ok(light.stale, `${way}: in (${now.x.toFixed(1)}, ${now.z.toFixed(1)}) la sua ombra resta indietro`)
    if (light.stale) asked++; else spared++
  }
  assert.ok(asked > 300 && spared > 200, `rifatte ${asked} volte, risparmiate ${spared}`)
})

test('AS-59: aprendo la scheda dello scarico la vista si sposta per tutti e sei i riquadri, con i loro colli, non per uno solo', () => {
  const { area, top } = boxOf(new Playback(allOfShop()), { dock: true }) ?? assert.fail('non c’è lo scarico')
  // il blocco di tre per due accanto al passaggio del camion (CO-07): colonne 65-67, righe 75-76
  assert.deepEqual(area, { minX: 64, maxX: 67, minZ: 74, maxZ: 76 })
  assert.ok(top > 0.3 && top < 0.4, `un collo è alto ${top} metri`)
  const bare = allOfShop()
  assert.equal(boxOf(new Playback({ ...bare, structure: { ...bare.structure, dockCells: [] } }), { dock: true }), null)
})

test('AS-50: «Tutto il negozio» prende anche il camion finché è fermo allo scarico, e quando non c’è resta com’era', () => {
  const { play, arrives, run } = delivery(), before = wholeOf(play)
  // le stanze di partenza vanno da 49 a 68 e da 67 a 77 metri
  assert.deepEqual(before, { minX: 48, maxX: 69, minZ: 66, maxZ: 79 })
  run(arrives - 4)
  assert.ok(poseOf(play))
  assert.deepEqual(wholeOf(play), before, 'mentre arriva')
  run(arrives + 1)
  const truck = boxOf(play, { truck: true })?.area ?? assert.fail('il camion non c’è'), all = wholeOf(play)
  assert.ok(truck.maxX > before.maxX, 'sta oltre le stanze')
  assert.ok(all.minX <= truck.minX && all.maxX >= truck.maxX && all.minZ <= truck.minZ && all.maxZ >= truck.maxZ)
  run(arrives + STAY + GOES + 2)
  assert.deepEqual(wholeOf(play), before, 'quando se n’è andato')
})
