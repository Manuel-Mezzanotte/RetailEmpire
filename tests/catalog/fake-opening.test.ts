// Aprire e chiudere il negozio finto. I nomi delle prove non hanno codici di regole: quelle vere sono in src/rules.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { BarPage } from '@/shared/pages/bar'
import type { CartPage } from '@/shared/pages/cart'
import type { OpeningPage } from '@/shared/pages/opening'
import type { SkippedPage } from '@/shared/pages/skipped'
import { readPage } from '@/stand-in/rules'
import { sayCard } from '@/text'
import { DAY, HIDDEN, HOUR, MINUTE, ask, does, newShop } from './fake-shop'
import { GAME, connect } from './fake-wire'

const page = (shop: ReturnType<typeof newShop>): OpeningPage => ask<OpeningPage>(shop, 'opening')
const line = (shop: ReturnType<typeof newShop>): string => sayCard(page(shop).says, 'it').replaceAll('\u00a0', ' ')

test('TECNICA 11: «Chiudi ora» non fa entrare più nessuno; chi è dentro paga ed esce, e solo allora è chiuso', () => {
  const shop = newShop(), start = shop.now, stateOf = (): string => ask<BarPage>(shop, 'bar').state
  shop.advance(start + 30 * MINUTE)
  assert.deepEqual([stateOf(), line(shop), page(shop).can], ['open', 'Aperto fino alle 20:00.', { open: HIDDEN, close: null, skip: { code: 'skip.open' } }])
  const before = shop.customers
  assert.ok(before > 0)
  shop.takeFrame()
  does(shop, { do: 'shop.close' })
  assert.deepEqual([stateOf(), page(shop).can], ['closing', { open: null, close: HIDDEN, skip: { code: 'skip.closing', customers: before } }])
  assert.deepEqual(shop.takeFrame().changes, [{ at: shop.now, is: 'shop', state: 'closing' }])
  for (let left = 60; left > 0 && stateOf() !== 'closed'; left--) shop.advance(shop.now + MINUTE)
  assert.deepEqual([stateOf(), shop.customers, shop.line.length], ['closed', 0, 0])
  const { changes } = shop.takeFrame()
  assert.deepEqual(changes.flatMap((change) => (change.is === 'shop' ? [change.state] : [])), ['closed'])
  // chi stava prendendo qualcosa finisce quel gesto, e non ne comincia altri. Alla cassa cambiano le buste
  const taken = changes.filter((change) => change.is === 'shelf' && change.furniture !== shop.checkout).length
  assert.ok(taken <= before, `${taken} ripiani per ${before} clienti`)
  shop.advance(shop.now + 30 * MINUTE)
  assert.deepEqual([...changes, ...shop.takeFrame().changes].filter(({ is }) => is === 'enter'), [])
  does(shop, { do: 'shop.open' })
  shop.advance(shop.now + 5 * MINUTE)
  assert.ok(shop.customers > 0)
  assert.deepEqual([shop.apply({ do: 'shop.open' }), stateOf()], [{ ok: false, why: HIDDEN }, 'open'])
})

test('TECNICA 11: il negozio finto chiude e apre alle sue ore, e la prima riga dice quando', () => {
  const shop = newShop()
  shop.advance(2 * DAY + 20 * HOUR)
  assert.equal(shop.isOpen, false)
  shop.advance(2 * DAY + 23 * HOUR)
  assert.equal(line(shop), 'Chiuso. Riapre giovedì alle 08:00.')
  shop.advance(3 * DAY + HOUR)
  assert.equal(line(shop), 'Chiuso. Riapre alle 08:00.')
  // aperto a mano di notte, resta aperto fino alla prossima fine
  does(shop, { do: 'shop.open' })
  assert.equal(line(shop), 'Aperto fino alle 20:00.')
  does(shop, { do: 'shop.close' })
  shop.advance(3 * DAY + 8 * HOUR)
  assert.deepEqual([shop.isOpen, line(shop)], [true, 'Aperto fino alle 20:00.'])
  shop.week = [[], [], [], [{ from: 0, to: 1_440 }], [{ from: 0, to: 600 }], [], []]
  assert.equal(line(shop), 'Aperto fino a venerdì alle 10:00.')
  shop.week = shop.week.map(() => [{ from: 0, to: 1_440 }])
  assert.equal(line(shop), 'Aperto finché non premi “Chiudi ora”.')
  does(shop, { do: 'shop.close' })
  shop.week = shop.week.map(() => [])
  assert.match(line(shop), /^(In chiusura\. Poi resta chiuso|Chiuso) finché non premi “Apri ora”\.$/)
})

test('TECNICA 11: un orario nuovo vale subito: può far chiudere, ma non apre a sorpresa', () => {
  const shop = newShop(), at = (from: number, to: number) => Array.from({ length: 7 }, () => [{ from, to }])
  shop.advance(2 * DAY + 11 * HOUR)
  does(shop, { do: 'shop.hours', week: at(480, 600) })
  assert.deepEqual(ask<OpeningPage>(shop, 'opening').week[2], [{ from: 480, to: 600 }])
  shop.advance(shop.now + 2 * MINUTE)
  assert.equal(shop.isOpen, false)
  does(shop, { do: 'shop.hours', week: at(480, 1_200) })
  shop.advance(shop.now + 10 * MINUTE)
  assert.equal(shop.isOpen, false, 'si è aperto da solo a metà mattina')
  shop.advance(3 * DAY + 8 * HOUR)
  assert.equal(shop.isOpen, true)
})

test('TECNICA 11: il salto arriva a una delle quattro ore, e il riepilogo dice che cosa è successo intanto', () => {
  const shop = newShop()
  assert.equal(readPage(shop, { page: 'skipped' }), null)
  assert.deepEqual(shop.apply({ do: 'time.skip', before: 0 }), { ok: false, why: { code: 'skip.open' } })
  does(shop, { do: 'shop.close' })
  shop.advance(2 * DAY + 20 * HOUR)
  assert.equal(shop.state, 'closed')
  does(shop, { do: 'goods.order', lines: [{ product: 'rice', crates: 2 }], cost: ask<CartPage>(shop, 'cart', { cart: [{ product: 'rice', crates: 2 }] }).total })
  does(shop, { do: 'furniture.buy', model: 'wall-shelf-small', place: { col: 12, row: 5, floor: 0, facing: 2 }, cost: 15_000 })
  const { skips } = page(shop), opens = 3 * DAY + 8 * HOUR
  assert.deepEqual(skips.map(({ before, at, passed, crates, parcels, toBuild }) => [before, opens - at, passed, crates, parcels, toBuild]), [
    [0, 0, false, 2, 1, 1], [30, 30 * MINUTE, false, 2, 1, 1], [60, HOUR, false, 2, 1, 1], [180, 3 * HOUR, false, 2, 1, 1],
  ])
  const from = shop.now
  does(shop, { do: 'time.skip', before: 60 })
  shop.advance(opens - HOUR)
  assert.deepEqual([shop.now, shop.skip, shop.state], [opens - HOUR, null, 'closed'])
  const { goods, parcels, built, notices, ...when } = ask<SkippedPage>(shop, 'skipped')
  assert.deepEqual([when.from, when.to, goods, parcels.map(({ model }) => model), built], [from, opens - HOUR, [{ product: 'rice', units: 20, crates: 2 }], ['wall-shelf-small'], []])
  assert.ok(notices.length > 0 && notices.every(({ since }) => since >= from), JSON.stringify(notices))
  // le ore già passate sono spente, e a comandarle si rifiuta
  assert.deepEqual(page(shop).skips.map(({ passed }) => passed), [false, false, true, true])
  assert.deepEqual(shop.apply({ do: 'time.skip', before: 180 }), { ok: false, why: { code: 'skip.passed' } })
  // senza una prossima apertura non si salta
  does(shop, { do: 'shop.hours', week: shop.week.map(() => []) })
  assert.deepEqual([page(shop).can.skip, page(shop).skips], [{ code: 'skip.noOpening' }, []])
  does(shop, { do: 'shop.hours', week: shop.week.map(() => [{ from: 0, to: 1_440 }]) })
  assert.deepEqual(page(shop).can.skip, { code: 'skip.always' })
})

test('formati.md, 9: di un salto arriva prima il sì, poi a che ora è, e alla fine il negozio intero; intanto ogni altro comando è rifiutato', async (t) => {
  const { client, news, ask: answer, wait } = await connect(t)
  await answer(client.open({ start: GAME }))
  assert.deepEqual(await answer(client.send({ do: 'shop.close' })), { ok: true })
  news.length = 0
  assert.deepEqual(await answer(client.send({ do: 'time.skip', before: 30 })), { ok: true })
  assert.deepEqual(await answer(client.send({ do: 'time.pause', on: false })), { ok: false, why: HIDDEN })
  await wait(3_000)
  const until = 3 * DAY + 7.5 * HOUR, times = news.flatMap((message) => (message.kind === 'skipping' ? [message.now] : []))
  assert.ok(times.length > 5 && times.every((now, i) => now < until && (i === 0 || now > times[i - 1])), times.join(' '))
  assert.ok(news.every((message) => message.kind !== 'skipping' || message.until === until))
  const kinds = news.map(({ kind }) => kind), at = kinds.indexOf('snapshot')
  assert.deepEqual([kinds.lastIndexOf('snapshot'), kinds.lastIndexOf('skipping')], [at, at - 1])
  const [snapshot] = news.flatMap((message) => (message.kind === 'snapshot' ? [message.snapshot] : []))
  // era in pausa, e ci resta (PA-83)
  assert.deepEqual([snapshot.now, snapshot.paused, snapshot.shop.state], [until, true, 'closed'])
})
