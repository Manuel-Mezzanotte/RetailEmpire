// Gli stessi testi di ../it/cards.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { Beyond } from '../../shared/pages/wall'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import type { cards as italian, ShelfPlace } from '../it/cards'
import { furnitureName } from '../names'
import { sayReason } from '../reasons'

const { money, fullMoney, count, duration, hour, percent, weekday } = format.en
interface Change { readonly at: Time; readonly today: boolean }
const opens = ({ at, today }: Change): string => `${today ? '' : `${weekday(dayOf(at))} `}at ${hour(at)}`
function closes({ at, today }: Change): string {
  if (dayOf(at) === dayOf(at - 1)) return today ? hour(at) : `${weekday(dayOf(at))} at ${hour(at)}`
  return today ? 'midnight' : `midnight on ${weekday(dayOf(at - 1))}`
}
const closed = (closing: boolean): string => (closing ? 'Closing' : 'Closed')

const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const SIDES = { left: 'on the left', right: 'on the right', front: 'at the front', back: 'at the back' }
function placeOf({ isModule, row, side, door }: ShelfPlace): string {
  const thing = isModule ? 'module' : 'shelf', where = side ? SIDES[side] : ''
  const place = row ? `${NTH[row - 1]} ${thing} ${where}`.trim() : side === 'left' || side === 'right' ? `${thing} ${where}` : where
  return [place, door ? `door ${count(door)}` : ''].filter(Boolean).join(', ')
}

const BEYOND: Record<Beyond, string> = { sales: 'the sales floor', back: 'the stockroom', dock: 'the loading dock', outside: 'the outside' }

export const cards: typeof italian = {
  thing: {
    buttons: {
      build: 'Assemble',
      restock: 'Restock',
      assign: 'Add a product',
      change: 'Change product',
      takeBack: 'Take back to stockroom',
      changeShort: 'Change',
      takeBackShort: 'Take back',
      move: 'Move',
      sell: 'Sell',
    },
    words: {
      building: 'You’re already assembling it.',
      bringing: 'You’re already restocking it.',
      paid: ({ paid }) => `You paid ${money(paid)}`,
      inStockroom: 'in the stockroom',
      atDock: ({ units }) => `${count(units)} at the dock`,
    },
  },
  shelves: {
    buttons: {
      all: 'All',
      leftDoor: 'Left door',
      rightDoor: 'Right door',
    },
    words: {
      which: 'Which shelves',
      doors: 'Doors',
      front: 'Front',
      back: 'Back',
      door: ({ door }) => `Door ${count(door)}`,
      allShelves: 'All shelves',
      allModules: 'All modules',
      noProduct: 'No product',
      finished: 'None left on the sales floor',
      then: ({ product }) => `then ${nameOf(product).en}`,
      thenNothing: 'then nothing',
      only: 'Only this',
      onlyLater: ({ product }) => `Then only ${nameOf(product).en}`,
      outOf: ({ holds }) => `of ${count(holds)}`,
      place: placeOf,
      several: ({ shelves }) => plural(shelves, '1 shelf chosen', `${count(shelves)} shelves chosen`),
      chosen: ({ product, ...place }) => [product ? nameOf(product).en : 'No product', placeOf(place)].filter(Boolean).join(', '),
    },
  },
  assign: {
    words: {
      question: 'What goes here?',
      upTo: ({ holds }) => `up to ${count(holds)}`,
      waiting: ({ units, arriving }) => (!units ? `${count(arriving)} on the way` : `you have ${count(units)}${arriving ? `, ${count(arriving)} more on the way` : ''}`),
      have: ({ units }) => `you have ${count(units)}`,
      unfit: 'Not suitable here',
      goes: { cold: 'needs a fridge', frozen: 'needs a freezer', bin: 'goes in a bin', shelf: 'goes on a shelf', notCold: 'not in a fridge', notFrozen: 'not in a freezer', tooBig: 'doesn’t fit', elsewhere: 'goes elsewhere' },
    },
  },
  wall: {
    buttons: { paint: 'Paint', move: 'Move, free', remove: 'Demolish' },
    words: {
      entrance: 'Entrance',
      loading: 'Loading door',
      wide: ({ cells }) => `${plural(cells, '1 cell', `${count(cells)} cells`)} wide`,
      wideHer: ({ cells }) => `${plural(cells, '1 cell', `${count(cells)} cells`)} wide`,
      customers: 'Customers come in here',
      goods: 'Goods come in here',
      between: ({ sides: [here, there] }) => (here === there ? `On both sides: ${BEYOND[here]}` : `Between ${BEYOND[here]} and ${BEYOND[there]}`),
      swap: 'Swap it for',
      wall: 'Wall',
      window: 'Window',
      largeWindow: 'Large window',
      glass: 'Storefront window',
      free: 'free',
      refund: ({ back }) => `you get back ${money(back)}`,
      removing: ({ back }) => (back === 0 ? 'Take it out and you get nothing back' : `Take it out and you get back ${money(back)}`),
      question: 'Demolish this piece?',
    },
  },
  sign: {
    buttons: { done: 'Done' },
    words: { name: 'Store sign', shop: 'Store name', main: 'Main color', second: 'Second color', taken: 'already used in the other row' },
  },
  sale: {
    buttons: { sellFor: ({ value }) => `Sell for ${fullMoney(value)}` },
    words: {
      question: 'Sell this item?',
      back: 'You get back',
      nothing: 'You get nothing back: it was already here.',
      lastCheckout: 'It’s your only checkout: without it, you can’t sell anything.',
      lastShelf: 'It’s the only place your products are on display: without it, you can’t sell anything.',
      toStockroom: ({ units }) => `${count(units)} to the stockroom`,
      toDock: ({ units }) => `${count(units)} to the loading dock`,
      goToStockroom: ({ units }) => plural(units, 'goes to the stockroom', 'go to the stockroom'),
      goToDock: ({ units }) => plural(units, 'goes to the loading dock', 'go to the loading dock'),
      withoutShelf: 'left without a shelf',
      withoutModule: 'left without a module',
    },
  },
  checkout: {
    buttons: {
      serve: 'Serve',
    },
    words: {
      inLine: ({ waiting }) => (waiting === 0 ? 'Nobody in line' : `${count(waiting)} in line`),
      since: ({ waited }) => `for ${duration(waited)}`,
      nobody: 'Nobody is serving',
      noBags: 'Out of bags',
      isHere: 'You’re here',
      isGoing: 'You’re on your way',
      outOf: ({ holds }) => `of ${count(holds)}`,
      receipts: ({ receipts }) => plural(receipts, 'Receipt today', 'Receipts today'),
      here: 'You’re here.',
      going: 'You’re on your way.',
      bringing: 'You’re already bringing the bags.',
    },
  },
  dock: {
    buttons: {
      store: 'Take to stockroom',
    },
    words: {
      name: 'Loading dock',
      waiting: ({ crates }) => `${plural(crates, '1 crate', `${count(crates)} crates`)} at the loading dock`,
      free: 'Free',
      emptySpot: 'empty spot',
      storing: 'You’re already taking it in.',
      stockroom: 'In the stockroom',
      freePart: ({ whole }) => `${percent(whole * 10)} free`,
    },
  },
  truck: {
    words: {
      name: 'Truck',
      crates: ({ crates }) => plural(crates, '1 crate', `${count(crates)} crates`),
      holding: ({ crates }) => `${plural(crates, '1 is', `${count(crates)} are`)} still on board: there’s no room`,
      aboard: ({ units }) => `${count(units)} on board`,
    },
  },
  owner: {
    buttons: {
      stop: 'Stop',
      putBack: 'Put away',
    },
    words: {
      name: 'You',
      doing: {
        build: 'You’re assembling',
        restock: 'You’re restocking',
        takeBack: 'You’re taking back',
        putBack: 'You’re putting away',
        store: 'You’re taking to the stockroom',
        serve: 'You’re serving',
        finishing: 'You’re finishing the receipt',
      },
      idle: 'You’re not doing anything',
      going: 'You’re walking to where you clicked',
      holding: 'in your hands',
      empty: 'Empty hands',
      next: 'Next',
      jobs: ({ jobs }) => plural(jobs, '1 job', `${count(jobs)} jobs`),
      bags: 'Bags',
      does: { build: 'Assemble', restock: 'Restock', restockProduct: 'Restock', takeBack: 'Take back', putBack: 'Put away', store: 'Store', serve: 'Serve' },
    },
  },
  customer: {
    words: {
      name: 'Customer',
      nothing: 'Hasn’t taken anything.',
      total: 'Total so far',
    },
  },
  goods: {
    words: { units: ({ units }) => plural(units, '1 item', `${count(units)} items`) },
  },
  says: {
    words: {
      'parcel.onTheWay': ({ left }) => `Arrives in ${duration(left)}`,
      'parcel.toBuild': ({ left }) => `To assemble: ${duration(left)}.`,
      'product.missing': ({ product }) => `${nameOf(product).en}: none on the sales floor.`,
      'bags.missing': 'There are no paper bags here.',
      'checkout.unserved': ({ waiting }) => `Nobody is serving: ${plural(waiting, '1 customer is waiting', `${count(waiting)} customers are waiting`)}.`,
      'shelves.free': 'No product yet: choose what goes here.',
      'nothing.missing': 'All good.',
      'modules.room': 'There’s still room here.',
      'modules.full': 'It’s completely full here.',
      'owner.idle': 'You’re not doing anything.',
      'owner.going': 'You’re walking to where you clicked.',
      'owner.build': ({ furniture }) => `You’re assembling: ${furnitureName(furniture, 'en')}.`,
      'owner.restock': ({ product }) => `You’re restocking: ${nameOf(product).en}.`,
      'owner.takeBack': ({ product }) => `You’re taking back: ${nameOf(product).en}.`,
      'owner.putBack': ({ product }) => `You’re putting away: ${nameOf(product).en}.`,
      'owner.store': ({ product }) => `You’re taking to the stockroom: ${nameOf(product).en}.`,
      'owner.serve': ({ furniture }) => `You’re serving: ${furnitureName(furniture, 'en')}.`,
      'owner.finishing': ({ furniture }) => `You’re finishing the receipt: ${furnitureName(furniture, 'en')}.`,
      'dock.holding': ({ crates }) =>
        plural(crates, '1 crate is still on the truck: make room and it comes off by itself.', `${count(crates)} crates are still on the truck: make room and they come off by themselves.`),
      'dock.full': 'The loading dock is full.',
      'dock.crates': ({ crates }) => plural(crates, 'There’s 1 crate here.', `There are ${count(crates)} crates here.`),
      'dock.empty': 'There’s nothing here.',
      'truck.brings': ({ crates }) => `It’s bringing ${plural(crates, '1 crate', `${count(crates)} crates`)}.`,
      'truck.holding': ({ crates }) => plural(crates, '1 crate is still on board: there’s no room.', `${count(crates)} crates are still on board: there’s no room.`),
      'shop.openUntil': (change) => `Open until ${closes(change)}.`,
      'shop.openAlways': 'Open until you press “Close now”.',
      'shop.closedUntil': ({ closing, ...change }) => `${closed(closing)}. Reopens ${opens(change)}.`,
      'shop.closedAlways': ({ closing }) => (closing ? 'Closing. Then it stays closed until you press “Open now”.' : 'Closed until you press “Open now”.'),
      'shop.notYetOpened': 'Closed. The first time, you open it yourself.',
      'shop.cannotOpen': ({ closing, why }) => `${closed(closing)}. ${sayReason(why, 'en')}`,
    },
  },
}
