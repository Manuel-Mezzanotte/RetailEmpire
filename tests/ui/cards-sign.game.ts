// Il nome del negozio, dalla scheda dell'insegna (capitolo 8, SC-64; capitolo 1, PA-19 e PA-26): nel negozio 3D vero, e nella pagina vera con i
// salvataggi. I due colori sono in `cards-wall.game.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { inShop as opened, withNewGame } from './entry/new-game-page'
import { backToMenu, createGame, nextSave, show, slotsOf, underContinue } from './game-page/saves-page'
import { gameNow, playing, seenAt } from './real-shop'
import { button, cell, lines } from './shop-page'
import { card } from './states'

const field = (page: Page): Locator => page.getByRole('textbox', { name: 'Nome del negozio', exact: true })
/** Clicca l'insegna dov'è sulla facciata, accanto all'ingresso, e aspetta la sua scheda. Sulla mappa piatta sta davanti all'ingresso. */
async function openSign(page: Page, { x, y } = seenAt(page, 7, 11.6, 0.3)): Promise<void> {
  await page.mouse.move(x + 3, y + 1)
  await page.mouse.move(x, y)
  await page.mouse.click(x, y)
  await page.getByRole('region', { name: 'Insegna', exact: true }).waitFor()
}
/** L'insegna fuori, com'è disegnata nel negozio. Il puntatore non deve starci sopra. */
async function outside(page: Page): Promise<string> {
  await page.mouse.move(640, 300)
  const { x, y } = seenAt(page, 7, 11.6, 0.3)
  let last = '', now = ''
  // finché non sta ferma: il nome nuovo arriva sulla facciata un attimo dopo
  for (let looks = 0; looks < 40 && (looks < 4 || last !== now); looks++) {
    await page.waitForTimeout(150)
    last = now
    now = (await page.screenshot({ clip: { x: x - 110, y: y - 16, width: 220, height: 32 } })).toString('base64')
  }
  return now
}
const nameNow = async (page: Page): Promise<string> => (await gameNow(page)).shop.name

const COUNT = 'Usa da 2 a 24 caratteri, con almeno una lettera o una cifra.', no = (what: string): string => `Sull’insegna non si può scrivere: ${what}`
/** Ciò che si scrive, e perché non va bene; `null` se va bene. I caratteri e i due messaggi sono quelli di PA-19. */
const TYPED = [
  ['', COUNT], ['   ', COUNT], ['A', COUNT], ['Bo', null], ['7', COUNT], ['77', null], ['&-.', COUNT],
  // 24 caratteri, e uno di troppo; uno spazio in fondo non conta
  ['Supermercato Dell\'Angolo', null], ['Supermercato Dell\'Angolo ', null], ['Supermercato Dell\'Angoloo', COUNT],
  ['L’Emporio', null], ['Caffè Ñandú', null], ['Bar 🍕', no('🍕')], ['Da @Gino', no('@')], ['<b>Bar</b>', no('< > /')], ['商店', no('商 店')],
] as const

test('PA-19 e SC-64: mentre si scrive il nome si legge perché non va bene, «Fatto» e Invio non valgono, e il negozio tiene quello di prima', async () => {
  await playing('new', async (page) => {
    await openSign(page)
    assert.equal(await field(page).inputValue(), 'Via Roma')
    for (const [name, why] of TYPED) {
      await field(page).fill(name)
      const said = card(page).getByText(/^(Usa da|Sull’insegna non)/)
      if (why) await said.getByText(why, { exact: true }).or(card(page).getByText(why, { exact: true })).first().waitFor({ timeout: 5_000 })
      else await said.waitFor({ state: 'detached', timeout: 5_000 })
      assert.equal(await button(page, 'Fatto').isEnabled(), why === null, `«${name}»`)
      if (why) await page.keyboard.press('Enter')
      assert.equal(await card(page).count(), 1, `con «${name}» la scheda si è chiusa`)
    }
    assert.equal(await nameNow(page), 'Via Roma')
    // chiudendo con un nome che non va bene resta quello di prima
    await field(page).fill('B')
    await button(page, 'Chiudi').click()
    await card(page).waitFor({ state: 'detached' })
    assert.equal(await nameNow(page), 'Via Roma')
  })
})

test('SC-64 e PA-26: con «Fatto», con Invio e con la ✕ il nome nuovo vale, già in ordine, e si vede sulla facciata; con «Annulla» torna quello trovato', async () => {
  await playing('new', async (page) => {
    const before = await outside(page), seen = new Set([before])
    for (const [typed, name, leave] of [
      ['  L’Emporio di Zoè ', 'L\'Emporio di Zoè', () => button(page, 'Fatto').click()], ['Bo', 'Bo', () => page.keyboard.press('Enter')], ['Supermercato Dell\'Angolo', 'Supermercato Dell\'Angolo', () => button(page, 'Chiudi').click()],
    ] as const) {
      await openSign(page)
      await field(page).fill(typed)
      await leave()
      await card(page).waitFor({ state: 'detached' })
      assert.equal(await nameNow(page), name)
      const now = await outside(page)
      assert.ok(!seen.has(now), `sulla facciata «${name}» non si vede`)
      seen.add(now)
      await openSign(page)
      assert.equal(await field(page).inputValue(), name)
      await button(page, 'Chiudi').click()
      await card(page).waitFor({ state: 'detached' })
    }
    // «Annulla» rimette il nome che c'era aprendo la scheda, anche se quello nuovo è già arrivato alle regole
    await openSign(page)
    await field(page).fill('Un altro nome')
    await page.keyboard.press('Tab')
    await button(page, 'Annulla').click()
    await card(page).waitFor({ state: 'detached' })
    await outside(page)
    assert.equal(await nameNow(page), 'Supermercato Dell\'Angolo')
    // e il primo di tutti si rivede uguale
    await openSign(page)
    await field(page).fill('Via Roma')
    await button(page, 'Fatto').click()
    await card(page).waitFor({ state: 'detached' })
    assert.equal(await outside(page), before)
  })
})

test('SC-64, PA-30: il nome nuovo si legge nel menu delle partite, e dopo la ricarica il negozio si chiama ancora così', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await openSign(page, cell(11.5, 11.9))
    await field(page).fill('L’Emporio di Zoè')
    await button(page, 'Fatto').click()
    await card(page).waitFor({ state: 'detached' })
    // la scheda si chiude subito, e che c'è da salvare la pagina lo sa quando le regole hanno risposto: allora riaprendola c'è il nome nuovo
    await openSign(page, cell(11.5, 11.9))
    assert.equal(await field(page).inputValue(), 'L\'Emporio di Zoè')
    await button(page, 'Chiudi').click()
    const saved = nextSave(page)
    await show(page, false)
    await saved
    assert.equal((await slotsOf(page))[0]?.summary.shop, 'L\'Emporio di Zoè')
    await backToMenu(page)
    assert.match(await underContinue(page), /^L'Emporio di Zoè, giorno 1, lunedì 07:00$/)
    await button(page, 'Carica partita').click()
    await page.getByText('L\'Emporio di Zoè', { exact: true }).first().waitFor()
    await page.keyboard.press('Escape')
    await button(page, 'Continua').click()
    await opened(page)
    await openSign(page, cell(11.5, 11.9))
    assert.deepEqual([await field(page).inputValue(), (await lines(card(page)))[0]], ['L\'Emporio di Zoè', 'Insegna'])
  })
})
