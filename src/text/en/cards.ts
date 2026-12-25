// Gli stessi testi di ../it/cards.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { nameOf } from '../../catalog'
import type { Time } from '../../shared/basics'
import { format, plural } from '../format'
import type { cards as italian } from '../it/cards'

const { count, duration } = format.en
const minutes = (time: Time): string => { const n = Math.ceil(time / 1_000); return `${count(n)} ${plural(n, 'minute', 'minutes')}` }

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
