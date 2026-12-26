import assert from 'node:assert/strict'
import test from 'node:test'
import { Camera as Eye, Vector3 } from 'three'
import { Camera, tiltAt } from '../../src/world/camera'
import { lookThrough } from '../../src/world/renderer'

/** Il lotto di partenza, in metri. */
const LOT = { minX: 48, maxX: 72, minZ: 66, maxZ: 84 }
const FULL_HD = [1920, 1080] as const

function look(width: number = FULL_HD[0], height: number = FULL_HD[1]): Camera {
  const camera = new Camera()
  camera.resize(width, height)
  camera.setLot(LOT)
  camera.place({ x: 60, z: 75, distance: 28, turn: 0, floor: 0 })
  return camera
}
/** Fa passare `seconds` secondi, sessanta fotogrammi ciascuno. */
function wait(camera: Camera, seconds: number): string[] {
  const told: string[] = []
  for (let i = 0; i < Math.round(seconds * 60); i++) told.push(camera.tick(1 / 60))
  return told
}
const degrees = (radians: number): number => (radians * 180) / Math.PI
const near = (a: number, b: number, most: number, what = ''): void => assert.ok(Math.abs(a - b) < most, `${what} ${a} invece di ${b}`)

test('AS-52: più la vista è lontana, più guarda dall’alto: 48 gradi a 13 metri, 42 a 28, 36 a 92', () => {
  assert.deepEqual([13, 28, 92].map((distance) => Math.round(degrees(tiltAt(distance)))), [48, 42, 36])
  let before = Infinity
  for (let distance = 4; distance < 200; distance += 0.5) {
    const now = tiltAt(distance)
    assert.ok(now <= before + 1e-12, `a ${distance} metri torna indietro`)
    assert.ok(before === Infinity || before - now < 0.02, `a ${distance} metri fa uno scatto`)
    before = now
  }
})

test('AS-51: ci si avvicina fino a 4 metri e ci si allontana finché si vede tutto il lotto, non di più', () => {
  const camera = look()
  for (let i = 0; i < 200; i++) camera.zoom(-1, 960, 540)
  assert.equal(camera.saved().distance, 4)
  for (let i = 0; i < 400; i++) camera.zoom(1, 960, 540)
  // da quella distanza, guardando il mezzo del lotto, i quattro angoli si vedono tutti
  const farthest = camera.saved().distance
  camera.place({ ...camera.framing(LOT, 0), turn: 0 })
  near(camera.saved().distance, farthest, 1e-6, 'la distanza')
  let least = Infinity
  for (const x of [LOT.minX, LOT.maxX]) for (const z of [LOT.minZ, LOT.maxZ]) {
    const at = camera.toScreen(x, 0, z)
    least = Math.min(least, at.x, 1920 - at.x, at.y, 1080 - at.y)
  }
  assert.ok(least >= 0 && least < 60, `fra il lotto e il bordo dello schermo restano ${least} punti`)
})

test('AS-53: ciò che si guarda non esce dal lotto di più di dieci metri', () => {
  const camera = look()
  camera.steer({ right: 1, ahead: -1, turn: 0, closer: 0 })
  wait(camera, 20)
  assert.deepEqual([camera.saved().x, camera.saved().z], [82, 94])
  camera.steer({ right: -1, ahead: 1, turn: 0, closer: 0 })
  wait(camera, 20)
  assert.deepEqual([camera.saved().x, camera.saved().z], [38, 56])
})

test('AS-58: il volo verso una cosa dura meno di un secondo, parte piano e arriva giusto', () => {
  const camera = look()
  camera.flyTo({ x: 52, z: 70, distance: 16 }, false)
  const way: number[] = []
  let frames = 0
  while (camera.tick(1 / 60) === 'moving' && ++frames < 200) way.push(camera.view.x)
  assert.ok(frames / 60 < 1 && frames / 60 > 0.5, `${frames / 60} secondi`)
  assert.deepEqual([camera.view.x, camera.view.z, camera.view.distance], [52, 70, 16])
  const steps = way.slice(1).map((x, i) => Math.abs(x - way[i]))
  assert.ok(steps[0] < Math.max(...steps) / 5 && steps[steps.length - 1] < Math.max(...steps) / 5, 'parte o arriva di colpo')
})

test('AS-59: qualunque comando di chi gioca ferma il volo', () => {
  const commands: ((camera: Camera) => void)[] = [
    (camera) => camera.zoom(-1, 960, 540), (camera) => camera.rotate(40), (camera) => { camera.grab(960, 540); camera.release() },
    (camera) => camera.steer({ right: 0, ahead: 0, turn: 0.1, closer: 0 }),
  ]
  for (const [i, command] of commands.entries()) {
    const camera = look(), still = look()
    for (const one of [camera, still]) { one.flyTo({ x: 52, z: 70 }, false); wait(one, 0.3) }
    command(camera)
    const before = camera.view.x
    camera.tick(1 / 60)
    still.tick(1 / 60)
    // il volo va a velocità sua; fermato, la vista si limita ad arrivare dov'era diretta
    assert.notEqual(camera.view.x - before, still.view.x - before, `comando ${i}`)
  }
})

test('negozio-3d, 6.1: la rotella tiene fermo il punto sotto il puntatore', () => {
  const camera = look(), at = [1400, 300] as const, before = camera.ground(...at)
  camera.zoom(-3, ...at)
  wait(camera, 3)
  const after = camera.ground(...at)
  assert.ok(before && after)
  assert.ok(camera.view.distance < 28)
  near(after.x, before.x, 0.01, 'x')
  near(after.z, before.z, 0.01, 'z')
})

test('negozio-3d, 6.1: trascinando, il punto preso resta sotto il puntatore', () => {
  const camera = look(), before = camera.ground(700, 500)
  camera.grab(700, 500)
  camera.drag(900, 640)
  wait(camera, 3)
  camera.release()
  const after = camera.ground(900, 640)
  assert.ok(before && after)
  near(after.x, before.x, 0.01, 'x')
  near(after.z, before.z, 0.01, 'z')
})

// ------------------------------------------------------------ con la scheda aperta
/** Le barre sopra e sotto, e una scheda a destra: la parte libera va da 0 a 1568 e da 44 a 1024, il suo mezzo è (784, 534). */
const BARS = { top: 44, right: 0, bottom: 56, left: 0 }, CARD = { ...BARS, right: 352 }
/** Fin dove arriva sullo schermo una scatola posata a terra. */
function edges(camera: Camera, { minX, maxX, minZ, maxZ }: typeof LOT, top: number): { left: number; right: number; up: number; down: number } {
  const points = [minX, maxX].flatMap((x) => [minZ, maxZ].flatMap((z) => [0, top].map((y) => camera.toScreen(x, y, z))))
  return { left: Math.min(...points.map(({ x }) => x)), right: Math.max(...points.map(({ x }) => x)), up: Math.min(...points.map(({ y }) => y)), down: Math.max(...points.map(({ y }) => y)) }
}
/** Quanti secondi passano prima che la vista si fermi. */
function untilStill(camera: Camera): number {
  let frames = 0
  while (camera.tick(1 / 60) === 'moving' && frames < 300) frames++
  return frames / 60
}

test('AS-59: aprire e chiudere una scheda non sposta la vista, nemmeno di un punto', () => {
  for (const turn of [0, 0.7, -2]) for (const distance of [5, 28, 200]) {
    const camera = look(), seen = () => [[49, 67], [60, 75], [71, 83]].map(([x, z]) => camera.toScreen(x, 0, z))
    camera.place({ x: 58, z: 77, distance, turn })
    const before = seen()
    for (const by of [BARS, CARD, BARS, CARD]) {
      camera.covered(by)
      assert.equal(camera.tick(1 / 60), 'still')
      assert.deepEqual(seen(), before)
    }
  }
})

test('AS-59: chiusa la scheda, chi si era allontanato di più non viene riavvicinato, nemmeno alla prima rotella o al primo tasto', () => {
  const camera = look()
  camera.covered(CARD)
  for (let i = 0; i < 200; i++) camera.zoom(1, 960, 540)
  wait(camera, 5)
  const far = camera.saved()
  camera.covered(BARS)
  assert.ok(far.distance > camera.farthest + 1, 'la prova non prova niente: senza la scheda ci si allontana uguale')
  camera.zoom(1, 960, 540)
  camera.steer({ right: 0, ahead: 0, turn: 0, closer: -1 })
  camera.setLot(LOT)
  wait(camera, 1)
  assert.deepEqual(camera.saved(), far)
  camera.steer({ right: 0, ahead: 0, turn: 0, closer: 0 })
  camera.zoom(-1, 960, 540)
  assert.ok(camera.saved().distance < far.distance, 'avvicinarsi si può')
})

test('AS-59: se la scheda copre ciò che si è scelto, la vista scivola di lato in meno di un secondo, solo di quanto basta a vederlo', () => {
  const thing = { minX: 70, maxX: 71, minZ: 75, maxZ: 77 }
  for (const turn of [0, 0.5]) {
    const camera = look()
    camera.place({ x: 60, z: 75, distance: 28, turn })
    camera.covered(CARD)
    const before = edges(camera, thing, 2.1)
    assert.ok(before.right > 1600, 'la prova non prova niente: la scheda non lo copre')
    camera.reveal(thing, 2.1, false)
    const seconds = untilStill(camera), after = edges(camera, thing, 2.1)
    assert.ok(seconds > 0.2 && seconds < 1, `${seconds} secondi`)
    // sedici punti d'aria fra la cosa e la scheda; in su e in giù non si muove niente
    near(after.right, 1920 - 352 - 16, 1, 'il bordo destro')
    near(after.up, before.up, 0.5, 'in alto')
    near(after.down, before.down, 0.5, 'in basso')
  }
  // una cosa grande vista da vicino e di sbieco cambia profilo mentre scivola: il conto si rifà, e torna lo stesso
  const close = look()
  close.place({ x: 60, z: 75, distance: 6, turn: 2 })
  close.covered(CARD)
  const spot = close.ground(1720, 540)
  assert.ok(spot)
  const big = { minX: spot.x - 2, maxX: spot.x + 2, minZ: spot.z - 1, maxZ: spot.z + 1 }
  close.reveal(big, 1.6, false)
  untilStill(close)
  near(edges(close, big, 1.6).right, 1920 - 352 - 16, 1, 'il bordo destro da vicino')
  // una scheda a sinistra fa lo stesso dall'altra parte
  const camera = look(), west = { minX: 49, maxX: 50, minZ: 75, maxZ: 77 }
  camera.covered({ ...BARS, left: 352 })
  camera.reveal(west, 2.1, false)
  untilStill(camera)
  near(edges(camera, west, 2.1).left, 352 + 16, 1, 'il bordo sinistro')
})

test('AS-59: se si sceglie una cosa durante un volo il volo arriva lo stesso, e poi si scivola fino a vederla', () => {
  const camera = look(), thing = { minX: 70, maxX: 71, minZ: 75, maxZ: 77 }
  camera.covered(CARD)
  camera.fly({ x: 60, z: 75, distance: 28 }, false)
  wait(camera, 0.4)
  camera.reveal(thing, 2.1, false)
  untilStill(camera)
  near(edges(camera, thing, 2.1).right, 1920 - 352 - 16, 1, 'il bordo destro')
})

test('AS-59: ciò che si vede già, o che la scheda non copre, non sposta niente', () => {
  const camera = look()
  camera.covered(CARD)
  // in mezzo alla sala; metà fuori dallo schermo a sinistra; metà sotto la barra in basso
  for (const thing of [{ minX: 60, maxX: 61, minZ: 75, maxZ: 76 }, { minX: 45, maxX: 48, minZ: 75, maxZ: 76 }, { minX: 60, maxX: 61, minZ: 80, maxZ: 84 }]) {
    camera.reveal(thing, 2, false)
    assert.equal(camera.tick(1 / 60), 'still')
  }
  camera.covered(BARS)
  camera.reveal({ minX: 72, maxX: 75, minZ: 75, maxZ: 76 }, 2, false)
  assert.equal(camera.tick(1 / 60), 'still', 'senza scheda non si scivola mai')
})

test('AS-59: una cosa più larga dello spazio che resta finisce in mezzo', () => {
  const camera = look(), wide = { minX: 61, maxX: 66, minZ: 74, maxZ: 75 }
  camera.place({ x: 62, z: 75, distance: 5, turn: 0 })
  camera.covered(CARD)
  camera.reveal(wide, 1, false)
  untilStill(camera)
  const { left, right } = edges(camera, wide, 1)
  assert.ok(right - left > 1568)
  near((left + right) / 2, 784, 1, 'il mezzo')
})

test('AS-107: con «riduci movimento» la vista non scivola: salta', () => {
  const camera = look(), thing = { minX: 70, maxX: 71, minZ: 75, maxZ: 77 }
  camera.covered(CARD)
  camera.reveal(thing, 2.1, true)
  near(edges(camera, thing, 2.1).right, 1920 - 352 - 16, 1, 'il bordo destro')
  assert.equal(camera.tick(1 / 60), 'stopped', 'si salva dov’è arrivata')
  assert.equal(camera.tick(1 / 60), 'still')
})

test('formati, 11: un volo finisce con la cosa in mezzo alla parte libera, anche se la scheda si apre a volo già partito', () => {
  /** Il passo più lungo fra due fotogrammi, a seconda di quando si apre la scheda. */
  const longest = [0, 2, 20, 40].map((when) => {
    const camera = look()
    camera.covered(when ? BARS : CARD)
    camera.flyTo({ x: 52, z: 70, distance: 16 }, false)
    let step = 0, before = camera.view.x, frames = 1
    for (; frames < 200; frames++) {
      if (frames === when) camera.covered(CARD)
      if (camera.tick(1 / 60) !== 'moving') break
      step = Math.max(step, Math.abs(camera.view.x - before))
      before = camera.view.x
    }
    assert.ok(frames < 60, `${frames} fotogrammi`)
    const at = camera.toScreen(52, 0, 70)
    near(at.x, 784, 0.01, 'x')
    near(at.y, 534, 0.01, 'y')
    return step
  })
  // il volo cambia arrivo senza scatti: nessun fotogramma fa molta più strada degli altri
  for (const step of longest) assert.ok(step < longest[0] * 1.6, longest.map((one) => one.toFixed(2)).join(' '))
})

test('SC-165: un volo che deve girare la vista gira dalla parte più corta, insieme al resto, e senza scatti', () => {
  for (const [from, way] of [[2.4, -1], [-2.4, 1], [3.9, 1], [0.5, -1], [7, -1]] as const) {
    const camera = look()
    camera.place({ x: 55, z: 72, distance: 14, turn: from })
    camera.fly({ x: 60, z: 75, distance: 28, turn: 0 }, false)
    let before = camera.view.turn, longest = 0, turned = 0, moving = true
    while (moving) {
      moving = camera.tick(1 / 60) === 'moving'
      const step = camera.view.turn - before
      assert.ok(step * way >= -1e-9, `da ${from} gira dalla parte sbagliata`)
      longest = Math.max(longest, Math.abs(step))
      turned += Math.abs(step)
      before = camera.view.turn
    }
    near(turned, Math.min(...[-1, 0, 1, 2].map((rounds) => Math.abs(from - rounds * Math.PI * 2))), 1e-6, `quanto gira da ${from}`)
    assert.ok(longest < (turned / 48) * 1.6, `il passo più lungo è di ${longest} radianti su ${turned}`)
    near(camera.saved().turn, 0, 1e-9, 'l’angolo alla fine')
  }
  // chi non dice da che parte guardare non gira
  const camera = look()
  camera.place({ x: 55, z: 72, distance: 14, turn: 1.1 })
  camera.fly({ x: 60, z: 75, distance: 28 }, false)
  untilStill(camera)
  assert.equal(camera.saved().turn, 1.1)
})

test('negozio-3d, 6.1: con la scheda aperta «tutto il negozio» ci sta lo stesso, nella parte libera', () => {
  const camera = look()
  camera.covered(CARD)
  for (const [turn, nearest] of [[0, 0], [0.7, 0], [0.7, 70]]) {
    camera.place({ x: 60, z: 75, distance: 28, turn })
    camera.fly(camera.framing(LOT, turn, 2, nearest), true)
    const { left, right, up, down } = edges(camera, LOT, 2)
    assert.ok(left >= 0 && right <= 1568 && up >= 44 && down <= 1024, `${left} ${right} ${up} ${down}`)
    near((left + right) / 2, 784, 1, 'il mezzo')
    near((up + down) / 2, 534, 1, 'il mezzo in altezza')
  }
})

test('negozio-3d, 6.1: un’inquadratura non si avvicina più di quanto le si dice, e in una finestra stretta il primo trascinamento non la fa saltare', () => {
  const camera = look(), small = { minX: 60, maxX: 61, minZ: 75, maxZ: 76 }
  assert.ok(camera.framing(small, 0).distance < 5)
  assert.equal(camera.framing(small, 0, 0, 17).distance, 17)
  // con la scheda aperta restano 168 punti: per averci in mezzo tutto il lotto si guarda un punto molto più a est
  const narrow = new Camera()
  narrow.resize(520, 800)
  narrow.setLot(LOT)
  narrow.covered(CARD)
  narrow.fly(narrow.framing(LOT, 0), true)
  const { x } = narrow.saved()
  assert.ok(x > 72 + 10, `${x}`)
  narrow.grab(100, 400)
  narrow.drag(99, 400)
  assert.ok(Math.abs(narrow.saved().x - x) < 1)
})

test('negozio-3d, 6.1: la vista gira e si avvicina intorno a ciò che sta in mezzo alla parte libera', () => {
  const commands: ((camera: Camera) => void)[] = [
    (camera) => camera.rotate(300),
    (camera) => { camera.steer({ right: 0, ahead: 0, turn: 1, closer: 1 }); wait(camera, 0.5); camera.steer({ right: 0, ahead: 0, turn: 0, closer: 0 }) },
  ]
  for (const command of commands) {
    const camera = look()
    camera.covered(CARD)
    const before = camera.ground(784, 534), { turn } = camera.saved()
    command(camera)
    wait(camera, 3)
    const after = camera.ground(784, 534)
    assert.ok(before && after)
    assert.ok(Math.abs(camera.saved().turn - turn) > 0.3)
    near(after.x, before.x, 0.01, 'x')
    near(after.z, before.z, 0.01, 'z')
  }
})

test('negozio-3d, 6.2: dallo schermo al pavimento e ritorno si torna allo stesso punto, da ogni lato', () => {
  for (const turn of [0, 0.4, Math.PI / 2, 3, -2]) for (const distance of [5, 28, 60]) {
    const camera = look()
    camera.place({ x: 58, z: 77, distance, turn })
    for (const [x, y] of [[0, 1080], [1920, 1080], [960, 540], [400, 700]]) {
      const ground = camera.ground(x, y)
      assert.ok(ground)
      const back = camera.toScreen(ground.x, 0, ground.z)
      near(back.x, x, 1e-6, 'x')
      near(back.y, y, 1e-6, 'y')
    }
  }
})

test('CO-40: ogni punto del negozio si disegna dove lo trova il puntatore, anche se la vista è appena saltata da un’altra parte', () => {
  // sempre lo stesso occhio, come nel gioco: un fotogramma non deve ricordarsi di quello prima
  const camera = look(), eye = new Eye()
  for (const view of [{ x: 60, z: 75, distance: 28, turn: 0 }, { x: 52, z: 68, distance: 6, turn: 1.3 }, { x: 66, z: 80, distance: 60, turn: -2 }]) {
    camera.place(view)
    lookThrough(eye, camera, ...FULL_HD)
    for (const [x, y, z] of [[view.x, 0, view.z], [view.x - 1, 0, view.z + 1], [view.x + 1.5, 2, view.z], [view.x, 3.2, view.z - 2]] as const) {
      const drawn = new Vector3(x, y, z).project(eye), pointed = camera.toScreen(x, y, z)
      near(((drawn.x + 1) / 2) * FULL_HD[0], pointed.x, 0.001, 'x')
      near(((1 - drawn.y) / 2) * FULL_HD[1], pointed.y, 0.001, 'y')
    }
  }
})

test('formati, 9: `turn` è da che parte sta la telecamera: 0 a sud, un quarto di giro a est', () => {
  const camera = look()
  assert.ok(camera.eye().z > 75 && Math.abs(camera.eye().x - 60) < 1e-9)
  camera.place({ x: 60, z: 75, distance: 28, turn: Math.PI / 2 })
  assert.ok(camera.eye().x > 60 && Math.abs(camera.eye().z - 75) < 1e-9)
  // da sud l'est è a destra e il nord è in alto
  camera.place({ x: 60, z: 75, distance: 28, turn: 0 })
  const middle = camera.toScreen(60, 0, 75), east = camera.toScreen(61, 0, 75), north = camera.toScreen(60, 0, 74), above = camera.toScreen(60, 1, 75)
  assert.ok(east.x > middle.x && north.y < middle.y && above.y < middle.y)
})

test('AS-59: l’angolo che si salva resta fra −π e π anche dopo tanti giri, e la vista è la stessa', () => {
  const camera = look()
  for (let i = 0; i < 30; i++) camera.rotate(400)
  wait(camera, 5)
  const saved = camera.saved(), again = look()
  assert.ok(Math.abs(saved.turn) <= Math.PI)
  again.place(saved)
  near(again.eye().x, camera.eye().x, 1e-3, 'x')
  near(again.eye().z, camera.eye().z, 1e-3, 'z')
})

test('negozio-3d, 6.1: la vista arriva piano: in un sessantesimo di secondo fa il 12% della strada', () => {
  const camera = look()
  camera.zoom(5, 960, 540)
  const { distance } = camera.saved()
  camera.tick(1 / 60)
  near(camera.view.distance, 28 + (distance - 28) * 0.12, 1e-9, 'la distanza')
})

test('negozio-3d, 6.1: a 60 e a 120 fotogrammi al secondo la vista si muove allo stesso modo', () => {
  const [slow, fast] = [60, 120].map((rate) => {
    const camera = look()
    camera.steer({ right: 1, ahead: 0, turn: 1, closer: 1 })
    for (let i = 0; i < rate / 4; i++) camera.tick(1 / rate)
    return camera.saved()
  })
  near(slow.turn, fast.turn, 1e-9, 'angolo')
  near(slow.distance, fast.distance, 1e-9, 'distanza')
  near(slow.x, fast.x, 0.05, 'x')
})
