// «Prezzi» (SC-82): ogni prodotto in vendita, reparto dopo reparto, con quanto costa e quanto si chiede.
import { PRODUCTS, asWritten } from '../../catalog'
import type { PricesPage } from '../../shared/pages/prices'
import { isForSale, tagOf } from '../money/prices'
import type { State } from '../state'

export const prices = (state: State): PricesPage => ({
  page: 'prices', at: state.now,
  items: asWritten(PRODUCTS).filter(({ id }) => isForSale(state, id)).map(({ id, department }) => ({ product: id, group: department, ...tagOf(state, id) })),
})
