// I controlli sempre accesi (docs/tecnica/regole.md, 12). Nelle prove girano dopo ogni comando e a ogni minuto di gioco, in sviluppo a
// ogni minuto. Quelli che guardano regole non ancora costruite si aggiungono con loro.
import { LAST_LEVEL, LEDGER_DAYS, getFurniture, getGoods, holds, misfit } from '../catalog'
import { cellFrom, type CatalogId, type Id } from '../shared/basics'
import { beside } from './beside'
import { isInPlace } from './checkout/line'
import { lineSpots } from './checkout/spots'
import { inOrder, loadsOf } from './goods/arrivals'
import { everyStack } from './goods/count'
import { reservesOf } from './goods/reserved'
import { capacityOf, contentsOf, keyOf } from './goods/stay'
import { stow } from './goods/stow'
import { COMES, GOES, isAboard, nextArrival } from './goods/truck'
import { pointsFor, xpForNext } from './growth/levels'
import { isSomeoneInside, nextTurn, whyNotOpen } from './hours/opening'
import { isWeek, isWithin } from './hours/week'
import { isEvent, isOpen, subjectOf } from './notices/notices'
import { closedWays, trialOf, withoutSpace } from './placement/ways'
import { isCheckout } from './plan/kinds'
import { buildPlan, canStand, planOf } from './plan/plan'
import { structureOf } from './plan/structure'
import { waitingFor } from './plan/waiting'
import { fingerprint } from './saves/canonical'
import { CannotOpen, pack, unpack } from './saves/pack'
import { findById, type DayAccount, type LedgerRow, type State } from './state'
import { nextFor, tripFor } from './tasks/jobs'
import { isDoing, taskOf } from './tasks/tasks'
import { gather } from './time/wakes'
import { walkersOf } from './walk/walk'

/** Ciò che non torna: quale regola, che cosa, con quali numeri. */
export interface Problem { readonly rule: string; readonly says: string }
type Check = (state: State) => Iterable<Problem>

export const check = (state: State): Problem[] => CHECKS.flatMap((one) => [...one(state)])
/** I conti della merce e dei soldi. Nel gioco online sono i soli che si rifanno, a mezzanotte (regole.md, 12). */
export const checkAccounts = (state: State): Problem[] => [goodsAdd, moneyAdds].flatMap((one) => [...one(state)])

/** Per ogni prodotto: comprati = nei sette posti + usciti (ME-02), e ogni pezzo uscito, o ogni busta, è su uno scontrino (SO-34, CL-159). */
function* goodsAdd(state: State): Iterable<Problem> {
  const held = new Map<CatalogId, number>()
  for (const { product, units } of everyStack(state)) held.set(product, (held.get(product) ?? 0) + units)
  for (const { product, bought, sold, today, billed } of state.history.goods) {
    const now = held.get(product) ?? 0
    held.delete(product)
    if (bought !== now + sold) yield { rule: 'ME-02', says: `${product}: comprati ${bought}, nei sette posti ${now}, usciti ${sold}` }
    if (billed !== sold) yield { rule: 'SO-34', says: `${product}: usciti ${sold}, sugli scontrini ${billed}` }
    if (today < 0 || today > sold) yield { rule: 'ME-09', says: `${product}: usciti oggi ${today}, da sempre ${sold}` }
  }
  if (held.size > 0) yield { rule: 'ME-02', says: `${[...held.keys()].sort((a, b) => (a < b ? -1 : 1)).join(', ')}: ci sono, ma nessuno li ha comprati` }
}

/** Nessun ripiano, modulo o posto ha più pezzi di quanti ce ne stanno (ME-15, ME-43), né merce o un cartellino che lì non possono stare (ME-16…18). */
function* goodsFit(state: State): Iterable<Problem> {
  for (const { id, model, shelves } of state.furniture) for (const [index, { label, product, units }] of shelves.entries()) {
    const entry = getFurniture(model), where = `${model} ${id}, ripiano ${index + 1}`
    if ((product === null) !== (units === 0) || units < 0) yield { rule: 'ME-15', says: `${where}: ${units} pezzi di ${product}` }
    else if (product !== null && units > holds(entry, getGoods(product))) yield { rule: 'ME-15', says: `${where}: ${units} × ${product}, ce ne stanno ${holds(entry, getGoods(product))}` }
    for (const goods of new Set([label, product])) {
      const why = goods === null ? null : misfit(entry, getGoods(goods))
      if (why) yield { rule: 'ME-16', says: `${where}: ${goods} lì non può stare, ${why.code}` }
    }
  }
  for (const [index, spot] of state.dock.entries()) if (spot && (spot.units < 1 || spot.units > getGoods(spot.product).crate)) {
    yield { rule: 'ME-43', says: `scarico, posto ${index + 1}: ${spot.units} × ${spot.product}, un collo ne ha ${getGoods(spot.product).crate}` }
  }
}

/** Nessuno tiene in mano zero pezzi: chi li ha posati tutti passa di nuovo da un ingresso (CO-12). E una consegna scesa tutta non c'è più. */
function* nothingEmpty({ people, deliveries }: State): Iterable<Problem> {
  for (const { id, goods } of [...people, ...deliveries]) for (const { product, units } of goods) {
    if (units < 1) yield { rule: 'ME-01', says: `${id} ha ${units} × ${product}` }
  }
  for (const { id, wake, goods } of deliveries) if (wake === null && goods.length === 0) yield { rule: 'ME-01', says: `la consegna ${id} è scesa tutta, ed è ancora lì` }
}

/**
 * Ogni consegna arriva al suo minuto (ME-34). Il camion parte in tempo per la prima, e se ne va solo quando è vuoto; ciò che è rimasto a
 * bordo adesso non troverebbe posto da nessuna parte (ME-35).
 */
function* truckGoesOn(state: State): Iterable<Problem> {
  const { now, truck: { doing, since, wake, brought } } = state, next = nextArrival(state), waiting = inOrder(state).filter(isAboard)
  for (const { id, arrives, wake: rings } of state.deliveries) {
    if (rings === null ? arrives > now : arrives !== rings) yield { rule: 'ME-34', says: `la consegna ${id} arriva a ${arrives}, e la sua sveglia è ${rings}` }
  }
  for (const delivery of waiting) if (stow(state, loadsOf(delivery)).moves.length > 0) yield { rule: 'ME-35', says: `la consegna ${delivery.id} aspetta sul camion, ma un posto c'è` }
  const isRight = {
    away: wake === (next === null ? null : next - COMES) && brought.length === 0,
    coming: wake === null && next === since + COMES,
    here: waiting.length > 0 ? wake === null : wake !== null || (next !== null && next <= now + GOES + COMES),
    leaving: wake === since + GOES,
  }[doing]
  if (!isRight || (waiting.length > 0 && doing !== 'here')) {
    yield { rule: 'ME-35', says: `il camion è «${doing}» da ${since}, con la sveglia a ${wake}; la prossima consegna è a ${next}, e ${waiting.length} aspettano a bordo` }
  }
}

/**
 * Ciò che è riservato c'è: i pezzi sono lì, il posto basta, ed è per un prodotto solo (ME-06, ME-07). Quelli da togliere da un ripiano in
 * sala possono essere di meno: finché nessuno li prende si vendono (ME-51). Chi lavora sa da dove ha preso ciò che ha in mano; un cliente
 * non lo rimette a posto.
 */
function* promisesKept(state: State): Iterable<Problem> {
  const reserves = reservesOf(state)
  for (const { place, product, units, room } of reserves.values()) {
    const there = contentsOf(state, place), most = capacityOf(state, place, product), where = `${place.at} ${keyOf(place)}`
    if (!there || (there.product ?? product) !== product) yield { rule: 'ME-06', says: `${where}: è riservato a ${product}, e c'è ${there ? there.product : 'più niente'}` }
    else if (units > there.units && place.at !== 'onShelf') yield { rule: 'ME-06', says: `${where}: ${units} × ${product} sono riservati, e ce ne sono ${there.units}` }
    else if (there.units + room > most) yield { rule: 'ME-07', says: `${where}: ${there.units} × ${product}, più ${room} che arrivano; ce ne stanno ${most}` }
  }
  for (const { id, kind, goods } of state.people) {
    const trip = state.tasks.find(({ who }) => who === id)?.trip, promised = [...goods.map(({ product, home }) => ({ product, place: home })), ...(trip ? [...trip.take, ...trip.put].map(({ place }) => ({ product: trip.product, place })) : [])]
    for (const { product, place } of promised) {
      if ((place === null) !== (kind === 'customer')) yield { rule: 'ME-07', says: `${kind} ${id} ha ${product}, ${place ? `da rimettere in ${place.at} ${keyOf(place)}` : 'e non sa da dove viene'}` }
      const other = place && reserves.get(keyOf(place))?.product
      if (other && other !== product) yield { rule: 'ME-13', says: `${place.at} ${keyOf(place)}: è riservato a ${other} e a ${product}` }
    }
  }
}

/** Gli XP non bastano mai per un altro livello, e i punti non sono più dei premi ricevuti (SV-06, SV-08). */
function* growthAdds({ growth: { xp, level, points } }: State): Iterable<Problem> {
  if (xp < 0 || level < 1 || level > LAST_LEVEL) return yield { rule: 'SV-01', says: `livello ${level}, con ${xp} XP` }
  const needed = xpForNext(level)
  if (needed !== null && xp >= needed) yield { rule: 'SV-08', says: `livello ${level}, con ${xp} XP: per salire ne bastano ${needed}` }
  let received = 0
  for (let up = 2; up <= level; up++) received += pointsFor(up)
  if (points < 0 || points > received) yield { rule: 'SV-06', says: `livello ${level}, con ${points} punti: fin lì se ne ricevono ${received}` }
}

/** Saldo = capitale iniziale + tutti i movimenti; ogni riga dice i suoi pezzi, e il conto di un giorno è la somma delle sue (SO-16, SO-29). */
function* moneyAdds({ money }: State): Iterable<Problem> {
  const all = money.days.flatMap((day) => day.kinds).reduce((sum, { amount }) => sum + amount, money.start)
  if (all !== money.balance) yield { rule: 'SO-29', says: `il saldo è ${money.balance}, i movimenti fanno ${all}` }
  let before: number | null = null
  for (const { day, kind, amount, profit, after, lines } of money.rows) {
    if (before !== null && before + amount !== after) yield { rule: 'SO-29', says: `giorno ${day}, ${kind}: da ${before}, con ${amount}, il saldo non fa ${after}` }
    before = after
    // uno scontrino vale i suoi pezzi; un ordine i suoi pezzi più il trasporto, che è ciò che pesa sull'utile; il resto non ha pezzi (SO-17)
    const worth = total(lines, ({ units, price }) => units * price), paid = kind === 'sale' ? amount : profit - amount
    if (kind === 'sale' || kind === 'goods' ? paid !== worth : profit !== 0 || lines.length > 0) yield { rule: 'SO-17', says: `giorno ${day}, ${kind}: muove ${amount}, pesa ${profit}, e i pezzi valgono ${worth}` }
  }
  // dei giorni più vecchi resta solo il conto (SO-29)
  for (const account of money.days.slice(0 - LEDGER_DAYS - 1)) yield* accountAdds(account, money.rows.filter(({ day }) => day === account.day))
}
function* accountAdds({ day, kinds, profit, receipts }: DayAccount, rows: readonly LedgerRow[]): Iterable<Problem> {
  const sales = rows.filter(({ kind }) => kind === 'sale'), orders = rows.filter(({ kind }) => kind === 'goods')
  const sums: readonly (readonly [what: string, account: number, ledger: number])[] = [
    ...[...new Set([...kinds, ...rows].map(({ kind }) => kind))].map((kind) =>
      [kind, total(kinds.filter((one) => one.kind === kind), ({ amount }) => amount), total(rows.filter((one) => one.kind === kind), ({ amount }) => amount)] as const),
    ['gli incassi', profit.income, total(sales, ({ amount }) => amount)],
    // quanto erano costati pezzi e buste insieme: le righe non li dividono
    ['merce e buste', profit.goods + profit.bags, total(sales, (row) => row.profit - row.amount)],
    ['il trasporto', profit.transport, total(orders, (row) => row.profit)],
    ['gli scontrini', receipts, sales.length],
  ]
  for (const [what, account, ledger] of sums) if (account !== ledger) yield { rule: 'SO-34', says: `giorno ${day}, ${what}: il conto dice ${account}, le righe ${ledger}` }
}
const total = <Row>(rows: readonly Row[], read: (row: Row) => number): number => rows.reduce((sum, row) => sum + read(row), 0)

/** Nessuna persona dentro un arredo o un muro, e nemmeno dove non può andare (CL-78, CO-12). */
function* peopleStand(state: State): Iterable<Problem> {
  const plan = buildPlan(structureOf(state), state.furniture)
  for (const person of state.people) if (!canStand(plan, person.cell, walkersOf(person))) {
    const { col, row, floor } = cellFrom(person.cell)
    yield { rule: 'CL-78', says: `${person.kind} ${person.id} è in (${col}, ${row}), piano ${floor}, dove non può stare` }
  }
}

/** Davanti a ogni arredo c'è spazio, e tutte le vie sono aperte: la posa non lascia fare altro (CO-47, CO-51). */
function* waysOpen(state: State): Iterable<Problem> {
  const trial = trialOf(buildPlan(structureOf(state), state.furniture)), lacking = withoutSpace(trial), { furniture, entrance, dock } = closedWays(trial)
  for (const { piece: { id, model }, side } of lacking) yield { rule: 'CO-47', says: `${model} ${id} non ha spazio, ${side}` }
  for (const { id, model } of furniture.filter((piece) => !lacking.some((other) => other.piece === piece))) yield { rule: 'CO-51', says: `a ${model} ${id} non arriva chi deve` }
  if (entrance) yield { rule: 'CO-51', says: 'dalla strada non si arriva a tutti gli ingressi' }
  if (dock) yield { rule: 'CO-51', says: 'dallo scarico non si arriva al retro' }
}

/**
 * Ogni incarico è di una persona che c'è, e ognuna ne ha uno solo (PA-32). Chi fa un gesto fa quello che il suo incarico chiede adesso: se
 * la pianta o il lavoro sono cambiati, qualcuno doveva dirglielo. Del montaggio già fatto ce l'ha solo un pacco (CO-62).
 */
function* tasksGoOn(state: State): Iterable<Problem> {
  for (const task of state.tasks) {
    const { id, who, work } = task, person = findById(state.people, who)
    if (!person || taskOf(state, person) !== task) yield { rule: 'PA-32', says: `l'incarico ${id} è di ${who}, che ${person ? 'ne ha un altro' : 'non c’è'}` }
    else if (tripFor(state, person, task) !== task.trip) yield { rule: 'ME-66', says: `${work.kind}: il viaggio di ${person.kind} ${who} non va più bene, e nessuno gliel'ha detto` }
    else if (nextFor(state, person, task) === null) yield { rule: 'PA-38', says: `${work.kind}: ${person.kind} ${who} non lo può più fare, e l'incarico ${id} è ancora lì` }
  }
  for (const person of state.people) if (person.gesture) {
    const { id, kind, from, gesture } = person, task = taskOf(state, person), next = task ? nextFor(state, person, task) : null
    if (from !== null || next === null || !isDoing(person, next)) yield { rule: 'CO-64', says: `${kind} ${id} fa ancora ${gesture.kind}, e non dovrebbe` }
  }
  for (const { id, model, state: stage, built } of state.furniture) {
    if (built < 0 || (built > 0 && (stage !== 'parcel' || built >= waitingFor(model).building))) yield { rule: 'CO-62', says: `${model} ${id} è ${stage}, con ${built} di montaggio già fatto` }
  }
}

/**
 * Il negozio sa quando apre o chiude (PA-61), non resta in chiusura quando è vuoto (PA-67), e non aspetta una cassa che c'è già (PA-64).
 * Aperto fuori dall'orario ci resta solo se lo ha voluto il giocatore (PA-66).
 */
function* shopGoesOn(state: State): Iterable<Problem> {
  const { now, shop } = state, { state: stage, week, wake, since, started, byHand, waiting } = shop, name = `il negozio è «${stage}»`
  if (!isWeek(week)) yield { rule: 'PA-58', says: `l'orario è ${JSON.stringify(week)}` }
  if (since > now) yield { rule: 'PA-67', says: `${name} da ${since}, e adesso è ${now}` }
  if (wake !== nextTurn(state)) yield { rule: 'PA-61', says: `${name}, la sua sveglia è a ${wake} e la prossima fascia a ${nextTurn(state)}` }
  if (!started && (stage !== 'closed' || byHand || waiting)) yield { rule: 'PA-60', says: `${name}, ma nessuno lo ha mai aperto` }
  if (stage === 'closing' && !isSomeoneInside(state)) yield { rule: 'PA-67', says: `${name}, ma dentro non c'è nessuno` }
  if (waiting && (stage === 'open' || byHand || !isWithin(week, now) || whyNotOpen(state) === null)) yield { rule: 'PA-64', says: `${name}, e aspetta ancora una cassa` }
  if (stage === 'open' && !byHand && !isWithin(week, now)) yield { rule: 'PA-66', says: `${name} a ${now}, fuori dall'orario, e nessuno lo ha aperto a mano` }
}

/** Una fila è di una cassa pronta, e di clienti che ci sono, ognuno in una fila sola (CL-90, CL-143). Due file non hanno mai una casella in comune (CL-91). */
function* linesHold(state: State): Iterable<Problem> {
  const seen = new Set<Id>()
  if (state.lines.some(({ checkout }, index) => index > 0 && state.lines[index - 1].checkout >= checkout)) yield { rule: 'CL-90', says: 'le file non sono in ordine di cassa' }
  for (const { checkout, people, coming } of state.lines) {
    const piece = findById(state.furniture, checkout)
    if (!piece || piece.state !== 'ready' || !isCheckout(piece.model)) yield { rule: 'CL-140', says: `una fila è di ${checkout}, che non è una cassa pronta` }
    if (people.length + coming.length === 0) yield { rule: 'CL-90', says: `la fila di ${checkout} è vuota, e c'è ancora` }
    for (const who of [...people.map(({ who }) => who), ...coming]) {
      if (seen.has(who) || findById(state.people, who)?.kind !== 'customer') yield { rule: 'CL-90', says: `${who} è in fila a ${checkout}, ma non c'è, o è già in un'altra fila` }
      seen.add(who)
    }
    for (const { who, since } of people) if (since > state.now) yield { rule: 'CL-90', says: `${who} è in fila da ${since}, e adesso è ${state.now}` }
  }
  const cells = [...lineSpots(planOf(state)).values()].flat()
  if (new Set(cells).size !== cells.length) yield { rule: 'CL-91', says: 'due file usano la stessa casella' }
}

/** Di uno stesso problema c'è un avviso aperto solo, e nessuno finisce prima di cominciare o nel futuro (SC-125). */
function* noticesClose({ notices, now }: State): Iterable<Problem> {
  const open = new Set<string>()
  for (const notice of notices) {
    const { id, since, until } = notice, name = `l'avviso ${id}, ${subjectOf(notice)}`
    if (since > (until ?? now) || (until ?? now) > now) yield { rule: 'SC-125', says: `${name}: da ${since} a ${until}, e adesso è ${now}` }
    if (!isOpen(notice) || isEvent(notice)) continue
    if (open.has(subjectOf(notice))) yield { rule: 'SC-125', says: `${name}: ce n'è già un altro aperto` }
    open.add(subjectOf(notice))
  }
}

/** Ogni persona ha una sveglia, tranne il proprietario quando è fermo; ogni sagoma ne ha una, gli altri arredi no; nessuna è nel passato (regole.md, 2). */
function* wakesRing(state: State): Iterable<Problem> {
  for (const person of state.people) {
    const { id, kind, wake, from, goal, gesture } = person
    const still = kind === 'owner' && from === null && goal === null && gesture === null && !taskOf(state, person)
    // chi è in fila, al suo posto, lo sveglia la fila quando si muove
    if (still !== (wake === null) && !isInPlace(state, person)) yield { rule: 'sveglie', says: `${kind} ${id} ${still ? 'è fermo, e ha una sveglia' : 'non ha una sveglia'}` }
  }
  for (const { id, model, wake, state: stage } of state.furniture) {
    if ((stage === 'ghost') !== (wake !== null)) yield { rule: 'sveglie', says: `${model} ${id} è ${stage}, e ${wake === null ? 'non aspetta niente' : 'aspetta un pacco'}` }
  }
  for (const { at, bell, order } of gather(state).pending()) {
    if (at < state.now) yield { rule: 'sveglie', says: `${bell} ${order} doveva suonare a ${at}, adesso è ${state.now}` }
    if (order >= state.nextOrder) yield { rule: 'sveglie', says: `${bell} ha il numero ${order}, e il contatore è a ${state.nextOrder}` }
  }
}

/** Ciò che è ricavato è uguale a ciò che si ricaverebbe adesso (regole.md, 3). */
function* derivedAgain(state: State): Iterable<Problem> {
  const { plan, wakes, people, furniture } = beside(state)
  if (plan) {
    const fresh = buildPlan(structureOf(state), state.furniture)
    const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (value, index) => value === b[index])
    for (const [name, a, b] of [
      ['stanze', plan.rooms, fresh.rooms], ['dove si sta', plan.stand, fresh.stand], ['bordi', plan.passes, fresh.passes],
      ['uscite dei clienti', plan.exits.customers, fresh.exits.customers], ['uscite della squadra', plan.exits.squad, fresh.exits.squad],
      ['uscite di chi porta merce', plan.exits.carriers, fresh.exits.carriers],
    ] as const) if (!same(a, b)) yield { rule: 'ricavato', says: `la pianta è cambiata senza planChanged: ${name}` }
  }
  if (wakes) {
    const list = (queue: typeof wakes) => queue.pending().map(({ at, order, bell }) => `${bell} ${order} a ${at}`).join(', ')
    if (list(wakes) !== list(gather(state))) yield { rule: 'ricavato', says: `in coda c'è [${list(wakes)}], sulle cose [${list(gather(state))}]` }
  }
  for (const [name, slots, things] of [['persone', people, state.people], ['arredi', furniture, state.furniture]] as const) {
    if (slots.size !== things.length || !things.every(({ id }) => slots.has(id))) yield { rule: 'ricavato', says: `${name}: ${things.length}, con un posto ${slots.size}` }
  }
}

/** Ogni id è unico, in ordine e minore del contatore. */
function* idsUnique(state: State): Iterable<Problem> {
  const seen = new Set<number>()
  for (const [name, things] of [['arredi', state.furniture], ['consegne', state.deliveries], ['persone', state.people], ['incarichi', state.tasks], ['avvisi', state.notices]] as const) {
    let last = 0
    for (const { id } of things) {
      if (id <= last || id >= state.nextId || seen.has(id)) yield { rule: 'id', says: `${name}: ${id} dopo ${last}, e il contatore è a ${state.nextId}` }
      seen.add(id)
      last = id
    }
  }
}

/** Lo stato si scrive, si rilegge e dà la stessa impronta (PA-94). */
function* savesAgain(state: State): Iterable<Problem> {
  try {
    const before = fingerprint(state), after = fingerprint(unpack(JSON.parse(JSON.stringify(pack(state)))))
    if (before !== after) yield { rule: 'PA-94', says: `l'impronta era ${before}, rileggendo è ${after}` }
  } catch (error) {
    if (!(error instanceof CannotOpen)) throw error
    yield { rule: 'PA-94', says: error.message }
  }
}

const CHECKS: readonly Check[] = [
  goodsAdd, goodsFit, nothingEmpty, truckGoesOn, promisesKept, growthAdds, moneyAdds, peopleStand, waysOpen, tasksGoOn, linesHold, shopGoesOn, noticesClose, wakesRing, derivedAgain,
  idsUnique, savesAgain,
]
