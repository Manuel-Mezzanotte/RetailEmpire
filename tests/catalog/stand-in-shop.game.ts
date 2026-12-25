// Le regole finte sulla mappa piatta, guardate come le vede chi apre la pagina (docs/TECNICA.md, 13, punto 9).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'

/** Una scritta della mappa: dove sta, in punti della pagina, e com'è. */
interface Written { readonly text: string; readonly x: number; readonly y: number; readonly font: string; readonly color: string }

/** Da qui in poi la pagina tiene da parte ciò che la mappa scrive a ogni giro del disegno. È un testo perché gira nella pagina, non qui. */
const LISTEN = `{
  const ink = CanvasRenderingContext2D.prototype, write = ink.fillText
  let writing = []
  ink.fillText = function (text, x, y) {
    writing.push({ text, x, y, font: this.font, color: String(this.fillStyle) })
    write.call(this, text, x, y)
  }
  const turn = () => {
    window.lastDrawing = writing
    writing = []
    requestAnimationFrame(turn)
  }
  turn()
}`
const drawing = (page: Page): Promise<readonly Written[]> => page.evaluate('window.lastDrawing')

/** Una casella, in punti della pagina: quanto è lungo il lato con la vista di partenza. */
const CELL = 48
const NUMBER = /^\d+$/
/** Il numero bianco sopra ogni cliente. */
const customersIn = (written: readonly Written[]): Written[] => written.filter(({ text, color }) => color === '#ffffff' && NUMBER.test(text))
/** Il centro di un arredo: con i ripiani, il suo nome sta sotto. */
const middleOf = (written: readonly Written[], name: string): { x: number; y: number } => {
  const label = written.find(({ text }) => text === name) ?? assert.fail(`sulla mappa non c’è ${name}`)
  return { x: label.x, y: label.y - CELL / 2 - 8 }
}
/** I pezzi scritti sui ripiani di un arredo largo due caselle, tutti insieme. */
const unitsOn = (written: readonly Written[], name: string): number => {
  const { x, y } = middleOf(written, name)
  const shelves = written.filter((one) => NUMBER.test(one.text) && one.font.includes('9px') && Math.abs(one.x - x) < CELL && Math.abs(one.y - y) < CELL / 2)
  assert.equal(shelves.length, 10, `${name}: ${shelves.map(({ text }) => text).join(' ')}`)
  return shelves.reduce((sum, { text }) => sum + Number(text), 0)
}

test('punto 9: con le regole finte la mappa mostra cinque clienti che girano, un frigo che si svuota e un rifiuto con il suo motivo', async () => {
  await withPage('/dev/ready/first-day?rules=stand-in', async (page) => {
    await page.getByTestId('line').getByText(/^giorno \d+, \d\d:\d\d$/).waitFor()
    await page.evaluate(LISTEN)
    await wait(200)

    const full = unitsOn(await drawing(page), '017 · 1'), walked = new Map<string, Written[]>()
    let units = full, most = 0
    // il primo cliente arriva al frigo dopo una decina di secondi
    for (const until = Date.now() + 30_000; Date.now() < until && (units === full || walked.size < 5);) {
      const written = await drawing(page), customers = customersIn(written)
      most = Math.max(most, customers.length)
      for (const customer of customers) walked.set(customer.text, [...(walked.get(customer.text) ?? []), customer])
      units = unitsOn(written, '017 · 1')
      await wait(250)
    }
    assert.equal(most, 5, 'quanti clienti insieme')
    assert.ok(units < full, `nel frigo c’erano ${full} pezzi, e adesso ${units}`)
    for (const [who, seen] of walked) {
      const far = Math.max(...seen.map(({ x, y }) => Math.hypot(x - seen[0].x, y - seen[0].y)))
      assert.ok(seen.length < 8 || far > CELL, `il cliente ${who} è rimasto fermo`)
    }

    // dentro uno scaffale non ci si arriva, e si legge perché
    assert.equal(await page.getByTestId('says').innerText(), '')
    const { x, y } = middleOf(await drawing(page), '001 · 1')
    await page.mouse.click(x, y, { button: 'right' })
    await page.getByTestId('says').getByText('Da qui non si arriva.').waitFor()
  })
})
