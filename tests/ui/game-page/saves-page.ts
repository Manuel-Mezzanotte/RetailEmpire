// Le partite salvate, per le prove nel browser: che cosa tiene il sito vero, e che cosa ci mette un altro computer dello stesso giocatore.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { APIResponse, Locator, Page } from 'playwright-core'
import { type EraseRequest, packSave, PLAYER_HEADER, type SlotNumber, type SlotsAnswer, type StoredSave, type Uuid } from '../../../src/shared/saves'
import type { SlotSummary } from '../../../src/shared/slots'
import { button } from '../entry/entry-page'
import { create, inShop, nameField } from '../entry/new-game-page'

declare const window: { readonly __said: readonly { readonly kind: string; readonly player?: string }[] }

/** Una domanda al sito, con l'accesso di chi è nella pagina ma senza passare da lei. */
async function ask(page: Page, line: string, body?: Uint8Array | object): Promise<APIResponse> {
  const [method, address] = line.split(' '), player = await page.evaluate(() => window.__said.findLast(({ kind }) => kind === 'start')?.player ?? '')
  const answer = await page.context().request.fetch(address, {
    method, data: body && Buffer.from(body instanceof Uint8Array ? body : JSON.stringify(body)),
    headers: { [PLAYER_HEADER]: player, origin: new URL(page.url()).origin, ...(body && { 'content-type': body instanceof Uint8Array ? 'application/octet-stream' : 'application/json' }) },
  })
  assert.equal(answer.status(), 200, `${line}: ${await answer.text()}`)
  return answer
}
export const slotsOf = async (page: Page): Promise<SlotsAnswer['slots']> => ((await (await ask(page, 'GET /api/saves')).json()) as SlotsAnswer).slots
/** Nome, negozio e saldo di ogni slot: ciò che basta a riconoscere una partita. */
export const shopsOf = async (page: Page): Promise<(string | null)[]> => (await slotsOf(page)).map((copy) => copy && [copy.name, copy.summary.shop].filter(Boolean).join(': '))

/** La partita che c'è in uno slot, compressa com'è sul sito. */
export const fileIn = async (page: Page, slot: SlotNumber): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await (await ask(page, `GET /api/saves/${slot}`)).body())

interface Elsewhere extends Partial<SlotSummary> {
  readonly name?: string | null
  readonly file?: Uint8Array<ArrayBuffer>
  /** La copia da cui la partita è andata avanti. */
  readonly base?: Uuid | null
}
/** Un altro computer salva in uno slot la partita che c'è nello slot 1. Si può cambiare ciò che si legge di lei, o darle un file tutto suo. */
export async function saveElsewhere(page: Page, slot: SlotNumber, { name = null, base = null, file, ...summary }: Elsewhere = {}): Promise<Uuid> {
  const slots = await slotsOf(page), [first] = slots, there = slots[slot - 1], save = randomUUID(), window = randomUUID()
  assert.ok(first, 'nello slot 1 non c’è una partita da cui partire')
  const game = file ?? await fileIn(page, 1)
  // nello slot 1 scrive solo chi gioca: di là si apre la partita, si salva e si chiude
  if (slot === 1) await ask(page, 'POST /api/play', { window, take: true })
  await ask(page, `PUT /api/saves/${slot}`, packSave({ save, after: there?.save ?? null, base, kept: null, game: randomUUID(), window, name, summary: { ...first.summary, ...summary } }, null, game))
  if (slot === 1) await ask(page, 'DELETE /api/play', { window })
  return save
}

/** Un altro computer elimina uno slot, dopo aver visto ciò che c'è sul sito (PA-98). */
export async function eraseElsewhere(page: Page, slot: SlotNumber): Promise<void> {
  const saw = (await slotsOf(page))[slot - 1]?.save ?? null
  await ask(page, `DELETE /api/saves/${slot}`, { erase: randomUUID(), saw, copies: [] } satisfies EraseRequest)
}

/** La pagina si nasconde, come cambiando scheda, o torna in vista. */
export const show = (page: Page, on: boolean): Promise<unknown> => page.evaluate(`(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: ${!on} })
  document.dispatchEvent(new Event('visibilitychange'))
})()`)
/** La prossima copia che il sito conferma. Si chiede prima di ciò che la fa nascere. */
export const nextSave = (page: Page, slot: SlotNumber = 1): Promise<unknown> => page.waitForResponse((answer) => answer.request().method() === 'PUT' && answer.url().endsWith(`/api/saves/${slot}`) && answer.ok())

/** Scrive il nome, crea la partita, entra nel negozio, e aspetta che la prima copia sia sul sito. */
export async function createGame(page: Page, name: string): Promise<StoredSave> {
  await nameField(page).fill(name)
  const saved = nextSave(page)
  await create(page).click()
  await inShop(page)
  await saved
  const [first] = await slotsOf(page)
  assert.ok(first, 'la partita nuova non è sul sito')
  return first
}
/** Ricarica la pagina e aspetta il menu. */
export async function backToMenu(page: Page): Promise<void> {
  await page.reload()
  await button(page, 'Nuova partita').waitFor()
}
/** Una domanda che ha preso il posto di ciò che c'era, dal suo titolo. */
export const question = (page: Page, title: string): Locator => page.getByRole('group', { name: title, exact: true })
/** Le risposte di una domanda, dall'alto in basso; sotto alcune si legge che cosa si perde. */
export const answers = async (asks: Locator): Promise<string[]> => (await asks.getByRole('button').allInnerTexts()).map(plain)
/** Un testo con gli spazi di sempre: fra una cifra e «€» ce n'è uno che non va a capo. */
export const plain = (text: string): string => text.replaceAll('\u00a0', ' ')

/** Uno dei tre slot, in «Carica partita» e in «Partita». */
export const slot = (page: Page, number: SlotNumber): Locator => page.getByRole('region', { name: `Slot ${number}`, exact: true })
export const load = (page: Page, number: SlotNumber): Locator => slot(page, number).getByRole('button', { name: 'Carica', exact: true })
/** Tutto ciò che si legge su uno slot, riga per riga. */
export const read = async (page: Page, number: SlotNumber): Promise<string[]> => plain(await slot(page, number).innerText()).split('\n').filter((line) => line.trim())
/** «25 dicembre 2026, 15:05», nell'ora di questo computer. */
export function realDate(at: string | undefined): string {
  const here = new Date(at ?? NaN), two = (n: number) => String(n).padStart(2, '0')
  return `${here.getDate()} ${here.toLocaleDateString('it-IT', { month: 'long' })} ${here.getFullYear()}, ${two(here.getHours())}:${two(here.getMinutes())}`
}

/** L'ora che si legge nella barra: «07:04». Con il tablet aperto si legge due volte. */
export const hour = (page: Page): Promise<string> => page.getByText(/^Lunedì \d\d:\d\d$/).first().innerText().then((text) => text.slice(-5))
/** Fa correre il tempo della partita per qualche minuto. */
export async function play(page: Page, until: RegExp): Promise<void> {
  await page.keyboard.press('Space')
  await page.getByText(until).first().waitFor()
}
/** Mette in pausa, e dice che ora è. */
export async function stop(page: Page): Promise<string> {
  await page.keyboard.press('Space')
  await page.getByText('In pausa', { exact: true }).first().waitFor()
  return hour(page)
}

/** Che cosa si legge sotto «Continua», in una riga sola: «Via Roma, giorno 1, lunedì 07:05». */
export async function underContinue(page: Page): Promise<string> {
  const said = await page.getByRole('navigation').getByRole('button', { name: 'Continua', exact: true }).evaluate((node) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.innerText ?? '')
  return said.trim().replace(/\s*\nG/, ', g')
}
