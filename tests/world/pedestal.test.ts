// Il piedistallo delle miniature (docs/tecnica/negozio-3d.md, 4.6): che cosa si inquadra. Come viene l'immagine lo guarda `miniatures.game.ts`.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { InstancedBufferGeometry, Mesh, PerspectiveCamera } from 'three'
import { Box2, Box3, Texture, Vector2, Vector3 } from 'three'
import { FURNITURE, PRODUCTS, SUPPLIES, getFurniture } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { shapeKey } from '../../src/world/goods'
import type { Layers } from '../../src/world/layers'
import { Library } from '../../src/world/models'
import { Pedestal, distanceFor, distanceOf } from '../../src/world/pedestal'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { pen } from './pen'

Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => pen().fake }) } })

const COMPANY = { main: '#008577', second: '#ff9433' }
/** Gli arredi che la fase 1 vende in «Costruisci», copiati dal catalogo: codice e kit. */
const SOLD = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door', 'checkout-compact', 'storage-rack-small', 'cold-storage-rack']
const kitOf = (id: string): string => getFurniture(id).kit ?? id

/** Un piedistallo senza scheda grafica: di ciò che si stampa conta solo quante volte si stampa. */
function standing(): { pedestal: Pedestal; printed: () => number } {
  let times = 0
  const sheet = { texture: new Texture(), one: () => { times++ }, dispose: () => {} } as unknown as Layers
  return { pedestal: new Pedestal({ ...LEVELS.high, shadow: 0 }, new Texture(), sheet), printed: () => times }
}

/** Una cosa sul piedistallo: quanto dista l'occhio dal suo centro, e dove cade nel riquadro, che va da −1 a 1. */
interface Shown { readonly away: number; readonly drawn: Box2 }

async function onPedestal(): Promise<(id: string) => Shown> {
  const library = new Library(diskModels(), () => {}), { pedestal } = standing(), seen = new Map<string, Shown>()
  await library.want({ furniture: SOLD })
  for (const id of SOLD) {
    const model = library.furniture(id) ?? assert.fail(id), box = new Box3(), drawn = new Box2(), at = new Vector3()
    pedestal.show(model, COMPANY, distanceOf(id))
    for (const shape of [model.near.opaque, model.near.glass]) {
      for (let i = 0; i < (shape?.at.length ?? 0); i += 3) {
        box.expandByPoint(at.fromArray(shape?.at ?? [], i))
        at.project(pedestal.eye)
        drawn.expandByPoint(new Vector2(at.x, at.y))
      }
    }
    seen.set(id, { away: pedestal.eye.position.distanceTo(box.getCenter(at)), drawn })
  }
  pedestal.dispose()
  return (id) => seen.get(id) ?? assert.fail(id)
}
const wide = ({ drawn }: Shown): number => drawn.max.x - drawn.min.x, tall = ({ drawn }: Shown): number => drawn.max.y - drawn.min.y

test('AS-41: ogni arredo sta tutto dentro la sua miniatura, e il più grande della famiglia la riempie quasi', async () => {
  const seen = await onPedestal()
  for (const id of SOLD) {
    const { min, max } = seen(id).drawn
    // resta libero almeno un ventesimo del riquadro da ogni parte
    for (const end of [min.x, min.y, max.x, max.y]) assert.ok(Math.abs(end) < 0.9, `${id} arriva troppo vicino al bordo: ${JSON.stringify([min, max])}`)
    assert.ok(Math.abs(min.x + max.x) < 0.06 && Math.abs(min.y + max.y) < 0.06, `${id} non è in mezzo: ${JSON.stringify([min, max])}`)
  }
  for (const kit of new Set(SOLD.map(kitOf))) {
    const largest = Math.max(...SOLD.filter((id) => kitOf(id) === kit).map((id) => Math.max(wide(seen(id)), tall(seen(id)))))
    // la cassa è bassa, e in alto ha solo il cartello: dalla distanza che danno le misure del catalogo occupa due terzi del riquadro
    assert.ok(largest > (kit === 'kit-checkout' ? 4 / 3 : 1.5), `${kit}: il più grande occupa ${largest / 2} del riquadro`)
  }
})

test('AS-41: gli arredi di una famiglia si vedono dalla stessa distanza, così si vede chi è più grande', async () => {
  const seen = await onPedestal(), families = Map.groupBy(SOLD, kitOf)
  assert.ok([...families.values()].some((family) => family.length > 1), 'nessuna famiglia da confrontare')
  for (const family of families.values()) for (const id of family) assert.ok(Math.abs(seen(id).away - seen(family[0]).away) < 0.03, id)
  // lo scaffale piccolo è largo la metà del grande, e alto uguale
  assert.ok(wide(seen('wall-shelf-small')) < wide(seen('wall-shelf-large')) * 0.7)
  assert.ok(Math.abs(tall(seen('wall-shelf-small')) / tall(seen('wall-shelf-large')) - 1) < 0.15)
})

test('AS-41: finché un arredo più grande non c’è nel gioco, non rimpicciolisce le miniature della sua famiglia', () => {
  const later = FURNITURE.filter(({ kit, phase }) => kit === kitOf('wall-shelf-large') && phase > 1)
  const largest = Math.max(...later.map(({ width, height, depth }) => distanceFor({ width, height: height / 1000, depth })))
  assert.ok(largest > distanceOf('wall-shelf-large') + 0.5, 'nel catalogo non ce n’è più nessuno più grande: la prova va rifatta con un’altra famiglia')
})

/** Ciò che la fase 1 vende in «Ordina», con le misure vere copiate dai CSV: larghezza, profondità e altezza, in millimetri. */
const GOODS: Readonly<Record<string, readonly [number, number, number]>> = {
  'butter': [106, 66, 42], 'couscous': [140, 42, 196], 'cream': [59, 39, 130], 'eggs': [250, 100, 70], 'flour': [100, 70, 180], 'fresh-milk': [76, 76, 255],
  'fresh-pasta': [170, 55, 140], 'lactose-free-milk': [76, 76, 255], 'mozzarella': [120, 60, 130], 'olive-oil': [70, 70, 300], 'penne': [100, 70, 180], 'polenta': [100, 70, 180],
  'pudding': [70, 70, 80], 'rice': [100, 70, 180], 'ricotta': [110, 110, 70], 'salt': [110, 66, 154], 'spaghetti': [280, 80, 50], 'sugar': [90, 63, 162], 'vinegar': [63, 63, 270],
  'yogurt': [70, 70, 80], 'paper-bags': [320, 200, 30],
}

/** Le confezioni sul piedistallo, una dopo l'altra: dove stanno i loro punti, in metri, l'occhio che le guarda, e quante ce ne sono in scena. */
async function packs(each: (id: CatalogId, points: readonly Vector3[], eye: PerspectiveCamera, count: number) => void): Promise<number> {
  const library = new Library(diskModels(), () => {}), { pedestal, printed } = standing()
  await library.want({ shapes: Object.keys(GOODS).map(shapeKey) })
  for (const id of Object.keys(GOODS)) {
    pedestal.showPack(library.shape(shapeKey(id)), id, COMPANY, () => {})
    const seen: Mesh[] = []
    pedestal.scene.traverse((thing) => { if ('isMesh' in thing && thing.visible && 'aSize' in (thing as Mesh).geometry.attributes) seen.push(thing as Mesh) })
    const { attributes: { position, aSize }, instanceCount } = seen[0].geometry as InstancedBufferGeometry
    const points = Array.from({ length: position.count }, (_, i) => new Vector3(position.getX(i) * aSize.getX(0), position.getY(i) * aSize.getY(0), position.getZ(i) * aSize.getZ(0)))
    each(id, points, pedestal.eye, seen.length * instanceCount)
  }
  pedestal.dispose()
  return printed()
}

test('AS-41: una confezione riempie il suo riquadro, qualunque misura abbia, e ci sta tutta', async () => {
  assert.deepEqual(Object.keys(GOODS).toSorted(), [...PRODUCTS, ...SUPPLIES].filter(({ phase }) => phase === 1).map(({ id }) => id).toSorted())
  const printed = await packs((id, points, eye, count) => {
    const drawn = new Box2().setFromPoints(points.map((point) => { const { x, y } = point.clone().project(eye); return new Vector2(x, y) })), { min, max } = drawn
    assert.equal(count, 1, `${id}: ce n’è rimasta un’altra`)
    for (const end of [min.x, min.y, max.x, max.y]) assert.ok(Math.abs(end) < 0.95, `${id} arriva troppo vicino al bordo: ${JSON.stringify([min, max])}`)
    assert.ok(Math.abs(min.x + max.x) < 0.01 && Math.abs(min.y + max.y) < 0.01, `${id} non è in mezzo: ${JSON.stringify([min, max])}`)
    // intorno resta almeno l'8% del riquadro; un po' di più dove serve posto per l'ombra
    const fills = Math.max(max.x - min.x, max.y - min.y) / 2
    assert.ok(fills > (id === 'paper-bags' ? 0.8 : 0.85) && fills < 0.921, `${id} riempie ${fills} del riquadro`)
    if (['spaghetti', 'ricotta'].includes(id)) assert.ok(fills > 0.919, `${id} riempie solo ${fills} del riquadro`)
  })
  assert.equal(printed, Object.keys(GOODS).length, 'ogni confezione si stampa una volta sola')
})

test('AS-41, AS-32: ogni confezione ha le proporzioni del prodotto vero, e il suo lato più lungo è un metro: così la luce e l’ombra sono quelle degli arredi', () => packs((id, points) => {
  const [width, , height] = GOODS[id], size = new Box3().setFromPoints([...points]).getSize(new Vector3())
  assert.ok(Math.abs(size.x / size.y / (width / height) - 1) < 0.03, `${id}: ${size.x} × ${size.y}`)
  assert.ok(Math.abs(Math.max(size.x, size.y, size.z) - 1) < 0.03, `${id}: ${size.x} × ${size.y} × ${size.z}`)
}).then(() => {}))
