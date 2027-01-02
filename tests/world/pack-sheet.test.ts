// Ciò che è stampato sulle confezioni (docs/tecnica/modelli.md, 7): i passi di un foglio diventano segni su un canvas.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PackSheets, Step } from '@/shared/symbols/pack-sheets'
import { getProduct } from '../../src/catalog'
import { drawSheet, readSheets } from '../../src/world/pack-sheet'
import { diskModels } from './disk'
import { pen } from './pen'

/** Un foglio di 100 × 200 millimetri con questi passi, disegnato in un quadrato di 200 punti: un millimetro è largo 2 punti e alto 1. */
function drawn(steps: readonly Step[], parts: PackSheets['parts'] = {}, names = { label: 'FARINA', full: 'FARINA DI GRANO' }) {
  const { fake, marks, left } = pen()
  drawSheet(fake, { parts, packs: { flour: { size: [100, 200], second: '#222222', steps } } }, 'flour', '#111111', names, 200)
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

test('AS-32: il nome intero va a capo solo se così viene più grande, e due righe stanno nel riquadro di una', () => {
  // «FARINA DI GRANO» è lungo 1070 su 100 di carattere, «DI GRANO» 566. Due righe e il loro spazio sono alte 2,35 maiuscole
  const [low] = drawn([['full', 'main', 10, 50, 107, 6.9, 'left', 'normal']]), [first, second, ...others] = drawn([['full', 'main', 10, 50, 56.6, 2.35 * 6.9, 'center', 'narrow']])
  assert.deepEqual([low.what, first.what, second.what, others], ['FARINA DI GRANO', 'FARINA', 'DI GRANO', []])
  near(low.at, [0.2, 0, 0, 0.1, 2 * 9.6, 56.9])
  // «FARINA» è lunga 422: avanzano 14,4, metà per parte. La seconda riga è più in basso di una maiuscola e un terzo
  near(first.at, [0.2, 0, 0, 0.1, 2 * (9.6 + 7.2), 56.9])
  near(second.at, [0.2, 0, 0, 0.1, 2 * 9.6, 56.9 + 1.35 * 6.9])
})

test('TECNICA, 14: i fogli sono un dato: si leggono solo se ogni passo è fatto come deve, e ciò che c’è scritto non si esegue', () => {
  const read = (file: unknown) => readSheets(new TextEncoder().encode(typeof file === 'string' ? file : JSON.stringify(file)).buffer)
  const pack = (...steps: unknown[]) => ({ parts: { ear: [['line', 'grain', 1, 'M0 0H1']] }, packs: { flour: { size: [100, 200], second: '#222222', steps } } })
  const good = pack(['use', 'ear', 1, 2, 1, 0, { grain: 'main' }], ['dots', 'main', 1, [1, 2]], ['clip', 'M0 0H1V1Z', [['tile', 1, 1, 2, 2, [['fill', 'main', 'M0 0H1V1Z']]]]], ['name', 'main', 0, 0, 9, 9, 'left', 'normal'], ['full', 'main', 0, 0, 9, 9, 'center', 'narrow'], ['text', '1 kg', 'main', 0, 0, 9, 9, 'right', 'normal'])
  assert.deepEqual(read(good), good)
  for (const [what, steps] of Object.entries({
    'un passo che non c’è': [['script', 'alert(1)']], 'una parola di tutti gli oggetti': [['constructor', 'main']], 'una misura in lettere': [['line', 'main', '3', 'M0 0H1']], 'una parola in meno': [['fill', 'main']],
    'una in più': [['fill', 'main', 'M0 0H1', 1]], 'un tondino storto': [['dots', 'main', 1, [1, null]]], 'uno sbagliato dentro un altro': [['clip', 'M0 0H1', [['tile', 1, 1, 2, 2, [['fill', 1, 'M0 0H1']]]]]],
    'un lato che non c’è': [['name', 'main', 0, 0, 9, 9, 'top', 'normal']], 'un colore che non è una parola': [['use', 'ear', 1, 2, 1, 0, { grain: 1 }]], 'non è un passo': ['fill'],
  })) assert.throws(() => read(pack(...steps)), /i fogli delle confezioni non si leggono/, what)
  for (const file of [null, [], {}, { parts: {} }, { packs: {} }, { parts: [], packs: {} }, { parts: {}, packs: { flour: null } }, { parts: {}, packs: { flour: { size: [100], second: '#222222', steps: [] } } }]) assert.throws(() => read(file), /i fogli delle confezioni non si leggono/, JSON.stringify(file))
  // una pagina d'errore al posto del file, o un programma: non è JSON
  for (const file of ['<html></html>', 'globalThis.ran = true', '']) assert.throws(() => read(file), SyntaxError, file)
  assert.ok(!('ran' in globalThis))
})

test('AS-32: su ogni confezione il nome sta tutto nel suo riquadro, in italiano e in inglese, anche con lettere più larghe del vero', async () => {
  const sheets = await diskModels().sheets()
  assert.ok(sheets)
  for (const [product, { size: [wide, high], steps }] of Object.entries(sheets.packs)) for (const language of ['it', 'en'] as const) for (const letter of [40, 72, 110]) {
    const { label: { [language]: label }, name: { [language]: whole } } = getProduct(product), { fake, marks } = pen(letter), full = whole.toUpperCase()
    drawSheet(fake, sheets, product, '#111111', { label, full }, 256)
    const boxes = steps.filter((step) => step[0] === 'name' || step[0] === 'full'), fixed = new Set(steps.flatMap((step) => (step[0] === 'text' ? [step[1]] : [])))
    const lines = marks.filter(({ do: what, what: text }) => what === 'text' && !fixed.has(text)).map((mark) => ({ ...mark, name: mark.what }))
    // ogni riquadro ha il suo nome: il corto su una riga, l'intero anche su due
    const names = boxes.flatMap((box) => {
      const wanted = box[0] === 'name' ? label : full, mine = lines.splice(0, lines[0]?.name === wanted ? 1 : 2)
      assert.equal(mine.map(({ name }) => name).join(' '), wanted, product)
      return mine.map((line) => ({ ...line, box }))
    })
    assert.deepEqual(lines, [], product)
    names.forEach(({ at: [across, , , down, x, y], name, box: [, , left, top, room, tall] }) => {
      const [kx, ky] = [256 / wide, 256 / high], start = (x + 4 * across) / kx, end = (x + (name.length * letter - 6) * across) / kx
      assert.ok(start >= left - 1e-6 && end <= left + room + 1e-6, `${product}, ${name}: da ${start} a ${end}, il riquadro va da ${left} a ${left + room}`)
      assert.ok(y / ky <= top + tall + 1e-6 && (y - 69 * down) / ky >= top - 1e-6, `${product}, ${name}: troppo alto`)
      assert.ok(Math.abs(across / kx - down / ky) < 1e-9, `${product}: sulla confezione le lettere non sono stirate`)
    })
  }
})
