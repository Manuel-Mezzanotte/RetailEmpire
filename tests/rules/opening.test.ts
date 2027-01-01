// Aprire e chiudere (cap. 1, da PA-57 a PA-75). Chi esce e chi va alla cassa quando si chiude ha le sue prove: qui i clienti sono messi a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, pack, readPage, takeFrame, unpack, type State } from '../../src/rules'
import { isWithin } from '../../src/rules/hours/week'
import { leave } from '../../src/rules/people/people'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber } from '../../src/shared/basics'
import type { Opening } from '../../src/shared/commands'
import type { OpeningPage } from '../../src/shared/pages/opening'
import { sayReason } from '../../src/text'
import { customerAt, restock } from './errands'
import { E, put } from './placing'
import { at, must, newShop, order, pass, sound } from './shop'
import { onTheWay, toDock, toShelf } from './stock'

const BAGS = 'paper-bags', OPEN = { do: 'shop.open' } as const, CLOSE = { do: 'shop.close' } as const
/** «08:00–20:00»: una fascia, come si legge. */
const band = (text: string): Opening => { const [from, to] = text.split('–').map((time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))); return { from, to } }
const day = (...bands: readonly string[]): Opening[] => bands.map(band)
/** Un orario: i giorni dal lunedì, ognuno con le sue fasce. */
const hours = (...week: readonly (readonly Opening[])[]) => ({ do: 'shop.hours', week } as const)
const EVERY_DAY = day('08:00–20:00'), WHOLE_DAY = day('00:00–24:00')
/** L'orario di PA-E2: il venerdì in due fasce, il sabato tutto il giorno, la domenica chiuso. */
const MIXED = hours(EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, day('08:00–13:00', '15:00–22:00'), WHOLE_DAY, [])

/** Una partita nuova con una cassa montata e qualche busta. */
function ready(bags = 10): State {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E])
  if (bags > 0) toShelf(state, till, 1, BAGS, bags)
  return state
}
const DAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom']
const two = (n: number): string => String(n).padStart(2, '0')
/** «lun 08:00». */
const when = (time: number): string => `${DAYS[Math.floor(time / 1_440_000) % 7]} ${two(Math.floor((time % 1_440_000) / 60_000))}:${two(Math.floor((time % 60_000) / 1_000))}`
/** Va avanti fino a quell'ora, in un colpo solo. */
function until(state: State, days: number, time: string): void {
  advance(state, (days - 1) * 1_440_000 + band(`${time}–00:00`).from * 1_000)
  sound(state)
}
/** Ogni volta che ha aperto o chiuso da quando lo si è chiesto l'ultima volta. */
const turns = (state: State): string[] => takeFrame(state).changes.flatMap((change) => (change.is === 'shop' ? [`${when(change.at)} ${change.state}`] : []))
const page = (state: State): OpeningPage => readPage(state, { page: 'opening' }) as OpeningPage

test('PA-59 e PA-60: si propone dalle 08:00 alle 20:00 tutti i giorni, ma finché non si preme «Apri ora» il negozio non apre mai da solo', () => {
  const state = ready()
  assert.deepEqual(state.shop.week, Array.from({ length: 7 }, () => [{ from: 480, to: 1200 }]))
  until(state, 3, '12:00')
  assert.deepEqual([state.shop.state, turns(state), page(state).says], ['closed', [], { code: 'shop.notYetOpened' }])
  // un «Apri ora» rifiutato non è il primo riuscito
  const bare = newShop()
  assert.deepEqual(order(bare, OPEN), { ok: false, why: { code: 'open.nothing' } })
  put(bare, ['checkout-compact', 9, 9, E])
  until(bare, 2, '12:00')
  assert.equal(bare.shop.state, 'closed')
})

test('PA-57 e PA-61: dal primo «Apri ora» apre all’inizio di ogni fascia e chiude alla fine, giorno per giorno', () => {
  const state = ready()
  must(state, OPEN)
  assert.deepEqual(turns(state), ['lun 07:00 open'])
  must(state, MIXED)
  until(state, 8, '12:00')
  assert.deepEqual(turns(state), [
    'lun 20:00 closed', 'mar 08:00 open', 'mar 20:00 closed', 'mer 08:00 open', 'mer 20:00 closed', 'gio 08:00 open', 'gio 20:00 closed',
    'ven 08:00 open', 'ven 13:00 closed', 'ven 15:00 open', 'ven 22:00 closed', 'sab 00:00 open', 'dom 00:00 closed', 'lun 08:00 open',
  ])
})

test('PA-58: al massimo tre fasce al giorno, all’ora o alla mezz’ora, che non si toccano; le 24:00 e le 00:00 del giorno dopo sono un’apertura sola', () => {
  const state = ready(), rest = [EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY], no = { ok: false, why: { code: 'impossible' } }
  for (const wrong of [
    day('08:00–09:00', '10:00–11:00', '12:00–13:00', '14:00–15:00'), day('08:15–20:00'), day('08:00–20:10'), day('08:00–12:00', '12:00–20:00'), day('08:00–12:00', '11:30–20:00'),
    day('15:00–20:00', '08:00–12:00'), day('20:00–08:00'), day('08:00–08:00'), day('08:00–24:30'), [{ from: -30, to: 480 }],
  ]) assert.deepEqual(order(state, hours(wrong, ...rest)), no, JSON.stringify(wrong))
  assert.deepEqual(order(state, hours(...rest)), no, 'sei giorni')
  assert.deepEqual(state.shop.week[0], EVERY_DAY)
  must(state, hours(day('08:00–09:30', '10:00–11:00', '11:30–13:00'), ...rest))
  // dal venerdì alle 18:00 al lunedì alle 06:00, passando per la domenica alle 24:00
  must(state, hours(day('00:00–06:00'), [], [], [], day('18:00–24:00'), WHOLE_DAY, WHOLE_DAY))
  until(state, 5, '12:00')
  must(state, OPEN)
  must(state, CLOSE)
  turns(state)
  until(state, 9, '00:00')
  assert.deepEqual(turns(state), ['ven 18:00 open', 'lun 06:00 closed'])
})

test('PA-62: chi chiude alle 13 riapre alla prossima fascia, chi apre a mano resta aperto fino alla prossima fine', () => {
  const state = ready()
  must(state, OPEN)
  must(state, hours(day('08:00–14:00', '15:00–22:00'), EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, []))
  until(state, 1, '13:00')
  must(state, CLOSE)
  assert.deepEqual(page(state).says, { code: 'shop.closedUntil', closing: false, at: 15 * 60_000, today: true })
  assert.deepEqual([page(state).can.open, page(state).can.close], [null, { code: 'impossible' }])
  assert.deepEqual(order(state, CLOSE), { ok: false, why: { code: 'impossible' } })
  until(state, 1, '23:00')
  // aperto a mano di notte: la prossima fine è quella di domani, e l'inizio delle 08:00 non cambia niente
  must(state, OPEN)
  assert.deepEqual(page(state).says, { code: 'shop.openUntil', at: 44 * 60_000, today: false })
  assert.deepEqual(order(state, OPEN), { ok: false, why: { code: 'impossible' } })
  until(state, 3, '07:00')
  assert.deepEqual(turns(state), ['lun 07:00 open', 'lun 13:00 closed', 'lun 15:00 open', 'lun 22:00 closed', 'lun 23:00 open', 'mar 20:00 closed'])
  // di sabato sera si riapre lunedì
  until(state, 6, '20:30')
  assert.deepEqual(page(state).says, { code: 'shop.closedUntil', closing: false, at: 7 * 1_440_000 + 8 * 60_000, today: false })
})

test('PA-61: l’ora di apertura è già dentro la fascia, quella di chiusura no', () => {
  const { week } = MIXED, friday = 4 * 1_440_000
  assert.deepEqual(['08:00', '12:59', '13:00', '14:59', '15:00', '22:00'].map((time) => isWithin(week, friday + band(`${time}–00:00`).from * 1_000)), [true, true, false, false, true, false])
  // a quell'ora esatta un comando a mano vale fino alla fascia dopo, non fino a quella che comincia o finisce adesso
  const state = ready()
  must(state, OPEN)
  until(state, 1, '20:00')
  must(state, OPEN)
  until(state, 2, '08:00')
  must(state, CLOSE)
  until(state, 3, '12:00')
  assert.deepEqual(turns(state), ['lun 07:00 open', 'lun 20:00 closed', 'lun 20:00 open', 'mar 08:00 closed', 'mer 08:00 open'])
})

test('CL-17: si sa da quando è aperto, e da quando ha smesso di esserlo; mentre si svuota non cambia', () => {
  const state = ready()
  assert.equal(state.shop.since, 0, 'chiuso da sempre')
  until(state, 1, '07:30')
  must(state, OPEN)
  assert.equal(state.shop.since, band('07:30–00:00').from * 1_000)
  const last = customerAt(state)
  until(state, 1, '20:00')
  pass(state, 5)
  assert.equal(state.shop.state, 'closing')
  leave(state, last)
  must(state, { do: 'time.pause', on: true })
  assert.deepEqual([state.shop.state, state.shop.since], ['closed', band('20:00–00:00').from * 1_000])
})

test('PA-63: se non c’è una prossima fascia, resta com’è finché non si preme l’altro comando o si cambia l’orario', () => {
  const never = hours([], [], [], [], [], [], []), always = hours(WHOLE_DAY, WHOLE_DAY, WHOLE_DAY, WHOLE_DAY, WHOLE_DAY, WHOLE_DAY, WHOLE_DAY), state = ready()
  must(state, never)
  must(state, OPEN)
  assert.deepEqual(page(state).says, { code: 'shop.openAlways' })
  until(state, 9, '03:00')
  assert.deepEqual(turns(state), ['lun 07:00 open'])
  must(state, always)
  assert.deepEqual([state.shop.state, page(state).says], ['open', { code: 'shop.openAlways' }])
  must(state, CLOSE)
  assert.deepEqual(page(state).says, { code: 'shop.closedAlways', closing: false })
  until(state, 18, '03:00')
  assert.deepEqual(turns(state), ['mar 03:00 closed'])
  must(state, hours(EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY))
  until(state, 18, '09:00')
  assert.deepEqual(turns(state), ['gio 08:00 open'])
})

test('PA-64: senza una cassa montata non si apre; poi, a fascia cominciata, apre appena la cassa è pronta', () => {
  const state = ready()
  must(state, OPEN)
  until(state, 1, '21:00')
  const [{ id }] = state.furniture.filter(({ model }) => model === 'checkout-compact')
  must(state, { do: 'furniture.sell', furniture: id, value: 0 })
  until(state, 2, '08:30')
  assert.deepEqual(page(state).says, { code: 'shop.cannotOpen', closing: false, why: { code: 'open.noCheckout' } })
  assert.deepEqual(order(state, OPEN), { ok: false, why: { code: 'open.noCheckout' } })
  // una sagoma e un pacco non bastano, e nemmeno una cassa senza buste
  const till = put(state, ['checkout-compact', 9, 9, E], 'parcel')
  pass(state, 5)
  assert.deepEqual([state.shop.state, order(state, OPEN)], ['closed', { ok: false, why: { code: 'open.noCheckout' } }])
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: till } })
  pass(state, 60)
  assert.deepEqual(page(state).says, { code: 'shop.cannotOpen', closing: false, why: { code: 'open.noBags', then: 'restock' } })
  turns(state)
  must(state, restock(till, 1))
  pass(state, 20)
  assert.equal(state.shop.state, 'open')
  assert.equal(turns(state).length, 1)
  // la fascia finisce come sempre
  until(state, 2, '20:00')
  assert.deepEqual(turns(state), ['mar 20:00 closed'])
})

test('PA-64 e PA-66: se la fascia finisce prima che la cassa sia pronta si aspetta la prossima, e un orario nuovo può farlo smettere di aspettare', () => {
  const waiting = (byHand = false): State => {
    const state = ready()
    must(state, OPEN)
    until(state, 1, byHand ? '19:00' : '21:00')
    if (byHand) must(state, CLOSE)
    must(state, { do: 'furniture.sell', furniture: state.furniture.find(({ model }) => model === 'checkout-compact')!.id, value: 0 })
    until(state, 2, '12:00')
    assert.equal(state.shop.waiting, true)
    return state
  }
  const late = waiting()
  until(late, 2, '20:00')
  toShelf(late, put(late, ['checkout-compact', 9, 9, E]), 1, BAGS, 3)
  turns(late)
  until(late, 3, '07:59')
  assert.deepEqual([late.shop.waiting, turns(late)], [false, []])
  until(late, 3, '08:00')
  assert.deepEqual(turns(late), ['mer 08:00 open'])
  // chiuso a mano la sera prima: all'inizio della fascia non è più una scelta del giocatore
  assert.equal(waiting(true).shop.byHand, false)
  const changed = waiting()
  must(changed, hours(EVERY_DAY, day('15:00–20:00'), EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY))
  assert.equal(changed.shop.waiting, false)
  toShelf(changed, put(changed, ['checkout-compact', 9, 9, E]), 1, BAGS, 3)
  turns(changed)
  until(changed, 2, '16:00')
  assert.deepEqual(turns(changed), ['mar 15:00 open'])
  const longer = waiting()
  must(longer, hours(EVERY_DAY, day('09:00–23:00'), EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY))
  assert.equal(longer.shop.waiting, true)
  until(longer, 2, '21:00')
  toShelf(longer, put(longer, ['checkout-compact', 9, 9, E]), 1, BAGS, 3)
  turns(longer)
  // le buste ce le ha messe la prova: di solito ce le porta una sveglia, qui basta una mossa qualsiasi
  must(longer, { do: 'time.pause', on: true })
  assert.deepEqual(turns(longer), ['mar 21:00 open'])
})

test('PA-127: serve almeno una busta in una cassa pronta, e si legge la prima frase che vale; se finiscono dopo, il negozio resta aperto', () => {
  const state = ready(0), [till] = state.furniture.filter(({ model }) => model === 'checkout-compact'), why = () => { const reply = order(state, OPEN); return reply.ok ? null : reply.why }
  assert.deepEqual(why(), { code: 'open.noBags', then: 'order' })
  const delivery = onTheWay(state, 20, [[BAGS, 100]])
  assert.deepEqual(why(), { code: 'open.noBags', then: 'arrives', at: delivery.arrives })
  // con lo scarico pieno scendono lo stesso, se non ce n'è altre (ME-35); ma una cassa ancora non le ha
  for (let crate = 0; crate < 6; crate++) toDock(state, crate, 'rice', 10)
  pass(state, 21)
  assert.deepEqual(why(), { code: 'open.noBags', then: 'restock' })
  must(state, { do: 'furniture.buy', model: 'storage-rack-small', place: { ...at(15, 2), facing: 2 }, cost: 26_000 })
  pass(state, 61)
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: state.furniture.at(-1)!.id } })
  pass(state, 60)
  assert.deepEqual(why(), { code: 'open.noBags', then: 'restock' })
  must(state, restock(till.id, 1))
  assert.deepEqual(why(), { code: 'open.noBags', then: 'coming' })
  pass(state, 30)
  assert.equal(why(), null)
  assert.equal(state.shop.state, 'open')
})

test('PA-127 e PA-64: se mancano la cassa e le buste si legge subito, in una frase sola; appena le buste ci sono, o arrivano, manca solo la cassa', () => {
  const why = (state: State) => { const reply = order(state, OPEN); return reply.ok ? null : reply.why }
  const state = newShop()
  assert.deepEqual([why(state), page(state).can.open], [{ code: 'open.nothing' }, { code: 'open.nothing' }])
  assert.deepEqual([sayReason({ code: 'open.nothing' }, 'it'), sayReason({ code: 'open.nothing' }, 'en')], ['Per aprire servono una cassa e le buste di carta.', 'To open, you need a checkout and paper bags.'])
  // una cassa comprata, ma non ancora montata, non cambia niente: le buste mancano ancora
  const till = put(state, ['checkout-compact', 9, 9, E], 'parcel')
  assert.deepEqual(why(state), { code: 'open.nothing' })
  onTheWay(state, 20, [[BAGS, 100]])
  assert.deepEqual(why(state), { code: 'open.noCheckout' }, 'in viaggio')
  pass(state, 21)
  assert.deepEqual(why(state), { code: 'open.noCheckout' }, 'allo scarico')
  must(state, { do: 'owner.work', work: { kind: 'build', furniture: till } })
  pass(state, 60)
  assert.deepEqual(why(state), { code: 'open.noBags', then: 'restock' })
})

test('PA-65: scaffali vuoti e nessuno alla cassa non impediscono di aprire: c’è solo un avviso', () => {
  const state = ready()
  must(state, OPEN)
  assert.equal(state.shop.state, 'open')
  assert.deepEqual(state.notices.filter(({ until: end }) => end === null).map(({ code }) => code), ['checkout.bags', 'shop.nothingToSell'])
})

test('PA-66: l’orario nuovo vale subito, ma non tocca ciò che si è aperto o chiuso a mano, e non apre a sorpresa', () => {
  const later = hours(day('15:00–22:00'), EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY)
  // aperto a mano alle 07:00: resta aperto, fino alla prossima fine del nuovo orario
  const byHand = ready()
  must(byHand, OPEN)
  until(byHand, 1, '10:00')
  must(byHand, later)
  assert.equal(byHand.shop.state, 'open')
  until(byHand, 2, '00:00')
  assert.deepEqual(turns(byHand), ['lun 07:00 open', 'lun 22:00 closed'])
  // aperto dall'orario: se adesso dovrebbe essere chiuso comincia a chiudere, e riapre quando dice il nuovo
  const byHours = ready()
  must(byHours, OPEN)
  until(byHours, 2, '10:00')
  turns(byHours)
  must(byHours, hours(EVERY_DAY, day('15:00–22:00'), EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY))
  until(byHours, 3, '00:00')
  assert.deepEqual(turns(byHours), ['mar 10:00 closed', 'mar 15:00 open', 'mar 22:00 closed'])
  // chiuso dall'orario: se adesso dovrebbe essere aperto non apre a sorpresa, ma alla prossima fascia
  const surprise = ready()
  must(surprise, OPEN)
  until(surprise, 1, '21:00')
  must(surprise, hours(day('08:00–23:00'), EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY, EVERY_DAY))
  assert.deepEqual([surprise.shop.state, page(surprise).can.open], ['closed', null])
  until(surprise, 2, '09:00')
  assert.deepEqual(turns(surprise), ['lun 07:00 open', 'lun 20:00 closed', 'mar 08:00 open'])
  // chiuso a mano: resta chiuso fino al prossimo inizio del nuovo orario
  const shut = ready()
  must(shut, OPEN)
  until(shut, 1, '10:00')
  must(shut, CLOSE)
  must(shut, later)
  until(shut, 1, '16:00')
  assert.deepEqual(turns(shut), ['lun 07:00 open', 'lun 10:00 closed', 'lun 15:00 open'])
})

test('PA-67: in chiusura finché dentro c’è un cliente, chiuso quando l’ultimo esce dalla porta', () => {
  const state = ready()
  must(state, OPEN)
  const first = customerAt(state), last = customerAt(state, 11, 10)
  customerAt(state, 14, 18)                                          // questo è fuori, in fondo al vialetto
  turns(state)
  must(state, CLOSE)
  assert.deepEqual([state.shop.state, page(state).says], ['closing', { code: 'shop.closedUntil', closing: true, at: 8 * 60_000, today: true }])
  leave(state, first)
  pass(state, 3)
  assert.equal(state.shop.state, 'closing')
  // il passo fuori dalla porta: da lì in poi non conta più
  last.cell = cellNumber(at(11, 13))
  setWake(state, 'person', last, state.now + 500)
  advance(state, state.now + 1_000)
  setWake(state, 'person', last, state.now + 100_000_000)
  sound(state)
  assert.deepEqual(turns(state), ['lun 07:00 closing', 'lun 07:03 closed'])
})

test('PA-75: «Apri ora», o l’inizio di una fascia, riportano subito ad Aperto anche mentre si chiude', () => {
  const state = ready()
  must(state, OPEN)
  customerAt(state)
  must(state, CLOSE)
  must(state, OPEN)
  must(state, CLOSE)
  until(state, 1, '08:00')
  assert.deepEqual(turns(state), ['lun 07:00 open', 'lun 07:00 closing', 'lun 07:00 open', 'lun 07:00 closing', 'lun 08:00 open'])
})

test('formati.md, 6: le 24:00 sono ancora di oggi, le 00:00 già del giorno dopo', () => {
  const state = ready()
  must(state, hours(day('08:00–24:00'), [], day('00:00–06:00'), [], [], [], []))
  must(state, OPEN)
  assert.deepEqual(page(state).says, { code: 'shop.openUntil', at: 1_440_000, today: true })
  until(state, 2, '12:00')
  assert.deepEqual(page(state).says, { code: 'shop.closedUntil', closing: false, at: 2 * 1_440_000, today: false })
  until(state, 3, '00:00')
  assert.deepEqual(page(state).says, { code: 'shop.openUntil', at: 2 * 1_440_000 + 6 * 60_000, today: true })
})

test('regole.md, 2: riaperta a metà, la partita apre e chiude agli stessi minuti', () => {
  const state = ready()
  must(state, OPEN)
  must(state, MIXED)
  until(state, 5, '14:00')
  const again = unpack(JSON.parse(JSON.stringify(pack(state))))
  takeFrame(again)
  takeFrame(state)
  until(state, 8, '09:00')
  until(again, 8, '09:00')
  assert.deepEqual(turns(again), turns(state))
  assert.equal(fingerprint(again), fingerprint(state))
})
