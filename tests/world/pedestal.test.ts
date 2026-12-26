// Il piedistallo delle miniature (docs/tecnica/negozio-3d.md, 4.6): che cosa si inquadra. Come viene l'immagine lo guarda `miniatures.game.ts`.
import assert from 'node:assert/strict'
import test from 'node:test'
import { Box2, Box3, Texture, Vector2, Vector3 } from 'three'
import { FURNITURE, getFurniture } from '@/catalog'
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

/** Un arredo sul piedistallo: quanto dista l'occhio dal suo centro, e dove cade nel riquadro, che va da −1 a 1. */
interface Shown { readonly away: number; readonly drawn: Box2 }

async function onPedestal(): Promise<(id: string) => Shown> {
  const library = new Library(diskModels(), () => {}), pedestal = new Pedestal({ ...LEVELS.high, shadow: 0 }, new Texture()), seen = new Map<string, Shown>()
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
