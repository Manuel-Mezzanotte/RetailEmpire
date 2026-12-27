// Gli stessi testi di ../it/finance.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { finance as italian } from '../it/finance'

const { count, weekday } = format.en
const customerCount = (customers: number): string => plural(customers, '1 customer', `${count(customers)} customers`)

export const finance: typeof italian = {
  words: {
    pages: 'Pages',
    day: ({ day }) => `${weekday(day)} · day ${count(day)}`,
  },
  account: {
    buttons: { goThere: 'Take me there' },
    info: {
      goods: 'What the items sold had cost you. Goods you bought and haven’t sold yet don’t count here.',
    },
    words: {
      title: 'Statement',
      soFar: 'so far',
      before: 'Previous day',
      after: 'Next day',
      income: 'Sales',
      goods: 'Goods sold',
      margin: 'Gross margin',
      bags: 'Bags',
      transport: 'Delivery',
      profit: 'Profit',
      customers: 'Customers',
      receipts: 'Receipts',
      without: 'Left without buying',
      missing: ({ customers }) => `Product missing · ${customerCount(customers)}`,
      price: ({ customers }) => `Price too high · ${customerCount(customers)}`,
      closing: ({ customers }) => `The store was closing · ${customerCount(customers)}`,
    },
  },
  ledger: {
    buttons: {
      showAll: 'Show: everything',
      show: ({ what }) => `Show: ${what}`,
    },
    words: {
      title: 'Ledger',
      nothing: 'No transactions yet.',
      all: 'Everything',
      day: 'Day',
      hour: 'Time',
      what: 'Entry',
      amount: 'Amount',
      after: 'Balance after',
      wholeDay: 'whole day',
    },
    moves: {
      words: { sale: 'Receipt', goods: 'Goods order', furniture: 'Furniture', works: 'Building work', land: 'Land', resale: 'Refund' },
    },
    totals: {
      words: { sale: 'Sales', goods: 'Goods orders', furniture: 'Furniture', works: 'Building work', land: 'Land', resale: 'Refunds' },
    },
  },
  prices: {
    buttons: { advised: 'Back to suggested' },
    words: {
      title: 'Prices',
      product: 'Product',
      cost: 'Cost',
      advised: 'Suggested',
      price: 'Price',
      margin: 'Margin per item',
      priceOf: ({ product }) => `Price: ${nameOf(product).en}`,
      less: ({ product }) => `Lower the price: ${nameOf(product).en}`,
      more: ({ product }) => `Raise the price: ${nameOf(product).en}`,
    },
  },
}
