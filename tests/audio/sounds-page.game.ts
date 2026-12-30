// La pagina per ascoltare i suoni, nel browser vero: qui si misura ciò che arriva davvero alle casse. Se sono belli lo dice Manuel.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { EAR } from '../ui/ear'

/** Il punto più alto degli ultimi sette decimi di secondo. */
const loudest = (page: Page): Promise<number> => page.evaluate('window.loudest()')
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true })
const press = (page: Page, name: string): Promise<void> => page.getByRole('button', { name, exact: true }).click()
/** Apre la pagina, e aspetta che i suoni siano pronti. */
async function listening(body: (page: Page) => Promise<void>): Promise<void> {
  await withPage('/dev/sounds', async (page) => {
    await page.addInitScript({ content: EAR })
    await page.addInitScript({ content: `(() => {
      window.lasts = []
      const decode = BaseAudioContext.prototype.decodeAudioData
      BaseAudioContext.prototype.decodeAudioData = async function (...how) { const buffer = await decode.apply(this, how); window.lasts.push(buffer.duration); return buffer }
    })()` })
    await page.reload()
    await page.waitForFunction(() => (window as unknown as { lasts: number[] }).lasts.length === 32)
    await body(page)
  })
}
/** Un clic, e il suono parte. */
async function listen(page: Page, button: string, name: string): Promise<void> {
  await press(page, button)
  await page.waitForFunction((wanted) => document.querySelector('[data-testid=heard]')?.textContent?.endsWith(wanted), name, { timeout: 5_000 })
}

/** Ogni pulsante e il suo suono. «Urgente» e «Livello nuovo» restano fuori: dopo «Attenzione» aspettano quattro secondi (AS-115). */
const BUTTONS = {
  Porta: 'entranceDoor', Incasso: 'sale', 'Lettore di codici': 'scanner', 'Camion che arriva': 'truckArrive', 'Camion che riparte': 'truckLeave', 'Arredo posato': 'place', 'Non si può': 'denied',
  Montaggio: 'build', 'Arredo pronto': 'ready', Apertura: 'shopOpen', Chiusura: 'shopClose', Attenzione: 'warning',
}
test('AS-117, AS-119: prima del primo clic non si sente niente; dopo, ogni pulsante fa partire il suo suono', () =>
  listening(async (page) => {
    assert.equal(await loudest(page), 0)
    for (const [button, name] of Object.entries(BUTTONS)) await listen(page, button, name)
    const loud = await loudest(page)
    assert.ok(loud > 0.02 && loud < 0.9, `alle casse arriva ${loud}`)
  }))

test('AS-110, AS-111: più ci si allontana meno si sente; da ventotto metri l’incasso non parte, e con «Tutto a zero» nemmeno da vicino', () =>
  listening(async (page) => {
    const from = async (metres: string): Promise<number> => {
      await slider(page, 'Distanza').fill(metres)
      await page.waitForTimeout(900)
      await press(page, 'Incasso')
      await page.waitForTimeout(350)
      return loudest(page)
    }
    const [near, far, normal] = [await from('4'), await from('18'), await from('28')]
    assert.ok(near > 2 * far && far > 0.001, `${near} e ${far}`)
    assert.equal(normal, 0)
    await press(page, 'Tutto a zero')
    assert.equal(await from('4'), 0)
  }))

test('AS-112: il brusio si scarica solo quando c’è gente, comincia da dieci persone, cresce con loro e quando se ne vanno smette', () =>
  listening(async (page) => {
    const among = async (people: string): Promise<number> => { await slider(page, 'Gente vicina').fill(people); await page.waitForTimeout(3_000); return loudest(page) }
    await slider(page, 'Distanza').fill('4')
    await page.locator('h1').click()
    assert.deepEqual([await among('9'), await page.evaluate('window.lasts.length')], [0, 32])
    const few = await among('12'), many = await among('40')
    // i due cicli durano quarantotto secondi, con un quarto di secondo in più prima e dopo: girano lì in mezzo
    assert.deepEqual((await page.evaluate<number[]>('window.lasts.slice(32)')).map((lasts) => Math.round(lasts * 1000)), [48_500, 48_500])
    assert.ok(few > 0.0005 && many > 2 * few, `con dodici ${few}, con quaranta ${many}`)
    assert.equal(await among('0') < 0.0005, true)
  }))
