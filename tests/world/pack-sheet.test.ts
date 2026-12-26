// Ciò che è stampato sulle confezioni (docs/tecnica/modelli.md, 7): i passi di un foglio diventano segni su un canvas. Qui la penna è finta:
// tiene nota di ogni segno, del suo colore e di dove cade.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PackSheets, Step } from '@/shared/symbols/pack-sheets'
import { getProduct } from '../../src/catalog'
import { drawSheet, loadSheets } from '../../src/world/pack-sheet'

Object.assign(globalThis, { Path2D: class { constructor(readonly path: string) {} } })

type Place = readonly [a: number, b: number, c: number, d: number, e: number, f: number]
interface Mark { readonly do: 'fill' | 'stroke' | 'dots' | 'text'; readonly paint: string; readonly what: string; readonly at: Place; readonly inside: readonly string[]; readonly font: string }

/** Una penna che scrive lettere tutte larghe uguali: `letter` è quanto, su un carattere alto 100; le maiuscole sono alte 69. */
function pen(letter = 72) {
  const marks: Mark[] = [], kept: (typeof now)[] = []
  let now = { at: [1, 0, 0, 1, 0, 0] as Place, inside: [] as readonly string[], fillStyle: '', strokeStyle: '', lineWidth: 1, font: '' }, path = ''
  const times = ([a, b, c, d, e, f]: Place, [g, h, i, j, k, l]: Place): Place => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f]
  const add = (what: Mark['do'], paint: string, text: string): void => { marks.push({ do: what, paint, what: text, at: now.at, inside: now.inside, font: now.font }) }
  const own = {
    save: () => { kept.push(now) },
    restore: () => { now = kept.pop() ?? assert.fail('più restore che save') },
    setTransform: (...place: Place) => { now = { ...now, at: place } },
    translate: (x: number, y: number) => { now = { ...now, at: times(now.at, [1, 0, 0, 1, x, y]) } },
    scale: (x: number, y: number) => { now = { ...now, at: times(now.at, [x, 0, 0, y, 0, 0]) } },
    rotate: (turn: number) => { now = { ...now, at: times(now.at, [Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), 0, 0]) } },
    clip: ({ path }: { path: string }) => { now = { ...now, inside: [...now.inside, path] } },
    beginPath: () => { path = '' }, moveTo: () => {}, arc: (x: number, y: number, radius: number) => { path += `${path && ' '}${x},${y},${radius}` },
    fill: (one?: { path: string }) => { add(one ? 'fill' : 'dots', now.fillStyle, one?.path ?? path) },
    stroke: ({ path }: { path: string }) => { add('stroke', now.strokeStyle, `${now.lineWidth} ${path}`) },
    measureText: (text: string) => ({ actualBoundingBoxLeft: -4, actualBoundingBoxRight: text.length * letter - 6, actualBoundingBoxAscent: 69 }),
    fillText: (text: string) => { add('text', now.fillStyle, text) },
  }
  const fake = new Proxy(own, {
    get: (target, name) => (name in target ? Reflect.get(target, name) as unknown : now[name as 'font']),
    set: (_, name, value) => { now = { ...now, [name]: value as never }; return true },
  }) as unknown as CanvasRenderingContext2D
  return { fake, marks, left: () => ({ at: now.at, kept: kept.length }) }
}
/** Un foglio di 100 × 200 millimetri con questi passi, disegnato in un quadrato di 200 punti: un millimetro è largo 2 punti e alto 1. */
function drawn(steps: readonly Step[], parts: PackSheets['parts'] = {}, name = 'FARINA') {
  const { fake, marks, left } = pen()
  drawSheet(fake, { parts, packs: { flour: { size: [100, 200], second: '#222222', steps } } }, 'flour', '#111111', name, 200)
  assert.deepEqual(left(), { at: [1, 0, 0, 1, 0, 0], kept: 0 }, 'la penna torna com’era')
  return marks
}
const near = (seen: readonly number[], wanted: readonly number[]): void => { seen.forEach((x, i) => { assert.ok(Math.abs(x - wanted[i]) < 1e-9, `${seen.join(' ')} invece di ${wanted.join(' ')}`) }) }

test('AS-33: «main» e «second» sono i due colori del prodotto, e il foglio riempie tutto il quadrato', () => {
  const [paper, cap, plain] = drawn([['fill', 'main', 'M0 0H100V200Z'], ['line', 'second', 3, 'M0 0H9'], ['dots', '#abcdef', 1.5, [1, 2, 3, 4]]])
  assert.deepEqual([paper.paint, paper.what, cap.paint, cap.what, plain.paint, plain.what], ['#111111', 'M0 0H100V200Z', '#222222', '3 M0 0H9', '#abcdef', '1,2,1.5 3,4,1.5'])
  near(paper.at, [2, 0, 0, 1, 0, 0])
})

test('un disegno comune si sposta, gira, cresce, e prende i colori che gli dà chi lo usa', () => {
  const parts = { ear: [['fill', 'grain', 'M0 0H1V1Z'], ['use', 'leaf', 10, 0, 1, 0, { green: 'grain' }]], leaf: [['fill', 'green', 'M0 0H2V2Z']] } satisfies PackSheets['parts']
  const [ear, leaf] = drawn([['use', 'ear', 30, 40, 2, 90, { grain: 'second' }]], parts)
  assert.deepEqual([ear.paint, leaf.paint], ['#222222', '#222222'])
  // un quarto di giro: ciò che andava a destra va in giù. Una x del disegno diventa 2 in giù, una y diventa 2 a sinistra
  near(ear.at, [0, 2, -4, 0, 60, 40])
  near(leaf.at.slice(4), [60, 60])
})

test('un motivo si ripete quante volte dice, e ciò che è ritagliato non ritaglia quello che viene dopo', () => {
  const marks = drawn([['clip', 'M5 5H50V50Z', [['tile', 10, 20, 3, 2, [['fill', 'main', 'M0 0H1V1Z']]]]], ['fill', 'main', 'M9 9H1V1Z']])
  assert.deepEqual(marks.slice(0, 6).map(({ at, inside }) => [at[4] / 2, at[5], inside.join()]).sort(), [[0, 0], [0, 20], [10, 0], [10, 20], [20, 0], [20, 20]].map(([x, y]) => [x, y, 'M5 5H50V50Z']))
  assert.deepEqual([marks.length, marks[6].inside], [7, []])
})

test('AS-32: il nome riempie il suo riquadro senza uscirne, allineato come chiesto, e la scritta uguale per tutti resta com’è', () => {
  // sei lettere da 72, meno 10 di margini: 422 su 100 di carattere. In un riquadro largo 42,2 il carattere è alto 10, le maiuscole 6,9
  const [left, center, right, small] = drawn([
    ['name', 'main', 10, 50, 42.2, 20, 'left', 'normal'], ['name', 'main', 10, 50, 84.4, 6.9, 'center', 'narrow'], ['name', 'main', 10, 50, 84.4, 6.9, 'right', 'normal'],
    ['text', '1 kg', 'second', 0, 0, 100, 6.9, 'left', 'normal'],
  ])
  assert.deepEqual([left.what, small.what, left.font, center.font], ['FARINA', '1 kg', '600 100px "Archivo"', '600 100px "Archivo Condensed"'])
  // la prima lettera comincia 4 dopo il suo punto di partenza: il punto sta 0,4 più a sinistra del riquadro. La riga di base è in mezzo
  near(left.at, [0.2, 0, 0, 0.1, 2 * 9.6, 50 + (20 + 6.9) / 2])
  near(center.at, [0.2, 0, 0, 0.1, 2 * (9.6 + 21.1), 56.9])
  near(right.at, [0.2, 0, 0, 0.1, 2 * (9.6 + 42.2), 56.9])
})

test('AS-32: su ogni confezione il nome sta tutto nel suo riquadro, in italiano e in inglese, anche con lettere più larghe del vero', async () => {
  const sheets = await loadSheets()
  for (const [product, { size: [wide, high], steps }] of Object.entries(sheets.packs)) for (const language of ['it', 'en'] as const) for (const letter of [40, 72, 110]) {
    const name = getProduct(product).label[language], { fake, marks } = pen(letter)
    drawSheet(fake, sheets, product, '#111111', name, 256)
    const boxes = steps.filter((step) => step[0] === 'name'), names = marks.filter(({ do: what, what: text }) => what === 'text' && text === name)
    assert.equal(names.length, boxes.length, product)
    names.forEach(({ at: [across, , , down, x, y] }, i) => {
      const [, , left, top, room, tall] = boxes[i], [kx, ky] = [256 / wide, 256 / high], start = (x + 4 * across) / kx, end = (x + (name.length * letter - 6) * across) / kx
      assert.ok(start >= left - 1e-6 && end <= left + room + 1e-6, `${product}, ${name}: da ${start} a ${end}, il riquadro va da ${left} a ${left + room}`)
      assert.ok(y / ky <= top + tall + 1e-6 && (y - 69 * down) / ky >= top - 1e-6, `${product}, ${name}: troppo alto`)
      assert.ok(Math.abs(across / kx - down / ky) < 1e-9, `${product}: sulla confezione le lettere non sono stirate`)
    })
  }
})
