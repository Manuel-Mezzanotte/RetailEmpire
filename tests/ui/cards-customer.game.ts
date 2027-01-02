// La scheda di un cliente (capitolo 8, SC-65), con le regole vere e sulla mappa piatta, nella partita pronta `first-line`: tre clienti in fila, e
// nessuno alla cassa. Quale prodotto ha ognuno lo dice la partita, che la prova apre anche per conto suo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { nameOf } from '@/catalog'
import { openReady } from '@/ready'
import { cellFrom, lot } from '@/shared/basics'
import { whoIs } from '@/shared/names'
import { format } from '@/text'
import { LINE, openCard } from './cards-tools'
import { cutWhenLonger, hardToRead, resize, settled, tooSmall, whereStill } from './looking'
import { button, inShop, lines, tablet } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

const GAME = openReady('first-line'), CORNER = lot(0, 0), euros = (cents: number): string => format.it.fullMoney(cents).replaceAll('\u00a0', ' ')
/** Chi aspetta alla cassa: in che casella, come si chiama e com'è andata la sua spesa. */
const WAITING = GAME.people.flatMap(({ visit, cell }) => {
  const { col, row } = cellFrom(cell)
  return visit?.party ? [{ col: col - CORNER.col, row: row - CORNER.row, name: whoIs(GAME.seed, visit.group).name, taken: visit.taken, list: visit.list, budget: visit.party.budget }] : []
})
type Waiting = (typeof WAITING)[number]
const spent = ({ taken }: Waiting): number => taken.reduce((sum, { units, price }) => sum + units * price, 0)
/** Ciò che si legge sotto ciò che sta facendo: i tre numeri, e ogni articolo con ciò che è andato male in cima. */
const shopping = (one: Waiting): string[] => [
  'In mano', euros(spent(one)), 'Trovati', `${one.list.filter(({ went }) => went === 'taken').length} su ${one.list.length}`, 'Ha con sé', format.it.money(one.budget).replaceAll('\u00a0', ' '),
  ...one.taken.flatMap(({ product, units, price }) => [String(units), nameOf(product).it, euros(units * price)]),
]
const openCustomer = (page: Page, { name, col, row }: Waiting): Promise<string[]> => openCard(page, name, col, row)
/** Chi ha preso di più, e il primo della fila: è quello più vicino alla cassa. */
const [MOST] = WAITING.toSorted((one, other) => other.taken.length - one.taken.length), [FIRST] = WAITING.toSorted((one, other) => one.col - other.col)

test('SC-65, CL-129: cliccando un cliente si legge chi è, che è in fila, che cosa pensa, quanto ha preso e quanto può spendere; di un altro, le sue cose', async () => {
  assert.ok(MOST.taken.length > 1, 'nella partita ci vuole qualcuno con due prodotti')
  assert.ok(WAITING.every(({ list }) => list.every(({ went }) => went === 'taken')), 'nella partita hanno trovato tutto')
  await inShop(async (page) => {
    for (const one of WAITING) {
      const read = await openCustomer(page, one)
      assert.deepEqual([read[0], read[2], ...read.slice(4)], [one.name, 'Ha finito la spesa.', '«Ho trovato tutto.»', ...shopping(one)])
      assert.match(read[3], /^In fila da \d+ minuti$/)
    }
    // un prodotto si clicca come dappertutto (SC-13), e col «‹» si ritrova lo stesso cliente (SC-04)
    await openCustomer(page, MOST)
    await button(page, nameOf(MOST.taken[0].product).it).click()
    await tablet(page, 'Prodotti').waitFor()
    await button(page, `Indietro: ${MOST.name}`).click()
    await page.getByRole('region', { name: MOST.name, exact: true }).waitFor()
  }, LINE)
})

test('SC-36: la scheda resta su quel cliente anche se cammina e dopo che ha pagato, con la stessa spesa; quando esce dal lotto si chiude da sola', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Cassa 1', 9, 9)
    await button(page, 'Servi').click()
    await openCustomer(page, FIRST)
    const at = await whereStill(card(page))
    await page.keyboard.press('Space')
    // ha pagato: i suoi soldi sono nel saldo, e lui se ne sta andando
    await page.locator('header').first().getByText(euros(GAME.money.balance + spent(FIRST)), { exact: true }).waitFor({ timeout: 60_000 })
    await card(page).getByText('Esce con la spesa', { exact: true }).waitFor()
    assert.deepEqual([(await lines(card(page))).slice(-shopping(FIRST).length), await whereStill(card(page))], [shopping(FIRST), at])
    await card(page).waitFor({ state: 'detached', timeout: 60_000 })
  }, LINE)
})

test('SC-171, SC-183: nella scheda di un cliente niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola e nelle due lingue', async () => {
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    const read = await openCustomer(page, MOST)
    assert.ok(read.includes(english ? 'In hand' : 'In mano'), read.join(' / '))
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
  }, LINE)
})

test('SC-65, SC-186: il cestino nella scheda ha i colori del negozio, e una fila lunga si legge in ore e minuti', async () => {
  const shop = openReady('neighbourhood'), first = shop.people.find(({ visit }) => visit?.party?.joined != null && visit.party.carrier === 'basket') ?? assert.fail('nella partita ci vuole qualcuno in fila con il cestino')
  const { col, row } = cellFrom(first.cell), { name } = whoIs(shop.seed, first.visit?.group ?? 0)
  await inShop(async (page) => {
    const read = await openCard(page, name, col - CORNER.col, row - CORNER.row)
    assert.ok(read.some((line) => /^In fila da \d+ or[ae]( e \d+ minut[oi])?$/.test(line)), read.join(' / '))
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-carrier=basket]')?.style.backgroundImage)
    // un punto sul fianco, lontano dal tondo e dalla spesa: in luce o in ombra, è lampone e non verde
    const [red, green, blue] = await page.locator('[data-carrier=basket]').evaluate(async (photo: HTMLElement) => {
      const picture = new Image()
      picture.src = photo.style.backgroundImage.slice(5, -2)
      await picture.decode()
      const pen = new OffscreenCanvas(picture.width, picture.height).getContext('2d')
      pen?.drawImage(picture, 0, 0)
      return [...pen?.getImageData(Math.round(picture.width * 0.3), Math.round(picture.height * 0.8), 1, 1).data ?? []]
    })
    assert.ok(red > 90 && red > green * 1.8 && blue > green, `sul fianco: ${red} ${green} ${blue}`)
  }, 'rules=real&game=neighbourhood')
})
