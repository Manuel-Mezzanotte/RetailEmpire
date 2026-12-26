// Aprire e chiudere il negozio finto. I nomi delle prove non hanno codici di regole: quelle vere sono in src/rules.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { BarPage } from '@/shared/pages/bar'
import type { OpeningPage } from '@/shared/pages/opening'
import { sayCard } from '@/text'
import { DAY, HIDDEN, HOUR, MINUTE, ask, does, newShop } from './fake-shop'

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
