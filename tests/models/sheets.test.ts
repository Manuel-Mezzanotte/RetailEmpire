// M27: i fogli delle confezioni. Si prende un foglio giusto, lo si rovina in un modo solo e si guarda se la regola se ne accorge.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT, table } from '../../scripts/models/catalog'
import { openFolder } from '../../scripts/models/folder'
import { checkSheets, printed } from '../../scripts/models/sheets'
import type { PackSheet, PackSheets, Step } from '../../src/shared/symbols/pack-sheets'
import written from '../../src/shared/symbols/packs.json'

const sheets = written as unknown as PackSheets, { models } = openFolder(path.join(ROOT, 'public/models'))
const modelOf = (shape: string) => models.get(`shapes/${shape}`)?.model
/** Che cosa dice M27 dopo aver cambiato il foglio della farina, o i disegni comuni. */
function after(change: Partial<PackSheet> | ((flour: PackSheet) => Partial<PackSheet>), parts: PackSheets['parts'] = {}): string[] {
  const { flour } = sheets.packs, more = typeof change === 'function' ? change(flour) : change
  return checkSheets({ parts: { ...sheets.parts, ...parts }, packs: { ...sheets.packs, flour: { ...flour, ...more } } }, modelOf).flatMap(([product, problems]) => problems.map(({ rule, text }) => {
    assert.equal(rule, 'M27')
    return `${product}: ${text}`
  }))
}
const plus = (...more: Step[]) => ({ steps }: PackSheet): Partial<PackSheet> => ({ steps: [...steps, ...more] })
const without = (kind: Step[0]) => ({ steps }: PackSheet): Partial<PackSheet> => ({ steps: steps.filter((step) => step[0] !== kind) })

test('M27: i fogli di oggi vanno tutti bene, e ogni confezione della fase 1 ha il suo', () => {
  assert.deepEqual(checkSheets(sheets, modelOf), [])
  // la fase 1 è intera; della fase 2 i fogli arrivano un po' alla volta
  const first = printed(1).map(({ id }) => id), next = new Set(printed(2).map(({ id }) => id))
  assert.equal(first.length, 20)
  assert.deepEqual(first.filter((id) => !(id in sheets.packs)), [])
  assert.deepEqual(Object.keys(sheets.packs).filter((id) => !next.has(id)), [])
  // AS-36: su freschi sfusi e oggetti non c'è scritto niente
  const group = new Map(table('forme').map((row) => [row.id, row.gruppo]))
  assert.ok(printed().every((row) => group.get(row.forma) === 'confezione') && !printed().some(({ id }) => ['apples', 'sofas', 'salmon'].includes(id)))
})

test('M27: un foglio che non si può disegnare si ferma prima di arrivare al gioco', () => {
  assert.deepEqual(after(plus(['fill', 'terzo', 'M0 0H10V10Z'])), ['flour: il colore «terzo» non c\'è'])
  assert.deepEqual(after(plus(['line', '#FFF', 1, 'M0 0H10'])), ['flour: il colore «#FFF» non c\'è'])
  for (const path of ['', 'L0 0', 'M0 0A5 5 0 0 1 9 9', 'M0 0C1 1 2 2 3', 'M0 0l5 5', 'M0 0H', 'M0 0ZZ5', 'M0 0H1e3', 'M0 0H5%']) assert.equal(after(plus(['fill', 'main', path])).length, 1, path)
  for (const path of ['M0 0H10V-10L5 5Q1 1 2 2C1 1 2 2 3 3Z', 'M.5-.5L-3-4 5 6Z', 'M1,2H3']) assert.deepEqual(after(plus(['fill', 'main', path])), [], path)
  assert.deepEqual(after(plus(['dots', 'main', 1, [3, 4, 5]])), ['flour: a un tondino manca una misura'])
  assert.deepEqual(after(plus(['use', 'pippo', 0, 0, 1, 0, {}])), ['flour: il disegno «pippo» non c\'è in parts'])
  // un difetto dentro un ritaglio o un motivo che si ripete si vede lo stesso
  assert.deepEqual(after(plus(['clip', 'M0 0H9V9Z', [['tile', 1, 1, 2, 2, [['fill', 'terzo', 'M0 0H9V9Z']]]]])), ['flour: il colore «terzo» non c\'è'])
})

test('M27: un disegno comune riceve tutti i suoi colori, non contiene sé stesso, e serve a qualcuno', () => {
  const spike: Step[] = [['fill', 'grano', 'M0 0H9V9Z']]
  assert.deepEqual(after(plus(['use', 'spike', 0, 0, 1, 0, { grano: 'main' }]), { spike }), [])
  assert.deepEqual(after(plus(['use', 'spike', 0, 0, 1, 0, {}]), { spike }), ['flour: al disegno «spike» manca il colore «grano»'])
  assert.deepEqual(after({}, { spike }), ['parts.spike: non lo usa nessuno'])
  const loop: Step[] = [['use', 'loop', 0, 0, 1, 0, {}]]
  assert.ok(after(plus(['use', 'loop', 0, 0, 1, 0, {}]), { loop }).includes('flour: il disegno «loop» contiene sé stesso'))
})

test('AS-32 e AS-33: ogni foglio porta il colore del prodotto e il suo nome, scritto per intero dentro il foglio', () => {
  assert.deepEqual(after(without('name')), ['flour: non c’è il nome del prodotto'])
  const repaint = (steps: readonly Step[]): readonly Step[] => JSON.parse(JSON.stringify(steps).replaceAll('"main"', '"#dcc39a"')) as Step[]
  assert.deepEqual(after(({ steps }) => ({ steps: repaint(steps) })), ['flour: non usa il colore del prodotto'])
  assert.deepEqual(after({ second: 'blu' }), ['flour: il secondo colore è «blu»'])
  const [wide, high] = sheets.packs.flour.size
  assert.deepEqual(after(plus(['name', 'main', wide - 20, 10, 20, 10, 'left', 'normal'])), [])
  assert.deepEqual(after(plus(['name', 'main', wide - 20, 10, 21, 10, 'left', 'normal'])), ['flour: il nome esce dal foglio'])
  // il nome intero vale come il nome: basta uno dei due
  assert.deepEqual(after(({ steps }) => ({ steps: steps.map((step) => (step[0] === 'name' ? ['full', ...step.slice(1)] as unknown as Step : step)) })), [])
  assert.deepEqual(after(plus(['full', 'main', wide - 20, 10, 21, 10, 'left', 'normal'])), ['flour: il nome esce dal foglio'])
  assert.deepEqual(after(plus(['text', '1 kg', 'main', 10, high - 5, 20, 6, 'left', 'normal'])), ['flour: «1 kg» esce dal foglio'])
})

test('M27: sulla sua forma il foglio non si stira più di una volta e mezza da un lato solo', () => {
  const [wide, high] = sheets.packs.flour.size
  assert.deepEqual(after({ size: [wide * 1.2, high] }), [])
  assert.equal(after({ size: [wide * 2, high] }).filter((text) => text.includes('si stira')).length, 2)       // da vicino e da lontano
  assert.equal(after({ size: [wide, high * 2] }).filter((text) => text.includes('si stira')).length, 2)
})

test('M27: un foglio senza il suo prodotto non serve a niente', () => {
  const [[name, problems], ...others] = checkSheets({ ...sheets, packs: { ...sheets.packs, apples: sheets.packs.flour } }, modelOf)
  assert.deepEqual([name, problems.map(({ text }) => text), others], ['apples', ['nel catalogo non c’è una confezione con questo nome'], []])
})

test('AS-32: su una confezione non c’è mai un nome abbreviato, né in italiano né in inglese', () => {
  for (const { id, etichetta_it, etichetta_en } of printed()) {
    if (!(id in sheets.packs) || ![etichetta_it, etichetta_en].some((label) => /\.| SL$/.test(label))) continue
    assert.ok(!sheets.packs[id].steps.some(([kind]) => kind === 'name'), `${id}: sulla confezione c’è «${etichetta_it}»`)
  }
})
