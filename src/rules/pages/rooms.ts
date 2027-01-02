// «Stanze» (SC-46): ogni stanza con il suo uso e quante caselle sono, e perché una non può cambiare uso (CO-28).
import type { PageRequest } from '../../shared/pages'
import type { RoomItem, RoomPage, RoomsPage } from '../../shared/pages/rooms'
import { roomNumber } from '../../shared/rooms'
import { customerCells } from '../people/where'
import { checkUse } from '../placement'
import { fromRuns } from '../plan/cells'
import { planOf } from '../plan/plan'
import type { State } from '../state'
import { HIDDEN } from './parts'

export const rooms = (state: State): RoomsPage => ({ page: 'rooms', at: state.now, rooms: state.plan.rooms.map((_, index) => itemOf(state, index + 1)) })
export function room(state: State, { of }: PageRequest): RoomPage | null {
  const found = typeof of === 'number' ? state.plan.rooms[of - 1] : undefined
  if (typeof of !== 'number' || !found) return null
  const change = found.use === 'dock' ? HIDDEN : checkUse(planOf(state), of, found.use === 'sales' ? 'back' : 'sales', customerCells(state))
  return { page: 'room', at: state.now, ...itemOf(state, of), can: { change } }
}
function itemOf({ plan: { rooms: all } }: State, number: number): RoomItem {
  const { use, cells } = all[number - 1]
  return { room: number, use, number: roomNumber(all.map((one) => one.use), number), cells: fromRuns(cells).length }
}
