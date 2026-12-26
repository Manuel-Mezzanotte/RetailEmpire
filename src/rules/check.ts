// I controlli sempre accesi (docs/tecnica/regole.md, 12). Nelle prove girano dopo ogni comando e a ogni minuto di gioco, in sviluppo a
// ogni minuto. Quelli che guardano regole non ancora costruite si aggiungono con loro. I primi stanno in possible.ts: sono ciò senza cui una
// partita non può andare avanti, e online si guardano quando si apre e quando si salva.
import { LEDGER_DAYS } from '../catalog'
import type { CatalogId } from '../shared/basics'
import { beside } from './beside'
import { inOrder, loadsOf } from './goods/arrivals'
import { everyStack } from './goods/count'
import { reservesOf } from './goods/reserved'
import { capacityOf, contentsOf, keyOf } from './goods/stay'
import { stow } from './goods/stow'
import { COMES, GOES, isAboard, nextArrival } from './goods/truck'
import { isEvent, isOpen, subjectOf } from './notices/notices'
import { buildPlan } from './plan/plan'
import { structureOf } from './plan/structure'
import { POSSIBLE, type Check, type Problem } from './possible'
import { fingerprint } from './saves/canonical'
import { CannotOpen, pack, reread } from './saves/pack'
import { findById, type State } from './state'
import { nextFor, tripFor } from './tasks/jobs'
import { gather } from './time/wakes'

export const check = (state: State): Problem[] => CHECKS.flatMap((one) => [...one(state)])
/** I conti della merce e dei soldi. Nel gioco online sono i soli che si rifanno, a mezzanotte (regole.md, 12). */
export const checkAccounts = (state: State): Problem[] => [goodsAdd, moneyAdds].flatMap((one) => [...one(state)])

/** Per ogni prodotto: comprati = nei sette posti + usciti (ME-02). */
function* goodsAdd(state: State): Iterable<Problem> {
  const held = new Map<CatalogId, number>()
  for (const { product, units } of everyStack(state)) held.set(product, (held.get(product) ?? 0) + units)
  for (const { product, bought, sold, today } of state.history.goods) {
    const now = held.get(product) ?? 0
    held.delete(product)
    if (bought !== now + sold) yield { rule: 'ME-02', says: `${product}: comprati ${bought}, nei sette posti ${now}, usciti ${sold}` }
    if (today < 0 || today > sold) yield { rule: 'ME-09', says: `${product}: usciti oggi ${today}, da sempre ${sold}` }
  }
  if (held.size > 0) yield { rule: 'ME-02', says: `${[...held.keys()].sort((a, b) => (a < b ? -1 : 1)).join(', ')}: ci sono, ma nessuno li ha comprati` }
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
 * sala possono essere di meno: finché nessuno li prende si vendono (ME-51).
 */
function* promisesKept(state: State): Iterable<Problem> {
  const reserves = reservesOf(state)
  for (const { place, product, units, room } of reserves.values()) {
    const there = contentsOf(state, place), most = capacityOf(state, place, product), where = `${place.at} ${keyOf(place)}`
    if (!there || (there.product ?? product) !== product) yield { rule: 'ME-06', says: `${where}: è riservato a ${product}, e c'è ${there ? there.product : 'più niente'}` }
    else if (units > there.units && place.at !== 'onShelf') yield { rule: 'ME-06', says: `${where}: ${units} × ${product} sono riservati, e ce ne sono ${there.units}` }
    else if (there.units + room > most) yield { rule: 'ME-07', says: `${where}: ${there.units} × ${product}, più ${room} che arrivano; ce ne stanno ${most}` }
  }
  for (const { id, goods } of state.people) {
    const trip = state.tasks.find(({ who }) => who === id)?.trip
    for (const { product, place } of [...goods.map(({ product, home }) => ({ product, place: home })), ...(trip ? [...trip.take, ...trip.put].map(({ place }) => ({ product: trip.product, place })) : [])]) {
      const other = place && reserves.get(keyOf(place))?.product
      if (other && other !== product) yield { rule: 'ME-13', says: `${place.at} ${keyOf(place)}: è riservato a ${other} e a ${product}` }
    }
  }
}

/** Gli XP crescono soltanto, il livello parte da 1 e i punti si spendono finché ce ne sono (SV-01, SV-05). */
function* growthAdds({ growth: { xp, level, points } }: State): Iterable<Problem> {
  if (xp < 0 || level < 1 || points < 0) yield { rule: 'SV-01', says: `livello ${level}, con ${xp} XP e ${points} punti` }
}

/** Saldo = capitale iniziale + tutti i movimenti; il conto di ogni giorno = la somma delle sue righe (SO-16, SO-29). */
function* moneyAdds({ money }: State): Iterable<Problem> {
  const all = money.days.flatMap((day) => day.kinds).reduce((sum, { amount }) => sum + amount, money.start)
  if (all !== money.balance) yield { rule: 'SO-29', says: `il saldo è ${money.balance}, i movimenti fanno ${all}` }
  let after: number | null = null
  for (const row of money.rows) {
    if (after !== null && after + row.amount !== row.after) yield { rule: 'SO-29', says: `giorno ${row.day}, ${row.kind}: da ${after}, con ${row.amount}, il saldo non fa ${row.after}` }
    after = row.after
  }
  // dei giorni più vecchi resta solo il conto (SO-29)
  const last = money.days.length - 1
  for (const { day, kinds } of money.days.slice(Math.max(0, last - LEDGER_DAYS))) {
    const rows = money.rows.filter((row) => row.day === day)
    for (const kind of new Set([...kinds, ...rows].map((entry) => entry.kind))) {
      const total = (list: readonly { readonly kind: string; readonly amount: number; readonly profit: number }[]) =>
        list.filter((entry) => entry.kind === kind).reduce((sum, { amount, profit }) => ({ amount: sum.amount + amount, profit: sum.profit + profit }), { amount: 0, profit: 0 })
      const [account, ledger] = [total(kinds), total(rows)]
      if (account.amount !== ledger.amount || account.profit !== ledger.profit) {
        yield { rule: 'SO-34', says: `giorno ${day}, ${kind}: il conto dice ${account.amount} e ${account.profit}, le righe ${ledger.amount} e ${ledger.profit}` }
      }
    }
  }
}

/** Chi ha un incarico lo può ancora fare, con un viaggio che va ancora bene: se la pianta o il lavoro sono cambiati, qualcuno doveva dirglielo. */
function* tripsGoOn(state: State): Iterable<Problem> {
  for (const task of state.tasks) {
    const { id, who, work } = task, person = findById(state.people, who)
    if (!person) continue
    if (tripFor(state, person, task) !== task.trip) yield { rule: 'ME-66', says: `${work.kind}: il viaggio di ${person.kind} ${who} non va più bene, e nessuno gliel'ha detto` }
    else if (nextFor(state, person, task) === null) yield { rule: 'PA-38', says: `${work.kind}: ${person.kind} ${who} non lo può più fare, e l'incarico ${id} è ancora lì` }
  }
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

/** Lo stato si scrive, si rilegge e dà la stessa impronta (PA-94). */
function* savesAgain(state: State): Iterable<Problem> {
  try {
    const before = fingerprint(state), after = fingerprint(reread(JSON.parse(JSON.stringify(pack(state)))))
    if (before !== after) yield { rule: 'PA-94', says: `l'impronta era ${before}, rileggendo è ${after}` }
  } catch (error) {
    if (!(error instanceof CannotOpen)) throw error
    yield { rule: 'PA-94', says: error.message }
  }
}

const CHECKS: readonly Check[] = [
  ...POSSIBLE, goodsAdd, truckGoesOn, promisesKept, growthAdds, moneyAdds, tripsGoOn, noticesClose, derivedAgain, savesAgain,
]
