// La partita che si gioca nel terminale: quella delle regole vere, o il negozio finto che va da solo.
import { readPage as readFakePage, FakeShop } from '../../../src/stand-in/rules'
import { advance, apply, check, readPage, skippingTo, snapshot, takeFrame, type State } from '../../../src/rules'
import type { Time } from '../../../src/shared/basics'
import type { Command } from '../../../src/shared/commands'
import type { NewGame } from '../../../src/shared/envelopes'
import type { Change } from '../../../src/shared/frame'
import type { PageBase, PageRequest } from '../../../src/shared/pages'
import type { Reply } from '../../../src/shared/reasons'
import type { Everything } from './tell'

export interface Played {
  everything(): Everything
  apply(command: Command): Reply
  advance(until: Time): void
  /** Ciò che è cambiato dall'ultima volta che lo si è chiesto. */
  news(): readonly Change[]
  page(request: PageRequest): PageBase | null
  /** Se si sta saltando alla prossima apertura, fino a che ora; `null` se no (docs/tecnica/regole.md, 11). */
  skipping(): Time | null
  /** I conti che devono sempre tornare (docs/tecnica/regole.md, 12), in parole. Il negozio finto non ne ha. */
  wrong(): readonly string[]
}

export const realGame = (state: State): Played => ({
  everything: () => snapshot(state), apply: (command) => apply(state, command), advance: (until) => advance(state, until), news: () => takeFrame(state).changes,
  page: (request) => readPage(state, request), skipping: () => skippingTo(state), wrong: () => check(state).map(({ rule, says }) => `${rule}: ${says}`),
})

const START: NewGame = { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 1, game: 'stand-in' }
export function fakeGame(): Played {
  const shop = new FakeShop(START)
  return {
    everything: () => shop.snapshot(), apply: (command) => shop.apply(command), advance: (until) => shop.advance(until), news: () => shop.takeFrame().changes,
    page: (request) => readFakePage(shop, request), skipping: () => null, wrong: () => [],
  }
}
