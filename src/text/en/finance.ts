// Gli stessi testi di ../it/finance.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { format, plural } from '../format'
import type { finance as italian } from '../it/finance'

const { count, weekday } = format.en
const customerCount = (customers: number): string => plural(customers, '1 customer', `${count(customers)} customers`)

export const finance: typeof italian = {
  account: {
    buttons: { goThere: 'Take me there' },
    info: {
      goods: 'What the items sold had cost you. Goods you bought and haven’t sold yet don’t count here.',
    },
    words: {
      title: 'Statement',
      day: ({ day }) => `${weekday(day)} · day ${count(day)}`,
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
}
