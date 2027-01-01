// Gli stessi avvisi di ../it/notices.ts, in inglese.
import { nameOf } from '../../catalog'
import type { Named } from '../../shared/basics'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { Facts } from '../notices'
import type { NoticeTexts } from '../sentences'

const { money, change, count, hour, weekday } = format.en
const name = (furniture: Named): string => furnitureName(furniture, 'en')

function whatToDo(missing: Facts['product.missing']): string {
  switch (missing.then) {
    case 'coming': return missing.who === undefined ? 'You’re already bringing some.' : `${missing.who} is bringing some.`
    case 'restock': return 'There’s some in the back room: restock it.'
    case 'aboard': return 'It’s still on the truck: make room and it comes off.'
    case 'arrives': return `Arrives at ${hour(missing.at)}.`
    case 'order': return 'Order more crates.'
  }
}

function whichBags(bags: Facts['checkout.bags']): string {
  switch (bags.then) {
    case 'coming': return bags.who === undefined ? 'You’re already bringing the bags.' : `${bags.who} is bringing the bags.`
    case 'restock': return 'There are bags in the back room: restock.'
    case 'aboard': return 'The bags are on the truck: make room.'
    case 'arrives': return `New bags arrive at ${hour(bags.at)}.`
    case 'serve': return `Serve where there are still bags: ${name(bags.other)}.`
    case 'makeRoom': return bags.stops === undefined ? 'Make room at the loading dock, then order a crate of bags.' : 'Make room at the loading dock.'
    case 'tooPoor': return `You’re ${money(bags.missing)} short for ${bags.stops === undefined ? 'a crate of bags' : 'bags'}.`
    case 'order': return 'Order a crate of bags.'
  }
}

function whatStops(bags: Facts['checkout.bags']): string {
  if (bags.then === 'serve') return ''
  switch (bags.stops) {
    case undefined: return ''
    case 'customers': return plural(bags.waiting, '1 customer is waiting. ', `${count(bags.waiting)} customers are waiting. `)
    case 'opening': return 'The store can’t open. '
  }
}

function whereTheyAre({ crates, stockroom, dock }: Facts['delivery.arrived']): string {
  const aboard = crates - stockroom - dock
  if (stockroom === crates) return plural(crates, 'It’s in the stockroom.', 'They’re all in the stockroom.')
  if (dock === crates) return plural(crates, 'It’s at the loading dock.', 'They’re all at the loading dock.')
  if (aboard === crates) return plural(crates, 'It’s still on the truck.', 'They’re still on the truck.')
  const [first, ...others] = ([[stockroom, 'in the stockroom'], [dock, 'at the loading dock'], [aboard, 'on the truck']] as const).filter(([some]) => some > 0)
  return `${[`${plural(first[0], '1 is', `${count(first[0])} are`)} ${first[1]}`, ...others.map(([some, where]) => `${count(some)} ${where}`)].join(', ')}.`
}

export const notices: NoticeTexts = {
  'save.failing': { first: 'Your game isn’t being saved', second: 'Keep this page open.' },
  'checkout.unserved': ({ furniture, waiting }) => ({
    first: `${name(furniture)}: nobody is serving`,
    second: plural(waiting, '1 customer is waiting: serve them yourself.', `${count(waiting)} customers are waiting: serve them yourself.`),
  }),
  'checkout.bags': (bags) => ({
    first: `${name(bags.furniture)}: ${bags.units === 0 ? 'out of bags' : plural(bags.units, '1 bag left', `${count(bags.units)} bags left`)}`,
    second: whatStops(bags) + whichBags(bags),
  }),
  'shop.nothingToSell': { first: 'There’s nothing for sale', second: 'Assign a product and bring the goods to the sales floor.' },
  'product.missing': (missing) => ({ first: `${nameOf(missing.product).en}: none on the sales floor`, second: whatToDo(missing) }),
  'stockroom.full': ({ crates }) => ({
    first: plural(crates, 'There’s no room for this product', 'There’s no room for these products'),
    second: plural(crates, '1 crate is at the loading dock: add a rack.', `${count(crates)} crates are at the loading dock: add a rack.`),
  }),
  'truck.holding': ({ crates }) => ({
    first: plural(crates, '1 crate is still on the truck', `${count(crates)} crates are still on the truck`),
    second: plural(crates, 'Make room and it comes off by itself.', 'Make room and they come off by themselves.'),
  }),
  'parcel.arrived': ({ furniture }) => ({ first: 'A package has arrived', second: `${name(furniture)}: ready to assemble.` }),
  'furniture.ready': ({ furniture, then }) => ({
    first: 'A piece of furniture is ready',
    second: name(furniture) + (then === undefined ? '.' : {
      product: ': choose the product.',
      serve: ': you can serve customers from here.',
      store: ': incoming goods can go here.',
    }[then]),
  }),
  'delivery.arrived': (delivery) => ({
    first: plural(delivery.crates, '1 crate arrived', `${count(delivery.crates)} crates arrived`),
    second: whereTheyAre(delivery),
  }),
  'customers.foundNothing': ({ customers, product }) => ({
    first: plural(customers, '1 customer found nothing', `${count(customers)} customers found nothing`),
    second: `Most wanted: ${nameOf(product).en}`,
  }),
  'day.closed': ({ day, money }) => ({ first: `${weekday(day)}’s statement is ready`, second: `${weekday(day)}’s money: ${change(money)}.` }),
  'game.slow': { first: 'Your computer is struggling', second: 'With Low quality the store runs more smoothly.' },
  'game.updated': { first: 'The game has been updated', second: 'Reload whenever you like: your game is saved first.' },
}
