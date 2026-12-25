// Gli stessi testi di ../it/cards.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import { format } from '../format'
import type { cards as italian } from '../it/cards'

const { duration, minutes } = format.en

export const cards: typeof italian = {
  says: {
    words: {
      'parcel.onTheWay': ({ left }) => `Arrives in ${duration(left)}`,
      'parcel.toBuild': ({ left }) => `To assemble: ${minutes(left)}.`,
      'product.missing': ({ product }) => `${nameOf(product).en}: none on the sales floor.`,
      'shelves.free': 'No product yet: choose what goes here.',
      'nothing.missing': 'Nothing is missing.',
      'modules.room': 'There’s still room here.',
      'modules.full': 'It’s completely full here.',
    },
  },
}
