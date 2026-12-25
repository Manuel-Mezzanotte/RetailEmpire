// La scheda di un arredo pagato ma non ancora pronto (SC-59): la sagoma in viaggio, poi il pacco.
import { DAY, MINUTE, getFurniture, hours, minutes } from '../../../catalog'
import type { Time } from '../../../shared/basics'
import type { ParcelPage } from '../../../shared/pages/parcel'
import { resaleOf } from './furniture'
import type { FakePage } from './index'

const page = 'parcel'
const SHELF = { page, at: 2 * DAY + hours(10), id: 71, model: 'wall-shelf-small', number: 2, paid: 15_000, resale: 4_500 } as const
/** In viaggio «Monta» non c'è, e «Vendi» dice perché non si può (CO-74). */
const ON_THE_WAY: ParcelPage['can'] = { build: { code: 'impossible' }, move: null, sell: { code: 'sell.onTheWay' } }
const HERE: ParcelPage['can'] = { build: null, move: null, sell: null }
const wholeMinutes = (time: Time): Time => Math.ceil(time / MINUTE) * MINUTE

export const parcel: FakePage<ParcelPage> = {
  /** Un pacco montato a metà: il proprietario ci sta tornando. */
  full: { ...SHELF, says: { code: 'parcel.toBuild', left: minutes(9) }, coming: true, can: HERE },
  /** La sagoma appena pagata (CO-56). */
  empty: { ...SHELF, says: { code: 'parcel.onTheWay', left: hours(1) }, coming: false, can: ON_THE_WAY },

  read(shop, { of }) {
    const look = shop.byId(of)
    if (!look || look.state === 'ready') return null
    const { id, model, number, arrives, built = 0 } = look, { price, buildMinutes } = getFurniture(model), here = arrives === undefined
    return {
      page, at: shop.now, id, model, number, coming: false, paid: price, resale: resaleOf(price), can: here ? HERE : ON_THE_WAY,
      says: here ? { code: 'parcel.toBuild', left: wholeMinutes(minutes(buildMinutes) * (1 - built / 1_000)) } : { code: 'parcel.onTheWay', left: wholeMinutes(arrives - shop.now) },
    }
  },
}
