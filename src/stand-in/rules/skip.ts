// Il salto alla prossima apertura nel negozio finto (PA-76…PA-85). Il tempo corre a pezzi, uno per ogni battito del filo, e intanto succede ciò
// che succederebbe aspettando. Alla fine si scrive che cosa è cambiato, per il riepilogo.
import type { Slot, Time } from '../../shared/basics'
import type { FurnitureLook } from '../../shared/frame'
import type { SkippedPage } from '../../shared/pages/skipped'
import { cratesOf, named, type Delivery, type FakeShop, type Piece } from './shop'

export interface Skip {
  readonly from: Time
  readonly until: Time
  /** Com'era il negozio alla partenza: gli arredi, e le consegne che doveva ancora ricevere. */
  readonly states: ReadonlyMap<Slot, FurnitureLook['state']>
  readonly deliveries: readonly Delivery[]
}
/** L'ultimo salto. Che pagina è, e quando si legge, lo aggiunge la pagina. */
export type Skipped = Omit<SkippedPage, 'page' | 'at'>

export const beginSkip = (shop: FakeShop, until: Time): Skip => ({ from: shop.now, until, states: new Map([...shop.pieces.values()].map(({ slot, look }) => [slot, look.state])), deliveries: shop.deliveries })

export function endSkip(shop: FakeShop, { from, until, states, deliveries }: Skip): Skipped {
  const units = new Map<string, number>(), waiting = new Set(shop.deliveries.map(({ order }) => order))
  for (const { goods } of deliveries.filter(({ order }) => !waiting.has(order))) for (const one of goods) units.set(one.product, (units.get(one.product) ?? 0) + one.units)
  // chi prima era in viaggio e adesso no è arrivato; chi non era pronto e adesso lo è, è stato montato
  const changed = (is: (before: FurnitureLook['state'], now: FurnitureLook['state']) => boolean): Piece[] => [...shop.pieces.values()].filter(({ slot, look }) => is(states.get(slot) ?? look.state, look.state))
  return {
    from, to: until, goods: [...units].map(([product, count]) => ({ product, units: count, crates: cratesOf(product, count) })),
    parcels: changed((before, now) => before === 'ghost' && now !== 'ghost').map(named), built: changed((before, now) => before !== 'ready' && now === 'ready').map(named),
    notices: shop.bell.list(false).filter(({ since }) => since >= from),
  }
}
