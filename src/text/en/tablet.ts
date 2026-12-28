// Gli stessi testi di ../it/tablet.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { tablet as italian } from '../it/tablet'

const { count, fullMoney, money, hour, weekday, duration, percent } = format.en
const DAY = 1_440_000
const otherDay = (at: number, now: number): string | null => {
  const [then, today] = [at, now].map((time) => Math.floor(time / DAY) + 1)
  return then === today ? null : weekday(then)
}
const when = (at: number, now: number): string => {
  const day = otherDay(at, now)
  return `${day ? `on ${day} ` : ''}at ${hour(at)}`
}
const crateCount = (crates: number): string => plural(crates, '1 crate', `${count(crates)} crates`)
const LACKING: Readonly<Record<string, string>> = { shelving: 'a shelving unit', refrigeration: 'a fridge', checkouts: 'a checkout' }

export const tablet: typeof italian = {
  buttons: { addRack: 'Add a rack' },
  words: {
    nothing: 'Nothing here has that name.',
  },
  build: {
    buttons: { buy: 'Buy', place: 'Place' },
    words: {
      all: 'All',
      shelving: 'Shelves',
      refrigeration: 'Refrigeration',
      checkouts: 'Checkouts',
      stockroom: 'Stockroom',
      structures: 'Structure',
      categories: 'Categories',
      search: 'Search for a piece of furniture',
      items: ({ items }) => plural(items, '1 item', `${count(items)} items`),
      cells: ({ cells }) => plural(cells, '1 cell', `${count(cells)} cells`),
      surfaces: 'Walls and floors',
      tints: ({ tints }) => `${count(tints)} colors`,
      products: ({ products }) => plural(products, 'one product', `up to ${count(products)} products`),
      shelf: ({ product, units }) => `1 shelf · ${nameOf(product).en} ${count(units)}`,
      shelves: ({ shelves, product, units }) => `${count(shelves)} shelves · ${nameOf(product).en} ${count(units)} each`,
      modules: ({ shelves, product, units }) => `${count(shelves)} modules · ${nameOf(product).en} ${count(units)} each`,
      bags: ({ units }) => plural(units, '1 bag', `${count(units)} bags`),
    },
  },
  products: {
    buttons: {
      order: 'Order',
      stockroom: 'Stockroom',
      sent: 'Orders sent',
      add: '+1 crate',
      less: '−1',
      more: '+1',
      review: 'Review and pay',
      pay: ({ total }) => `Pay ${fullMoney(total)}`,
      accept: 'Keep only these',
      goOrder: 'Order goods',
      restockAll: 'Restock all',
      goods: 'Products',
      racks: 'Racks',
    },
    info: {
      crateCost: 'The price is for the whole crate, not for one item.',
      room: 'Goods on their way count as already here.',
    },
    words: {
      pages: 'Pages',
      groups: 'Departments',
      supplies: 'Supplies',
      search: 'Search for a product',
      crateCost: 'Crate price',
      have: ({ crate, have, coming }) => `${count(crate)} items, you have ${count(have)}${coming > 0 ? ` +${count(coming)}` : ''}`,
      crates: ({ crates }) => crateCount(crates),
      cart: 'Cart',
      inCart: ({ crates, goods }) => `Cart: ${crateCount(crates)} · ${fullMoney(goods)}`,
      emptyCart: 'Your cart is empty.',
      units: ({ units }) => plural(units, '1 item', `${count(units)} items`),
      less: ({ product }) => `−1 crate: ${nameOf(product).en}`,
      more: ({ product }) => `+1 crate: ${nameOf(product).en}`,
      goods: ({ crates, units }) => `Goods: ${crateCount(crates)}, ${plural(units, '1 item', `${count(units)} items`)}`,
      transport: 'Delivery',
      total: 'Total',
      after: 'Left afterwards',
      arrives: ({ crates, at, now }) => `${plural(crates, '1 crate arrives', `${count(crates)} crates arrive`)} ${when(at, now)}`,
      goes: ({ stockroom, dock }) => {
        if (dock === 0) return plural(stockroom, 'It goes to the stockroom', 'They all go to the stockroom')
        if (stockroom === 0) return plural(dock, 'It goes to the loading dock', 'They all go to the loading dock')
        return `${count(stockroom)} to the stockroom, ${count(dock)} to the loading dock`
      },
      fits: 'A smaller order that fits:',
      line: ({ product, crates }) => `${nameOf(product).en} · ${crateCount(crates)}`,
      lacking: ({ product, category }) => `${nameOf(product).en}: you need ${LACKING[category] ?? 'the right furniture'}`,
      withoutBags: 'Paper bags: you can’t open without them',
      shortCheckout: ({ after }) => `You’ll have ${money(after)} left: not enough for a checkout`,
      shortGoods: ({ after }) => `You’ll have ${money(after)} left: not enough for your first goods`,
      shortBags: ({ after }) => `You’ll have ${money(after)} left: not enough for paper bags`,
      noOrders: 'No orders on their way.',
      goodsComing: 'What’s coming',
      arrival: 'Arrives',
      left: 'Time left',
      arrivesAt: ({ at, now }) => [otherDay(at, now), hour(at)].filter(Boolean).join(' '),
      timeLeft: ({ left }) => (left === 0 ? 'Waiting for room on the truck' : duration(left)),
      noGoods: 'Goods that aren’t on the sales floor will be here.',
      room: 'Free space',
      roomLeft: ({ free, space }) => `Free space: ${percent(Math.floor((free * 100) / space) * 10)}`,
      view: 'What’s shown',
      noRacks: 'There’s no rack in the back room yet: goods stay at the loading dock.',
      product: 'Product',
      inStockroom: 'In the stockroom',
      atDock: 'At the loading dock',
      coming: 'On its way',
      where: 'Where the goods are',
      arriving: ({ units, arrives, now }) =>
        arrives > now ? `${plural(units, '1 arrives', `${count(units)} arrive`)} ${when(arrives, now)}` : plural(units, '1 is waiting for room on the truck', `${count(units)} are waiting for room on the truck`),
      displayed: 'On the shelves',
      atCheckouts: 'At the checkouts',
      carried: 'In hand',
      withCustomers: 'With customers',
      soldToday: 'Sold today',
      soldInWeek: 'Sold in the last seven days',
      shelves: 'Its shelves',
      checkouts: 'The checkouts',
      noShelf: 'It has no shelf on the sales floor.',
      noCheckout: 'There’s no checkout yet.',
      oldShelf: 'no longer restocked',
    },
  },
}
