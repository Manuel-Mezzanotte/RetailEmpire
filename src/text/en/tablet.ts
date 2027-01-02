// Gli stessi testi di ../it/tablet.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { tablet as italian } from '../it/tablet'
import { inside } from '../names'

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
const unitCount = (units: number): string => plural(units, '1 item', `${count(units)} items`)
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
      refrigeration: 'Fridges',
      checkouts: 'Checkouts',
      stockroom: 'Stockroom',
      structures: 'Structure',
      categories: 'Categories',
      search: 'Search for a piece of furniture',
      missing: ({ missing }) => plural(missing / 100, 'you’re short', 'you’re short by'),
      oneLine: 'one line',
      cells: ({ cells }) => plural(cells, '1 cell', `${count(cells)} cells`),
      surfaces: 'Walls and floors',
      tints: ({ tints }) => `${count(tints)} colors`,
      products: ({ products }) => plural(products, 'one product', `up to ${count(products)} products`),
      upTo: ({ units }) => `up to ${unitCount(units)}`,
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
      add: 'Add',
      addMore: 'Add products',
      review: 'Review and pay',
      toCart: 'Go to cart',
      pay: ({ total }) => `Pay ${fullMoney(total)}`,
      accept: 'Keep only these',
      goOrder: 'Order goods',
      restockAll: 'Restock all',
      backTo: ({ advised }) => `Back to ${fullMoney(advised)}`,
      goods: 'Products',
      racks: 'Racks',
      fill: 'Add a product',
      choose: 'Choose what goes here',
      leaveFree: 'Leave it free',
      orderUnits: ({ units }) => `Order ${count(units)}`,
      assignModule: 'Assign a module',
      assign: 'Assign',
      putHere: 'Put it here',
    },
    info: {
      modules: 'Products without a module take turns using the free ones. Leave about half of them free.',
      room: 'Goods on their way count as already here.',
    },
    words: {
      pages: 'Pages',
      groups: 'Departments',
      supplies: 'Supplies',
      search: 'Search for a product',
      have: ({ crate, have }) => `${unitCount(crate)}, you have ${count(have)}`,
      units: ({ units }) => unitCount(units),
      first: ({ product }) => `Add ${nameOf(product).en}`,
      less: ({ product }) => `One crate less: ${nameOf(product).en}`,
      more: ({ product }) => `One crate more: ${nameOf(product).en}`,
      crates: ({ crates }) => crateCount(crates),
      cart: 'Cart',
      emptyCart: 'Your cart is empty.',
      inCart: ({ products, crates }) => `${plural(products, '1 product', `${count(products)} products`)}, ${crateCount(crates)}`,
      withTransport: 'delivery included',
      receipt: 'Order receipt',
      line: ({ product, crates }) => `${count(crates)} × ${nameOf(product).en}`,
      products: ({ products }) => plural(products, '1 product', `${count(products)} products`),
      transport: 'Delivery',
      total: 'Total',
      after: 'Left afterwards',
      arrives: ({ at, now }) => `Arrives ${when(at, now)}`,
      arrivesPart: ({ crates, at, now }) => `${crateCount(crates)} ${when(at, now)}`,
      goes: ({ stockroom, dock }) => {
        if (dock === 0) return `${crateCount(stockroom)}, to the stockroom`
        if (stockroom === 0) return `${crateCount(dock)}, to the loading dock`
        return `${count(stockroom)} to the stockroom, ${count(dock)} to the loading dock`
      },
      goesPart: ({ crates, fit }) => `${crateCount(crates)}, ${plural(fit, '1 fits', `${count(fit)} fit`)}`,
      fits: 'A smaller order fits:',
      lacking: ({ product, category }) => `${nameOf(product).en}: you need ${LACKING[category] ?? 'the right furniture'}`,
      lackingMany: ({ products, category }) => `You need ${LACKING[category] ?? 'the right furniture'} for ${count(products)} products`,
      withoutBags: 'Paper bags: you can’t open without them',
      shortCheckout: ({ after }) => `You’ll have ${money(after)} left: not enough for a checkout`,
      shortGoods: ({ after }) => `You’ll have ${money(after)} left: not enough for your first goods`,
      shortBags: ({ after }) => `You’ll have ${money(after)} left: not enough for paper bags`,
      noOrders: 'No orders on their way.',
      arrivesAt: ({ at, now }) => [otherDay(at, now), hour(at)].filter(Boolean).join(' '),
      arrivesIn: ({ left }) => `in ${duration(left)}`,
      noGoods: 'Goods that aren’t on the sales floor will be here.',
      room: 'Free space',
      roomLeft: ({ free, space }) => `${percent(Math.floor((free * 100) / space) * 10)} free`,
      view: 'What’s shown',
      noRacks: 'There’s no rack in the back room yet: goods stay at the loading dock.',
      stock: 'stockroom',
      dock: 'dock',
      coming: 'on its way',
      whatGoes: 'What goes here?',
      filled: ({ units, holds }) => `${count(units)} of ${count(holds)}`,
      only: 'Only this',
      onlyLater: ({ product }) => `Then only ${nameOf(product).en}`,
      youHave: ({ units }) => `you have ${count(units)}`,
      closePick: 'Close the list',
      upTo: ({ units }) => `up to ${count(units)}`,
      where: 'Where the goods are',
      inStockroom: 'in the stockroom',
      atDock: 'at the dock',
      arriving: ({ units, arrives, now }) =>
        arrives > now ? `${plural(units, '1 arrives', `${count(units)} arrive`)} ${when(arrives, now)}` : plural(units, '1 is waiting for room on the truck', `${count(units)} are waiting for room on the truck`),
      waiting: 'Waiting for room',
      displayed: 'on the shelves',
      atCheckouts: 'at the checkouts',
      carried: ({ units }) => `${count(units)} in hand`,
      withCustomers: ({ units }) => `${count(units)} with customers`,
      soldToday: ({ units }) => plural(units, 'item sold today', 'items sold today'),
      soldInWeek: ({ units }) => plural(units, 'item sold in the last 7 days', 'items sold in the last 7 days'),
      cost: 'Cost',
      advised: 'Suggested',
      isAdvised: 'It’s already the suggested price',
      earn: 'you earn',
      lose: 'you lose',
      shelves: 'Its shelves',
      checkouts: 'The checkouts',
      noShelf: 'It has no shelf on the sales floor.',
      noCheckout: 'There’s no checkout yet.',
      oldShelf: 'no longer restocked',
      toReorder: 'Time to reorder',
      stored: 'In the stockroom',
      minimumOf: ({ min }) => `minimum ${count(min)}`,
      reorderCount: ({ products }) => `${plural(products, '1 product', `${count(products)} products`)} to reorder`,
      freeModules: ({ modules }) => (modules === 0 ? 'No free modules' : plural(modules, '1 free module', `${count(modules)} free modules`)),
      reserve: 'Stock',
      outOf: ({ space }) => `of ${count(space)}`,
      minimum: 'Minimum',
      maximum: 'Maximum',
      lessMinimum: 'Lower the minimum',
      moreMinimum: 'Raise the minimum',
      lessMaximum: 'Lower the maximum',
      moreMaximum: 'Raise the maximum',
      noModule: 'No module',
      noPlaceFor: ({ product }) => `There’s no free module for the ${inside(product)}.`,
      whereToPut: ({ product }) => `Where do we put the ${inside(product)}?`,
      fitHere: ({ units }) => plural(units, '1 fits', `${count(units)} fit`),
    },
  },
}
