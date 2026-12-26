// Il camion disegnato davvero (docs/tecnica/negozio-3d.md, 4.5): dove sta, come gli si accende il contorno, e la sua ombra che non resta lì
// quando riparte. Il negozio è quello finto di `/dev/style`: il suo primo camion scarica ventisei secondi dopo l'apertura.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { TRUCK_STAY, TRUCK_WAY } from '../../src/catalog'
import { Camera } from '../../src/world/camera'
import { Library } from '../../src/world/models'
import { withPage } from '../setup/browser'
import { diskModels } from './disk'
import { changed, colorsAt, photo, still, stillShop } from './pictures'

/** La finestra di `withPage`. */
const SIZE = { width: 1280, height: 720 }
const GOES = TRUCK_WAY.goes.reduce((sum, { lasts }) => sum + lasts / 1000, 0), STAY = TRUCK_STAY / 1000
/** Quando si apre la pagina: il camion non è ancora partito, è fermo allo scarico da due secondi, o sta per ripartire. */
const BEFORE = 8, PARKED = 26 + 2, LEAVING = 26 + STAY - 1
type View = Parameters<Camera['place']>[0]
const pageOf = (view: View, quality: string, from: number): string => `/dev/style?quality=${quality}&from=${from}&${Object.entries(view).map(([name, value]) => `${name}=${value}`).join('&')}`
const cameraAt = (view: View): Camera => { const camera = new Camera(); camera.resize(SIZE.width, SIZE.height); camera.place(view); return camera }

const library = new Library(diskModels(), (key) => { assert.fail(`manca ${key}`) })
await library.want({ vehicles: true })
const { at, index } = library.vehicles?.pieces.get('truck')?.near.opaque ?? assert.fail('manca il camion')
const truck = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3)).setIndex(new BufferAttribute(index, 1)), new MeshBasicMaterial())
// fermo in (70; 75,5) e girato a nord
truck.position.set(70, 0, 75.5)
truck.rotation.y = Math.PI
truck.updateMatrixWorld()

/** I punti dello schermo, uno ogni `every`, divisi fra quelli in cui c'è il camion e quelli che gli stanno lontani almeno mezzo metro. */
function split(view: View, every: number): { on: number[][]; off: number[][] } {
  const camera = cameraAt(view), caster = new Raycaster(), way = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 }, on: number[][] = [], off: number[][] = []
  for (let y = every; y < SIZE.height; y += every) for (let x = every; x < SIZE.width; x += every) {
    const { ox, oy, oz, dx, dy, dz } = camera.ray(x, y, way)
    caster.set(new Vector3(ox, oy, oz), new Vector3(dx, dy, dz).normalize())
    if (caster.intersectObject(truck).length) { on.push([x, y]); continue }
    // dove lo sguardo passa vicino al camion: le porte aperte, l'ombra morbida sotto
    let near = false
    for (let high = 0; high <= 3; high += 0.1) {
      const part = (high - oy) / dy
      near ||= Math.abs(ox + dx * part - 70) < 1.55 && Math.abs(oz + dz * part - 75.5) < 3.65
    }
    if (!near) off.push([x, y])
  }
  return { on, off }
}
/** In quale parte di questi punti due fotografie sono diverse. */
async function different(page: Page, one: Buffer, other: Buffer, points: readonly (readonly number[])[]): Promise<number> {
  const [a, b] = [await colorsAt(page, one, points), await colorsAt(page, other, points)]
  return a.filter((color, i) => color.reduce((sum, value, k) => sum + Math.abs(value - b[i][k]), 0) > 12).length / points.length
}

interface Box { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }
const SCREEN: Box = { left: 0, top: 0, right: SIZE.width, bottom: SIZE.height }
/** Il rettangolo dello schermo in cui due fotografie sono diverse, cercando solo qui dentro. */
const boxOf = (page: Page, one: Buffer, other: Buffer, within = SCREEN): Promise<Box> => page.evaluate(async ({ pictures, within }) => {
  const [a, b] = await Promise.all(pictures.map(async (picture) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(image.width, image.height).getContext('2d')
    pen?.drawImage(image, 0, 0)
    return pen?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray()
  }))
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (let y = Math.max(0, within.top); y < Math.min(720, within.bottom); y++) for (let x = Math.max(0, within.left); x < Math.min(1280, within.right); x++) {
    const i = (y * 1280 + x) * 4
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) <= 40) continue
    box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y)
  }
  return box
}, { pictures: [one, other].map((picture) => picture.toString('base64')), within })
/** Fa andare il gioco per tanti secondi veri, e lo ferma di nuovo. */
async function letGo(page: Page, seconds: number): Promise<Buffer> {
  await page.keyboard.press('Space')
  await page.waitForTimeout(seconds * 1000)
  await page.keyboard.press('Space')
  return still(page)
}

test('AS-101: il camion fermo allo scarico è disegnato proprio dove dice la vista, girato a nord, da vicino e da lontano', async () => {
  // a qualità bassa non ci sono ombre: cambia solo ciò che copre il camion. A 11 metri si vede la forma vicina, a 27 quella lontana
  for (const [distance, turn] of [[11, 0.5], [27, 2.4]] as const) {
    const view = { x: 70, z: 76, distance, turn }, { on, off } = split(view, 9)
    assert.ok(on.length > 150 && off.length > 1_000, `${on.length} punti sul camion e ${off.length} fuori`)
    let empty: Buffer | null = null
    await withPage(pageOf(view, 'low', BEFORE), async (page) => { empty = await stillShop(page) })
    await withPage(pageOf(view, 'low', PARKED), async (page) => {
      const there = await stillShop(page), covered = await different(page, empty ?? assert.fail(), there, on), around = await different(page, empty ?? assert.fail(), there, off)
      assert.ok(covered > 0.97, `da ${distance} metri si vede solo il ${Math.round(covered * 100)}% del camion`)
      assert.ok(around < 0.02, `da ${distance} metri cambia anche il ${Math.round(around * 100)}% di ciò che gli sta intorno`)
    })
  }
})

test('SC-35, SC-36: passandoci sopra il camion si accende intorno, cliccandolo resta acceso, e il contorno lo segue mentre se ne va', async () => {
  // si vedono il passaggio e la strada, fin dove il camion arriva in pochi secondi; sul pavimento scelto non ci passa mai
  const view = { x: 68, z: 80, distance: 26, turn: 0.3 }, { on, off } = split(view, 6), roof = cameraAt(view).toScreen(70, 2.75, 76), floor = cameraAt(view).toScreen(63.5, 0, 81.5)
  let before: Buffer | null = null
  await withPage(pageOf(view, 'low', BEFORE), async (page) => { before = await stillShop(page) })
  const empty: Buffer = before ?? assert.fail()
  await withPage(pageOf(view, 'low', LEAVING), async (page) => {
    const bare = await stillShop(page), lit = (now: Buffer): Promise<boolean> => changed(page, bare, now).then((share) => share > 0.0005)
    await page.mouse.move(roof.x, roof.y)
    await photo(page, 'passandoci sopra il camion non si accende', lit)
    // la riga sta sul bordo: in mezzo al camion e lontano da lui non cambia niente
    const over = await still(page), [inside, outside] = [await different(page, bare, over, on), await different(page, bare, over, off)]
    assert.ok(inside < 0.12 && outside < 0.002, `cambia il ${(inside * 100).toFixed(1)}% del camion e il ${(outside * 100).toFixed(1)}% di ciò che gli sta lontano`)
    await page.mouse.click(roof.x, roof.y)
    await page.mouse.move(floor.x, floor.y)
    await photo(page, 'cliccandolo non resta acceso', lit)
    const parked = await boxOf(page, bare, await still(page))
    // riparte: si guarda appena in cima al suo posto si rivede ciò che copriva, e quando succede dipende anche da quanto è carico il Mac
    const top = on.filter(([, y]) => y < parked.top + (parked.bottom - parked.top) / 5)
    let moved = bare
    for (let i = 0; i < 20 && await different(page, empty, moved, top) > 0.1; i++) moved = await letGo(page, 0.6)
    await page.mouse.click(floor.x, floor.y)
    const alone = await photo(page, 'il contorno resta anche senza niente di scelto', async (picture) => (await changed(page, moved, picture)) > 0.0003), line = await boxOf(page, moved, alone)
    // intorno alla riga non passano clienti: ciò che è diverso dal negozio vuoto è il camion
    const body = await boxOf(page, empty, alone, { left: line.left - 25, top: line.top - 25, right: line.right + 25, bottom: line.bottom + 25 }), seen = JSON.stringify({ parked, line, body })
    assert.ok(line.bottom - parked.bottom > 25, `il contorno è rimasto indietro: ${seen}`)
    for (const side of ['left', 'top', 'right'] as const) assert.ok(Math.abs(line[side] - body[side]) < 14, `il contorno non sta intorno al camion: ${seen}`)
    // sotto si vede anche la sua ombra morbida, che sul marciapiede chiaro arriva fino a mezzo metro più in là
    assert.ok(body.bottom - line.bottom > -14 && body.bottom - line.bottom < 28, `il contorno non sta intorno al camion: ${seen}`)
  })
})

test('negozio-3d, 4.5: a qualità Media la sua ombra è a terra quando è fermo, e quando se ne va non resta lì', async () => {
  const view = { x: 71, z: 75.5, distance: 11, turn: 1.2 }, camera = cameraAt(view)
  // il sole viene da sud-ovest: l'ombra vera arriva più in là di quella morbida, dalla parte del prato
  const points: number[][] = []
  for (let z = 73.2; z < 77; z += 0.2) { const { x, y } = camera.toScreen(71.7, 0, z); points.push([Math.round(x), Math.round(y)]) }
  let empty: Buffer | null = null
  await withPage(pageOf(view, 'medium', BEFORE), async (page) => { empty = await stillShop(page) })
  await withPage(pageOf(view, 'medium', LEAVING), async (page) => {
    const bright = async (picture: Buffer): Promise<number> => (await colorsAt(page, picture, points)).reduce((sum, color) => sum + color[0] + color[1] + color[2], 0) / points.length
    const bare = await bright(empty ?? assert.fail()), under = await bright(await stillShop(page))
    assert.ok(under < bare * 0.92, `a terra non c’è la sua ombra: ${under} contro ${bare}`)
    const after = await bright(await letGo(page, 1 + GOES * 0.8))
    assert.ok(Math.abs(after - bare) < bare * 0.01, `se n’è andato, e a terra resta la sua ombra: ${after} contro ${bare}`)
  })
})
