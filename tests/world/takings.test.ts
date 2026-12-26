// L'incasso sopra la cassa (docs/tecnica/negozio-3d.md, 4.5): che cosa dice, da dove si vede, come sale, e che non copre chi è alla cassa.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Camera } from '../../src/world/camera'
import type { StandingFurniture } from '../../src/world/furniture'
import { Library } from '../../src/world/models'
import { layOut } from '../../src/world/signs'
import type { Seen } from '../../src/world/takings'
import { Takings } from '../../src/world/takings'
import { diskModels } from './disk'
import { furniture } from './shop'

const TILL = 5
const library = new Library(diskModels(), (key) => { assert.fail(`manca ${key}`) })
await library.want({ furniture: ['checkout-compact'] })
const model = library.furniture('checkout-compact')
assert.ok(model)
const checkout: StandingFurniture = { look: furniture(TILL, 'checkout-compact', 1, [5, 5, 2]), at: { x: 60, z: 74, turn: 0, width: 1, depth: 1 }, model }
/** Il punto più alto della cassa: lo schermo e il cartello con il numero stanno sopra il piano. */
const TOP = highest(model.near.opaque?.at ?? new Float32Array())
const standing = (slot: number) => (slot === TILL ? checkout : null)
/** La quota più alta fra tanti punti. */
function highest(at: ArrayLike<number>): number { let top = 0; for (let i = 1; i < at.length; i += 3) top = Math.max(top, at[i]); return top }
/** La telecamera sulla cassa, da vicino o da lontano, girata di tanti gradi. */
function seen(distance: number, degrees = 0, more: Partial<Seen> = {}): Seen & { readonly toScreen: (x: number, y: number, z: number) => { x: number; y: number } } {
  const camera = new Camera()
  camera.resize(1440, 900)
  Object.assign(camera.view, { x: 60, z: 74, distance, turn: (degrees * Math.PI) / 180 })
  return { floor: 0, distance, language: 'it', calm: false, toScreen: (x, y, z) => camera.toScreen(x, y, z), scale: camera.scale, ...more }
}
const paid = (total = 1300): Takings => { const takings = new Takings(); takings.add(TILL, total); return takings }

test('AS-102: quando un cliente paga compare «+13,00 €», nella lingua di chi gioca, fino alla distanza normale e mai da più lontano', () => {
  const takings = paid(), said = (from: Seen): string[] => takings.signs(standing, from).map(({ text }) => text.replaceAll('\u00a0', '~'))
  assert.deepEqual(said(seen(28)), ['+13,00~€'])
  assert.deepEqual(said(seen(9)), ['+13,00~€'])
  assert.deepEqual(said(seen(28, 0, { language: 'en' })), ['+€13.00'])
  assert.deepEqual(said(seen(29)), [])
  assert.deepEqual(said(seen(28, 0, { floor: 1 })), [], 'si vede anche da un altro piano')
  assert.deepEqual(new Takings().signs(standing, seen(28)), [])
  // la cassa che ha incassato è stata tolta
  assert.deepEqual(takings.signs(() => null, seen(28)), [])
})

test('AS-102: sale piano, senza mai tornare giù, e svanisce in meno di due secondi', () => {
  const takings = paid(), from = seen(20), ys: number[] = [], alphas: number[] = []
  let seconds = 0
  for (; takings.update(1 / 60); seconds += 1 / 60) for (const { y, alpha } of takings.signs(standing, from)) { ys.push(y); alphas.push(alpha ?? 1) }
  assert.ok(seconds > 1.5 && seconds < 2, `dura ${seconds.toFixed(1)} secondi`)
  assert.deepEqual(takings.signs(standing, from), [])
  const steps = ys.slice(1).map((y, i) => ys[i] - y)
  assert.ok(steps.every((step) => step >= 0 && step < 1), 'torna giù, o fa uno scatto')
  assert.ok(ys[0] - ys[ys.length - 1] > 15, 'non sale')
  // compare e svanisce un po' alla volta, e in mezzo si legge bene per un secondo
  assert.ok(alphas[0] < 0.2 && alphas[alphas.length - 1] < 0.1)
  assert.ok(alphas.every((alpha, i) => i === 0 || Math.abs(alpha - alphas[i - 1]) < 0.16))
  assert.ok(alphas.filter((alpha) => alpha === 1).length > 55, 'si legge troppo poco')
})

test('AS-102, AS-107: con «riduci movimento» compare e basta: sta fermo, si vede tutto, e poi non c’è più', () => {
  const takings = paid(), from = seen(20, 0, { calm: true }), first = takings.signs(standing, from)
  assert.equal(first.length, 1)
  while (takings.update(1 / 60)) assert.deepEqual(takings.signs(standing, from), first)
  assert.equal(first[0].alpha, 1)
})

test('AS-102: una cassa mostra un numero alla volta, quello dell’ultimo scontrino; due casse ne mostrano due', () => {
  const takings = paid(160), all = (): string[] => takings.signs(() => checkout, seen(20)).map(({ text }) => text)
  takings.update(0.5)
  takings.add(TILL, 480)
  assert.deepEqual(all(), ['+4,80\u00a0€'])
  takings.add(9, 200)
  assert.deepEqual(all(), ['+4,80\u00a0€', '+2,00\u00a0€'])
})

test('AS-83, AS-102: il numero non copre chi paga né chi serve, da qualunque parte si guardi, da vicino e da lontano; e sta appena sopra la cassa', () => {
  const width = 66
  let before = 0
  for (const distance of [6, 13, 20, 28]) for (let degrees = 0; degrees < 360; degrees += 5) {
    const from = seen(distance, degrees), [card] = layOut(paid(160).signs(standing, from), () => width), bottom = card.top + 24, cash = from.toScreen(60, TOP, 74).y
    // stanno a un metro dal mezzo della cassa, uno davanti e uno dietro; una testa è larga 54 centimetri, e va da 1,15 a 1,7 metri
    for (const z of [75, 73]) {
      const top = from.toScreen(60, 1.7, z), chin = from.toScreen(60, 1.15, z), apart = Math.abs(top.x - (card.left + width / 2)) - width / 2 - 0.27 * from.scale
      assert.ok(apart > 0 || bottom < top.y || card.top > chin.y, `a ${distance} metri, girati di ${degrees} gradi, copre una testa`)
    }
    // da qualunque parte si guardi non sta mai lontano: al massimo all'altezza della testa di chi c'è dietro
    assert.ok(cash - bottom > 1 && cash - bottom < 1.1 * from.scale + 5, `a ${distance} metri, girati di ${degrees} gradi, sta ${(cash - bottom).toFixed(0)} punti sopra la cassa`)
    // e girando la vista non salta
    assert.ok(degrees === 0 || Math.abs(cash - bottom - before) < 0.45 * from.scale + 1, `a ${distance} metri, fra ${degrees - 5} e ${degrees} gradi, salta di ${Math.abs(cash - bottom - before).toFixed(0)} punti`)
    before = cash - bottom
  }
})
