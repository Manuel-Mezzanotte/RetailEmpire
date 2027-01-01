// Le partite come le scrive il formato dei salvataggi di adesso, e le misure del catalogo da cui dipendono (docs/tecnica/salvataggi.md, 3).
import { FURNITURE, getGoods, holds, minutes, misfit, PRODUCTS, STRUCTURE, SUPPLIES, TRANSPORT } from '../../../src/catalog'
import { openReady, READY } from '../../../src/ready'
import { advance, applyDev, FORMAT, pack, type State } from '../../../src/rules'
import type { CatalogId } from '../../../src/shared/basics'
import type { Command } from '../../../src/shared/commands'

/** Una partita pronta portata a metà di qualcosa: `order` è ciò che si fa, `until` che cosa deve stare succedendo. */
interface Moment { readonly name: string; readonly from: string; readonly order: (state: State) => readonly Command[]; readonly until: (state: State) => boolean }

const owner = ({ people }: State) => people.find(({ kind }) => kind === 'owner')
const pieceOf = ({ furniture }: State, stage: 'ready' | 'parcel', category?: string) =>
  furniture.find((piece) => piece.state === stage && (!category || FURNITURE.some(({ id, category: its }) => id === piece.model && its === category)))?.id ?? -1
const oneCrateOf = (product: CatalogId): Command =>
  ({ do: 'goods.order', lines: [{ product, crates: 1 }], cost: getGoods(product).crate * getGoods(product).cost + TRANSPORT.order + TRANSPORT.crate })

const MOMENTS: readonly Moment[] = [
  // lo scontrino a metà, e il cliente che paga
  { name: 'serving', from: 'first-line', order: (state) => [{ do: 'owner.work', work: { kind: 'serve', station: pieceOf(state, 'ready', 'checkouts') } }],
    until: ({ people }) => people.some(({ gesture }) => gesture?.kind === 'scan') && people.some(({ gesture }) => gesture?.kind === 'pay') },
  // nessuno serve: la fila è lunga, qualcuno prende la merce, e un ordine pagato è in viaggio
  { name: 'nobody-serves', from: 'first-line', order: () => [oneCrateOf('rice')],
    until: ({ people, lines, deliveries }) => deliveries.length > 0 && lines.some((line) => line.people.length >= 6) && people.some(({ gesture }) => gesture?.kind === 'pick') },
  // il proprietario cammina con un collo in mano, e il camion è fermo allo scarico
  { name: 'storing', from: 'first-delivery', order: () => [{ do: 'owner.work', work: { kind: 'store' } }],
    until: (state) => state.truck.doing !== 'away' && (owner(state)?.goods.length ?? 0) > 0 && owner(state)?.from !== null },
  // lo stesso, con due colli in mano, uno per viaggio (ME-58)
  { name: 'two-crates', from: 'first-delivery', order: () => [{ do: 'owner.work', work: { kind: 'store' } }],
    until: (state) => { const trips = state.tasks.flatMap((task) => task.trips); return trips.length === 2 && trips.every(({ take }) => take.length === 0) && owner(state)?.from !== null } },
  // un arredo montato a metà, e uno ancora in viaggio
  { name: 'building', from: 'first-furniture', order: (state) => [{ do: 'owner.work', work: { kind: 'build', furniture: pieceOf(state, 'parcel') } }],
    until: (state) => owner(state)?.gesture?.kind === 'build' && state.furniture.some(({ state: stage }) => stage === 'ghost') },
  // due prezzi scelti dal giocatore, e il negozio che vende
  { name: 'own-prices', from: 'first-line', order: () => [{ do: 'price.set', product: 'rice', price: 290 }, { do: 'price.set', product: 'fresh-milk', price: 175 }],
    until: ({ people }) => people.some(({ gesture }) => gesture?.kind === 'pick') },
  // la notte dopo una giornata intera: il conto di ieri è chiuso
  { name: 'next-night', from: 'first-line', order: () => [], until: ({ now }) => now >= minutes(27 * 60) },
]
function at({ name, from, order, until }: Moment): State {
  const state = openReady(from), last = state.now + minutes(48 * 60)
  for (const command of order(state)) {
    const reply = applyDev(state, command)
    if (!reply.ok) throw new Error(`«${name}»: «${command.do}» non si può fare: ${JSON.stringify(reply.why)}`)
  }
  while (!until(state)) {
    if (state.now > last) throw new Error(`«${name}»: in due giorni quel momento non arriva mai`)
    advance(state, state.now + 250)
  }
  return state
}

/** `first-day.format-1.json`: il nome dice di quale partita e di quale formato è. Prima le partite pronte, poi i momenti difficili. */
export const frozenGames = (): { readonly file: string; readonly text: string }[] =>
  [...READY.map(({ name }) => ({ name, state: openReady(name) })), ...MOMENTS.map((moment) => ({ name: moment.name, state: at(moment) }))]
    .map(({ name, state }) => ({ file: `${name}.format-${FORMAT}.json`, text: `${JSON.stringify(pack(state))}\n` }))

/** Ciò che del catalogo sta dentro una partita, voce per voce. `holds`: quanti pezzi di ogni prodotto stanno in un ripiano; chi non ci può stare non c'è. */
export interface Measures {
  readonly furniture: Readonly<Record<CatalogId, Readonly<Record<string, unknown>>>>
  readonly crates: Readonly<Record<CatalogId, number>>
  readonly holds: Readonly<Record<CatalogId, Readonly<Record<CatalogId, number>>>>
}
/** Solo ciò che c'è già nel gioco: il resto del catalogo non è ancora in nessuna partita. */
export function measuresNow(): Measures {
  const out = <E extends { readonly phase: number }>(entries: readonly E[]): readonly E[] => entries.filter(({ phase }) => phase === 1)
  const goods = out([...PRODUCTS, ...SUPPLIES]), shelves = out(FURNITURE).filter(({ keeps }) => keeps !== null)
  return {
    furniture: Object.fromEntries([
      ...out(FURNITURE).map(({ id, width, depth, stands, customers, staff, shelves: many, data: { standsOn, mustTouch } }) => [id, { width, depth, stands, customers, staff, shelves: many, standsOn, mustTouch }]),
      ...out(STRUCTURE).map(({ id, width, depth }) => [id, { width, depth }]),
    ]),
    crates: Object.fromEntries(goods.map(({ id, crate }) => [id, crate])),
    holds: Object.fromEntries(shelves.map((model) => [model.id, Object.fromEntries(goods.filter((one) => !misfit(model, one)).map((one) => [one.id, holds(model, one)]))])),
  }
}
export const frozenMeasures = (): { readonly file: string; readonly text: string } =>
  ({ file: `catalog.format-${FORMAT}.json`, text: `${JSON.stringify(measuresNow(), null, 1)}\n` })
