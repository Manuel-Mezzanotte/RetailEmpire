// «Stanze» (SC-46): l'elenco, e la scheda di una.
import { DAY, hours } from '../../../catalog'
import type { StructureLook } from '../../../shared/frame'
import type { RoomItem, RoomPage, RoomsPage } from '../../../shared/pages/rooms'
import { roomNumber } from '../../../shared/rooms'
import { isCheckout, named, type FakeShop } from '../shop'
import type { FakePage } from './index'

const at = 2 * DAY + hours(10)
function roomsOf({ rooms, uses }: Pick<StructureLook, 'rooms' | 'uses'>): readonly RoomItem[] {
  return uses.map((use, index) => ({ room: index + 1, use, number: roomNumber(uses, index + 1), cells: rooms.reduce((sum, floor) => sum + floor.filter((room) => room === index + 1).length, 0) }))
}

export const rooms: FakePage<RoomsPage> = {
  /** Due sale, perché una è divisa da un muretto; il retro più grande di quello dell'inizio (CO-E12). */
  full: {
    page: 'rooms', at, rooms: [
      { room: 1, use: 'sales', number: 1, cells: 84 }, { room: 2, use: 'back', number: null, cells: 55 }, { room: 3, use: 'dock', number: null, cells: 35 }, { room: 4, use: 'sales', number: 2, cells: 36 },
    ],
  },
  /** Quelle dell'inizio (CO-07). */
  empty: { page: 'rooms', at, rooms: [{ room: 1, use: 'sales', number: null, cells: 120 }, { room: 2, use: 'back', number: null, cells: 35 }, { room: 3, use: 'dock', number: null, cells: 35 }] },
  read: ({ now, structure }) => ({ page: 'rooms', at: now, rooms: roomsOf(structure) }),
}

export const room: FakePage<RoomPage> = {
  /** Il disegno di SC-46: la sala non può diventare un retro, perché c'è una cassa. */
  full: {
    page: 'room', at, room: 1, use: 'sales', number: null, cells: 120,
    can: { change: { code: 'room.cannotHold', use: 'back', furniture: { id: 14, model: 'checkout-compact', number: 1 } } },
  },
  /** Un retro ancora vuoto, che può diventare sala. */
  empty: { page: 'room', at, room: 2, use: 'back', number: null, cells: 35, can: { change: null } },
  read(shop, { of }) {
    const found = roomsOf(shop.structure).find((one) => one.room === of)
    return found ? { page: 'room', at: shop.now, ...found, can: { change: whyNotChange(shop, found) } } : null
  },
}
/** Dove sta ogni arredo qui non si guarda: lo dicono le regole vere (CO-28). */
function whyNotChange(shop: FakeShop, { use }: RoomItem): RoomPage['can']['change'] {
  if (use === 'dock') return { code: 'impossible' }
  const till = [...shop.pieces.values()].find(({ look }) => isCheckout(look.model))
  return use === 'sales' && till ? { code: 'room.cannotHold', use: 'back', furniture: named(till) } : null
}
