// I clienti e la cassa nel gioco vero (capitoli 4, 5 e 8). La stessa partita si rifà qui con i comandi scritti a mano, e l'osservatore di
// `crowd-watcher.ts` controlla ogni cliente a ogni istante; sullo schermo si legge ciò che c'è davvero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { apply, type State } from '../../src/rules'
import type { Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { CrowdWatcher } from '../rules/crowd-watcher'
import { furnishedShop, reopened, type Piece } from '../rules/crowds'
import { cents, plain, rows } from './finance/finance-page'
import { button, lines, tablet } from './shop-page'
import { Twins, euro, playing, pounds, saysWhatIsThere, seenAt } from './real-shop'
import { card } from './states'

const FAST = 12
const FULL: readonly Piece[] = [
  ['wall-shelf-large', 2, 4, 1, ['spaghetti', 60]], ['wall-shelf-small', 2, 8, 1, ['rice', 6]], ['gondola-small', 5, 5, 0, ['sugar', 30], ['flour', 30]],
  ['fridge-double-door', 9, 2, 2, ['fresh-milk', 8], ['fresh-milk', 8], ['yogurt', 20], ['yogurt', 20], ['eggs', 8], ['mozzarella', 20], ['butter', 2]], ['storage-rack-small', 16, 2, 2, ['paper-bags', 100]],
]
const piece = (state: State, id: Id) => state.furniture.find((one) => one.id === id) ?? assert.fail(`l’arredo ${id} non c’è`)
const customers = ({ people }: State) => people.filter(({ kind }) => kind === 'customer')
const receipts = ({ money }: State, till?: Id) => money.rows.filter(({ kind, about }) => kind === 'sale' && (till === undefined || about === till))
const lineAt = ({ lines: all }: State, till: Id): number => all.find(({ checkout }) => checkout === till)?.people.length ?? 0
const header = async (page: Page): Promise<string> => (await page.locator('header').first().innerText()).replaceAll('\u00a0', ' ')
const watched = async (page: Page, state: State): Promise<{ readonly twins: Twins; readonly watcher: CrowdWatcher }> => {
  const watcher = new CrowdWatcher(state, 'nel browser')
  return { watcher, twins: await Twins.of(page, state, FAST, { pass: (to) => watcher.pass((to - state.now) / 1_000), did: (command, reply) => watcher.did(command, reply) }) }
}
/** «Finanze» dice il conto che tiene il quaderno, un cliente alla volta, e ogni movimento di oggi con il saldo che c'era subito dopo. */
async function financeSays(page: Page, { tally }: CrowdWatcher, moves: readonly (readonly [what: string, amount: number])[], before: number, paid: { readonly goods: number; readonly furniture: number }): Promise<void> {
  await button(page, 'Finanze').click()
  const finance = tablet(page, 'Finanze'), part = async (name: string): Promise<string[]> => (await lines(finance.getByRole('region', { name, exact: true }))).map((line) => line.replaceAll('\u2060', ''))
  await finance.getByRole('button', { name: 'Conto', exact: true }).click()
  const money = await part('Conto'), row = (name: string): number => cents(money[money.indexOf(name) - 1])
  // quanto si era pagato per cominciare; poi, ciò che non è uno scontrino è l'arredo venduto, e si toglie dalle costruzioni
  const building = moves.filter(([what]) => what !== '1 scontrino').reduce((sum, [, one]) => sum + one, paid.furniture)
  assert.deepEqual(['Incassi', 'Merce comprata', 'Costruzioni', 'Trasporto', 'Soldi di oggi'].map(row), [tally.income, paid.goods, building, 0, tally.income + paid.goods + building], money.join(' / '))
  const people = await finance.locator('dl').first().locator('dd').allInnerTexts(), causes = [...tally.causes.values()].reduce((sum, many) => sum + many, 0)
  assert.deepEqual(people, [String(tally.receipts), String(causes + tally.closing)])
  const why = (await finance.locator('li[data-money=missed]').allInnerTexts()).join('\n'), closing = (await part('Vendite perse')).find((line) => line.startsWith('Il negozio chiudeva')), number = (line = '0'): number => parseInt(line.replace(/^\D+/, ''), 10)
  assert.deepEqual([[...why.matchAll(/^\d+(?= client[ei]$)/gm)].reduce((sum, [many]) => sum + Number(many), 0), number(closing)], [causes, tally.closing], `${why} / ${closing}`)
  await finance.getByRole('button', { name: 'Registro', exact: true }).click()
  // gli scontrini vicini stanno in una riga sola: qui si leggono tutti, uno per uno
  const read = (await rows(page)).flatMap(({ name, amount, left, inside }) => (inside.length > 0 ? inside.map(([, one, after]) => ['1 scontrino', one, after]) : [[name, amount, left]]))
  const wanted = moves.map(([what, amount], index) => [what, amount, before + moves.slice(0, index + 1).reduce((sum, [, one]) => sum + one, 0)] as const).reverse()
  assert.deepEqual(read.slice(0, wanted.length).map(([what, amount, after]) => [what, cents(amount), cents(after)]), wanted)
}
/** In alto si leggono il saldo e gli XP che ci sono davvero: una barra, e fermandoci il mouse la cifra. */
async function barSays(page: Page, { money, growth }: State, english = false): Promise<void> {
  const read = await header(page), balance = english ? pounds(money.balance, true) : euro(money.balance, true), gained = await page.locator('header [title$=" XP"]').getAttribute('title')
  assert.ok(read.split('\n').includes(balance) && plain(gained ?? '').startsWith(`${growth.xp} / `), `${read.replaceAll('\n', ' / ')}, ${gained}: ${balance}, ${growth.xp} XP`)
}

test('CL-86, CL-90, CL-160, PA-60, PA-67, PA-69, PA-70, SO-06, SO-34, SC-57, SC-59, SC-86 e SC-89: due casse, una con due buste: si apre, si serve, finite le buste si passa all’altra e la fila ci va da sola; si vende un arredo con un cliente davanti, si chiude con la gente dentro, e i soldi tornano al centesimo', async () => {
  const { state, ids } = furnishedShop(8, ...FULL, ['checkout-compact', 8, 9, 1, ['paper-bags', 2]], ['checkout-compact', 12, 6, 0, ['paper-bags', 40]]), gondola = ids[2], [one, two] = ids.slice(5)
  await playing(state, async (page) => {
    const { twins, watcher } = await watched(page, state), before = state.money.balance, already = state.money.rows.length, paid = (kind: string) => state.money.rows.slice(0, already).reduce((sum, row) => sum + (row.kind === kind ? row.amount : 0), 0), press = (name: string) => card(page).getByRole('button', { name, exact: true }).click()
    /** Di una cassa si leggono quanti sono in fila, gli scontrini e le buste. */
    const tillSays = async (id: Id, says?: string): Promise<void> => {
      const { read, beside } = await twins.card(piece(twins.here, id)), waiting = lineAt(twins.here, id), many = receipts(twins.here, id).length
      assert.ok(read.includes(waiting === 0 ? 'Nessuno in fila' : `${waiting} in fila`), read.join(' / '))
      assert.equal(read[read.indexOf(many === 1 ? 'Scontrino oggi' : 'Scontrini oggi') - 1], String(many), read.join(' / '))
      if (waiting > 0) assert.ok(beside.endsWith(` · ${waiting} in fila`), beside)
      if (says) assert.ok(read.includes(says), read.join(' / '))
      saysWhatIsThere(read, piece(twins.here, id))
    }
    await twins.card(piece(state, one))
    await twins.gives('«Servi»', () => press('Servi'), { do: 'owner.work', work: { kind: 'serve', station: one } })
    await twins.nothingOpen()
    await twins.gives('«Apri ora»', async () => { await button(page, 'Chiuso').click(); await button(page, 'Apri ora').click() }, { do: 'shop.open' })
    let now = await twins.until('le buste sono finite, e qualcuno aspetta', (at) => piece(at, one).shelves[0].units === 0 && lineAt(at, one) + lineAt(at, two) >= 2)
    assert.equal(receipts(now, one).length, 2)
    await barSays(page, now)
    await tillSays(one, 'Mancano le buste')

    await twins.card(piece(now, two))
    await twins.gives('«Servi» all’altra', () => press('Servi'), { do: 'owner.work', work: { kind: 'serve', station: two } })
    now = await twins.until('ha servito quattro clienti anche lì', (at) => receipts(at, two).length >= 4)
    assert.equal(lineAt(now, one), 0)
    await tillSays(two)
    await barSays(page, now)

    now = await twins.until('un cliente prende qualcosa dalla gondola', ({ people }) => people.some(({ gesture }) => gesture?.kind === 'pick' && gesture.place.furniture === gondola))
    const value = Math.floor(piece(now, gondola).paid * 0.3), on = piece(now, gondola).shelves.map(({ units }) => units)
    await twins.card(piece(now, gondola))
    await press('Vendi')
    await card(page).getByRole('group', { name: 'Vendere questo arredo?' }).waitFor()
    await page.waitForTimeout(600)
    const question = await lines(card(page))
    assert.equal(question.filter((line) => /^\d+ (in magazzino|allo scarico)$/.test(line)).reduce((sum, line) => sum + parseInt(line, 10), 0), on[0] + on[1], question.join(' / '))
    now = await twins.gives('«Vendi per»', () => press(`Vendi per ${euro(value, true)}`), { do: 'furniture.sell', furniture: gondola, value })
    await barSays(page, now)

    now = await twins.until('dentro ci sono almeno due clienti', (at) => customers(at).filter(({ visit }) => !visit?.leaving).length >= 2)
    await twins.nothingOpen()
    await twins.gives('«Chiudi ora»', async () => { await button(page, 'Aperto').click(); await button(page, 'Chiudi ora').click() }, { do: 'shop.close' })
    assert.ok((await header(page)).includes('In chiusura'), await header(page))
    await twins.nothingOpen()
    now = await twins.until('sono usciti tutti', (at) => at.shop.state === 'closed')
    assert.match(await header(page), /\nChiuso\b/)
    await barSays(page, now)
    // il saldo è quello dell'inizio, più ogni scontrino, più l'arredo venduto
    const rows = receipts(now)
    assert.equal(now.money.balance, before + rows.reduce((sum, { lines: sold }) => sum + sold.reduce((total, { units, price }) => total + units * price, 0), 0) + value)
    await financeSays(page, watcher, now.money.rows.slice(already).map(({ kind, lines: sold }) => (kind === 'sale' ? ['1 scontrino', sold.reduce((total, { units, price }) => total + units * price, 0)] : ['Gondola doppia piccola', value])), before, { goods: paid('goods'), furniture: paid('furniture') })
    assert.deepEqual([now.money.days[0].receipts, piece(now, one).shelves[0].units + piece(now, two).shelves[0].units], [rows.length, 42 - rows.length])
  })
})

test('PA-119, CL-143 e SC-59: una partita salvata a metà di uno scontrino, mentre un cliente prende un prodotto e mentre si chiude si riapre nel browser com’era, e va avanti uguale; nelle due lingue, nella finestra più piccola e in quella grande', async () => {
  const { state, ids } = furnishedShop(8, ...FULL, ['checkout-compact', 8, 9, 1, ['paper-bags', 60]]), till = ids[5], watcher = new CrowdWatcher(state)
  const did = (command: Command): void => { const reply = apply(state, command); assert.ok(reply.ok, JSON.stringify(reply)); watcher.did(command, reply) }
  const upTo = (ready: () => boolean): State => { for (let steps = 0; steps < 60_000 && !ready(); steps++) watcher.pass(0.2); assert.ok(ready()); return reopened(state) }
  const doing = (kind: string): boolean => state.people.some(({ gesture }) => gesture?.kind === kind)
  did({ do: 'owner.work', work: { kind: 'serve', station: till } })
  did({ do: 'shop.open' })
  const moments: [what: string, saved: State][] = [['a metà di uno scontrino', upTo(() => doing('scan') && lineAt(state, till) > 1)], ['mentre un cliente prende', upTo(() => doing('pick'))]]
  upTo(() => customers(state).length > 2)
  did({ do: 'shop.close' })
  moments.push(['mentre si chiude', reopened(state)])
  assert.equal(state.shop.state, 'closing')
  for (const [index, [what, saved]] of moments.entries()) await playing(saved, async (page) => {
    const english = index % 2 === 0
    await page.setViewportSize(index === 1 ? { width: 1920, height: 1080 } : { width: 1152, height: 620 })
    if (english) { await page.mouse.move(4, 310); await button(page, 'English').click() }
    const twins = await Twins.of(page, saved, FAST), start = saved.now
    await twins.same(`appena riaperta ${what}`)
    await barSays(page, saved, english)
    const { read } = await twins.card(piece(saved, till), english)
    const waiting = lineAt(saved, till)
    assert.ok(read.includes(waiting === 0 ? (english ? 'Nobody in line' : 'Nessuno in fila') : `${waiting} ${english ? 'in line' : 'in fila'}`), read.join(' / '))
    saysWhatIsThere(read, piece(saved, till), english)
    const now = await twins.until('passano venti minuti', (at) => at.now > start + 20_000)
    await barSays(page, now, english)
  })
})

test('SC-35: a puntatore fermo su uno scaffale o su una cassa, il numero accanto cambia con ciò che succede', async () => {
  const { state, ids } = furnishedShop(8, ...FULL, ['checkout-compact', 8, 9, 1, ['paper-bags', 60]]), till = ids[5]
  await playing(state, async (page) => {
    const { twins } = await watched(page, state), label = page.locator('.pointer-events-none.absolute.w-max')
    await twins.card(piece(state, till))
    await twins.gives('«Servi»', () => card(page).getByRole('button', { name: 'Servi', exact: true }).click(), { do: 'owner.work', work: { kind: 'serve', station: till } })
    await twins.nothingOpen()
    await twins.gives('«Apri ora»', async () => { await button(page, 'Chiuso').click(); await button(page, 'Apri ora').click() }, { do: 'shop.open' })
    await twins.nothingOpen()
    const { x, y } = seenAt(page, 8, 9, 0.7)
    await page.mouse.move(x + 6, y + 6)
    await page.mouse.move(x, y)
    await label.getByText('Cassa 1 · Buste di carta 60 su 500').waitFor()
    // da qui il mouse non si tocca più: qualcuno si mette in fila, e la scritta deve dirlo
    const now = await twins.until('qualcuno è in fila', (at) => lineAt(at, till) > 0)
    await page.waitForTimeout(1_000)
    assert.equal((await label.innerText()).replaceAll('\u00a0', ' '), `Cassa 1 · ${lineAt(now, till)} in fila`)
  })
})
