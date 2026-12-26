// Gli stessi testi di ../it/cards.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format, plural } from '../format'
import type { cards as italian } from '../it/cards'
import { furnitureName } from '../names'

const { money, count, duration } = format.en

export const cards: typeof italian = {
  thing: {
    buttons: {
      build: 'Assemble',
    },
    words: {
      building: 'You’re already taking care of it.',
      bringing: 'You’re already bringing the goods here.',
      shelf: ({ shelf }) => `Shelf ${count(shelf)}`,
      module: ({ shelf }) => `Module ${count(shelf)}`,
      noProduct: 'No product',
      finished: 'None left on the sales floor',
      paid: ({ paid }) => `You paid ${money(paid)}`,
    },
  },
  says: {
    words: {
      'parcel.onTheWay': ({ left }) => `Arrives in ${duration(left)}`,
      'parcel.toBuild': ({ left }) => `To assemble: ${duration(left)}.`,
      'product.missing': ({ product }) => `${nameOf(product).en}: none on the sales floor.`,
      'bags.missing': 'There are no paper bags here.',
      'shelves.free': 'No product yet: choose what goes here.',
      'nothing.missing': 'Nothing is missing.',
      'modules.room': 'There’s still room here.',
      'modules.full': 'It’s completely full here.',
      'owner.idle': 'You’re not doing anything.',
      'owner.going': 'You’re walking to where you clicked.',
      'owner.build': ({ furniture }) => `You’re assembling: ${furnitureName(furniture, 'en')}.`,
      'owner.restock': ({ product }) => `You’re restocking: ${nameOf(product).en}.`,
      'owner.takeBack': ({ product }) => `You’re taking back: ${nameOf(product).en}.`,
      'owner.putBack': ({ product }) => `You’re putting away: ${nameOf(product).en}.`,
      'owner.store': ({ product }) => `You’re taking to the stockroom: ${nameOf(product).en}.`,
      'dock.holding': ({ crates }) =>
        plural(crates, '1 crate is still on the truck: make room and it comes off by itself.', `${count(crates)} crates are still on the truck: make room and they come off by themselves.`),
      'dock.full': 'The loading dock is full.',
      'dock.crates': ({ crates }) => plural(crates, 'There’s 1 crate here.', `There are ${count(crates)} crates here.`),
      'dock.empty': 'There’s nothing here.',
      'truck.brings': ({ crates }) => `It’s bringing ${plural(crates, '1 crate', `${count(crates)} crates`)}.`,
      'truck.holding': ({ crates }) => plural(crates, '1 crate is still on board: there’s no room.', `${count(crates)} crates are still on board: there’s no room.`),
    },
  },
}
