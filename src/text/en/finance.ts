// Gli stessi testi di ../it/finance.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { finance as italian } from '../it/finance'
import { furnitureName } from '../names'

const { count, fullMoney, hour, weekday } = format.en
const customerCount = (customers: number): string => plural(customers, '1 customer', `${count(customers)} customers`)

export const finance: typeof italian = {
  words: {
    pages: 'Pages',
    day: ({ day }) => `${weekday(day)} · day ${count(day)}`,
  },
  account: {
    buttons: { goThere: 'Take me there' },
    info: {
      building: 'Furniture, walls and doors. What you get back when you sell them is taken off here.',
    },
    words: {
      title: 'Statement',
      moneyToday: ({ day }) => `Today’s money, ${weekday(day)}`,
      moneyOf: ({ day }) => `${weekday(day)}’s money, day ${count(day)}`,
      week: 'Your money, day by day',
      today: 'Today',
      shortDay: ({ day }) => weekday(day).slice(0, 3),
      before: 'Previous day',
      after: 'Next day',
      plus: 'plus',
      minus: 'minus',
      equals: 'equals',
      income: 'Sales',
      goods: 'Goods bought',
      building: 'Building',
      transport: 'Delivery',
      totalToday: 'Today’s money',
      totalOf: ({ day }) => `${weekday(day)}’s money`,
      receipts: ({ receipts }) => plural(receipts, 'receipt', 'receipts'),
      without: ({ customers }) => plural(customers, 'customer left empty-handed', 'customers left empty-handed'),
      lostSales: 'Missed sales',
      noLost: 'No missed sales.',
      missing: 'Out of stock',
      price: { o: 'Too expensive', a: 'Too expensive', i: 'Too expensive', e: 'Too expensive' },
      customerCount: ({ customers }) => customerCount(customers),
      closing: ({ customers }) => `The store was closing: ${customerCount(customers)}`,
      lastMissing: ({ product }) => `The last time it was out of stock: ${nameOf(product).en}`,
      lastPrice: ({ product }) => `The last time it cost too much: ${nameOf(product).en}`,
    },
  },
  moment: {
    words: {
      last: ({ at }) => `The last one, at ${hour(at)}`,
      shelf: ({ furniture, place }) => `Empty shelf: ${[furnitureName(furniture, 'en'), place].filter(Boolean).join(', ')}.`,
      noShelf: 'It had no shelf on the sales floor.',
      goods: ({ inStockroom, atDock }) => `In the stockroom ${plural(inStockroom, '1 item', `${count(inStockroom)} items`)}, at the loading dock ${count(atDock)}.`,
      price: ({ price, most }) => `It cost ${fullMoney(price)}: they would have paid up to ${fullMoney(most)}.`,
    },
    owner: {
      words: {
        'owner.idle': 'You weren’t doing anything.',
        'owner.going': 'You were walking to where you had clicked.',
        'owner.build': ({ furniture }) => `You were assembling: ${furnitureName(furniture, 'en')}.`,
        'owner.restock': ({ product }) => `You were restocking: ${nameOf(product).en}.`,
        'owner.takeBack': ({ product }) => `You were taking back: ${nameOf(product).en}.`,
        'owner.putBack': ({ product }) => `You were putting away: ${nameOf(product).en}.`,
        'owner.store': ({ product }) => `You were taking to the stockroom: ${nameOf(product).en}.`,
        'owner.serve': ({ furniture }) => `You were serving: ${furnitureName(furniture, 'en')}.`,
        'owner.finishing': ({ furniture }) => `You were finishing the receipt: ${furnitureName(furniture, 'en')}.`,
      },
    },
  },
  ledger: {
    buttons: {
      showAll: 'Show all',
      show: ({ what }) => `Show: ${what}`,
    },
    words: {
      title: 'Ledger',
      nothing: 'No transactions yet.',
      all: 'Everything',
      gained: 'Money in today',
      spent: 'Money out today',
      difference: 'Difference',
      today: ({ day }) => `Today, ${weekday(day)}`,
      day: ({ day }) => weekday(day),
      receipts: ({ receipts }) => plural(receipts, '1 receipt', `${count(receipts)} receipts`),
      from: ({ at }) => `from ${hour(at)}`,
      left: ({ after }) => `${fullMoney(after)} left`,
      order: 'Order',
      ordered: ({ products, crates }) => `${plural(products, '1 product', `${count(products)} products`)}, ${plural(crates, '1 crate', `${count(crates)} crates`)}`,
      bought: 'you bought it',
      sold: 'you sold it',
      built: 'you built it',
      removed: 'you removed it',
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
      gain: 'you make',
      lose: 'you lose',
      priceOf: ({ product }) => `Price: ${nameOf(product).en}`,
      less: ({ product }) => `Lower the price: ${nameOf(product).en}`,
      more: ({ product }) => `Raise the price: ${nameOf(product).en}`,
      toAdvised: ({ product }) => `Back to suggested: ${nameOf(product).en}`,
    },
  },
}
