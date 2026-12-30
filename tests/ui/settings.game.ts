// «Impostazioni › Suoni» (SC-155), dentro il gioco: i cursori, il tasto sotto ognuno, «Tutto a zero» e «Volumi iniziali», e che cosa resta dopo la
// ricarica. I conti li provano volumes.test.ts e `tests/audio`; qui si guarda la pagina e si ascolta ciò che arriva alle casse.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { EAR } from './ear'
import { chosen, tabTo, whereStill } from './looking'
import { button, inShop, open, tablet } from './shop-page'

const settings = (page: Page): Locator => tablet(page, 'Impostazioni')
const NAMES = ['Generale', 'Casse', 'Porta', 'Avvisi', 'Lavori', 'Fuori', 'Gente'] as const
type Name = (typeof NAMES)[number]
const slider = (page: Page, name: Name): Locator => settings(page).getByRole('slider', { name, exact: true })
const values = async (page: Page): Promise<number[]> => (await Promise.all(NAMES.map((name) => slider(page, name).inputValue()))).map(Number)
/** I numeri grandi scritti sotto i cursori: devono dire lo stesso. */
const written = async (page: Page): Promise<number[]> => (await settings(page).getByRole('listitem').locator('> b').allInnerTexts()).map(Number)
const FIRST = [60, 40, 40, 50, 40, 40, 40], NONE = NAMES.map(() => 0)
async function openSounds(page: Page): Promise<void> {
  await button(page, 'Impostazioni').click()
  await settings(page).getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name: 'Suoni' }).click()
  await slider(page, 'Generale').waitFor()
}
const press = (page: Page, name: string): Promise<void> => settings(page).getByRole('button', { name, exact: true }).click()
/** Ciò che la pagina ha chiesto ai suoni dall'ultima volta: le prove dei cursori. */
const samples = (page: Page): Promise<string[]> => page.evaluate("window.sounds.splice(0).filter((one) => one.startsWith('sample'))")

test('SC-155, AS-110: sette cursori nel loro ordine, senza la musica che arriva dopo; uno si trascina, vale subito e, quando lo si lascia, si sente una prova', async () => {
  await inShop(async (page) => {
    await openSounds(page)
    assert.deepEqual(await settings(page).getByRole('slider').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label'))), [...NAMES])
    assert.deepEqual([await values(page), await written(page)], [FIRST, FIRST])
    // «Lavori» in fondo: basta afferrarne la manopola e portarla giù
    const { x, y, width, height } = await whereStill(slider(page, 'Lavori'))
    await samples(page)
    await page.mouse.move(x + width / 2, y + 0.6 * height)
    await page.mouse.down()
    await page.mouse.move(x + width / 2, y + height - 2, { steps: 8 })
    assert.deepEqual([(await written(page))[4], await samples(page)], [0, []], 'mentre lo si trascina il numero cambia, e non suona ancora niente')
    await page.mouse.up()
    assert.deepEqual([await samples(page), (await values(page)).filter((_, i) => i !== 4)], [['sample work'], FIRST.toSpliced(4, 1)])
    // il cursore non resta scelto: Spazio è la pausa, e le frecce non lo muovono
    await page.keyboard.press('ArrowUp')
    assert.deepEqual([(await values(page))[4], await chosen(page)], [0, 'niente'])
  }, 'settings=yes&sounds=written')
})

test('SC-155: il tasto sotto un cursore lo spegne e lo rimette dov’era; «Tutto a zero» e «Volumi iniziali» valgono subito, senza chiedere', async () => {
  await inShop(async (page) => {
    await openSounds(page)
    await slider(page, 'Generale').fill('80')
    await slider(page, 'Casse').fill('25')
    const mine = [80, 25, 40, 50, 40, 40, 40]
    assert.deepEqual(await values(page), mine)
    await press(page, 'Spegni: Casse')
    assert.deepEqual(await values(page), mine.with(1, 0))
    await press(page, 'Riaccendi: Casse')
    assert.deepEqual(await values(page), mine)
    await press(page, 'Tutto a zero')
    assert.deepEqual([await values(page), await written(page)], [NONE, NONE])
    assert.equal(await settings(page).getByRole('button', { name: /^Riaccendi: / }).count(), 7)
    // se ne riaccende una sola: torna al suo volume, e «Generale» dove lo si teneva
    await press(page, 'Riaccendi: Casse')
    assert.deepEqual(await values(page), [80, 25, 0, 0, 0, 0, 0])
    await press(page, 'Volumi iniziali')
    assert.deepEqual(await values(page), FIRST)
  }, 'settings=yes&sounds=written')
})

test('SC-155, SC-167: con la sola tastiera: Tab porta ai cursori, le frecce li muovono di uno e Pag di dieci, e il tasto di sotto li spegne; Tab da solo non fa sentire niente', async () => {
  await inShop(async (page) => {
    await openSounds(page)
    await samples(page)
    await tabTo(page, 'Avvisi')
    assert.deepEqual(await samples(page), [])
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowDown')
    assert.deepEqual([(await values(page))[3], await samples(page)], [51, ['sample notices', 'sample notices', 'sample notices']])
    await page.keyboard.press('PageDown')
    assert.equal((await values(page))[3], 41)
    await page.keyboard.press('Home')
    assert.equal((await values(page))[3], 0)
    await page.keyboard.press('Tab')
    assert.match(await chosen(page), /Riaccendi: Avvisi/)
    await page.keyboard.press('Enter')
    // l'ultimo numero lasciato prima dello zero
    assert.equal((await values(page))[3], 41)
    await page.keyboard.press('Escape')
    await settings(page).waitFor({ state: 'detached' })
  }, 'settings=yes&sounds=written')
})

/** Sposta «Casse» con una freccia, che fa sentire la prova, finché qualcosa arriva alle casse o per otto volte. Dice quanto forte. */
async function listen(page: Page, arrow: 'ArrowUp' | 'ArrowDown'): Promise<number> {
  let most = 0
  for (let tries = 0; tries < 8 && most <= 0.001; tries++) {
    await slider(page, 'Casse').press(arrow)
    await page.waitForTimeout(250)
    most = Math.max(most, await page.evaluate<number>('window.loudest()'))
  }
  return most
}

test('SC-155, AS-117: «Tutto a zero» è muto davvero, anche dopo aver ricaricato la pagina; riacceso un volume solo, si sente', async () => {
  await withPage('/dev/ui/shop?settings=yes', async (page) => {
    const reload = async (): Promise<void> => { await page.reload(); await open(page); await openSounds(page) }
    await page.addInitScript({ content: EAR })
    await reload()
    assert.ok(await listen(page, 'ArrowUp') > 0.001, 'all’inizio non si sente niente')
    await press(page, 'Tutto a zero')
    await reload()
    assert.deepEqual([await values(page), await listen(page, 'ArrowDown')], [NONE, 0])
    await press(page, 'Riaccendi: Casse')
    assert.ok(await listen(page, 'ArrowUp') > 0.001, 'riacceso non si sente')
    const mine = await values(page)
    assert.deepEqual(mine.filter(Boolean), [60, mine[1]])
    await reload()
    assert.deepEqual(await values(page), mine)
  })
})

test('SC-150, SC-154, SC-165: «Gioco» cambia subito lingua e qualità, e si ritrovano dopo la ricarica; «Comandi» rilegge i tasti; riaprendo si torna a «Partita»', async () => {
  await withPage('/dev/ui/shop?settings=yes', async (page) => {
    const inside = page.getByRole('dialog'), pageKey = (name: string): Locator => page.getByRole('navigation', { name: /^(Pagine|Pages)$/ }).getByRole('button', { name, exact: true }), choice = (name: string): Locator => inside.getByRole('button', { name, exact: true, pressed: true })
    await open(page)
    await button(page, 'Impostazioni').click()
    assert.deepEqual(await page.getByRole('navigation', { name: 'Pagine' }).getByRole('button').allInnerTexts(), ['Partita', 'Gioco', 'Suoni', 'Comandi', 'Account'])
    await pageKey('Gioco').click()
    await Promise.all([choice('Italiano').waitFor(), choice('Media').waitFor()])
    await inside.getByRole('button', { name: 'Bassa' }).click()
    await inside.getByRole('button', { name: 'English' }).click()
    await Promise.all([choice('English').waitFor(), choice('Low').waitFor()])
    await pageKey('Controls').click()
    assert.deepEqual(await inside.getByRole('term').filter({ hasText: /^(Space|Esc|R)$/ }).allInnerTexts(), ['Space', 'Esc', 'R'])
    await page.reload()
    await open(page)
    await button(page, 'Settings').click()
    assert.equal(await pageKey('Game').getAttribute('aria-current'), 'page')
    await pageKey('General').click()
    await Promise.all([choice('English').waitFor(), choice('Low').waitFor()])
  })
})
