import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { button, inShop, point, status, tablet, take } from './shop-page'

/** Tre lavori e «Servi»: il primo è quello in corso. */
const FOUR = ['Riporta in magazzino: Scaffale a parete grande 1', 'Riporta in magazzino: Gondola doppia piccola 1', 'Rifornisci tutti: Couscous', 'Servi: Cassa 1'] as const
const list = (page: Page): Locator => page.getByRole('list', { name: 'I lavori in lista' })
const tile = (page: Page, name: string): Locator => list(page).getByRole('button', { name, exact: true })
/** I nomi da sinistra a destra, come li legge chi ascolta. */
const inOrder = (page: Page): Promise<string[]> => list(page).getByRole('listitem').evaluateAll((items) =>
  items.toSorted((one, other) => (one as HTMLLIElement).value - (other as HTMLLIElement).value).map((item) => item.querySelector('button')?.getAttribute('aria-label') ?? ''))
async function waitFor(page: Page, wanted: readonly string[]): Promise<void> {
  const until = Date.now() + 5_000
  while ((await inOrder(page)).join() !== wanted.join() && Date.now() < until) await page.waitForTimeout(50)
  assert.deepEqual(await inOrder(page), wanted)
}
async function drag(page: Page, name: string, by: number): Promise<void> {
  // si aspetta che le figurine abbiano finito di scorrere
  await page.waitForTimeout(250)
  const box = await tile(page, name).boundingBox()
  assert.ok(box)
  await page.mouse.move(box.x + 20, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + 20 + by / 2, box.y + 24, { steps: 4 })
  await page.mouse.move(box.x + 20 + by, box.y + 18, { steps: 4 })
}

test('SC-231: la lista si vede solo se un lavoro aspetta: una fila di figurine da 40 in mezzo, subito sopra la barra in basso; la prima ha il bordo più spesso', async () => {
  await inShop(async (page) => { assert.equal(await list(page).count(), 0) })
  await inShop(async (page) => { assert.equal(await list(page).count(), 0) }, 'tasks=1')
  await inShop(async (page) => {
    await waitFor(page, FOUR)
    const row = await list(page).boundingBox(), bar = await button(page, 'Costruisci').locator('..').boundingBox()
    assert.ok(row && bar)
    assert.deepEqual([row.width, row.height, Math.round(row.x + row.width / 2), Math.round(bar.y - row.y - row.height)], [4 * 40 + 3 * 4, 40, 640, 8])
    // intorno alla prima un bordo scuro spesso 3; le altre hanno solo il filo chiaro delle tessere, che sta dentro
    const around = await list(page).getByRole('button').evaluateAll((all) => all.map((one) => `${one.getAttribute('aria-current')} ${/(rgb\([^)]*\)) 0px 0px 0px 3px(?! inset)/.exec(getComputedStyle(one).boxShadow)?.[1] ?? 'niente'}`))
    assert.deepEqual(around, ['true rgb(29, 47, 77)', 'null niente', 'null niente', 'null niente'])
    // durante una posa sta sopra la sua barra, e con il tablet aperto non si vede
    await button(page, 'Costruisci').click()
    await tablet(page).waitFor()
    assert.equal(await list(page).count(), 0)
    await page.keyboard.press('Escape')
    await take(page, 'Scaffale a parete piccolo')
    const over = await list(page).boundingBox(), placing = await button(page, /Annulla/).locator('../..').boundingBox()
    assert.ok(over && placing)
    assert.equal(Math.round(placing.y - over.y - over.height), 8)
  }, 'tasks=4')
})

test('SC-231: anche piena, con undici figurine, è larga 480, e nella finestra minima non copre i comandi della vista', async () => {
  await inShop(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    await list(page).waitFor()
    const row = await list(page).boundingBox(), view = await button(page, 'Tutto il negozio').boundingBox()
    assert.ok(row && view)
    assert.equal(row.width, 480)
    assert.ok(row.x > view.x + view.width, 'la lista copre i comandi della vista')
  }, 'tasks=11')
})

test('SC-231: passandoci sopra si leggono il nome e la ✕, che toglie quel lavoro; tolto quello in corso si passa al prossimo', async () => {
  await inShop(async (page) => {
    await tile(page, FOUR[1]).hover()
    await list(page).getByText(FOUR[1], { exact: true }).waitFor()
    const drop = list(page).getByRole('button', { name: 'Togli dalla lista' }), [cross, its] = [await drop.boundingBox(), await tile(page, FOUR[1]).boundingBox()]
    assert.ok(cross && its && cross.x >= its.x - 1 && cross.x + cross.width <= its.x + its.width + 1, 'la ✕ non sta proprio sopra la sua figurina')
    // ci si arriva andando su diritti, senza che la scritta sparisca
    await page.mouse.move(its.x + 20, its.y - 3)
    await page.mouse.move(cross.x + 16, cross.y + 16)
    await page.mouse.down()
    await page.mouse.up()
    await waitFor(page, [FOUR[0], FOUR[2], FOUR[3]])
    await tile(page, FOUR[0]).hover()
    await drop.click()
    await waitFor(page, [FOUR[2], FOUR[3]])
    // ne resta uno solo, che non aspetta più niente: la lista sparisce
    await tile(page, FOUR[2]).hover()
    await drop.click()
    await list(page).waitFor({ state: 'detached' })
  }, 'tasks=4')
})

test('SC-231, PA-128: un clic lo fa subito, e quello di prima diventa il secondo; vale anche per «Servi»', async () => {
  await inShop(async (page) => {
    await tile(page, FOUR[2]).click()
    await waitFor(page, [FOUR[2], FOUR[0], FOUR[1], FOUR[3]])
    await tile(page, FOUR[3]).click()
    await waitFor(page, [FOUR[3], FOUR[2], FOUR[0], FOUR[1]])
    // un clic su quello in corso non cambia niente
    await tile(page, FOUR[3]).click()
    await waitFor(page, [FOUR[3], FOUR[2], FOUR[0], FOUR[1]])
  }, 'tasks=4')
})

test('SC-231, PA-34: trascinando si cambia l’ordine; «Servi» non si trascina, e niente gli va oltre', async () => {
  await inShop(async (page) => {
    await drag(page, FOUR[2], -46)
    // mentre si tiene giù le altre si sono già scostate
    assert.deepEqual(await inOrder(page), [FOUR[0], FOUR[2], FOUR[1], FOUR[3]])
    await page.mouse.up()
    await waitFor(page, [FOUR[0], FOUR[2], FOUR[1], FOUR[3]])
    // davanti alla prima: comincia subito
    await drag(page, FOUR[1], -120)
    await page.mouse.up()
    await waitFor(page, [FOUR[1], FOUR[0], FOUR[2], FOUR[3]])
    await drag(page, FOUR[1], 300)
    // tenendolo oltre «Servi», gli resta davanti
    assert.deepEqual(await inOrder(page), [FOUR[0], FOUR[2], FOUR[1], FOUR[3]])
    await page.mouse.up()
    await waitFor(page, [FOUR[0], FOUR[2], FOUR[1], FOUR[3]])
    await drag(page, FOUR[3], -130)
    assert.deepEqual(await inOrder(page), [FOUR[0], FOUR[2], FOUR[1], FOUR[3]])
    await page.mouse.up()
  }, 'tasks=4')
})

test('SC-231: se le regole dicono di no l’ordine torna quello di prima, e il motivo si legge sopra la figurina', async () => {
  await inShop(async (page) => {
    await waitFor(page, FOUR)
    await tile(page, FOUR[2]).click()
    await page.getByRole('alert').waitFor()
    await waitFor(page, FOUR)
    assert.equal(await status(page).innerText(), 'aperta')
  }, 'tasks=4&refuse=yes')
})

test('PA-32, PA-33, PA-128: nel gioco vero: tre «Monta» uno dopo l’altro si mettono in lista, e finito uno passa da solo al prossimo; quello interrotto riprende da dov’era', async () => {
  await inShop(async (page) => {
    const build = async (col: number, row: number): Promise<void> => {
      const { x, y } = await point(page, col, row)
      await page.mouse.click(x, y)
      await button(page, 'Monta').click()
    }
    const [small, other, gondola] = ['Monta: Scaffale a parete piccolo 1', 'Monta: Scaffale a parete piccolo 2', 'Monta: Gondola doppia piccola 1']
    await page.keyboard.press('Space')
    await build(2, 2)
    await build(3, 2)
    await waitFor(page, [small, other])
    // chi è già in lista lo dice sul suo pulsante
    await page.getByRole('button', { name: 'In lista' }).waitFor()
    assert.equal(await page.getByRole('button', { name: 'In lista' }).isEnabled(), false)
    await build(4, 5)
    await page.keyboard.press('Escape')
    await waitFor(page, [small, other, gondola])
    // comincia a montare, poi un altro gli passa davanti: diventa il secondo
    await page.waitForTimeout(4_000)
    await tile(page, other).click()
    await waitFor(page, [other, small, gondola])
    // quindici minuti di montaggio, cioè quindici secondi: poi tocca al prossimo
    const until = Date.now() + 40_000
    while ((await inOrder(page)).length > 2 && Date.now() < until) await page.waitForTimeout(100)
    assert.deepEqual(await inOrder(page), [small, gondola])
    // di quello interrotto restano solo i minuti che mancavano; resta la gondola sola, che non aspetta più niente
    const since = Date.now()
    await list(page).waitFor({ state: 'detached', timeout: 25_000 })
    assert.ok(Date.now() - since < 15_000, `ci ha messo ${Date.now() - since} ms: ha ricominciato da capo`)
  }, 'rules=real&game=first-furniture')
})
