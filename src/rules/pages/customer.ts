// La scheda di un cliente (SC-65, CL-129), con `of` = il suo id: il suo inventario, e la visita com'è adesso. `null` quando è uscito dal lotto.
import { MINUTE, THOUGHTS } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { whoIs } from '../../shared/names'
import type { GoTo } from '../../shared/notices'
import type { PageRequest } from '../../shared/pages'
import type { CustomerPage, Doing, ListItem, Visit, Why } from '../../shared/pages/customer'
import type { Thought } from '../../shared/visitors'
import { wentForNothing } from '../customers/browse'
import { worstOf } from '../customers/cause'
import { homeOf } from '../customers/neighbourhood'
import { walksOutOver } from '../customers/similar'
import { isBought } from '../customers/wants'
import { cashierOf } from '../checkout/serve'
import { toCause, toGoods } from '../notices/shown'
import { findById, type PersonState, type State, type VisitState } from '../state'
import { personLook } from '../view/looks'

export function customer(state: State, { of }: PageRequest): CustomerPage | null {
  const person = typeof of === 'number' ? findById(state.people, of) : undefined
  if (!person?.visit) return null
  const goods = person.visit.taken.map(({ product, units, price }) => ({ product, units, cost: units * price })), visit = visitNow(state, person, person.visit)
  return { page: 'customer', at: state.now, id: person.id, look: person.look, person: personLook(state, person), goods, total: goods.reduce((sum, { cost }) => sum + cost, 0), ...(visit && { visit }) }
}

/** Quando ha smesso di cercare. */
const ENDED: readonly Doing['is'][] = ['toCheckout', 'inLine', 'paying', 'leaving', 'left']
/** La sua visita. Un passante entrato prima della fase 2 non è di nessun gruppo (CL-12): di lui si legge solo l'inventario. */
function visitNow(state: State, person: PersonState, visit: VisitState): Visit | null {
  const { group, party, list, taken, impulse } = visit
  if (!party) return null
  // chi va alla cassa o se ne va non cerca più niente: ciò che gli resta non è «da prendere»
  const doing = doingNow(state, person, visit), open = ENDED.includes(doing.is) ? 'notTaken' : 'toTake'
  const items = list.map(({ product: sought, units, went }): ListItem => {
    // di un simile si legge quello che ha preso (CL-52)
    const product = visit.swaps.find((swap) => swap.product === sought)?.instead ?? sought
    return { product, units, went: went ?? open, ...gotOf(product, units, taken) }
  })
  const extra = impulse && { product: impulse, units: 1, went: isBought(visit, impulse) ? 'taken' : open, ...gotOf(impulse, 1, taken), extra: true } as const
  return {
    ...whoIs(state.seed, group), profile: homeOf(group).profile, regular: false, companions: party.people - 1, travel: party.travel,
    visits: (findById(state.groups, group)?.visits ?? 0) + 1,
    // finché nessuno le conta la barra non c'è
    satisfaction: null, patience: null, thoughts: visit.thoughts.slice(0 - THOUGHTS.shown).reverse().map(({ at, thought }) => ({ at, thought, goTo: wayFrom(state, visit, thought) })),
    budget: party.budget, carrier: party.carrier, doing,
    found: items.filter(({ went }) => went === 'taken' || went === 'similar').length, wanted: items.length, list: extra ? [...items, extra] : items,
  }
}
/** Dove porta un pensiero (CL-131): chi non trova un articolo al suo ripiano, o alla sua scheda; chi lo trova caro al suo prezzo. Gli altri non portano da nessuna parte. */
function wayFrom(state: State, { list }: VisitState, thought: Thought): GoTo {
  switch (thought.is) {
    case 'notFound': return toCause(state, { cause: 'missing', product: thought.product })
    case 'tooDear': return toCause(state, { cause: 'price', product: thought.product })
    // il primo della lista è da ordinare, come nella causa (CL-98)
    case 'nothingSold': return toGoods(list[0].product)
    default: return {}
  }
}
/** I pezzi che ne ha preso: quanto gli costano, al prezzo che ha visto (CL-64), e quanti sono, se sul ripiano ce n'erano meno di quanti ne voleva (CL-63). */
function gotOf(product: CatalogId, wanted: number, taken: VisitState['taken']): Pick<ListItem, 'took' | 'cost'> {
  const mine = taken.filter((one) => one.product === product), took = mine.reduce((sum, { units }) => sum + units, 0)
  if (took === 0) return { cost: null }
  return { ...(took < wanted && { took }), cost: mine.reduce((sum, { units, price }) => sum + units * price, 0) }
}

function doingNow(state: State, person: PersonState, visit: VisitState): Doing {
  if (visit.leaving) return { is: 'leaving', why: whyOf(state, visit) }
  // la sua spesa passa già sulla cassa, o la sta pagando
  if (person.gesture?.kind === 'pay' || cashierOf(state, person)) return { is: 'paying' }
  const line = state.lines.find(({ people, coming }) => coming.includes(person.id) || people.some(({ who }) => who === person.id)), waits = line?.people.find(({ who }) => who === person.id)
  if (waits) return { is: 'inLine', minutes: Math.floor((state.now - waits.since) / MINUTE) }
  const toCheckout = { is: 'toCheckout', full: visit.list.some(({ went }) => went === 'noRoom') } as const
  if (line) return toCheckout
  if (visit.party?.entered === null) return { is: 'coming' }
  if (visit.browse && !visit.aim) return { is: 'browsing' }
  const product = visit.aim?.product ?? visit.list.find(({ went }) => went === null)?.product
  return product ? { is: 'seeking', product } : toCheckout
}
/** Perché esce senza comprare (CL-97). `null` se ha pagato, e per chi non aveva finito la lista: lo ha mandato via la chiusura (PA-70), e non è una rinuncia. */
function whyOf(state: State, visit: VisitState): Why | null {
  const isCutShort = visit.list.some(({ went }) => went === null) && !walksOutOver(state, visit)
  const worst = visit.taken.length > 0 || isCutShort ? undefined : worstOf(state, visit)
  if (!worst) return null
  // non vendi niente di ciò che cercava: il più in alto è da ordinare (CL-98)
  if (wentForNothing(visit)) return { cause: 'nothingSold', product: worst.product, goTo: toGoods(worst.product) }
  const cause = worst.went === 'missing' ? 'missing' : 'price', { product } = worst
  return { cause, product, goTo: toCause(state, { cause, product }) }
}
