// Gli stessi testi di ../it/tablet.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { tablet as italian } from '../it/tablet'

const { count } = format.en

export const tablet: typeof italian = {
  build: {
    buttons: { buy: 'Buy' },
    words: {
      all: 'All',
      shelving: 'Shelves',
      refrigeration: 'Refrigeration',
      checkouts: 'Checkouts',
      stockroom: 'Stockroom',
      categories: 'Categories',
      search: 'Search for a piece of furniture',
      items: ({ items }) => plural(items, '1 item', `${count(items)} items`),
      nothing: 'Nothing here has that name.',
      shelf: ({ product, units }) => `1 shelf · ${nameOf(product).en} ${count(units)}`,
      shelves: ({ shelves, product, units }) => `${count(shelves)} shelves · ${nameOf(product).en} ${count(units)} each`,
      modules: ({ shelves, product, units }) => `${count(shelves)} modules · ${nameOf(product).en} ${count(units)} each`,
      bags: ({ units }) => plural(units, '1 bag', `${count(units)} bags`),
    },
  },
}
