// La scheda di un cliente (capitolo 8, SC-65), con le regole vere e sulla mappa piatta, nella partita pronta `first-line`: tre clienti in fila, e
// nessuno alla cassa. Quale prodotto ha ognuno lo dice la partita, che la prova apre anche per conto suo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { nameOf } from '@/catalog'
import { openReady } from '@/ready'
import { cellFrom, lot } from '@/shared/basics'
import { format } from '@/text'
import { LINE, openCard } from './cards-tools'
import { cutWhenLonger, hardToRead, resize, settled, tooSmall, whereStill } from './looking'
import { button, inShop, lines, tablet } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

const GAME = openReady('first-line'), CORNER = lot(0, 0), euros = (cents: number): string => format.it.fullMoney(cents).replaceAll('\u00a0', ' ')
/** Chi aspetta alla cassa: in che casella, e che cosa ha con sé. */
const WAITING = GAME.people.flatMap(({ visit, cell }) => {
  const { col, row } = cellFrom(cell)
  return visit ? [{ col: col - CORNER.col, row: row - CORNER.row, taken: visit.taken }] : []
})
type Waiting = (typeof WAITING)[number]
const spent = ({ taken }: Waiting): number => taken.reduce((sum, { units, price }) => sum + units * price, 0)
const reads = (one: Waiting): string[] => [
  'Cliente', 'Inventario', ...one.taken.flatMap(({ product, units, price }) => [nameOf(product).it, units === 1 ? '1 pezzo' : `${units} pezzi`, euros(units * price)]), 'Spesa finora', euros(spent(one)),
]
const openCustomer = (page: Page, { col, row }: Waiting, english = false): Promise<string[]> => openCard(page, english ? 'Customer' : 'Cliente', col, row)
/** Chi ha preso di più, e il primo della fila: è quello più vicino alla cassa. */
const [MOST] = WAITING.toSorted((one, other) => other.taken.length - one.taken.length), [FIRST] = WAITING.toSorted((one, other) => one.col - other.col)

test('SC-65: cliccando un cliente si legge il suo inventario: che cosa ha preso, quanti pezzi e quanto spende; di un altro, il suo', async () => {
  assert.ok(MOST.taken.length > 1, 'nella partita ci vuole qualcuno con due prodotti')
  await inShop(async (page) => {
    for (const one of WAITING) assert.deepEqual(await openCustomer(page, one), reads(one))
    // un prodotto si clicca come dappertutto (SC-13), e col «‹» si ritrova lo stesso cliente (SC-04)
    await openCustomer(page, MOST)
    await button(page, nameOf(MOST.taken[0].product).it).click()
    await tablet(page, 'Prodotti').waitFor()
    await button(page, 'Indietro: Cliente').click()
    await card(page).waitFor()
    assert.deepEqual((await lines(card(page))).slice(-reads(MOST).length), reads(MOST))
  }, LINE)
})

test('SC-36: la scheda resta su quel cliente anche se cammina e dopo che ha pagato, con lo stesso inventario; quando esce dal lotto si chiude da sola', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Cassa 1', 9, 9)
    await button(page, 'Servi').click()
    const before = await openCustomer(page, FIRST), at = await whereStill(card(page))
    assert.deepEqual(before, reads(FIRST))
    await page.keyboard.press('Space')
    // ha pagato: i suoi soldi sono nel saldo, e lui se ne sta andando
    await page.locator('header').first().getByText(euros(GAME.money.balance + spent(FIRST)), { exact: true }).waitFor({ timeout: 60_000 })
    assert.deepEqual([await lines(card(page)), await whereStill(card(page))], [before, at])
    await card(page).waitFor({ state: 'detached', timeout: 60_000 })
  }, LINE)
})

test('SC-171, SC-183: nella scheda di un cliente niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola e nelle due lingue', async () => {
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    const read = await openCustomer(page, MOST, english)
    assert.deepEqual([read[1], read.at(-2)], english ? ['Inventory', 'Total so far'] : ['Inventario', 'Spesa finora'])
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
  }, LINE)
})
