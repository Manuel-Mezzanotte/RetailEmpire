// «Apertura» (SC-133): lo stato, l'orario, «Apri ora» e «Chiudi ora».
import type { OpeningPage } from '../../shared/pages/opening'
import type { Saying } from '../../shared/pages/saying'
import { shopClose } from '../commands/shop-close'
import { shopOpen } from '../commands/shop-open'
import { whyNotOpen } from '../hours/opening'
import { skipsOf } from '../hours/preview'
import { whyNotSkip } from '../hours/skip'
import { nextEnd, nextStart } from '../hours/week'
import { ownerOf } from '../people/owner'
import type { State } from '../state'
import { tasksOf } from '../tasks/list'
import { dayOf } from '../time/clock'

export function opening(state: State): OpeningPage {
  return {
    page: 'opening', at: state.now, says: saysOf(state), week: state.shop.week,
    can: { open: shopOpen.check(state, { do: 'shop.open' }), close: shopClose.check(state, { do: 'shop.close' }), skip: whyNotSkip(state) },
    skips: skipsOf(state), tasks: tasksOf(state, ownerOf(state)).length,
  }
}

/** La riga dello stato: fino a quando resta così (SC-134). */
function saysOf(state: State): Saying {
  const { now, shop: { state: stage, week, started, waiting } } = state, closing = stage === 'closing', today = dayOf(now)
  if (stage === 'open') {
    const at = nextEnd(week, now)
    // le 24:00 sono ancora del giorno che finisce (PA-58)
    return at === null ? { code: 'shop.openAlways' } : { code: 'shop.openUntil', at, today: dayOf(at - 1) === today }
  }
  if (!started) return { code: 'shop.notYetOpened' }                          // PA-60
  const why = waiting ? whyNotOpen(state) : null
  if (why) return { code: 'shop.cannotOpen', closing, why }
  const at = nextStart(week, now)
  return at === null ? { code: 'shop.closedAlways', closing } : { code: 'shop.closedUntil', closing, at, today: dayOf(at) === today }
}
