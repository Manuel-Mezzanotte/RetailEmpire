import assert from 'node:assert/strict'
import test from 'node:test'
import { Camera, tiltAt } from '../../src/world/camera'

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

test('formati, 11: con la scheda aperta ciò che si guarda sta al centro della parte libera dello schermo', () => {
  const camera = look()
  camera.covered({ top: 60, right: 420, bottom: 90, left: 0 })
  const at = camera.toScreen(60, 0, 75)
  near(at.x, 750, 1e-6, 'x')
  near(at.y, 525, 1e-6, 'y')
  // e tutto il lotto ci sta lo stesso, nella parte libera
  camera.place({ ...camera.framing(LOT, 0.7), turn: 0.7 })
  for (const x of [LOT.minX, LOT.maxX]) for (const z of [LOT.minZ, LOT.maxZ]) {
    const corner = camera.toScreen(x, 0, z)
    assert.ok(corner.x >= 0 && corner.x <= 1500 && corner.y >= 60 && corner.y <= 990, `angolo a ${corner.x}, ${corner.y}`)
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
