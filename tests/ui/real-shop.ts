// Il gioco vero, per chi ci gioca da una prova: regole vere e negozio 3D vero. Si clicca una casella dove la si vede, e in ogni momento si può
// leggere la partita che c'è sotto, com'è nel processo delle regole: così ciò che si legge sullo schermo si confronta con ciò che c'è davvero.
import assert from 'node:assert/strict'
import type { Page, Worker as Behind } from 'playwright-core'
import { TRUCK_STOP, getFurniture, minutes, nameOf } from '../../src/catalog'
import { advance, apply, pack, unpack, type SavedGame, type State } from '../../src/rules'
import type { FurnitureState } from '../../src/rules/state'
import { cellFrom, lot } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { Reply } from '../../src/shared/reasons'
import { Camera } from '../../src/world/camera'
import { SIZE } from '../../src/world/driving'
import { withPage } from '../setup/browser'
import { process } from './entry/entry-page'
import { lines, open } from './shop-page'
import { card } from './states'

/** Il negozio di partenza, che la prima inquadratura prende tutto (AS-53): dalla casella 2, 2 alla 20, 11, con un metro d'aria e due davanti. */
const SHOP = { minX: 48, maxX: 69, minZ: 66, maxZ: 79 }
/** Le pagine in cui adesso c'è un camion fermo allo scarico: l'inquadratura comprende anche lui (AS-50). */
const unloading = new WeakSet<Page>()
/** Quanto coprono le due barre, e la distanza più vicina di quell'inquadratura. */
const BARS = { top: 44, bottom: 56, left: 0, right: 0 }, NEAREST = 16.8

/** Dove si vede un punto del negozio, nella prima inquadratura, che è quella del tasto 0. Le caselle si contano dal lotto; `up`: a che altezza, in metri. */
export function seenAt(page: Page, col: number, row: number, up = 0): { x: number; y: number } {
  const camera = new Camera(), { width, height } = page.viewportSize() ?? assert.fail('la pagina non ha una misura')
  camera.resize(width, height)
  camera.covered(BARS)
  camera.place(camera.framing(unloading.has(page) ? { ...SHOP, maxX: TRUCK_STOP.x + SIZE.width / 2 } : SHOP, 0, 2, NEAREST))
  const cell = lot(col, row)
  return camera.toScreen(cell.col - 0.5, up, cell.row - 0.5)
}

/** La partita com'è adesso nel processo delle regole, come se la si salvasse e riaprisse in questo momento. */
export async function gameNow(page: Page): Promise<State> { return unpack(await savedNow(page)) }
export async function savedNow(page: Page): Promise<SavedGame> {
  const text = await (await process(page, 'rules')).evaluate(() => new Promise<string>((done) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }: MessageEvent<{ bytes: Uint8Array<ArrayBuffer> }>) => { port1.close(); done(new TextDecoder().decode(data.bytes)) }
    self.dispatchEvent(new MessageEvent('message', { data: { kind: 'saveTo', to: port2, page: null } }))
  }))
  return JSON.parse(text) as SavedGame
}

/**
 * Il negozio vero in `/dev/ui/shop`, già aperto e fermo: su una partita pronta, o su una qualunque fatta dalla prova, che arriva al processo delle
 * regole come il salvataggio di uno slot.
 */
export const playing = (game: string | State, run: (page: Page) => Promise<void>): Promise<void> =>
  withPage(`/dev/ui/shop?rules=real&world=real${typeof game === 'string' ? `&game=${game}` : ''}`, async (page) => {
    if (typeof game !== 'string') await page.evaluate((text) => {
      const send = Worker.prototype.postMessage as (this: Worker, message: unknown, give?: unknown) => void
      Worker.prototype.postMessage = function (this: Worker, message: { readonly kind?: string } | null, give?: unknown) {
        if (message?.kind !== 'open') return send.call(this, message, give)
        send.call(this, { kind: 'open', start: null, saved: new TextEncoder().encode(text) })
      }
    }, JSON.stringify({ ...pack(game), page: null }))
    await open(page)
    await run(page)
  })

/** Una casella contata dal lotto, dal suo numero. */
export const inLot = (number: number): readonly [col: number, row: number] => { const { col, row } = cellFrom(number); return [col - lot(0, 0).col, row - lot(0, 0).row] }
/** Come si scrive un importo: con i centesimi solo se ci sono, o sempre. */
export const euro = (cents: number, always = false): string => `${Math.floor(cents / 100).toLocaleString('it', { useGrouping: 'always' })}${cents % 100 || always ? `,${String(cents % 100).padStart(2, '0')}` : ''} €`
export const pounds = (cents: number, always = false): string => `€${Math.floor(cents / 100).toLocaleString('en')}${cents % 100 || always ? `.${String(cents % 100).padStart(2, '0')}` : ''}`
/** Di un salvataggio, ciò che decidono le regole: la pagina ci aggiunge ciò che sta guardando e con quale gioco è scritto. */
const rulesOf = ({ format, totals, names, state }: SavedGame & { readonly names?: unknown; readonly state?: unknown }): unknown => ({ format, totals, names, state })
/** Il nome di un arredo nelle schede: di una cassa «Cassa 1». */
export const titleOf = ({ model, number }: FurnitureState, english = false): string => `${getFurniture(model).category === 'checkouts' ? (english ? 'Checkout' : 'Cassa') : nameOf(model)[english ? 'en' : 'it']} ${number}`

/**
 * La stessa partita due volte: nel browser, dove si clicca, e qui, con i comandi che ci si aspetta da ogni clic, scritti a mano. Da fermi devono
 * essere identiche, pezzo per pezzo; così un pulsante non può fare altro da ciò che c'è scritto sopra.
 */
export class Twins {
  private constructor(readonly page: Page, readonly here: State, private readonly behind: Behind, private readonly fast: number, private readonly on: Following) { this.looks() }
  /** Il camion è fermo, o ha appena cominciato a chiudere le porte: ci mette un secondo, che nel gioco è un minuto. */
  private looks(): void {
    const { now, truck: { doing, since } } = this.here
    if (doing === 'here' || (doing === 'leaving' && now < since + minutes(1))) unloading.add(this.page)
    else unloading.delete(this.page)
  }

  /** `fast`: quante volte più svelto dell'orologio va il gioco. */
  static async of(page: Page, here: State, fast: number, on: Following = { pass: (to) => advance(here, to), did: () => undefined }): Promise<Twins> {
    const behind = await process(page, 'rules')
    await behind.evaluate((times) => {
      const me = self as unknown as { heard: unknown[]; run: (times: number) => void }, real = performance.now.bind(performance)
      let from = real(), at = from, speed = times
      me.heard = []
      self.addEventListener('message', ({ data }: MessageEvent<{ kind: string; command?: { do: string } }>) => { if (data.kind === 'command' && data.command?.do !== 'time.pause') me.heard.push(data.command) })
      performance.now = () => at + (real() - from) * speed
      me.run = (now) => { [at, from, speed] = [performance.now(), real(), now] }
    }, fast)
    return new Twins(page, here, behind, fast, on)
  }

  private async heard(): Promise<Command[]> {
    return JSON.parse(await this.behind.evaluate(() => { const me = self as unknown as { heard: unknown[] }, all = JSON.stringify(me.heard); me.heard = []; return all })) as Command[]
  }
  /** Le due partite, adesso, sono la stessa. Dà quella del browser, com'è salvata e riaperta. */
  async same(what: string): Promise<State> {
    const saved = await savedNow(this.page), { now } = unpack(saved)
    if (now > this.here.now) {
      this.on.pass(now)
      // nel browser il tempo l'ha fermato la pausa, che è un comando: dopo ogni comando si guarda che cosa non va, anche a metà di un minuto
      assert.ok(apply(this.here, { do: 'time.pause', on: true }).ok)
    }
    assert.deepEqual(rulesOf(saved), rulesOf(JSON.parse(JSON.stringify(pack(this.here))) as SavedGame), `${what}: nel browser è un’altra partita`)
    this.looks()
    return this.here
  }
  async pause(on: boolean): Promise<void> {
    const paused = this.page.locator('header').first().getByText(/^(In pausa|Paused)$/)
    if ((await paused.count() > 0) === on) return
    // prima di fermarsi si torna all'orologio vero: la scena è sempre un attimo indietro, e a dodici volte tanto un attimo è una casella intera
    if (on) { await this.run(1); await this.page.waitForTimeout(400) }
    await this.page.keyboard.press('Space')
    await paused.waitFor({ state: on ? 'visible' : 'hidden', timeout: 20_000 })
    if (!on) await this.run(this.fast)
  }
  private run(times: number): Promise<void> { return this.behind.evaluate((now) => (self as unknown as { run: (times: number) => void }).run(now), times) }
  /** Fa una cosa da fermi: arrivano quei comandi e nessun altro, e dopo le due partite sono ancora la stessa. */
  async gives(what: string, run: () => Promise<unknown>, ...wanted: Command[]): Promise<State> {
    await this.pause(true)
    await this.same(`prima di ${what}`)
    assert.deepEqual(await this.heard(), [], `prima di ${what}`)
    await run()
    const got: Command[] = []
    for (let looks = 0; looks < 100 && got.length < wanted.length; looks++) { await this.page.waitForTimeout(100); got.push(...await this.heard()) }
    await this.page.waitForTimeout(200)
    assert.deepEqual([...got, ...await this.heard()], wanted, what)
    for (const command of wanted) {
      const reply = apply(this.here, command)
      assert.ok(reply.ok, `${what}: ${JSON.stringify(reply)}`)
      this.on.did(command, reply)
    }
    return this.same(what)
  }
  /** Il tempo va avanti finché nella partita non è successa una cosa; poi si ferma. */
  async until(what: string, ready: (state: State) => boolean): Promise<State> {
    await this.pause(false)
    for (let looks = 0; ; looks++) {
      if (ready(await gameNow(this.page))) break
      assert.ok(looks < 1_200, `non succede: ${what}`)
      await this.page.waitForTimeout(100)
    }
    await this.pause(true)
    return this.same(what)
  }

  /** Clicca un arredo dove lo si vede, e dà ciò che si legge nella sua scheda e accanto al puntatore. */
  async card(piece: FurnitureState, english = false): Promise<{ readonly beside: string; readonly read: string[] }> {
    const title = titleOf(piece, english), { place } = piece, col = place.col - lot(0, 0).col, row = place.row - lot(0, 0).row, { width, depth } = getFurniture(piece.model), aside = place.facing % 2 === 1
    const spots = Array.from({ length: width * depth }, (_, index): [number, number] => (aside ? [Math.floor(index / width), index % width] : [index % width, Math.floor(index / width)]))
    // al centro di ogni casella e, se lì davanti c'è qualcuno, un po' di fianco
    return this.click(title, [0, 0.3, -0.3].flatMap((beside) => spots.flatMap(([x, y]) => [1.4, 0.9, 0.5, 0.2].map((up) => seenAt(this.page, col + x + beside, row + y, up)))), title)
  }
  /** Clicca il primo di quei punti sotto cui si legge quel nome, e aspetta la sua scheda. `null`: ciò che accanto al puntatore non dice niente. */
  async click(name: string | null, points: readonly { readonly x: number; readonly y: number }[], title: string): Promise<{ readonly beside: string; readonly read: string[] }> {
    const { page } = this, label = page.locator('.pointer-events-none.absolute.w-max')
    await this.nothingOpen()
    for (let tries = 0; tries < 3; tries++) for (const { x, y } of points) {
      await page.mouse.move(x + 6, y + 6)
      await page.mouse.move(x, y)
      await page.waitForTimeout(100)
      const beside = (await label.allInnerTexts()).join().replaceAll('\u00a0', ' ')
      if (beside !== (name ?? '') && !beside.startsWith(`${name} · `)) continue
      await page.mouse.click(x, y)
      await page.getByRole('region', { name: title, exact: true }).waitFor()
      await page.waitForTimeout(150)
      return { beside, read: await lines(card(page)) }
    }
    return assert.fail(`${title} non si trova sotto il puntatore`)
  }
  /** La scheda di sé stessi: sopra le persone non c'è mai scritto niente (AS-83). */
  async owner(english = false): Promise<string[]> {
    const { page } = this, { cell, from, since } = this.here.people.find(({ kind }) => kind === 'owner') ?? assert.fail(), [col, row] = inLot(cell), [wasCol, wasRow] = inLot(from ?? cell)
    // fermato a metà di un passo, che dura 0,4 minuti, lo si vede fra le due caselle
    const left = from === null ? 0 : Math.max(0, 1 - (this.here.now - since) / 400), you = page.getByRole('region', { name: english ? 'You' : 'Tu', exact: true })
    // dalla cintola in su: a seconda di dove si è fermato, un arredo lì davanti può coprirne una parte
    for (const up of [0.8, 1.2, 1.5, 0.5]) {
      const { x, y } = seenAt(page, col + (wasCol - col) * left, row + (wasRow - row) * left, up)
      await this.nothingOpen()
      await page.mouse.move(x + 6, y + 6)
      await page.mouse.move(x, y)
      await page.waitForTimeout(100)
      await page.mouse.click(x, y)
      if (await you.waitFor({ timeout: 5_000 }).then(() => true, () => false)) return lines(card(page))
    }
    return assert.fail(`il proprietario non si trova in ${wasCol}, ${wasRow} → ${col}, ${row}`)
  }
  /** Chiude tutto, e rimette la prima inquadratura. */
  async nothingOpen(): Promise<void> {
    const { page } = this
    for (let presses = 0; presses < 4 && (await card(page).count() || await page.getByRole('dialog').count()); presses++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200) }
    await page.keyboard.press('0')
    await page.waitForTimeout(600)
  }
}
export interface Following { readonly pass: (to: number) => void; readonly did: (command: Command, reply: Reply) => void }

/**
 * Ciò che una scheda dice della merce è ciò che c'è: ogni ripiano o modulo con il suo prodotto e i suoi pezzi, e quanto lo si è pagato. Se in fondo
 * c'è scritto perché non si può vendere, al posto dei soldi si legge quello (SC-10).
 */
export function saysWhatIsThere(read: readonly string[], piece: FurnitureState, english = false): void {
  const language = english ? 'en' : 'it', title = titleOf(piece, english), all = `${title}: ${read.join(' / ')}`, { category } = getFurniture(piece.model)
  assert.equal(read[0], title)
  if (category === 'checkouts') return assert.equal(read[read.indexOf(english ? 'of 500' : 'su 500') - 1], String(piece.shelves[0].units), all)
  assert.ok(read.at(-2) === (english ? `You paid ${pounds(piece.paid)}` : `Pagato ${euro(piece.paid)}`) || /^(Non c’è posto per|No room for) /.test(read.at(-2) ?? ''), all)
  const number = (text: string): number => Number(text.replace(/[.,]/g, '')), there = piece.shelves.filter(({ label, units }) => label !== null || units > 0)
  // «4/30» se i ripiani sono tanti, «40 su 1.000» se sono uno o due; con uno solo il numero sta su una riga e «su 30» sotto, vicino a quelli in magazzino
  const shown = read.flatMap((line, index) => {
    const [, units] = /^([\d.,]+)(?:\/| su | of )[\d.,]+$/.exec(line) ?? []
    return units ? [number(units)] : /^(su|of) [\d.,]+$/.test(line) ? [number(read[index - 1])] : []
  })
  assert.deepEqual(shown.sort((a, b) => a - b), there.map(({ units }) => units).sort((a, b) => a - b), all)
  if (there.length <= 2 && piece.shelves.length <= 2) for (const { product, units } of there) if (product && units > 0) assert.ok(read.includes(nameOf(product)[language]), all)
}
