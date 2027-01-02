// «Nuova partita», per le prove che ci passano: come ci si arriva, che cosa è scelto, che cosa si vede sull'insegna, che cosa parte.
import assert from 'node:assert/strict'
import type { Locator, Page } from 'playwright-core'
import type { NewGame } from '../../../src/shared/envelopes'
import { somebody, type Person } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { button, field, signUp } from './entry-page'

export const CHOICES = ['Simbolo', 'Principale', 'Secondario', 'Avatar', 'Difficoltà'] as const
export type Choice = (typeof CHOICES)[number]

/** Prima che la pagina parta, si mette fra lei e il browser: tiene da parte ciò che si dice ai processi, e le immagini che si fa da sola finché non le libera. */
export const LISTEN = `(() => {
  const post = Worker.prototype.postMessage, name = URL.createObjectURL, free = URL.revokeObjectURL
  window.__said = []
  window.__images = new Map()
  Worker.prototype.postMessage = function (said, ...rest) { window.__said.push(said ?? {}); return post.call(this, said, ...rest) }
  URL.createObjectURL = (image) => { const address = name.call(URL, image); window.__images.set(address, image); return address }
  URL.revokeObjectURL = (address) => { window.__images.delete(address); free.call(URL, address) }
})()`
declare const window: { readonly __said: readonly { readonly kind: string; readonly start?: NewGame }[]; readonly __images: ReadonlyMap<string, Blob> }

/** Si registra e va in «Nuova partita». In `/dev/entry` le miniature sono finte e il negozio è la mappa piatta; le regole sono quelle vere. */
export async function withNewGame(run: (page: Page, person: Person) => Promise<void>, address = '/dev/entry', expected?: RegExp): Promise<void> {
  await withPage(address, async (page) => {
    const person = somebody()
    await page.addInitScript(LISTEN)
    await page.reload()
    await signUp(page, person)
    await button(page, 'Nuova partita').click()
    await nameField(page).waitFor()
    await run(page, person)
  }, expected)
}

export const nameField = (page: Page): Locator => field(page, 'Nome del negozio')
export const create = (page: Page): Locator => button(page, 'Crea partita')
export const options = (page: Page, choice: Choice): Locator => page.getByRole('radiogroup', { name: choice, exact: true }).getByRole('radio')
/** Il riquadro da premere: la scelta del browser, lì sotto, non si vede. */
export const option = (page: Page, choice: Choice, name: string): Locator => page.getByRole('radiogroup', { name: choice, exact: true }).getByTitle(name, { exact: true })
export const namesOf = (page: Page, choice: Choice): Promise<(string | null)[]> => options(page, choice).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')))
/** Che cosa è scelto, riga per riga. */
export async function chosen(page: Page): Promise<Record<string, string | null>> {
  const found: Record<string, string | null> = {}
  for (const choice of CHOICES) {
    const checked = await options(page, choice).evaluateAll((all) => all.filter((one) => (one as HTMLInputElement).checked).map((one) => one.getAttribute('aria-label')))
    assert.equal(checked.length, 1, `in «${choice}» le scelte sono ${checked.length}`)
    found[choice] = checked[0]
  }
  return found
}

export const signImage = (page: Page): Locator => page.getByRole('img', { name: 'L’insegna del tuo negozio' })
/** L'insegna disegnata adesso: è quella finta, quindi il nome e i colori ci sono scritti dentro. */
export const sign = (page: Page): Promise<string> => signImage(page).evaluate((image) => window.__images.get((image as HTMLImageElement).src)?.text() ?? '')
/** Quante immagini la pagina tiene in memoria. */
export const imagesKept = (page: Page): Promise<number> => page.evaluate(() => window.__images.size)
/** Aspetta che sull'insegna ci sia tutto questo. */
export async function signShows(page: Page, ...what: readonly string[]): Promise<void> {
  let now = ''
  for (let tries = 0; tries < 50; tries++) {
    now = await sign(page)
    if (what.every((part) => now.includes(part))) return
    await page.waitForTimeout(40)
  }
  assert.fail(`sull'insegna manca qualcosa fra ${what.join(', ')}:\n${now}`)
}

/** Con quali scelte è partita la partita: ciò che la pagina ha detto alle regole. Nel sito di sviluppo React apre tutto due volte: è la stessa partita. */
export async function startOf(page: Page): Promise<NewGame> {
  // anche ai salvataggi si dice `open`, ma senza `start`
  const [start, ...others] = await page.evaluate(() => window.__said.filter((said) => said.kind === 'open' && 'start' in said).map(({ start }) => start))
  assert.ok(start, 'non è partita nessuna partita')
  for (const other of others) assert.deepEqual(other, start, 'è partita più di una partita')
  return start
}
/** Il negozio si vede. */
export const inShop = (page: Page): Promise<void> => page.getByText('Lunedì 07:00', { exact: true }).waitFor()
