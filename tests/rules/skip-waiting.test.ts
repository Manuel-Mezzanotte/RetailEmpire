// Il salto mentre il negozio aspetta di aprire (PA-64, PA-127): sono passate le otto, mancano le buste, e il proprietario le sta portando.
// Chi salta lo chiude per oggi: non apre da solo prima dell'ora di arrivo, se no una giornata intera passa senza nessuno alla cassa.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { furnished } from '../../src/ready/furnished'
import { replay } from '../../src/ready/replay'
import { advance, apply, check, createGame, readPage, skippingTo, type State } from '../../src/rules'
import type { AccountPage } from '../../src/shared/pages/account'

const at = (day: number, hour: number, minute = 0): number => ((day - 1) * 1_440 + hour * 60 + minute) * 1_000
const must = (state: State, command: Parameters<typeof apply>[1]): void => assert.deepEqual(apply(state, command), { ok: true })

/** Lunedì finiscono le venti buste della cassa, e si chiude. Martedì alle 08:03 il negozio non ha aperto: in magazzino ce ne sono altre duecento. */
function withoutBags(): { readonly state: State; readonly till: number } {
  const state = replay(createGame({ shop: 'Attesa', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 5, game: 'attesa' }), furnished(700_000, [
    ['checkout-compact', 9, 9, 1, ['paper-bags', 20]],
    ['wall-shelf-small', 2, 2, 2, ['spaghetti', 30]],
    ['wall-shelf-small', 3, 2, 2, ['rice', 25]],
    ['storage-rack-small', 16, 2, 2, ['paper-bags', 200]],
  ]))
  const till = state.furniture.find(({ model }) => model === 'checkout-compact')
  assert.ok(till)
  must(state, { do: 'shop.open' })
  must(state, { do: 'owner.work', work: { kind: 'serve', station: till.id } })
  while (till.shelves[0].units > 0) advance(state, state.now + 250)
  must(state, { do: 'shop.close' })
  advance(state, at(2, 8, 3))
  assert.deepEqual([state.shop.state, state.shop.waiting], ['closed', true])
  return { state, till: till.id }
}
/** Che cosa ha fatto il negozio mentre si saltava. */
function jump(state: State): string[] {
  const seen: string[] = []
  must(state, { do: 'time.skip', before: 0 })
  const to = skippingTo(state)
  assert.equal(to, at(3, 8))
  for (let now = state.now; now < to; now = state.now) {
    advance(state, Math.min(to, now + 1_000))
    if (state.now < to && state.shop.state !== seen.at(-1)) seen.push(state.shop.state)
  }
  assert.deepEqual(check(state), [])
  return seen
}

test('PA-76, PA-127: se si salta mentre arrivano le buste, il negozio non apre da solo prima dell’ora di arrivo, e nessuno resta senza comprare', { todo: 'il negozio apre alle 08:18 e resta aperto tutto il giorno: 48 clienti escono senza comprare' }, () => {
  const { state, till } = withoutBags()
  must(state, { do: 'owner.work', work: { kind: 'restock', furniture: till, shelves: [1] } })
  advance(state, state.now + 2_000)
  assert.deepEqual(jump(state), ['closed'])
  const day = readPage(state, { page: 'account', of: 2 }) as AccountPage
  assert.deepEqual([day.receipts, day.without], [0, 0])
  // all'ora di arrivo le buste ci sono, e la fascia nuova comincia
  assert.equal(state.shop.state, 'open')
})

test('PA-81, PA-127: se le buste non le porta nessuno, il negozio resta chiuso per tutto il salto', () => {
  const { state } = withoutBags()
  must(state, { do: 'owner.stop' })
  assert.deepEqual(jump(state), ['closed'])
  assert.equal(state.shop.state, 'closed')
})
