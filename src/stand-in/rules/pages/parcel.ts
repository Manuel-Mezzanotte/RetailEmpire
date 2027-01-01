// La scheda di un arredo pagato ma non ancora pronto (SC-59): la sagoma in viaggio, poi il pacco.
import { DAY, MINUTE, getFurniture, hours, minutes } from '../../../catalog'
import type { Time } from '../../../shared/basics'
import type { ParcelPage } from '../../../shared/pages/parcel'
import { whyNotListed } from '../task-list'
import { builtSoFar, leftToBuild, whyNot } from '../work'
import { resaleOf } from './furniture'
import type { FakePage } from './index'
import { saleOf, whyNotMove } from './sale'

const page = 'parcel'
const SHELF = { page, at: 2 * DAY + hours(10), id: 71, model: 'wall-shelf-small', number: 2, paid: 15_000, resale: 4_500 } as const
/** Un minuto cominciato conta intero: così la scheda cambia una volta al minuto. */
export const wholeMinutes = (time: Time): Time => Math.ceil(time / MINUTE) * MINUTE

export const parcel: FakePage<ParcelPage> = {
  /** Un pacco montato a metà: il proprietario ci sta tornando, e «Monta» non c'è (SC-57). */
  full: { ...SHELF, says: { code: 'parcel.toBuild', left: minutes(9) }, coming: true, can: { build: { code: 'impossible' }, move: null, sell: null } },
  /** La sagoma appena pagata (CO-56): «Monta» non c'è ancora, e «Vendi» dice perché non si può (CO-74). */
  empty: { ...SHELF, says: { code: 'parcel.onTheWay', left: hours(1) }, coming: false, can: { build: { code: 'impossible' }, move: null, sell: { code: 'sell.onTheWay' } } },

  read(shop, { of }) {
    const piece = shop.byId(of)
    if (!piece) return null
    const { id, model, number, arrives } = piece.look, { price } = getFurniture(model), coming = shop.work?.kind === 'build' && shop.work.furniture === id
    return {
      page, at: shop.now, id, model, number, coming, paid: price, resale: resaleOf(price),
      says: arrives === undefined ? { code: 'parcel.toBuild', left: wholeMinutes(leftToBuild(model, builtSoFar(shop, piece))) } : { code: 'parcel.onTheWay', left: wholeMinutes(arrives - shop.now) },
      can: { build: coming ? { code: 'impossible' } : whyNotListed(shop, { kind: 'build', furniture: id }) ?? whyNot(shop, { kind: 'build', furniture: id }), move: whyNotMove(shop, piece), sell: saleOf(shop, piece).can.sell },
    }
  },
}
