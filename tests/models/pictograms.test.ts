// AS-34: i pittogrammi dei prodotti. Come si vedono a 16 punti lo si guarda anche a occhio: qui si misura quanto sono diversi.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, SUPPLIES } from '@/catalog'
import labels from '@/shared/symbols/labels.json'
import { pictogramOf } from '@/shared/symbols/pictograms'
import shop from '@/shared/symbols/shop.json'

/** I reparti della fase 2 che hanno già i loro pittogrammi: gli altri arrivano un giro alla volta. */
const READY = new Set(['dept-canned-goods', 'dept-breakfast', 'dept-snacks', 'dept-drinks'])
const sold = [...PRODUCTS, ...SUPPLIES].filter(({ phase, department }) => phase === 1 || (department !== null && READY.has(department))), drawn = Object.entries(labels)
type Point = readonly [x: number, y: number]

/** Un tracciato come spezzate chiuse. Le curve diventano otto pezzi: a 16 punti non si vede la differenza. */
function loops(path: string): Point[][] {
  const all: Point[][] = []
  let now: Point = [0, 0]
  for (const [, command, written] of path.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const n = (written.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number), each = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 }[command]
    assert.ok(each !== undefined && (each === 0 ? !n.length : n.length && n.length % each === 0), `«${command}${written}» il gioco e Blender non lo conoscono`)
    for (let i = 0; i < n.length; i += each) {
      const p = n.slice(i, i + each), to: Point = command === 'H' ? [p[0], now[1]] : command === 'V' ? [now[0], p[0]] : [p[each - 2], p[each - 1]]
      if (command === 'M' && i === 0) all.push([])
      const line = all[all.length - 1], [a, b] = [now, to]
      if (each >= 4) for (let k = 1; k < 8; k++) {
        const t = k / 8, u = 1 - t
        line.push([0, 1].map((x) => (each === 4 ? a[x] * u * u + 2 * p[x] * u * t + b[x] * t * t : a[x] * u ** 3 + 3 * p[x] * u * u * t + 3 * p[x + 2] * u * t * t + b[x] * t ** 3)) as unknown as Point)
      }
      line.push(to)
      now = to
    }
    if (command === 'Z') now = all[all.length - 1][0]
  }
  return all
}
/** Quanto è coperto ognuno dei `size` × `size` punti, da 0 a 1, come lo disegna il browser: un buco gira al contrario. */
function seen(path: string, size: number, fine = 6): number[] {
  const lines = loops(path), side = size * fine, points = Array<number>(size * size).fill(0)
  for (let row = 0; row < side; row++) for (let column = 0; column < side; column++) {
    const [x, y] = [column, row].map((k) => ((k + 0.5) / side) * 24)
    let turns = 0
    for (const line of lines) line.forEach(([x1, y1], k) => {
      const [x0, y0] = line[(k || line.length) - 1]
      if ((y0 > y) !== (y1 > y) && x < x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)) turns += y1 > y0 ? 1 : -1
    })
    if (turns) points[Math.floor(row / fine) * size + Math.floor(column / fine)] += 1 / (fine * fine)
  }
  return points
}
/** Quanta parte dell'inchiostro dei due non coincide: 0 se sono uguali, 1 se non si toccano. */
function apart(a: readonly number[], b: readonly number[]): number {
  const sum = (list: readonly number[]) => list.reduce((x, y) => x + y, 0)
  return sum(a.map((x, i) => Math.abs(x - b[i]))) / (sum(a) + sum(b))
}

test('AS-34: ogni prodotto dei reparti pronti ha il suo pittogramma, e i simili hanno lo stesso; i quattro alcolici e le buste di carta hanno ognuno il suo', () => {
  assert.equal(sold.length, 65)
  const users = new Map<string, string[]>()
  for (const goods of sold) users.set(pictogramOf(goods), [...(users.get(pictogramOf(goods)) ?? []), goods.id])
  assert.ok(!users.has(shop.basket), `senza pittogramma: ${users.get(shop.basket)?.join(', ')}`)
  // chi compra una cosa al posto dell'altra (CA-28) le vede con lo stesso disegno
  assert.deepEqual([...users.values()].filter((ids) => ids.length > 1).map((ids) => ids.sort().join(' ')).sort(), [
    'apple-juice pear-juice', 'beans chickpeas peas sweetcorn', 'breadsticks crackers peanuts popcorn potato-chips taralli', 'candy chewing-gum chocolate snack-bars', 'cereal cookies muesli rusks',
    'cola energy-drink iced-tea lemon-lime-soda lemonade orange-soda', 'couscous polenta rice', 'fresh-milk lactose-free-milk', 'fresh-pasta penne spaghetti', 'hazelnut-spread honey jam',
    'ketchup mayonnaise', 'mozzarella ricotta', 'peeled-tomatoes tomato-puree', 'pudding yogurt', 'sparkling-water still-water',
  ])
  assert.deepEqual(['beer', 'red-wine', 'white-wine', 'sparkling-wine'].map((id) => users.get(labels[id as 'beer'])), [['beer'], ['red-wine'], ['white-wine'], ['sparkling-wine']])
  assert.equal(users.size, 33)
  assert.equal(drawn.length, 33)                                       // nessuno che non serva
})

test('AS-34: chi non ha ancora un pittogramma, né suo né del suo gruppo né del reparto, porta il cestino', () => {
  const later = PRODUCTS.find(({ id }) => id === 'apples')
  assert.ok(later && later.phase > 1)
  assert.equal(pictogramOf(later), shop.basket)
})

test('AS-34: un pittogramma è un disegno solo, dentro il suo quadrato e centrato', () => {
  for (const [name, path] of drawn) {
    const spots = loops(path).flat(), [across, down] = [0, 1].map((k) => spots.map((p) => p[k]))
    const [left, right, top, bottom] = [Math.min(...across), Math.max(...across), Math.min(...down), Math.max(...down)]
    assert.ok(left >= 0 && right <= 24 && top >= 0 && bottom <= 24, `${name} esce dal quadrato`)
    // riempie il quadrato almeno in un verso, e non sta tutto da una parte
    assert.ok(Math.max(right - left, bottom - top) >= 18, `${name} è troppo piccolo`)
    assert.ok(Math.abs(left + right - 24) <= 3 && Math.abs(top + bottom - 24) <= 3, `${name} non è in mezzo`)
  }
})

test('AS-34: grandi 16 punti, due pittogrammi non si confondono', () => {
  const small = drawn.map(([name, path]) => [name, seen(path, 16)] as const)
  for (const [i, [name, points]] of small.entries()) {
    const ink = points.reduce((x, y) => x + y, 0) / 256
    assert.ok(ink > 0.2 && ink < 0.6, `${name} copre il ${Math.round(ink * 100)}% del quadrato: da lontano è un filo, o una macchia`)
    for (const [other, those] of small.slice(i + 1)) assert.ok(apart(points, those) > 0.24, `${name} e ${other} si somigliano troppo: ${apart(points, those).toFixed(2)}`)
  }
  // la misura: uguali 0, un poco spostati vicino a 0, uno il contrario dell'altro 1
  const square = 'M2 2H22V22H2Z'
  assert.equal(apart(seen(square, 16), seen(square, 16)), 0)
  assert.ok(apart(seen(square, 16), seen('M2.5 2H22.5V22H2.5Z', 16)) < 0.05)
  assert.equal(apart(seen('M0 0H12V24H0Z', 16), seen('M12 0H24V24H12Z', 16)), 1)
})
