// Il primo giorno nel browser, con le regole vere nel loro processo e la mappa piatta (docs/TECNICA.md, 13, punto 7).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { withRealTab } from './two-tabs'

const LINE = `document.querySelector('[data-testid="line"]')?.textContent`
/** Che ora è: «giorno 1, 07:05», e «· fermo» se il tempo non passa. */
const line = (page: Page): Promise<string> => page.getByTestId('line').innerText()
/** I minuti passati dalle 07:00 del giorno 1. */
function minutes(text: string): number {
  const [, day, hour, minute] = /^giorno (\d+), (\d\d):(\d\d)/.exec(text) ?? assert.fail(`che ora è «${text}»?`)
  return (Number(day) - 1) * 1_440 + Number(hour) * 60 + Number(minute) - 420
}
/** Il centro di una casella del lotto sulla mappa piatta, in una pagina larga 1280 e alta 720. */
const spot = (col: number, row: number) => ({ x: 181 + (col - 1.5) * 48.3, y: 94 + (row - 1.5) * 48.3 })
/** Se lì c'è l'azzurro del proprietario, che non usa nessun altro (AS-88). Si guarda di fianco al «TU»: qui cammina verso nord, e sopra e sotto ci sono il puntino di dove è girato e la strada, che è dello stesso azzurro. */
const isOwner = ({ x, y }: { x: number; y: number }): boolean => {
  const [red, green, blue] = document.querySelector('canvas')?.getContext('2d')?.getImageData(x + 11, y, 1, 1).data ?? []
  return Math.abs(red - 0x3f) + Math.abs(green - 0xe0) + Math.abs(blue - 0xea) < 12
}
const ownerIn = (page: Page, col: number, row: number): Promise<boolean> => page.evaluate(isOwner, spot(col, row))
/** Aspetta che il proprietario sia in quella casella. */
const ownerComes = async (page: Page, col: number, row: number): Promise<void> => { await page.waitForFunction(isOwner, spot(col, row), { timeout: 5_000 }) }

test('il primo giorno nel browser: si apre fermo, il clic destro manda il proprietario, la barra spaziatrice fa passare il tempo', async () => {
  await withPage('/dev/ready/first-day', async (page) => {
    await page.getByTestId('line').getByText('giorno 1, 07:00 · fermo').waitFor()
    await ownerComes(page, 11, 11)
    // in pausa l'ordine vale, ma nessuno si muove
    const { x, y } = spot(11, 9)
    await page.mouse.click(x, y, { button: 'right' })
    await wait(1_500)
    assert.deepEqual([await line(page), await ownerIn(page, 11, 11)], ['giorno 1, 07:00 · fermo', true])
    await page.keyboard.press('Space')
    await ownerComes(page, 11, 9)
    assert.equal(await ownerIn(page, 11, 11), false)
    await page.keyboard.press('Space')
    await page.getByTestId('line').getByText('fermo').waitFor()
    const stopped = await line(page)
    // due caselle sono 0,8 minuti, cioè 0,8 secondi veri (PA-37, PA-40); poi il giro della prova
    assert.ok(minutes(stopped) <= 3, stopped)
    await wait(1_200)
    assert.equal(await line(page), stopped)
    assert.equal(await page.getByTestId('says').innerText(), '')
  })
})

test('PA-46: con un’altra scheda davanti il negozio si ferma, e al ritorno riprende dallo stesso istante', async () => {
  await withRealTab('/dev/ready/first-day', async ({ js, until, press, leave, back }) => {
    await until(`${LINE} === 'giorno 1, 07:00 · fermo'`)
    await press('Space')
    await until(`${LINE} === 'giorno 1, 07:02'`)
    await leave()
    await until(`${LINE}.endsWith('fermo')`)
    const left = await js<string>(LINE)
    await wait(3_000)
    assert.equal(await js(LINE), left)
    await back()
    await until(`!${LINE}.endsWith('fermo')`)
    assert.ok(minutes(await js<string>(LINE)) - minutes(left) <= 1, 'il tempo passato fuori non conta')
    await until(`${LINE} === 'giorno 1, 07:05'`)
    // PA-47: chi era in pausa ci resta
    await press('Space')
    await until(`${LINE}.endsWith('fermo')`)
    const paused = await js<string>(LINE)
    await leave()
    await back()
    await wait(1_500)
    assert.equal(await js(LINE), paused)
  })
})

test('la stessa pagina con le regole finte: il negozio va da solo', async () => {
  await withPage('/dev/ready/first-day?rules=stand-in', async (page) => {
    await page.getByTestId('line').getByText(/^giorno \d+, \d\d:\d\d$/).waitFor()
    const before = minutes(await line(page))
    await wait(2_500)
    const passed = minutes(await line(page)) - before
    assert.ok(passed >= 1 && passed <= 4, `in due secondi e mezzo sono passati ${passed} minuti`)
  })
})
