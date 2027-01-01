// Il salto alla prossima apertura (cap. 1, da PA-76 a PA-85): quando si può, dove si arriva, che cosa si legge prima e dopo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, fingerprint, pack, readPage, skippingTo, takeFrame, unpack, type State } from '../../src/rules'
import { beside } from '../../src/rules/beside'
import { stopWaiting } from '../../src/rules/hours/opening'
import { leave } from '../../src/rules/people/people'
import { getById } from '../../src/rules/state'
import type { Opening } from '../../src/shared/commands'
import type { OpeningPage, SkipChoice } from '../../src/shared/pages/opening'
import type { SkippedPage } from '../../src/shared/pages/skipped'
import { assign, customerAt, restock, standAt, work } from './errands'
import { E, S, put } from './placing'
import { must, newShop, order, pass, sound } from './shop'
import { atDock, onTheWay, toDock, toShelf } from './stock'

const OPEN = { do: 'shop.open' } as const, CLOSE = { do: 'shop.close' } as const
const skip = (before: 0 | 30 | 60 | 180) => ({ do: 'time.skip', before }) as const
const band = (from: number, to: number): Opening => ({ from: from * 60, to: to * 60 })
/** L'orario della guida, pag. 70: il venerdì in due fasce, il sabato tutto il giorno, la domenica chiuso (PA-E2). */
const PAGE_70 = [[band(8, 20)], [band(8, 20)], [band(8, 20)], [band(8, 20)], [band(8, 13), band(15, 22)], [band(0, 24)], []]
const everyDay = (...bands: readonly Opening[]) => ({ do: 'shop.hours', week: Array.from({ length: 7 }, () => bands) }) as const
const DAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom']
/** L'ora di un giorno della prima settimana: `at('ven', 13, 20)`. */
const at = (day: string, hour: number, minute = 0): number => DAYS.indexOf(day) * 1_440_000 + hour * 60_000 + minute * 1_000
const two = (n: number): string => String(n).padStart(2, '0')
/** «mar 08:00». */
const when = (time: number): string => `${DAYS[Math.floor(time / 1_440_000) % 7]} ${two(Math.floor((time % 1_440_000) / 60_000))}:${two(Math.floor((time % 60_000) / 1_000))}`

const opening = (state: State): OpeningPage => readPage(state, { page: 'opening' }) as OpeningPage
const skipped = (state: State): SkippedPage | null => readPage(state, { page: 'skipped' }) as SkippedPage | null
const land = (state: State): void => { advance(state, skippingTo(state) ?? state.now); sound(state) }
/** Le ore attive, come si leggono. */
const active = (state: State): string[] => opening(state).skips.filter(({ passed }) => !passed).map((one) => when(one.at))

/** Una partita con una cassa e le buste, aperta e poi chiusa a mano: da lì in poi vale l'orario. */
function closedShop(bags = 100): State {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E])
  if (bags > 0) toShelf(state, till, 1, 'paper-bags', bags)
  must(state, OPEN)
  must(state, CLOSE)
  return state
}

test('PA-76 e PA-85: si salta solo da Chiuso e con un’apertura in programma; se no il comando è spento e dice perché', () => {
  const state = closedShop(), refused = (code: string, more = {}): void => {
    const why = { code, ...more }
    assert.deepEqual([opening(state).can.skip, opening(state).skips, order(state, skip(0))], [why, [], { ok: false, why }])
    assert.equal(skippingTo(state), null)
  }
  assert.equal(opening(state).can.skip, null)
  must(state, OPEN)
  refused('skip.open')
  const inside = [customerAt(state, 9, 5), customerAt(state, 5, 5), customerAt(state, 5, 9)]
  must(state, CLOSE)
  refused('skip.closing', { customers: 3 })
  for (const person of inside) leave(state, person)
  must(state, { do: 'time.pause', on: true })
  assert.equal(opening(state).can.skip, null)
  must(state, everyDay())
  refused('skip.noOpening')
  must(state, everyDay(band(0, 24)))
  refused('skip.always')
  // con un giorno chiuso un'apertura c'è, anche se gli altri sei sono interi
  must(state, { do: 'shop.hours', week: [[], ...Array.from({ length: 6 }, () => [band(0, 24)])] })
  assert.deepEqual(active(state), ['mar 00:00', 'lun 23:30', 'lun 23:00', 'lun 21:00'])
})

test('PA-77: la prossima apertura è il prossimo inizio di fascia, anche fra più giorni; prima del primo «Apri ora» ci si arriva, ma il negozio resta chiuso', () => {
  const state = closedShop()
  must(state, { do: 'shop.hours', week: [[band(8, 20)], [], [], [], [band(15, 22)], [], []] })
  advance(state, at('lun', 21))
  assert.deepEqual(active(state), ['ven 15:00', 'ven 14:30', 'ven 14:00', 'ven 12:00'])
  must(state, skip(0))
  land(state)
  assert.deepEqual([when(state.now), state.shop.state], ['ven 15:00', 'open'], 'all’ora di apertura apre, come sempre (PA-61)')

  const fresh = newShop()
  assert.deepEqual(active(fresh), ['lun 08:00', 'lun 07:30'])
  must(fresh, skip(0))
  land(fresh)
  assert.deepEqual([when(fresh.now), fresh.shop.state, opening(fresh).says], ['lun 08:00', 'closed', { code: 'shop.notYetOpened' }])
})

test('PA-78: si sceglie fra l’apertura e mezz’ora, una o tre ore prima; è attivo solo ciò che è ancora futuro', () => {
  const state = closedShop()
  const hours = (): unknown[] => opening(state).skips.map((one) => [one.before, when(one.at), one.passed])
  advance(state, at('lun', 20, 0) + 1)
  assert.deepEqual(hours(), [[0, 'mar 08:00', false], [30, 'mar 07:30', false], [60, 'mar 07:00', false], [180, 'mar 05:00', false]])
  advance(state, at('mar', 5) - 1)
  assert.equal(opening(state).skips[3].passed, false)
  // a quell'ora esatta non c'è più niente da saltare
  advance(state, at('mar', 5))
  assert.deepEqual(hours(), [[0, 'mar 08:00', false], [30, 'mar 07:30', false], [60, 'mar 07:00', false], [180, 'mar 05:00', true]])
  assert.deepEqual(order(state, skip(180)), { ok: false, why: { code: 'skip.passed' } })
  assert.equal(skippingTo(state), null)
  for (const before of [0, 30, 60]) { must(unpackCopy(state), skip(before as 0)) }
  // un'ora che non c'è fra le quattro, o scritta male
  for (const before of [15, -30, 1_440, '60', null, undefined]) assert.deepEqual(order(state, skip(before as 0)), { ok: false, why: { code: 'impossible' } }, String(before))
})
/** La stessa partita, riaperta da una copia. */
const unpackCopy = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))))

test('PA-E1: alle 22:00, con l’apertura alle 08:00, «1 ora prima» arriva alle 07:00: nove ore; alle 06:10 «3 ore prima» è spenta', () => {
  const state = closedShop()
  advance(state, at('lun', 22))
  must(state, skip(60))
  assert.equal(skippingTo(state), at('mar', 7))
  land(state)
  const { from, to } = skipped(state)!
  assert.deepEqual([when(from), when(to), (to - from) / 60_000, state.shop.state], ['lun 22:00', 'mar 07:00', 9, 'closed'])

  const early = closedShop()
  advance(early, at('mar', 6, 10))
  assert.deepEqual(opening(early).skips.map(({ before, passed }) => [before, passed]), [[0, false], [30, false], [60, false], [180, true]])
})

test('PA-E2: con l’orario della guida, da ogni chiusura le aperture e le scelte attive sono queste', () => {
  const state = closedShop()
  must(state, { do: 'shop.hours', week: PAGE_70 })
  for (const [now, ...wanted] of [
    [at('lun', 20), 'mar 08:00', 'mar 07:30', 'mar 07:00', 'mar 05:00'], [at('ven', 13, 20), 'ven 15:00', 'ven 14:30', 'ven 14:00'],
    [at('ven', 22, 30), 'sab 00:00', 'ven 23:30', 'ven 23:00'], [at('dom', 0, 30), 'lun 08:00', 'lun 07:30', 'lun 07:00', 'lun 05:00'],
  ] as const) {
    advance(state, now)
    assert.deepEqual([state.shop.state, active(state)], ['closed', wanted], when(now))
  }
})

/** Una notte con di tutto: merce sul camion e in viaggio, due pacchi da montare e un frigo che deve arrivare. */
function busyNight(): { state: State; shelf: number; left: number } {
  const state = closedShop()
  const shelf = put(state, ['wall-shelf-large', 2, 4, E], 'parcel'), left = put(state, ['wall-shelf-small', 2, 8, E], 'parcel')
  advance(state, at('lun', 21, 10))
  onTheWay(state, 60, [['rice', 30], ['fresh-milk', 24]])
  onTheWay(state, 200, [['rice', 10]])
  advance(state, at('mar', 5, 30))
  put(state, ['fridge-single-door', 6, 2, 2], 'ghost')
  return { state, shelf, left }
}

test('PA-79 e PA-80: dopo il salto il negozio è identico a come sarebbe aspettando quelle ore senza toccare niente', () => {
  const { state, shelf } = busyNight()
  must(state, { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 })
  must(state, work({ kind: 'build', furniture: shelf }))
  // anche se si parte a metà di un minuto, mentre cammina
  advance(state, state.now + 1_234)
  const waiting = unpackCopy(state), before = fingerprint(state)
  must(state, skip(30))
  assert.equal(fingerprint(state), before, 'la mossa da sola non cambia niente')
  land(state)
  advance(waiting, at('mar', 7, 30))
  assert.equal(when(state.now), 'mar 07:30')
  assert.equal(fingerprint(state), fingerprint(waiting))
  assert.equal(state.furniture.find(({ id }) => id === shelf)?.state, 'ready')
  // e da lì continua uguale
  for (const one of [state, waiting]) advance(one, at('mer', 12))
  assert.equal(fingerprint(state), fingerprint(waiting))
})

/** Martedì alle 08:03: la cassa di ieri è venduta, le sue buste sono allo scarico, e quella nuova è così. Il negozio aspetta di aprire. */
function lateMorning(stage: 'ready' | 'parcel'): { state: State; till: number } {
  const state = closedShop()
  advance(state, at('lun', 21))
  must(state, { do: 'furniture.sell', furniture: state.furniture.find(({ model }) => model === 'checkout-compact')!.id, value: 0 })
  const till = put(state, ['checkout-compact', 9, 9, E], stage)
  advance(state, at('mar', 8, 3))
  sound(state)
  assert.deepEqual([state.shop.state, state.shop.waiting, atDock(state)[0]], ['closed', true, ['paper-bags', 100]])
  return { state, till }
}
/** Salta, e a ogni minuto guarda che il negozio non abbia aperto. Rende la partita di chi lo avesse prima chiuso, e poi aspettato. */
function skipShut(state: State, before: 0 | 60): State {
  const waited = unpackCopy(state), to = opening(state).skips.find((one) => one.before === before)!.at
  must(state, skip(before))
  while (state.now < to) {
    advance(state, Math.min(to, (Math.floor(state.now / 1_000) + 1) * 1_000))
    if (state.now < to) assert.equal(state.shop.state, 'closed', when(state.now))
  }
  sound(state)
  stopWaiting(waited)
  advance(waited, to)
  return waited
}

test('PA-76, PA-80 e PA-127: chi salta mentre il proprietario porta le buste chiude per oggi: le buste arrivano alla cassa, ma si apre solo all’ora d’arrivo', () => {
  const { state, till } = lateMorning('ready')
  must(state, restock(till, 1))
  assert.deepEqual(opening(state).says, { code: 'shop.cannotOpen', closing: false, why: { code: 'open.noBags', then: 'coming' } })
  assert.deepEqual(opening(state).skips.map(({ at: to, days }) => [when(to), days]), [['mer 08:00', 1], ['mer 07:30', 1], ['mer 07:00', 1], ['mer 05:00', 1]])
  const early = unpackCopy(state), stays = unpackCopy(state)
  // chi non salta apre appena le buste sono alla cassa, come prima
  pass(stays, 60)
  assert.equal(stays.shop.state, 'open')

  assert.equal(fingerprint(skipShut(state, 0)), fingerprint(state))
  assert.deepEqual([when(state.now), state.shop.state, getById(state.furniture, till, 'la cassa').shelves[0].units], ['mer 08:00', 'open', 100])
  assert.equal(fingerprint(skipShut(early, 60)), fingerprint(early))
  assert.deepEqual([when(early.now), opening(early).says], ['mer 07:00', { code: 'shop.closedUntil', closing: false, at: at('mer', 8), today: true }])
})

test('PA-76, PA-80 e PA-64: lo stesso se la cassa si sta montando: a quell’ora è pronta, e il negozio non ha aperto prima', () => {
  const { state, till } = lateMorning('parcel')
  must(state, work({ kind: 'build', furniture: till }))
  assert.deepEqual([opening(state).says, opening(state).skips[0].toBuild], [{ code: 'shop.cannotOpen', closing: false, why: { code: 'open.noCheckout' } }, 0])
  assert.equal(fingerprint(skipShut(state, 0)), fingerprint(state))
  assert.deepEqual([stageOf(state, till), opening(state).says], ['ready', { code: 'shop.cannotOpen', closing: false, why: { code: 'open.noBags', then: 'restock' } }])
})

test('SC-136: di ogni ora si sa fra quanti giorni è, anche a cavallo della mezzanotte e dopo un giorno di chiusura', () => {
  const state = closedShop(), days = (): (readonly [string, number])[] => opening(state).skips.map(({ at: to, days: far }) => [when(to), far])
  must(state, { do: 'shop.hours', week: PAGE_70 })
  advance(state, at('ven', 22, 30))
  assert.deepEqual(days(), [['sab 00:00', 1], ['ven 23:30', 0], ['ven 23:00', 0], ['ven 21:00', 0]])
  must(state, { do: 'shop.hours', week: [[band(8, 20)], ...Array.from({ length: 6 }, () => [])] })
  assert.deepEqual(days()[0], ['lun 08:00', 3])
})

test('PA-80: nemmeno gli avvisi: ciò che la campana si accorge di dover dire al minuto dopo, saltando lo dice a quel minuto', () => {
  const state = closedShop(), rack = put(state, ['storage-rack-small', 15, 2, S]), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  toShelf(state, rack, 1, 'rice', 5)
  toShelf(state, rack, 2, 'salt', 125)
  toShelf(state, shelf, 1, 'rice', 2)
  toDock(state, 0, 'penne', 24)
  must(state, restock(shelf, 1))
  const full = (one: State) => one.notices.filter(({ code }) => code === 'stockroom.full').map(({ until }) => until)
  // posati gli ultimi cinque pezzi di riso il loro modulo è libero, e la pasta ci starebbe: di questo la campana si accorge al minuto intero
  while (getById(state.furniture, shelf, 'lo scaffale').shelves[0].units < 7) advance(state, state.now + 100)
  assert.deepEqual([state.now % 1_000 > 0, full(state)], [true, [null]])
  const waiting = unpackCopy(state), { now } = state, soon = now - (now % 1_000) + 1_000
  must(state, skip(0))
  land(state)
  advance(waiting, state.now)
  assert.equal(fingerprint(state), fingerprint(waiting))
  assert.deepEqual(full(state), [soon])
})

test('PA-81: il proprietario finisce ciò che stava facendo e poi sta fermo; il pacco che nessuno gli ha chiesto di montare resta da montare', () => {
  const { state, shelf, left } = busyNight()
  must(state, work({ kind: 'build', furniture: shelf }))
  must(state, skip(0))
  land(state)
  const owner = state.people.find(({ kind }) => kind === 'owner')!, stage = (id: number) => state.furniture.find((piece) => piece.id === id)?.state
  assert.deepEqual([stage(shelf), stage(left), state.tasks, owner.wake, owner.gesture], ['ready', 'parcel', [], null, null])
})

/** Lunedì sera, chiuso: uno scaffale vuoto in sala, il riso in magazzino, e tre pacchi da montare. */
function listedNight(): { state: State; shelf: number; packs: readonly number[] } {
  const state = closedShop()
  advance(state, at('lun', 21))
  const rack = put(state, ['storage-rack-small', 15, 2, S]), shelf = put(state, ['wall-shelf-large', 4, 2, S])
  toShelf(state, rack, 1, 'rice', 80)
  must(state, assign(shelf, [1], 'rice'))
  return { state, shelf, packs: [5, 7, 9].map((row) => put(state, ['wall-shelf-small', 2, row, E], 'parcel')) }
}
const stageOf = (state: State, id: number) => getById(state.furniture, id, 'l’arredo').state

test('PA-81: durante il salto fa i lavori che ha in lista, uno dopo l’altro; un pacco che nessuno ha chiesto di montare resta da montare', () => {
  const { state, shelf, packs } = listedNight()
  // la pagina è aperta mentre si danno i lavori: a ogni mossa il numero cambia
  const read = [work({ kind: 'build', furniture: packs[1] }), restock(shelf, 1), work({ kind: 'build', furniture: packs[0] })].map((command) => {
    must(state, command)
    return [opening(state).tasks, opening(state).skips[0].toBuild]
  })
  assert.deepEqual(read, [[1, 2], [2, 2], [3, 1]])
  must(state, skip(0))
  land(state)
  assert.deepEqual(packs.map((id) => stageOf(state, id)), ['ready', 'ready', 'parcel'])
  assert.deepEqual([getById(state.furniture, shelf, 'lo scaffale').shelves[0].units > 0, state.tasks, opening(state).tasks], [true, [], 0])
})

test('PA-81: finché il tempo basta: ciò che resta della lista lo continua dopo il salto', () => {
  const { state, packs } = listedNight()
  advance(state, at('mar', 7, 20))
  for (const furniture of packs) must(state, work({ kind: 'build', furniture }))
  // ogni pacco vuole quindici minuti, più la strada: in quaranta minuti ne monta due
  const { toBuild } = opening(state).skips[0]
  assert.equal(toBuild, 1)
  must(state, skip(0))
  land(state)
  assert.deepEqual([packs.map((id) => stageOf(state, id)), opening(state).tasks], [['ready', 'ready', 'parcel'], 1])
  pass(state, 60)
  assert.deepEqual(packs.map((id) => stageOf(state, id)), ['ready', 'ready', 'ready'])
})

test('PA-81 e PA-128: se sta servendo resta alla cassa, e il pacco in fondo alla lista aspetta', () => {
  const { state, packs } = listedNight(), till = state.furniture.find(({ model }) => model === 'checkout-compact')!
  must(state, work({ kind: 'build', furniture: packs[0] }))
  must(state, work({ kind: 'serve', station: till.id }))
  assert.deepEqual([opening(state).tasks, opening(state).skips[0].toBuild], [2, 2])
  must(state, { do: 'owner.sort', task: state.tasks[1].id, before: state.tasks[0].id })
  assert.deepEqual([opening(state).tasks, opening(state).skips[0].toBuild], [2, 3])
  must(state, skip(0))
  land(state)
  assert.deepEqual([packs.map((id) => stageOf(state, id)), state.tasks.map((task) => task.work.kind)], [['parcel', 'parcel', 'parcel'], ['serve', 'build']])
})

test('PA-82: prima di saltare si legge quanti colli e quanti arredi arrivano entro quell’ora, e quanti pacchi resteranno da montare', () => {
  const state = closedShop()
  const shelf = put(state, ['wall-shelf-large', 2, 4, E], 'parcel')
  put(state, ['wall-shelf-small', 2, 8, E], 'parcel')
  advance(state, at('mar', 4, 0))
  const row = (before: number): Omit<SkipChoice, 'before' | 'at' | 'days'> => { const { crates, parcels, toBuild, passed } = opening(state).skips.find((one) => one.before === before)!; return { crates, parcels, toBuild, passed } }
  assert.deepEqual(row(0), { crates: 0, parcels: 0, toBuild: 2, passed: false })
  // alle 05:00 in punto tre colli di riso e uno di latte; alle 07:30 un altro di riso
  onTheWay(state, 60, [['rice', 30], ['fresh-milk', 24]])
  onTheWay(state, 210, [['rice', 10]])
  assert.deepEqual([180, 60, 30, 0].map((before) => row(before).crates), [4, 4, 5, 5])
  // un frigo arriva dopo un'ora e mezza dall'ordine: alle 05:00 è ancora in viaggio
  const fridge = put(state, ['fridge-single-door', 6, 2, 2], 'ghost'), arrives = state.furniture.find(({ id }) => id === fridge)!.wake!
  assert.ok(arrives > at('mar', 5) && arrives < at('mar', 8), when(arrives))
  assert.deepEqual([row(180).parcels, row(0).parcels, row(180).toBuild, row(0).toBuild], [0, 1, 2, 3])
  // ciò che il proprietario sta già montando, se fa in tempo, non resta da montare
  standAt(state, 12, 10)
  must(state, work({ kind: 'build', furniture: shelf }))
  assert.deepEqual([row(180).toBuild, row(0).toBuild], [1, 2])
  // le ore passate non dicono niente
  advance(state, at('mar', 5, 0))
  assert.deepEqual(row(180), { crates: 0, parcels: 0, toBuild: 0, passed: true })
})

test('PA-82: chi sta montando fa in tempo o no al millesimo di minuto, da fermo, per strada e a metà del lavoro', () => {
  /** Una partita in cui il proprietario ha avuto l'incarico a quell'ora, e quando finisce davvero. */
  const building = (start: number): { state: State; ends: number } => {
    const state = closedShop(), shelf = put(state, ['wall-shelf-large', 2, 4, E], 'parcel')
    standAt(state, 12, 10)
    advance(state, start)
    must(state, work({ kind: 'build', furniture: shelf }))
    const other = unpackCopy(state)
    advance(other, start + 60_000)
    return { state, ends: other.notices.find(({ code }) => code === 'furniture.ready')!.since }
  }
  const eight = at('mar', 8), lasts = building(at('mar', 4)).ends - at('mar', 4)
  assert.ok(lasts > 10_000 && lasts < 60_000, String(lasts))
  for (const [late, left] of [[0, 0], [1, 1]] as const) for (const after of [0, 400, 1_300, lasts - 100]) {
    const { state, ends } = building(eight - lasts + late)
    assert.equal(ends, eight + late)
    advance(state, state.now + after)
    assert.equal(opening(state).skips[0].toBuild, left, `finisce ${late} dopo le 08:00, guardando dopo ${after}`)
  }
})

test('PA-83 e SC-137: il riepilogo dice che cosa è arrivato e che cosa è stato montato, con gli avvisi nati nel frattempo; prima del primo salto non c’è', () => {
  const state = closedShop(), shelf = put(state, ['wall-shelf-large', 2, 4, E], 'parcel')
  put(state, ['wall-shelf-small', 2, 8, E], 'parcel')
  advance(state, at('mar', 4, 0))
  onTheWay(state, 60, [['rice', 30], ['fresh-milk', 24]])
  onTheWay(state, 200, [['rice', 10]])
  const fridge = put(state, ['fridge-single-door', 6, 2, 2], 'ghost')
  must(state, work({ kind: 'build', furniture: shelf }))
  assert.equal(skipped(state), null)
  must(state, skip(0))
  assert.equal(skipped(state), null, 'mentre corre non c’è ancora')
  land(state)
  const { notices, ...page } = skipped(state)!
  assert.deepEqual(page, {
    page: 'skipped', at: at('mar', 8), from: at('mar', 4), to: at('mar', 8),
    goods: [{ product: 'rice', units: 40, crates: 4 }, { product: 'fresh-milk', units: 24, crates: 1 }],
    parcels: [{ id: fridge, model: 'fridge-single-door', number: 1 }], built: [{ id: shelf, model: 'wall-shelf-large', number: 1 }],
  })
  assert.deepEqual(notices.map(({ code }) => code).sort(), ['furniture.ready', 'parcel.arrived', 'shop.nothingToSell'])
  // chi continua a giocare rilegge quel salto, com'era; ciò che è successo dopo non c'entra
  must(state, work({ kind: 'build', furniture: fridge }))
  pass(state, 200)
  assert.equal(state.furniture.find(({ id }) => id === fridge)?.state, 'ready')
  const later = skipped(state)!
  assert.deepEqual([later.built, later.to, later.at], [page.built, page.to, state.now])
  assert.ok(later.notices.every(({ since }) => since <= at('mar', 8)))
  assert.equal(skipped(unpackCopy(state)), null, 'non si salva: riaprendo la partita non c’è')
})

test('SC-137: il riepilogo dice solo i colli del salto: l’avviso delle consegne, che conta solo l’ultima consegna, lì non c’è', () => {
  const state = closedShop()
  advance(state, at('mar', 1))
  onTheWay(state, 60, [['rice', 40]])
  advance(state, at('mar', 3))
  onTheWay(state, 60, [['penne', 72]])
  onTheWay(state, 90, [['salt', 20]])
  must(state, skip(0))
  land(state)
  const { goods, notices } = skipped(state)!
  assert.deepEqual([goods, notices.some(({ code }) => code === 'delivery.arrived')], [[{ product: 'penne', units: 72, crates: 3 }, { product: 'salt', units: 20, crates: 1 }], false])
  assert.ok(state.notices.some(({ code, data }) => code === 'delivery.arrived' && 'crates' in data && data.crates === 1), 'nella campana c’è, con l’ultima consegna')
})

test('PA-83: se il gioco era in pausa resta in pausa, e se correva corre ancora', () => {
  for (const on of [true, false]) {
    const state = closedShop()
    must(state, { do: 'time.pause', on })
    must(state, skip(0))
    land(state)
    assert.deepEqual([beside(state).paused, takeFrame(state).paused], [on, on])
  }
})

test('PA-84: mentre il tempo corre nessuna mossa vale, nemmeno la pausa o un altro salto; appena arrivati valgono di nuovo', () => {
  const state = closedShop()
  must(state, skip(30))
  for (const command of [skip(0), { do: 'time.pause', on: false }, OPEN, { do: 'owner.stop' }] as const) assert.deepEqual(order(state, command), { ok: false, why: { code: 'impossible' } }, command.do)
  advance(state, at('lun', 7, 29) + 999)
  assert.equal(skippingTo(state), at('lun', 7, 30))
  assert.deepEqual(order(state, OPEN), { ok: false, why: { code: 'impossible' } })
  land(state)
  assert.equal(skippingTo(state), null)
  must(state, OPEN)
})
