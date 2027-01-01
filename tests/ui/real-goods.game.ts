// La merce nel gioco vero (capitoli 3 e 8): si clicca nel negozio e nel tablet, e la stessa partita si rifà qui con i comandi scritti a mano. Dopo
// ogni clic, e ogni volta che ci si ferma, la partita del browser è quella; e le schede dicono i pezzi che ci sono davvero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nameOf } from '../../src/catalog'
import type { State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { lot, type CatalogId, type Id } from '../../src/shared/basics'
import { furnishedShop } from '../rules/crowds'
import { order, pass } from '../rules/shop'
import { button, lines, tablet } from './shop-page'
import { Twins, euro, playing, pounds, saysWhatIsThere, seenAt } from './real-shop'
import { card } from './states'

const FAST = 12
const piece = (state: State, id: Id) => state.furniture.find((one) => one.id === id) ?? assert.fail(`l’arredo ${id} non c’è`)
const owner = (state: State) => state.people.find(({ kind }) => kind === 'owner') ?? assert.fail()
const working = (state: State): boolean => state.tasks.some(({ who }) => who === owner(state).id)
/** Fermo e a mani vuote. */
const done = (state: State): boolean => !working(state) && owner(state).goods.length === 0 && owner(state).goal === null
/** Tutta la merce del gioco, un prodotto alla volta: sui ripiani, allo scarico, in viaggio e in mano. */
function goods({ furniture, dock, deliveries, people }: State): Record<CatalogId, number> {
  const all: Record<CatalogId, number> = {}, add = (product: CatalogId, units: number): void => { all[product] = (all[product] ?? 0) + units }
  for (const { shelves } of furniture) for (const { product, units } of shelves) if (product) add(product, units)
  for (const { product, units } of [...dock.filter((spot) => spot !== null), ...deliveries.flatMap((one) => one.goods), ...people.flatMap((one) => one.goods)]) add(product, units)
  return Object.fromEntries(Object.entries(all).filter(([, units]) => units > 0).sort())
}
const aboard = ({ deliveries, now }: State): number => deliveries.filter(({ arrives }) => arrives <= now).flatMap((one) => one.goods).reduce((sum, { units }) => sum + units, 0)
/** Un ordine al prezzo giusto, già arrivato. */
function buy(state: State, ...lines_: readonly (readonly [product: CatalogId, crates: number])[]): void {
  const lines = lines_.map(([product, many]) => ({ product, crates: many })), quote = order(state, { do: 'goods.order', lines, cost: 0 })
  assert.ok(!quote.ok && quote.why.code === 'cost.changed')
  assert.ok(order(state, { do: 'goods.order', lines, cost: quote.why.now }).ok)
  pass(state, 130)
}
/** Uno scaffale in più, già montato. */
function put(state: State, model: CatalogId, col: number, row: number, ...stock: readonly (readonly [product: CatalogId, units: number])[]): Id {
  const reply = applyDev(state, { do: 'dev.furniture', model, place: { ...lot(col, row), facing: 2 }, goods: stock.map(([product, units]) => ({ product, units })) })
  return reply.ok && reply.made !== undefined ? reply.made : assert.fail(JSON.stringify(reply))
}
const crates = ({ dock }: State): readonly (string | null)[] => dock.map((spot) => spot && `${spot.product} ${spot.units}`)
/** La scheda dello scarico dice i suoi sei posti come sono: che cosa c'è in ognuno e quanti pezzi, o che è libero (SC-59). */
function saysDock(read: readonly string[], { dock }: State, english = false): void {
  const spots = dock.map((spot) => (spot ? [nameOf(spot.product)[english ? 'en' : 'it'], `${spot.units} ${english ? 'items' : 'pezzi'}`] : english ? ['Free', 'empty spot'] : ['Libero', 'posto vuoto']))
  assert.deepEqual(read.slice(1, 13), spots.flat(), read.join(' / '))
}

test('ME-36, ME-40, ME-46, ME-50, ME-54, ME-65 e SC-59: nella finestra più piccola, dallo scarico al magazzino, dal magazzino allo scaffale e alla cassa, e indietro; fermandosi a metà la merce resta in mano, e non se ne perde un pezzo', async () => {
  const { state, ids: [shelf, gondola, till] } = furnishedShop(5, ['wall-shelf-small', 2, 2, 2, ['spaghetti', 4]], ['gondola-small', 5, 5, 0, ['sugar', 10], ['flour', 24]], ['checkout-compact', 9, 9, 1, ['paper-bags', 40]])
  // tre colli che arrivano quando nel retro non c'è ancora uno scaffale, e restano allo scarico
  buy(state, ['spaghetti', 1], ['fresh-milk', 1], ['paper-bags', 1])
  const rack = put(state, 'storage-rack-small', 16, 2, ['spaghetti', 15])
  assert.deepEqual(crates(state).filter(Boolean).sort(), ['fresh-milk 24', 'paper-bags 100', 'spaghetti 20'])
  const all = goods(state)
  await playing(state, async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    const twins = await Twins.of(page, state, FAST), still = async (what: string): Promise<State> => { const now = await twins.until(what, done); assert.deepEqual(goods(now), all, what); return now }
    const press = (name: string) => card(page).getByRole('button', { name, exact: true }).click()
    const dock = (): Promise<{ read: string[] }> => twins.click('Scarico', [[18, 9], [18, 10], [19, 9]].map(([col, row]) => seenAt(page, col, row, 0.05)), 'Scarico')

    saysDock((await dock()).read, state)
    await twins.gives('«Porta in magazzino»', () => press('Porta in magazzino'), { do: 'owner.work', work: { kind: 'store' } })
    let now = await still('porta dentro ciò che ha un posto')
    // nel modulo degli spaghetti ce n'erano 15 e ne arrivano 20; il latte vuole il freddo, e resta lì
    assert.deepEqual([piece(now, rack).shelves.filter(({ units }) => units > 0).map(({ product, units }) => `${product} ${units}`), crates(now).filter(Boolean)], [['spaghetti 35', 'paper-bags 100'], ['fresh-milk 24']])
    const read = (await dock()).read
    saysDock(read, now)
    assert.ok(read.join(' ').includes('Latte fresco: serve uno scaffale refrigerato'), read.join(' / '))
    saysWhatIsThere((await twins.card(piece(now, rack))).read, piece(now, rack))

    const { beside } = await twins.card(piece(now, shelf))
    assert.equal(beside, 'Scaffale a parete piccolo 1 · Spaghetti 4 su 30')
    await twins.gives('«Rifornisci»', () => press('Rifornisci'), { do: 'owner.work', work: { kind: 'restock', furniture: shelf, shelves: [1] } })
    now = await still('riempie lo scaffale')
    assert.deepEqual([piece(now, shelf).shelves[0].units, piece(now, rack).shelves[0].units], [30, 9])
    saysWhatIsThere((await twins.card(piece(now, shelf))).read, piece(now, shelf))

    await twins.card(piece(now, till))
    await twins.gives('«Rifornisci» alla cassa', () => press('Rifornisci'), { do: 'owner.work', work: { kind: 'restock', furniture: till, shelves: [1] } })
    now = await still('porta le buste')
    assert.equal(piece(now, till).shelves[0].units, 140)
    saysWhatIsThere((await twins.card(piece(now, till))).read, piece(now, till))

    // di tutta la gondola: si ferma quando ha in mano due colli di farina (ME-58), ognuno nella sua tessera, li rimette dov'erano, e poi ricomincia
    await twins.card(piece(now, gondola))
    await press('Tutto')
    await twins.gives('«Riporta in magazzino»', () => press('Riporta in magazzino'), { do: 'owner.work', work: { kind: 'takeBack', furniture: gondola, shelves: [1, 2] } })
    now = await twins.until('ha in mano la merce della gondola', (at) => owner(at).goods.some(({ units }) => units > 12))
    const held = owner(now).goods.map(({ product, units }) => `${product} ${units}`)
    const you = await twins.owner()
    assert.deepEqual([you.includes('in mano'), you.filter((line) => /^\d+ pezzi$/.test(line)).map((line) => parseInt(line, 10)), held], [true, [12, 12], ['flour 24']])
    await twins.gives('«Fermati»', () => press('Fermati'), { do: 'owner.stop' })
    now = await twins.until('si è fermato', (at) => !working(at) && owner(at).from === null)
    assert.deepEqual([owner(now).goods.map(({ product, units }) => `${product} ${units}`), goods(now)], [held, all])
    await twins.owner()
    await twins.gives('«Rimetti a posto»', () => press('Rimetti a posto'), { do: 'owner.work', work: { kind: 'putBack' } })
    now = await still('rimette a posto')
    await twins.card(piece(now, gondola))
    await press('Tutto')
    await twins.gives('«Riporta in magazzino», di nuovo', () => press('Riporta in magazzino'), { do: 'owner.work', work: { kind: 'takeBack', furniture: gondola, shelves: [1, 2] } })
    now = await still('vuota la gondola')
    // i moduli sono due: gli spaghetti ne tengono uno, il primo prodotto che torna prende l'altro, e il secondo va allo scarico vicino al latte
    assert.deepEqual([piece(now, gondola).shelves.map(({ units }) => units), piece(now, rack).shelves.map(({ product, units }) => `${product} ${units}`), crates(now).filter(Boolean).sort()], [[0, 0], ['spaghetti 9', 'flour 24'], ['fresh-milk 24', 'sugar 10']])
    for (const id of [gondola, rack]) saysWhatIsThere((await twins.card(piece(now, id))).read, piece(now, id))
  })
})

test('ME-24, ME-25, ME-34, ME-35, SC-59 e SC-78: in inglese, un ordine che ci stava, ma prima che arrivi si svuota un modulo: otto colli restano sul camion, si legge quanti, e scendono da soli appena si libera un posto', async () => {
  const { state, ids: [shelf] } = furnishedShop(6, ['wall-shelf-large', 2, 4, 1, ['rice', 0]], ['checkout-compact', 9, 9, 1, ['paper-bags', 40]])
  // quattro posti dello scarico li prende il latte, che senza un modulo freddo lì resta
  buy(state, ['fresh-milk', 4])
  const rack = put(state, 'storage-rack-small', 16, 2, ['rice', 10], ['rice', 0]), all = { 'fresh-milk': 96, 'paper-bags': 40, penne: 120, rice: 110 }
  await playing(state, async (page) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.mouse.move(4, 450)
    await button(page, 'English').click()
    const twins = await Twins.of(page, state, FAST), press = (name: string) => card(page).getByRole('button', { name, exact: true }).click(), before = state.money.balance
    await button(page, 'Products').click()
    const products = tablet(page, 'Products')
    await products.getByRole('button', { name: 'Order', exact: true }).click()
    for (const [name, crates_] of [['Penne', 5], ['Rice', 10]] as const) {
      // il primo collo si mette toccando il prodotto, gli altri con il «+»
      await products.getByRole('button', { name: `Add ${name}`, exact: true }).click()
      const more = products.getByRole('button', { name: `One crate more: ${name}`, exact: true }).first()
      for (let clicks = 1; clicks < crates_; clicks++) await more.click()
    }
    await products.getByRole('button', { name: 'Review and pay' }).click()
    // 5 × 12 € di penne, 10 × 20 € di riso, e il trasporto: 1,50 € e quindici volte 0,50 €
    const cost = 6_000 + 20_000 + 150 + 750, pay = products.getByRole('button', { name: /^Pay / })
    assert.equal(await pay.innerText(), `Pay ${pounds(cost, true)}`)
    const cart = await lines(products)
    assert.ok(cart.includes('13 to the stockroom, 2 to the loading dock'), cart.join(' / '))
    let now = await twins.gives('«Pay»', () => pay.click(), { do: 'goods.order', lines: [{ product: 'penne', crates: 5 }, { product: 'rice', crates: 10 }], cost })
    assert.deepEqual([now.money.balance, goods(now)], [before - cost, all])
    assert.ok((await page.locator('header').first().innerText()).includes(pounds(before - cost)), 'il saldo in alto')

    // intanto il riso va in sala, e il suo modulo si libera
    await twins.card(piece(now, shelf), true)
    const restock = { do: 'owner.work', work: { kind: 'restock', furniture: shelf, shelves: [1] } } as const
    await twins.gives('«Restock»', () => press('Restock'), restock)
    now = await twins.until('i dieci pacchi sono in sala', done)
    assert.deepEqual([piece(now, shelf).shelves[0].units, piece(now, rack).shelves.map(({ units }) => units).slice(0, 2)], [10, [0, 0]])

    now = await twins.until('il camion è fermo, e non scende più niente', (at) => at.truck.doing === 'here' && at.dock.every(Boolean) && aboard(at) === 80)
    assert.deepEqual([crates(now), goods(now)], [[...Array.from({ length: 4 }, () => 'fresh-milk 24'), 'rice 10', 'rice 10'], all])
    const truck = async (): Promise<string[]> => (await twins.click('Truck', [seenAt(page, 22, 10, 1.6)], 'Truck')).read
    const dock = async (): Promise<string[]> => (await twins.click('Loading dock', [[18, 9], [18, 10], [19, 9]].map(([col, row]) => seenAt(page, col, row, 0.05)), 'Loading dock')).read
    assert.equal((await truck())[3], '8 are still on board: there’s no room')
    let there = await dock()
    saysDock(there, now, true)
    assert.ok(there.some((line) => line.startsWith('8 crates are still on the truck: ')), there.join(' / '))

    // ogni volta che un posto si libera ne scende un altro: lo scaffale arriva a 80, e sul camion ne resta uno
    await twins.card(piece(now, shelf), true)
    await twins.gives('«Restock», di nuovo', () => press('Restock'), restock)
    now = await twins.until('lo scaffale è pieno', done)
    assert.deepEqual([piece(now, shelf).shelves[0].units, aboard(now), goods(now)], [80, 10, all])
    assert.equal((await truck())[3], '1 is still on board: there’s no room')
    there = await dock()
    saysDock(there, now, true)
    assert.ok(there.some((line) => line.startsWith('1 crate is still on the truck: ')), there.join(' / '))
    for (const id of [shelf, rack]) saysWhatIsThere((await twins.card(piece(now, id), true)).read, piece(now, id), true)
  })
})

test('CO-47, CO-70, CO-73, ME-57, SC-41 e SC-59: nella finestra grande, uno scaffale pieno si sposta gratis con la sua merce; prima di venderlo si legge dove andrà ciò che c’è sopra, ed è lì che va; con Esc non succede niente', async () => {
  const { state, ids: [spaghetti, rice, milk, rack] } = furnishedShop(7, ['wall-shelf-small', 2, 2, 2, ['spaghetti', 30]], ['wall-shelf-small', 5, 2, 2, ['rice', 10]], ['fridge-single-door', 8, 2, 2, ['fresh-milk', 8]],
    ['storage-rack-small', 16, 2, 2, ['spaghetti', 15]], ['checkout-compact', 9, 9, 1, ['paper-bags', 40]])
  const all = goods(state)
  await playing(state, async (page) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    const twins = await Twins.of(page, state, FAST), press = (name: string) => card(page).getByRole('button', { name, exact: true }).click()
    const before = state.money.balance
    const sale = async (id: Id): Promise<string[]> => {
      await twins.card(piece(twins.here, id))
      await press('Vendi')
      await card(page).getByRole('group', { name: 'Vendere questo arredo?' }).waitFor()
      await page.waitForTimeout(600)
      return lines(card(page))
    }
    // ci si ripensa
    await twins.gives('Esc', async () => { await sale(spaghetti); await page.keyboard.press('Escape') })

    const from = piece(twins.here, rice).place
    await twins.card(piece(twins.here, rice))
    await press('Sposta')
    const { x, y } = seenAt(page, 10, 2)
    await page.mouse.move(x + 8, y + 8)
    await page.mouse.move(x, y)
    await page.locator('.pointer-events-none.absolute.w-max').getByText('Gratis', { exact: true }).waitFor()
    let now = await twins.gives('un clic dove si vuole', () => page.mouse.click(x, y), { do: 'furniture.move', furniture: rice, place: { ...from, ...lot(10, 2) } })
    assert.deepEqual([piece(now, rice).shelves[0].units, now.money.balance, goods(now)], [10, before, all])
    await page.keyboard.press('Escape')
    saysWhatIsThere((await twins.card(piece(now, rice))).read, piece(now, rice))

    let read = await sale(spaghetti)
    assert.deepEqual(read, ['Scaffale a parete piccolo 1', 'Ti tornano', '+45,00 €', 'Pagato 150 €', '30 pezzi', 'vanno in magazzino', 'resta senza un ripiano', 'Annulla', 'Vendi per 45,00 €'])
    now = await twins.gives('«Vendi per 45,00 €»', () => press('Vendi per 45,00 €'), { do: 'furniture.sell', furniture: spaghetti, value: 4_500 })
    assert.deepEqual([piece(now, rack).shelves[0].units, now.money.balance, goods(now)], [45, before + 4_500, all])

    // il latte in magazzino non ci può stare: va allo scarico
    read = await sale(milk)
    const value = Math.floor(piece(now, milk).paid * 0.3), sellFor = `Vendi per ${euro(value, true)}`
    assert.ok(read.join(' / ').includes('8 pezzi / vanno allo scarico') && read.at(-1) === sellFor, read.join(' / '))
    now = await twins.gives(sellFor, () => press(sellFor), { do: 'furniture.sell', furniture: milk, value })
    assert.deepEqual([crates(now).filter(Boolean), now.money.balance, goods(now)], [['fresh-milk 8'], before + 4_500 + value, all])
    assert.ok((await page.locator('header').first().innerText()).replaceAll('\u00a0', ' ').includes(euro(before + 4_500 + value)), 'il saldo in alto')
  })
})
