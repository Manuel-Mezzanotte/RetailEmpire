// L'incasso accanto allo schermo della cassa (docs/tecnica/negozio-3d.md, 4.5): che cosa dice, da dove si vede, come sale, e che non sta sopra
// chi è alla cassa.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Camera } from '../../src/world/camera'
import { Library } from '../../src/world/models'
import { layOut } from '../../src/world/signs'
import type { Seen } from '../../src/world/takings'
import { Takings } from '../../src/world/takings'
import { diskModels } from './disk'
import { furniture } from './shop'

const TILL = 5
const library = new Library(diskModels(), (key) => { assert.fail(`manca ${key}`) })
await library.want({ furniture: ['checkout-compact'] })
const points = library.furniture('checkout-compact')?.near.opaque?.at
assert.ok(points)
const checkout = { look: furniture(TILL, 'checkout-compact', 1, [5, 5, 2]), at: { x: 60, z: 74, turn: 0, width: 1, depth: 1 } }
/** Lo schermo della cassa e il cubo con il suo numero, punto per punto: tutto ciò che sta più su di un metro. */
const screens = Array.from({ length: points.length / 3 }, (_, i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]] as const).filter(([, y]) => y > 1)
const standing = (slot: number) => (slot === TILL ? checkout : null)
/** La telecamera sulla cassa, da vicino o da lontano, girata di tanti gradi. */
function seen(distance: number, degrees = 0, more: Partial<Seen> = {}): Seen & { readonly toScreen: (x: number, y: number, z: number) => { x: number; y: number } } {
  const camera = new Camera()
  camera.resize(1440, 900)
  Object.assign(camera.view, { x: 60, z: 74, distance, turn: (degrees * Math.PI) / 180 })
  return { floor: 0, distance, language: 'it', calm: false, toScreen: (x, y, z) => camera.toScreen(x, y, z), scale: camera.scale, heads: [], ...more }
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

test('AS-101, AS-102: sale piano, senza mai tornare giù, e svanisce in un secondo e mezzo', () => {
  const takings = paid(), from = seen(20), ys: number[] = [], alphas: number[] = []
  let seconds = 0
  for (; takings.update(1 / 60); seconds += 1 / 60) for (const { y, alpha } of takings.signs(standing, from)) { ys.push(y); alphas.push(alpha ?? 1) }
  assert.ok(seconds > 1.4 && seconds <= 1.5, `dura ${seconds.toFixed(2)} secondi`)
  assert.deepEqual(takings.signs(standing, from), [])
  const steps = ys.slice(1).map((y, i) => ys[i] - y)
  assert.ok(steps.every((step) => step >= 0 && step < 1), 'torna giù, o fa uno scatto')
  assert.ok(ys[0] - ys[ys.length - 1] > 15, 'non sale')
  // compare e svanisce un po' alla volta, e in mezzo si legge bene per un secondo
  assert.ok(alphas[0] < 0.2 && alphas[alphas.length - 1] < 0.1)
  assert.ok(alphas.every((alpha, i) => i === 0 || Math.abs(alpha - alphas[i - 1]) < 0.16))
  assert.ok(alphas.filter((alpha) => alpha === 1).length > 50, 'si legge troppo poco')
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

/** La testa di chi sta a un metro dal mezzo della cassa, davanti o dietro: larga 54 centimetri, dal mento a 1,15 alla cima a 1,7. */
const skull = ({ toScreen, scale }: Seen, z: number) => { const top = toScreen(60, 1.7, z); return { x: top.x, half: 0.27 * scale, top: top.y, bottom: toScreen(60, 1.15, z).y } }

test('AS-83, AS-102: il numero non sta sopra la testa di chi serve né di chi paga, da qualunque parte si guardi: è di lato, accanto allo schermo della cassa', () => {
  const width = 66
  for (const distance of [6, 13, 20, 28]) for (let degrees = 0; degrees < 360; degrees += 5) {
    const from = seen(distance, degrees), takings = paid(160), where = `a ${distance} metri, girati di ${degrees} gradi`
    // per tutto il tempo in cui sale
    for (let step = 0; step < 5; step++) {
      takings.update(0.25)
      const [card] = layOut(takings.signs(standing, from), () => width), bottom = card.top + 24
      for (const z of [75, 73]) {
        const { x, half, top, bottom: chin } = skull(from, z), apart = Math.max(card.left - x - half, x - half - card.left - width)
        // sopra una testa sta anche chi non la tocca, finché non sta trenta centimetri più su
        assert.ok(apart > 0 || card.top > chin || bottom < top - 0.28 * from.scale, `${where}, sta sopra una testa`)
      }
      // non copre lo schermo né il cubo con il numero, e non ne sta mai lontano
      const seenAt = screens.map(([x, y, z]) => from.toScreen(60 + x, y, 74 + z)), apart = seenAt.map(({ x, y }) => Math.max(card.left - x, x - card.left - width, y - bottom, card.top - y))
      assert.ok(Math.min(...apart) > 0, `${where}, copre lo schermo della cassa`)
      assert.ok(Math.min(...apart) < 24 + 0.4 * from.scale, `${where}, sta a ${Math.min(...apart).toFixed(0)} punti dallo schermo della cassa`)
    }
  }
})

test('AS-83: visto dal lato dei clienti il numero sta a destra di chi serve, dov’è lo schermo della cassa, e da dietro a sinistra', () => {
  const from = seen(20), [front] = paid().signs(standing, from), behind = seen(20, 180), [back] = paid().signs(standing, behind)
  assert.ok(front.x - 36 > skull(from, 73).x + skull(from, 73).half && back.x + 36 < skull(behind, 75).x - skull(behind, 75).half)
})

test('AS-83, AS-103: se sopra la cassa c’è un’icona, il numero le sta accanto', () => {
  const from = seen(20), [alone] = paid().signs(standing, from), icon = { x: alone.x, half: 18, top: alone.y - 40, bottom: alone.y + 4 }, [beside] = paid().signs(standing, seen(20, 0, { heads: [icon] }))
  assert.ok(beside.x - 36 >= icon.x + 18 && beside.y === alone.y)
})
