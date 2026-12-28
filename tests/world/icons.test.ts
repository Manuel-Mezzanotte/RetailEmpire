// Le icone sopra gli arredi (docs/tecnica/negozio-3d.md, 4.5; AS-103, SC-132): quali si vedono, dove stanno, quale si clicca.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture } from '../../src/catalog'
import type { FurnitureLook } from '../../src/shared/frame'
import type { Head } from '../../src/world/above'
import { Camera } from '../../src/world/camera'
import { cellsOf, standing } from '../../src/world/grid'
import type { From, Placed } from '../../src/world/icons'
import { Icons } from '../../src/world/icons'
import type { ShownFurniture } from '../../src/world/shop-copy'
import { layOut } from '../../src/world/signs'
import { furniture } from './shop'

/** Il riquadro di un'icona è di 36 punti, a ogni distanza. */
const BODY = 36, FRAME = 1 / 60
const shown = (slot: number, now: FurnitureLook, icon: ShownFurniture['icon'], shelf?: number): ShownFurniture => ({ slot, now, icon, shelf })
const CHECKOUT = furniture(54, 'checkout-compact', 1, [9, 9, 2]), SHELF = furniture(7, 'wall-shelf-small', 1, [5, 2, 2]), PARCEL = furniture(8, 'gondola-small', 1, [5, 6, 0], { state: 'parcel' })

/** Un negozio con questi arredi, e le sue icone. */
function shopOf(...all: ShownFurniture[]) {
  const copy = new Map(all.map((one) => [one.slot, one])), icons = new Icons(), camera = new Camera()
  camera.resize(1280, 720)
  const at = (slot: number) => { const one = copy.get(slot); return one ? { look: one.now, at: standing(one.now.place, getFurniture(one.now.model)) } : null }
  const from = (more: Partial<From> = {}): From => ({ floor: 0, calm: false, toScreen: (x, y, z) => camera.toScreen(x, y, z), scale: camera.scale, heads: [], busy: new Set(), high: () => undefined, ...more })
  return {
    copy, icons, camera,
    /** Si guarda un arredo, da lontano `distance` metri e girati di tanti gradi: 0 da sud, 90 da est. */
    look({ place, model }: FurnitureLook, distance = 28, degrees = 0): void { const { x, z } = standing(place, getFurniture(model)); camera.place({ x, z, distance, turn: (degrees * Math.PI) / 180, floor: 0 }) },
    /** Passano tanti secondi. */
    pass(seconds: number, more: Partial<From> = {}): readonly Placed[] { for (let i = 0; i < Math.round(seconds / FRAME); i++) icons.update(copy, at, FRAME, from(more)); return icons.placed },
    /** Passa un fotogramma. `true`: qualcosa si muove ancora. */
    next: (more: Partial<From> = {}): boolean => icons.update(copy, at, FRAME, from(more)),
  }
}
/** Il mezzo del riquadro. */
const middle = ({ left, top }: Placed): [x: number, y: number] => [left + BODY / 2, top + BODY / 2]

test('AS-103: ogni arredo con un problema ha sopra una sola icona, e gli altri niente; quando è sistemato sparisce da sola', () => {
  const shop = shopOf(shown(1, CHECKOUT, 'unserved'), shown(2, SHELF, 'empty', 3), shown(3, PARCEL, 'build'), shown(4, furniture(9, 'wall-shelf-small', 2, [6, 2, 2]), null)), kinds = () => shop.icons.placed.map(({ icon }) => icon).sort()
  shop.pass(1)
  assert.deepEqual(kinds(), ['build', 'empty', 'unserved'])
  // finite le buste, sopra la stessa cassa ce n'è un'altra, non due
  shop.copy.set(1, shown(1, CHECKOUT, 'empty', 1))
  shop.pass(FRAME)
  assert.deepEqual(kinds(), ['build', 'empty', 'empty'])
  shop.copy.set(1, shown(1, CHECKOUT, null))
  shop.pass(0.3)
  assert.deepEqual(kinds(), ['build', 'empty'])
  // un arredo venduto si porta via la sua, subito
  shop.copy.delete(2)
  shop.pass(FRAME)
  assert.deepEqual(kinds(), ['build'])
  // e a un altro nello stesso posto dei messaggi non resta quella di prima
  shop.copy.set(3, shown(3, furniture(99, 'wall-shelf-small', 3, [5, 5, 2]), null))
  shop.pass(FRAME)
  assert.deepEqual(kinds(), [])
})

test('AS-103: cliccando un’icona si arriva all’arredo da sistemare e, se manca la merce, al suo ripiano; fuori dall’icona no', () => {
  const shop = shopOf(shown(1, CHECKOUT, 'unserved'), shown(2, SHELF, 'empty', 3))
  shop.look(CHECKOUT)
  const [shelf, checkout] = shop.pass(1), at = (one: Placed, right = 0, down = 0) => shop.icons.at(middle(one)[0] + right, middle(one)[1] + down)
  assert.deepEqual([at(shelf), at(checkout)], [{ furniture: 7, shelf: 3 }, { furniture: 54 }])
  assert.deepEqual([at(shelf, 20, -20), at(shelf, 0, 27)], [{ furniture: 7, shelf: 3 }, { furniture: 7, shelf: 3 }], 'nell’angolo, e sulla punta')
  assert.deepEqual([at(shelf, 23), at(shelf, -23), at(shelf, 0, -23), at(shelf, 0, 31)], [null, null, null, null])
  // adesso è vuoto un altro ripiano
  shop.copy.set(2, shown(2, SHELF, 'empty', 1))
  shop.next()
  assert.deepEqual(at(shelf), { furniture: 7, shelf: 1 })
  // chi sta sparendo non si clicca più
  shop.copy.set(2, shown(2, SHELF, null))
  shop.next()
  assert.equal(shop.icons.placed.length, 2)
  assert.equal(at(shelf), null)
})

test('AS-103: di due icone una sull’altra si vede e si clicca quella più vicina a chi guarda', () => {
  const near = furniture(8, 'wall-shelf-small', 2, [5, 4, 2]), shop = shopOf(shown(2, near, 'empty', 1), shown(1, SHELF, 'empty', 1))
  shop.look(SHELF, 92)
  const [back, front] = shop.pass(1)
  assert.ok(front.y > back.y && front.y - back.y < BODY && front.left === back.left, 'non sono una sull’altra')
  assert.deepEqual(shop.icons.at(...middle(front)), { furniture: 8, shelf: 1 })
  shop.look(SHELF, 92, 180)
  shop.pass(1)
  assert.deepEqual(shop.icons.at(...middle(shop.icons.placed[1])), { furniture: 7, shelf: 1 }, 'visti da dietro si scambiano')
})

test('AS-103: da vicino e da lontano è grande uguale, e la sua punta indica l’arredo', () => {
  const shop = shopOf(shown(1, CHECKOUT, 'unserved'), shown(2, SHELF, 'empty', 3), shown(3, PARCEL, 'build'))
  for (const [kind, look, high] of [['unserved', CHECKOUT, 1.2], ['empty', SHELF, 2], ['build', PARCEL, 0.9]] as const) for (const distance of [6, 13, 20, 28, 60, 92]) for (let degrees = 0; degrees < 360; degrees += 15) {
    shop.look(look, distance, degrees)
    shop.pass(0.5, { high: (one) => (one === 3 ? 0.9 : undefined) })
    const icon = shop.icons.placed.find((one) => one.icon === kind)
    assert.ok(icon && icon.size === 1 && icon.alpha === 1 && Math.abs(icon.y - icon.top - BODY - 8) < 1e-9)
    // il punto indicato sta fra gli spigoli dell'arredo, visti sullo schermo; da lontano l'arredo è più piccolo dell'icona
    const { x, z, width, depth } = standing(look.place, getFurniture(look.model)), corners = [-0.5, 0.5].flatMap((right) => [-0.5, 0.5].flatMap((down) => [0, high].map((up) => shop.camera.toScreen(x + right * width, up, z + down * depth))))
    const out = Math.max(Math.min(...corners.map((one) => one.x)) - icon.x, icon.x - Math.max(...corners.map((one) => one.x)), Math.min(...corners.map((one) => one.y)) - icon.y - 3, icon.y - Math.max(...corners.map((one) => one.y)))
    assert.ok(out <= (distance > 28 ? 30 : distance > 20 ? 8 : 1), `${look.model} da ${distance} metri, girati di ${degrees} gradi: indica ${out.toFixed(0)} punti fuori dall’arredo`)
  }
})

/** La testa di chi sta in un punto, senza aria intorno: larga 54 centimetri, dal mento a 1,15 alla cima a 1,7. */
const skull = (camera: Camera, x: number, z: number) => { const top = camera.toScreen(x, 1.7, z); return { x: top.x, half: 0.27 * camera.scale, top: top.y, bottom: camera.toScreen(x, 1.15, z).y } }

test('AS-83: sopra una cassa l’icona non sta sulla testa di chi serve né di chi paga, da qualunque parte si guardi fino alla distanza normale', () => {
  const shop = shopOf(shown(1, CHECKOUT, 'unserved')), { x, z } = standing(CHECKOUT.place, getFurniture('checkout-compact'))
  for (const distance of [6, 13, 20, 28]) for (let degrees = 0; degrees < 360; degrees += 5) {
    shop.look(CHECKOUT, distance, degrees)
    const [{ left, top, y }] = shop.pass(1)
    for (const post of [z + 1, z - 1]) {
      const head = skull(shop.camera, x, post), apart = Math.max(left - head.x - head.half, head.x - head.half - left - BODY)
      // un'icona sta sopra la testa anche se non la tocca: nei 25 centimetri più su
      assert.ok(apart > 0 || y < head.top - 0.25 * shop.camera.scale || top > head.bottom, `da ${distance} metri, girati di ${degrees} gradi`)
    }
  }
})

test('AS-83: chi si ferma dietro uno scaffale lo fa scostare; chi passa no, e nemmeno chi sta davanti', () => {
  const shop = shopOf(shown(2, SHELF, 'empty', 1)), [cell] = cellsOf(SHELF.place, getFurniture(SHELF.model)), x = cell.col - 0.5, z = cell.row + 0.5
  /** Il cliente fermo davanti ai ripiani. */
  const heads = (): Head[] => { const { top, ...head } = skull(shop.camera, x, z); return [{ ...head, top: top - 0.3 * shop.camera.scale }] }
  shop.look(SHELF, 14)
  const [alone] = shop.pass(1), [front] = shop.pass(1, { heads: heads() })
  assert.equal(front.left, alone.left, 'da davanti l’icona sta già più su della sua testa')
  shop.look(SHELF, 14, 180)
  const [before] = shop.pass(1), [behind] = shop.pass(1, { heads: heads() }), head = skull(shop.camera, x, z)
  assert.ok(Math.abs(before.left + BODY / 2 - head.x) < 1, 'la prova non mette nessuno dietro')
  assert.ok(Math.max(behind.left - head.x - head.half, head.x - head.half - behind.left - BODY) > 0, 'gli resta sulla testa')
  // e quando se ne va torna al suo posto da sola, anche se intorno non si muove niente
  let frames = 0
  while (shop.next() && frames < 600) frames++
  assert.ok(frames > 48 && frames < 150 && shop.icons.placed[0].left === before.left, `dopo ${frames} fotogrammi è a ${shop.icons.placed[0].left - before.left} punti dal suo posto`)
})

test('AS-103: un pacco chiuso ha la chiave appena sopra le sue scatole; mentre qualcuno lo monta c’è il tempo che manca, e l’icona no', () => {
  const shop = shopOf(shown(3, PARCEL, 'build'))
  shop.look(PARCEL, 14)
  const [closed] = shop.pass(1, { high: () => 0.9 }), box = shop.camera.toScreen(standing(PARCEL.place, getFurniture(PARCEL.model)).x, 0.9, standing(PARCEL.place, getFurniture(PARCEL.model)).z)
  assert.ok(Math.abs(closed.x - box.x) < 1e-9 && Math.abs(closed.y - box.y) < 3)
  assert.equal(shop.pass(0.5, { busy: new Set([3]) }).length, 0)
  assert.equal(shop.pass(0.5).length, 1, 'chi lo stava montando se n’è andato: la chiave torna')
})

test('AS-103: chi guarda un altro piano non vede le icone di questo', () => {
  const shop = shopOf(shown(2, SHELF, 'empty', 1))
  assert.equal(shop.pass(1, { floor: 1 }).length, 0)
  assert.equal(shop.pass(1).length, 1)
})

test('AS-103: compare crescendo e svanisce in un attimo, poi non chiede più fotogrammi; con «riduci movimento» c’è e basta (AS-107)', () => {
  const shop = shopOf(shown(2, SHELF, 'empty', 1)), sizes: number[] = []
  let frames = 0
  for (; shop.next(); frames++) sizes.push(shop.icons.placed[0].size)
  assert.ok(frames > 5 && frames < 20 && sizes.every((size, i) => size > (i ? sizes[i - 1] : 0.55) && size <= 1), sizes.join(' '))
  assert.deepEqual([shop.next(), shop.icons.placed[0].size, shop.icons.placed[0].alpha], [false, 1, 1], 'a gioco fermo si ridisegnerebbe per sempre')
  shop.copy.set(2, shown(2, SHELF, null))
  shop.next()
  const { alpha } = shop.icons.placed[0]
  assert.ok(alpha > 0.5 && alpha < 1)
  // il problema torna mentre sta svanendo: ricompare da lì, senza sparire
  shop.copy.set(2, shown(2, SHELF, 'empty', 1))
  shop.next()
  assert.ok(shop.icons.placed[0].alpha > alpha)
  const calm = shopOf(shown(2, SHELF, 'empty', 1))
  assert.deepEqual([calm.next({ calm: true }), calm.icons.placed[0].size, calm.icons.placed[0].alpha], [false, 1, 1])
  calm.copy.set(2, shown(2, SHELF, null))
  calm.next({ calm: true })
  assert.equal(calm.icons.placed.length, 0)
})

test('AS-101, AS-103: una scritta che coprirebbe un’icona le sta sopra, e si leggono tutte e due', () => {
  const icon = { left: 480, right: 516, top: 260, bottom: 304 }, tops = (x: number, y: number) => layOut([{ text: 'Arriva tra 2 ore', x, y }], () => 120, [icon]).map(({ top }) => top)
  // la scritta è alta 24 e lascia 3 punti d'aria
  assert.deepEqual(tops(500, 300), [260 - 3 - 24])
  // accanto, sopra e sotto resta dov'è: 28 punti più su del suo punto
  assert.deepEqual([tops(579, 300), tops(417, 300), tops(500, 261), tops(500, 335)], [[272], [272], [233], [307]])
})
