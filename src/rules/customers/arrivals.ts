// Chi arriva, e quando (CL-13…18, CL-39, CL-146; docs/tecnica/regole.md, 10). C'è una sveglia sola, quella del prossimo cliente, e suona solo a
// negozio aperto: chi vorrebbe venire quando è chiuso non esce di casa.
import { COMES_ANYWAY, FIRST_DAYS, HALF_HOUR, NEW_SHOP, PRODUCTS, PROVISIONAL_ATTRACTION, WARDROBE, getFurniture, getProduct } from '../../catalog'
import type { CatalogId, Facing, Time } from '../../shared/basics'
import { STREAM, pick } from '../../shared/dice'
import { beside } from '../beside'
import { goToCheckout, isAtCheckout } from '../checkout/line'
import { isStorage } from '../goods/storage'
import { canBuy, isAsked, isOver, leftovers } from '../growth/open'
import { priceOf } from '../money/prices'
import { accepts, type Visit } from '../money/accept'
import { sentAway } from '../money/days'
import { enter } from '../people/people'
import { planOf, roomUse } from '../plan/plan'
import { wayInTo } from '../plan/street'
import { findById, type PhotoState, type State } from '../state'
import { leaveGesture } from '../tasks/gestures'
import { dayOf } from '../time/clock'
import { setWake } from '../time/wakes'
import { chooseCarrier } from './lend'
import { lookOf, peopleOf } from './neighbourhood'
import { basketOf, goHome } from './visit'
import { budgetOf, isWorthIt, listOf, wishesOf, type Wish } from './wishes'

/**
 * Chi quel giorno uscirebbe di casa, se trova aperto: vorrebbe venire (CL-15), e per come vede il negozio ne vale la pena (CL-18). Sono
 * sempre gli stessi: il conto, che passa da tutto il quartiere, si fa una volta al giorno. 💡 Che il negozio sia nuovo si guarda oggi anche per
 * chi è stato rimandato da ieri: di un giorno in cui non ha aperto non si può dire (CL-146).
 */
export function comersOf(state: State, day: number): readonly Wish[] {
  const { comers } = beside(state), isNew = state.visits.openDays < NEW_SHOP.days, known = comers.find((one) => one.day === day && one.isNew === isNew)
  if (known) return known.wishes
  const wishes = wishesOf(state.seed, day, isNew).filter(({ group }) => isWorthIt(state.seed, { group, day }, PROVISIONAL_ATTRACTION))
  // oggi, e ieri per chi è stato rimandato: di più non servono
  comers.splice(0, comers.length, ...comers.slice(-1), { day, isNew, wishes })
  return wishes
}

/**
 * Il negozio apre. La prima volta del giorno si fa la fotografia, e chi ha appena trovato chiuso viene nella prima mezz'ora (CL-17).
 * `closedSince`: da quando era chiuso. Chi voleva venire prima è già stato rimandato una volta, o era già entrato.
 */
export function opened(state: State, closedSince: Time): void {
  const { visits, now, seed } = state, today = dayOf(now), from = Math.max(now - HALF_HOUR, closedSince)
  visits.photo ??= photograph(state)
  // chi è stato rimandato a un minuto in cui era di nuovo chiuso è rimasto a casa
  const late = visits.late.filter(({ at }) => at >= now)
  for (const day of today > 1 ? [today - 1, today] : [today]) for (const { group, at } of comersOf(state, day)) {
    if (at >= from && at < now && !(day === today && visits.inside.includes(group))) late.push({ group, day, at: now + pick(HALF_HOUR, seed, STREAM.firstHalfHour, group, day) })
  }
  visits.late = late
  waitForNext(state, now)
}

/**
 * Comincia a chiudere (PA-68…70): non parte più nessuno. Chi non ha preso niente se ne va, e chi ha già qualcosa va a pagare. Chi è già
 * alla cassa ci resta. Chi era ancora in strada non conta fra chi è venuto (CL-134).
 */
export function closing(state: State): void {
  state.visits.wake = null
  const plan = planOf(state)
  for (const person of state.people) if (person.visit && !person.visit.leaving && !isAtCheckout(state, person)) {
    leaveGesture(state, person)
    person.visit.aim = null
    if (basketOf(person).length > 0) goToCheckout(state, person)
    else {
      if (roomUse(plan, person.cell) !== 'outside') sentAway(state)
      goHome(state, person)
    }
  }
}

/** Comincia un giorno nuovo. Chi è ancora nel lotto oggi non si sorteggia (CL-13); se è aperto, la fotografia si fa adesso (CL-39). */
export function newDay(state: State): void {
  const { visits } = state, isOpen = state.shop.state === 'open'
  if (visits.photo) visits.openDays++
  visits.inside = state.people.flatMap(({ visit }) => (visit?.party ? [visit.group] : []))
  visits.photo = isOpen ? photograph(state) : null
  if (isOpen) waitForNext(state, state.now)
}

/** Suona la sveglia: esce di casa chi voleva venire adesso, poi chi era stato rimandato a adesso. */
export function visitorsArrive(state: State): void {
  const { visits, now } = state, day = dayOf(now)
  for (const { group, at } of comersOf(state, day)) if (at === now && !visits.inside.includes(group)) setOff(state, { group, day })
  const due = visits.late.filter(({ at }) => at === now)
  visits.late = visits.late.filter(({ at }) => at !== now)
  for (const { group, day: its } of due) setOff(state, { group, day: its })
  waitForNext(state, now + 1)
}

/** A che istante arriva il prossimo, da `from` compreso; `null` se per quel giorno non viene più nessuno: al resto pensa la mezzanotte. */
export function nextArrival(state: State, from: Time): Time | null {
  const times = [...comersOf(state, dayOf(from)), ...state.visits.late].map(({ at }) => at).filter((at) => at >= from)
  return times.length > 0 ? times.reduce((soonest, at) => Math.min(soonest, at)) : null
}
function waitForNext(state: State, from: Time): void {
  const next = nextArrival(state, from)
  if (next === null) state.visits.wake = null
  else setWake(state, 'visits', state.visits, next)
}

/**
 * Che cosa i clienti chiedono, e che cosa ha adesso un ripiano in sala, anche vuoto (CL-38, CL-39). La merce rimasta non ha una famiglia
 * aperta: la chiedono finché ce n'è e ha un ripiano (decisione 83).
 */
function photograph(state: State): PhotoState {
  const labels = new Set<CatalogId | null>(), left = leftovers(state)
  for (const { model, state: stage, shelves } of state.furniture) if (stage === 'ready' && !isStorage(getFurniture(model))) for (const { label } of shelves) labels.add(label)
  const asked = PRODUCTS.filter(({ id, node }) => (canBuy(state, id) ? isAsked(state, node) : left.has(id) && labels.has(id))).map(({ id }) => id)
  return { asked, shown: asked.filter((product) => labels.has(product)) }
}

/** Chi arriva dalla strada guarda verso il negozio. */
const TO_THE_SHOP: Facing = 0

/**
 * Esce di casa solo se gli serve qualcosa (CL-39…46), e se ne prenderebbe almeno una ai prezzi di oggi o a quelli consigliati: chi trova tutto più
 * caro viene, e se ne va per il prezzo. 💡 Questo viene dai passanti (CL-12), e resta finché quanto si accetta di pagare è il loro. Chi è ancora nel
 * lotto, perché ieri aveva trovato chiuso, non torna prima di essere uscito. 💡 La fotografia di un giorno in cui nessuna famiglia aveva ancora
 * avuto un ripiano si rifà: chi assegna il primo scaffale a negozio aperto vede entrare qualcuno. La merce rimasta che intanto è finita si
 * toglie dalla lista già scritta, e non dalla fotografia: così gli altri articoli, e gli altri clienti, restano quelli.
 */
function setOff(state: State, visit: Visit): void {
  const { visits, seed, now, people } = state, { group, day } = visit
  if (people.some((person) => person.visit?.party && person.visit.group === group)) return
  if (!visits.photo || visits.photo.asked.length === 0) visits.photo = photograph(state)
  const known = findById(state.groups, group), today = { isNew: visits.openDays < FIRST_DAYS, knows: known !== undefined && known.last >= dayOf(now) - COMES_ANYWAY.remembers }
  const list = listOf(seed, visit, visits.photo, today).filter(({ product }) => !isOver(state, product))
  if (!list.some(({ product }) => accepts(state, visit, product, Math.min(priceOf(state, product), getProduct(product).price)))) return
  const person = enter(state, {
    kind: 'customer', look: lookOf(seed, group), wardrobe: known?.wardrobe ?? WARDROBE, cell: wayInTo(planOf(state)), facing: TO_THE_SHOP,
    visit: {
      group, day, list: list.map((article) => ({ ...article, went: null })), taken: [], aim: null, moment: null, leaving: false,
      // finché non ci sono le automobili vengono tutti a piedi (docs/fasi/fase-2.md, 6), e si entra a mani vuote
      party: { people: peopleOf(seed, visit), travel: 'foot', budget: budgetOf(seed, visit, list), carrier: 'hand', errand: null, came: now, entered: null, paid: null },
    },
  })
  chooseCarrier(state, person)
  setWake(state, 'person', person, now)
}
